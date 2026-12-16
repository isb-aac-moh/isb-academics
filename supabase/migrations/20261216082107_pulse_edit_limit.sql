-- Bidding Pulse: every edit counts, whatever the request says.
--
-- The update policy only checked that edit_count stayed at 3 or less, so a hand-made request
-- could send edit_count = 0 and edit forever. The database now sets edit_count to the old value
-- plus one on every update, so the policy's limit of 3 holds. The app already sends old + 1,
-- so nothing changes for students. (Removing a submission and submitting again still starts
-- over; removing is allowed on purpose while the round is live.)

create or replace function public.pulse_count_edit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.edit_count := old.edit_count + 1;
  return new;
end;
$$;

drop trigger if exists pulse_check_submissions_count_edit on public.pulse_check_submissions;
create trigger pulse_check_submissions_count_edit before update on public.pulse_check_submissions
  for each row execute function public.pulse_count_edit();
