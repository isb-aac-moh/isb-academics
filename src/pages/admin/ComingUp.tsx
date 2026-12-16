import { useEffect, useState } from "react";
import { COLOR, FONT } from "../../lib/theme";
import { supabase } from "../../lib/supabase";
import type { Batch } from "../../hooks/useBatches";
import { panel } from "./styles";
import { Title } from "./ui";

// The few things that keep the app running from one batch to the next, checked from live data,
// so a new council sees what needs doing without reading the runbook first (docs/HANDOVER.md).

type Item = { ok: boolean; text: string };

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export default function ComingUp({ batches }: { batches: Batch[] }) {
  const [leads, setLeads] = useState<number | null>(null);

  useEffect(() => {
    supabase.rpc("list_team").then(({ data }) => {
      const team = (data as { user_id: string | null; roles: string[] }[]) ?? [];
      setLeads(team.filter((m) => m.user_id && m.roles.includes("aac_lead")).length);
    });
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const latest = batches.at(-1);
  const items: Item[] = [];

  if (latest) {
    const firstTerm = latest.terms[0]?.starts_on;
    const lastTerm = latest.terms.at(-1)?.ends_on;
    // The batch after the newest one, if ISB keeps its calendar a year (52 weeks) on.
    const expected = firstTerm ? addDays(firstTerm, 364) : null;
    if (firstTerm && today < firstTerm) {
      items.push({ ok: latest.is_active, text: latest.is_active ? `${latest.name} is switched on; its Term 1 starts ${day(firstTerm)}.` : `${latest.name} is switched off. Switch it on in Batches before its students first sign in (Term 1 starts ${day(firstTerm)}).` });
    } else if (expected) {
      const soon = lastTerm ? today >= addDays(lastTerm, -120) : true;
      items.push({ ok: !soon, text: `The next batch isn't set up yet. If ISB keeps the calendar a year on, it starts around ${day(expected)}. Create it in Batches once ISB publishes its short calendar.` });
    }
  }
  if (leads !== null) {
    items.push({ ok: leads >= 2, text: leads >= 2 ? `${leads} leads can grant admin access.` : `${leads === 0 ? "No lead" : "Only 1 lead"} can grant admin access. Add ${leads === 0 ? "two" : "another"} in Team so access never depends on one person.` });
  }
  items.push({ ok: true, text: "Back up the database once a month (scripts/backup.sh, see docs/HANDOVER.md). The free plan keeps no backups of its own." });

  return (
    <div style={panel}>
      <Title sub="Kept up to date from live data. The full checklist is in docs/HANDOVER.md.">Coming up</Title>
      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
        {items.map((i) => (
          <li key={i.text} style={{ fontSize: 12.5, fontFamily: FONT.sans, color: COLOR.ink2, marginBottom: 6 }}>
            <span aria-hidden style={{ display: "inline-block", width: 16, fontWeight: 700, color: i.ok ? COLOR.green : COLOR.amber }}>{i.ok ? "✓" : "!"}</span>
            {i.text}
            <span className="sr-only">{i.ok ? " (fine)" : " (needs doing)"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
