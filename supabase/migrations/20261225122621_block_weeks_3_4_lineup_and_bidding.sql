-- Block Weeks 3 and 4: lineup, faculty, outlines, grading, and the live bidding round.
--
-- Phase 1 for both block weeks runs 26 Dec 2026 10:00 to 28 Dec 2026 08:00 (Registro email,
-- 25 Dec 2026). Lineup and professors match ASA's Lineup_Mohali_2026-27 page, grading comes
-- from the 17 official outlines, faculty fields from the Atrium Faculty list; all read 2026-12-25.
--
-- Lineup changes since the September refresh: MSBP moved to Block Week 3, MCIS and STGB to
-- Block Week 4, NEXT is new, and MSTK is off the page (soft-disabled, not deleted).
--
-- Judgment calls in the grading rows (nulls mean "the outline doesn't say"):
-- - MCIS: 30% is pop quizzes with no number given, so the count is 0 and the dossier says the
--   number isn't stated. Its 40% in-class defence is stored as participation.
-- - AFMP: the 50% exam is after class 6 of 10, stored as a mid-term.
-- - GIFT: the 10% for individual delivery in the group presentation is stored as individual.
-- - GRIT, SOMS: the 10% peer evaluation is in the group share, as MSDW's was in Term 6.
-- - SOMS: the 25% homework assessment is stored as individual work, not as an exam.
-- - VIVC: Academic Associates form the groups; stored as Instructor-assigned.
-- - The 0-5 workload scores are left at their default: no page shows them any more.

-- 1. Lineup
insert into public.courses (code, name, professor, term, credits, concentration_areas, academic_area, cohort_id)
values ('NEXT', 'Your Next Role: Delivering Results Through Others', 'Madan Pillutla / Anand Narasimhan',
  'Block Week 3', 1, array['Strategy and Leadership'], 'ORBH', 'pgp-2027-mohali')
on conflict (cohort_id, code) do nothing;

update public.courses set term = 'Block Week 3' where cohort_id = 'pgp-2027-mohali' and code = 'MSBP';
update public.courses set term = 'Block Week 4' where cohort_id = 'pgp-2027-mohali' and code in ('MCIS', 'STGB');
update public.courses set is_active = false where cohort_id = 'pgp-2027-mohali' and code = 'MSTK';
update public.courses set academic_area = 'FINC' where cohort_id = 'pgp-2027-mohali' and code = 'VIVC' and academic_area is null;

-- Plans keep their own copy of the term, so they follow the two courses that students had planned.
update public.bid_plan_entries e set term = 'Block Week 4'
from public.courses c
where c.id = e.course_id and c.cohort_id = 'pgp-2027-mohali' and c.code in ('MCIS', 'STGB') and e.term = 'Block Week 3'
  and not exists (select 1 from public.bid_plan_entries x
    where x.user_id = e.user_id and x.course_id = e.course_id and x.term = 'Block Week 4');

update public.courses c set professor = v.professor
from (values
  ('BAAF', 'Lil Mohan'),
  ('MCIS', 'Karthik Muralidharan / Sabareesh Ramachandran'),
  ('SDLD', 'Jayanth (Jay) Narayanan / Srikumar Rao / Rajat Gupta'),
  ('TFTM', 'Shreyasi Singh / Pramath Sinha')
) as v(code, professor)
where c.cohort_id = 'pgp-2027-mohali' and c.code = v.code;

update public.courses c set overview_video_url = v.url
from (values
  ('DTSP', 'https://isbhydmoh.sharepoint.com/%3av%3a/s/CourseDetails/IQCnWFdfdbccSZDuc_JpcMxwASprk3aE50NPxwmX8tig224?e=dELJ7l'),
  ('MLAI', 'https://isbhydmoh.sharepoint.com/%3av%3a/s/CourseDetails/IQAEcJ9zaF6TSbqMEvm8TCQUATlxezXR4mMow1McQVeZJI8?e=vFgZwq'),
  ('SOMS', 'https://isbhydmoh.sharepoint.com/%3av%3a/s/CourseDetails/IQCPRZegzqnAQan0-1zvAVoeAQ6qpvIkmnizkVox151w-og?e=PGkEiF')
) as v(code, url)
where c.cohort_id = 'pgp-2027-mohali' and c.code = v.code;

-- 2. Faculty. GRIT's second name (Mr. Kavikrut, T-Hub) is marked TBC by ASA and left out.
insert into public.faculty
  (name, sharepoint_id, designation, faculty_type, academic_area, affiliation, profile_url, bio_url, photo_url, ratings_url, ratings_legacy_url)
