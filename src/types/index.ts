export interface User {
  id: string;
  name: string;
  email: string;
  is_admin?: boolean;
  cohort_year?: number | null; // with campus, picks the user's batch (cohorts); null until they choose
  campus?: string | null;
}

// The six ISB concentration areas + four industry specializations.
// Source: Elective Courses and Concentration Areas_2026-27, Bidding Session Summary.
export type ConcentrationArea =
  | "Entrepreneurship"
  | "Finance"
  | "Marketing"
  | "Operations Management"
  | "Information Technology Management"
  | "Strategy and Leadership";

export type IndustrySpecialization =
  | "Healthcare"
  | "Manufacturing"
  | "Public Policy"
  | "Infrastructure";

export type TermCode = "Term 1" | "Term 2" | "Term 3" | "Term 4" | "Term 5" | "Term 6" | "Term 7" | "Block Week 1" | "Block Week 2" | "Block Week 3" | "Block Week 4";

export interface Course {
  id: string;
  code: string;
  name: string;
  professor: string;
  term: TermCode;
  credits: number;
  concentration_areas: ConcentrationArea[]; // cross-listed courses can map to more than one; student picks ONE at bid time
  industry_specializations: IndustrySpecialization[];
  is_strategy_ob_course?: boolean; // for the STLD 2+2+2 split rule
  prerequisite_course_ids?: string[];
  is_active: boolean; // soft-disable instead of delete — false means dropped/hidden from students
  is_core: boolean; // mandatory core course — not bid on, doesn't count toward elective/concentration credits
  academic_area: string | null; // ASA's academic-area code, e.g. "FINC", "ORBH"
  academic_associates: string[];
  overview_video_url: string | null;
  cohort_id: string; // the batch this course row belongs to (cohorts.id); each batch has its own rows
}

// From ISB's Atrium Faculty list. Only visible to signed-in users (RLS).
export interface Faculty {
  id: string;
  name: string;
  designation: string | null;
  faculty_type: string | null;
  academic_area: string | null;
  affiliation: string | null;
  profile_url: string | null;
  bio_url: string | null;
  photo_url: string | null;
  ratings_url: string | null;
  ratings_legacy_url: string | null;
}

export interface CourseFaculty {
  course_id: string;
  faculty_id: string;
  sessions: string | null; // "Sessions 1-5", or the sections a core-course instructor teaches
  affiliation: string | null; // as ASA's lineup lists it for this course
  sort_order: number;
}

// One past offering from ASA's FacultyRatings pages. Scales differ by year
// (1-7 before AY 2025-26, 1-5 after), so never average across them.
export interface FacultyRating {
  id: string;
  faculty_id: string;
  course_code: string | null;
  offering: string;
  academic_year: string | null;
  campus: "Mohali" | "Hyderabad" | null; // null = ASA's page doesn't say (every pre-2025-26 row)
  term_label: string | null; // "T4", "BW2"
  sort_key: number;
  scale: 5 | 7;
  instructor_rating: number | null;
  course_rating: number | null;
  difficulty: number | null;
  workload: number | null;
  pace: number | null;
  feedback: number | null;
  enrollments: number | null;
  respondents: number | null;
}

// Per-course grading DNA — extracted from official course outlines, admin-editable
// after that. Not every course has one yet (only Term 4 as of this writing); the
// planner should degrade gracefully when a course_id has no matching row.
export interface CourseGradingProfile {
  course_id: string;
  grade_participation_pct: number;
  grade_individual_pct: number;
  grade_group_pct: number;
  grade_exam_pct: number;
  exam_midterm_count: number;
  exam_endterm_count: number;
  exam_quiz_count: number;
  load_quant: number;
  load_assignments: number;
  load_participation: number;
  load_exam_pressure: number;
  load_group: number;
  load_reading: number;
  brief: { label: string; text: string }[];
  // Anecdotal word of mouth from students who took the course -- not from the
  // outline, can be wrong, can contradict itself between students.
  student_feedback: string[];
  // Read off the outline's standard Group Information / Peer Evaluation /
  // Attendance blocks. null means the outline doesn't say -- render as
  // "not stated", never as a claim.
  group_size: string | null;
  cross_section: boolean | null;
  group_formation: GroupFormation | null;
  peer_eval: boolean | null;
  attendance: AttendancePolicy | null;
  source_url: string | null;
  extracted_at: string | null;
}

export type GroupFormation = "Self-select" | "Instructor-assigned" | "ASA-assigned";

// 'ISB policy' is not lenient: under it a single missed session already costs a
// letter grade. The other three are course-specific departures from it.
export type AttendancePolicy =
  | "Not mandatory"
  | "ISB policy"
  | "Participation-linked"
  | "Stricter than ISB policy";

// The five core courses whose F grade blocks a specific concentration.
export interface GatingCoreCourse {
  id: string;
  name: string;
  term: string;
  blocks_concentration: ConcentrationArea;
}

