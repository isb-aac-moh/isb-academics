import { useState } from "react";
import { COLOR, FONT } from "../../lib/theme";
import type { CohortTerm } from "../../lib/cohort";
import { supabase } from "../../lib/supabase";
import type { Batch, useBatches } from "../../hooks/useBatches";
import { Button, Note, Title } from "./ui";
import { cell, head, input, panel } from "./styles";

// One place to run a batch: switch it on, its points rules, its term dates, and new batches.
// A batch is one class year on one campus (the cohorts table).

type Api = ReturnType<typeof useBatches>;

export default function BatchesAdmin({ batch, api, onPick }: { batch: Batch; api: Api; onPick: (id: string) => void }) {
  return (
    <div>
      <Status batch={batch} api={api} />
      <Rules key={`rules-${batch.id}`} batch={batch} api={api} />
      <TermDates key={`dates-${batch.id}`} batch={batch} api={api} />
      <MoveStudent batches={api.batches} />
      <NewBatch api={api} onPick={onPick} />
      <AllBatches batches={api.batches} current={batch.id} onPick={onPick} />
    </div>
  );
}

function Status({ batch, api }: { batch: Batch; api: Api }) {
  const [error, setError] = useState<string | null>(null);
  async function toggle() {
    const msg = batch.is_active
      ? `Switch off ${batch.name}? Its students will see "Your batch isn't set up yet" until it is switched back on.`
      : `Switch on ${batch.name}? Students whose account says class of ${batch.class_year}, ${batch.campus}, will see its courses, dates and rules.`;
    if (!window.confirm(msg)) return;
    setError(await api.saveBatch(batch.id, { is_active: !batch.is_active }));
  }
  async function toggleAuto() {
    setError(await api.saveBatch(batch.id, { auto_live_round: !batch.auto_live_round }));
  }
  return (
    <div style={panel}>
      <Title sub={`Class of ${batch.class_year}, ${batch.campus[0].toUpperCase()}${batch.campus.slice(1)} campus. Batch id: ${batch.id}.`}>{batch.name}</Title>
      <div className="flex items-center gap-3">
        <span style={{ fontSize: 13, fontFamily: FONT.sans, fontWeight: 700, color: batch.is_active ? COLOR.green : COLOR.ink3 }}>
          {batch.is_active ? "Switched on: students see it" : "Switched off: students don't see it yet"}
        </span>
        <Button quiet onClick={toggle}>{batch.is_active ? "Switch off" : "Switch on"}</Button>
      </div>
      <label className="flex items-start gap-2" style={{ fontSize: 12.5, fontFamily: FONT.sans, color: COLOR.ink2, marginTop: 14, maxWidth: 680 }}>
        <input type="checkbox" checked={batch.auto_live_round} onChange={toggleAuto} style={{ marginTop: 3 }} />
        <span>
          <b>Open and close bidding rounds automatically.</b> Every night, the live round becomes the terms whose bidding dates (below) include that day, so Planner and Pulse follow ISB's calendar. Switching a term by hand in Overview still works until the next night. Needs "Bidding opens" and "Bidding closes" for every term with bidding.
        </span>
      </label>
      {error && <Note tone="error">{error}</Note>}
    </div>
  );
}

const RULES: { key: "total_bid_points" | "min_bid" | "reserve_per_credit" | "elective_credits_required"; label: string; step?: number }[] = [
  { key: "total_bid_points", label: "Total bid points" },
  { key: "min_bid", label: "Minimum bid per course" },
  { key: "reserve_per_credit", label: "Points held back per credit still needed" },
  { key: "elective_credits_required", label: "Elective credits needed", step: 0.5 },
];

