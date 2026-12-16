---
name: new-batch
description: Prepare a batch's term dates and bidding dates from ISB's short and long academic calendars on SharePoint, as a sheet for Admin → Import → Term dates. Use when the user runs /new-batch, asks to set up the next batch or its calendar, or /ops-check finds a new-batch or calendar job due.
---

# A batch's calendar from ISB's calendars

Output: `${ISB_OPS_DIR:-$HOME/ISB-Academics-ops}/<batch id>/dates.tsv` for Admin → Import → Term dates, and a short report. The batch itself is created by an admin in Admin → Batches (it copies rules and course list); this skill prepares its dates. It never writes to the database.

## 1. Find the calendars

With the Microsoft 365 connector, `sharepoint_search` for `Short Calendar PGP Co'<YY>` and `Long Calendar PGP Co'<YY>` (`fileType: pdf`). Use the campus's folder (`PGP_Mohali`, not `PGP_Hyderabad`). They live in `/sites/CourseDetails/Shared Documents/General/PGP_<Campus>/<YYYY-YYYY>/Academic Calendar/`. A new batch often has only a tentative short calendar at first; that's fine for term dates.

Read them with `read_resource` (the short one is one page).

## 2. Write the dates

```
term	starts_on	ends_on	bidding_opens_on	bidding_closes_on
```

- Terms 1-7 and Block Weeks 1-4, start and end from the short calendar.
- For terms with bidding (Terms 4-7, Block Weeks 1-4), from the long calendar: `bidding_opens_on` is Phase 1 (registration) day 1; `bidding_closes_on` is the last phase listed for that round (Phase 3 post-sample drop for terms; Phase 4 add or Phase 2 for block weeks). Block Weeks 1 and 2 share one round, as do 3 and 4.
- No long calendar yet: leave both bidding columns blank. The import keeps what's stored, and ops-check asks again later.
- Dates may be written as the calendar writes them (07-Sep-2026, 18-07-2026); the import reads both.

## 3. Report

The rows, which came from which calendar, anything that differs from last year's pattern by more than a week, and what to do: Admin → Batches (create the batch first if it doesn't exist), then Admin → Import → Term dates, paste, review, apply.
