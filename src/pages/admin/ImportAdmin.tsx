import { useEffect, useMemo, useState } from "react";
import { COLOR, FONT } from "../../lib/theme";
import { supabase } from "../../lib/supabase";
import { useCourses } from "../../hooks/useCourses";
import { useResources } from "../../hooks/useResources";
import { useCourseGradingProfiles } from "../../hooks/useCourseGradingProfiles";
import { parseSheet } from "../../lib/sheet";
import { GRADING_PROMPT, TEMPLATES, normalizeSheet, planGrading, planLineup, planOutlines, planTermDates, unusedColumns, type ImportKind, type PlanRow, type Status } from "../../lib/importPlan";
import { invalidate } from "../../lib/queryCache";
import type { Batch } from "../../hooks/useBatches";
import type { CourseGradingProfile } from "../../types";
import { Button, Note, Title } from "./ui";
import { cell, head, input, panel } from "./styles";

// Paste a sheet, see every change, then apply. Nothing is written until "Apply".

const KINDS: { key: ImportKind; label: string; sub: string }[] = [
  { key: "dates", label: "Term dates", sub: "One row per term, from ISB's short calendar (starts, ends) and long calendar (first and last bidding phase). Dates can be written as ISB writes them, e.g. 07-Sep-2026 or 18-07-2026. A column you leave out is left as it is." },
  { key: "lineup", label: "Course lineup", sub: "From ASA's lineup page: one row per course. Columns other than code, name, term and credits are optional; a column you leave out is left as it is. Concentrations and specializations: separate several with a semicolon. Core: yes or no." },
  { key: "outlines", label: "Outline links", sub: "One row per course: its code and the link to its outline PDF on SharePoint." },
  { key: "grading", label: "Grading details", sub: "One row per elective, read from its outline. Leave a cell blank when the outline doesn't say: students then see \"Not stated in the outline\". Use the AI instructions below to turn an outline PDF into a row." },
];

// Pasted text → rows, with header variants ("Bidding closes", "Course code") renamed to the template's.
const readSheet = (text: string) => {
  const { headers, rows } = parseSheet(text);
  return normalizeSheet(headers, rows);
};

const STATUS_LABEL: Record<Status, string> = { new: "New", changed: "Changes", same: "No change", error: "Can't import", missing: "Not in sheet" };
const STATUS_COLOR: Record<Status, string> = { new: COLOR.green, changed: COLOR.navyHero, same: COLOR.ink3, error: COLOR.red, missing: COLOR.amber };

