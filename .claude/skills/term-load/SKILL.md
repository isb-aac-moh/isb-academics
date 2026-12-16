---
name: term-load
description: Prepare a term's course lineup, outline links and grading details from ISB SharePoint as sheets for Admin → Import, before its bidding round. Use when the user runs /term-load, asks to load or prepare a term (Term 4-7, Block Week 1-4), or /ops-check finds a term-load job due.
---

# Load a term from SharePoint

Output: three tab-separated files the admin pastes into Admin → Import (Course lineup, Outline links, Grading details), plus a short report. This skill never writes to the database: the Import screen shows every change and an admin applies it.

Folder: `${ISB_OPS_DIR:-$HOME/ISB-Academics-ops}/<batch id>/<term>/` (for example `pgp-2027-mohali/Term 7/`). Keep it outside the repository.

## 0. Which batch and term

The user names the term; the batch is the one switched on for that term's year. Get the batch, its class year and what's already loaded:

```bash
supabase db query --linked -o json "select c.code, c.name, c.professor, c.is_core, exists(select 1 from resources r where r.course_id=c.id and r.resource_type='Course Outline') as outline, exists(select 1 from course_grading_profiles g where g.course_id=c.id) as grading from courses c where c.cohort_id='<batch id>' and c.term='<term>' and c.is_active order by c.code"
```

The academic year folder is the batch's year minus one to the batch's year (Co'27 → `2026-2027`, `2026-27`).

## 1. Lineup → `lineup.tsv`

Source: ASA's lineup page for the year and campus, e.g. `https://isbhydmoh.sharepoint.com/sites/atrium/Programmes/PGP/ASA-PGP-2026-27/Mohali-2026-27/Pages/Lineup_Mohalil_2026-27_Core_and_Elective.aspx` (the year changes; the "Mohalil" typo is ISB's). Find next year's from the PGP home page if the link has moved.

This is a classic SharePoint page: the Microsoft 365 connector can't read it. Read it in the user's signed-in Chrome (Control Chrome tools: open the page, then `get_page_content`). If Chrome isn't signed in, stop and ask the user to sign in.

Write one row per course in the term, with the header row exactly:

```
code	name	term	credits	professor	concentrations	specializations	core	academic_area	overview_video_url
```

- `professor`: as the lineup writes it, several separated by " / ". Leave TBD as `TBD`.
- `concentrations`, `specializations`: only the six concentrations and four specializations the app knows, separated by `;`. Leave the column blank if the lineup doesn't say; then the import keeps what's stored.
- `core`: `yes` or `no`.
- Match codes to the batch's existing codes where they are the same course (ISB spells some two ways, e.g. CDMA and CDMA2). Name each mismatch in the report.

## 2. Outline links → `outlines.tsv`

Outlines are PDFs at `/sites/CourseDetails/Shared Documents/General/PGP_Mohali/<YYYY-YYYY>/Course_Outlines/<Term N>/<CODE>_2<n><n>.pdf`. Use the Microsoft 365 connector: `sharepoint_search` (`fileType: pdf`, `folderName` the term) to list them with their `webUrl`. File names are irregular sometimes (`CTFI_267.pdf`, `NEGA 2_276.pdf`): match by code, and keep the link as published.

```
code	outline_url
```

## 3. Grading → `grading.tsv`

Read each elective's outline with the connector's `read_resource` (the `file:///` uri from search; outlines run 4-17 pages and the grading blocks sit in the last 40%, so start around page 4). Every outline follows ISB's template:

- `Evaluation Components` / grading table: the split. Count quizzes as exam weight. Numbers must add to 100.
- `Group Information`: size, whether groups can cross sections, how they're formed.
- `Peer Evaluation Component`: present only when there is one; its absence is a "no" only if you read the whole region around `Course Pack Distribution`.
- `Attendance & Punctuality`: a link to ISB policy, or the course's own rule.

Header and rules are the app's own: copy them from Admin → Import → Grading details → "Copy AI instructions", or from `GRADING_PROMPT` in `src/lib/importPlan.ts`. **A blank cell means the outline doesn't say. Never fill in ISB's default.**

Use subagents for many outlines (one per few courses), and have each report only rows, never outline text.

## 4. Report → `report.md`

Courses added, renamed or missing compared with what's stored; outlines not found; outlines whose grading was unclear (and why); professors with no faculty profile (the import lists them too). Then tell the user: Admin → Import, paste lineup, then outlines, then grading, read each review, apply; Term setup should read Ready.
