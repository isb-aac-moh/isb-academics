import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, MousePointer2, Pause, Play } from "lucide-react";
import { usePrefersReducedMotion } from "../learn/lib/motion";
import { COLOR, FONT } from "../lib/theme";

/**
 * A playable walkthrough of block week bidding in Registro, backup course included, on real Registro
 * screens (block weeks 3 and 4, Phase 1, 26 Dec 2026) from public/registro-guide. The student's name,
 * ID, tiebreaker and points totals are painted over in the files: do the same to any new screenshot.
 * Rules come from Registro's email of 25 Dec 2026 and ASA's guide of 23 Dec 2026.
 */
const ASA_GUIDE_URL = "https://isbhydmoh.sharepoint.com/sites/CourseDetails/Shared%20Documents/General/PGP_Mohali/2026-2027/Presentation%20on%20Electives/Bidding%20Info%20Session/Block_Week_Presentation.pdf";

/** Every screenshot is this size, and every position below is in its pixels. */
const SHOT_W = 2000;
const SHOT_H = 1048;

type View = [x: number, y: number, width: number];
/** One moment within a step: which screen, the part that's lit, where the pointer is, and for how long. */
interface Frame {
  ms: number;
  shot: string;
  lit: [x: number, y: number, width: number, height: number];
  at?: [x: number, y: number];
  click?: boolean;
  /** The part of the screen in view: twice as wide as tall on a laptop, square on a phone. */
  wide: View;
  phone: View;
}
interface Step { title: string; text: string; frames: Frame[] }

const WHOLE: View = [0, 0, 2000];
const PAGE: View = [380, 88, 1620];
const POPUP: View = [190, 130, 1640];

const ROUND = { shot: "rounds", lit: [402, 462, 1576, 58], wide: WHOLE } satisfies Partial<Frame>;
const ADD = { shot: "add", lit: [1764, 530, 162, 518], wide: PAGE, phone: [1370, 400, 620] } satisfies Partial<Frame>;
const ADD_BACKUP = { shot: "add-backup", lit: [438, 582, 1488, 76], wide: PAGE } satisfies Partial<Frame>;
const MAKE_PRIMARY = { shot: "both", lit: [436, 410, 1490, 130], at: [1762, 473], wide: PAGE, phone: [1290, 230, 640] } satisfies Partial<Frame>;

