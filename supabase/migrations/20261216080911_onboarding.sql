-- Onboarding: what a new account is asked once, stored on the student's own profile row.
--
-- onboarded_at: when the person finished first-sign-in setup (background and goals). Everyone who
--   had an account before this ran counts as set up, so only new accounts see those steps.
-- share_bid_results: whether future batches may see this student's actual paid points as part of
--   a range (only shown when 5 or more people shared, never with names). Null means not asked yet,
--   so every student, new or existing, is asked once. Nothing reads it yet: it is collected now
--   for the planned "what last batch paid" view, because a batch can't be asked after it leaves.

alter table public.student_academic_profiles add column if not exists onboarded_at timestamptz;
alter table public.student_academic_profiles add column if not exists share_bid_results boolean;

update public.student_academic_profiles set onboarded_at = coalesce(onboarded_at, now());

-- Existing accounts that never opened the Planner get an empty profile marked as set up, which is
-- the same as what the app already assumed for them.
insert into public.student_academic_profiles (user_id, onboarded_at)
select u.id, now() from public.users u
where not exists (select 1 from public.student_academic_profiles p where p.user_id = u.id)
on conflict (user_id) do nothing;
