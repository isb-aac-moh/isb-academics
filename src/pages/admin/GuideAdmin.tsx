import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { COLOR, FONT } from "../../lib/theme";
import { useOpsDue, type DueJob } from "../../hooks/useOpsDue";
import { KIND_TAB, MARKABLE, PLAYBOOKS } from "./playbooks";
import { panel } from "./styles";
import { Button, Note, Title } from "./ui";

// The admin's guide: what the calendar says is due, and how to do each recurring job.

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function DueList({ jobs, onMarkDone, limit }: { jobs: DueJob[]; onMarkDone?: (j: DueJob) => void; limit?: number }) {
  const navigate = useNavigate();
  const shown = limit ? jobs.slice(0, limit) : jobs;
  if (!jobs.length) return <Note tone="ok">Nothing is due. The list fills itself from each batch's calendar.</Note>;
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
      {shown.map((j) => (
        <li key={`${j.kind}-${j.cohort_id}-${j.term}`} style={{ padding: "10px 0", borderBottom: `1px solid ${COLOR.borderLight}` }}>
          <div className="flex flex-wrap items-center gap-2" style={{ fontFamily: FONT.sans }}>
            <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 7px", borderRadius: 6, background: j.urgency === "now" ? COLOR.amberTint : COLOR.bgSoft, color: j.urgency === "now" ? COLOR.amber : COLOR.ink3 }}>
              {j.urgency === "now" ? "Now" : "Soon"}
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: COLOR.ink }}>{j.title}</span>
            <span style={{ fontSize: 11.5, color: COLOR.ink3 }}>by {day(j.when_on)}</span>
          </div>
          <p style={{ fontSize: 12.5, fontFamily: FONT.sans, color: COLOR.ink2, margin: "4px 0 6px" }}>{j.detail}</p>
          <div className="flex flex-wrap gap-2">
            {KIND_TAB[j.kind] && <Button quiet onClick={() => navigate(`/admin/${KIND_TAB[j.kind]}`)}>Open</Button>}
            <Button quiet onClick={() => navigate(`/admin/guide#${j.kind}`)}>How</Button>
            {onMarkDone && MARKABLE.has(j.kind) && <Button quiet onClick={() => onMarkDone(j)}>Mark done</Button>}
          </div>
        </li>
      ))}
      {limit && jobs.length > limit && <li><Note>{jobs.length - limit} more in Guide.</Note></li>}
    </ul>
  );
}

export default function GuideAdmin() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { jobs, error, markDone } = useOpsDue();

  // "How" links land on a playbook: bring it into view.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  return (
    <div>
      <div style={panel}>
        <Title sub="Worked out every time you open this page from each batch's calendar and what's already loaded. Nothing here changes anything on its own.">Due now and soon</Title>
        {jobs === null ? <Note>Checking…</Note> : <DueList jobs={jobs} onMarkDone={markDone} />}
        {error && <Note tone="error">{error}</Note>}
      </div>

      <div style={panel}>
        <Title sub={<>Every job the app needs, in the order the year brings them. Steps marked <b>Claude</b> run in Claude Code, opened in this repository; they prepare files or changes and never change what students see without you applying them here. Details for developers are in docs/WORKFLOWS.md.</>}>
          How to run the year
        </Title>
        {PLAYBOOKS.map((p) => (
          <section key={p.kind} id={p.kind} style={{ padding: "12px 0", borderTop: `1px solid ${COLOR.borderLight}` }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, fontFamily: FONT.sans, color: COLOR.ink }}>{p.title}</h3>
            <p style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink3, margin: "2px 0 8px" }}>{p.when}</p>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: 12.5, fontFamily: FONT.sans, color: COLOR.ink2 }}>
              {p.steps.map((s) => (
                <li key={s.text} style={{ marginBottom: 5 }}>
                  {s.text}{" "}
                  {s.tab && (
                    <button onClick={() => navigate(`/admin/${s.tab}`)} style={{ fontSize: 12, color: COLOR.navyHero, background: "none", border: "none", textDecoration: "underline", cursor: "pointer", padding: 0 }}>
                      Open {s.tab.replace("-", " ")}
                    </button>
                  )}
                  {s.claude && (
                    <span style={{ marginLeft: 4, fontSize: 11.5, fontFamily: "ui-monospace, monospace", background: COLOR.bgSoft, padding: "1px 6px", borderRadius: 5, color: COLOR.ink }}>
                      Claude: {s.claude}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
