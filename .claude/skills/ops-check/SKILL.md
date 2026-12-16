---
name: ops-check
description: Weekly check of what ISB Academics needs this week, from the database's ops_due() planner and the backup folder, then prepares the files for anything due. Use when the user runs /ops-check, asks what's due or what to do next for the app, or a scheduled run starts it.
---

# What's due for ISB Academics

Run from this repository. Everything here prepares or reports; nothing changes what students see.

## 1. Ask the planner

```bash
supabase db query --linked -o json "select urgency, kind, cohort_id, term, title, detail, when_on from public.ops_due()"
```

(The CLI runs as the database owner, so the admin check is skipped.) If the CLI isn't linked, run `supabase link --project-ref ujnrgvmbahbepdnahtle` first, or use the Supabase connector's `execute_sql` with the same query.

Each row's `kind` names the workflow:

| kind | Do this |
|---|---|
| `term-load` | Run `/term-load <term>` for that term. It writes import sheets; it doesn't import them |
| `calendar`, `new-batch` | Run `/new-batch` (dates only when the batch exists) |
| `round` | Report it. An admin switches the round in Admin → Overview, or turns on automatic rounds in Batches |
| `ratings` | Report it; `/faculty-refresh` needs Chrome signed in to SharePoint, so run it only when the user is present |
| `compass-moodle` | Report it; `/compass-moodle` needs the user's own Moodle session, never run it unattended |
| `team` | Report it |

## 2. Check the backup

Look in the backup folder (`ISB_BACKUP_DIR`, else ask) for the newest `isb-academics-YYYY-MM-DD-data.sql`. If it's more than 30 days old, or missing, add "Back up the database" to the report. Run `/backup` only if the user is present and agrees.

## 3. Prepare and report

- Run the workflows the table says to run, one at a time, for items marked `now` first.
- Write the report to `${ISB_OPS_DIR:-$HOME/ISB-Academics-ops}/reports/YYYY-MM-DD.md`: each item, what you prepared (file paths), and what a person must do next (which Admin tab, which button).
- End with a short summary for the user: what's due, what's ready to paste, what needs them.

## Rules

- Never write to the production database, upload files, merge, or deploy from this skill. Those go through Admin screens or `/release`, with a person's yes.
- Never print students' personal data. Counts are fine.
- If nothing is due, say so in one line and stop.
