# Roadmap: the plan, what's built, what's next, what's broken

Written to be read honestly. If something below looks half-finished, it is, and it's listed so the next person doesn't have to rediscover it. Current as of 2026-12-16. The bug list dates from a review on 2026-09-15; items fixed since are struck through.

## The plan

**Mission:** learn it once, use it for life ([VISION.md](VISION.md)).

**Goal:** one place where an ISB PGP student handles the academic side of the year: planning electives and bids, tracking where they stand, choosing between courses with real information, finding material, learning at their own pace, and finding what ISB taught on a problem long after the course ends. Run by AAC, built first for Co'27, and since December 2026 run batch by batch, so each new batch gets its own courses, dates and rules without a developer.

It grew out of one recurring AAC complaint, that students were guessing at electives and concentrations, and then took on the next things students asked for. AAC's original "one-stop platform" idea (course material, professor profiles, a noticeboard, per-course AI help) is the longer arc; the Notion-based resource repo AAC already runs is meant to be absorbed gradually, not replaced overnight.

**Principles that haven't changed:** never recommend what to pick; never submit anything anywhere; show aggregates only above a threshold; say "not stated" instead of guessing. See [PRODUCT.md](PRODUCT.md#product-rules-that-apply-everywhere).

## How it got here

| When | Phase | What shipped |
|---|---|---|
| 2026-07-14 | Bidding planner | Four-step planner (Background, Goals, Plan, Budget), full course catalogue, gating-course rules, Course Resources, Notice Board (preview), admin panel. |
| 2026-07-15 to 07-30 | Getting the rules right | Flexi Core conversion rules, term-wise credit limits, exchange points, cross-listed course exclusivity, resource pinning, admin-managed sidebar links, live bidding round setting, Bidding Pulse (2026-07-18) with threshold-gated stats and histograms. |
| 2026-08-03 to 08-04 | From plan to result | Credit Tracker becomes the home page (enrolments, reconciliation, grades, GPA). Grading profiles and the "Your Term" step. Term 4 Dossier page from Vidhi Agarwal (the Term 4 Bidding Q&A page followed on 08-13). Admin-editable credit limits. Pulse moves to per-course, 3 edits, gated on the live round. |
| 2026-08-13 | Engineering hygiene | CI on every pull request. |
| 2026-08-14 to 08-18 | Learn | The separate mktg-rep learning app merged in as Learn. End-term content for BANM2, OPMG, MKTG and MADM2; revision guides; 8 questions per topic. Every route code-split. |
| 2026-09-06 | Measurement | PostHog events, session replay and error tracking. Vercel Analytics and Speed Insights had been added in August. |
| 2026-09-10 | Mobile and admin control | Installable PWA, mobile bottom nav, admin-managed popups, Term 5 catalogue corrected, Term 4 tools moved into Resources. |
| 2026-09-11 to 09-12 | Term 5 round | Faculty profiles and campus-tagged ASA ratings, database-driven Term Dossier for Term 5 with group, attendance and student-feedback data, "Your Term" follows the live round, students choose which concentration a cross-listed course counts toward. |
| 2026-11-05 | Compass MVP | Ask page with 347 checked cards for 6 courses, admins only. No AI at question time. Claude connector pilot for admins. Plan and status in [COMPASS_HANDOFF.md](COMPASS_HANDOFF.md). |
| 2026-11-06 to 11-07 | Compass grows | 22 courses and 1,163 cards from Moodle, course-name search, 94 acronym aliases, connector rewordings. |
| 2026-11-15 | Telling the story | A 2-minute recruiter film and a 41-second LinkedIn cut. The positioning, voice and adoption numbers behind them became [VISION.md](VISION.md). |
| 2026-12-16 | Many batches (PR #83) | Batches (`cohorts`) with their own term and bidding dates, points rules, live round and credit limits; one course row per batch; Admin tabs for Batches, Term setup, Import and Team; roles with leads; a change log. Closed a hole that let anyone make themselves admin, and refused sign-ups outside `@isb.edu` in the database. |
| 2026-12-16 | Onboarding (PR #84) | First sign-in asks for batch, background and goals. |
| 2026-12-16 | Handover and workflows (PR #85) | Fixes students could hit (core courses as electives, minimum bid, closed concentrations, Pulse edit limit), professors linked to faculty profiles on import, Flexi Core per batch. The `ops_due()` planner, Admin → Guide, automatic bidding rounds, Import → Term dates, Claude workflow skills, a weekly scheduled check, test copy and backup scripts, a keep-awake check, and the handover and workflow docs. |
| 2026-12-16 | Removed | The onboarding question asking students to share what they paid with future batches, by Eshan's decision (see below). |
| 2026-12-21 | Removed before sharing with ASA | Bidding Pulse (page, menus, and students' access to its statistics; the old answers stay in the database), the static Term 4 Dossier with its pressure scores and tiers plus its 16 outline PDFs, and the faculty rating badges on Course Resources cards. |
| 2026-12-25 | Block Weeks 3 and 4 | Lineup, professors, outlines and grading for all 17 courses, and both opened as the live round for Phase 1 (26 to 28 Dec 2026). |

The full list of what each tool does today is in [PRODUCT.md](PRODUCT.md).

## What's next

Candidates, not a committed order. Eshan sets priorities; this is the list to choose from.

**Keeping the current year running**

- **Load Term 7.** Its bidding opens on 10 Jan 2027. The lineup page has changed since September, and outlines and grading are missing. `/term-load`, then Admin → Import. Admin → Guide tracks it.
- **Backup courses in the Planner.** Registro takes one backup per block week from Block Weeks 3 and 4 on. Minimum bid 100 each; only the higher of the two bids is held; the backup's clearing price is charged only if it is allocated. It is considered only if ASA cancels the primary or the primary's waitlist is dissolved in Phase 2, not if the student drops the primary (ASA's guide, linked in Course Resources). The Planner allows one course per block week, so a backup can't be planned.
- **Launch the Notice Board** when AAC is ready to post ([how](ADMIN_GUIDE.md#notice-board-is-still-in-preview)).
- **More Learn courses** for later core terms, through the content pipeline (`/learn-content`).
- **Ratings and Compass after each term:** the Guide brings them up; `/faculty-refresh` and `/compass-moodle` do them.

**Compass**

- **Finish the MVP for testers, then load more courses.** The list is in [COMPASS_HANDOFF.md](COMPASS_HANDOFF.md).

**Close what the film promises**

The recruiter and LinkedIn films show these as done. They aren't yet, and they're the most visible gaps between the pitch and the product. Detail in [VISION.md](VISION.md#what-the-films-show-that-isnt-built-yet).

- **Compass for every student:** Compass-only access (the admin flag opens too much), the takedown tool, and ISB IT's hosting decision.
- **Connections across courses (Compass Phase D):** checked links between ideas in different courses, so a student sees what to learn first and where it leads.
- **The Claude connector beyond admins,** once ASA confirms in writing.
- **Access after graduation.** Sign-in accepts `@isb.edu` and a short list of exact addresses (`allowed_outside_emails`). ISB alumni addresses are `@pgp.isb.edu`, but an alumni address is a new account with none of the student's history, so "use it for life" needs a way to link the two.
- **Student feedback in the Dossier.** The film says it's there; it was removed after ASA's feedback. Agree it with ASA or drop the line from future cuts.
- **One name for the tutor.** The films say LearnKit, the app says Learn.

**Making it reusable for the next batch**

- **Handover, by 28 Feb 2027:** name the owner and a fallback, move the Supabase project to an AAC-owned organisation, take and restore a test backup, and work through the checklist in [HANDOVER.md](HANDOVER.md). Everything else for the next batch is built (batches, imports, roles, onboarding, the Guide and workflows).

**Onboarding: what to ask, and when**

First sign-in asks only what the app uses today: batch, background and goals ([PRODUCT.md](PRODUCT.md#signing-in)). Add a question only when the feature that reads it ships, and ask it where that feature lives, not by making first sign-in longer:

- **Alumni access:** a student's `@pgp.isb.edu` alumni address, asked near graduation, so access continues after ISB.
- **Exchange and ELP:** interest and preferences, asked in those tools once ISB's process documents are in.
- **Compass role kits:** target roles, asked in Compass when role kits ship.
- **Notices and deadlines:** how a student wants reminders, once the Notice Board or deadline strip ships.

Not asked, because nothing would use it: phone or WhatsApp numbers, section, home city.

**Bigger ideas still open**

- **Full International Exchange flow** (49 partner schools, Preference Round, Bidding Round, allocation). Today students can only self-report exchange points so their budget stays honest. Eshan's call was to build the full page after the lighter version had been used.
- **Deadlines and notices on the home page.** The Credit Tracker is the dashboard AAC asked for; deadlines were left out when it was built.
- **Semantic or AI search** over resources ("find me last year's FSAN mid-term").
- **Custom GPT per course.** "Custom GPT" is already a resource type, so linking one is an admin task, not a schema change.
- **Student contributions** (submit PYQPs or notes, admin approves), like AAC's Notion repo. Needs a moderation queue.

## Decisions worth knowing about

**No recommendation or risk layer.** A "risk tier per elective based on historical bid demand" was seriously considered early on and cut: this cohort had no bidding history yet, and self-reported data was judged likely to be biased (only big winners and losers bother reporting).

**Bidding Pulse shipped anyway, knowingly, and was removed on 2026-12-21.** Pulse carries the same self-report risk, and worse: in a sealed-bid auction a student has a reason to under-report interest in a course they want, to discourage other bidders. An `/office-hours` design session walked through this. The decision was to accept it in exchange for a better signal than hearsay, on the condition that statistics stay hidden below 5 respondents and nobody can read anyone else's raw estimate. The rules have since loosened from "immutable" to "3 edits and removable", because preferences genuinely shift during a live round. Whether Pulse numbers tracked real clearing prices was never checked. It was removed before the app was shared with ASA, so the app shows no bidding signal from other students.

**No past batches' bids, ever.** Showing a later batch what an earlier one bid or paid (ranges, histograms, ISB's historical bidding data) was considered twice and rejected on 2026-12-16: demand differs every year, so old prices mislead, and publishing them works against closed bidding. A consent question for it shipped in onboarding for one day and was removed, with its column.

**No embedding of resource links.** SharePoint, Google Drive and Notion block being shown in frames, and there's no reliable way to detect that before showing a student a blank box. Links open in a new tab.

**Admin access is granted in the app by leads only.** Until 2026-12-16 it was set by hand in the Supabase dashboard. That changed so the next council can run access without a developer. Only `aac_lead` can grant or remove access, a lead can't remove their own lead role, and every change is logged.

**Two design systems.** Learn kept its own look when merged, rather than being restyled. See [DESIGN.md](DESIGN.md).

**Faculty ratings are never averaged.** One real, labelled offering is shown, because averaging across courses, campuses, years and two different scales produces a number that describes nothing.

## Known bugs and rough edges

Found in a code review for this documentation update on 2026-09-15. None have been fixed yet.

**Planner and Credit Tracker**

- **Reconciliation waits for the calendar, not the round.** "Did you get these?" appears only after a term's calendar end date (Term 4: 2026-10-18), even though the admin has already closed bidding. Fixed in `20261216050018_cohorts.sql`: each term's `cohort_terms.bidding_closes_on` holds the last bidding phase from ISB's long calendar, and the prompt follows that date.
- ~~**Core courses in bidding terms can count as electives.**~~ Fixed 2026-12-16: core courses never count toward elective credits and aren't offered for bidding. SUET (Sustainability and Ethics) is a Term 4 core course. The Credit Tracker's "Log a confirmed course" list and the Planner's General Electives list filter by term only, not by `is_core`, so SUET can be added and counted toward the 18 elective credits.
- ~~**The 100-point minimum bid isn't enforced when adding a course.**~~ Fixed 2026-12-16.
- ~~**Goals doesn't stop a student targeting a concentration they've already been locked out of.**~~ Fixed 2026-12-16.
- ~~**Points in the confirmed-courses list save on every keystroke.**~~ Fixed 2026-12-16: they save when the field is left.
- **Removing a course from Bid Budget doesn't send the `bid_entry_removed` event**, so PostHog undercounts removals.

**Course Resources and popups**

- Platform Directory and pinned links to in-app pages (`/term4-bidding-qa`, `/dossier/term-5`) open in a new tab and don't send `resource_opened`.
- Popups have no page option for `/dossier`. Page matching is by prefix, so a popup for `/term4` also shows on `/term4-bidding-qa`.

**Analytics**

- `user_signed_in` fires on every page load with an existing session, not only on real sign-ins, so it overstates sign-ins.
- `magic_link_requested` also fires for Microsoft SSO clicks (with `method: azure_sso`), so the name is misleading.
- The Term Dossier, Notice Board and Course Resources filters send no events.

**Learn**

- **"Add a new course" and the name and code fields in Learn admin don't work.** The new-course form writes a code made from the name, which fails unless it matches an existing `courses.code`, and name and code edits are ignored on save.
- **Admin-added questions have no explanation or hint** (the form lacks those fields), can't be written-answer type, and can't be edited.
- **Switching a course off only hides it in the menus.** A student with the link `/learn/sessions/<code>` or `/learn/practice?course=<code>` can still open it.
- **The "Sign out" button on Learn's profile page goes back to the Learn home** instead of signing out.
- **No link to Learn admin on mobile.**
- XP and streaks are calculated in the browser and could be edited by a determined student. It only affects their own numbers.
- Some early OPMG and MKTG content migrations name generator scripts that were never committed; the SQL is the only copy.
- BANM2's content was regenerated in full twice, so three large copies of it sit in the migration history.

**Housekeeping**

- The `app_settings` table is no longer read by anything (replaced by `cohorts` on 2026-12-16). Drop it once the change has run through a round.
- Several code comments cite migration file names that don't exist or describe older behaviour (the `AppSettings` type in `src/types/index.ts`, `TermGlance.tsx`'s header, `AdminMaterials.tsx`).
- `Term 4 Course Comparison.html` at the repo root isn't linked from anywhere.
- `StepGoals.tsx` hardcodes the concentration and specialization lists instead of using the shared types.
- Only the credit, budget and GPA maths have automated tests (`npm test`). The mastery logic in `src/learn/lib/` is the next thing worth covering.

## Known data gaps

- **Some electives still show "TBD" for faculty.** That's accurate: ASA hadn't named anyone. 16 active electives as of 2026-09-11.
- **A few course codes differ between ISB's own documents** (e.g. "CDMA" vs "CDMA2", "CSOD" vs "CDOS"). One form was picked for each. Worth checking against Registro.
- **International exchange bid-point figures conflict** between two ISB documents (250 points vs 400 to 1,200 within the main pool). Unresolved, and moot while exchange isn't modelled.
- **`prerequisite_course_ids` is essentially empty**, because the outlines checked listed almost no real prerequisites.
- **`is_strategy_ob_course`** exists for Strategy and Leadership's 2+2+2 split rule, but nothing enforces the split. The app just counts total credits tagged to the concentration.
- **Core course credits for Terms 2 to 4 are unverified.** Term 1's are confirmed against a real grade report.
- **GPA points for A+, B+, B-, C+ and C- follow the confirmed step pattern** but haven't been checked against a transcript containing them.
- **SEED1/2/3's professor-to-outline mapping is inferred** from the order the names appeared, not checked inside the PDFs.
- **Pass/Fail conversion of a Flexi-to-elective course isn't modelled.** Under ISB rules it would stop counting toward the 18 credits.
- **Grading profile gaps are real, not missing work.** For Term 5, how groups form is stated in only 6 of 17 outlines, cross-section rules in 12, and two outlines (MSTC, NSDL) have no group information at all.
- **Student feedback covers 6 Term 5 electives**, from one Hyderabad-campus thread. It's anecdotal by design, and no student page shows it any more.
- **Faculty ratings before AY 2025-26 rarely state a campus**, so many rows show "campus not stated".
- **Course outline links point at ISB SharePoint.** Whether every student account can open them hasn't been checked cohort-wide.

## If you're picking this up cold

Read the README's "How it fits together" for the whole picture, then [PRODUCT.md](PRODUCT.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [DATA_MODEL.md](DATA_MODEL.md). [CLAUDE.md](../CLAUDE.md) has the commands and rules. Then skim the git log: commit messages on this repo carry the reasoning behind fixes, scope cuts and UX calls.
