-- Batches ("cohorts"). A batch is one class year on one campus, e.g. PGP Co'27 Mohali.
--
-- Term dates, the points rules, the live bidding round and term credit limits move out of
-- src/lib/termCalendar.ts, src/hooks/useBidPlan.ts and the single app_settings row into
-- per-batch rows, so the next batch needs data, not a code change. Co'27 Mohali is created
-- with exactly the values the app uses today, so nothing changes for its students.
--
-- Not done here, on purpose:
-- - courses.code stays unique. Learn's tables reference courses(code), so one course row per
--   batch needs those references reworked first (Admin screens phase).
-- - users.cohort_year and users.campus keep their defaults (2027, 'mohali') until there is a
--   batch picker at first sign-in (Handover phase). Dropping them now would leave new
--   sign-ups with no batch at all.
-- - app_settings stays in place but nothing reads it after this. Drop it once this has run
--   in production for a round.

create table if not exists public.cohorts (
  id text primary key,
  name text not null,
  class_year integer not null,
  campus text not null, -- same spelling as users.campus ('mohali')
  total_bid_points integer not null check (total_bid_points > 0),
  min_bid integer not null check (min_bid >= 0),
  reserve_per_credit integer not null check (reserve_per_credit >= 0),
  elective_credits_required numeric not null check (elective_credits_required > 0),
  live_bidding_terms text[] not null default '{}',
  term_credit_limits jsonb not null default '{}'::jsonb,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_year, campus)
);

create table if not exists public.cohort_terms (
  cohort_id text not null references public.cohorts(id) on delete cascade,
  term text not null,
  starts_on date not null,
  ends_on date not null,
  -- When the last bidding phase for this term closes. Null: the Credit Tracker treats the round as over
  -- once the term ends, which is today's behaviour.
  bidding_closes_on date,
  primary key (cohort_id, term),
  check (ends_on >= starts_on)
);

alter table public.cohorts enable row level security;
alter table public.cohort_terms enable row level security;

drop policy if exists "cohorts readable by signed-in users" on public.cohorts;
create policy "cohorts readable by signed-in users" on public.cohorts
  for select to authenticated using (true);
drop policy if exists "admins can write cohorts" on public.cohorts;
create policy "admins can write cohorts" on public.cohorts
  for all using (exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin));

drop policy if exists "cohort terms readable by signed-in users" on public.cohort_terms;
create policy "cohort terms readable by signed-in users" on public.cohort_terms
  for select to authenticated using (true);
drop policy if exists "admins can write cohort terms" on public.cohort_terms;
create policy "admins can write cohort terms" on public.cohort_terms
  for all using (exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin));

-- Co'27 Mohali, with the rules that were constants in useBidPlan.ts and the live round and
-- credit limits as they stand in app_settings at the moment this runs.
insert into public.cohorts (id, name, class_year, campus, total_bid_points, min_bid, reserve_per_credit,
                            elective_credits_required, live_bidding_terms, term_credit_limits, is_active)
select 'pgp-2027-mohali', 'PGP Co''27 Mohali', 2027, 'mohali', 4500, 100, 100, 18,
       coalesce(s.live_bidding_terms, '{}'),
       '{"Term 4":{"min":3,"max":4},"Term 5":{"min":3,"max":5},"Term 6":{"min":3,"max":4},"Term 7":{"min":3,"max":5},
         "Block Week 1":{"min":0,"max":1},"Block Week 2":{"min":0,"max":1},"Block Week 3":{"min":0,"max":1},"Block Week 4":{"min":0,"max":1}}'::jsonb
         || coalesce(s.term_credit_limits, '{}'::jsonb),
       true
from (select 1) one
left join public.app_settings s on s.id = true
on conflict (id) do nothing;

