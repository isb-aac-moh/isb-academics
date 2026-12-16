-- Who may have an account, and how a new account picks its batch. Runs after
-- 20261216051610_batch_admin.sql.
--
-- 1. Accounts can no longer edit their own users row. The policies inherited from isb-explorer
--    (retired) let any signed-in person set users.is_admin on themselves, or change the email on
--    their row. The app never writes users; functions below do the few writes that are needed.
-- 2. Only allowed addresses can create an account: any @isb.edu address, plus the exact
--    addresses in allowed_outside_emails. Until now only the browser checked this.
-- 3. A role can be granted before the person's first sign-in (pending_roles) and applies when
--    their account is created. The two lead addresses outside @isb.edu use this.
-- 4. New accounts have no batch until they pick one (users.cohort_year and campus lose their
--    2027 / 'mohali' defaults). set_my_cohort() is the first-sign-in choice; set_user_cohort()
--    lets an admin move someone.

-- 1. No writes to users from the app -----------------------------------------------------------
revoke insert, update, delete on public.users from anon, authenticated;

-- 2 and 3. Allowed addresses and roles waiting for a first sign-in -------------------------------
create table if not exists public.allowed_outside_emails (
  email text primary key check (email = lower(email)),
  note text
);
alter table public.allowed_outside_emails enable row level security; -- no policies: functions only
insert into public.allowed_outside_emails (email, note) values
  ('isb.aac.moh@gmail.com', 'AAC shared account; owner of the tool'),
  ('eshan_jain2027@pgp.isb.edu', 'Eshan Jain, alumni address')
on conflict (email) do nothing;

create or replace function public.email_allowed(p_email text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select lower(p_email) like '%@isb.edu'
      or exists (select 1 from public.allowed_outside_emails where email = lower(p_email));
$$;
revoke execute on function public.email_allowed(text) from public;
revoke execute on function public.email_allowed(text) from anon;
grant execute on function public.email_allowed(text) to authenticated;

create table if not exists public.pending_roles (
  email text not null check (email = lower(email)),
  role text not null check (role in ('aac_admin', 'aac_lead')),
  granted_by uuid references public.users(id),
  granted_at timestamptz not null default now(),
  primary key (email, role)
);
alter table public.pending_roles enable row level security; -- no policies: functions only
insert into public.pending_roles (email, role)
select e, 'aac_lead' from unnest(array['isb.aac.moh@gmail.com', 'eshan_jain2027@pgp.isb.edu']) e
where not exists (select 1 from public.users u where lower(u.email) = e)
on conflict do nothing;

-- Runs when Supabase Auth creates an account. Raising here refuses the sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.email is null or not public.email_allowed(new.email) then
    raise exception 'Only @isb.edu addresses can sign in to ISB Academics';
  end if;
  insert into public.users (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role, granted_by)
  select new.id, p.role, p.granted_by from public.pending_roles p where p.email = lower(new.email)
  on conflict do nothing;
  delete from public.pending_roles where email = lower(new.email);
  return new;
end;
$$;

-- grant_role: an address with no account yet is saved and applied at its first sign-in.
drop function if exists public.grant_role(text, text);
create or replace function public.grant_role(p_email text, p_role text)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
begin
  if not public.is_aac_lead() then
    raise exception 'Only AAC leads can grant access';
  end if;
  if not public.email_allowed(v_email) then
    raise exception '% can''t sign in to ISB Academics: only @isb.edu addresses can', p_email;
  end if;
  select id into v_user from public.users where lower(email) = v_email;
  if v_user is null then
    insert into public.pending_roles (email, role, granted_by) values (v_email, p_role, auth.uid()) on conflict do nothing;
    return 'pending';
  end if;
  insert into public.user_roles (user_id, role, granted_by) values (v_user, p_role, auth.uid()) on conflict do nothing;
  return 'granted';
end;
$$;
revoke execute on function public.grant_role(text, text) from public;
revoke execute on function public.grant_role(text, text) from anon;
grant execute on function public.grant_role(text, text) to authenticated;

create or replace function public.revoke_pending_role(p_email text, p_role text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_aac_lead() then
    raise exception 'Only AAC leads can remove access';
  end if;
  delete from public.pending_roles where email = lower(trim(p_email)) and role = p_role;
end;
$$;
revoke execute on function public.revoke_pending_role(text, text) from public;
revoke execute on function public.revoke_pending_role(text, text) from anon;
grant execute on function public.revoke_pending_role(text, text) to authenticated;

-- The team, including people named before their first sign-in (user_id null).
drop function if exists public.list_team();
create or replace function public.list_team()
returns table (user_id uuid, name text, email text, roles text[])
language sql stable security definer
set search_path = public
as $$
  select * from (
    select u.id, u.name, u.email, array_agg(r.role order by r.role)
    from public.user_roles r join public.users u on u.id = r.user_id
    group by u.id, u.name, u.email
    union all
    select null::uuid, null::text, p.email, array_agg(p.role order by p.role)
    from public.pending_roles p
    group by p.email
  ) t
  where exists (select 1 from public.users me where me.id = auth.uid() and me.is_admin)
  order by 2 nulls last, 3;
$$;
revoke execute on function public.list_team() from public;
revoke execute on function public.list_team() from anon;
grant execute on function public.list_team() to authenticated;

-- 4. Choosing a batch -----------------------------------------------------------------------------
alter table public.users alter column cohort_year drop default;
alter table public.users alter column cohort_year drop not null;
alter table public.users alter column campus drop default;
alter table public.users alter column campus drop not null;

-- First sign-in: a person with no batch picks one that is switched on. After that only an admin
-- can move them, so nobody wanders into another batch's Pulse.
create or replace function public.set_my_cohort(p_cohort_id text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.users where id = auth.uid() and cohort_year is not null) then
    raise exception 'Your batch is already set. Ask AAC to change it.';
  end if;
  update public.users u set cohort_year = c.class_year, campus = c.campus
  from public.cohorts c
  where u.id = auth.uid() and c.id = p_cohort_id and c.is_active;
  if not found then
    raise exception 'That batch isn''t open yet';
  end if;
end;
$$;
revoke execute on function public.set_my_cohort(text) from public;
revoke execute on function public.set_my_cohort(text) from anon;
grant execute on function public.set_my_cohort(text) to authenticated;

create or replace function public.set_user_cohort(p_email text, p_cohort_id text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  if not exists (select 1 from public.users where id = auth.uid() and is_admin) then
    raise exception 'Only admins can move someone to another batch';
  end if;
  select id into v_user from public.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No account for %. They need to sign in once first.', p_email;
  end if;
  update public.users u set cohort_year = c.class_year, campus = c.campus
  from public.cohorts c where u.id = v_user and c.id = p_cohort_id;
  if not found then
    raise exception 'Batch % not found', p_cohort_id;
  end if;
end;
$$;
revoke execute on function public.set_user_cohort(text, text) from public;
revoke execute on function public.set_user_cohort(text, text) from anon;
grant execute on function public.set_user_cohort(text, text) to authenticated;