values
  ('Lil Mohan', 180, 'Adjunct Associate Professor of Marketing', 'Visiting Faculty', 'Marketing', 'The University Of Chicago Booth School Of Business', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=180', 'https://www.chicagobooth.edu/faculty/directory/m/lil-mohan', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/%E2%80%8BLil%20Mohan.jpg', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Lil-Mohan-Ratings.aspx', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Lil-Mohan.aspx'),
  ('Madan Pillutla', 406, 'Dean and Professor, Organisational Behaviour', 'Visiting Faculty', 'Organisational Behaviour', 'Indian School of Business', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=406', 'https://www.isb.edu/faculty-and-research/faculty-directory/madan-pillutla', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/MadanP.jpg', null, null),
  ('Anand Narasimhan', 502, 'Shell Professor of Leadership and Governance', 'Visiting Faculty', 'Organisational Behaviour', 'IMD', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=502', 'https://www.imd.org/faculty/professors/anand-narasimhan/', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/AN.jpg', null, null),
  ('Karthik Muralidharan', 499, 'Tata Chancellor''s Professor of Economics', 'Visiting Faculty', 'Economics and Public Policy', 'University of California, San Diego', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=499', 'https://econweb.ucsd.edu/~kamurali/index.html', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/KM.jpg', null, null),
  ('Jayanth (Jay) Narayanan', 355, 'Associate Professor', 'Visiting Faculty', 'Strategy', 'D''Amore-McKim School of Business, Northeastern University', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=355', 'https://damore-mckim.northeastern.edu/people/jayanth-narayanan/', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/Jayanth%20Narayanan.jpg', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Jayanth-(Jay)-Narayanan-Ratings.aspx', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Jayanth-(Jay)-Narayanan.aspx'),
  ('Srikumar Rao', 498, 'Founder and CEO of The Rao Institute', 'Visiting Faculty', 'Organisational Behaviour', 'The Rao Institute', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=498', 'https://www.linkedin.com/in/srikumarsrao/', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/SK.jpg', null, null),
  ('Rajat Gupta', 356, 'Founding Chairman', 'Visiting Faculty', 'Strategy', 'Independent Consultant', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=356', 'https://www.linkedin.com/in/rajat2/', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/Rajat%20Gupta.jpg', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Rajat-Gupta-Ratings.aspx', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Rajat-Gupta.aspx'),
  ('Shreyasi Singh', 357, 'Founding Managing Partner, Jetri; founder of T&C', 'Visiting Faculty', 'Strategy', 'Jetri', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=357', 'https://www.linkedin.com/in/shreyasi-singh-99b8073a/', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/Shreyasi%20Singh.jpg', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Shreyasi-Singh-Ratings.aspx', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Shreyasi-Singh.aspx'),
  ('Pramath Sinha', 358, 'Founder & Chairman of the Board of Trustees, Ashoka University; Founding Dean, ISB', 'Visiting Faculty', 'Strategy', 'Ashoka University; Indian School of Business', 'https://isbhydmoh.sharepoint.com/sites/atrium/Lists/Faculty/DispForm.aspx?ID=358', 'https://www.linkedin.com/in/pramathsinha/', 'https://isbhydmoh.sharepoint.com/sites/atrium/SiteAssets/Pramat%20Raj%20Sinha.jpg', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Pramath-Sinha-Ratings.aspx', 'https://isbhydmoh.sharepoint.com/teams/Atrium2/ASA/FacultyRatings/SitePages/Pramath-Sinha.aspx')
on conflict (name) do nothing;

insert into public.course_faculty (course_id, faculty_id, sessions, affiliation, sort_order)
select c.id, f.id, v.sessions, v.affiliation, v.sort_order
from (values
  ('BAAF', 'Lil Mohan', 'Sessions 1-10', 'Chicago Booth School of Business, University of Chicago', 0),
  ('NEXT', 'Madan Pillutla', 'Sessions 1-5', 'Indian School of Business', 0),
  ('NEXT', 'Anand Narasimhan', 'Sessions 6-10', 'IMD', 1),
  ('MCIS', 'Karthik Muralidharan', 'Sessions 1-5', 'Department of Economics, UC San Diego', 0),
  ('MCIS', 'Sabareesh Ramachandran', 'Sessions 6-10', 'Indian School of Business', 1),
  ('SDLD', 'Jayanth (Jay) Narayanan', 'Sessions 1-5', 'D''Amore-McKim School of Business, Northeastern University', 0),
  ('SDLD', 'Srikumar Rao', 'Sessions 6-10', 'The Rao Institute', 1),
  ('SDLD', 'Rajat Gupta', 'Sessions 1-10', 'Independent Consultant', 2),
  ('TFTM', 'Shreyasi Singh', 'Sessions 1-10', 'Jetri', 0),
  ('TFTM', 'Pramath Sinha', 'Sessions 1-10', 'Indian School of Business', 1),
  ('GRIT', 'Vishal Karungulam', 'Sessions 1-10', 'Indian School of Business', 0),
  ('STGB', 'Nirmalya Kumar', 'Sessions 1-10', 'Indian School of Business', 0)
) as v(code, name, sessions, affiliation, sort_order)
join public.courses c on c.cohort_id = 'pgp-2027-mohali' and c.code = v.code
join public.faculty f on f.name = v.name
on conflict (course_id, faculty_id) do update set sessions = excluded.sessions,
  affiliation = excluded.affiliation, sort_order = excluded.sort_order;

-- 3. Outlines (file names kept as ASA published them)
insert into public.resources (title, url, description, resource_type, term, course_id)
select c.name || ' — Course Outline', v.url, 'Official ISB course outline, 2026-27.', 'Course Outline', c.term, c.id
from (values
  ('AFMP', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/AFMP_BW3.pdf'),
  ('AIRG', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/AIRG_BW3.pdf'),
  ('DTIS', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/DTIS_BW3.pdf'),
  ('DTSP', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/DTSP BW_3.pdf'),
  ('GIFT', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/GIFT_BW3.pdf'),
  ('IBCM', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/IBCM_BW 3&4.pdf'),
  ('MLAI', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/MLAI_BW3.pdf'),
  ('MSBP', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/MSBP_BW 3 & 4.pdf'),
  ('NEXT', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/NEXT_BW3.pdf'),
  ('VIVC', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/VIVC_BW3.pdf'),
  ('BAAF', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/BAAF BW3 & 4.pdf'),
  ('GRIT', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/GRIT_BW4.pdf'),
  ('MCIS', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/MCIS_BW3 & BW4.pdf'),
  ('SDLD', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/SDLD_BW4.pdf'),
  ('SOMS', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/SOMS_BW 4.pdf'),
  ('STGB', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/STGB_BW 3& 4.pdf'),
  ('TFTM', 'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/TFTM_BW4.pdf')
) as v(code, url)
join public.courses c on c.cohort_id = 'pgp-2027-mohali' and c.code = v.code
on conflict (course_id, url) do nothing;

-- 4. Grading
insert into public.course_grading_profiles
  (course_id, grade_participation_pct, grade_individual_pct, grade_group_pct, grade_exam_pct,
   exam_midterm_count, exam_endterm_count, exam_quiz_count,
   brief, source_url, group_size, cross_section, group_formation, peer_eval, attendance, extracted_at)
select c.id, v.p, v.i, v.g, v.e, v.mid, v.endt, v.quiz, v.brief::jsonb, v.url,
       v.gsize, v.xsec::boolean, v.form, v.peer, v.att, now()
from (values
  ('AFMP', 0, 0, 0, 100, 1, 0, 2, $b$[
  {
    "label": "About",
    "text": "Hands-on financial modeling for private equity deals in Indian companies, taught by Prof. Ashish Kohli with practising investors as co-instructors. Classes build simple Excel models and use simulated deals and role play (investor, banker, accountant, executive, lawyer) to cover due diligence, deal structuring, valuation and negotiation. Speakers confirmed so far come from HealthQuad, NIIF, JM Financial Private Equity and Bain Capital."
  },
  {
    "label": "Exams",
    "text": "The whole grade is closed-book multiple choice: one MCQ exam on Thursday 4 February (50%) and two short MCQ quizzes in class on Friday 5 and Saturday 6 February (25% each). Questions are numerical and conceptual. One two-sided sheet of notes and a handheld calculator are allowed, and AI tools are not. Times are still to be announced."
  },
  {
    "label": "Groups",
    "text": "No graded group work. Group exercises and role plays happen in class with informal feedback only, and the outline gives no group size or formation rules."
  },
  {
    "label": "Work",
    "text": "No graded assignments or homework. Class exercises, group activities and role plays do not count toward the grade."
  },
  {
    "label": "Notes",
    "text": "Ten two-hour classes in Mohali from 1 to 6 February 2027, with no class on 4 February because of the exam. The core accounting course is a prerequisite and you are expected to review accounting beforehand; the professor gives enrolled students his accounting book. Bring a laptop with Excel and power to every class; advanced Excel is not needed. Attendance is mandatory under the ISB policy. The speaker and topic for each class are still to be announced."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/AFMP_BW3.pdf', null, null, null, false, 'ISB policy'),
  ('AIRG', 10, 50, 40, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "How organisations adopt AI and combine it with human expertise: what generative and agentic AI can and cannot do, AI strategy, the 'three lenses' view of organisational change (design, power and politics, culture), and leading reskilling and job redesign. Cases include AI Wars, Procter & Gamble, Davivienda Bank, JPMorganChase, Moderna and the instructor's own cases on a law firm and a fashion retailer. Taught by Prof. Arvind Karunakaran of Stanford University."
  },
  {
    "label": "Exams",
    "text": "None. Grading is two individual papers, a team presentation and class participation."
  },
  {
    "label": "Groups",
    "text": "Teams of 7, formed within your own section. The outline does not say who forms them."
  },
  {
    "label": "Work",
    "text": "Two individual analysis assignments of up to 2 pages each, one due before session 5 on Day 3 (25%) and one before session 7 on Day 4 (25%). The end-term assignment is a team slide presentation in class on Day 5 (40%). All are coded 0N."
  },
  {
    "label": "Notes",
    "text": "Participation is 10%, scored on the quality and quantity of contributions; you may be called on at any time and there are no points for attendance alone. Each day has several articles or cases to read. No technical or programming background is needed, and the three listed books are optional. The ISB attendance policy applies: missing 1 session lowers the grade by one level and missing 2 lowers it by two."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/AIRG_BW3.pdf', '7', false, null, false, 'ISB policy'),
  ('DTIS', 50, 0, 50, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "An international study trek to Singapore on how service firms use digital technology to change their processes, people and culture. You visit three or four service firms, preparing questions beforehand on a theme assigned to you, and compare two types of service in briefing and debrief sessions. Taught by Dr. Vijaya Sunder M of ISB. Company names and the visit schedule are shared at the first briefing on 1 February."
  },
  {
    "label": "Exams",
    "text": "None. Grading is participation, a group reaction paper and a group presentation."
  },
  {
    "label": "Groups",
    "text": "Groups of 5, formed by the faculty in the briefing session. Groups can mix students from both campuses; the course runs as one section."
  },
  {
    "label": "Work",
    "text": "A group reaction paper (30%) and a group presentation (20%) after the site visits. Individual participation is graded in two parts: the site visits (25%) and the discussions before and after them (25%). All work is coded 0N. The outline gives no length or due dates."
  },
  {
    "label": "Notes",
    "text": "Limited to 30 students across both campuses. You pay for flights, visa, insurance, accommodation and food and book them yourself; you must stay in the hotel ISB prescribes. ISB arranges and pays for local transport to the visits, and using it is compulsory. Be at the hotel from Monday 1 February 2027 for the first session. Attendance is 100% mandatory and any absence means an F. Business formal wear and a local SIM card are expected. There is no required textbook, and case studies are announced closer to the trek."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/DTIS_BW3.pdf', '5', null, 'Instructor-assigned', false, 'Stricter than ISB policy'),
  ('DTSP', 25, 35, 40, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "A study trek in Bangalore on how tech startups pivot: what triggers a pivot, how founders and investors handle it, and how timing affects the outcome. Days combine venture capital and founder sessions with visits to the deep tech ecosystem, including ART Park. Indicative hosts are Z47, Prime, PeakXV and BigBasket. Taught by Prof. K Ganesh (GrowthStory.in) and Prof. Vishal Karungulam (ISB)."
  },
  {
    "label": "Exams",
    "text": "None. Grading is a daily journal, a group pivot challenge and participation."
  },
  {
    "label": "Groups",
    "text": "The pivot challenge is done in teams. The outline gives no team size, formation method or cross-section rule."
  },
  {
    "label": "Work",
    "text": "An individual daily reflection journal linking each day's meetings to the trek's central question (35%, coded 3N-b). A group Pivot Challenge (40%, coded 1N): teams get a real pivot case, then submit and present a justified strategy on Founder Day, along with key learnings from the trek."
  },
  {
    "label": "Notes",
    "text": "Engagement and participation is 25% and includes punctuality. You must use the ISB transport for all visits; if you miss the bus or arrive late you are not allowed into that session. Phones are banned during sessions. You may stay outside the ISB-suggested hotel but must be at its pickup point on time. The trek is expected to end by 3:30 PM on Day 5. The outline links ISB's attendance and Study Trek policies, and does not state costs, calendar dates, prerequisites or readings."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/DTSP BW_3.pdf', null, null, null, false, 'ISB policy'),
  ('GIFT', 10, 50, 35, 5, 0, 0, 1, $b$[
  {
    "label": "About",
    "text": "A five-day study trek to GIFT City in Gandhinagar, home to India's only International Financial Services Centre. You visit the regulator (IFSCA), a bank unit, an international exchange, a reinsurer, an aircraft or ship leasing company, the bullion exchange and a fintech or global in-house centre. Mornings start with a faculty briefing on the pre-reads and days end with a team debrief. Taught by Prof. Ramabhadran S Thirumalai of ISB. Company names and timings are indicative."
  },
  {
    "label": "Exams",
    "text": "One ten-minute multiple-choice quiz on the Day 1 readings, taken on LMS during the first morning's session on 1 February (5%, coded 4N). No midterm or final."
  },
  {
    "label": "Groups",
    "text": "Groups of 5. The outline does not say who forms them or whether they can cross sections. One peer evaluation covers both group tasks and scales your group marks; not submitting it costs a 5-point penalty."
  },
  {
    "label": "Work",
    "text": "Four daily journals of 250-300 words (20% in total), a final reflection of 600-700 words due 7 February (20%), a group Padlet board with one post a day due 6 February (20%), and a group presentation on 5 February recommending how GIFT City should close one gap by 2030. The presentation is 7 minutes plus Q&A, marked on group content (15%) and your own delivery (10%)."
  },
  {
    "label": "Notes",
    "text": "The Finance Core course (FCRV) is a prerequisite. Participation and professionalism is 10%. All five days are compulsory with no absences allowed; in a medical or family emergency you must withdraw through ASA, or you get an F. Late work loses 5% per hour. AI may help with research, slides and language but cannot write the journals or reflection. You need a laptop and a free Padlet account. Pre-reads are required every day. The outline does not state travel or stay costs."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/GIFT_BW3.pdf', '5', null, null, true, 'Stricter than ISB policy'),
  ('IBCM', 20, 80, 0, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "A five-day study trek in Mumbai on how investment banks work: equity research, sales and structuring, IPOs, mergers and acquisitions, trading and algorithmic trading. Most days include a visit to an investment bank or its dealing room and a conversation with a senior banker. Taught by Prof. Krishnamurthy Vaidyanathan of ISB."
  },
  {
    "label": "Exams",
    "text": "None. Grading is five blogs, a reflection paper and class participation."
  },
  {
    "label": "Groups",
    "text": "No group work; every graded component is individual."
  },
  {
    "label": "Work",
    "text": "Five blogs of about 500 words, one due by 11:55 PM on each weekday of the trek (10% each, 50% in total), each commenting on a current news item about Indian investment banking or capital markets. One reflection paper of up to 1,500 words (30%) is due by 11:55 PM on the Sunday that ends the week. Both are coded 2N-c and late work is not accepted."
  },
  {
    "label": "Notes",
    "text": "Participation is 20%, and half of that (10%) is for attendance. The course assumes corporate finance and macroeconomics from the core. The reference book is Investment Banking Explained by Michel Fleuriet (2nd edition), with two or three chapters to read for each day. A virtual session runs 7 to 8 PM on the evening before each trek day. Using AI in the reflection paper is penalised. The schedule depends on the banks' availability, and the outline does not state travel or stay costs."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/IBCM_BW 3&4.pdf', null, null, null, false, 'Participation-linked'),
  ('MLAI', 20, 30, 50, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "How small teams build and market a product when AI agents do much of the work, followed through one running example: an AI-run hedge fund. It covers how companies are organising around AI, going from idea to working prototype, a marketing plan built with AI (segments, positioning, channels, compliance), and designing a team of people and AI agents."
  },
  {
    "label": "Exams",
    "text": "None. Grading is participation, a group presentation and an individual plan."
  },
  {
    "label": "Groups",
    "text": "Teams of 5, formed in session 1 within your section, with mixed backgrounds and ideally one member with technology or product experience and one with marketing or sales experience. The outline does not say who picks the teams. A confidential peer review can change your individual marks on the group assignment."
  },
  {
    "label": "Work",
    "text": "A group marketing plan to raise $100M for the fund (50%): exactly 5 slides due Saturday 9 AM, then an 8-minute presentation and 7-minute Q&A to a panel. An individual AI product and marketing plan for an industry you choose (30%): about 2,000 words plus appendix, including a simple prototype or mock-up, due 9 PM one week after the last session. Teammates may not submit on the same product."
  },
  {
    "label": "Notes",
    "text": "Participation is 20%. The course runs as five 4-hour sessions on Monday, Tuesday, Wednesday, Friday and Saturday, with Thursday left for team work. The ISB attendance policy applies, and the outline counts one missed session as 20% of the course. You need a laptop, a general AI assistant and an AI prototyping tool; free tiers are enough. No prerequisites, coding or finance background, and no textbook. Taught by Adarsh Nair, founder of an AI-native hedge fund and formerly at Airtel, Microsoft and McKinsey."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/MLAI_BW3.pdf', '5', false, null, true, 'ISB policy'),
  ('MSBP', 20, 20, 60, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "Marketing to low-income consumers, mainly in India with reference to other emerging markets: rural and urban disparities, consumer behaviour, market research tools, segmentation and positioning, branding, pricing and product strategy, and distribution. It includes a short market visit that uses the study of garbage to understand what people consume."
  },
  {
    "label": "Exams",
    "text": "None. The outline states there is no end-term test."
  },
  {
    "label": "Groups",
    "text": "Groups of 8 for the market visit project, within the same section. The outline says the instructor's side forms the student groups at the start of session 1, and does not give a separate size for the final project."
  },
  {
    "label": "Work",
    "text": "Teach-a-thought (20%, individual): about 24 students volunteer to present in class, four per session across six sessions, with topics announced a day ahead; everyone else submits a one-sheet written piece instead. A one-sheet group submission on the market visit (20%). A group solution to an assigned bottom-of-the-pyramid problem (40%), with a short written submission and a PowerPoint presentation in session 10; projects are drawn by lot."
  },
  {
    "label": "Notes",
    "text": "Attendance is graded at 10%, one mark per class attended, and class participation is another 10%. The market visit is a 2-hour session 9 activity in the immediate surroundings of the campus, and no cost is mentioned. The outline states no prerequisites or software. Recommended readings are listed for most sessions. Taught by Harish Bijoor of Harish Bijoor Consults Inc."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/MSBP_BW 3 & 4.pdf', '8', false, 'Instructor-assigned', false, 'Participation-linked'),
  ('NEXT', 20, 10, 30, 40, 0, 1, 0, $b$[
  {
    "label": "About",
    "text": "Moving from strong individual performer to someone who gets results through other people. Topics are why star hires disappoint, incentives, fairness, delegation and trust, disagreement, reinventing yourself, networks, coalitions, how power changes people, and conflict across a hierarchy. Most sessions start with a game, simulation or exercise, with the reading done afterwards."
  },
  {
    "label": "Exams",
    "text": "One individual final exam worth 40%, taken online within a week of session 10 (date to be confirmed). You get one question and one hour with the camera on, and explain your analysis on video in up to 10 minutes. It is one attempt, coded 4N. An AI tool proctors it and gives a first score, and the instructors decide the final grade."
  },
  {
    "label": "Groups",
    "text": "4-5 students, assigned by the instructors on day 1 within your section. These groups are used for reflection paper 2; groups for in-class exercises are formed on the day."
  },
  {
    "label": "Work",
    "text": "Reflection paper 1 (10%, individual, 500 words, due before session 3) on a recent episode where you were ineffective, marked on completeness. Reflection paper 2 (30%, group, 750 words, due before session 6) analyses a member's work situation using ideas from sessions 1-5."
  },
  {
    "label": "Notes",
    "text": "Class participation, including exercises and simulations, is 20%. You must pay Rs 1,000 to the course coordinator before session 10 to take part in the Commonwealth Game simulation; the outline does not say whether it is returned. The prerequisite is the core course Leading Self and Teams. Two short surveys are due before sessions 5 and 7, and sessions 7, 8 and 10 have pre-reads. No textbook or software, though you need a phone or laptop in class. The ISB attendance policy applies. Taught by Madan Pillutla (sessions 1-5) and Anand Narasimhan of IMD (sessions 6-10)."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/NEXT_BW3.pdf', '4-5', false, 'Instructor-assigned', false, 'ISB policy'),
  ('VIVC', 20, 60, 20, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "Applying value investing ideas to venture capital, where there is little financial data to work from. It covers investor psychology and bias, the theory of the firm, how technology and government shift industry boundaries, value chain analysis, building a thesis and doing due diligence, sourcing and closing deals, and managing a portfolio. It does not cover public markets, late-stage or large private equity investing, buyouts, or deal structuring."
  },
  {
    "label": "Exams",
    "text": "None. Grading is participation, an essay, a group project and a sector thesis report."
  },
  {
    "label": "Groups",
    "text": "4-5 students, with groups decided by the Academic Associates for a mix of academic and professional backgrounds and gender where possible."
  },
  {
    "label": "Work",
    "text": "An individual essay (20%, 800-word limit) due at the end of day 4, a group project (20%, 8 slides) due at the end of day 6, and an individual sector thesis report (40%, 6 pages excluding exhibits, in a prescribed format) due within 8 days of the block week ending. All are PDF submissions."
  },
  {
    "label": "Notes",
    "text": "Class participation is 20%. Articles, videos, papers and book excerpts are set for every session and must be covered in full; there is no required textbook or software. There are no prerequisites, though the outline says an interest in investing, technology, psychology and business history helps. It is seminar-style with guest lectures, and the ISB attendance policy applies. Taught by Rajeev Mantri, founder and managing partner of Navam Capital."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 3/VIVC_BW3.pdf', '4-5', null, 'Instructor-assigned', false, 'ISB policy'),
  ('BAAF', 20, 40, 40, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "How financial services firms use AI, matching a type of model to a business problem in each session: neural networks for classifying borrowers, image recognition for customer identity, reinforcement learning for trading, language models for compliance and customer care, anomaly detection for fraud, document summarising, and agents for portfolio management. It also covers managing AI products."
  },
  {
    "label": "Exams",
    "text": "None. Grading is individual assignments, participation, a group presentation and a group project."
  },
  {
    "label": "Groups",
    "text": "3-4 students depending on class size, within your section. Composition is described as any and typically random, and the instructor and Academic Associates may move people to balance numbers."
  },
  {
    "label": "Work",
    "text": "Two individual take-home assignments (40% in total) due at the start of the week, a group topic presentation in class (10%) with one or two groups presenting each session, and a group project (30%) due at the end of the block week. The outline gives no briefs, lengths or formats for these."
  },
  {
    "label": "Notes",
    "text": "Class participation is 20%. Pre-readings are set for every session, and laptops and mobile devices stay off during class. There are no prerequisites, software or textbook. The standard ISB attendance policy applies. The outline is marked as a draft. Taught by Lil Mohan, who lists the University of Chicago Booth School of Business as his affiliation."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/BAAF BW3 & 4.pdf', '3-4', false, null, false, 'ISB policy'),
  ('GRIT', 20, 30, 50, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "A field course on how companies prevent, withstand and recover from technology failures such as outages, data breaches, ransomware, vendor failures and faults in AI-generated code. Days 1-3 are on-site at Google, Microsoft and IndiGo (Hyderabad airport), day 4 is spent with an assigned Hyderabad startup, and day 5 is on campus building a resilience plan and presenting it to the founders."
  },
  {
    "label": "Exams",
    "text": "None. Grading is attendance, daily reflections, a peer evaluation and a group presentation with a report."
  },
  {
    "label": "Groups",
    "text": "Students split into teams on day 4 and each team is assigned one startup. The outline gives no team size, formation or section rules. A peer evaluation at the end is worth 10%."
  },
  {
    "label": "Work",
    "text": "Individual pre- and post-reflections each day on days 1-4 (30%, coded 3N-b), and a team presentation and short report on day 5 (40%, coded 1N) with a resilience plan for the crisis scenario given to the team's startup at the end of day 4."
  },
  {
    "label": "Notes",
    "text": "Attendance across days 0-5, including the evening debriefs on campus, is graded at 20% and mandatory, and the ISB attendance policy also applies. All site visits are in Hyderabad; exact locations, dates, reporting times and transport are to be shared before the block week. The outline states no fee, travel or stay cost, and no prerequisites, software or textbook."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/GRIT_BW4.pdf', null, null, null, true, 'Participation-linked'),
  ('MCIS', 40, 0, 30, 30, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "Management frameworks for large organisations (incentives, personnel, data systems and resource allocation) applied to the Indian state. The first half covers measurement, people, public finance and the state's role in markets; the second applies them to education, healthcare, courts and police, welfare, and jobs and growth."
  },
  {
    "label": "Exams",
    "text": "In-class pen-and-paper pop quizzes worth 30% in total (coded 4N), which check whether you did the pre-reading. The outline does not say how many there are. No mid-term or end-term."
  },
  {
    "label": "Groups",
    "text": "Groups of 5, randomly assigned by the faculty and Academic Associates. Cross-section groups are not allowed."
  },
  {
    "label": "Work",
    "text": "A take-home group assignment each day, set after the first session and due before the second class that day (30% in total, coded 0N). In the second class you defend that day's submission in a discussion of the case it covers (40%, coded 2N-a)."
  },
  {
    "label": "Notes",
    "text": "Two topics are taught each morning, with a presentation and discussion session in the afternoon or evening. The required textbook is Accelerating India's Development by Karthik Muralidharan, with one or two chapters per topic. Karthik Muralidharan (UC San Diego) teaches sessions 1-5 and Sabareesh Ramachandran (ISB) sessions 6-10. No prerequisites or software, and the ISB attendance policy applies."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/MCIS_BW3 & BW4.pdf', '5', false, 'Instructor-assigned', false, 'ISB policy'),
  ('SDLD', 25, 40, 15, 20, 0, 0, 1, $b$[
  {
    "label": "About",
    "text": "A five-day course on how you lead: the assumptions and habits behind your choices, your own definition of success, leading through others, and building organisations and institutions. It combines faculty experience, self-examination exercises and group work on realistic dilemmas, and ends with a personal leadership narrative and a 30-day behaviour commitment."
  },
  {
    "label": "Exams",
    "text": "One closed-book in-class quiz on day 1 covering the two required books, worth 20% (coded 4N). No mid-term or end-term."
  },
  {
    "label": "Groups",
    "text": "Groups of 5 assigned by the course team, mixed by function, industry, experience and gender, and fixed for the week. There is only one section. A different member presents each day."
  },
  {
    "label": "Work",
    "text": "A daily learning journal of up to 300 words plus a leadership narrative with a 30-day commitment plan (1,200-1,500 words, due 7 days after day 5), together worth 40%. Daily group caselet and simulation outputs (15%) are a 2-3 minute presentation and a one-page worksheet. Participation is 25%."
  },
  {
    "label": "Notes",
    "text": "Before the course you must read both required books in full (Mind Without Fear by Rajat Gupta, with a free copy provided, and Modern Wisdom, Ancient Roots by Srikumar Rao) and submit a 1,500-3,000 word personal essay on LMS at least 10 days ahead. The essay is mandatory, ungraded and shared with the class and faculty; AI may be used on it only for grammar and flow. An ungraded review of up to 300 words is due 30 days after the course. The ISB attendance policy applies: 1 missed session lowers the grade one level, 2 lower it two, and more is an F. No software or prior coursework is needed."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/SDLD_BW4.pdf', '5', null, 'Instructor-assigned', false, 'ISB policy'),
  ('SOMS', 0, 40, 60, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "A five-day team simulation, the Cesim Global Challenge, in which each team runs a global technology company across the USA, Asia and Europe over several simulated years. Decisions span strategy, production, procurement, logistics, HR, R&D, marketing and finance, with faculty debriefs after the competitive rounds."
  },
  {
    "label": "Exams",
    "text": "No sit-down exam. There is an individual assessment given as homework on day 4, worth 25% and coded 4N; the outline does not describe its format."
  },
  {
    "label": "Groups",
    "text": "The simulation and final presentation are done in teams. The outline gives no team size, formation or section rules. A team and peer assessment is worth 10%, with a pre-test on day 2 and a post-test on day 5."
  },
  {
    "label": "Work",
    "text": "Team simulation performance (35%), a team presentation on day 5 (15%), the individual homework assessment (25%), individual simulation onboarding exercises (10%) and practice rounds (5%). Practice is on day 1 and the competitive rounds run on days 2-4."
  },
  {
    "label": "Notes",
    "text": "Before the course there is a 60-minute webinar and 90 minutes of individual Cesim modules. You are expected to apply strategy, operations, economics, finance and marketing concepts, many of them from core courses. Final scores are fitted to a normal distribution, so grades depend on standing relative to the cohort. The outline strongly discourages dropping the course after the last bidding round because the software is licensed. No textbook, and the ISB attendance policy is strictly followed."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/SOMS_BW 4.pdf', null, null, null, true, 'ISB policy'),
  ('STGB', 20, 40, 40, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "Strategy and governance in business groups, including conglomerates and family-owned businesses, with a focus on India. It covers how groups form, grow and diversify, acquisitions and alliances, global expansion, family governance and succession, regulation, and digital transformation. Cases are the Aditya Birla Group, Uber, and Amazon versus Walmart."
  },
  {
    "label": "Exams",
    "text": "None. The individual analysis is an open-book take-home submission."
  },
  {
    "label": "Groups",
    "text": "6 or 7 students, within your section. Each group is randomly given one Indian business group to study. The outline does not say how the student groups themselves are formed."
  },
  {
    "label": "Work",
    "text": "A group project (40%) on your assigned business group: a 12-slide report plus a presentation of up to 6 slides and 10 minutes in session 10. An individual analysis (40%) of 5 pages plus 2 pages of exhibits on a course-related topic, due on a date agreed after the class ends."
  },
  {
    "label": "Notes",
    "text": "Class participation is 20%. Sessions 1-9 each include group work that builds toward the final project. A basic understanding of corporate strategy is expected, and earlier coursework in corporate finance and organisational theory is recommended but not required. The reading list is recommended, not mandatory, though session 8 lists required articles and three sessions need case preparation. The ISB attendance policy applies. Taught by Nirmalya Kumar."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/STGB_BW 3& 4.pdf', '6 or 7', false, null, false, 'ISB policy'),
  ('TFTM', 20, 70, 10, 0, 0, 0, 0, $b$[
  {
    "label": "About",
    "text": "How founders make decisions under uncertainty: co-founder conflict, raising capital and equity, launching, startup building blocks, brand and storytelling, people and culture, and the founder as leader. It uses case studies, a guest founder session and two case workshops, and draws on the instructors' experience of building and exiting an education company."
  },
  {
    "label": "Exams",
    "text": "None. Grading is three individual assignments, one group assignment and participation."
  },
  {
    "label": "Groups",
    "text": "One group assignment, the 60-Day Founder Test, worth 10%. The outline gives no group size, formation or section rules."
  },
  {
    "label": "Work",
    "text": "A long-form, podcast-style interview with a founder or co-founder (50%, coded 2N-b), due after the ten sessions end. Two smaller individual assignments, Cost of Brand and a worksheet, are 10% each and coded 4N. Class participation is 20%."
  },
  {
    "label": "Notes",
    "text": "You must have a preliminary startup idea before bidding; the outline makes this mandatory. Each founder can be interviewed by only one student, so it advises lining one up early and doing the interview on the Thursday or Friday of the course week. Taught by Shreyasi Singh and Pramath Raj Sinha. No required textbook or software; The Founder's Dilemmas by Noam Wasserman is recommended. The ISB attendance policy is referenced."
  }
]$b$,
   'https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared Documents/General/PGP_Mohali/2026-2027/Course_Outlines/Block Week 4/TFTM_BW4.pdf', null, null, null, false, 'ISB policy')
) as v(code, p, i, g, e, mid, endt, quiz, brief, url, gsize, xsec, form, peer, att)
join public.courses c on c.cohort_id = 'pgp-2027-mohali' and c.code = v.code
on conflict (course_id) do update set
  grade_participation_pct = excluded.grade_participation_pct, grade_individual_pct = excluded.grade_individual_pct,
  grade_group_pct = excluded.grade_group_pct, grade_exam_pct = excluded.grade_exam_pct,
  exam_midterm_count = excluded.exam_midterm_count, exam_endterm_count = excluded.exam_endterm_count,
  exam_quiz_count = excluded.exam_quiz_count, brief = excluded.brief, source_url = excluded.source_url,
  group_size = excluded.group_size, cross_section = excluded.cross_section, group_formation = excluded.group_formation,
  peer_eval = excluded.peer_eval, attendance = excluded.attendance, extracted_at = excluded.extracted_at;

-- 5. Links to the two dossiers: Course Resources and the sidebar
insert into public.resources (title, url, resource_type)
select v.title, v.url, 'Platform Directory'
from (values ('Block Week 3 Dossier', '/dossier/block-week-3'), ('Block Week 4 Dossier', '/dossier/block-week-4')) as v(title, url)
where not exists (select 1 from public.resources r where r.url = v.url);

-- ASA's guide to backup courses, 23 Dec 2026: the source for the popup's wording below.
insert into public.resources (title, url, description, resource_type, cohort_id, pinned)
select 'Block Week bidding and backup courses: ASA guide', v.url, 'How backup courses, waitlists, drops and bid points work, with Registro screenshots', 'General', 'pgp-2027-mohali', true
from (values ('https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared%20Documents/General/PGP_Mohali/2026-2027/Presentation%20on%20Electives/Bidding%20Info%20Session/Block_Week_Presentation.pdf')) as v(url)
where not exists (select 1 from public.resources r where r.url = v.url);

insert into public.nav_links (label, href, icon, link_type, visibility, sort_order)
values ('Block Week 3 Dossier', '/dossier/block-week-3', 'Star', 'internal', 'everyone', 0),
       ('Block Week 4 Dossier', '/dossier/block-week-4', 'Star', 'internal', 'everyone', 1)
on conflict (href) do nothing;
-- The sidebar shows the first four links, so Term 6 goes last and the calendar stays visible.
update public.nav_links set sort_order = 9 where href = '/dossier/term-6';

-- 6. Live round. Term 6 comes off: its bidding closed on 22 Dec 2026.
update public.cohorts set live_bidding_terms = array['Block Week 3', 'Block Week 4'], updated_at = now()
where id = 'pgp-2027-mohali';

update public.dashboard_popups set enabled = false, updated_at = now() where slug = 'term6_bidding';

insert into public.dashboard_popups
  (slug, enabled, title, body, icon, page, frequency, primary_label, primary_action, primary_target, secondary_label)
values
  ('block_weeks_3_4_bidding', true, 'Block Week 3 and 4 bidding: Phase 1',
   'Phase 1 runs from Saturday 26 December, 10:00 AM to Monday 28 December, 8:00 AM. You need to take part in it to be eligible for Phase 4. You can add one backup course per block week, considered only if ASA cancels your primary or its waitlist is dissolved in Phase 2. Phase 2 is the only chance to drop. ASA''s guide is in Course Resources.',
   null, '/tracker', 'once', 'Open the Planner', 'internal', '/planner', 'Later')
on conflict (slug) do update set enabled = excluded.enabled, title = excluded.title, body = excluded.body,
  page = excluded.page, frequency = excluded.frequency, primary_label = excluded.primary_label,
  primary_action = excluded.primary_action, primary_target = excluded.primary_target,
  secondary_label = excluded.secondary_label, updated_at = now();
