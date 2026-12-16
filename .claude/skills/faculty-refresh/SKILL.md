---
name: faculty-refresh
description: Refresh faculty profiles and ASA course and instructor ratings from ISB SharePoint into a database migration. Use when the user runs /faculty-refresh, asks to update faculty ratings or profiles, or /ops-check finds a ratings job due after a term.
---

# Refresh faculty and ratings

Output: a migration in `supabase/migrations/` that upserts `faculty` and inserts new `faculty_ratings` rows, plus a report. Releasing it is `/release`. Needs the user present: the sources sit behind ISB sign-in.

## Sources (ISB login)

- **Atrium Faculty list:** `/sites/atrium/_api/web/getList('/sites/atrium/Lists/Faculty')/items?$top=5000` with `Accept: application/json;odata=nometadata`. About 365 people. Fields: `Title`, `Designation` (HTML), `TypeOfFaculty`, `Academic_x0020_Area`, `Affiliation`, `ViewProfile.Url`, `OData__Photo.Url`, `FacultyRating.Url`, `FacultyRatingbefore2025`.
- **ASA FacultyRatings pages:** `/teams/Atrium2/ASA/FacultyRatings/SitePages`, items with `$select=FileLeafRef,Title,CanvasContent1`. Ratings are HTML tables in `CanvasContent1`. From AY 2025-26: 1-5 scale, overall course and instructor scores, columns like `ENVC_PGPMOH_2025-26_T7`. Before: 1-7 scale with 11 questions.

## How to read them

The Microsoft 365 connector can't read these pages. Use `fetch()` from an open `isbhydmoh.sharepoint.com` tab in the user's Chrome via the Control Chrome tool (needs Chrome → View → Developer → Allow JavaScript from Apple Events). Parse inside the page and keep only a trimmed copy; parsing a large page object on every call times out.

## Build the migration

1. Compare with what's stored (`supabase db query --linked "select name, ratings_url from faculty"`, and `select faculty_id, offering from faculty_ratings`). Only new offerings are added; existing rows stay.
2. Name matching: lineups and the list spell names differently ("DVR Seshadri" / "D V R Seshadri", "Ramakrishna Nidumolu" / "Ram Nidumolu"). Match on letters only, as the import does (`facultyKey` in `src/lib/importPlan.ts`), and list anything unmatched.
3. Rating links are sometimes wrong (one points to a misspelled page): fall back to matching ratings pages by title. Pages named "Ratings under this section are not available" have none.
4. Never average ratings or mix the 1-7 and 1-5 scales: one row per real offering, with `scale`, `campus`, `academic_year`, `term_label`, `respondents`.
5. `supabase migration new faculty_ratings_<term>`, write idempotent SQL (`on conflict do nothing` / do update), apply it twice on the test copy (`scripts/test-db.sh migrate FILE FILE`), then hand over to `/release`.

## Report

New faculty, new rating offerings per course, names not matched, pages with no ratings. Then mark the job done in Admin → Guide once released.
