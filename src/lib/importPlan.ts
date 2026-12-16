// Turns a pasted spreadsheet into a reviewable list of changes for one batch, before anything is
// saved. Three kinds: the course lineup, outline links and grading details. Pure functions, so the
// Import tab shows exactly what will be written and tests can check it.

import { isoDate, list, num, yesNo, type SheetRow } from "./sheet";
import type { CohortTerm } from "./cohort";
import { ALL_TERMS } from "./options";
import type { AttendancePolicy, ConcentrationArea, Course, CourseGradingProfile, GroupFormation, IndustrySpecialization, Resource } from "../types";

export type Status = "new" | "changed" | "same" | "error" | "missing";
export interface PlanRow<P = Record<string, unknown>> {
  code: string;
  label: string; // course name, for the review table
  status: Status;
  notes: string[]; // what changes, or what's wrong
  courseId?: string;
  patch?: P; // what will be written
  facultyIds?: string[]; // lineup only: faculty profiles to link to this course, in order
}

/** "Sanjay Sood / Bret Stasiak", "A and B" → separate names. */
export const splitProfessors = (s: string) => s.split(/\s*\/\s*|\s+and\s+|\s*&\s*|\s*,\s*/i).map((x) => x.trim()).filter((x) => x && x.toUpperCase() !== "TBD");
/** Letters only, so "D V R Seshadri" and "DVR Seshadri" match. */
export const facultyKey = (name: string) => name.toLowerCase().replace(/[^a-z]/g, "");

const CONCENTRATIONS: ConcentrationArea[] = ["Entrepreneurship", "Finance", "Marketing", "Operations Management", "Information Technology Management", "Strategy and Leadership"];
const SPECIALIZATIONS: IndustrySpecialization[] = ["Healthcare", "Manufacturing", "Public Policy", "Infrastructure"];
const FORMATIONS: GroupFormation[] = ["Self-select", "Instructor-assigned", "ASA-assigned"];
const ATTENDANCE: AttendancePolicy[] = ["Not mandatory", "ISB policy", "Participation-linked", "Stricter than ISB policy"];

export const TEMPLATES = {
  lineup: ["code", "name", "term", "credits", "professor", "concentrations", "specializations", "core", "academic_area", "overview_video_url"],
  outlines: ["code", "outline_url"],
  dates: ["term", "starts_on", "ends_on", "bidding_opens_on", "bidding_closes_on"],
  grading: ["code", "participation_pct", "individual_pct", "group_pct", "exam_pct", "midterms", "endterms", "quizzes",
    "group_size", "cross_section", "group_formation", "peer_eval", "attendance", "about", "exams", "groups", "work", "notes", "source_url"],
} as const;
export type ImportKind = keyof typeof TEMPLATES;

const norm = (code: string) => code.trim().toUpperCase();
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const byCode = (courses: Course[]) => new Map(courses.map((c) => [norm(c.code), c]));

// Header spellings people use for the same column, mapped to the template's name.
const ALIASES: Record<string, string> = {
  start: "starts_on", starts: "starts_on", start_date: "starts_on", end: "ends_on", ends: "ends_on", end_date: "ends_on",
  bidding_opens: "bidding_opens_on", bidding_open: "bidding_opens_on", opens: "bidding_opens_on",
  bidding_closes: "bidding_closes_on", bidding_close: "bidding_closes_on", closes: "bidding_closes_on",
  course_code: "code", course: "code", course_name: "name", faculty: "professor", professors: "professor", outline: "outline_url", url: "outline_url", link: "outline_url",
};

/** The sheet with every header renamed to the template's name where it's a known variant. */
export function normalizeSheet(headers: string[], rows: SheetRow[]): { headers: string[]; rows: SheetRow[] } {
  const map = (h: string) => ALIASES[h] ?? h;
  return {
    headers: headers.map(map),
    rows: rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [map(k), v]))),
  };
}

/** Columns in the sheet that this import doesn't read, so the review can say so instead of ignoring them. */
export function unusedColumns(headers: string[], kind: ImportKind): string[] {
  return headers.filter((h) => h && !(TEMPLATES[kind] as readonly string[]).includes(h));
}

