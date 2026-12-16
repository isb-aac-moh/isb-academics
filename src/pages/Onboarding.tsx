import { useEffect, useState, type ReactNode } from "react";
import { usePostHog } from "@posthog/react";
import { COLOR, FONT } from "../lib/theme";
import { supabase } from "../lib/supabase";
import { useAcademicProfile } from "../hooks/useAcademicProfile";
import { BackgroundFields } from "./planner/StepBackground";
import StepGoals from "./planner/StepGoals";
import type { Step } from "../lib/onboarding";
import type { StudentAcademicProfile, User } from "../types";

// First sign-in, and the few questions every student answers once. Only what the app uses:
// - batch: every page reads its courses, dates and rules (required)
// - background and goals: the Planner's relevance tags and concentration progress (skippable,
//   editable later in the Planner)
// - sharing: consent for future batches to see paid-point ranges; asked of existing students
//   too, because a batch can't be asked after it graduates

export default function Onboarding({ user, steps, onSignOut }: { user: User; steps: Step[]; onSignOut: () => void }) {
  const [index, setIndex] = useState(0);
  const { profile, save } = useAcademicProfile(user.id);
  const posthog = usePostHog();
  const step = steps[index];

  async function finish(updates: Partial<StudentAcademicProfile>) {
    await save({ ...(steps.includes("background") && { onboarded_at: new Date().toISOString() }), ...updates });
    posthog?.capture("onboarding_completed", { steps, shared: updates.share_bid_results });
    window.location.reload(); // back to the page they opened; pages read the batch and profile on load
  }

  function next() {
    if (index < steps.length - 1) setIndex(index + 1);
    else void finish({});
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10" style={{ background: COLOR.bg }}>
      <div style={{ maxWidth: step === "goals" || step === "background" ? 640 : 460, width: "100%", padding: 28, borderRadius: 14, background: COLOR.surface, border: `1px solid ${COLOR.borderLight}` }}>
        {steps.length > 1 && (
          <p style={{ fontFamily: FONT.sans, fontSize: 11.5, fontWeight: 700, color: COLOR.ink3, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 10 }}>
            Step {index + 1} of {steps.length}
          </p>
        )}
        {step === "batch" && <BatchStep onDone={next} />}
        {step === "background" && profile && (
          <Frame title="A little about you" sub="The Planner uses this to point out electives that connect to your past work and studies. It never recommends what to bid. You can change it later in the Planner." onNext={next} skip>
            <BackgroundFields profile={profile} save={save} />
          </Frame>
        )}
        {step === "goals" && profile && (
          <Frame title="What are you aiming for?" sub="Not sure yet is fine. This sets what the Planner and Credit Tracker count your credits towards, and you can change it any time." onNext={next} skip>
            <StepGoals profile={profile} save={save} />
          </Frame>
        )}
        {step === "sharing" && <SharingStep onAnswer={(share) => finish({ share_bid_results: share })} />}
        <button onClick={onSignOut} style={{ marginTop: 18, fontFamily: FONT.sans, fontSize: 12.5, color: COLOR.ink3, background: "none", border: "none", textDecoration: "underline", cursor: "pointer" }}>
          Sign out
        </button>
      </div>
    </main>
  );
}

function Frame({ title, sub, children, onNext, skip }: { title: string; sub: string; children: ReactNode; onNext: () => void; skip?: boolean }) {
  return (
    <div>
      <h1 style={{ fontFamily: FONT.serif, fontSize: 24, fontWeight: 500, color: COLOR.ink }}>{title}</h1>
      <p style={{ fontFamily: FONT.sans, fontSize: 13.5, color: COLOR.ink2, margin: "8px 0 22px" }}>{sub}</p>
      {children}
      <div className="flex items-center gap-3" style={{ marginTop: 24 }}>
        <PrimaryButton onClick={onNext}>Continue</PrimaryButton>
        {skip && <button onClick={onNext} style={{ fontFamily: FONT.sans, fontSize: 13, color: COLOR.ink3, background: "none", border: "none", cursor: "pointer" }}>Skip for now</button>}
      </div>
    </div>
  );
}

function PrimaryButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ padding: "11px 20px", borderRadius: 9, border: "none", background: COLOR.navyHero, color: "#fff", fontFamily: FONT.sans, fontSize: 14, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.6 : 1 }}>
      {children}
    </button>
  );
}

type Option = { id: string; name: string };

function BatchStep({ onDone }: { onDone: () => void }) {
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
    if (error) setState({ error: error.message });
    else onDone();
  }

  return (
    <div>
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
          <div style={{ marginTop: 8 }}><PrimaryButton onClick={save} disabled={!picked || state.saving}>{state.saving ? "Saving…" : "Continue"}</PrimaryButton></div>
        </fieldset>
      )}
      {state.error && <p role="alert" style={{ fontFamily: FONT.sans, fontSize: 12.5, color: COLOR.red, marginTop: 10 }}>{state.error}</p>}
    </div>
  );
}

function SharingStep({ onAnswer }: { onAnswer: (share: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const answer = (share: boolean) => { setBusy(true); onAnswer(share); };
  return (
    <div>
      <h1 style={{ fontFamily: FONT.serif, fontSize: 24, fontWeight: 500, color: COLOR.ink }}>Help the next batch bid</h1>
      <p style={{ fontFamily: FONT.sans, fontSize: 13.5, color: COLOR.ink2, marginTop: 8 }}>
        The hardest part of a first bidding round is not knowing what courses go for. When you log what you actually paid in the Credit Tracker, may future batches see it as part of a range?
      </p>
      <ul style={{ fontFamily: FONT.sans, fontSize: 13, color: COLOR.ink2, margin: "14px 0 0 18px", listStyle: "disc" }}>
        <li>Only ranges, shown only when 5 or more people shared for that course.</li>
        <li>Never your name, and nobody, AAC included, sees your own numbers.</li>
        <li>You can change your answer any time in the Bidding Planner's first step.</li>
      </ul>
      <div className="flex flex-wrap gap-3" style={{ marginTop: 22 }}>
        <PrimaryButton onClick={() => answer(true)} disabled={busy}>Yes, share in ranges</PrimaryButton>
        <button onClick={() => answer(false)} disabled={busy} style={{ padding: "11px 20px", borderRadius: 9, border: `1px solid ${COLOR.border}`, background: "#fff", color: COLOR.ink, fontFamily: FONT.sans, fontSize: 14, fontWeight: 700, cursor: busy ? "not-allowed" : "pointer" }}>
          No, keep it private
        </button>
      </div>
    </div>
  );
}