const STEPS: Step[] = [
  {
    title: "Open your block week",
    text: "In Registro, go to Registrations, then Elective Bidding. Click View Round next to your block week. The purple Backup Bidding tag is only a label.",
    frames: [
      { ms: 2500, shot: "rounds", lit: [4, 262, 372, 42], at: [160, 284], wide: WHOLE, phone: [0, 60, 600] },
      { ms: 2500, ...ROUND, phone: [390, 340, 620] },
      { ms: 1500, ...ROUND, at: [1900, 491], phone: [1370, 340, 620] },
      { ms: 1200, ...ROUND, at: [1900, 491], click: true, phone: [1370, 340, 620] },
    ],
  },
  {
    title: "Add your primary course",
    text: "Scroll down to Available Elective Courses and click Add Course next to your first choice. The first course you add becomes your primary. There's no backup button yet: it appears after this.",
    frames: [
      { ms: 3000, shot: "add", lit: [438, 356, 1488, 692], wide: PAGE, phone: [430, 340, 620] },
      { ms: 4000, ...ADD },
    ],
  },
  {
    title: "Enter your bid",
    text: "Type your points, at least 100. Check the Concentration Area, then click Add.",
    frames: [
      { ms: 2500, shot: "primary", lit: [704, 450, 274, 56], at: [930, 480], wide: POPUP, phone: [630, 250, 640] },
      { ms: 2200, shot: "primary", lit: [636, 570, 776, 56], wide: POPUP, phone: [630, 330, 640] },
      { ms: 1200, shot: "primary", lit: [1402, 664, 86, 52], at: [1444, 692], click: true, wide: POPUP, phone: [880, 300, 640] },
    ],
  },
  {
    title: "Don't close the window yet",
    text: "Registro now says you're finished and can close the window. Your primary is saved, but you have no backup: Backup Bid still shows a dash.",
    frames: [
      { ms: 2300, shot: "banner", lit: [398, 256, 1584, 96], wide: PAGE, phone: [390, 110, 700] },
      { ms: 2200, shot: "banner", lit: [398, 256, 1584, 96], wide: PAGE, phone: [1290, 110, 700] },
      { ms: 3500, shot: "banner", lit: [1520, 802, 462, 52], wide: PAGE, phone: [1370, 420, 620] },
    ],
  },
  {
    title: "Add your backup course",
    text: "Scroll down again. The other courses now say Add as Backup. Click it next to your second choice.",
    frames: [
      { ms: 2500, ...ADD_BACKUP, phone: [430, 400, 620] },
      { ms: 2000, ...ADD_BACKUP, at: [1850, 619], phone: [1370, 400, 620] },
      { ms: 1200, ...ADD_BACKUP, at: [1850, 619], click: true, phone: [1370, 400, 620] },
    ],
  },
  {
    title: "Bid on it and tick the box",
    text: "Enter a separate bid, at least 100, and check the Concentration Area. Add stays grey until you tick the box, which says you'll be charged the backup's clearing price if you get it.",
    frames: [
      { ms: 2200, shot: "backup", lit: [704, 450, 274, 56], at: [930, 480], wide: POPUP, phone: [630, 250, 640] },
      { ms: 2000, shot: "backup", lit: [636, 570, 776, 56], wide: POPUP, phone: [630, 330, 640] },
      { ms: 2500, shot: "backup", lit: [516, 770, 978, 100], at: [531, 790], wide: POPUP, phone: [500, 408, 640] },
      { ms: 1500, shot: "backup-ticked", lit: [516, 770, 978, 100], at: [531, 790], click: true, wide: POPUP, phone: [500, 408, 640] },
      { ms: 1300, shot: "backup-ticked", lit: [1336, 898, 148, 50], at: [1410, 924], click: true, wide: POPUP, phone: [880, 408, 640] },
    ],
  },
  {
    title: "Check that both are in",
    text: "You should see one Primary and one Backup, and a number next to Backup Bid. There's no submit button: bids save themselves and go in when the round closes. Only the higher of the two bids is held from your points.",
    frames: [
      { ms: 2200, shot: "both", lit: [436, 328, 1490, 212], wide: PAGE, phone: [430, 180, 690] },
      { ms: 2300, shot: "both", lit: [436, 328, 1490, 212], wide: PAGE, phone: [1240, 180, 690] },
      { ms: 4000, shot: "summary", lit: [1520, 354, 462, 52], wide: PAGE, phone: [1370, 100, 620] },
    ],
  },
  {
    title: "Wrong way round? Swap them",
    text: "Click Make Primary on the backup, tick the box, then click Yes. Each bid stays with its course. You can also edit or withdraw a bid until the round closes.",
    frames: [
      { ms: 1800, ...MAKE_PRIMARY },
      { ms: 900, ...MAKE_PRIMARY, click: true },
      { ms: 1500, shot: "swap", lit: [522, 268, 962, 140], wide: POPUP, phone: [500, 130, 640] },
      { ms: 1500, shot: "swap", lit: [522, 268, 962, 140], wide: POPUP, phone: [860, 130, 640] },
      { ms: 1800, shot: "swap", lit: [520, 424, 944, 98], at: [537, 443], click: true, wide: POPUP, phone: [500, 130, 640] },
      { ms: 1500, shot: "swapped", lit: [436, 328, 1490, 212], wide: PAGE, phone: [430, 180, 690] },
      { ms: 1700, shot: "swapped", lit: [436, 328, 1490, 212], wide: PAGE, phone: [1240, 180, 690] },
    ],
  },
  {
    title: "Repeat for the other block week",
    text: "Each block week has its own page and its own bids. If you want a course in both, do all of this again on the other one before the round closes.",
    frames: [
      { ms: 3000, shot: "rounds", lit: [402, 196, 1576, 60], wide: WHOLE, phone: [390, 110, 620] },
      { ms: 2500, shot: "rounds", lit: [402, 196, 1576, 60], at: [1900, 226], wide: WHOLE, phone: [1370, 110, 620] },
    ],
  },
];
const SHOTS = [...new Set(STEPS.flatMap((s) => s.frames.map((f) => f.shot)))];
const shotUrl = (shot: string) => `/registro-guide/${shot}.webp`;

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
    const lit = player.current.querySelector("[data-light]")?.getBoundingClientRect();
    const covered = lit ? Math.max(0, PHONE_TOP + lit.bottom - card.top + PHONE_BOTTOM - window.innerHeight) : 0;
    window.scrollBy({ top: card.top - PHONE_TOP + covered, behavior: reducedMotion ? "auto" : "smooth" });
  }, [mode, frame, reducedMotion]);

  useEffect(() => {
    SHOTS.forEach((shot) => { new Image().src = shotUrl(shot); }); // so playback never waits on a screen
  }, []);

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

        {/* Sized so the text, the screen and the controls all fit on a laptop without scrolling. */}
        <div className="md:max-w-[max(600px,calc((100svh-310px)*2))]">
          <section ref={player} aria-label="Walkthrough" className="scroll-my-[72px] md:scroll-my-4" style={{ background: COLOR.surface, border: `1px solid ${COLOR.border}`, borderRadius: 12, overflow: "clip", alignSelf: "start" }}>
            <div aria-live="polite" className="px-4 md:px-5 py-3 sm:py-4 min-h-[158px] sm:min-h-[145px] xl:min-h-[124px]">
              <p style={{ fontSize: 12, fontWeight: 600, color: COLOR.ink2 }}>Step {stepIndex + 1} of {STEPS.length}</p>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: COLOR.ink, marginTop: 2 }}>{step.title}</h2>
              <p style={{ fontSize: 13.5, color: COLOR.ink2, lineHeight: 1.55, marginTop: 4 }}>{step.text}</p>
            </div>

            <Stage frame={frame} />

            {/* On phones the controls stay just above the app's bottom bar while the screen scrolls. */}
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

          <nav aria-label="Steps" className="mt-5">
            <ol className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-3">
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
          Real Registro screens from 26 December 2026, with personal details covered. The course list in step 2 is from Block Week 3; the other steps use Block Week 4. The courses and bids are examples, not suggestions. Nothing here places a bid.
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

