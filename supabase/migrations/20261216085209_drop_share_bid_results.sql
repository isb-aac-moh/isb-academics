-- Remove the "share what I paid with future batches" consent added in 20261216080911_onboarding.sql.
-- Eshan's decision (16 Dec 2026): a past batch's paid points don't help the next one (every
-- year's demand is different), and publishing them works against closed bidding. Nothing read
-- the answers. Apply this only after the code that stopped asking is live: the earlier code
-- writes this column.
alter table public.student_academic_profiles drop column if exists share_bid_results;
