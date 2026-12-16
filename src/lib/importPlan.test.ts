import { describe, expect, it } from "vitest";
import { parseSheet } from "./sheet";
import { normalizeSheet, planGrading, planLineup, planOutlines, planTermDates, unusedColumns } from "./importPlan";
import type { Course, CourseGradingProfile, Resource } from "../types";

const course = (id: string, code: string, term: string, over: Partial<Course> = {}): Course => ({
  id, code, name: code + " name", professor: "TBD", term: term as Course["term"], credits: 1, concentration_areas: [], industry_specializations: [],
  is_active: true, is_core: false, academic_area: null, academic_associates: [], overview_video_url: null, cohort_id: "b", ...over,
});
const COURSES = [course("1", "FSAN", "Term 6"), course("2", "MKTR", "Term 6"), course("3", "OLD", "Term 6", { is_active: false }), course("4", "STRG", "Term 2")];

describe("lineup import", () => {
  const sheet = parseSheet([
    "Code\tName\tTerm\tCredits\tProfessor\tConcentrations",
    "fsan\tFSAN name\tTerm 6\t1\tA Prof\tFinance",
    "NEW1\tNew course\tTerm 6\t0.5\t\t",
    "OLD\tOLD name\tTerm 6\t1\tTBD\t",
    "BAD\tBad\tTerm 9\tzero\t\tAstrology",
  ].join("\n"));
  const plan = planLineup(sheet.headers, sheet.rows, COURSES);
  const by = (code: string) => plan.rows.find((r) => r.code === code)!;

  it("finds changes by code, case-insensitively, and only for columns in the sheet", () => {
    expect(by("FSAN").status).toBe("changed");
    expect(by("FSAN").patch).toEqual({ professor: "A Prof", concentration_areas: ["Finance"] });
  });
  it("adds new courses with TBD for a blank professor", () => {
    expect(by("NEW1")).toMatchObject({ status: "new", patch: { code: "NEW1", credits: 0.5, professor: "TBD", is_active: true } });
  });
  it("switches a course back on when the sheet lists it", () => {
    expect(by("OLD").patch).toEqual({ is_active: true });
  });
  it("rejects bad rows with every reason", () => {
    expect(by("BAD").status).toBe("error");
    expect(by("BAD").notes).toHaveLength(3);
  });
  it("offers to switch off courses in the same terms that the sheet leaves out", () => {
    expect(by("MKTR")).toMatchObject({ status: "missing", patch: { is_active: false } });
    expect(plan.rows.find((r) => r.code === "STRG")).toBeUndefined();
  });
  it("refuses a sheet without the required columns", () => {
    expect(planLineup(["code", "name"], [], COURSES).columnsMissing).toEqual(["term", "credits"]);
  });
});

describe("faculty links from the lineup", () => {
  const faculty = [{ id: "f1", name: "Sanjay Sood" }, { id: "f2", name: "D V R Seshadri" }];
  it("links known professors, matching names loosely, and names the ones without a profile", () => {
    const s = parseSheet("code,name,term,credits,professor\nFSAN,FSAN name,Term 6,1,DVR Seshadri / Sanjay Sood and New Person\nMKTR,MKTR name,Term 6,1,TBD");
    const rows = planLineup(s.headers, s.rows, COURSES, faculty).rows;
    const fsan = rows.find((r) => r.code === "FSAN")!;
    expect(fsan.facultyIds).toEqual(["f2", "f1"]);
    expect(fsan.notes).toContain("No faculty profile for New Person: the Dossier shows the name only");
    expect(rows.find((r) => r.code === "MKTR")!.facultyIds).toBeUndefined(); // unchanged TBD: links left alone
  });
  it("leaves links alone when only other fields change", () => {
    const s = parseSheet("code,name,term,credits,professor\nFSAN,FSAN name,Term 6,2,TBD");
    expect(planLineup(s.headers, s.rows, COURSES, faculty).rows[0].facultyIds).toBeUndefined();
  });
});