function missingColumns(headers: string[], kind: ImportKind): string[] {
  const required = { dates: ["term"], lineup: ["code", "name", "term", "credits"], outlines: ["code", "outline_url"], grading: ["code", "participation_pct", "individual_pct", "group_pct", "exam_pct", "midterms", "endterms", "quizzes"] }[kind];
  return required.filter((h) => !headers.includes(h));
}

/** Rows whose code appears more than once in the sheet are errors: which one is right is unclear. */
function duplicates(rows: SheetRow[]) {
  const seen = new Map<string, number>();
  rows.forEach((r) => seen.set(norm(r.code ?? ""), (seen.get(norm(r.code ?? "")) ?? 0) + 1));
  return new Set([...seen].filter(([, n]) => n > 1).map(([c]) => c));
}

export type CoursePatch = Partial<Pick<Course, "code" | "name" | "term" | "credits" | "professor" | "concentration_areas" | "industry_specializations" | "is_core" | "academic_area" | "overview_video_url" | "is_active">>;

export function planLineup(headers: string[], rows: SheetRow[], courses: Course[], faculty: { id: string; name: string }[] = []): { columnsMissing: string[]; rows: PlanRow<CoursePatch>[] } {
  const columnsMissing = missingColumns(headers, "lineup");
  if (columnsMissing.length) return { columnsMissing, rows: [] };
  const existing = byCode(courses);
  const dup = duplicates(rows);
  const has = (h: string) => headers.includes(h);
  const facultyByKey = new Map(faculty.map((f) => [facultyKey(f.name), f.id]));

  // When the professor is new or changes, link the faculty profiles the Dossier shows (cards, ratings).
  function withFaculty(row: PlanRow<CoursePatch>, professor: string | undefined): PlanRow<CoursePatch> {
    // Only for a new course or a changed professor: existing links carry sessions and affiliation.
    if (!professor || !(row.status === "new" || (row.patch && "professor" in row.patch))) return row;
    const names = splitProfessors(professor);
    if (!names.length) return row;
    const found = names.filter((n) => facultyByKey.has(facultyKey(n)));
    const missing = names.filter((n) => !facultyByKey.has(facultyKey(n)));
    const notes = [...row.notes];
    if (found.length) notes.push(`Faculty profile linked: ${found.join(", ")}`);
    if (missing.length) notes.push(`No faculty profile for ${missing.join(", ")}: the Dossier shows the name only`);
    return { ...row, notes, facultyIds: found.map((n) => facultyByKey.get(facultyKey(n))!) };
  }

  const planned: PlanRow<CoursePatch>[] = rows.map((r) => withFaculty(planRow(r), has("professor") ? r.professor?.trim() : undefined));

  function planRow(r: SheetRow): PlanRow<CoursePatch> {
    const code = norm(r.code ?? "");
    const notes: string[] = [];
    const credits = num(r.credits ?? "");
    const concentrations = has("concentrations") ? list(r.concentrations) : undefined;
    const specializations = has("specializations") ? list(r.specializations) : undefined;
    const core = has("core") ? yesNo(r.core) : undefined;
    if (!code) notes.push("No code");
    if (dup.has(code)) notes.push("Code appears more than once in the sheet");
    if (!r.name?.trim()) notes.push("No name");
    if (!(ALL_TERMS as readonly string[]).includes(r.term?.trim())) notes.push(`Term "${r.term}" isn't one of Term 1-7 or Block Week 1-4`);
    if (!credits || credits <= 0) notes.push(`Credits "${r.credits}" isn't a number above 0`);
    concentrations?.filter((c) => !CONCENTRATIONS.includes(c as ConcentrationArea)).forEach((c) => notes.push(`Unknown concentration "${c}"`));
    specializations?.filter((s) => !SPECIALIZATIONS.includes(s as IndustrySpecialization)).forEach((s) => notes.push(`Unknown specialization "${s}"`));
    if (core === undefined && has("core")) notes.push(`Core "${r.core}" should be yes, no or blank`);
    if (notes.length) return { code: code || "(blank)", label: r.name ?? "", status: "error", notes };

    const next: CoursePatch = {
      code, name: r.name.trim(), term: r.term.trim() as Course["term"], credits: credits as number,
      ...(has("professor") && { professor: r.professor.trim() || "TBD" }),
      ...(concentrations && { concentration_areas: concentrations as ConcentrationArea[] }),
      ...(specializations && { industry_specializations: specializations as IndustrySpecialization[] }),
      ...(has("core") && { is_core: core ?? false }),
      ...(has("academic_area") && { academic_area: r.academic_area.trim() || null }),
      ...(has("overview_video_url") && { overview_video_url: r.overview_video_url.trim() || null }),
    };
    const current = existing.get(code);
    if (!current) return { code, label: next.name ?? "", status: "new", notes: ["Added to the batch"], patch: { professor: "TBD", ...next, is_active: true } };

    const patch: CoursePatch = {};
    for (const [k, v] of Object.entries(next) as [keyof CoursePatch, unknown][]) {
      const before = k === "credits" ? Number(current.credits) : current[k];
      if (!same(before, v)) (patch as Record<string, unknown>)[k] = v;
    }
    if (!current.is_active) patch.is_active = true;
    const changed = Object.keys(patch);
    return {
      code, label: next.name ?? current.name, courseId: current.id,
      status: changed.length ? "changed" : "same",
      notes: changed.map((k) => (k === "is_active" ? "Switched back on" : `${k.replace(/_/g, " ")}: ${fmt((current as unknown as Record<string, unknown>)[k])} → ${fmt((patch as Record<string, unknown>)[k])}`)),
      patch: changed.length ? patch : undefined,
    };
  }

  // Active courses in the terms this sheet covers that the sheet leaves out: offered to switch off.
  const terms = new Set(rows.map((r) => r.term?.trim()));
  const inSheet = new Set(planned.map((p) => p.code));
  const missing: PlanRow<CoursePatch>[] = courses
    .filter((c) => c.is_active && terms.has(c.term) && !inSheet.has(norm(c.code)))
    .map((c) => ({ code: c.code, label: c.name, status: "missing", notes: ["Not in the sheet: switch off?"], courseId: c.id, patch: { is_active: false } }));

  return { columnsMissing, rows: [...planned, ...missing] };
}

