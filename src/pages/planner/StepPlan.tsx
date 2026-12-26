import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { usePostHog } from "@posthog/react";
import { Info } from "lucide-react";
import { COLOR, FONT } from "../../lib/theme";
import { REQUIRED_CREDITS_PER_AREA, creditsCountingToward, creditsInTerm, addsAsBackup, backupSwitch, isBlockWeek, pointsHeld, allCoursesForArea, isLiveNow, isBiddableTerm, BIDDABLE_TERM_ORDER } from "../../lib/creditProgress";
import ConcentrationChoice from "../../components/ConcentrationChoice";
import { relevanceTags } from "../../lib/relevance";
import type { StudentAcademicProfile, Course, GatingCoreCourse, Resource } from "../../types";
import type { BidPlanEntry } from "../../hooks/useBidPlan";
import { useCohort } from "../../hooks/useCohort";
import { useFaculty } from "../../hooks/useFaculty";
import { CourseDetailModal } from "../../components/CourseDetailModal";

const TERM_ORDER = BIDDABLE_TERM_ORDER;

interface Props {
  profile: StudentAcademicProfile;
  save: (updates: Partial<StudentAcademicProfile>) => void;
  courses: Course[];
  gatingCourses: GatingCoreCourse[];
  resources: Resource[];
  bidEntries: BidPlanEntry[];
  pointsAvailable: number;
  liveBiddingTerms: string[];
  termCreditLimits: Record<string, { min: number; max: number }>;
  onAdd: (courseId: string, term: string, points: number) => Promise<void>;
  onRemove: (id: string) => void;
  onSetBackup: (entry: BidPlanEntry, isBackup: boolean) => void;
}

export default function StepPlan({ profile, save, courses, gatingCourses, resources, bidEntries, pointsAvailable, liveBiddingTerms, termCreditLimits, onAdd, onRemove, onSetBackup }: Props) {
  const { byCourse: faculty } = useFaculty();
  // The course profile opens as a side panel over the planner (?course=CODE), the same
  // panel Course Resources uses. Only this component reads the URL; rows get a stable
  // callback instead, so opening the panel doesn't re-render all ~130 course rows.
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const posthog = usePostHog();
  const openCourse = courses.find((c) => c.code === params.get("course"));
  const panelFullScreen = params.get("view") === "full";
  function setPanel(code: string | null, fullScreen: boolean) {
    navigate({ search: code ? `?course=${encodeURIComponent(code)}${fullScreen ? "&view=full" : ""}` : "" });
  }
  function openProfile(code: string) {
    setPanel(code, false);
    posthog?.capture("course_profile_opened", { course_code: code, source: "planner" });
  }
  // Credits already planned per term, so the picker can block adding a course
  // that would push a term past the admin-set max (StepBudget only warns, doesn't block).
  const creditsByTerm = useMemo(
    () => Object.fromEntries(TERM_ORDER.map((term) => [term, creditsInTerm(term, bidEntries, courses)])),
    [bidEntries, courses],
  );
  const blockedConcentrations = useMemo(() => {
    const failed = new Set(profile.failed_gating_courses);
    return new Set(gatingCourses.filter((g) => failed.has(g.id)).map((g) => g.blocks_concentration));
  }, [profile, gatingCourses]);

  const areas: { name: string; kind: "concentration" | "specialization" }[] = [
    ...profile.target_concentrations.map((c) => ({ name: c, kind: "concentration" as const })),
    ...(profile.target_specialization && !["none", "undecided"].includes(profile.target_specialization)
      ? [{ name: profile.target_specialization, kind: "specialization" as const }]
      : []),
  ];

  // Courses outside every chosen area — the only way to browse/bid when a student
  // has no concentration or specialization, and still available as electives
  // alongside a chosen area for students who do.
  const chosenAreaNames = new Set(areas.map((a) => a.name));
  const generalCourses = courses
    .filter((c) => isBiddableTerm(c.term) && !c.is_core) // core courses (e.g. SUET) are never bid on
    .filter((c) => !c.concentration_areas.some((a) => chosenAreaNames.has(a)) && !c.industry_specializations.some((s) => chosenAreaNames.has(s)));

  return (
    <div className="space-y-10">
      <p style={{ fontFamily: FONT.serif, fontSize: 15, color: COLOR.ink2, lineHeight: 1.6 }}>
        {areas.length > 0
          ? "Here's where you stand."
          : "You haven't picked a concentration or specialization — browse general electives below, or go back a step to set a goal."}
      </p>
      {(liveBiddingTerms.some(isBlockWeek) || bidEntries.some((e) => e.is_backup)) && (
        <p style={{ fontFamily: FONT.sans, fontSize: 12.5, color: COLOR.ink2, lineHeight: 1.6, maxWidth: 720 }}>
          <strong>Block week backups:</strong> each block week takes one primary and one backup course. Registro considers the backup only if ASA cancels your primary or dissolves its waitlist; dropping the primary yourself doesn't trigger it. Here, a backup adds no credits and your budget holds only the higher of the two bids. <Link to="/registro-guide" style={{ color: COLOR.navy, fontWeight: 700, textDecoration: "underline" }}>See how to add both in Registro</Link>
        </p>
      )}
      {areas.map((area) => (
        <AreaCard
          key={area.name}
          area={area.name}
          kind={area.kind}
          blocked={area.kind === "concentration" && blockedConcentrations.has(area.name as never)}
          profile={profile}
          save={save}
          courses={courses}
          resources={resources}
          bidEntries={bidEntries}
          pointsAvailable={pointsAvailable}
          liveBiddingTerms={liveBiddingTerms}
          termCreditLimits={termCreditLimits}
          creditsByTerm={creditsByTerm}
          onOpenProfile={openProfile}
          onAdd={onAdd}
          onRemove={onRemove}
          onSetBackup={onSetBackup}
        />
      ))}
      <GeneralElectivesCard
        courses={generalCourses}
        profile={profile}
        save={save}
        resources={resources}
        bidEntries={bidEntries}
        pointsAvailable={pointsAvailable}
        liveBiddingTerms={liveBiddingTerms}
        termCreditLimits={termCreditLimits}
        creditsByTerm={creditsByTerm}
        onOpenProfile={openProfile}
        onAdd={onAdd}
        onRemove={onRemove}
        onSetBackup={onSetBackup}
      />
      {openCourse && (
        <CourseDetailModal
          key={openCourse.id}
          course={openCourse}
          resources={resources.filter((r) => r.course_id === openCourse.id)}
          facultyByCourse={faculty}
          fullScreen={panelFullScreen}
          onToggleFullScreen={() => setPanel(openCourse.code, !panelFullScreen)}
          onClose={() => setPanel(null, false)}
        />
      )}
    </div>
  );
}

