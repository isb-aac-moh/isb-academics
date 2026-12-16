import { useCallback, useEffect, useState } from "react";
import { COLOR, FONT } from "../../lib/theme";
import { supabase } from "../../lib/supabase";
import { Button, Note, Title } from "./ui";
import { cell, head, input, panel } from "./styles";

// Who can use Admin, and a record of every change admins make. Roles live in user_roles; the
// database keeps users.is_admin in step with them. Only AAC leads can add or remove people.

type Member = { user_id: string | null; name: string | null; email: string; roles: string[] }; // user_id null: not signed in yet
type Change = { id: number; at: string; actor: string | null; table_name: string; action: string; old_row: Record<string, unknown> | null; new_row: Record<string, unknown> | null };

const ROLE_LABEL: Record<string, string> = { aac_admin: "Admin", aac_lead: "Lead" };
const TABLE_LABEL: Record<string, string> = {
  cohorts: "Batch", cohort_terms: "Term dates", courses: "Course", course_grading_profiles: "Grading", resources: "Resource", user_roles: "Access",
};

export default function TeamAdmin() {
  const [team, setTeam] = useState<Member[]>([]);
  const [isLead, setIsLead] = useState(false);
  const [changes, setChanges] = useState<Change[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("aac_admin");
  const [state, setState] = useState<{ busy?: boolean; error?: string | null; done?: string }>({});

  const load = useCallback(async () => {
    const [t, l, c] = await Promise.all([
      supabase.rpc("list_team"),
      supabase.rpc("is_aac_lead"),
      supabase.from("admin_change_log").select("id, at, actor, table_name, action, old_row, new_row").order("at", { ascending: false }).limit(60),
    ]);
    setTeam((t.data as Member[]) ?? []);
    setIsLead(!!l.data);
    setChanges((c.data as Change[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function grant() {
    setState({ busy: true });
    const { data, error } = await supabase.rpc("grant_role", { p_email: email, p_role: role });
    const who = email.trim();
    setState({
      error: error?.message ?? null,
      done: error ? undefined : data === "pending"
        ? `${who} hasn't signed in yet. They become ${ROLE_LABEL[role].toLowerCase()} the moment they first sign in.`
        : `${who} is now ${ROLE_LABEL[role].toLowerCase()}. They see Admin on their next page load.`,
    });
    if (!error) setEmail("");
    load();
  }

  async function revoke(m: Member, r: string) {
    if (!window.confirm(`Remove ${ROLE_LABEL[r].toLowerCase()} access from ${m.name || m.email}?`)) return;
    const { error } = m.user_id
      ? await supabase.rpc("revoke_role", { p_user: m.user_id, p_role: r })
      : await supabase.rpc("revoke_pending_role", { p_email: m.email, p_role: r });
    setState({ error: error?.message ?? null, done: error ? undefined : "Removed." });
    load();
  }

  const nameOf = (id: string | null) => (id ? team.find((m) => m.user_id === id)?.name ?? "A former admin" : "Set up by a database change");

  return (
    <div>
      <div style={panel}>
        <Title sub="Admins can use every Admin tab and Learn admin. Leads can also add and remove admins. Someone who hasn't signed in yet gets their access the moment they first sign in.">Team</Title>
        <table style={{ borderCollapse: "collapse", marginBottom: 12 }}>
          <thead><tr><th style={head}>Name</th><th style={head}>Email</th><th style={head}>Access</th></tr></thead>
          <tbody>
            {team.map((m) => (
              <tr key={m.user_id ?? m.email}>
                <td style={{ ...cell, fontWeight: 600, color: m.user_id ? COLOR.ink : COLOR.ink3 }}>{m.user_id ? m.name : "Not signed in yet"}</td>
                <td style={cell}>{m.email}</td>
                <td style={cell}>
                  {m.roles.map((r) => (
                    <span key={r} style={{ marginRight: 10 }}>
                      {ROLE_LABEL[r] ?? r}
                      {isLead && (
                        <button onClick={() => revoke(m, r)} aria-label={`Remove ${ROLE_LABEL[r]} from ${m.name ?? m.email}`}
                          style={{ marginLeft: 4, fontSize: 11.5, color: COLOR.red, background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>
                          remove
                        </button>
                      )}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {isLead ? (
          <div className="flex flex-wrap items-end gap-3">
            <label style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
              ISB email
              <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setState({}); }} placeholder="name@isb.edu" style={{ ...input, width: 260, marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 12, fontFamily: FONT.sans, color: COLOR.ink2 }}>
              Access
              <select value={role} onChange={(e) => setRole(e.target.value)} style={{ ...input, width: 130, marginTop: 4 }}>
                <option value="aac_admin">Admin</option>
                <option value="aac_lead">Lead</option>
              </select>
            </label>
            <Button onClick={grant} disabled={!email.includes("@") || state.busy}>Add</Button>
          </div>
        ) : (
          <Note>Only AAC leads can add or remove people. Ask a lead.</Note>
        )}
        {state.error && <Note tone="error">{state.error}</Note>}
        {state.done && <Note tone="ok">{state.done}</Note>}
      </div>

      <div style={panel}>
        <Title sub="The latest 60 changes to batches, term dates, courses, grading, resources and access.">Recent changes</Title>
        {changes.length === 0 && <Note>No changes recorded yet.</Note>}
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", minWidth: 600 }}>
            <tbody>
              {changes.map((c) => {
                const row = c.new_row ?? c.old_row ?? {};
                const what = (row.name ?? row.title ?? row.term ?? row.code ?? row.role ?? "") as string;
                return (
                  <tr key={c.id}>
                    <td style={{ ...cell, whiteSpace: "nowrap" }}>{new Date(c.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td style={cell}>{nameOf(c.actor)}</td>
                    <td style={cell}>{{ insert: "added", update: "changed", delete: "removed" }[c.action] ?? c.action} {(TABLE_LABEL[c.table_name] ?? c.table_name).toLowerCase()}</td>
                    <td style={{ ...cell, color: COLOR.ink }}>{what}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
