# Product guide

What each tool does, from a student's point of view, and the rules behind it. For why the product exists and how it should sound, see [VISION.md](VISION.md). For how it is built, see [ARCHITECTURE.md](ARCHITECTURE.md). For the Learn section in depth, see [LEARN.md](LEARN.md).

## Who it's for

PGP students at ISB during their programme year, one batch at a time. It was built for Co'27 at Mohali (July 2026 to March 2027) and is set up so each later batch gets its own courses, dates and rules. Anyone with an `@isb.edu` Microsoft account can sign in. AAC members with admin access run the content and settings for their batch.

The app is shaped around the programme's calendar:

- **Terms 1 to 3** are core courses plus Flexi Core picks in Terms 2 and 3. No bidding. Students mostly use Learn and Course Resources here, and log grades in the Credit Tracker.
- **Terms 4 to 7 and Block Weeks 1 to 4** are electives, won by bidding. This is where the Bidding Planner and Term Dossier matter.
- **All year**, the Credit Tracker is the home page and the running record.

## Product rules that apply everywhere

These were explicit decisions, and they show up in several tools.

1. **Never recommend what to bid or which course to take.** The app shows where a student stands against goals they set themselves. "Matches your role" style tags are informational and never used to rank courses. The Dossier's "Build the term" describes a mix of courses without scoring it.
2. **Nothing is submitted anywhere.** The bid plan is a personal notebook. It is not connected to Registro.
3. **Never average things that shouldn't be averaged.** Faculty ratings always show one real, labelled offering (course, campus, year), never a blended score. Ratings on the old 7-point scale and new 5-point scale are never mixed.
4. **No bidding data from other students is shown.** Bidding Pulse, which showed a live round's anonymous estimates, was removed on 2026-12-21. Nothing is carried from one batch to the next: a batch never sees what an earlier batch bid or paid.
5. **"Not stated" is not a guess.** If a course outline doesn't say whether attendance is mandatory, the app says "Not stated in the outline" rather than assuming ISB's default.
6. **Soft-disable, don't delete.** Courses are hidden with a switch, never deleted, because ISB has brought dropped courses back before.
7. **Colour is never the only signal.** Tags, warnings and statuses always carry text.

## Credit Tracker (`/tracker`, the home page)

The record of what actually happened, kept separate from what a student planned.

What the student sees, top to bottom:

1. **Four stat cards:** elective credits secured (out of 18), bid points remaining, points paid so far, overall GPA (out of 4.0). A red banner appears if the student has spent into their reserve.
2. **"Did you get these?"** Once a term's dates have passed, every planned bid for that term that hasn't been resolved shows up here. The student enters what they actually paid and taps "Got it", or taps "Didn't get it". A block week backup is labelled, and drops off once the student confirms they got the primary.
3. **Concentration and specialization progress:** credits toward each target, out of the 6 needed.
4. **Term 1 to 3 grades:** core courses and the student's Flexi Core picks are listed automatically. Picking a grade saves it.
5. **Log a confirmed course:** add an elective by hand with points paid and an optional grade.
6. **Your confirmed courses:** grouped by term, collapsed by default, with editable points and grades and a Remove button. Cross-listed courses show a picker for which concentration they count toward.

Rules:

- **GPA** uses ISB's grade points (A=4, A-=3.5, B=3, B-=2.5, C=2, C-=1.5, D=1, F=0), weighted by credits. Pass/Fail courses are left out. C, B and A- were checked against a real transcript; the others follow the same step.
- **Bid points remaining** = 4,500 − points spent − exchange points − reserve. The reserve is 100 points for each credit still needed to reach 18. Going negative is a warning, not a block.
- **Elective credits** count the Flexi Core course a student converted to an elective (only the third pick in a term converts) plus courses in biddable terms.
- **Term dates and points rules** belong to the student's batch, stored in the `cohorts` and `cohort_terms` tables. Co'27's come from ISB's Co'27 calendar and the Elective Bidding FAQ.

## Bidding Planner (`/planner/:step`)

A guided flow in five steps. Any step can be opened directly. Two tiles stay visible at the top throughout: elective credits (X of 18) and bid points remaining. On a phone, Back and Continue stick above the bottom navigation bar.

