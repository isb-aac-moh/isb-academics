import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, CircleCheck, MousePointer2, Pause, Play } from "lucide-react";
import { usePrefersReducedMotion } from "../learn/lib/motion";
import { COLOR, FONT } from "../lib/theme";

/**
 * A playable walkthrough of block week bidding in Registro, backup course included. The screens are
 * a simplified redraw of Registro as it looked on 26 Dec 2026 (block weeks 3 and 4, Phase 1), with
 * made-up courses, so no student's bids appear and nothing suggests what to bid on. Rules come from
 * Registro's email of 25 Dec 2026 and ASA's guide of 23 Dec 2026.
 */
const ASA_GUIDE_URL = "https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared%20Documents/General/PGP_Mohali/2026-2027/Presentation%20on%20Electives/Bidding%20Info%20Session/Block_Week_Presentation.pdf";

interface Dialog { kind: "primary" | "backup" | "swap"; points?: string; ticked?: boolean }
interface Screen { page: "rounds" | "bidding"; primary?: boolean; backup?: boolean; swapped?: boolean; dialog?: Dialog }
/** One moment within a step: what's on screen, where the pointer is, and for how long. */
interface Frame { ms: number; screen: Screen; target?: string; click?: boolean }
interface Step { title: string; text: string; frames: Frame[] }

const ROUNDS: Screen = { page: "rounds" };
const EMPTY: Screen = { page: "bidding" };
const PRIMARY_IN: Screen = { page: "bidding", primary: true };
const BOTH_IN: Screen = { page: "bidding", primary: true, backup: true };
const SWAPPED: Screen = { ...BOTH_IN, swapped: true };
const withDialog = (screen: Screen, dialog: Dialog): Screen => ({ ...screen, dialog });

const STEPS: Step[] = [
  {
    title: "Open your block week",
    text: "In Registro, go to Registrations, then Elective Bidding. Click View Round next to your block week. The purple Backup Bidding tag is only a label.",
    frames: [
      { ms: 2500, screen: ROUNDS },
      { ms: 3500, screen: ROUNDS, target: "round-a" },
      { ms: 1200, screen: ROUNDS, target: "round-a", click: true },
    ],
  },
  {
    title: "Add your primary course",
    text: "Click Add Course next to your first choice. The first course you add becomes your primary. There's no backup button yet: it appears after this.",
    frames: [
      { ms: 2000, screen: EMPTY },
      { ms: 3800, screen: EMPTY, target: "add-first" },
      { ms: 1200, screen: EMPTY, target: "add-first", click: true },
    ],
  },
  {
    title: "Enter your bid",
    text: "Type your points, at least 100, then click Add.",
    frames: [
      { ms: 1000, screen: withDialog(EMPTY, { kind: "primary" }), target: "points" },
      { ms: 1500, screen: withDialog(EMPTY, { kind: "primary", points: "300" }), target: "points" },
      { ms: 1200, screen: withDialog(EMPTY, { kind: "primary", points: "300" }), target: "confirm" },
      { ms: 1200, screen: withDialog(EMPTY, { kind: "primary", points: "300" }), target: "confirm", click: true },
    ],
  },
  {
    title: "Don't close the window yet",
    text: "Registro now says you're finished and can close the window. Your primary is saved, but you have no backup: Backup Bid still shows a dash.",
    frames: [
      { ms: 4500, screen: PRIMARY_IN, target: "banner" },
      { ms: 3500, screen: PRIMARY_IN, target: "backup-bid" },
    ],
  },
  {
    title: "Add your backup course",
    text: "The other courses now say Add as Backup. Click it next to your second choice.",
    frames: [
      { ms: 1500, screen: PRIMARY_IN },
      { ms: 2500, screen: PRIMARY_IN, target: "add-second" },
      { ms: 1200, screen: PRIMARY_IN, target: "add-second", click: true },
    ],
  },
  {
    title: "Bid on it and tick the box",
    text: "Enter a separate bid, at least 100. Add stays grey until you tick the box, which says you'll be charged the backup's clearing price if you get it.",
    frames: [
      { ms: 1000, screen: withDialog(PRIMARY_IN, { kind: "backup" }), target: "points" },
      { ms: 2000, screen: withDialog(PRIMARY_IN, { kind: "backup", points: "200" }), target: "points" },
      { ms: 1500, screen: withDialog(PRIMARY_IN, { kind: "backup", points: "200" }), target: "tick" },
      { ms: 1500, screen: withDialog(PRIMARY_IN, { kind: "backup", points: "200", ticked: true }), target: "tick", click: true },
      { ms: 1000, screen: withDialog(PRIMARY_IN, { kind: "backup", points: "200", ticked: true }), target: "confirm" },
      { ms: 1200, screen: withDialog(PRIMARY_IN, { kind: "backup", points: "200", ticked: true }), target: "confirm", click: true },
    ],
  },
  {
    title: "Check that both are in",
    text: "You should see one Primary and one Backup. There's no submit button: bids save themselves and go in when the round closes. Only the higher bid is held, so 300 and 200 holds 300.",
    frames: [
      { ms: 4000, screen: BOTH_IN, target: "bid-set" },
      { ms: 4500, screen: BOTH_IN, target: "backup-bid" },
    ],
  },
  {
    title: "Wrong way round? Swap them",
    text: "Click Make Primary on the backup, tick the box, then click Yes. Each bid stays with its course. You can also edit or withdraw a bid until the round closes.",
    frames: [
      { ms: 1800, screen: BOTH_IN, target: "make-primary" },
      { ms: 800, screen: BOTH_IN, target: "make-primary", click: true },
      { ms: 1800, screen: withDialog(BOTH_IN, { kind: "swap" }), target: "tick" },
      { ms: 1000, screen: withDialog(BOTH_IN, { kind: "swap", ticked: true }), target: "tick", click: true },
      { ms: 1200, screen: withDialog(BOTH_IN, { kind: "swap", ticked: true }), target: "confirm", click: true },
      { ms: 2200, screen: SWAPPED, target: "bid-set" },
    ],
  },
  {
    title: "Repeat for the other block week",
    text: "Each block week has its own page and its own bids. If you want a course in both, do all of this again on the other one before the round closes.",
    frames: [{ ms: 5500, screen: ROUNDS, target: "round-b" }],
  },
];

