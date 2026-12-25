-- Block week backups (Registro's email of 25 Dec 2026): a student bids on one primary course and
-- one backup per block week. This marks a planned course as the backup. Every existing row stays
-- a primary, so no plan's credits or points change. Safe to rerun.
alter table public.bid_plan_entries
  add column if not exists is_backup boolean not null default false;

-- Backups exist only in block weeks.
alter table public.bid_plan_entries drop constraint if exists bid_plan_entries_backup_block_week_only;
alter table public.bid_plan_entries
  add constraint bid_plan_entries_backup_block_week_only check (not is_backup or term like 'Block Week %');

-- One backup per student per block week.
create unique index if not exists bid_plan_entries_one_backup_per_block_week
  on public.bid_plan_entries (user_id, term) where is_backup;