### 1. Your Background

- Undergraduate field, work-ex domain and role (used only for the soft relevance tags).
- Flexi Core courses taken in Terms 2 and 3 (minimum 2, maximum 3 per term; only one of BACF2 and BANM2). Picking a third asks which one converts to an elective.
- Any failed "gating" core course. Failing one of five specific core courses permanently closes a concentration (from the Elective Bidding FAQ).

Every change saves immediately. If a save fails, the change is rolled back and an error is shown.

### 2. Your Goals

Up to two concentrations (or none) and one industry specialization (or none/undecided). ISB allows at most two concentrations and one specialization on a transcript.

Concentrations: Entrepreneurship, Finance, Marketing, Operations Management, Information Technology Management, Strategy and Leadership.
Specializations: Healthcare, Manufacturing, Public Policy, Infrastructure.

### 3. Your Plan

- **One card per target concentration or specialization**, with a progress bar out of 6 credits. If a failed gating course has closed it, the card turns red and says so.
- **Courses grouped by term.** Terms the admin has marked as the live bidding round are open at the top under "Live now". Other terms are collapsed, with the next one pre-opened.
- **A General Electives card** for courses outside all chosen areas.
- **Each course row** shows the name, professor, term, credits, links to the outline and overview video, a "Profile" link to a side panel with faculty details and resources, "counts toward" tags, and soft relevance tags ("Matches your role", "Connects to your undergrad", "Builds on a Term 2/3 course you already took").
- **Adding a course** takes a points amount. It is blocked if the points exceed what's available, or if the term would go over its admin-set maximum credits.
- **Block week backups** (Registro, 25 Dec 2026): once a block week has a course, its other courses offer "Add as backup", one per block week. A backup counts toward no credits, and the budget holds only the higher of the two bids (300 primary and 200 backup holds 300). "Make primary" on the backup swaps the two, and each bid stays with its course, as in Registro. If the primary is removed, the Planner asks whether to make the backup the primary, and keeps it as a backup unless they say yes, because dropping a primary doesn't trigger the backup in Registro either. A block week holding two ordinary courses (after ISB moves one into it) offers "Make backup" on each.
- **Cross-listed courses** (tagged to two or more concentrations) show chips to pick which concentration they count toward. ISB's FAQ Q45 says a course counts toward only one. The default is the first of the student's targets that the course matches.

### 4. Your Term

Only shows the terms the admin has marked live. If nothing is live, it says so.

For each live term:

- For courses already in the plan that have a grading profile (a block week backup is labelled but left out of these numbers): total mid-terms, end-terms and quizzes, and the split between individual and group grades.
- Every course in the term, planned ones first, each with a grade-split bar and an expandable "Every detail" section from its outline.

### 5. Bid Budget

- Total points (4,500), planned so far, and the reserve.
- Self-reported points already spent on International or Inter-Campus Exchange, which draw from the same pool (FAQ Q4). The full exchange flow is not modelled.
- One box per term, showing planned credits against ISB's limits (Term 4 and 6: 3 to 4 credits; Term 5 and 7: 3 to 5; Block Weeks: up to 1). Admins can change these limits. A block week with a backup also shows the points the pair holds.
- "Nothing here is submitted to Registro."

## Term Dossier (`/dossier/:term`)

One page per term that compares every elective using data taken from the official course outlines. It is live for Term 5 at `/dossier/term-5`, and `/term5` redirects there. A new term needs data in the database, not new code.

- **Headline stats:** electives on record, how many have a mid- or end-term, average group weight.
- **Browse tab:** sorted A to Z by default; also by code, professor, exam weight, group weight or individual weight. Filter by things students actually ask about: no sit-down exam, cross-section groups allowed, self-selected groups, peer evaluation, attendance not mandatory, group work of 25% or less, plus a concentration filter. Each card shows what the course counts toward.
- **Side by side tab:** up to 4 pinned courses in a comparison table.
- **Build the term tab:** pick up to 4 courses and see the combined credits, exam count and a plain description of the mix.
- **Course detail:** what you learn, what it counts toward, grade split, "Good to know before you bid" (exams, group size, cross-section groups, how groups are formed, peer evaluation, attendance), the rest of the brief, faculty cards and the overview video, a line saying when the outline was read and that professors can revise it, and the outline link.