function GeneralElectivesCard({
  courses, profile, save, resources, bidEntries, pointsAvailable, liveBiddingTerms, termCreditLimits, creditsByTerm, onOpenProfile, onAdd, onRemove, onSetBackup,
}: {
  onOpenProfile: (code: string) => void;
  courses: Course[]; profile: StudentAcademicProfile; save: (updates: Partial<StudentAcademicProfile>) => void;
  resources: Resource[]; bidEntries: BidPlanEntry[]; pointsAvailable: number; liveBiddingTerms: string[];
  termCreditLimits: Record<string, { min: number; max: number }>; creditsByTerm: Record<string, number>;
  onAdd: (courseId: string, term: string, points: number) => Promise<void>; onRemove: (id: string) => void; onSetBackup: (entry: BidPlanEntry, isBackup: boolean) => void;
}) {
  return (
    <div style={{ border: `1px solid ${COLOR.borderLight}`, borderRadius: 12, padding: "18px 20px", background: COLOR.surface }}>
      <div className="mb-4">
        <p style={{ fontSize: 16, fontWeight: 700, fontFamily: FONT.sans, color: COLOR.ink }}>General Electives</p>
        <p style={{ fontSize: 12.5, color: COLOR.ink3, fontFamily: FONT.sans, marginTop: 2 }}>
          Courses outside your concentration/specialization picks — still count toward your overall 18-credit requirement.
        </p>
      </div>

      <CourseListByTerm
        courses={courses}
        profile={profile}
        save={save}
        allCourses={courses}
        resources={resources}
        bidEntries={bidEntries}
        pointsAvailable={pointsAvailable}
        liveBiddingTerms={liveBiddingTerms}
        termCreditLimits={termCreditLimits}
        creditsByTerm={creditsByTerm}
        onOpenProfile={onOpenProfile}
        onAdd={onAdd}
        onRemove={onRemove}
        onSetBackup={onSetBackup}
      />

      {courses.length === 0 && (
        <p style={{ fontSize: 12.5, color: COLOR.ink3, fontFamily: FONT.sans }}>No general electives found in the catalog.</p>
      )}
    </div>
  );
}

