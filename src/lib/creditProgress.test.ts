import { describe, expect, it } from "vitest";
import {
  computeBidBudget, computeGPA, chosenConcentrationFor, courseLabel, creditsCountingToward,
  pendingReconciliations, totalElectiveCreditsSecured,
} from "./creditProgress";
import { getCurrentTermCode, isRoundOver, termSequence, type CohortRules, type CohortTerm } from "./cohort";
import type { BidPlanEntry } from "../hooks/useBidPlan";
import type { ActualEnrollment } from "../hooks/useActualEnrollments";
import type { Course, StudentAcademicProfile } from "../types";

// Co'27 Mohali's real rules and a slice of its calendar, as stored in the cohorts tables.
const RULES: CohortRules = { totalBidPoints: 4500, minBid: 100, reservePerCredit: 100, electiveCreditsRequired: 18 };
const TERMS: CohortTerm[] = [
  { term: "Term 3", starts_on: "2026-07-13", ends_on: "2026-08-23", bidding_closes_on: null },
  { term: "Term 4", starts_on: "2026-09-07", ends_on: "2026-10-18", bidding_closes_on: null },
  { term: "Term 5", starts_on: "2026-10-19", ends_on: "2026-11-29", bidding_closes_on: "2026-10-10" },
];

const course = (id: string, code: string, term: string, credits: number | string, areas: string[] = []): Course => ({
  id, code, name: code, professor: "", term: term as Course["term"], credits: credits as number,
  concentration_areas: areas as Course["concentration_areas"], industry_specializations: [],
  is_active: true, is_core: false, academic_area: null, academic_associates: [], overview_video_url: null, cohort_id: "pgp-2027-mohali",
});

const profile = (over: Partial<StudentAcademicProfile> = {}): StudentAcademicProfile => ({
  user_id: "u", undergrad_field: "", work_ex_domain: "", work_ex_role: "", work_ex_years: 0,
  failed_gating_courses: [], target_concentrations: [], completed_term2_flexi: [], completed_term3_flexi: [],
  term2_converted_elective: null, term3_converted_elective: null,
  international_exchange_points_used: null, inter_campus_exchange_points_used: null,
  cross_listed_concentration_choices: {}, ...over,
});

const COURSES = [
  course("c1", "FSAN", "Term 4", 1, ["Finance"]),
  course("c2", "MKTR", "Term 4", "0.5", ["Marketing", "Strategy and Leadership"]), // numeric arrives as a string
  course("c3", "FRNT3", "Term 2", 1),
  course("c4", "SUET", "Term 3", 1, ["Finance"]),
];

const bid = (id: string, course_id: string, term: string, actual_points: number | null = null): BidPlanEntry => ({
  id, user_id: "u", course_id, term, planned_points: 500, actual_points,
});

describe("elective credits", () => {
  it("counts biddable-term courses and the converted Flexi Core course, with fractional credits", () => {
    const p = profile({ term2_converted_elective: "FRNT3" });
    const entries = [{ course_id: "c1", term: "Term 4" }, { course_id: "c2", term: "Term 4" }, { course_id: "c4", term: "Term 3" }];
    // c4 sits in a non-biddable term, so it doesn't count.
    expect(totalElectiveCreditsSecured(p, COURSES, entries)).toBe(2.5);
  });

  it("never counts a core course, even one in a bidding term (SUET in Term 4)", () => {
    const suet = { ...course("c9", "SUET", "Term 4", 1), is_core: true };
    expect(totalElectiveCreditsSecured(profile(), [...COURSES, suet], [{ course_id: "c9", term: "Term 4" }, { course_id: "c1", term: "Term 4" }])).toBe(1);
  });
});

describe("bid budget", () => {
  it("holds back 100 points for each credit still needed and subtracts exchange points", () => {
    const p = profile({ international_exchange_points_used: 300, inter_campus_exchange_points_used: 200 });
    const entries = [{ course_id: "c1", term: "Term 4" }];
    const b = computeBidBudget(p, COURSES, entries, 1200, RULES);
    expect(b.creditsSecured).toBe(1);
    expect(b.reserved).toBe(1700); // (18 - 1) x 100
    expect(b.exchangePointsUsed).toBe(500);
    expect(b.pointsAvailable).toBe(2800); // 4500 - 1200 - 500
    expect(b.remainingPoints).toBe(1100);
  });

  it("never reserves below zero once the required credits are met", () => {
    const b = computeBidBudget(profile(), COURSES, [{ course_id: "c1", term: "Term 4" }], 0, { ...RULES, electiveCreditsRequired: 1 });
    expect(b.reserved).toBe(0);
  });
});