/** A batch's calendar, one row per term. Only the date columns in the sheet are changed. */
export function planTermDates(headers: string[], rows: SheetRow[], terms: CohortTerm[]): { columnsMissing: string[]; rows: PlanRow<CohortTerm>[] } {
  const columnsMissing = missingColumns(headers, "dates");
  if (columnsMissing.length) return { columnsMissing, rows: [] };
  const fields = (["starts_on", "ends_on", "bidding_opens_on", "bidding_closes_on"] as const).filter((f) => headers.includes(f));
  const seen = new Set<string>();
  return {
    columnsMissing,
    rows: rows.map((r) => {
      const term = (ALL_TERMS as readonly string[]).find((t) => t.toLowerCase() === r.term?.trim().toLowerCase());
      if (!term) return { code: r.term || "(blank)", label: "", status: "error", notes: [`"${r.term}" isn't one of Term 1-7 or Block Week 1-4`] };
      if (seen.has(term)) return { code: term, label: "", status: "error", notes: ["Term appears more than once in the sheet"] };
      seen.add(term);
      const current = terms.find((t) => t.term === term);
      const next: CohortTerm = { term, starts_on: current?.starts_on ?? "", ends_on: current?.ends_on ?? "", bidding_opens_on: current?.bidding_opens_on ?? null, bidding_closes_on: current?.bidding_closes_on ?? null };
      const notes: string[] = [];
      for (const f of fields) {
        const v = isoDate(r[f] ?? "");
        if (v === undefined) notes.push(`${f.replace(/_/g, " ")} "${r[f]}" isn't a date`);
        else if (v === null && (f === "starts_on" || f === "ends_on")) notes.push(`${f.replace(/_/g, " ")} is needed`);
        else (next as unknown as Record<string, string | null>)[f] = v;
      }
      if (!notes.length && (!next.starts_on || !next.ends_on)) notes.push("A new term needs starts on and ends on");
      if (!notes.length && next.ends_on < next.starts_on) notes.push("Ends before it starts");
      if (!notes.length && next.bidding_opens_on && next.bidding_closes_on && next.bidding_closes_on < next.bidding_opens_on) notes.push("Bidding closes before it opens");
      if (notes.length) return { code: term, label: "", status: "error", notes };
      if (!current) return { code: term, label: "", status: "new", notes: ["Term added"], patch: next };
      const changed = fields.filter((f) => (current[f] ?? null) !== (next[f] ?? null));
      return {
        code: term, label: "", status: changed.length ? "changed" : "same",
        notes: changed.map((f) => `${f.replace(/_/g, " ")}: ${current[f] ?? "(blank)"} → ${next[f] ?? "(blank)"}`),
        patch: changed.length ? next : undefined,
      };
    }),
  };
}