export default function ImportAdmin({ batch, onBatchChange }: { batch: Batch; onBatchChange: () => Promise<void> }) {
  const [kind, setKind] = useState<ImportKind>("lineup");
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const [switchOff, setSwitchOff] = useState(false);
  const [state, setState] = useState<{ applying?: boolean; error?: string | null; done?: string }>({});
  const [copied, setCopied] = useState<string | null>(null);

  const { courses, reload: reloadCourses } = useCourses(true, batch.id);
  const { resources, reload: reloadResources } = useResources();
  const { profiles, reload: reloadProfiles } = useCourseGradingProfiles();
  const [otherCourses, setOtherCourses] = useState<{ id: string; code: string; cohort_id: string }[]>([]);
  const [faculty, setFaculty] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    supabase.from("courses").select("id, code, cohort_id").neq("cohort_id", batch.id)
      .then(({ data }) => setOtherCourses((data as typeof otherCourses) ?? []));
    supabase.from("faculty").select("id, name").then(({ data }) => setFaculty((data as typeof faculty) ?? []));
  }, [batch.id]);

  // Last batch's grading for the same code: an admin-only cross-check, never shown to students.
  const lastBatch = useMemo(() => {
    const sorted = [...otherCourses].sort((a, b) => b.cohort_id.localeCompare(a.cohort_id));
    return (code: string): CourseGradingProfile | undefined =>
      sorted.filter((c) => c.code.toUpperCase() === code && profiles.has(c.id)).map((c) => profiles.get(c.id)).at(0);
  }, [otherCourses, profiles]);

  const plan = useMemo(() => {
    if (!checked) return null;
    const sheet = readSheet(text);
    if (kind === "dates") return planTermDates(sheet.headers, sheet.rows, batch.terms);
    if (kind === "lineup") return planLineup(sheet.headers, sheet.rows, courses, faculty);
    if (kind === "outlines") return planOutlines(sheet.headers, sheet.rows, courses, resources);
    return planGrading(sheet.headers, sheet.rows, courses, profiles, lastBatch);
  }, [checked, text, kind, courses, resources, profiles, lastBatch, faculty, batch.terms]);

  const rows = (plan?.rows ?? []) as PlanRow<object>[];
  const unused = checked ? unusedColumns(readSheet(text).headers, kind) : [];
  const count = (s: Status) => rows.filter((r) => r.status === s).length;
  const toApply = rows.filter((r) => r.status === "new" || r.status === "changed" || (r.status === "missing" && switchOff));

  function reset(next: Partial<{ kind: ImportKind; text: string }>) {
    if (next.kind) setKind(next.kind);
    if (next.text !== undefined) setText(next.text);
    setChecked(false);
    setSwitchOff(false);
    setState({});
  }

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied(null);
    }
  }

  async function apply() {
    if (!window.confirm(`Apply ${toApply.length} change${toApply.length === 1 ? "" : "s"} to ${batch.name}? Students see them on their next page load.`)) return;
    setState({ applying: true });
    const failures: string[] = [];
    for (const r of toApply) {
      const p = r.patch as Record<string, unknown>;
      let error: { message: string } | null = null;
      if (kind === "dates") {
        ({ error } = await supabase.from("cohort_terms").upsert({ ...p, cohort_id: batch.id }, { onConflict: "cohort_id,term" }));
      } else if (kind === "lineup") {
        let courseId = r.courseId;
        if (r.status === "new") {
          const res = await supabase.from("courses").insert({ ...p, cohort_id: batch.id }).select("id").single();
          error = res.error;
          courseId = (res.data as { id: string } | null)?.id;
        } else {
          ({ error } = await supabase.from("courses").update(p).eq("id", r.courseId!));
        }
        // The professor changed: replace the course's faculty links with the matched profiles.
        if (!error && courseId && r.facultyIds) {
          ({ error } = await supabase.from("course_faculty").delete().eq("course_id", courseId));
          if (!error && r.facultyIds.length) {
            ({ error } = await supabase.from("course_faculty").insert(r.facultyIds.map((faculty_id, i) => ({ course_id: courseId, faculty_id, sort_order: i }))));
          }
        }
      } else if (kind === "outlines") {
        ({ error } = p.resourceId
          ? await supabase.from("resources").update({ url: p.url }).eq("id", p.resourceId as string)
          : await supabase.from("resources").insert({
              title: p.title, url: p.url, description: "Official ISB course outline.", resource_type: "Course Outline",
              term: p.term, course_id: r.courseId, pinned: false, pinned_global: false,
            }));
      } else {
        const now = new Date().toISOString();
        ({ error } = await supabase.from("course_grading_profiles").upsert({ course_id: r.courseId, ...p, extracted_at: now, updated_at: now }, { onConflict: "course_id" }));
      }
      if (error) failures.push(`${r.code}: ${error.message}`);
    }
    invalidate("cohort");
    await Promise.all([reloadCourses(), reloadResources(), reloadProfiles(), onBatchChange()]);
    setState({
      error: failures.length ? `${failures.length} didn't save. ${failures.slice(0, 5).join("; ")}` : null,
      done: `${toApply.length - failures.length} of ${toApply.length} changes saved.`,
    });
  }

  const current = KINDS.find((k) => k.key === kind)!;
  const template = TEMPLATES[kind].join("\t");

  return (
    <div>
      <div className="flex gap-2 flex-wrap" style={{ marginBottom: 14 }}>
        {KINDS.map((k) => (
          <Button key={k.key} quiet={kind !== k.key} onClick={() => reset({ kind: k.key })}>{k.label}</Button>
        ))}
      </div>

      <div style={panel}>
        <Title sub={<>{current.sub} Imports go into <b>{batch.name}</b>.</>}>{current.label}</Title>
        <p style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>Columns, in any order, with this header row:</p>
        <pre style={{ fontSize: 11.5, background: COLOR.bgSoft, padding: "8px 10px", borderRadius: 6, overflowX: "auto", margin: "6px 0 8px" }}>{TEMPLATES[kind].join("  ·  ")}</pre>
        <div className="flex gap-2 flex-wrap">
          <Button quiet onClick={() => copy("template", template)}>Copy header row</Button>
          {kind === "grading" && <Button quiet onClick={() => copy("prompt", GRADING_PROMPT)}>Copy AI instructions</Button>}
        </div>
        {copied && <Note tone="ok">{copied === "prompt" ? "Copied. Paste it into an AI chat with one outline PDF, check the row it returns, then paste the rows below." : "Copied. Paste it as the first row of your sheet."}</Note>}

        <label style={{ display: "block", fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2, marginTop: 14 }}>
          Paste rows from a spreadsheet (copy the cells, header row included) or a CSV file's text
          <textarea value={text} onChange={(e) => reset({ text: e.target.value })} rows={8} spellCheck={false}
            style={{ ...input, marginTop: 6, fontFamily: "ui-monospace, monospace", fontSize: 12 }} />
        </label>
        <div style={{ marginTop: 10 }}><Button onClick={() => setChecked(true)} disabled={!text.trim()}>Check rows</Button></div>
      </div>

      {plan && plan.columnsMissing.length > 0 && (
        <div style={panel}><Note tone="error">The header row is missing: {plan.columnsMissing.join(", ")}. Copy the header row above into your sheet.</Note></div>
      )}

      {plan && plan.columnsMissing.length === 0 && (
        <div style={panel}>
          {unused.length > 0 && <Note tone="error">Not read: {unused.join(", ")}. Rename these columns to the header row above if they should count.</Note>}
          <Title sub={`${count("new")} new, ${count("changed")} with changes, ${count("same")} unchanged, ${count("error")} can't be imported${kind === "lineup" ? `, ${count("missing")} not in the sheet` : ""}. Rows that can't be imported are skipped.`}>
            Review
          </Title>
          <div style={{ overflowX: "auto", maxHeight: 520, overflowY: "auto" }}>
            <table style={{ borderCollapse: "collapse", minWidth: 640, width: "100%" }}>
              <thead><tr><th style={head}>Code</th><th style={head}>Course</th><th style={head}>Result</th><th style={head}>Details</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.code}-${i}`}>
                    <td style={{ ...cell, fontWeight: 700, color: COLOR.ink }}>{r.code}</td>
                    <td style={cell}>{r.label}</td>
                    <td style={{ ...cell, fontWeight: 700, color: STATUS_COLOR[r.status], whiteSpace: "nowrap" }}>{STATUS_LABEL[r.status]}</td>
                    <td style={cell}>{r.notes.map((n) => <div key={n}>{n}</div>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {kind === "lineup" && count("missing") > 0 && (
            <label className="flex items-center gap-2" style={{ fontSize: 12.5, fontFamily: FONT.sans, color: COLOR.ink2, marginTop: 12 }}>
              <input type="checkbox" checked={switchOff} onChange={(e) => setSwitchOff(e.target.checked)} />
              Also switch off the {count("missing")} courses not in the sheet (they are hidden, never deleted, and can be switched back on)
            </label>
          )}
          <div style={{ marginTop: 12 }}>
            <Button onClick={apply} disabled={toApply.length === 0 || state.applying}>
              {state.applying ? "Saving…" : `Apply ${toApply.length} change${toApply.length === 1 ? "" : "s"}`}
            </Button>
          </div>
          {state.done && <Note tone={state.error ? "quiet" : "ok"}>{state.done}</Note>}
          {state.error && <Note tone="error">{state.error}</Note>}
        </div>
      )}
    </div>
  );
}