function AreaCard({
  area, kind, blocked, profile, save, courses, resources, bidEntries, pointsAvailable, liveBiddingTerms, termCreditLimits, creditsByTerm, onOpenProfile, onAdd, onRemove, onSetBackup,
}: {
  area: string; kind: "concentration" | "specialization"; blocked: boolean; onOpenProfile: (code: string) => void;
  profile: StudentAcademicProfile; save: (updates: Partial<StudentAcademicProfile>) => void;
  courses: Course[]; resources: Resource[]; bidEntries: BidPlanEntry[]; pointsAvailable: number; liveBiddingTerms: string[];
  termCreditLimits: Record<string, { min: number; max: number }>; creditsByTerm: Record<string, number>;
  onAdd: (courseId: string, term: string, points: number) => Promise<void>; onRemove: (id: string) => void; onSetBackup: (entry: BidPlanEntry, isBackup: boolean) => void;
}) {
  const credits = creditsCountingToward(area as never, kind, profile, courses, bidEntries);
  const pct = Math.min(100, (credits / REQUIRED_CREDITS_PER_AREA) * 100);
  // Bidding only exists from Term 4 onward — Flexi Core (Term 2/3) is never bid on
  // (tracked separately in "Your Background") and core courses aren't electives.
  const all = allCoursesForArea(area as never, kind, courses).filter((c) => isBiddableTerm(c.term));

  return (
    <div style={{ border: `1px solid ${COLOR.borderLight}`, borderRadius: 12, padding: "18px 20px", background: COLOR.surface }}>
      <div className="flex items-center justify-between mb-2">
        <p style={{ fontSize: 16, fontWeight: 700, fontFamily: FONT.sans, color: COLOR.ink }}>{area}</p>
        <p style={{ fontSize: 12.5, color: COLOR.ink3, fontFamily: FONT.sans }}>{credits}/{REQUIRED_CREDITS_PER_AREA} credits</p>
      </div>
      <div style={{ height: 8, borderRadius: 4, background: COLOR.borderLight, overflow: "hidden", marginBottom: blocked ? 8 : 16 }}>
        <div style={{ height: "100%", width: `${pct}%`, background: blocked ? COLOR.red : COLOR.navyHero, borderRadius: 4 }} />
      </div>
      {blocked && (
        <p style={{ fontSize: 12.5, color: COLOR.red, fontFamily: FONT.sans, marginBottom: 16 }}>
          A failed core course has permanently closed this concentration off — no amount of electives here will fix it. Worth reconsidering this pick.
        </p>
      )}

      <CourseListByTerm
        courses={all}
        profile={profile}
        save={save}
        allCourses={courses}
        resources={resources}
        bidEntries={bidEntries}
        pointsAvailable={pointsAvailable}
        liveBiddingTerms={liveBiddingTerms}
        termCreditLimits={termCreditLimits}
        creditsByTerm={creditsByTerm}
        onOpenProfile={onOpenProfile}
        onAdd={onAdd}
        onRemove={onRemove}
        onSetBackup={onSetBackup}
      />

      {all.length === 0 && (
        <p style={{ fontSize: 12.5, color: COLOR.ink3, fontFamily: FONT.sans }}>No courses found for this area yet in the catalog.</p>
      )}
    </div>
  );
}

/**
 * Live-now courses (the current bidding round) always show, open. Everything else
 * is grouped into one toggle per term/block week, all closed — rather than a single
 * flat "N more courses" list.
 */