The Dossier and Your Term describe courses and do not rank them. There is no workload score, tier, chart or "heaviest first" sort, and no student feedback, because outlines change when students talk to professors and a number would outlive the outline (feedback from ASA, 2026-10-30). The six 0-5 load scores and `student_feedback` are still stored and editable in Admin, but no student page reads them. Faculty ratings are not shown anywhere a student browses: not on Planner rows, Course Resources cards or the course detail. ASA said rating and workload scores were making students drop courses during bidding. The professor's card keeps links to ASA's own ratings pages. The ratings are still imported and stored; `SHOW_ASA_RATINGS` in `FacultySection.tsx` brings them back.

**Faculty ratings** come from ASA's FacultyRatings pages. When shown, the badge picks one real past offering in this order: this course at Mohali, this course at another stated campus, this course with no campus stated, then the professor's most recent other course (labelled "other course"). Ratings with fewer than 5 responses are marked.

### How to bid in Registro (`/registro-guide`)

Nine short steps for bidding on a block week in Registro, including the backup course. Press Play to watch it through in about a minute, or go one step at a time; `?step=5` opens on a step. The part that matters is lit and the rest of the screen dims. With reduced motion on, each step shows its last frame. Below it: what each status means after Phase 1, and the drop and Phase 4 rules. Linked from the Planner's Plan and Bid Budget steps.

The screens are real ones from 2026-12-26, kept in `public/registro-guide/`, which anyone can open without signing in. The student's name, ID, tiebreaker and points totals are painted over in the files themselves; do the same before adding a new one. The courses and 100-point bids in them are examples, labelled as such under the guide. It places no bids. If ASA changes Registro's screens or the backup rules, replace the screenshots and update `STEPS`, `OUTCOMES` and `RULES` in `src/pages/RegistroGuide.tsx`.

### Term 4 Bidding Q&A (`/term4-bidding-qa`)

A standalone HTML page built for the Term 4 round by Vidhi Agarwal and credited to AAC and the AI Native SIG, explaining each bidding phase. It is shown inside the app in a full-height frame and is not connected to the database. It links to a ChatGPT-based "Term 4 Bidding Assistant".

The Term 4 Dossier (`/term4`) that sat beside it was removed on 2026-12-21, with the 16 Term 4 outline PDFs only it used. It gave each course a 1-10 "pressure" score and a Chill/Moderate/Intense tier and suggested swapping courses, which the database-driven Term Dossier was built to avoid. `/term4` now lands on the home page.

## Course Resources (`/resources`)

One searchable page for all course material.

- **Filters live in the URL** (search, term, core or elective, resource type, open course), so a filtered view can be shared as a link.
- The term filter defaults to the current term by calendar date.
- **Pinned banner** at the top for cohort-wide highlights.
- **Platform Directory:** cards linking to ISB platforms (Atrium, LMS and so on) and AAC tools like the Term Dossiers.
- **General Resources:** material not tied to one course.
- **Course grid:** each card opens a side panel (expandable to full screen) with faculty information and up to four tabs of resources: Course Details (outline, professor profile), Session Resources (slides, transcripts, summaries), Exam Resources (PYQPs, custom GPTs, cheatsheets, notes) and Others. Empty tabs are hidden.

Links open in a new tab. Embedding was rejected because SharePoint, Drive and Notion block being framed.

## Learn (`/learn`)

A study space for Term 1 to 3 core courses, merged in from a separate "mktg-rep" learning app in August 2026. Summary:

- A course picker, then sessions and concept notes with worked examples, maths and interactive widgets.
- **Smart practice:** 8-question rounds that favour the student's weakest topics and bring missed topics back after two more questions. Mastery has five levels per topic.
- XP, a day streak and a round summary showing which topics moved up or down.
- Read-only question banks with model answers for courses graded on written answers (BANM2).
- End-term revision guides for OPMG and MADM2.