function Rules({ batch, api }: { batch: Batch; api: Api }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(RULES.map((r) => [r.key, String(batch[r.key])])));
  const [state, setState] = useState<{ saving?: boolean; error?: string | null; saved?: boolean }>({});
  const invalid = RULES.some((r) => draft[r.key].trim() === "" || !(Number(draft[r.key]) >= 0));

  async function save() {
    setState({ saving: true });
    const error = await api.saveBatch(batch.id, Object.fromEntries(RULES.map((r) => [r.key, Number(draft[r.key])])));
    setState({ error, saved: !error });
  }

  return (
    <div style={panel}>
      <Title sub="From ISB's Elective Bidding FAQ. The Planner, Credit Tracker and Bidding Pulse use these for this batch.">Points rules</Title>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" style={{ maxWidth: 560 }}>
        {RULES.map((r) => (
          <label key={r.key} style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
            {r.label}
            <input type="number" min={0} step={r.step ?? 1} value={draft[r.key]} style={{ ...input, marginTop: 4 }}
              onChange={(e) => { setDraft((d) => ({ ...d, [r.key]: e.target.value })); setState({}); }} />
          </label>
        ))}
      </div>
      <div style={{ marginTop: 12 }}><Button onClick={save} disabled={invalid || state.saving}>{state.saving ? "Saving…" : "Save rules"}</Button></div>
      {invalid && <Note tone="error">Every rule needs a number of 0 or more.</Note>}
      {state.error && <Note tone="error">{state.error}</Note>}
      {state.saved && <Note tone="ok">Saved.</Note>}
    </div>
  );
}

