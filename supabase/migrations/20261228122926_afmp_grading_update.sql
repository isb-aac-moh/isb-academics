-- AFMP (Block Week 3, Co'27 Mohali): grading from the outline ISB replaced on 29 Dec 2026.
--
-- The 25 Dec load had one 50% exam and two 25% quizzes. The outline has been replaced twice since
-- (26 and 29 Dec). It now has two closed-book MCQ quizzes (50%), note-taking in two classes (25%)
-- and class participation (25%), with no mid-term or final. Prof. Kohli's email to the batch on
-- 29 Dec 2026 says the same. Quizzes count in the exam share, as for GIFT and SDLD; the notes are
-- taken individually, so they count as individual work.
-- Safe to rerun: it sets fixed values on one row.

update public.course_grading_profiles g set
  grade_participation_pct = 25, grade_individual_pct = 25, grade_group_pct = 0, grade_exam_pct = 50,
  exam_midterm_count = 0, exam_endterm_count = 0, exam_quiz_count = 2,
  brief = $b$[
  {
    "label": "About",
    "text": "Hands-on financial modeling for private equity deals in Indian companies, taught by Prof. Ashish Kohli with practising investors as co-instructors. Most classes build simple Excel models or use simulated deals and role play (investor, banker, accountant, executive, lawyer) to cover due diligence, deal structuring, valuation and negotiation. Speakers confirmed so far come from NIIF, HealthQuad, 360 ONE Asset, JM Financial Private Equity, Bain Capital, Carlyle, Actis, Premji Invest, ChrysCapital, Investcorp, Lightspeed India, Ontario Teachers' Pension Plan and Quadria Capital."
  },
  {
    "label": "Exams",
    "text": "No mid-term or final. Two short closed-book multiple-choice quizzes are worth 25% each, 50% in total. Questions are numerical and conceptual, based on the material covered in class. A handheld calculator is allowed and AI tools are not. The quiz dates are still to be announced."
  },
  {
    "label": "Groups",
    "text": "No separately graded group work. Group exercises and role plays happen in class, and the outline gives no group size or formation rules."
  },
  {
    "label": "Work",
    "text": "Note-taking is 25%: you take notes individually in two of the ten classes and submit them in class. The two classes are still to be announced, and a short rubric will be provided. Class participation is 25%, based on active contribution to class discussions and guest speaker sessions. There is no homework listed in the grade."
  },
  {
    "label": "Notes",
    "text": "Ten two-hour classes in Mohali from 1 to 6 February 2027, with no class on Thursday 4 February. The core accounting course is a prerequisite and you are expected to review accounting beforehand; the professor gives enrolled students his accounting book. Bring a laptop with Excel and power to every class; advanced Excel is not needed. Attendance is mandatory under the ISB policy. The full schedule of speakers and topics is still to be announced."
  }
]$b$::jsonb,
  extracted_at = '2026-12-30 00:00:00+00'
from public.courses c
where c.id = g.course_id and c.cohort_id = 'pgp-2027-mohali' and c.code = 'AFMP';