const stepMs = (step: Step) => step.frames.reduce((total, f) => total + f.ms, 0);
const TOTAL_SECONDS = Math.round(STEPS.reduce((total, s) => total + stepMs(s), 0) / 1000);

const OUTCOMES: [status: string, meaning: string][] = [
  ["Allocated via: Primary", "You have your primary course. The backup isn't used."],
  ["Allocated via: Backup", "Your primary was cancelled or its waitlist was dissolved, and your backup had a seat. You're registered for the backup and charged its clearing price."],
  ["Not evaluated – primary not cancelled", "You're on the waitlist for your primary. The backup is only looked at if that waitlist is dissolved when Phase 2 is processed."],
  ["Courses Cancelled by ASA", "The course listed there isn't running. If it was your primary, your backup is checked for a vacant seat automatically."],
];

const RULES = [
  "Dropping your primary yourself doesn't bring in the backup.",
  "Phase 2 is the only chance to drop. To skip a block week, drop both the primary and the backup.",
  "No course after Phase 2? The points held for that week come back, and you can bid again in Phase 4 if you took part in Phase 1.",
];

export default function RegistroGuide() {
  // The step lives in the URL (?step=4) so a link can open on it. It replaces rather than pushes,
  // so Back leaves the guide instead of rewinding it.
  const [params, setParams] = useSearchParams();
  const stepIndex = Math.min(STEPS.length, Math.max(1, Number(params.get("step")) || 1)) - 1;
  const step = STEPS[stepIndex];
  const reducedMotion = usePrefersReducedMotion();
  const player = useRef<HTMLElement>(null);
  const [frameIndex, setFrameIndex] = useState(0);
  // "step" plays the current step once and stops; "playing" carries on to the end.
  const [mode, setMode] = useState<"paused" | "step" | "playing">("paused");
  const lastFrame = step.frames.length - 1;
  const shownFrame = reducedMotion ? lastFrame : Math.min(frameIndex, lastFrame);
  const frame = step.frames[shownFrame];
  const finished = stepIndex === STEPS.length - 1 && shownFrame === lastFrame && mode === "paused";

  function goTo(index: number, nextMode: "step" | "playing") {
    setParams({ step: String(index + 1) }, { replace: true });
    setFrameIndex(0);
    setMode(nextMode);
    player.current?.scrollIntoView({ block: "nearest" });
  }

  // Phones can't fit the whole player, so keep its top in view, scrolled on just enough that the lit
  // part clears the controls. Leaves anyone who has scrolled past it to read the rest of the page.
  useEffect(() => {
    if (mode === "paused" || !player.current || window.innerWidth >= 768) return;
    const card = player.current.getBoundingClientRect();
    if (mode === "playing" && card.bottom < PHONE_TOP) return;
    const lit = frame.target ? player.current.querySelector("[data-light]")?.getBoundingClientRect() : undefined;
    const covered = lit ? Math.max(0, PHONE_TOP + lit.bottom - card.top + PHONE_BOTTOM - window.innerHeight) : 0;
    window.scrollBy({ top: card.top - PHONE_TOP + covered, behavior: reducedMotion ? "auto" : "smooth" });
  }, [mode, frame, reducedMotion]);

  useEffect(() => {
    if (mode === "paused") return;
    const timer = setTimeout(() => {
      if (shownFrame < lastFrame) setFrameIndex(shownFrame + 1);
      else if (mode === "playing" && stepIndex < STEPS.length - 1) {
        setParams({ step: String(stepIndex + 2) }, { replace: true });
        setFrameIndex(0);
      } else setMode("paused");
    }, reducedMotion ? stepMs(step) : frame.ms);
    return () => clearTimeout(timer);
  }, [mode, step, stepIndex, frame, shownFrame, lastFrame, reducedMotion, setParams]);

  const playing = mode === "playing";
  const jump = (index: number) => goTo(index, playing ? "playing" : "step");

  return (
    <div style={{ background: COLOR.bg, minHeight: "100vh", fontFamily: FONT.sans }}>
      <div className="px-4 md:px-8 py-5 md:py-7" style={{ maxWidth: 1120, margin: "0 auto" }}>
        <header className="mb-4 md:mb-6">
          <h1 style={{ fontFamily: FONT.serif, fontSize: 26, fontWeight: 500, color: COLOR.ink, lineHeight: 1.2 }}>
            How to bid in <em>Registro</em>
          </h1>
          <p style={{ fontSize: 13.5, color: COLOR.ink2, marginTop: 6, maxWidth: 620, lineHeight: 1.55 }}>
            Block week bidding, including the backup course. Play it through or tap one step at a time.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section ref={player} aria-label="Walkthrough" className="scroll-my-[72px] md:scroll-my-4" style={{ background: COLOR.surface, border: `1px solid ${COLOR.border}`, borderRadius: 12, overflow: "clip", alignSelf: "start" }}>
            <div aria-live="polite" className="px-4 md:px-5 py-3 sm:py-4 min-h-[158px] sm:min-h-[145px] xl:min-h-[124px]">
              <p style={{ fontSize: 12, fontWeight: 600, color: COLOR.ink2 }}>Step {stepIndex + 1} of {STEPS.length}</p>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: COLOR.ink, marginTop: 2 }}>{step.title}</h2>
              <p style={{ fontSize: 13.5, color: COLOR.ink2, lineHeight: 1.55, marginTop: 4 }}>{step.text}</p>
            </div>

            <Stage frame={frame} />

            {/* On phones the controls stay just above the app's bottom bar while the drawing scrolls. */}
            <div className="flex items-center gap-2 px-4 md:px-5 py-3 sticky bottom-[calc(3.25rem+env(safe-area-inset-bottom))] md:static" style={{ borderTop: `1px solid ${COLOR.border}`, background: COLOR.surface, zIndex: 5 }}>
              <button
                onClick={() => (playing ? setMode("paused") : finished ? goTo(0, "playing") : setMode("playing"))}
                className="focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ ...BUTTON, background: COLOR.navyHero, color: "#fff", border: `1px solid ${COLOR.navyHero}`, minWidth: 112 }}
              >
                {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
                {playing ? "Pause" : finished ? "Play again" : stepIndex === 0 && mode === "paused" ? `Play (${TOTAL_SECONDS}s)` : "Play"}
              </button>
              <div className="flex gap-2 ml-auto">
                <button onClick={() => jump(stepIndex - 1)} disabled={stepIndex === 0} className="focus-visible:outline-2 focus-visible:outline-offset-2" style={{ ...BUTTON, opacity: stepIndex === 0 ? 0.4 : 1 }}>
                  <ChevronLeft size={15} aria-hidden className="max-[359px]:hidden" /> Back
                </button>
                <button onClick={() => jump(stepIndex + 1)} disabled={stepIndex === STEPS.length - 1} className="focus-visible:outline-2 focus-visible:outline-offset-2" style={{ ...BUTTON, opacity: stepIndex === STEPS.length - 1 ? 0.4 : 1 }}>
                  Next <ChevronRight size={15} aria-hidden className="max-[359px]:hidden" />
                </button>
              </div>
            </div>
          </section>

          <nav aria-label="Steps">
            <ol>
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <button
                    onClick={() => jump(i)}
                    aria-current={i === stepIndex ? "step" : undefined}
                    className="focus-visible:outline-2"
                    style={{
                      display: "flex", gap: 10, width: "100%", textAlign: "left", padding: "10px 12px", borderRadius: 8, border: "none", cursor: "pointer",
                      background: i === stepIndex ? COLOR.navyTint : "transparent", color: i === stepIndex ? COLOR.navyHero : COLOR.ink2,
                      fontFamily: FONT.sans, fontSize: 13, fontWeight: i === stepIndex ? 700 : 500, lineHeight: 1.4,
                    }}
                  >
                    <span style={{ minWidth: 14, fontVariantNumeric: "tabular-nums" }}>{i + 1}</span>
                    {s.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
        <p style={{ fontSize: 12, color: COLOR.ink2, marginTop: 10, lineHeight: 1.5 }}>
          A simplified drawing of Registro with made-up courses and points. Nothing here places a bid.
        </p>

        <section className="mt-10" style={{ maxWidth: 760 }}>
          <h2 style={{ fontFamily: FONT.serif, fontSize: 21, fontWeight: 500, color: COLOR.ink }}>After Phase 1: what your status means</h2>
          <p style={{ fontSize: 13.5, color: COLOR.ink2, marginTop: 6, lineHeight: 1.55 }}>
            Open the same block week in Registro and look at its Overview tab after each phase.
          </p>
          <dl className="mt-4">
            {OUTCOMES.map(([status, meaning]) => (
              <div key={status} className="grid sm:grid-cols-[240px_1fr] gap-x-6 gap-y-1 py-3" style={{ borderTop: `1px solid ${COLOR.border}` }}>
                <dt style={{ fontSize: 13, fontWeight: 700, color: COLOR.ink, lineHeight: 1.5 }}>{status}</dt>
                <dd style={{ fontSize: 13.5, color: COLOR.ink2, lineHeight: 1.55 }}>{meaning}</dd>
              </div>
            ))}
          </dl>
          <ul className="list-disc pl-5 pt-4 space-y-2" style={{ fontSize: 13.5, color: COLOR.ink, lineHeight: 1.55, borderTop: `1px solid ${COLOR.border}` }}>
            {RULES.map((rule) => <li key={rule}>{rule}</li>)}
          </ul>
          <p style={{ fontSize: 13, color: COLOR.ink2, marginTop: 20, lineHeight: 1.6 }}>
            From Registro's email of 25 December 2026 and <a href={ASA_GUIDE_URL} target="_blank" rel="noopener noreferrer" style={{ color: COLOR.navy, fontWeight: 600, textDecoration: "underline" }}>ASA's guide to backup courses</a>. If Registro shows something different, follow Registro.
          </p>
        </section>
      </div>
    </div>
  );
}