function TermDates({ batch, api }: { batch: Batch; api: Api }) {
  const [rows, setRows] = useState<CohortTerm[]>(batch.terms);
  const [state, setState] = useState<{ saving?: boolean; error?: string | null; saved?: boolean }>({});

  const problems = rows.flatMap((r) => [
    !r.starts_on || !r.ends_on ? `${r.term}: start and end dates are needed` : null,
    r.starts_on && r.ends_on && r.ends_on < r.starts_on ? `${r.term}: ends before it starts` : null,
    r.bidding_opens_on && r.bidding_closes_on && r.bidding_closes_on < r.bidding_opens_on ? `${r.term}: bidding closes before it opens` : null,
  ]).filter(Boolean);

  function set(term: string, field: keyof CohortTerm, value: string) {
    setRows((rs) => rs.map((r) => (r.term === term ? { ...r, [field]: value } : r)));
    setState({});
  }

  async function save() {
    setState({ saving: true });
    const error = await api.saveTerms(batch.id, rows);
    setState({ error, saved: !error });
  }

  return (
    <div style={panel}>
      <Title sub={<>Term dates come from ISB's short calendar. From ISB's long calendar, "Bidding opens" is the first bidding phase for that term (Phase 1 registration) and "Bidding closes" is the last (post-sample drop, or the add phase where there is one); the Credit Tracker asks students "Did you get these?" the day after it closes. Leave both blank for terms with no bidding. A new batch starts with dates moved 52 weeks on from the batch it was copied from, so check every row against ISB's calendar, or paste them in Import → Term dates.</>}>
        Term dates
      </Title>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", minWidth: 720 }}>
          <thead><tr><th style={head}>Term</th><th style={head}>Starts</th><th style={head}>Ends</th><th style={head}>Bidding opens</th><th style={head}>Bidding closes</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.term}>
                <td style={{ ...cell, fontWeight: 600, color: COLOR.ink }}>{r.term}</td>
                {(["starts_on", "ends_on", "bidding_opens_on", "bidding_closes_on"] as const).map((f) => (
                  <td key={f} style={cell}>
                    <input type="date" aria-label={`${r.term} ${f.replace(/_/g, " ")}`} value={r[f] ?? ""} onChange={(e) => set(r.term, f, e.target.value)} style={{ ...input, width: 150 }} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <Note>This batch has no terms yet.</Note>}
      <div style={{ marginTop: 12 }}><Button onClick={save} disabled={problems.length > 0 || state.saving}>{state.saving ? "Saving…" : "Save dates"}</Button></div>
      {problems.map((p) => <Note key={p} tone="error">{p}</Note>)}
      {state.error && <Note tone="error">{state.error}</Note>}
      {state.saved && <Note tone="ok">Saved.</Note>}
    </div>
  );
}

function NewBatch({ api, onPick }: { api: Api; onPick: (id: string) => void }) {
  const latest = api.batches.at(-1);
  const [classYear, setClassYear] = useState(String((latest?.class_year ?? new Date().getFullYear()) + 1));
  const [campus, setCampus] = useState(latest?.campus ?? "mohali");
  const [sourceId, setSourceId] = useState(latest?.id ?? "");
  const [copyCourses, setCopyCourses] = useState(true);
  const [state, setState] = useState<{ saving?: boolean; error?: string | null }>({});

  const year = Number(classYear);
  const campusName = campus[0].toUpperCase() + campus.slice(1);
  const name = `PGP Co'${String(year).slice(-2)} ${campusName}`;
  const valid = Number.isInteger(year) && year > 2000 && !!sourceId;

  async function create() {
    if (!window.confirm(`Create ${name}, copied from ${api.batches.find((b) => b.id === sourceId)?.name}? It starts switched off.`)) return;
    setState({ saving: true });
    const { id, error } = await api.createBatch({ name, classYear: year, campus, sourceId, copyCourses });
    setState({ error });
    if (id) onPick(id);
  }

  return (
    <div style={panel}>
      <Title sub="Copies the points rules and term dates (moved 52 weeks on) from an existing batch. It starts switched off, so students don't see it until you switch it on.">New batch</Title>
      <div className="flex flex-wrap items-end gap-3">
        <label style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
          Class of
          <input type="number" value={classYear} onChange={(e) => setClassYear(e.target.value)} style={{ ...input, width: 100, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
          Campus
          <select value={campus} onChange={(e) => setCampus(e.target.value)} style={{ ...input, width: 140, marginTop: 4 }}>
            <option value="mohali">Mohali</option>
            <option value="hyderabad">Hyderabad</option>
          </select>
        </label>
        <label style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
          Copy from
          <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} style={{ ...input, width: 220, marginTop: 4 }}>
            {api.batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </div>
      <label className="flex items-center gap-2" style={{ fontSize: 12.5, fontFamily: FONT.sans, color: COLOR.ink2, marginTop: 12 }}>
        <input type="checkbox" checked={copyCourses} onChange={(e) => setCopyCourses(e.target.checked)} />
        Also copy its course list, with every professor set to TBD (grading, outlines and faculty are not copied)
      </label>
      <div className="flex items-center gap-3" style={{ marginTop: 12 }}>
        <Button onClick={create} disabled={!valid || state.saving}>{state.saving ? "Creating…" : `Create ${name}`}</Button>
      </div>
      {state.error && <Note tone="error">{state.error}</Note>}
    </div>
  );
}

// Someone picked the wrong batch at first sign-in, or an account needs a batch set for it.
function MoveStudent({ batches }: { batches: Batch[] }) {
  const [email, setEmail] = useState("");
  const [target, setTarget] = useState(batches.at(-1)?.id ?? "");
  const [state, setState] = useState<{ busy?: boolean; error?: string | null; done?: string }>({});

  async function move() {
    setState({ busy: true });
    const { error } = await supabase.rpc("set_user_cohort", { p_email: email, p_cohort_id: target });
    const name = batches.find((b) => b.id === target)?.name;
    setState({ error: error?.message ?? null, done: error ? undefined : `${email.trim()} is now in ${name}. They see it on their next page load.` });
  }

  return (
    <div style={panel}>
      <Title sub="Students choose their batch the first time they sign in. Use this if someone chose the wrong one.">Move a student to a batch</Title>
      <div className="flex flex-wrap items-end gap-3">
        <label style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
          ISB email
          <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setState({}); }} placeholder="name@isb.edu" style={{ ...input, width: 260, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
          Batch
          <select value={target} onChange={(e) => setTarget(e.target.value)} style={{ ...input, width: 220, marginTop: 4 }}>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <Button onClick={move} disabled={!email.includes("@") || !target || state.busy}>Move</Button>
      </div>
      {state.error && <Note tone="error">{state.error}</Note>}
      {state.done && <Note tone="ok">{state.done}</Note>}
    </div>
  );
}

function AllBatches({ batches, current, onPick }: { batches: Batch[]; current: string; onPick: (id: string) => void }) {
  return (
    <div style={panel}>
      <Title>All batches</Title>
      <table style={{ borderCollapse: "collapse" }}>
        <thead><tr><th style={head}>Batch</th><th style={head}>Status</th><th style={head}>First term starts</th><th style={head} /></tr></thead>
        <tbody>
          {batches.map((b) => (
            <tr key={b.id}>
              <td style={{ ...cell, fontWeight: 600, color: COLOR.ink }}>{b.name}</td>
              <td style={cell}>{b.is_active ? "Switched on" : "Switched off"}</td>
              <td style={cell}>{b.terms[0]?.starts_on ?? "No dates"}</td>
              <td style={cell}>{b.id === current ? "Working on it" : <button onClick={() => onPick(b.id)} style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.navyHero, textDecoration: "underline", background: "none", border: "none", cursor: "pointer" }}>Work on this</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