export type OutlinePatch = { url: string; resourceId?: string; title: string; term: string };

export function planOutlines(headers: string[], rows: SheetRow[], courses: Course[], resources: Resource[]): { columnsMissing: string[]; rows: PlanRow<OutlinePatch>[] } {
  const columnsMissing = missingColumns(headers, "outlines");
  if (columnsMissing.length) return { columnsMissing, rows: [] };
  const existing = byCode(courses);
  const dup = duplicates(rows);
  return {
    columnsMissing,
    rows: rows.map((r) => {
      const code = norm(r.code ?? "");
      const course = existing.get(code);
      const raw = r.outline_url?.trim() ?? "";
      const url = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : raw && `https://${raw}`;
      if (!course) return { code: code || "(blank)", label: "", status: "error", notes: ["No course with this code in this batch: import the lineup first"] };
      if (dup.has(code)) return { code, label: course.name, status: "error", notes: ["Code appears more than once in the sheet"] };
      if (!url) return { code, label: course.name, status: "error", notes: ["No link"] };
      const current = resources.find((x) => x.course_id === course.id && x.resource_type === "Course Outline");
      const patch = { url, resourceId: current?.id, title: `${course.name} — Course Outline`, term: course.term };
      if (!current) return { code, label: course.name, courseId: course.id, status: "new", notes: ["Outline linked"], patch };
      if (current.url === url) return { code, label: course.name, courseId: course.id, status: "same", notes: [] };
      return { code, label: course.name, courseId: course.id, status: "changed", notes: [`Link: ${current.url} → ${url}`], patch };
    }),
  };
}

export type GradingPatch = Omit<CourseGradingProfile, "course_id" | "updated_at" | "student_feedback" | "extracted_at" | "load_quant" | "load_assignments" | "load_participation" | "load_exam_pressure" | "load_group" | "load_reading">;