const pct = (n: number, of: number) => `${(n / of) * 100}%`;
const move = ([x, y]: View) => `translate(-${pct(x, SHOT_W)}, -${pct(y, SHOT_H)})`;

/** The screenshot, cropped to the part that matters. Decorative: the step text says everything it shows. */
function Stage({ frame }: { frame: Frame }) {
  const { shot, lit, at, click, wide, phone } = frame;
  return (
    <div aria-hidden className="aspect-square sm:aspect-[2/1]" style={{ position: "relative", overflow: "hidden", background: COLOR.bgSoft, borderTop: `1px solid ${COLOR.border}` }}>
      <div
        className="absolute left-0 top-0 w-[var(--phone-w)] [transform:var(--phone-t)] sm:w-[var(--wide-w)] sm:[transform:var(--wide-t)]"
        style={{ "--phone-w": pct(SHOT_W, phone[2]), "--phone-t": move(phone), "--wide-w": pct(SHOT_W, wide[2]), "--wide-t": move(wide) } as CSSProperties}
      >
        <img src={shotUrl(shot)} alt="" width={SHOT_W} height={SHOT_H} style={{ display: "block", width: "100%", height: "auto", maxWidth: "none" }} />
        <div data-light style={{ position: "absolute", left: pct(lit[0], SHOT_W), top: pct(lit[1], SHOT_H), width: pct(lit[2], SHOT_W), height: pct(lit[3], SHOT_H), borderRadius: 5, boxShadow: `0 0 0 2px ${COLOR.amber}, 0 0 0 3000px rgba(15,20,35,0.45)` }} />
        {at && (
          <div className="transition-[left,top] duration-500 ease-out motion-reduce:transition-none" style={{ position: "absolute", left: pct(at[0], SHOT_W), top: pct(at[1], SHOT_H) }}>
            {click && <span className="motion-safe:animate-ping" style={{ position: "absolute", left: -13, top: -13, width: 26, height: 26, borderRadius: "50%", background: COLOR.amber, opacity: 0.5 }} />}
            <MousePointer2 size={24} fill="#111" color="#fff" strokeWidth={1.5} style={{ position: "relative" }} />
          </div>
        )}
      </div>
    </div>
  );
}
