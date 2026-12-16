-- Admin screens for more than one batch. Runs after 20261216050018_cohorts.sql.
--
-- 1. course_codes: one row per course code, shared by every batch. Learn's tables now point here
--    instead of at courses(code), so each batch can have its own courses row for the same code.
-- 2. courses.code is unique within a batch, not across batches.
-- 3. resources.cohort_id: a resource filed for a whole term (no course) belongs to one batch.
--    Course resources follow their course row; Platform Directory and General stay for everyone.
-- 4. my_cohort_id() only matches batches that are switched on.
-- 5. create_cohort(): Admin's "New batch" button. Copies rules, term dates moved 52 weeks on
--    (same weekdays), and optionally the course list, into a batch that starts switched off.
-- 6. user_roles: aac_admin and aac_lead. users.is_admin is kept in step with these rows, so every
--    existing admin policy keeps working unchanged. Leads add and remove admins from Admin -> Team.
--    The first leads are named at the end of this file.
-- 7. admin_change_log: who changed which batch, course, grading, resource or role, and when.

-- 1. Shared course codes ---------------------------------------------------------------------
create table if not exists public.course_codes (
  code text primary key,
  name text not null,
  term text
);
alter table public.course_codes enable row level security;
drop policy if exists "course codes readable by signed-in users" on public.course_codes;
create policy "course codes readable by signed-in users" on public.course_codes for select to authenticated using (true);

insert into public.course_codes (code, name, term)
select distinct on (code) code, name, term from public.courses order by code
on conflict (code) do nothing;

-- Keep course_codes in step with courses: a new code is added, and the name and term follow the
-- latest edit. Runs before the row is written, so the foreign key below always finds its code.
create or replace function public.sync_course_code()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.course_codes (code, name, term) values (new.code, new.name, new.term)
  on conflict (code) do update set name = excluded.name, term = excluded.term;
  return new;
end;
$$;
drop trigger if exists courses_sync_course_code on public.courses;
create trigger courses_sync_course_code before insert or update of code, name, term on public.courses
  for each row execute function public.sync_course_code();

-- Learn's links move from courses(code) to course_codes(code), with the same update and delete rules.
do $$
declare
  r record;
begin
  for r in
    select c.conname, c.conrelid::regclass as tbl, c.confdeltype
    from pg_constraint c
    where c.contype = 'f' and c.confrelid = 'public.courses'::regclass
      and pg_get_constraintdef(c.oid) like 'FOREIGN KEY (course_code) REFERENCES courses(code)%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I foreign key (course_code) references public.course_codes(code) on update cascade%s',
                   r.tbl, r.conname, case when r.confdeltype = 'c' then ' on delete cascade' else '' end);
  end loop;
end;
$$;

-- 2. One courses row per batch and code ---------------------------------------------------------
alter table public.courses drop constraint if exists courses_code_unique;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'courses_cohort_code_unique') then
    alter table public.courses add constraint courses_cohort_code_unique unique (cohort_id, code);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'courses_code_fkey') then
    alter table public.courses add constraint courses_code_fkey foreign key (code) references public.course_codes(code) on update cascade;
  end if;
end;
$$;

-- 3. Term-wide resources belong to a batch -------------------------------------------------------
alter table public.resources add column if not exists cohort_id text references public.cohorts(id);
update public.resources set cohort_id = 'pgp-2027-mohali'
where cohort_id is null and course_id is null and term is not null;

-- 4. Only switched-on batches match a student -----------------------------------------------------
create or replace function public.my_cohort_id()
returns text
language sql stable security definer
set search_path = public
as $$
  select c.id
  from public.users u
  join public.cohorts c on c.class_year = u.cohort_year and c.campus = u.campus and c.is_active
  where u.id = auth.uid();
$$;

-- 5. New batch ------------------------------------------------------------------------------------
create or replace function public.create_cohort(
  p_name text, p_class_year integer, p_campus text, p_source_cohort text, p_copy_courses boolean
)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_id text := 'pgp-' || p_class_year || '-' || lower(p_campus);
  v_shift integer;
begin
  if not exists (select 1 from public.users where id = auth.uid() and is_admin) then
    raise exception 'Only admins can create a batch';
  end if;
  if exists (select 1 from public.cohorts where id = v_id or (class_year = p_class_year and campus = lower(p_campus))) then
    raise exception 'A batch for % % already exists', p_class_year, p_campus;
  end if;

  insert into public.cohorts (id, name, class_year, campus, total_bid_points, min_bid, reserve_per_credit,
                              elective_credits_required, live_bidding_terms, term_credit_limits, is_active)
  select v_id, p_name, p_class_year, lower(p_campus), s.total_bid_points, s.min_bid, s.reserve_per_credit,
         s.elective_credits_required, '{}', s.term_credit_limits, false
  from public.cohorts s where s.id = p_source_cohort;
  if not found then
    raise exception 'Batch % not found', p_source_cohort;
  end if;

  -- 52 weeks per year apart keeps every date on the same weekday, which matches ISB's calendars
  -- (Co'28's tentative calendar is Co'27's moved 364 days). Admins check them against ISB's calendar.
  select (p_class_year - s.class_year) * 364 into v_shift from public.cohorts s where s.id = p_source_cohort;
  insert into public.cohort_terms (cohort_id, term, starts_on, ends_on, bidding_closes_on)
  select v_id, t.term, t.starts_on + v_shift, t.ends_on + v_shift, t.bidding_closes_on + v_shift
  from public.cohort_terms t where t.cohort_id = p_source_cohort;

  -- The course list only: professors are TBD and grading, outlines and faculty come from the new
  -- batch's own lineup and outlines.
  if p_copy_courses then
    insert into public.courses (code, name, professor, term, credits, concentration_areas, industry_specializations,
                                is_strategy_ob_course, is_core, is_active, academic_area, cohort_id)
    select code, name, 'TBD', term, credits, concentration_areas, industry_specializations,
           is_strategy_ob_course, is_core, true, academic_area, v_id
    from public.courses where cohort_id = p_source_cohort and is_active;
  end if;

  return v_id;
