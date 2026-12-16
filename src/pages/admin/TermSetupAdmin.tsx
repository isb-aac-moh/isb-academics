import { COLOR, FONT } from "../../lib/theme";
import { useCourses } from "../../hooks/useCourses";
import { useResources } from "../../hooks/useResources";
import { useCourseGradingProfiles } from "../../hooks/useCourseGradingProfiles";
import { isBiddableTerm } from "../../lib/creditProgress";
import type { Batch } from "../../hooks/useBatches";
import { Title } from "./ui";
import { cell, head, panel } from "./styles";

// What is still missing before each term's bidding round opens, for the batch picked at the top of
// Admin. Every count reads the same tables students' pages read, so "Ready" means students see it.

type Check = { label: string; ok: boolean; detail: string };

export default function TermSetupAdmin({ batch }: { batch: Batch }) {
  const { courses, loading } = useCourses(true, batch.id);
  const { resources } = useResources();
  const { profiles } = useCourseGradingProfiles();

  if (loading) return <p style={{ fontSize: 13, color: COLOR.ink3, fontFamily: FONT.sans }}>Loading…</p>;

  const outlined = new Set(resources.filter((r) => r.resource_type === "Course Outline" && r.course_id).map((r) => r.course_id));

  const rows = batch.terms.map((t) => {
    const inTerm = courses.filter((c) => c.term === t.term && c.is_active);
    const electives = inTerm.filter((c) => !c.is_core);
    const biddable = isBiddableTerm(t.term);
    const tbd = inTerm.filter((c) => !c.professor || c.professor === "TBD").length;
    const noOutline = inTerm.filter((c) => !outlined.has(c.id)).length;
    const noGrading = electives.filter((c) => !profiles.has(c.id)).length;
    const limits = batch.term_credit_limits[t.term];
    const checks: Check[] = [
      { label: "Courses", ok: inTerm.length > 0, detail: inTerm.length ? `${inTerm.length} active` : "None yet: import the lineup" },
      { label: "Faculty", ok: inTerm.length > 0 && tbd === 0, detail: tbd ? `${tbd} still TBD` : "All named" },
      { label: "Outlines", ok: inTerm.length > 0 && noOutline === 0, detail: noOutline ? `${noOutline} without an outline link` : "All linked" },
    ];
    if (biddable) {
      checks.push(
        { label: "Grading", ok: electives.length > 0 && noGrading === 0, detail: noGrading ? `${noGrading} of ${electives.length} electives missing` : "All in" },
        { label: "Credit limits", ok: !!limits, detail: limits ? `${limits.min} to ${limits.max} credits` : "Not set" },
        { label: "Bidding closes", ok: !!t.bidding_closes_on, detail: t.bidding_closes_on ?? "Not set" },
      );
    }
    return { term: t, biddable, live: batch.live_bidding_terms.includes(t.term), checks };
  });

  return (
    <div style={panel}>
      <Title sub={<>For {batch.name}. A term is ready when every check is ticked. Fix gaps in Import (courses, outlines, grading), Batches (dates) or Overview (credit limits, live round). Grading and credit limits only apply to terms with bidding.</>}>
        Term setup
      </Title>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", minWidth: 760 }}>
          <thead>
            <tr><th style={head}>Term</th><th style={head}>Dates</th><th style={head}>Status</th><th style={head}>Checks</th></tr>
          </thead>
          <tbody>
            {rows.map(({ term, biddable, live, checks }) => {
              const missing = checks.filter((c) => !c.ok);
              return (
                <tr key={term.term}>
                  <td style={{ ...cell, fontWeight: 700, color: COLOR.ink, whiteSpace: "nowrap" }}>{term.term}</td>
                  <td style={{ ...cell, whiteSpace: "nowrap" }}>{term.starts_on} to {term.ends_on}</td>
                  <td style={{ ...cell, whiteSpace: "nowrap", fontWeight: 700, color: missing.length ? COLOR.amber : COLOR.green }}>
                    {missing.length ? `${missing.length} to do` : "Ready"}
                    {live && <span style={{ display: "block", fontWeight: 600, color: COLOR.navyHero }}>Round live</span>}
                    {!biddable && <span style={{ display: "block", fontWeight: 400, color: COLOR.ink3 }}>No bidding</span>}
                  </td>
                  <td style={cell}>
                    <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                      {checks.map((c) => (
                        <li key={c.label} style={{ color: c.ok ? COLOR.ink2 : COLOR.ink }}>
                          <span aria-hidden style={{ display: "inline-block", width: 16, fontWeight: 700, color: c.ok ? COLOR.green : COLOR.amber }}>{c.ok ? "✓" : "!"}</span>
                          <span style={{ fontWeight: 600 }}>{c.label}:</span> {c.detail}
                          <span className="sr-only">{c.ok ? " (done)" : " (to do)"}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
