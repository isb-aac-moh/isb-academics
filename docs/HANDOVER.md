# Handover runbook

How to keep ISB Academics running from one batch to the next. In the app, **Admin → Guide** shows what's due and how to do each job; [WORKFLOWS.md](WORKFLOWS.md) explains how those jobs run, and [CLAUDE.md](../CLAUDE.md) lists the commands and Claude skills. For the AAC member who owns the app after Co'27 graduates (March 2027), and for whoever helps them with code. Day-to-day admin work (batches, imports, access) is in [ADMIN_GUIDE.md](ADMIN_GUIDE.md); this file covers the rest.

## Who owns what

| Thing | Where | Owned by | Notes |
|---|---|---|---|
| Code | GitHub `isb-aac-moh/isb-academics` | AAC account | Add the next owner as a collaborator |
| Hosting | Vercel team `isb-aac`, Hobby plan | AAC account | Deploys `main` automatically. On Hobby, commits authored by anyone without deploy rights are silently not deployed ([ARCHITECTURE.md](ARCHITECTURE.md#hosting-and-deploys)) |
| Database and sign-in | Supabase project "Pulse of isb" (`ujnrgvmbahbepdnahtle`), Mumbai region, free plan | **Eshan's personal Supabase organisation** | Move to an AAC organisation before handover (below) |
| Analytics | PostHog project 596443 | To confirm | Session replay and events |
| Calendars, outlines, ratings | ISB SharePoint | ISB | Links in [DATA_MODEL.md](DATA_MODEL.md#source-of-truth-for-courseprogramme-data) |

**Owner after Co'27:** _name, email_ (to be named by 28 Feb 2027)
**Fallback with account access:** _someone in ASA or ISB IT_ (so access never depends on one student)

## The year at a glance

Dates follow ISB's 2026-27 calendar; the next year's tentative calendar runs one day earlier throughout.

| When | What | Where |
|---|---|---|
| As soon as ISB publishes the next short calendar | Create the next batch, check its term dates and points rules | Admin → Batches |
| Before the new batch registers (about 10 April) | Switch the new batch on, so its students can pick it at first sign-in | Admin → Batches |
| Every term, before its bidding opens | Import the lineup, outline links and grading; Term setup reads "Ready" | Admin → Import, Term setup |
| When ISB's long calendar is out | Set each term's "Bidding closes" date (the last bidding phase) | Admin → Batches → Term dates |
| Each bidding round | Switch the term live, then off when it closes | Admin → Overview |
| Every month | Back up the database | `/backup` or `scripts/backup.sh` (below) |
| Every Monday | See what's due and prepare it | `/ops-check`, scheduled on the owner's computer ([WORKFLOWS.md](WORKFLOWS.md#running-ops-check-on-a-schedule)) |
| Each new council | At least two leads; remove people who have left | Admin → Team |

Admin → Guide works out which of these is due from each batch's calendar, and `/ops-check` in Claude Code prepares the files for them. With automatic rounds switched on (Batches), the live round follows the bidding dates by itself.

## Changing the code safely

Never try a change against the live database. Students' plans, grades and Pulse answers are real.

1. Work on a branch.
2. Run `scripts/test-db.sh setup` (needs Docker). It copies the live structure and the course catalogue, but no student data, into a database on your computer, and points `npm run dev` at it. Add test accounts with `scripts/test-db.sh user EMAIL PASSWORD [admin]`.
3. New database changes go in `supabase/migrations/` (create them with `supabase migration new NAME`). Apply each one twice with `scripts/test-db.sh migrate FILE FILE`: a migration must be safe to rerun.
4. `npm test`, `npm run lint`, `npm run build`, and check the change in the browser.
5. Open a pull request. CI runs the same checks.
6. **Release order:** run `supabase db push` (after `supabase db push --dry-run` shows only your new files), then merge. The new code often relies on the new database, so it must not go live first.
7. `scripts/test-db.sh stop` when done.

Rules that have bitten before: always use the Supabase CLI, never the dashboard's SQL editor, or the migration history drifts. New `security definer` functions must revoke execute from `public` **and** `anon`.

## Backups

The free plan keeps no backups you can restore. Once a month, and before any risky change:

```bash
scripts/backup.sh "/path/to/AAC OneDrive/ISB Academics backups"
```

It writes the structure and all data, including sign-in accounts, as two dated files. They hold students' personal data: keep them only in an AAC-controlled folder and never commit or share them. The script was checked for syntax only before the 16 Dec 2026 release, so the first person to run it should confirm both files are written.

**To restore** into a fresh Supabase project: load the `-schema.sql` file, then the `-data.sql` file, with `psql`, then point Vercel's `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at the new project and redeploy. Upgrading to the Pro plan (about $25 a month) adds daily backups you can restore from the dashboard.

## Keeping the database awake

Supabase pauses a free project after 7 days with no requests, which takes the app offline until someone clicks Restore in the dashboard. The gap between batches can be that long. The `Keep the database awake` GitHub Action asks it one harmless question every morning. GitHub switches scheduled actions off after 60 days without a commit; if that happens, re-enable it under Actions.

## Moving the database to an AAC account

Today the Supabase project sits in Eshan's personal organisation, so only he can manage it. Before handover:

1. Sign in to [supabase.com](https://supabase.com) with the AAC account and create an organisation (free plan is fine).
2. Invite Eshan's account to it as an owner.
3. Eshan opens the project → Project Settings → General → **Transfer project**, and picks the AAC organisation. Check Supabase's current conditions for transfers first.
4. Nothing else changes: the project's address, keys, data and sign-in stay the same, so students notice nothing and Vercel needs no update.
5. Re-link the CLI on each computer: `supabase link --project-ref ujnrgvmbahbepdnahtle`.
6. Remove Eshan from the organisation once the new owner can sign in.

## Who can get in

- **Sign-in:** any `@isb.edu` address, plus the exact addresses in the `allowed_outside_emails` table (today the AAC gmail and Eshan's alumni address). The database refuses anything else when an account is created.
- **Admin access:** only through roles (Admin → Team). Leads grant and remove it; every change is logged. Nobody can make themselves an admin.
- **Batch:** each account belongs to one batch, picked at first sign-in. Admins can move someone (Admin → Batches → Move a student).

## Student data

The app holds students' bid plans, results, grades, Pulse answers, Learn progress and answers to onboarding. Only the student can read their own; aggregates (Pulse) appear only above 5 respondents; admins see none of it. If a student asks for their data to be deleted, delete their row in `auth.users` from the Supabase dashboard (Authentication → Users): their profile, plans, results, grades, Pulse answers, Learn progress and roles go with it. If the delete is refused, they created places or WhatsApp groups in the retired isb-explorer app; delete those rows in `places` and `wa_groups` first.

## Handover checklist (by 28 February 2027)

- [ ] Owner and fallback named above, both with access to GitHub, Vercel and Supabase
- [ ] Supabase project moved to the AAC organisation
- [ ] At least two leads in Admin → Team who stay after March
- [ ] Next batch created in Admin → Batches, dates checked against ISB's short calendar
- [ ] A backup taken and restored once into a test project
- [ ] PostHog project owner confirmed
- [ ] The new owner has run `scripts/test-db.sh setup` once and released one small change