export interface StudentAcademicProfile {
  user_id: string;
  undergrad_field: string;
  work_ex_domain: string;
  work_ex_role: string;
  work_ex_years: number;
  failed_gating_courses: string[]; // ids of GatingCoreCourse the student failed, if any
  target_concentrations: ConcentrationArea[]; // 0-2 per ISB's "at most two" rule; empty = not pursuing one
  target_specialization?: IndustrySpecialization | "none" | "undecided";
  completed_term2_flexi: string[]; // codes of the batch's Term 2 Flexi Core courses
  completed_term3_flexi: string[]; // codes of the batch's Term 3 Flexi Core courses
  // Flexi Core doesn't count toward credit on its own — only if a student picks a
  // 3rd course beyond the required 2 does ISB mandatorily convert that extra one
  // into an elective. These track which completed_term*_flexi code (if any) is
  // that conversion; that's the only one credit math should count.
  term2_converted_elective: string | null;
  term3_converted_elective: string | null;
  // Self-reported — Exchange bidding draws from the same 4,500-point pool as
  // regular elective bidding but isn't modeled as a full flow yet (ROADMAP).
  international_exchange_points_used: number | null;
  inter_campus_exchange_points_used: number | null;
  // A cross-listed course only counts toward ONE concentration (Elective Bidding
  // FAQ Q45), student's choice. Keyed by course code; only meaningful when a
  // course maps to 2+ of this student's target_concentrations.
  cross_listed_concentration_choices: Record<string, ConcentrationArea>;
  onboarded_at?: string | null; // first-sign-in setup finished; null for a new account
  share_bid_results?: boolean | null; // may future batches see this student's paid points in a range; null = not asked yet
}

// Grouped into 4 tabs per course in the UI — see RESOURCE_TABS in lib/options.ts.
export type ResourceType =
  | "Course Outline"
  | "Professor Profile"
  | "Slides"
  | "Session Transcript"
  | "Summary"
  | "PYQP"
  | "Custom GPT"
  | "Cheatsheet"
  | "Student Notes"
  | "Other"
  | "Platform Directory"
  | "General";

// Types that make sense tied to a term/course. Platform Directory and General are cohort-wide.
export const COURSE_SCOPED_RESOURCE_TYPES: ResourceType[] = [
  "Course Outline", "Professor Profile", "Slides", "Session Transcript", "Summary",
  "PYQP", "Custom GPT", "Cheatsheet", "Student Notes", "Other",
];

export interface Resource {
  id: string;
  title: string;
  url: string;
  description: string | null;
  resource_type: ResourceType;
  term: string | null;
  course_id: string | null;
  created_at: string;
  pinned: boolean; // sorts first within its own section/tab (e.g. top of a course's "Other" tab)
  pinned_global: boolean; // shows in a sticky banner at the top of Course Resources regardless of filters
  cohort_id?: string | null; // set for a whole-term resource (no course); null = every batch
}

export type NotificationTag = "Urgent" | "Important" | "Info" | "General";

export interface Notification {
  id: string;
  title: string;
  body: string;
  tag: NotificationTag;
  pinned: boolean;
  created_at: string;
}

export type NavLinkType = "internal" | "external";
export type NavLinkVisibility = "everyone" | "admin";

// Admin-managed extra sidebar links, rendered below the locked core pages.
export interface NavLink {
  id: string;
  label: string;
  icon: string; // key into NAV_LINK_ICONS (src/lib/navLinkIcons.ts)
  link_type: NavLinkType;
  href: string;
  visibility: NavLinkVisibility;
  sort_order: number;
  created_at: string;
}

export type PopupFrequency = "always" | "session" | "once";
export type PopupPrimaryAction = "dismiss" | "internal" | "external";

// Admin-authored dashboard popup — see supabase/migrations/20260910084958_dashboard_popups_generic.sql.
// slug is the primary key; admin-created popups get a random slug (never referenced by code),
// while a handful of legacy slugs (e.g. "bidding_reconciliation") predate this generic system.
export interface DashboardPopup {
  slug: string;
  enabled: boolean;
  title: string;
  body: string;
  icon: string | null; // key into POPUP_ICONS (src/lib/popupIcons.ts), or null for no icon
  page: string; // route pathname prefix to show on; "" = every page
  frequency: PopupFrequency;
  primary_label: string;
  primary_action: PopupPrimaryAction;
  primary_target: string | null; // internal path or external URL, required unless action is "dismiss"
  secondary_label: string | null; // null/blank hides the secondary (dismiss-only) button
  updated_at: string;
}

// Cohort Bidding Pulse Check — see supabase/migrations/20260730090000_pulse_check.sql
// and 20260804160000_pulse_check_edit_cap_and_delete.sql. A student's own
// submission can be edited up to 3 times and removed outright at any point
// (both RLS-enforced via edit_count / a delete policy, not just a UI
// restriction) and is never readable by other students as a raw row — only
// through the threshold-gated pulse_check_results_by_term() RPC below.
export interface PulseCheckSubmission {
  id: string;
  user_id: string;
  course_id: string;
  term: string; // denormalized from courses.term at submit time
  bid_points_estimate: number;
  edit_count: number; // 0-3; no further edits possible once it hits 3
  created_at: string;
}

// Shape returned by the pulse_check_results_by_term RPC — a 5-number summary
// (min/P25/median/P75/max), all null until respondent_count clears the
// in-DB threshold (5) — never a partial number standing in for real signal.
export interface PulseCheckResult {
  course_id: string;
  respondent_count: number;
  min_points: number | null;
  p25_points: number | null;
  median_points: number | null;
  p75_points: number | null;
  max_points: number | null;
}

// Shape returned by pulse_check_histogram_by_term — 5 adaptive-width buckets
// per course (via Postgres's width_bucket()), only present for courses that
// clear the >=5 respondent threshold. A coarser aggregate than the 5-number
// summary above, not a new privacy exposure.
export interface PulseCheckHistogramBucket {
  course_id: string;
  bucket_index: number;
  bucket_start: number;
  bucket_end: number;
  bucket_count: number;
}