Live courses: Marketing Management (MKTG), Operations Management (OPMG), Business Analytics for Marketing and Growth (BANM2), Managerial Accounting (MADM2). Full detail in [LEARN.md](LEARN.md).

## Compass (`/compass`, admins only for now)

Ask about anything from the loaded courses in your own words and get a short card: what the idea is, when to use it, what to watch out for, where it was taught, and a Moodle link. If the material doesn't cover it, the page says so. Cards are written once from class material and checked against it, and no AI writes anything when you ask. As of 7 Nov 2026 it covers 22 of 138 courses with 1,163 cards. Admins can also use the same cards inside Claude through a connector. Full guide: [COMPASS.md](COMPASS.md); current status: [COMPASS_HANDOFF.md](COMPASS_HANDOFF.md).

## Notice Board (`/notices`)

A feed of AAC announcements, pinned ones first, each tagged Urgent, Important, Info or General. It is fully built but only admins can open it. Students see it greyed out with a "SOON" badge. Launching it is a small code change described in [ADMIN_GUIDE.md](ADMIN_GUIDE.md#notice-board-is-still-in-preview).

## Popups

Admins can show a one-off dialog on any page, for example to point students at Learn before end-terms. Each popup picks a page (or all pages), how often it appears (every visit, once per browser session, or once ever), and an optional button that dismisses, goes to a page in the app, or opens an external link. Only one popup shows at a time.

## Signing in

- **Sign in with Microsoft SSO** (the normal path) or **email me a magic link**. Only `@isb.edu` addresses, plus the exact addresses in the `allowed_outside_emails` table, can create an account; the database refuses anything else.
- **First sign-in (onboarding):** a new account answers three short steps before the app opens. Each asks only for something the app uses today:
    1. **Batch** (required): every page reads its courses, dates and rules. Only batches AAC has switched on are offered; after this only an admin can move someone (Admin → Batches → Move a student).
    2. **Background** (skippable): undergrad field, work-ex domain and role, for the Planner's relevance tags.
    3. **Goals** (skippable): concentrations and specialization, for the Planner and Credit Tracker.
- Students who had an account before 16 Dec 2026 skip all of this. Background and goals can be changed any time in the Planner.
- The app never asks for anything to show later batches, such as what a student bid or paid. Every year's demand is different, and publishing past prices would work against closed bidding ([ROADMAP.md](ROADMAP.md#decisions-worth-knowing-about)).
- If the account record is ever missing, the sign-in page says so and asks the student to contact AAC.
- **Recruiter demo:** "Login to see demo" on the sign-in page opens the app with a fictional student and fake data. Nothing in it touches real accounts.

## Installing on a phone

The app is a Progressive Web App. On iOS (Safari, Share, Add to Home Screen) or Android it installs with the ISB icon and runs without browser bars. On phones, a bottom bar gives one-tap access to Learn, Tracker, Planner and Resources.

## Who can do what

| | Student | Admin (granted in Admin → Team) |
|---|---|---|
| Learn, Credit Tracker, Bidding Planner, Term Dossiers, Course Resources | Yes | Yes |
| Notice Board | Greyed out | Yes, marked PREVIEW |
| Admin panel (`/admin`) and Learn admin (`/learn/admin`) | No | Yes |
| Learn courses switched off | "Coming soon" | Can open them, marked Preview |
| Sidebar links marked admin-only | Hidden | Shown |

AAC leads grant and remove admin access in Admin → Team, and every change is logged. See [ADMIN_GUIDE.md](ADMIN_GUIDE.md#granting-admin-access-team-tab). Students see only their own batch's courses, dates and rules.

## What we measure

Compass adds `compass_ask` (first 60 characters of the question), `compass_source_click` and `compass_report`.

PostHog records these events: sign-in, planner step changes, bids added and removed, course profile opened, bids reconciled, grades logged, enrollments added and removed, resource opened, popup shown/dismissed/clicked, and Learn practice started. Session replay and error tracking are on. The Term Dossier, Notice Board and Course Resources filters don't send events yet.

Adoption as of mid-November (sign-ups, return rate, peak weeks) is in [VISION.md](VISION.md#proof-so-far), with the caveats on each number.