function CourseListByTerm({
  courses, profile, save, allCourses, resources, bidEntries, pointsAvailable, liveBiddingTerms, termCreditLimits, creditsByTerm, onOpenProfile, onAdd, onRemove, onSetBackup,
}: {
  onOpenProfile: (code: string) => void;
  courses: Course[]; profile: StudentAcademicProfile; save: (updates: Partial<StudentAcademicProfile>) => void;
  allCourses: Course[]; resources: Resource[]; bidEntries: BidPlanEntry[]; pointsAvailable: number; liveBiddingTerms: string[];
  termCreditLimits: Record<string, { min: number; max: number }>; creditsByTerm: Record<string, number>;
  onAdd: (courseId: string, term: string, points: number) => Promise<void>; onRemove: (id: string) => void; onSetBackup: (entry: BidPlanEntry, isBackup: boolean) => void;
}) {
  const liveNow = courses.filter((c) => isLiveNow(c.term, liveBiddingTerms));
  const laterTerms = TERM_ORDER.filter((term) => !isLiveNow(term, liveBiddingTerms) && courses.some((c) => c.term === term));

  function rowFor(c: Course) {
    // Whether a course is already in the plan is independent of which single concentration
    // it's currently credited toward — a cross-listed course stays "in your plan" on both
    // area cards so the picker to reassign it is always reachable, not just from the winning side.
    const entry = bidEntries.find((e) => e.course_id === c.id);
    const termEntries = bidEntries.filter((e) => e.term === c.term);
    const asBackup = addsAsBackup(c.term, bidEntries);
    // Only the higher of a block week's two bids is held, so what one already holds covers the other.
    const alreadyHeld = asBackup || termEntries.some((e) => e.is_backup) ? pointsHeld(termEntries) : 0;
    return (
      <CourseRow
        key={c.id}
        course={c}
        profile={profile}
        save={save}
        allCourses={allCourses}
        resources={resources}
        entry={entry}
        asBackup={asBackup}
        weekFull={asBackup && termEntries.length > 1}
        roleSwitch={entry ? backupSwitch(entry, bidEntries) : null}
        pointsAvailable={Math.max(0, pointsAvailable) + alreadyHeld}
        termLimit={termCreditLimits[c.term]}
        creditsInTerm={creditsByTerm[c.term] ?? 0}
        onOpenProfile={onOpenProfile}
        onAdd={(pts) => onAdd(c.id, c.term, pts)}
        onRemove={onRemove}
        onSetBackup={onSetBackup}
      />
    );
  }

  return (
    <>
      {liveNow.length > 0 && (
        <div className="mb-4">
          <p style={{ fontSize: 11, fontWeight: 700, color: COLOR.green, fontFamily: FONT.sans, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
            Live now — {liveBiddingTerms.join(" & ")} bidding
          </p>
          <div className="space-y-2">{liveNow.map(rowFor)}</div>
        </div>
      )}

      {laterTerms.map((term) => {
        const termCourses = courses.filter((c) => c.term === term);
        return (
          <details key={term} className="mb-2">
            <summary style={{ fontSize: 12, fontWeight: 600, color: COLOR.ink3, fontFamily: FONT.sans, cursor: "pointer" }}>
              {term} · {termCourses.length} course{termCourses.length > 1 ? "s" : ""}
            </summary>
            <div className="space-y-2 mt-2">{termCourses.map(rowFor)}</div>
          </details>
        );
      })}
    </>
  );
}

function CourseRow({
  course, profile, save, allCourses, resources, entry, asBackup, weekFull, roleSwitch, pointsAvailable, termLimit, creditsInTerm, onOpenProfile, onAdd, onRemove, onSetBackup,
}: {
  onOpenProfile: (code: string) => void;
  course: Course; profile: StudentAcademicProfile; save: (updates: Partial<StudentAcademicProfile>) => void;
  allCourses: Course[]; resources: Resource[]; entry?: BidPlanEntry; asBackup: boolean; weekFull: boolean; roleSwitch: "primary" | "backup" | null; pointsAvailable: number;
  termLimit?: { min: number; max: number }; creditsInTerm: number;
  onAdd: (points: number) => Promise<void>; onRemove: (id: string) => void; onSetBackup: (entry: BidPlanEntry, isBackup: boolean) => void;
}) {
  // Already loaded by the Planner before this step renders, so this reads the cached batch.
  const { minBid, totalBidPoints } = useCohort().cohort ?? { minBid: 0, totalBidPoints: 0 };
  const [points, setPoints] = useState(minBid);
  const [submitting, setSubmitting] = useState(false);
  const belowMin = points < minBid;
  const exceedsBudget = points > pointsAvailable;
  const exceedsTermLimit = !asBackup && termLimit !== undefined && creditsInTerm + Number(course.credits) > termLimit.max;
  const cannotAdd = belowMin || exceedsBudget || exceedsTermLimit || weekFull || submitting;
  async function handleAdd() {
    setSubmitting(true);
    try {
      await onAdd(points);
    } finally {
      setSubmitting(false);
    }
  }
  // Cross-listed across several concentrations — FAQ Q45: only one counts, student's
  // choice. ConcentrationChoice owns the concentration side of the tag row (it shows
  // the areas as pickable chips), so the static tags drop to specializations only
  // rather than listing the same areas twice.
  const isCrossListed = course.concentration_areas.length > 1;
  const areaTags = isCrossListed
    ? course.industry_specializations
    : [...course.concentration_areas, ...course.industry_specializations];
  const softTags = relevanceTags(course, profile, allCourses);
  const outlines = resources.filter((r) => r.course_id === course.id && r.resource_type === "Course Outline");

  return (
    <div style={{ padding: "10px 14px", borderRadius: 9, background: COLOR.bgSoft }}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div style={{ minWidth: 0, flex: 1 }}>
          <button
            onClick={() => onOpenProfile(course.code)}
            title="Open the course profile: professors, outline"
            className="flex items-center gap-2 flex-wrap"
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}
          >
            <span style={{ fontSize: 13.5, fontWeight: 600, fontFamily: FONT.sans, color: COLOR.ink, textDecoration: "underline", textDecorationColor: COLOR.border, textUnderlineOffset: 3 }}>{course.name}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 11, fontWeight: 700, color: COLOR.navyHero, fontFamily: FONT.sans }}>
              <Info size={12} /> Profile
            </span>
          </button>
          <p style={{ fontSize: 11.5, color: COLOR.ink3, fontFamily: FONT.sans }}>
            {course.professor} · {course.term} · {course.credits}cr
            {course.overview_video_url && (
              <>
                {" · "}
                <a href={course.overview_video_url} target="_blank" rel="noopener noreferrer" style={{ color: COLOR.navyHero, fontWeight: 700, textDecoration: "underline" }}>
                  Overview video ↗
                </a>
              </>
            )}
            {outlines.map((o, i) => (
              <span key={o.id}>
                {" · "}
                <a href={o.url} target="_blank" rel="noopener noreferrer" style={{ color: COLOR.navyHero, fontWeight: 700, textDecoration: "underline" }}>
                  Course outline{outlines.length > 1 ? ` ${i + 1}` : ""} ↗
                </a>
              </span>
            ))}
          </p>
        </div>
        {entry ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <span style={{ fontSize: 12, color: COLOR.green, fontWeight: 700, fontFamily: FONT.sans, whiteSpace: "nowrap" }}>✓ {entry.is_backup ? "Your backup" : "In your plan"}</span>
            {roleSwitch && (
              <button onClick={() => onSetBackup(entry, roleSwitch === "backup")} style={{ fontSize: 12, fontWeight: 700, color: COLOR.navyHero, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                Make {roleSwitch}
              </button>
            )}
            <button onClick={() => onRemove(entry.id)} style={{ fontSize: 12, color: COLOR.red, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
              Remove
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input
                type="number" min={minBid} value={points} onChange={(e) => setPoints(Number(e.target.value))}
                style={{ width: 64, padding: "5px 7px", borderRadius: 6, border: `1px solid ${COLOR.border}`, fontSize: 12, fontFamily: FONT.sans }}
              />
              <button
                onClick={handleAdd}
                disabled={cannotAdd}
                style={{
                  padding: "6px 11px", borderRadius: 7, border: "none", fontSize: 12, fontWeight: 700, fontFamily: FONT.sans,
                  background: cannotAdd ? COLOR.border : COLOR.navyHero,
                  color: cannotAdd ? COLOR.ink3 : "#fff",
                  cursor: cannotAdd ? "not-allowed" : "pointer",
                }}
              >
                {submitting ? "Adding…" : asBackup ? "Add as backup" : "Add"}
              </button>
            </div>
            {weekFull && (
              <p style={{ fontSize: 10.5, color: COLOR.red, fontFamily: FONT.sans, textAlign: "right", maxWidth: 160 }}>
                {course.term} already has two courses. The limit is one primary and one backup.
              </p>
            )}
            {!weekFull && belowMin && (
              <p style={{ fontSize: 10.5, color: COLOR.red, fontFamily: FONT.sans, textAlign: "right", maxWidth: 160 }}>
                The minimum bid is {minBid} points.
              </p>
            )}
            {!weekFull && !belowMin && exceedsBudget && (
              <p style={{ fontSize: 10.5, color: COLOR.red, fontFamily: FONT.sans, textAlign: "right", maxWidth: 160 }}>
                Only {pointsAvailable} pts left of your {totalBidPoints.toLocaleString()} budget — lower your bid to add this.
              </p>
            )}
            {!belowMin && !exceedsBudget && exceedsTermLimit && termLimit && (
              <p style={{ fontSize: 10.5, color: COLOR.red, fontFamily: FONT.sans, textAlign: "right", maxWidth: 160 }}>
                {course.term} is capped at {termLimit.max} credit{termLimit.max === 1 ? "" : "s"} — this would push you to {creditsInTerm + Number(course.credits)}.
              </p>
            )}
          </div>
        )}
      </div>
      {(areaTags.length > 0 || softTags.length > 0) && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {areaTags.map((t) => (
            <span key={t} style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 6, background: COLOR.navyTint, color: COLOR.navyHero, fontFamily: FONT.sans }}>
              Counts toward {t}
            </span>
          ))}
          {softTags.map((t) => (
            <span key={t} style={{ fontSize: 10.5, fontWeight: 600, padding: "2px 8px", borderRadius: 6, background: COLOR.amberTint, color: "#8B5E00", fontFamily: FONT.sans }}>
              {t}
            </span>
          ))}
        </div>
      )}
      <ConcentrationChoice course={course} profile={profile} save={save} />
    </div>
  );
}
