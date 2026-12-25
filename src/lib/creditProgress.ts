import type { Course, ConcentrationArea, IndustrySpecialization, StudentAcademicProfile } from "../types";
import type { BidPlanEntry } from "../hooks/useBidPlan";
import type { ActualEnrollment } from "../hooks/useActualEnrollments";
import { isRoundOver, type CohortRules, type CohortTerm } from "./cohort";

export const REQUIRED_CREDITS_PER_AREA = 6;

// A course a student has "secured" toward credit — satisfied by both a planned
// bid (BidPlanEntry) and a confirmed result (ActualEnrollment), so this math
// runs unchanged against either the Bidding Planner or the Credit Tracker.
export interface SecuredCourseEntry {
  course_id: string | null;
  term: string;
  is_backup?: boolean;
}

// Which terms/block weeks are ever biddable, and the order they display in —
// structural (ISB's bidding calendar shape), unlike the min/max credit values
// below, which are admin-editable via app_settings.term_credit_limits since
// ISB can change those term to term without a code change + redeploy.
export const BIDDABLE_TERM_ORDER = [
  "Term 4", "Term 5", "Term 6", "Term 7",
  "Block Week 1", "Block Week 2", "Block Week 3", "Block Week 4",
];

// Fallback used until app_settings.term_credit_limits loads, and to fill in
// any term the admin-edited value is missing — see useCohort.
export const DEFAULT_TERM_CREDIT_LIMITS: Record<string, { min: number; max: number }> = {
  "Term 4": { min: 3, max: 4 },
  "Term 5": { min: 3, max: 5 },
  "Term 6": { min: 3, max: 4 },
  "Term 7": { min: 3, max: 5 },
  "Block Week 1": { min: 0, max: 1 },
  "Block Week 2": { min: 0, max: 1 },
  "Block Week 3": { min: 0, max: 1 },
  "Block Week 4": { min: 0, max: 1 },
};

// Bidding only exists from Term 4 onward — Flexi Core (Term 2/3) and core
// courses (Term 1-4) are never bid on (Elective Bidding FAQ, Flexi Core doc:
// "there is no bidding involved in this process").
export function isBiddableTerm(term: string) {
  return BIDDABLE_TERM_ORDER.includes(term);
}

/** Name shown for a saved bid or enrolment. `allCourses` includes switched-off ones, so a dropped
    course keeps its name; credit math still runs on the active list only. */
export function courseLabel(courseId: string | null, allCourses: Course[]): string {
  const course = allCourses.find((c) => c.id === courseId);
  if (!course) return "Unknown course";
  return course.is_active ? course.name : `${course.name} (dropped)`;
}

export function isBlockWeek(term: string) {
  return term.startsWith("Block Week ");
}

/**
 * Block week backups (Registro, 25 Dec 2026): one primary and one backup per block week, at most
 * one allocated. So a backup never counts toward credits, and only the higher of the two bids is
 * held. The second course added to a block week is its backup.
 */
export function addsAsBackup(term: string, bidEntries: SecuredCourseEntry[]): boolean {
  return isBlockWeek(term) && bidEntries.some((e) => e.term === term && !e.is_backup);
}

/**
 * How a planned block week course can change role. "primary" swaps it with the current primary, as
 * Registro's "Make Primary" does (each bid stays with its course). "backup" is for a week that
 * holds two ordinary courses, e.g. after ISB moves one into it.
 */
export function backupSwitch(entry: BidPlanEntry, bidEntries: BidPlanEntry[]): "primary" | "backup" | null {
  if (!isBlockWeek(entry.term)) return null;
  const week = bidEntries.filter((e) => e.term === entry.term);
  const primaries = week.filter((e) => !e.is_backup);
  if (entry.is_backup) return primaries.length <= 1 ? "primary" : null;
  return primaries.length === 2 && week.length === 2 ? "backup" : null;
}

/** Points a plan holds: every bid, except that a backup adds only what it bids above its block week's primary. */
export function pointsHeld(bidEntries: BidPlanEntry[]): number {
  const primaries = bidEntries.filter((e) => !e.is_backup);
  const sum = (entries: BidPlanEntry[]) => entries.reduce((total, e) => total + e.planned_points, 0);
  return bidEntries
    .filter((e) => e.is_backup)
    .reduce((total, b) => total + Math.max(0, b.planned_points - sum(primaries.filter((e) => e.term === b.term))), sum(primaries));
}

