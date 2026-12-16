# Workflows

Every recurring job that keeps ISB Academics running, when it's needed, and how it runs. For admins the same jobs appear as step-by-step playbooks in **Admin → Guide**; this file is the developer's view.

## How a job comes up

Nothing runs on a fixed "every day" timer except two small checks. Jobs come up when the calendar makes them relevant:

1. **`ops_due()`**, a database function, works out what's due from each batch's term dates, bidding dates and what's already loaded (courses, professors, outlines, grading, leads). Admins see it in Admin → Guide and at the top of Overview.
2. **`/ops-check`**, a Claude skill, reads the same list once a week, prepares the files for anything due (import sheets, reports) and says what a person must do. It never changes what students see.
3. A person applies the prepared work in Admin (Import, Batches, Overview) or approves a release.

```
calendar + data ──> ops_due() ──> Admin → Guide (people)
                            └──> /ops-check weekly (Claude) ──> prepared sheets + report ──> Admin → Import
```

## The jobs

| Job (`kind`) | When it comes up | Runs as | Reads | Produces | A person then |
|---|---|---|---|---|---|
| New batch (`new-batch`) | Last 4 months of the newest batch; "switch on" from 30 days before the next batch's Term 1 | `/new-batch`, then Admin → Batches | ISB short and long calendars (SharePoint, Microsoft 365 connector) | `dates.tsv` | Creates the batch, pastes dates in Import → Term dates, switches it on |
| Bidding dates (`calendar`) | A term with bidding starts within 90 days and lacks open or close dates | `/new-batch` | Long calendar | `dates.tsv` | Pastes in Import → Term dates |
| Load a term (`term-load`) | From 30 days before a term's bidding opens until it closes, while courses, professors, outlines or grading are missing | `/term-load <term>` | Lineup page (Chrome), outline PDFs (Microsoft 365 connector) | `lineup.tsv`, `outlines.tsv`, `grading.tsv`, report | Pastes each in Admin → Import; Term setup reads Ready |
| Live round (`round`) | A term is live after its bidding closed, or not live while bidding is open | Automatic nightly if the batch has it on; else an admin | `cohort_terms` bidding dates | `cohorts.live_bidding_terms` | Switches in Admin → Overview (manual batches only) |
| Ratings (`ratings`) | 1 to 45 days after a term with bidding ends | `/faculty-refresh` | Atrium Faculty list, ASA FacultyRatings pages (Chrome) | A migration | Releases it (`/release`), marks done in Guide |
| Compass (`compass-moodle`) | 1 to 45 days after any term ends | `/compass-moodle <term>` | Moodle (the student's own session) | Checked cards, a data file | Samples cards, approves the upload, marks done in Guide |
| Team (`team`) | Fewer than two leads | Admin → Team | `user_roles` | | Adds a lead |
| Backup | Monthly, and before risky changes (not in `ops_due()`: backups live outside the database) | `/backup` (`scripts/backup.sh`) | The live database | Two dated SQL files in an AAC folder | Keeps the folder private |
| Learn content | When a course needs study material | `/learn-content` | Course material | A migration | Releases it |
| Release | Any code or database change | `/release` | | A merged PR, migrations applied first | Approves the database push |

Two things run on timers because they must:

- **`sync-live-rounds`** (pg_cron, 00:05 IST daily): for batches with automatic rounds on, sets the live round to the terms whose bidding window includes today. Writes only when it changes.
- **Keep the database awake** (GitHub Actions, 08:47 IST daily): one harmless request so the free-plan project isn't paused between batches.

## Running `/ops-check` on a schedule

The weekly check needs Claude Code with the Microsoft 365 connector and the Supabase CLI on the owner's computer, so it's scheduled there, not in the cloud. Since 16 Dec 2026 Eshan's computer runs it as the Claude desktop app's scheduled task `isb-academics-ops-check`, Mondays at 9am, while the app is open (a missed run happens on the next launch). It reads the latest `/ops-check` instructions from `main`, prepares sheets, and writes a report to `~/ISB-Academics-ops/reports/`; it never writes to production. Parts that need Chrome signed in to SharePoint or Moodle are skipped and named in the report.

A new owner sets it up on their own computer by asking Claude in the desktop app: "Every Monday at 9am, run /ops-check in the isb-academics repository." Then pause or delete the old owner's task.

Environment: `ISB_OPS_DIR` (prepared files and reports, default `~/ISB-Academics-ops`), `ISB_BACKUP_DIR` (backups, an AAC-controlled folder), `ISB_TESTDB_DIR` (the local test copy, default in the system temp folder).

## Where the sources are

| Source | Where | How to read it |
|---|---|---|
| Short and long calendars | `/sites/CourseDetails/Shared Documents/General/PGP_<Campus>/<YYYY-YYYY>/Academic Calendar/` | Microsoft 365 connector: `sharepoint_search`, `read_resource` |
| Course outlines | `.../PGP_<Campus>/<YYYY-YYYY>/Course_Outlines/Term N/<CODE>_2NN.pdf` | Same; outlines follow one template, grading blocks in the last 40% |
| Course lineup | `/sites/atrium/Programmes/PGP/ASA-PGP-<YYYY-YY>/<Campus>-<YYYY-YY>/Pages/Lineup_...aspx` | Classic page: Chrome signed in to SharePoint (Control Chrome) |
| Programme rules, Flexi Core, core courses | ASA's Student Manual pages (links in [DATA_MODEL.md](DATA_MODEL.md#source-of-truth-for-courseprogramme-data)) | Chrome |
| Faculty list, ratings | `/sites/atrium/Lists/Faculty`, `/teams/Atrium2/ASA/FacultyRatings/SitePages` | `fetch()` in a signed-in SharePoint tab (Control Chrome) |
| Course material | elearn.isb.edu (Moodle) | `scripts/compass/moodle_pull.js` in the student's own tab, with `moodle_receiver.py` |

## Rules every workflow follows

- Prepared files and reports stay outside the repository. Students' personal data is never printed or committed.
- Nothing reaches students without a person: imports show a review first; database changes go through `/release`; Compass uploads need a yes.
- "Not stated in the outline" is never replaced with a guess.
- Moodle cookies, tokens and passwords are never asked for, stored or printed.
