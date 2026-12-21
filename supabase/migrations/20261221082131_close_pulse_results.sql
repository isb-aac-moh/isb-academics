-- The Bidding Pulse page is gone from the app. Its two results functions still
-- returned the cohort's bid range for any live course with 5+ old answers to any
-- signed-in student who called them directly. Nothing in the app calls them now,
-- so nobody can run them any more. The functions and the old answers stay in
-- place (nothing is deleted); grant execute to authenticated again to undo.
-- Safe to rerun: revoking a privilege that is already gone does nothing.

revoke execute on function public.pulse_check_results_by_term(text) from public, anon, authenticated;
revoke execute on function public.pulse_check_histogram_by_term(text) from public, anon, authenticated;
