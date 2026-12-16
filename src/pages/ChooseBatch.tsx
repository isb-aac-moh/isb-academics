import { useEffect, useState } from "react";
import { COLOR, FONT } from "../lib/theme";
import { supabase } from "../lib/supabase";

// First sign-in: a new account has no batch yet, so it picks one of the batches AAC has switched on.
// After this only an admin can change it (Admin → Batches → Move a student).

type Option = { id: string; name: string };

export default function ChooseBatch({ onSignOut }: { onSignOut: () => void }) {
  const [options, setOptions] = useState<Option[] | null>(null);
  const [picked, setPicked] = useState("");
  const [state, setState] = useState<{ saving?: boolean; error?: string }>({});

  useEffect(() => {
    supabase.from("cohorts").select("id, name").eq("is_active", true).order("class_year", { ascending: false })
      .then(({ data }) => {
        const list = (data as Option[]) ?? [];
        setOptions(list);
        if (list.length === 1) setPicked(list[0].id);
      });
  }, []);

  async function save() {
    setState({ saving: true });
    const { error } = await supabase.rpc("set_my_cohort", { p_cohort_id: picked });
    if (error) {
      setState({ error: error.message });
      return;
    }
    window.location.reload(); // every page reads the batch on load
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6" style={{ background: COLOR.bg }}>
      <div style={{ maxWidth: 440, width: "100%", padding: 28, borderRadius: 14, background: COLOR.surface, border: `1px solid ${COLOR.borderLight}` }}>
        <h1 style={{ fontFamily: FONT.serif, fontSize: 24, fontWeight: 500, color: COLOR.ink }}>Which batch are you in?</h1>
        <p style={{ fontFamily: FONT.sans, fontSize: 13.5, color: COLOR.ink2, marginTop: 8 }}>
          Courses, term dates and bidding rules differ by batch. Pick yours once; AAC can change it later if you pick the wrong one.
        </p>

        {options === null && <p style={{ fontFamily: FONT.sans, fontSize: 13, color: COLOR.ink3, marginTop: 18 }}>Loading batches…</p>}
        {options?.length === 0 && (
          <p style={{ fontFamily: FONT.sans, fontSize: 13, color: COLOR.ink2, marginTop: 18 }}>
            No batch is open yet. AAC switches yours on before your first bidding round; check back then.
          </p>
        )}
        {options && options.length > 0 && (
          <fieldset style={{ marginTop: 18, border: "none", padding: 0 }}>
            <legend className="sr-only">Your batch</legend>
            {options.map((o) => (
              <label key={o.id} className="flex items-center gap-3" style={{ padding: "10px 12px", borderRadius: 9, border: `1px solid ${picked === o.id ? COLOR.navyHero : COLOR.border}`, marginBottom: 8, cursor: "pointer", fontFamily: FONT.sans, fontSize: 14, color: COLOR.ink }}>
                <input type="radio" name="batch" value={o.id} checked={picked === o.id} onChange={() => setPicked(o.id)} />
                {o.name}
              </label>
            ))}
            <button
              onClick={save}
              disabled={!picked || state.saving}
              style={{ marginTop: 8, width: "100%", padding: "11px 14px", borderRadius: 9, border: "none", background: COLOR.navyHero, color: "#fff", fontFamily: FONT.sans, fontSize: 14, fontWeight: 700, cursor: !picked || state.saving ? "not-allowed" : "pointer", opacity: !picked || state.saving ? 0.6 : 1 }}
            >
              {state.saving ? "Saving…" : "Continue"}
            </button>
          </fieldset>
        )}
        {state.error && <p role="alert" style={{ fontFamily: FONT.sans, fontSize: 12.5, color: COLOR.red, marginTop: 10 }}>{state.error}</p>}
        <button onClick={onSignOut} style={{ marginTop: 16, fontFamily: FONT.sans, fontSize: 12.5, color: COLOR.ink3, background: "none", border: "none", textDecoration: "underline", cursor: "pointer" }}>
          Sign out
        </button>
      </div>
    </main>
  );
}