describe("concentrations", () => {
  it("counts a cross-listed course toward one concentration: the student's choice, else their first matching target", () => {
    const c = COURSES[1];
    expect(chosenConcentrationFor(c, profile({ target_concentrations: ["Strategy and Leadership", "Marketing"] }))).toBe("Strategy and Leadership");
    expect(chosenConcentrationFor(c, profile({ target_concentrations: ["Marketing"], cross_listed_concentration_choices: { MKTR: "Strategy and Leadership" } }))).toBe("Strategy and Leadership");
    const p = profile({ target_concentrations: ["Marketing"] });
    expect(creditsCountingToward("Marketing", "concentration", p, COURSES, [{ course_id: "c2", term: "Term 4" }])).toBe(0.5);
  });
});

describe("reconciliation", () => {
  it("asks about a term's bids once its round is over, and only unresolved ones", () => {
    const entries = [bid("b1", "c1", "Term 4"), bid("b2", "c2", "Term 4", 0), bid("b3", "c3", "Term 3")];
    expect(pendingReconciliations(entries, TERMS, new Date("2026-10-18T12:00:00Z"))).toEqual([]);
    expect(pendingReconciliations(entries, TERMS, new Date("2026-10-19T12:00:00Z")).map((e) => e.id)).toEqual(["b1"]);
  });

  it("uses the bidding close date when the batch has one", () => {
    expect(isRoundOver("Term 5", TERMS, new Date("2026-10-11T12:00:00Z"))).toBe(true);
    expect(isRoundOver("Term 4", TERMS, new Date("2026-10-11T12:00:00Z"))).toBe(false);
    expect(isRoundOver("Term 9", TERMS)).toBe(false);
  });
});

describe("calendar", () => {
  it("finds the current term and returns null between terms", () => {
    expect(getCurrentTermCode(TERMS, new Date("2026-09-10T12:00:00Z"))).toBe("Term 4");
    expect(getCurrentTermCode(TERMS, new Date("2026-09-01T12:00:00Z"))).toBeNull();
    expect(termSequence(TERMS)).toEqual(["Term 3", "Term 4", "Term 5"]);
  });
});

describe("GPA", () => {
  const enrol = (course_id: string, grade: string | null) => ({ id: course_id, user_id: "u", course_id, term: "Term 4", points_paid: 0, grade }) as ActualEnrollment;
  const credits = [course("a", "A", "Term 1", 1), course("b", "B", "Term 1", 2), course("c", "C", "Term 1", "0.5")];

  it("is a credit-weighted average on ISB's scale", () => {
    // (1 x 3.5 + 2 x 3 + 0.5 x 2) / 3.5
    expect(computeGPA([enrol("a", "A-"), enrol("b", "B"), enrol("c", "C")], credits)).toBeCloseTo(3.0, 10);
  });

  it("leaves out Pass, Fail and ungraded courses but counts a letter F", () => {
    expect(computeGPA([enrol("a", "A"), enrol("b", "Pass"), enrol("c", null)], credits)).toBe(4);
    expect(computeGPA([enrol("a", "A"), enrol("b", "F")], credits)).toBeCloseTo(4 / 3, 10);
    expect(computeGPA([enrol("b", "Fail")], credits)).toBeNull();
  });
});

describe("courseLabel", () => {
  const live = { ...course("a", "LIVE", "Term 4", 1), is_active: true };
  const gone = { ...course("b", "GONE", "Term 4", 1), is_active: false };
  it("keeps a dropped course's name and marks it", () => {
    expect(courseLabel("a", [live, gone])).toBe("LIVE");
    expect(courseLabel("b", [live, gone])).toBe("GONE (dropped)");
    expect(courseLabel("missing", [live, gone])).toBe("Unknown course");
  });
});