-- Term dates: ISB's "Short Calendar PGP Co'27" (Mohali, updated 2026-10-13), identical to what
-- termCalendar.ts had. Bidding close dates: the last bidding phase for each round in the "Long
-- Calendar PGP Co'27" (Mohali): Phase 3 (post-sample drop) for Terms 4-7, Phase 4 (add) for Block
-- Weeks 1-2, and Phase 2 (pre-sample drop) for Block Weeks 3-4, which list no later phase. After
-- that date the Credit Tracker asks "Did you get these?", instead of waiting for the term to end.
insert into public.cohort_terms (cohort_id, term, starts_on, ends_on, bidding_closes_on) values
  ('pgp-2027-mohali', 'Term 1',       '2026-04-20', '2026-05-31', null),
  ('pgp-2027-mohali', 'Term 2',       '2026-06-01', '2026-07-12', null),
  ('pgp-2027-mohali', 'Term 3',       '2026-07-13', '2026-08-23', null),
  ('pgp-2027-mohali', 'Block Week 1', '2026-08-24', '2026-08-30', '2026-07-29'),
  ('pgp-2027-mohali', 'Block Week 2', '2026-08-31', '2026-09-06', '2026-07-29'),
  ('pgp-2027-mohali', 'Term 4',       '2026-09-07', '2026-10-18', '2026-09-08'),
  ('pgp-2027-mohali', 'Term 5',       '2026-10-19', '2026-11-29', '2026-10-20'),
  ('pgp-2027-mohali', 'Term 6',       '2026-12-21', '2027-01-31', '2026-12-22'),
  ('pgp-2027-mohali', 'Block Week 3', '2027-02-01', '2027-02-07', '2027-01-03'),
  ('pgp-2027-mohali', 'Block Week 4', '2027-02-08', '2027-02-14', '2027-01-03'),
  ('pgp-2027-mohali', 'Term 7',       '2027-02-15', '2027-03-28', '2027-02-16')
on conflict (cohort_id, term) do nothing;

-- Every existing course belongs to Co'27 Mohali. New courses from Admin carry the admin's batch.
alter table public.courses add column if not exists cohort_id text references public.cohorts(id);
update public.courses set cohort_id = 'pgp-2027-mohali' where cohort_id is null;
alter table public.courses alter column cohort_id set not null;
create index if not exists courses_cohort_id_idx on public.courses (cohort_id);

-- The signed-in user's batch, matched on users.cohort_year and users.campus. Security definer
-- because users belongs to another app's policies; it returns only the caller's own batch id.
create or replace function public.my_cohort_id()
returns text
language sql stable security definer
set search_path = public
as $$
  select c.id
  from public.users u
  join public.cohorts c on c.class_year = u.cohort_year and c.campus = u.campus
  where u.id = auth.uid();
$$;
revoke execute on function public.my_cohort_id() from public;
revoke execute on function public.my_cohort_id() from anon;
grant execute on function public.my_cohort_id() to authenticated;

-- The caller's batch with its terms in calendar order, in one call (useCohort). Null if no batch matches.
create or replace function public.my_cohort()
returns jsonb
language sql stable
set search_path = public
as $$
  select to_jsonb(c) || jsonb_build_object('terms', coalesce(
    (select jsonb_agg(jsonb_build_object('term', t.term, 'starts_on', t.starts_on, 'ends_on', t.ends_on,
                                         'bidding_closes_on', t.bidding_closes_on) order by t.starts_on)
     from public.cohort_terms t where t.cohort_id = c.id), '[]'::jsonb))
  from public.cohorts c
  where c.id = public.my_cohort_id();
$$;
revoke execute on function public.my_cohort() from public;
revoke execute on function public.my_cohort() from anon;
grant execute on function public.my_cohort() to authenticated;

-- Bidding Pulse: a submission is open while its course's batch has that term live, and only
-- for courses in the student's own batch. Same rules as before, read from the batch instead
-- of app_settings.
drop policy if exists "own pulse submission insertable while term live" on public.pulse_check_submissions;
create policy "own pulse submission insertable while term live" on public.pulse_check_submissions
  for insert with check (
    auth.uid() = user_id and edit_count = 0
    and term in (select unnest(co.live_bidding_terms) from public.courses c join public.cohorts co on co.id = c.cohort_id
                 where c.id = pulse_check_submissions.course_id and co.id = public.my_cohort_id())
  );

