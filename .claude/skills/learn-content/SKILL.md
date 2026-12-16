---
name: learn-content
description: Add or change study content in Learn (sessions, concepts, practice questions, revision guides) through the Python generator pipeline. Use when the user runs /learn-content or asks to add a Learn course, questions or a revision guide.
---

# Learn content

The method is in `docs/LEARN.md` → "Adding content: the generator pipeline". In short:

1. Write or extend a generator in `supabase/` (for example `supabase/madm-practice-bank.py`), using the checks in `supabase/practice_lib.py` (`check_question`, `check_markdown`, `check_inline_math`, `shuffle_choices`, `sql`).
2. Course codes must exist in `course_codes` (every course in any batch adds its code automatically). Learn content is shared by all batches.
3. Generate into a new migration: `supabase migration new <name>`, then `python3 supabase/<generator>.py > supabase/migrations/<that file>`.
4. Apply it twice on the test copy (`scripts/test-db.sh migrate FILE FILE`) and check the course in Learn on `npm run dev`.
5. Ship with `/release`.

Rules: never hand-edit generated SQL; a content change needs a new migration file; when re-emitting a course, strip the `learn_courses` insert or it resets the course's on/off switch; hold a course back by inserting it switched off. Source material from Moodle follows the same privacy rules as `/compass-moodle`.