/** Credits planned in one term, against its min and max. */
export function creditsInTerm(term: string, bidEntries: SecuredCourseEntry[], courses: Course[]): number {
  return bidEntries
    .filter((e) => e.term === term && !e.is_backup)
    .reduce((sum, e) => sum + Number(courses.find((c) => c.id === e.course_id)?.credits ?? 0), 0);
}

/**
 * Planned bids whose term has finished but whose outcome hasn't been logged yet
 * (BidPlanEntry.actual_points is null) — the Credit Tracker prompts these first,
 * before falling back to a blank "log a confirmed course" picker, since the plan
 * is usually right and re-typing it is wasted effort. `actual_points = 0` means
 * "resolved, didn't get it"; a real winning bid is always >= the batch's minimum bid.
 * A backup drops out once its primary was won, since only one course is allocated per block week.
 */
export function pendingReconciliations(bidEntries: BidPlanEntry[], terms: CohortTerm[], today: Date = new Date()): BidPlanEntry[] {
  const wonPrimary = (term: string) => bidEntries.some((e) => e.term === term && !e.is_backup && (e.actual_points ?? 0) > 0);
  return bidEntries.filter((e) => e.course_id && isBiddableTerm(e.term) && isRoundOver(e.term, terms, today) && e.actual_points === null
    && !(e.is_backup && wonPrimary(e.term)));
}

/** A student's mandatorily-converted Flexi Core courses — the only Flexi picks that count toward credit. */
function convertedFlexiCourses(profile: StudentAcademicProfile, courses: Course[]): Course[] {
  const codes = [profile.term2_converted_elective, profile.term3_converted_elective].filter((c): c is string => !!c);
  return courses.filter((c) => codes.includes(c.code));
}

/**
 * Which single concentration a cross-listed course counts toward
 * (Elective Bidding FAQ Q45: only one, student's choice — DATA_MODEL.md).
 *
 * An explicit choice wins, and may name any area the course is listed under —
 * not only the student's two targets — so a student weighing a switch can see
 * where a course would land. Picking a non-target area does mean the course
 * stops counting toward either target; ConcentrationChoice says so on screen.
 *
 * With no explicit choice, the fallback is unchanged: whichever target
 * concentration the course overlaps, in the order the student listed them.
 */
export function chosenConcentrationFor(course: Course, profile: StudentAcademicProfile): ConcentrationArea | null {
  const chosen = profile.cross_listed_concentration_choices[course.code];
  if (chosen && course.concentration_areas.includes(chosen)) return chosen;
  const overlapping = profile.target_concentrations.filter((a) => course.concentration_areas.includes(a));
  return overlapping[0] ?? course.concentration_areas[0] ?? null;
}

/** Courses a student already has "in hand" toward an area: a converted Flexi elective + planned bid entries. */
export function coursesCountingToward(
  area: ConcentrationArea | IndustrySpecialization,
  kind: "concentration" | "specialization",
  profile: StudentAcademicProfile,
  courses: Course[],
  bidEntries: SecuredCourseEntry[]
): Course[] {
  // Specialization overlap with a concentration is explicitly allowed (up to 3
  // credits, FAQ Q47) — only concentration-vs-concentration cross-listing is exclusive.
  const matches = (c: Course) =>
    kind === "concentration"
      ? chosenConcentrationFor(c, profile) === area
      : c.industry_specializations.includes(area as IndustrySpecialization);

  const convertedCodes = new Set(convertedFlexiCourses(profile, courses).map((c) => c.code));
  const plannedCourseIds = new Set(bidEntries.filter((e) => isBiddableTerm(e.term) && !e.is_backup).map((e) => e.course_id));

  return courses.filter((c) => matches(c) && (convertedCodes.has(c.code) || plannedCourseIds.has(c.id)));
}

/** Total elective credits secured toward the 18-credit graduation requirement: converted Flexi +
    courses in bidding terms. A core course that happens to sit in a bidding term (SUET, Term 4) is
    logged for its grade but never counts as an elective. */
export function totalElectiveCreditsSecured(profile: StudentAcademicProfile, courses: Course[], bidEntries: SecuredCourseEntry[]): number {
  const convertedCredits = convertedFlexiCourses(profile, courses).reduce((sum, c) => sum + Number(c.credits), 0);
  const plannedCredits = bidEntries
    .filter((e) => isBiddableTerm(e.term) && !e.is_backup)
    .reduce((sum, e) => {
      const course = courses.find((c) => c.id === e.course_id);
      return sum + (course && !course.is_core ? Number(course.credits) : 0);
    }, 0);
  return convertedCredits + plannedCredits;
}

