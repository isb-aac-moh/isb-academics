-- What needs doing, and when: the planner behind Admin -> Guide and the ops-check skill.
--
-- 1. cohort_terms.bidding_opens_on: the first bidding phase (Phase 1 registration in ISB's long
--    calendar), next to bidding_closes_on. Co'27's dates are filled in from that calendar.
-- 2. cohorts.auto_live_round: when on, a daily job opens and closes the live round from those
--    dates, instead of an admin switching terms by hand. Off by default.
-- 3. ops_due(): every job that is due now or soon, worked out from each batch's calendar and the
--    state of its data. Admins only. Nothing here writes; it only says what to do and where.

-- 1. Bidding open dates ---------------------------------------------------------------------------
alter table public.cohort_terms add column if not exists bidding_opens_on date;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cohort_terms_bidding_window') then
    alter table public.cohort_terms add constraint cohort_terms_bidding_window
      check (bidding_opens_on is null or bidding_closes_on is null or bidding_opens_on <= bidding_closes_on);
  end if;
end;
$$;

-- Phase 1 (registration) start dates from ISB's "Long Calendar PGP Co'27" (Mohali).
update public.cohort_terms t set bidding_opens_on = v.opens::date
from (values ('Block Week 1', '2026-07-18'), ('Block Week 2', '2026-07-18'), ('Term 4', '2026-08-05'),
             ('Term 5', '2026-09-12'), ('Term 6', '2026-10-31'), ('Block Week 3', '2026-12-26'),
             ('Block Week 4', '2026-12-26'), ('Term 7', '2027-01-10')) v(term, opens)
where t.cohort_id = 'pgp-2027-mohali' and t.term = v.term and t.bidding_opens_on is null;

-- A new batch copies the bidding open dates too, moved 52 weeks on like the rest (was in
-- 20261216051610_batch_admin.sql without them).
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
  insert into public.cohort_terms (cohort_id, term, starts_on, ends_on, bidding_opens_on, bidding_closes_on)
  select v_id, t.term, t.starts_on + v_shift, t.ends_on + v_shift, t.bidding_opens_on + v_shift, t.bidding_closes_on + v_shift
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

-- 2. Automatic live round ---------------------------------------------------------------------------
alter table public.cohorts add column if not exists auto_live_round boolean not null default false;

create or replace function public.ist_today()
returns date
language sql stable
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- For each switched-on batch that asked for it: the live round is every term whose bidding window
-- contains today. Writes only when the answer changed, so the change log shows real changes.
create or replace function public.sync_live_rounds()
returns void
language sql security definer
set search_path = public
as $$
  with wanted as (
    select c.id, coalesce(array_agg(t.term order by t.starts_on) filter (
      where t.bidding_opens_on is not null and t.bidding_closes_on is not null
        and public.ist_today() between t.bidding_opens_on and t.bidding_closes_on), '{}') as terms
    from public.cohorts c left join public.cohort_terms t on t.cohort_id = c.id
    where c.auto_live_round and c.is_active
    group by c.id
  )
  update public.cohorts c set live_bidding_terms = w.terms, updated_at = now()
  from wanted w
  where c.id = w.id and c.live_bidding_terms is distinct from w.terms;
$$;
revoke execute on function public.sync_live_rounds() from public;
revoke execute on function public.sync_live_rounds() from anon;
revoke execute on function public.sync_live_rounds() from authenticated;

create extension if not exists pg_cron;
-- Five past midnight in India (18:35 UTC). Scheduling by name replaces an earlier schedule.
select cron.schedule('sync-live-rounds', '35 18 * * *', 'select public.sync_live_rounds()');

-- 3. What's due ------------------------------------------------------------------------------------
-- Jobs the data can't show as finished (ratings, Compass, a reminder) are marked done here by an
-- admin, from Admin -> Guide, and drop off the list for that batch and term.
create table if not exists public.ops_done (
  kind text not null,
  cohort_id text not null default '',
  term text not null default '',
  done_by uuid references public.users(id) on delete set null,
  done_at timestamptz not null default now(),
  primary key (kind, cohort_id, term)
);
alter table public.ops_done enable row level security;
drop policy if exists "admins can read ops done" on public.ops_done;
create policy "admins can read ops done" on public.ops_done
  for select using (exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin));