export function planGrading(
  headers: string[], rows: SheetRow[], courses: Course[], profiles: Map<string, CourseGradingProfile>,
  lastBatch: (code: string) => CourseGradingProfile | undefined,
): { columnsMissing: string[]; rows: PlanRow<GradingPatch>[] } {
  const columnsMissing = missingColumns(headers, "grading");
  if (columnsMissing.length) return { columnsMissing, rows: [] };
  const existing = byCode(courses);
  const dup = duplicates(rows);
  const has = (h: string) => headers.includes(h);

  return {
    columnsMissing,
    rows: rows.map((r) => {
      const code = norm(r.code ?? "");
      const course = existing.get(code);
      if (!course) return { code: code || "(blank)", label: "", status: "error", notes: ["No course with this code in this batch: import the lineup first"] };
      const notes: string[] = [];
      if (dup.has(code)) notes.push("Code appears more than once in the sheet");

      const pct = (["participation_pct", "individual_pct", "group_pct", "exam_pct"] as const).map((k) => [k, num(r[k] ?? "")] as const);
      const counts = (["midterms", "endterms", "quizzes"] as const).map((k) => [k, num(r[k] ?? "")] as const);
      for (const [k, v] of pct) if (v === null || v === undefined || v < 0 || v > 100) notes.push(`${k.replace(/_/g, " ")} must be a number from 0 to 100`);
      for (const [k, v] of counts) if (v === null || v === undefined || v < 0 || !Number.isInteger(v)) notes.push(`${k} must be a whole number (0 if none)`);
      const total = pct.reduce((s, [, v]) => s + (v ?? 0), 0);
      if (!notes.length && Math.abs(total - 100) > 0.5) notes.push(`Grade split adds to ${total}, not 100`);

      const cross = has("cross_section") ? yesNo(r.cross_section) : null;
      const peer = has("peer_eval") ? yesNo(r.peer_eval) : null;
      const formation = r.group_formation?.trim() || null;
      const attendance = r.attendance?.trim() || null;
      if (cross === undefined) notes.push(`Cross section "${r.cross_section}" should be yes, no or blank`);
      if (peer === undefined) notes.push(`Peer eval "${r.peer_eval}" should be yes, no or blank`);
      if (formation && !FORMATIONS.includes(formation as GroupFormation)) notes.push(`Group formation should be one of ${FORMATIONS.join(", ")}, or blank`);
      if (attendance && !ATTENDANCE.includes(attendance as AttendancePolicy)) notes.push(`Attendance should be one of ${ATTENDANCE.join(", ")}, or blank`);
      if (notes.length) return { code, label: course.name, status: "error", notes };

      const brief = (["about", "exams", "groups", "work", "notes"] as const)
        .filter((k) => r[k]?.trim())
        .map((k) => ({ label: k[0].toUpperCase() + k.slice(1), text: r[k].trim() }));
      const patch: GradingPatch = {
        grade_participation_pct: pct[0][1] as number, grade_individual_pct: pct[1][1] as number,
        grade_group_pct: pct[2][1] as number, grade_exam_pct: pct[3][1] as number,
        exam_midterm_count: counts[0][1] as number, exam_endterm_count: counts[1][1] as number, exam_quiz_count: counts[2][1] as number,
        // Blank means the outline doesn't say, never a guessed default.
        group_size: r.group_size?.trim() || null, cross_section: cross ?? null, group_formation: formation as GroupFormation | null,
        peer_eval: peer ?? null, attendance: attendance as AttendancePolicy | null,
        brief, source_url: r.source_url?.trim() || null,
      };
      const prev = lastBatch(code);
      const hint = prev ? `Last batch: ${prev.grade_participation_pct}/${prev.grade_individual_pct}/${prev.grade_group_pct}/${prev.grade_exam_pct} (participation/individual/group/exam)` : null;
      const current = profiles.get(course.id);
      if (!current) return { code, label: course.name, courseId: course.id, status: "new", notes: ["Grading added", ...(hint ? [hint] : [])], patch };
      const changed = (Object.keys(patch) as (keyof GradingPatch)[]).filter((k) => !same(current[k], patch[k]));
      return {
        code, label: course.name, courseId: course.id, status: changed.length ? "changed" : "same",
        notes: [...changed.map((k) => (k === "brief" ? "Brief rewritten" : `${k.replace(/_/g, " ")}: ${fmt(current[k])} → ${fmt(patch[k])}`)), ...(changed.length && hint ? [hint] : [])],
        patch: changed.length ? patch : undefined,
      };
    }),
  };
}

function fmt(v: unknown): string {
  if (v === null || v === undefined || v === "") return "(blank)";
  if (Array.isArray(v)) return v.length ? v.join("; ") : "(none)";
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v);
}

/** What to paste into an AI chat, with one outline PDF, to get grading rows in the template. */
export const GRADING_PROMPT = `Read the attached ISB course outline and return ONE tab-separated row, with no header and nothing else, in exactly these columns:
${TEMPLATES.grading.join("\t")}

Rules:
- code: the course code on the outline.
- participation_pct, individual_pct, group_pct, exam_pct: the grade split from the evaluation table, as numbers that add up to 100. Count quizzes as exam weight.
- midterms, endterms, quizzes: how many of each, as whole numbers (0 if none).
- group_size: as written (e.g. "4-5"). cross_section and peer_eval: yes or no.
- group_formation: Self-select, Instructor-assigned or ASA-assigned.
- attendance: Not mandatory, ISB policy, Participation-linked or Stricter than ISB policy.
- about, exams, groups, work, notes: one short sentence each, in plain words.
- source_url: leave blank.
- If the outline does not say something, leave that cell EMPTY. Never guess or fill in ISB's default.`;