/** What covers the page on phones, with a little air: the app's top bar, and its bottom bar plus the player's controls. */
const PHONE_TOP = 72;
const PHONE_BOTTOM = 128;

const BUTTON: CSSProperties = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 40, padding: "0 14px", borderRadius: 9,
  border: `1px solid ${COLOR.border}`, background: COLOR.surface, color: COLOR.ink, fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, cursor: "pointer", outlineColor: COLOR.navyHero,
};

/* ---- The redrawn Registro. Decorative: the step text above says everything it shows. ---- */

const REG = { header: "#0B47D1", link: "#1D4ED8", head: "#D3E6FD", purple: "#5B21B6", purpleTint: "#F5F0FF", muted: "#5F6673", off: "#6B7280", offTint: "#F1F2F4" };

function Stage({ frame }: { frame: Frame }) {
  const stage = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const { screen, target, click } = frame;

  // Lights up whatever carries data-t={target}, and points at the thing to click (data-p) if there is
  // one, wherever the layout has put them. With no target the whole page is lit.
  useLayoutEffect(() => {
    function place() {
      if (!stage.current || !light.current || !pointer.current) return;
      const area = stage.current.querySelector(`[data-t="${target}"]`)?.getBoundingClientRect();
      const spot = stage.current.querySelector(`[data-p="${target}"]`)?.getBoundingClientRect();
      const box = stage.current.getBoundingClientRect();
      light.current.style.opacity = area ? "1" : "0";
      if (area) {
        Object.assign(light.current.style, {
          left: `${area.left - box.left - 4}px`, top: `${area.top - box.top - 4}px`, width: `${area.width + 8}px`, height: `${area.height + 8}px`,
        });
      }
      if (!spot) {
        pointer.current.style.opacity = "0";
        return;
      }
      const x = spot.left + spot.width / 2;
      const y = spot.top + spot.height * 0.6;
      // Coming back from hidden, appear in place instead of flying in from the last spot.
      const hidden = pointer.current.style.opacity !== "1";
      if (hidden) pointer.current.style.transition = "none";
      pointer.current.style.transform = `translate(${x - box.left}px, ${y - box.top}px)`;
      pointer.current.style.opacity = "1";
      if (hidden) {
        void pointer.current.offsetWidth;
        pointer.current.style.transition = "";
      }
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [target, screen]);

  return (
    <div ref={stage} aria-hidden className="h-[424px] sm:h-[404px]" style={{ position: "relative", overflow: "hidden", background: "#fff", borderTop: `1px solid ${COLOR.border}`, fontFamily: "system-ui, sans-serif", color: "#1F2430", fontSize: 12.5, lineHeight: 1.4 }}>
      <div className="flex items-center px-4" style={{ height: 32, background: REG.header, color: "#fff", fontWeight: 600, fontSize: 14 }}>registro</div>
      <div className="px-3 sm:px-5 py-3">
        {screen.page === "rounds" ? <Rounds /> : <Bidding screen={screen} />}
      </div>
      {screen.dialog && <DialogBox dialog={screen.dialog} />}
      <div ref={light} data-light className="transition-opacity duration-300 motion-reduce:transition-none" style={{ position: "absolute", opacity: 0, zIndex: 3, borderRadius: 6, border: `2px solid ${COLOR.amber}`, boxShadow: "0 0 0 1000px rgba(15,20,35,0.5)" }} />
      <div ref={pointer} className="transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ position: "absolute", left: 0, top: 0, opacity: 0, zIndex: 4 }}>
        {click && <span className="motion-safe:animate-ping" style={{ position: "absolute", left: -13, top: -13, width: 26, height: 26, borderRadius: "50%", background: COLOR.amber, opacity: 0.5 }} />}
        <MousePointer2 size={22} fill="#111" color="#fff" strokeWidth={1.5} style={{ position: "relative" }} />
      </div>
    </div>
  );
}

function Tag({ children }: { children: ReactNode }) {
  const backup = children !== "Primary";
  return (
    <span style={{ display: "inline-block", padding: "1px 7px", borderRadius: 4, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", color: backup ? REG.purple : REG.link, background: backup ? REG.purpleTint : "#EAF2FF", border: `1px solid ${backup ? "#CDB8F5" : "#B9D2FB"}` }}>
      {children}
    </span>
  );
}

const linkStyle: CSSProperties = { color: REG.link, fontWeight: 600, whiteSpace: "nowrap" };

function Rounds() {
  return (
    <>
      <p style={{ color: REG.muted, fontSize: 11.5 }}>Registrations / Elective Bidding</p>
      <p style={{ fontSize: 16, fontWeight: 700, margin: "2px 0 12px" }}>Elective Bidding</p>
      {[["First block week", "round-a"], ["Second block week", "round-b"]].map(([name, id]) => (
        <div key={id} style={{ border: "1px solid #E3E6EB", marginBottom: 18 }}>
          <div data-t={id} className="flex items-center gap-2 px-3 py-2.5 flex-wrap" style={{ background: REG.head }}>
            <span style={{ fontWeight: 700 }}>{name}</span>
            <Tag>Backup Bidding</Tag>
            <span data-p={id} style={{ ...linkStyle, marginLeft: "auto" }}>View Round</span>
          </div>
          <div className="flex justify-between px-3 py-3"><span>Phase I Status</span><span style={{ color: "#15803D", fontWeight: 600 }}>Ongoing</span></div>
        </div>
      ))}
    </>
  );
}

const FIRST = "Your first choice";
const SECOND = "Your second choice";

function Bidding({ screen }: { screen: Screen }) {
  const { primary, backup, swapped } = screen;
  const planned = [
    ...(primary ? [{ name: FIRST, bid: 300, role: swapped ? "Backup" : "Primary" }] : []),
    ...(backup ? [{ name: SECOND, bid: 200, role: swapped ? "Primary" : "Backup" }] : []),
  ].sort((a, b) => b.role.localeCompare(a.role)); // Registro lists the primary first
  const action = backup ? "-" : primary ? "Add as Backup" : "Add Course";
  const available = [
    ...(primary ? [] : [{ name: FIRST, id: "add-first" }]),
    ...(backup ? [] : [{ name: SECOND, id: "add-second" }]),
    { name: "Another course", id: "add-other" },
  ];
  return (
    <>
      {primary && (
        <div data-t="banner" className="flex gap-2 px-3 py-2" style={{ background: "#F3FBEA", border: "1px solid #B5DE8B", borderRadius: 4, fontSize: 12, marginBottom: 10 }}>
          <CircleCheck size={16} color="#3F8F14" style={{ flexShrink: 0, marginTop: 1 }} />
          You have successfully completed your selections for this round. You may now safely close this browser window.
        </div>
      )}
      <div className="grid grid-cols-3" style={{ border: "1px solid #E3E6EB", marginBottom: 12 }}>
        <Fact label="Bid Points Used" value={primary ? "300" : "0"} />
        <Fact label="Remaining" value={primary ? "4200" : "4500"} />
        <div data-t="backup-bid"><Fact label="Backup Bid" value={backup ? (swapped ? "300" : "200") : "-"} /></div>
      </div>

      <p style={{ fontWeight: 700, marginBottom: 6 }}>Bid Consideration Set</p>
      <div data-t="bid-set" style={{ border: "1px solid #E3E6EB", marginBottom: 12 }}>
          {planned.length === 0 && <p className="px-3 py-2.5" style={{ color: REG.muted }}>No Courses Selected</p>}
          {planned.map((c, i) => (
            <div key={c.name} data-t={c.role === "Backup" ? "make-primary" : undefined} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1" style={{ borderTop: i ? "1px solid #E3E6EB" : undefined }}>
              <span style={{ fontWeight: 600 }}>{c.name}</span>
              <Tag>{c.role}</Tag>
              <span>{c.bid}</span>
              <span className="flex gap-3 ml-auto">
                <span style={linkStyle}>Edit</span>
                {c.role === "Backup" && <span data-p="make-primary" style={linkStyle}>Make Primary</span>}
                <span style={{ ...linkStyle, color: "#C81E1E" }}>Withdraw</span>
              </span>
            </div>
          ))}
      </div>

      <p style={{ fontWeight: 700, marginBottom: 6 }}>Available Elective Courses</p>
      <div style={{ border: "1px solid #E3E6EB" }}>
        {available.map((c, i) => (
          <div key={c.id} data-t={c.id} className="px-3 py-2 flex justify-between gap-3" style={{ borderTop: i ? "1px solid #E3E6EB" : undefined }}>
            <span>{c.name}</span>
            <span data-p={c.id} style={action === "-" ? undefined : linkStyle}>{action}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2 sm:px-3 py-2">
      <p style={{ color: REG.muted, fontSize: 11 }}>{label}</p>
      <p style={{ fontWeight: 700 }}>{value}</p>
    </div>
  );
}

function DialogBox({ dialog }: { dialog: Dialog }) {
  const { kind, points, ticked } = dialog;
  const ready = kind === "primary" ? !!points : !!ticked;
  return (
    <div className="flex items-start sm:items-center justify-center px-3 pt-2 sm:pt-0" style={{ position: "absolute", inset: 0, background: "rgba(15,20,35,0.35)", zIndex: 2 }}>
      <div style={{ width: "100%", maxWidth: 420, background: "#fff", borderRadius: 6 }}>
        <p className="px-4 py-3" style={{ fontWeight: 700, fontSize: 14, borderBottom: "1px solid #E3E6EB" }}>
          {kind === "primary" ? "Add Course" : kind === "backup" ? "Add Backup Course" : "Make Primary"}
        </p>
        <div className="px-4 py-3 space-y-3">
          {kind === "swap" ? (
            <>
              <p>Swap your primary and backup courses? Bids stay with their courses.</p>
              <div style={{ border: "1px solid #E3E6EB" }}>
                <SwapRow cells={["Course", "Now", "After"]} head />
                <SwapRow cells={[SECOND, "Backup", "Primary"]} />
                <SwapRow cells={[FIRST, "Primary", "Backup"]} />
              </div>
            </>
          ) : (
            <>
              <Field label="Course">{kind === "primary" ? FIRST : SECOND}</Field>
              <Field label="Preference"><Tag>{kind === "primary" ? "Primary" : "Backup"}</Tag></Field>
              <Field label="Bid Points" target="points">
                <div data-p="points" className="px-2 py-1" style={{ border: "1px solid #C5CAD3", borderRadius: 4, minHeight: 28, width: 96 }}>{points}</div>
              </Field>
            </>
          )}
          {kind !== "primary" && (
            <div data-t="tick" className="flex gap-2 items-start">
              <div data-p="tick" className="flex items-center justify-center" style={{ flexShrink: 0, width: 16, height: 16, borderRadius: 3, border: `1px solid ${ticked ? REG.link : "#8A92A0"}`, background: ticked ? REG.link : "#fff", color: "#fff", fontSize: 11, lineHeight: 1 }}>{ticked && "✓"}</div>
              <p style={{ fontSize: 12 }}>I understand that this backup course will be evaluated automatically and, if allocated, its clearing price will be charged.</p>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 px-4 py-3" style={{ borderTop: "1px solid #E3E6EB" }}>
          <span className="px-3 py-1" style={{ border: "1px solid #C5CAD3", borderRadius: 4 }}>Cancel</span>
          <span data-t="confirm" data-p="confirm" className="px-3 py-1" style={{ borderRadius: 4, border: `1px solid ${ready ? REG.link : "#D5D9E0"}`, background: ready ? REG.link : REG.offTint, color: ready ? "#fff" : REG.off }}>{kind === "swap" ? "Yes" : "Add"}</span>
        </div>
      </div>
    </div>
  );
}

function Field({ label, target, children }: { label: string; target?: string; children: ReactNode }) {
  return (
    <div data-t={target} className="grid grid-cols-[84px_1fr] items-center gap-2">
      <span style={{ color: REG.muted }}>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function SwapRow({ cells, head }: { cells: string[]; head?: boolean }) {
  return (
    <div className="grid grid-cols-[1fr_70px_70px] px-2 py-1.5" style={{ background: head ? REG.head : undefined, fontWeight: head ? 700 : 400, borderTop: head ? undefined : "1px solid #E3E6EB" }}>
      {cells.map((c) => <span key={c}>{c}</span>)}
    </div>
  );
}