create or replace function public.mark_ops_done(p_kind text, p_cohort_id text, p_term text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and is_admin) then
    raise exception 'Only admins can mark a job done';
  end if;
  insert into public.ops_done (kind, cohort_id, term, done_by)
  values (p_kind, coalesce(p_cohort_id, ''), coalesce(p_term, ''), auth.uid())
  on conflict (kind, cohort_id, term) do update set done_by = excluded.done_by, done_at = now();
end;
$$;
revoke execute on function public.mark_ops_done(text, text, text) from public;
revoke execute on function public.mark_ops_done(text, text, text) from anon;
grant execute on function public.mark_ops_done(text, text, text) to authenticated;

create or replace function public.plural(n int, word text)
returns text
language sql immutable
as $$ select n || ' ' || word || case when n = 1 then '' else 's' end $$;

-- kind: the workflow that handles it (docs/WORKFLOWS.md). when_on: the date that drives it.
-- urgency: 'now' (within a week, or late) or 'soon'.
create or replace function public.ops_due_all(p_today date default null)
returns table (kind text, cohort_id text, term text, title text, detail text, when_on date, urgency text)
language plpgsql stable security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  d date := coalesce(p_today, public.ist_today());
  latest record;
  b record;
  t record;
  n_courses int; n_tbd int; n_outline int; n_grading int; n_electives int;
  biddable constant text[] := array['Term 4','Term 5','Term 6','Term 7','Block Week 1','Block Week 2','Block Week 3','Block Week 4'];
  leads int;