drop policy if exists "own pulse submission editable up to 3x while term live" on public.pulse_check_submissions;
create policy "own pulse submission editable up to 3x while term live" on public.pulse_check_submissions
  for update using (
    auth.uid() = user_id and edit_count < 3
    and term in (select unnest(co.live_bidding_terms) from public.courses c join public.cohorts co on co.id = c.cohort_id
                 where c.id = pulse_check_submissions.course_id and co.id = public.my_cohort_id())
  ) with check (
    auth.uid() = user_id and edit_count <= 3
    and term in (select unnest(co.live_bidding_terms) from public.courses c join public.cohorts co on co.id = c.cohort_id
                 where c.id = pulse_check_submissions.course_id and co.id = public.my_cohort_id())
  );

drop policy if exists "own pulse submission removable while term live" on public.pulse_check_submissions;
create policy "own pulse submission removable while term live" on public.pulse_check_submissions
  for delete using (
    auth.uid() = user_id
    and term in (select unnest(co.live_bidding_terms) from public.courses c join public.cohorts co on co.id = c.cohort_id
                 where c.id = pulse_check_submissions.course_id and co.id = public.my_cohort_id())
  );

-- Pulse statistics: "Term 6" names a different term in every batch, so count only the
-- caller's batch. Same signatures, so existing grants stay.
create or replace function public.pulse_check_results_by_term(p_term text)
returns table(course_id uuid, respondent_count integer, min_points numeric, p25_points numeric,
              median_points numeric, p75_points numeric, max_points numeric)
language sql stable security definer
set search_path = public
as $$
  select
    s.course_id,
    count(*)::integer as respondent_count,
    case when count(*) >= 5 then min(s.bid_points_estimate) else null end as min_points,
    case when count(*) >= 5 then percentile_cont(0.25) within group (order by s.bid_points_estimate) else null end as p25_points,
    case when count(*) >= 5 then percentile_cont(0.5) within group (order by s.bid_points_estimate) else null end as median_points,
    case when count(*) >= 5 then percentile_cont(0.75) within group (order by s.bid_points_estimate) else null end as p75_points,
    case when count(*) >= 5 then max(s.bid_points_estimate) else null end as max_points
  from public.pulse_check_submissions s
  join public.courses c on c.id = s.course_id
  where s.term = p_term and c.cohort_id = public.my_cohort_id()
  group by s.course_id;
$$;

create or replace function public.pulse_check_histogram_by_term(p_term text)
returns table(course_id uuid, bucket_index integer, bucket_start numeric, bucket_end numeric, bucket_count integer)
language sql stable security definer
set search_path = public
as $$
  with mine as (
    select s.course_id, s.bid_points_estimate
    from public.pulse_check_submissions s
    join public.courses c on c.id = s.course_id
    where s.term = p_term and c.cohort_id = public.my_cohort_id()
  ),
  bounds as (
    select m.course_id, min(m.bid_points_estimate)::numeric as lo, max(m.bid_points_estimate)::numeric as hi
    from mine m
    group by m.course_id
    having count(*) >= 5
  ),
  buckets as (
    select generate_series(1, 5) as bucket_index
  ),
  -- +1 on the upper bound because width_bucket's range is [lo, hi): without it the row that
  -- is the real max would fall outside all 5 buckets.
  assigned as (
    select b.course_id, width_bucket(m.bid_points_estimate::numeric, b.lo, b.hi + 1, 5) as bucket_index
    from mine m
    join bounds b on b.course_id = m.course_id
  )
  select
    b.course_id,
    buckets.bucket_index,
    b.lo + (buckets.bucket_index - 1) * (b.hi + 1 - b.lo) / 5 as bucket_start,
    b.lo + buckets.bucket_index * (b.hi + 1 - b.lo) / 5 as bucket_end,
    coalesce(count(a.bucket_index), 0)::integer as bucket_count
  from bounds b
  cross join buckets
  left join assigned a on a.course_id = b.course_id and a.bucket_index = buckets.bucket_index
  group by b.course_id, buckets.bucket_index, b.lo, b.hi
  order by b.course_id, buckets.bucket_index;
$$;
