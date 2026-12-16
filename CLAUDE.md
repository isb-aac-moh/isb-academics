# ISB Academics: working in this repository

The academic home for ISB PGP students: Learn, Credit Tracker, Bidding Planner, Pulse, Term Dossier, Course Resources, Compass, and Admin. Run by the Academic Affairs Council (AAC); built for many batches (cohorts) at once. Start with [README.md](README.md), then [docs/WORKFLOWS.md](docs/WORKFLOWS.md) for recurring jobs and [docs/HANDOVER.md](docs/HANDOVER.md) for ownership.

## Commands

```bash
npm run dev            # http://localhost:5174 (fixed port: it's the only local sign-in redirect allowed)
npm test               # vitest: credit, budget, GPA, imports, onboarding, sheets
npm run lint           # must be 0 errors (React Compiler warnings are expected)
npm run build          # typecheck + production build
scripts/test-db.sh setup | migrate FILE... | user EMAIL PASSWORD [admin] | stop
scripts/backup.sh FOLDER
supabase db push --linked --dry-run   # then without --dry-run, with the owner's yes
```

By default `npm run dev` uses the **production** database. Run `scripts/test-db.sh setup` first to work on a private copy (catalogue only, no student data).

## Skills (in `.claude/skills/`)

| Skill | For |
|---|---|
| `/ops-check` | What's due this week (from `ops_due()`), and prepare it |
| `/term-load <term>` | Lineup, outline links, grading from SharePoint → sheets for Admin → Import |
| `/new-batch` | Term and bidding dates from ISB's calendars → sheet for Import → Term dates |
| `/faculty-refresh` | Faculty profiles and ASA ratings → a migration |
| `/compass-moodle <term>` | Moodle material → checked Compass cards |
| `/learn-content` | Learn sessions, concepts, questions via the generator pipeline |
| `/release` | Test copy, checks, PR, database first, merge, verify |
| `/backup` | Monthly backup to the AAC folder |

## Rules

- **Release order:** `supabase db push` before merging code that needs it. Check the dry run lists only your files.
- **Migrations:** create with `supabase migration new`; apply only with the CLI, never the dashboard's SQL editor; make them safe to rerun; apply twice on the test copy. Never `migration repair --status reverted`.
- **New `security definer` functions:** revoke execute from `public` **and** `anon`.
- **Batches:** every course, term date and rule belongs to a batch (`cohorts`). Anything that filters by term must also filter by batch. Students only see their own batch (`useCourses`, `my_cohort()`).
- **Access:** admin rights come only from `user_roles` (leads grant them in Admin → Team); the app has no write rights on `users`. Sign-in is `@isb.edu` plus `allowed_outside_emails`, enforced in `handle_new_user()`.
- **Product rules:** never recommend what to bid; never submit anything to Registro; never show a batch what an earlier batch bid or paid; aggregates only above 5 respondents; "Not stated in the outline" over a guess; soft-disable courses, never delete them.
- **Git:** commit as `isb-aac-moh` (Vercel Hobby skips other authors); branch off fresh `main`; never force-push `main`.
- **Data:** student data, Moodle files, Compass build files and backups stay out of git and out of logs. Never ask for or print a Moodle cookie or token.
- **Docs:** a change updates the docs it touches (PRODUCT, DATA_MODEL and its migration list, ADMIN_GUIDE, ROADMAP, WORKFLOWS).

## Where things live

`src/pages/` (one file per page; `admin/` for Batches, Term setup, Import, Guide, Team), `src/hooks/` (one hook per data source), `src/lib/` (pure logic with tests: `creditProgress`, `cohort`, `importPlan`, `sheet`, `onboarding`), `src/learn/`, `src/compass/`, `supabase/migrations/`, `scripts/` (test copy, backup, Compass pipeline in `scripts/compass/`), `docs/`.
