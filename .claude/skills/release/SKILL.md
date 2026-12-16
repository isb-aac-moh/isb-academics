---
name: release
description: Ship a change to ISB Academics safely - test copy, checks, pull request, database changes first, then merge and verify the live site. Use when the user runs /release, asks to ship, deploy, merge or make a change live, or another workflow hands over a migration.
---

# Release a change

Order matters: the database changes go live before the code that needs them. Production changes need the user's yes.

1. **Branch:** work on a branch off a freshly fetched `main`. Commits as `isb-aac-moh` (`gh auth status`; `gh auth switch --user isb-aac-moh`). On Vercel's Hobby plan a commit by anyone else is silently not deployed.
2. **Test copy:** `scripts/test-db.sh setup` (Docker), then `scripts/test-db.sh migrate FILE FILE` for each new migration (twice: it must be safe to rerun). Try the change in the browser on `npm run dev` with accounts from `scripts/test-db.sh user ...`. Stop with `scripts/test-db.sh stop`.
3. **Checks:** `npm test`, `npm run lint` (0 errors), `npm run build`.
4. **Docs:** update what the change affects: `docs/PRODUCT.md`, `docs/DATA_MODEL.md` (and its migration list), `docs/ADMIN_GUIDE.md`, `docs/ROADMAP.md`, `docs/WORKFLOWS.md`.
5. **Pull request:** push, `gh pr create`, wait for CI.
6. **Database:** copy `supabase/.temp` from the main checkout into a worktree if needed, then `supabase db push --linked --dry-run`. It must list only your new files; anything else means another branch pushed first: stop and ask. Then, with the user's yes, `supabase db push --linked`.
7. **Merge:** `gh pr merge <n> --merge`. Vercel deploys `main` in about a minute.
8. **Verify:** the live site serves the new code (a string from your change in `/assets/index-*.js`), and a read-only query shows the database as expected. Report what you checked.

Never: the dashboard's SQL editor (migration history drifts), `supabase migration repair --status reverted`, a service-role key in a `VITE_` variable, force-pushes to `main`.
