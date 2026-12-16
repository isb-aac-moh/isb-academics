---
name: compass-moodle
description: Add a finished term's Moodle course material to Compass, from download to checked cards ready to upload. Use when the user runs /compass-moodle, asks to add courses or a term to Compass, or /ops-check finds a compass-moodle job due.
---

# Add a term's material to Compass

The full method and its reasons are in `docs/COMPASS.md` (sections 5 and 11); this skill runs it in order. Needs the user present: the download uses their own Moodle session in their own Chrome.

Build folder: `~/Downloads/compass-build` (a link to `Compass-build-private` on the AAC OneDrive). Nothing from it goes into git. Python tools: `~/.local/share/compass-venv/bin/python`.

## Hard rules

- Never ask for, print, store or commit a Moodle cookie, token or password. The download runs in the user's signed-in tab; the receiver accepts only elearn.isb.edu.
- Never collect another student's material or login.
- Agents report counts and titles only, never course text.
- Course packs, company reports, cases, assessments and student lists stay out of cards.
- No AI writing at question time: cards are written once here, every sentence checked against its source.

## Steps

1. **Which courses.** In the user's Chrome, on any elearn.isb.edu page, start `python3 scripts/compass/moodle_receiver.py <token>` (a fresh random token), then run `moodle_pull.js` in the tab with `only = "list"`. It fills `window.__pull.enrolled` with `{CODE: id}`. Keep the term's courses that aren't in Compass yet (`select distinct course from ...` in the live data file, or the handoff list in `docs/COMPASS_HANDOFF.md`).
2. **Download.** Run `moodle_pull.js` again with `courses` set to that map. Re-runs skip finished files. Watch `window.__pull`; "session ended" means sign in again and re-run.
3. **Extract and sort.** `COMPASS_LEAK_PATTERNS="<student's first name>" python3 scripts/compass/moodle_extract.py`. Any file with a watermark trace fails: Moodle stamps name, email and batch.
4. **OCR** image-only slides: `scripts/compass/moodle_ocr.py` with the same variable.
5. **Passages:** `COMPASS_PASSAGE_COURSES="A,B" python3 scripts/compass/build_passages.py`.
6. **Tag** with agents following `scripts/compass/prompts/tagging_brief.md`. Tell them to read full text; spot-check that they did.
7. **Merge ideas:** `moodle_cards.py ideas`, then an agent writes `merge_out.json` (same idea in other words merges; sub-ideas stay apart).
8. **Cards:** `moodle_cards.py prepare N SIZE PARTS`, then the `card_pilot.py` steps (write, check, fact, clarity, rewrite, intent) with `COMPASS_PILOT_DIR=<build>/moodle/cards`, `COMPASS_WAVE=N`. Don't run `card_pilot.py final` there.
9. **Assemble and export:** `moodle_cards.py assemble`, `moodle_cards.py export`, then `scripts/compass/add_acronym_aliases.py in.json out.json`, then `card_pilot.py browser_rule` to score search.
10. **Review:** the user samples the new cards. Upload follows `docs/COMPASS.md` "Replace the live data file" (rename the old file to a dated backup first) and needs their yes.
11. **After:** ask the user to log out of Moodle; update `docs/COMPASS_HANDOFF.md` counts; mark the job done in Admin → Guide.

Budget: labelling 40 ideas took about 2% of a 5-hour Max-plan window; a card about 30-40k subagent tokens. Run big batches across days.