describe("term dates import", () => {
  const terms = [{ term: "Term 6", starts_on: "2027-12-20", ends_on: "2028-01-30", bidding_opens_on: null, bidding_closes_on: null }];
  it("reads ISB's date formats, changes only the columns given, and checks the order", () => {
    const s = parseSheet("Term\tBidding opens on\tBidding closes on\nterm 6\t30-Oct-2027\t21-12-2027\nTerm 9\t\t\nTerm 7\t01-Jan-2028\t");
    const rows = planTermDates(s.headers, s.rows, terms).rows;
    expect(rows[0]).toMatchObject({ code: "Term 6", status: "changed", patch: { starts_on: "2027-12-20", bidding_opens_on: "2027-10-30", bidding_closes_on: "2027-12-21" } });
    expect(rows[1].status).toBe("error");
    expect(rows[2]).toMatchObject({ status: "error", notes: ["A new term needs starts on and ends on"] });
  });
});

describe("header variants", () => {
  it("reads common spellings and names the columns it won't use", () => {
    const raw = parseSheet("Term\tBidding closes\tNotes\nTerm 6\t21-12-2027\tx");
    const s = normalizeSheet(raw.headers, raw.rows);
    expect(s.headers).toEqual(["term", "bidding_closes_on", "notes"]);
    expect(unusedColumns(s.headers, "dates")).toEqual(["notes"]);
    const terms = [{ term: "Term 6", starts_on: "2027-12-20", ends_on: "2028-01-30", bidding_opens_on: null, bidding_closes_on: null }];
    expect(planTermDates(s.headers, s.rows, terms).rows[0].status).toBe("changed");
  });
});

describe("outline import", () => {
  const existing = [{ id: "r1", course_id: "1", resource_type: "Course Outline", url: "https://old" } as Resource];
  it("adds, updates or skips, and flags codes not in the batch", () => {
    const s = parseSheet("code,outline_url\nFSAN,https://new\nMKTR,example.com/x.pdf\nNOPE,https://x");
    const rows = planOutlines(s.headers, s.rows, COURSES, existing).rows;
    expect(rows.map((r) => r.status)).toEqual(["changed", "new", "error"]);
    expect(rows[0].patch).toMatchObject({ url: "https://new", resourceId: "r1" });
    expect(rows[1].patch?.url).toBe("https://example.com/x.pdf");
  });
});

describe("grading import", () => {
  const head = "code\tparticipation_pct\tindividual_pct\tgroup_pct\texam_pct\tmidterms\tendterms\tquizzes\tcross_section\tattendance\tabout";
  const last = { grade_participation_pct: 10, grade_individual_pct: 40, grade_group_pct: 30, grade_exam_pct: 20 } as CourseGradingProfile;

  it("builds a profile, keeps blanks as not stated, and shows last batch's split", () => {
    const s = parseSheet(`${head}\nFSAN\t15\t35\t20\t30\t1\t1\t0\t\t\tCases on valuation`);
    const [row] = planGrading(s.headers, s.rows, COURSES, new Map(), () => last).rows;
    expect(row.status).toBe("new");
    expect(row.patch).toMatchObject({ grade_exam_pct: 30, exam_quiz_count: 0, cross_section: null, attendance: null, brief: [{ label: "About", text: "Cases on valuation" }] });
    expect(row.notes.some((n) => n.startsWith("Last batch: 10/40/30/20"))).toBe(true);
  });

  it("rejects a split that doesn't add to 100 and unknown attendance values", () => {
    const s = parseSheet(`${head}\nFSAN\t10\t10\t10\t10\t1\t1\t0\tyes\tsometimes\t`);
    const [row] = planGrading(s.headers, s.rows, COURSES, new Map(), () => undefined).rows;
    expect(row.status).toBe("error");
    expect(row.notes).toEqual(["Grade split adds to 40, not 100", expect.stringMatching(/^Attendance should be one of/)]);
  });
});