/**
 * The bid-points budget ledger: reserve rule (100 pts/remaining elective credit,
 * FAQ Q5/Elective Course Registration doc) computed against real secured credits
 * rather than a 1-entry-=-1-credit approximation, plus Exchange points already
 * spent — International/Inter-Campus Exchange draw from the same 4,500-point
 * pool as regular elective bidding (FAQ Q4, Exchange PPT "Bid Points").
 *
 * `pointsAvailable` tracks the full 4,500 pool directly (total minus what's
 * actually spent) so it moves with every planned course. `remainingPoints`
 * nets the reserve out too — it goes negative once a plan dips into the
 * points ISB wants held back for still-unsecured credits, which is a soft
 * warning, not a hard cap (a student can still submit that plan).
 */
export function computeBidBudget(profile: StudentAcademicProfile, courses: Course[], bidEntries: SecuredCourseEntry[], pointsPlanned: number, rules: CohortRules) {
  const creditsSecured = totalElectiveCreditsSecured(profile, courses, bidEntries);
  const reserved = Math.max(0, rules.electiveCreditsRequired - creditsSecured) * rules.reservePerCredit;
  const exchangePointsUsed = (profile.international_exchange_points_used ?? 0) + (profile.inter_campus_exchange_points_used ?? 0);
  const pointsAvailable = rules.totalBidPoints - pointsPlanned - exchangePointsUsed;
  const remainingPoints = pointsAvailable - reserved;
  return { creditsSecured, reserved, exchangePointsUsed, pointsAvailable, remainingPoints };
}

export function creditsCountingToward(
  area: ConcentrationArea | IndustrySpecialization,
  kind: "concentration" | "specialization",
  profile: StudentAcademicProfile,
  courses: Course[],
  bidEntries: SecuredCourseEntry[]
): number {
  // credits is numeric in Postgres — PostgREST may serialize it as a string, so coerce explicitly.
  return coursesCountingToward(area, kind, profile, courses, bidEntries).reduce((sum, c) => sum + Number(c.credits), 0);
}

/** Every course matching an area — added-to-plan ones included, never hidden once picked. */
export function allCoursesForArea(
  area: ConcentrationArea | IndustrySpecialization,
  kind: "concentration" | "specialization",
  courses: Course[]
): Course[] {
  const matches = (c: Course) =>
    kind === "concentration"
      ? c.concentration_areas.includes(area as ConcentrationArea)
      : c.industry_specializations.includes(area as IndustrySpecialization);
  return courses.filter(matches);
}

// Which term(s)/block week(s) are the current bidding round — admin-editable via
// the batch (see useCohort) rather than hardcoded, since the round changes
// on ISB's own schedule and shouldn't require a code change + redeploy to update.
export function isLiveNow(term: string, liveBiddingTerms: string[]) {
  return liveBiddingTerms.includes(term);
}

// ISB's actual scale, confirmed against a real elearn.isb.edu letter grade
// report (Eshan's own Term 1: C=2, B=3, A-=3.5, credit-weighted average
// reproduced that report's GPA of 3.18 exactly). Whole letters sit on integers
// (A=4, B=3, C=2, D=1, F=0); the "-" grades shift down by 0.5. ISB has no "+"
// grades. Only C/B/A- are directly confirmed — the rest follow that same
// confirmed step pattern, not independently verified.
// Pass/Fail-designated courses are excluded from GPA per the Programme
// Structure doc; the letter grade "F" (a real failing grade, not a Pass/Fail
// course) still counts.
export const GRADE_POINTS: Record<string, number> = {
  "A": 4.0, "A-": 3.5,
  "B": 3.0, "B-": 2.5,
  "C": 2.0, "C-": 1.5,
  "D": 1.0, "F": 0.0,
};

export function computeGPA(entries: ActualEnrollment[], courses: Course[]): number | null {
  let creditSum = 0;
  let pointSum = 0;
  for (const e of entries) {
    const points = e.grade ? GRADE_POINTS[e.grade] : undefined;
    if (points === undefined) continue;
    const course = courses.find((c) => c.id === e.course_id);
    const credits = course ? Number(course.credits) : 0;
    creditSum += credits;
    pointSum += credits * points;
  }
  return creditSum > 0 ? pointSum / creditSum : null;
}