end;
$$;
revoke execute on function public.create_cohort(text, integer, text, text, boolean) from public;
revoke execute on function public.create_cohort(text, integer, text, text, boolean) from anon;
grant execute on function public.create_cohort(text, integer, text, text, boolean) to authenticated;

-- 6. Roles ----------------------------------------------------------------------------------------
create table if not exists public.user_roles (
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('aac_admin', 'aac_lead')),
  granted_by uuid references public.users(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;
drop policy if exists "admins can read roles" on public.user_roles;
create policy "admins can read roles" on public.user_roles
  for select using (exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin));
-- No write policy: grant_role() and revoke_role() below are the only way in.

-- Everyone who is an admin today keeps admin rights. Leads are named separately (see the end).
insert into public.user_roles (user_id, role)
select id, 'aac_admin' from public.users where is_admin
on conflict do nothing;

create or replace function public.sync_is_admin()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  update public.users
  set is_admin = exists (select 1 from public.user_roles r where r.user_id = v_user and r.role in ('aac_admin', 'aac_lead'))
  where id = v_user;
  return null;
end;
$$;
drop trigger if exists user_roles_sync_is_admin on public.user_roles;
create trigger user_roles_sync_is_admin after insert or delete on public.user_roles
  for each row execute function public.sync_is_admin();

create or replace function public.is_aac_lead()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'aac_lead');
$$;
revoke execute on function public.is_aac_lead() from public;
revoke execute on function public.is_aac_lead() from anon;
grant execute on function public.is_aac_lead() to authenticated;

-- The account must have signed in once, so its users row exists.
create or replace function public.grant_role(p_email text, p_role text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  if not public.is_aac_lead() then
    raise exception 'Only AAC leads can grant access';
  end if;
  select id into v_user from public.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No account for %. They need to sign in once first.', p_email;
  end if;
  insert into public.user_roles (user_id, role, granted_by) values (v_user, p_role, auth.uid())
  on conflict do nothing;
end;
$$;

create or replace function public.revoke_role(p_user uuid, p_role text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_aac_lead() then
    raise exception 'Only AAC leads can remove access';
  end if;
  if p_user = auth.uid() and p_role = 'aac_lead' then
    raise exception 'Ask another lead to remove your own lead role';
  end if;
  delete from public.user_roles where user_id = p_user and role = p_role;
end;
$$;

-- Admins see the team: name, email and roles of everyone holding one.
create or replace function public.list_team()
returns table (user_id uuid, name text, email text, roles text[])
language sql stable security definer
set search_path = public
as $$
  select u.id, u.name, u.email, array_agg(r.role order by r.role)
  from public.user_roles r join public.users u on u.id = r.user_id
  where exists (select 1 from public.users me where me.id = auth.uid() and me.is_admin)
  group by u.id, u.name, u.email
  order by u.name;
$$;

revoke execute on function public.grant_role(text, text) from public;
revoke execute on function public.grant_role(text, text) from anon;
grant execute on function public.grant_role(text, text) to authenticated;
revoke execute on function public.revoke_role(uuid, text) from public;
revoke execute on function public.revoke_role(uuid, text) from anon;
grant execute on function public.revoke_role(uuid, text) to authenticated;
revoke execute on function public.list_team() from public;
revoke execute on function public.list_team() from anon;
grant execute on function public.list_team() to authenticated;

-- 7. Change log -----------------------------------------------------------------------------------
create table if not exists public.admin_change_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  table_name text not null,
  action text not null,
  row_key text,
  old_row jsonb,
  new_row jsonb
);
alter table public.admin_change_log enable row level security;
drop policy if exists "admins can read the change log" on public.admin_change_log;
create policy "admins can read the change log" on public.admin_change_log
  for select using (exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin));

create or replace function public.log_admin_change()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.admin_change_log (actor, table_name, action, row_key, old_row, new_row)
  values (auth.uid(), tg_table_name, lower(tg_op),
          coalesce(v_row->>'id', v_row->>'course_id', v_row->>'user_id', v_row->>'cohort_id'),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['cohorts', 'cohort_terms', 'courses', 'course_grading_profiles', 'resources', 'user_roles'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_change_log', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.log_admin_change()',
                   t || '_change_log', t);
  end loop;
end;
$$;

-- The first leads, named by Eshan on 2026-12-16. An account only gets a role once it has signed
-- in (its users row exists), so a listed address that hasn't signed in yet is skipped here; add it
-- from Admin -> Team after it signs in. Matching ignores case.
insert into public.user_roles (user_id, role)
select u.id, 'aac_lead' from public.users u
where lower(u.email) in ('isb.aac.moh@gmail.com', 'aacmoh_pgp2027@isb.edu', 'eshan_jain_pgp2027@isb.edu', 'eshan_jain2027@pgp.isb.edu')
on conflict do nothing;