begin
  if not exists (select 1 from public.users where id = auth.uid() and is_admin) and auth.uid() is not null then
    return;
  end if;

  -- The next batch: create it in the last four months of the newest batch, switch it on before it arrives.
  select c.*, (select min(starts_on) from public.cohort_terms where cohort_id = c.id) as first_day,
              (select max(ends_on) from public.cohort_terms where cohort_id = c.id) as last_day
  into latest from public.cohorts c order by c.class_year desc, c.campus limit 1;
  if found and latest.first_day is not null then
    if latest.first_day <= d and d >= latest.last_day - 120 then
      return query select 'new-batch', null::text, null::text,
        format('Set up the class of %s', latest.class_year + 1),
        format('If ISB keeps its calendar a year on, the next batch starts around %s. Create it from ISB''s short calendar.', to_char(latest.first_day + 364, 'DD Mon YYYY')),
        latest.first_day + 364 - 60, case when d >= latest.last_day - 60 then 'now' else 'soon' end;
    end if;
  end if;
  for b in select c.*, (select min(starts_on) from public.cohort_terms where cohort_id = c.id) as first_day
           from public.cohorts c where not c.is_active loop
    if b.first_day is not null and d >= b.first_day - 30 and d <= b.first_day then
      return query select 'new-batch', b.id, null::text, format('Switch on %s', b.name),
        format('Its students start on %s and pick their batch at first sign-in, which lists only batches that are switched on.', to_char(b.first_day, 'DD Mon YYYY')),
        b.first_day - 14, case when d >= b.first_day - 14 then 'now' else 'soon' end;
    end if;
  end loop;

  for b in select * from public.cohorts c where c.is_active loop
    for t in select * from public.cohort_terms where cohort_id = b.id order by starts_on loop
      -- Bidding dates for terms coming up in the next 90 days.
      if t.term = any (biddable) and t.starts_on between d and d + 90 and (t.bidding_opens_on is null or t.bidding_closes_on is null) then
        return query select 'calendar', b.id, t.term, format('Add %s bidding dates', t.term),
          'Take the first and last bidding phase from ISB''s long calendar. They drive the live round and the Tracker''s "Did you get these?".',
          t.starts_on - 60, case when d >= t.starts_on - 45 then 'now' else 'soon' end;
      end if;

      -- Load a term before its round opens: courses, faculty, outlines, grading.
      if t.term = any (biddable) and d between coalesce(t.bidding_opens_on, t.starts_on - 35) - 30 and coalesce(t.bidding_closes_on, t.starts_on) then
        select count(*), count(*) filter (where coalesce(c.professor, '') in ('', 'TBD')),
               count(*) filter (where not exists (select 1 from public.resources r where r.course_id = c.id and r.resource_type = 'Course Outline')),
               count(*) filter (where not c.is_core and not exists (select 1 from public.course_grading_profiles g where g.course_id = c.id)),
               count(*) filter (where not c.is_core)
        into n_courses, n_tbd, n_outline, n_grading, n_electives
        from public.courses c where c.cohort_id = b.id and c.term = t.term and c.is_active;
        if n_courses = 0 or n_tbd > 0 or n_outline > 0 or n_grading > 0 then
          return query select 'term-load', b.id, t.term, format('Load %s for %s', t.term, b.name),
            case when n_courses = 0 then 'No courses yet: import ASA''s lineup, then outlines and grading.'
                 else concat_ws('; ',
                   case when n_tbd > 0 then public.plural(n_tbd, 'course') || ' with professor TBD' end,
                   case when n_outline > 0 then public.plural(n_outline, 'course') || ' without an outline link' end,
                   case when n_grading > 0 then format('%s of %s without grading', n_grading, public.plural(n_electives, 'elective')) end) end,
            coalesce(t.bidding_opens_on, t.starts_on - 35),
            case when d >= coalesce(t.bidding_opens_on, t.starts_on - 35) - 7 then 'now' else 'soon' end;
        end if;
      end if;

      -- Live round switches, when the batch doesn't run them automatically.
      if not b.auto_live_round and t.bidding_opens_on is not null and t.bidding_closes_on is not null then
        if t.term = any (b.live_bidding_terms) and d > t.bidding_closes_on then
          return query select 'round', b.id, t.term, format('Switch %s''s round off', t.term),
            format('Bidding closed on %s. Pulse stops taking answers once it is off.', to_char(t.bidding_closes_on, 'DD Mon')),
            t.bidding_closes_on + 1, 'now';
        elsif not t.term = any (b.live_bidding_terms) and d between t.bidding_opens_on and t.bidding_closes_on then
          return query select 'round', b.id, t.term, format('Switch %s''s round on', t.term),
            format('Bidding runs %s to %s.', to_char(t.bidding_opens_on, 'DD Mon'), to_char(t.bidding_closes_on, 'DD Mon')),
            t.bidding_opens_on, 'now';
        end if;
      end if;

      -- After a term: ratings for its electives, and its material for Compass.
      if d between t.ends_on + 1 and t.ends_on + 45 then
        if t.term = any (biddable) then
          return query select 'ratings', b.id, t.term, format('Refresh faculty ratings after %s', t.term),
            'ASA publishes course and instructor ratings a few weeks after a term ends.', t.ends_on + 21, 'soon';
        end if;
        return query select 'compass-moodle', b.id, t.term, format('Add %s''s course material to Compass', t.term),
          'Download the term''s Moodle courses while access is still open, then build and check cards.', t.ends_on + 7,
          case when d >= t.ends_on + 7 then 'now' else 'soon' end;
      end if;
    end loop;
  end loop;

  select count(*) into leads from public.user_roles where role = 'aac_lead';
  if leads < 2 then
    return query select 'team', null::text, null::text, 'Add a second lead',
      public.plural(leads, 'lead') || ' can grant admin access. Two or more means access never depends on one person.',
      d, 'soon';
  end if;
end;
$$;
revoke execute on function public.ops_due_all(date) from public;
revoke execute on function public.ops_due_all(date) from anon;
revoke execute on function public.ops_due_all(date) from authenticated;

-- What's due, minus what an admin marked done, most urgent and earliest first.
create or replace function public.ops_due(p_today date default null)
returns table (kind text, cohort_id text, term text, title text, detail text, when_on date, urgency text)
language sql stable security definer
set search_path = public
as $$
  select a.* from public.ops_due_all(p_today) a
  where (auth.uid() is null or exists (select 1 from public.users where id = auth.uid() and is_admin))
    and not exists (select 1 from public.ops_done o
                    where o.kind = a.kind and o.cohort_id = coalesce(a.cohort_id, '') and o.term = coalesce(a.term, ''))
  order by a.urgency = 'now' desc, a.when_on;
$$;
revoke execute on function public.ops_due(date) from public;
revoke execute on function public.ops_due(date) from anon;
grant execute on function public.ops_due(date) to authenticated;
