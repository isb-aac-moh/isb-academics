/**
 * Bidding Planner — a guided, step-by-step counselor flow, not a form dump.
 * Never recommends what to bid; it shows credit progress against a student's
 * own stated goals and what's currently live to bid on, so the decision stays theirs.
 */
import { useParams, useNavigate, Navigate, useOutletContext } from "react-router-dom";
import { usePostHog } from "@posthog/react";
import { COLOR, FONT } from "../lib/theme";
import { PageSkeleton } from "../components/Skeleton";
import { useCourses } from "../hooks/useCourses";
import { useResources } from "../hooks/useResources";
import { useAcademicProfile } from "../hooks/useAcademicProfile";
import { useCohort } from "../hooks/useCohort";
import NoCohortNotice from "../components/NoCohortNotice";
import { useBidPlan, type BidPlanEntry } from "../hooks/useBidPlan";
import { useCourseGradingProfiles } from "../hooks/useCourseGradingProfiles";
import { addsAsBackup, computeBidBudget, totalElectiveCreditsSecured } from "../lib/creditProgress";
import type { User } from "../types";
import StepBackground from "./planner/StepBackground";
import StepGoals from "./planner/StepGoals";
import StepPlan from "./planner/StepPlan";
import StepGlance from "./planner/StepGlance";
import StepBudget from "./planner/StepBudget";

const STEPS = [
  { key: "background", label: "Your Background" },
  { key: "goals", label: "Your Goals" },
  { key: "plan", label: "Your Plan" },
  { key: "glance", label: "Your Term" },
  { key: "budget", label: "Bid Budget" },
] as const;

export default function BiddingPlanner() {
  const { user } = useOutletContext<{ user: User }>();
  const { step: stepKey } = useParams<{ step: string }>();
  const navigate = useNavigate();

  const { courses, gatingCourses, loading: coursesLoading } = useCourses();
  const { courses: allCourses, loading: allCoursesLoading } = useCourses(true); // names of dropped courses
  const { resources } = useResources();
  const { profile, saveError, save } = useAcademicProfile(user.id);
  const { entries, addEntry, removeEntry, setBackup, pointsPlanned } = useBidPlan(user.id);
  const { cohort, loading: cohortLoading } = useCohort();
  const { profiles: gradingProfiles } = useCourseGradingProfiles();

  const posthog = usePostHog();

  const step = STEPS.findIndex((s) => s.key === stepKey);
  if (step === -1) return <Navigate to="/planner/background" replace />;

  if (coursesLoading || allCoursesLoading || cohortLoading || !profile) {
    return <PageSkeleton variant="planner" />;
  }
  if (!cohort) return <NoCohortNotice />;
  const { liveBiddingTerms, termCreditLimits } = cohort;

  const creditsSecured = totalElectiveCreditsSecured(profile, courses, entries);
  const { reserved, exchangePointsUsed, pointsAvailable, remainingPoints } = computeBidBudget(profile, courses, entries, pointsPlanned, cohort);
  const overFullBudget = pointsAvailable < 0;
  const dippingIntoReserve = !overFullBudget && remainingPoints < 0;

  function goToStep(i: number) {
    posthog?.capture("planner_step_navigated", { step_key: STEPS[i].key, step_index: i });
    navigate(`/planner/${STEPS[i].key}`);
  }

  async function handleAddEntry(courseId: string, term: string, points: number): Promise<void> {
    const course = courses.find((c) => c.id === courseId);
    const is_backup = addsAsBackup(term, entries);
    posthog?.capture("bid_entry_added", { term, planned_points: points, course_code: course?.code, is_backup });
    await addEntry({ course_id: courseId, term, planned_points: points, is_backup });
  }

  async function handleSetBackup(entry: BidPlanEntry, isBackup: boolean) {
    const primary = entries.find((e) => e.term === entry.term && !e.is_backup);
    // The old backup moves first: the database allows one backup per block week.
    if (await setBackup(entry.id, isBackup) && !isBackup && primary) await setBackup(primary.id, true);
  }

  async function handleRemoveEntry(id: string) {
    posthog?.capture("bid_entry_removed", {});
    const removed = entries.find((e) => e.id === id);
    if (!(await removeEntry(id)) || !removed || removed.is_backup) return;
    // Never promoted automatically: in Registro, dropping the primary doesn't bring in the backup.
    const left = entries.filter((e) => e.id !== id && e.term === removed.term);
    if (left.length !== 1 || !left[0].is_backup) return;
    const name = courses.find((c) => c.id === left[0].course_id)?.name ?? "Your backup";
    if (window.confirm(`${name} is still your ${removed.term} backup. Make it your primary?\n\nOK makes it your primary. Cancel keeps it as a backup.`)) {
      await setBackup(left[0].id, false);
    }
  }

  return (
    <div className="min-h-screen pb-24" style={{ background: COLOR.bg }}>
      <header className="px-6 md:px-12 pt-10 pb-6">
        <h1 style={{ fontFamily: FONT.serif, fontSize: 26, fontWeight: 500, color: COLOR.ink }}>
          Bidding <em>Planner</em>
        </h1>

        {/* Step progress */}
        <div className="flex items-center gap-2 mt-6 flex-wrap">
          {STEPS.map((s, i) => (
            <button
              key={s.key}
              onClick={() => goToStep(i)}
              style={{
                display: "flex", alignItems: "center", gap: 8, padding: "7px 14px", borderRadius: 20,
                border: "none", cursor: "pointer", fontFamily: FONT.sans, fontSize: 12.5, fontWeight: 700,
                background: i === step ? COLOR.navyHero : i < step ? COLOR.navyTint : COLOR.bgSoft,
                color: i === step ? "#fff" : i < step ? COLOR.navyHero : COLOR.ink3,
              }}
            >
              <span style={{
                width: 18, height: 18, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 10, background: i === step ? "rgba(255,255,255,0.25)" : i < step ? COLOR.navyHero : COLOR.border,
                color: i === step ? "#fff" : i < step ? "#fff" : COLOR.ink3,
              }}>
                {i + 1}
              </span>
              {s.label}
            </button>
          ))}
        </div>

        {/* Lean journey summary — elective credits + bid points, always visible */}
        <div className="flex flex-wrap gap-3 mt-6">
          <SummaryTile label="Elective credits" value={`${creditsSecured}/${cohort.electiveCreditsRequired}`} />
          <SummaryTile label="Bid points remaining" value={String(pointsAvailable)} warn={overFullBudget} />
        </div>
        <p style={{ fontSize: 11.5, color: COLOR.ink3, fontFamily: FONT.sans, marginTop: 8, maxWidth: 520, lineHeight: 1.5 }}>
          Out of your full 4,500-point budget. ISB also asks you to hold back 100 points per elective credit you still need ({reserved} pts right now) so you don't run out before hitting your 18-credit requirement — you can bid past that, you'll just be warned.
        </p>
        {dippingIntoReserve && (
          <div style={{
            marginTop: 8, padding: "10px 14px", borderRadius: 9, background: COLOR.redTint,
            color: COLOR.red, fontFamily: FONT.sans, fontSize: 12.5, fontWeight: 600, maxWidth: 520,
          }}>
            You're {Math.abs(remainingPoints)} points into the reserve ISB holds back for your remaining required credits. Still allowed — but you may fall short of your 18-credit requirement later.
          </div>
        )}
        {saveError && (
          <div style={{
            marginTop: 8, padding: "10px 14px", borderRadius: 9, background: COLOR.redTint,
            color: COLOR.red, fontFamily: FONT.sans, fontSize: 12.5, fontWeight: 600, maxWidth: 520,
          }}>
            {saveError}
          </div>
        )}
      </header>

      <main className="px-6 md:px-12 pb-32 md:pb-0" style={{ maxWidth: 1600 }}>
        {step === 0 && <StepBackground profile={profile} save={save} gatingCourses={gatingCourses} courses={courses} />}
        {step === 1 && <StepGoals profile={profile} save={save} gatingCourses={gatingCourses} />}
        {step === 2 && (
          <StepPlan
            profile={profile}
            save={save}
            courses={courses}
            gatingCourses={gatingCourses}
            resources={resources}
            bidEntries={entries}
            pointsAvailable={pointsAvailable}
            liveBiddingTerms={liveBiddingTerms}
            termCreditLimits={termCreditLimits}
            onAdd={handleAddEntry}
            onRemove={handleRemoveEntry}
            onSetBackup={handleSetBackup}
          />
        )}
        {step === 3 && <StepGlance courses={courses} bidEntries={entries} gradingProfiles={gradingProfiles} liveBiddingTerms={liveBiddingTerms} />}
        {step === 4 && (
          <StepBudget
            profile={profile}
            save={save}
            entries={entries}
            courses={courses}
            allCourses={allCourses}
            pointsPlanned={pointsPlanned}
            reserved={reserved}
            exchangePointsUsed={exchangePointsUsed}
            totalBidPoints={cohort.totalBidPoints}
            termCreditLimits={termCreditLimits}
            onRemove={handleRemoveEntry}
          />
        )}

        {/* Nav buttons — desktop keeps the original in-flow row at the end of the step content */}
        <div className="hidden md:flex justify-between mt-12 pb-8">
          <button
            onClick={() => goToStep(Math.max(0, step - 1))}
            disabled={step === 0}
            style={{
              padding: "10px 20px", borderRadius: 9, border: `1px solid ${COLOR.border}`, background: COLOR.surface,
              color: COLOR.ink2, fontFamily: FONT.sans, fontSize: 13, fontWeight: 600, cursor: step === 0 ? "default" : "pointer",
              opacity: step === 0 ? 0.4 : 1,
            }}
          >
            Back
          </button>
          {step < STEPS.length - 1 && (
            <button
              onClick={() => goToStep(Math.min(STEPS.length - 1, step + 1))}
              style={{ padding: "10px 22px", borderRadius: 9, border: "none", background: COLOR.navyHero, color: "#fff", fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
            >
              Continue
            </button>
          )}
        </div>

        {/* Mobile: pinned above the app's bottom nav, so Back/Continue never need a scroll to reach */}
        <div
          className="md:hidden fixed inset-x-0 z-30 flex justify-between items-center px-6 py-3"
          style={{
            bottom: "calc(3.25rem + env(safe-area-inset-bottom))",
            background: COLOR.surface,
            borderTop: `1px solid ${COLOR.border}`,
            boxShadow: "0 -4px 14px -8px rgba(30,46,122,0.15)",
          }}
        >
          <button
            onClick={() => goToStep(Math.max(0, step - 1))}
            disabled={step === 0}
            style={{
              padding: "10px 20px", borderRadius: 9, border: `1px solid ${COLOR.border}`, background: COLOR.surface,
              color: COLOR.ink2, fontFamily: FONT.sans, fontSize: 13, fontWeight: 600, cursor: step === 0 ? "default" : "pointer",
              opacity: step === 0 ? 0.4 : 1,
            }}
          >
            Back
          </button>
          {step < STEPS.length - 1 && (
            <button
              onClick={() => goToStep(Math.min(STEPS.length - 1, step + 1))}
              style={{ padding: "10px 22px", borderRadius: 9, border: "none", background: COLOR.navyHero, color: "#fff", fontFamily: FONT.sans, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
            >
              Continue
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

function SummaryTile({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div style={{
      padding: "8px 14px", borderRadius: 9, background: warn ? COLOR.redTint : COLOR.navyTint,
      display: "flex", alignItems: "baseline", gap: 6,
    }}>
      <span style={{ fontSize: 15, fontWeight: 700, fontFamily: FONT.sans, color: warn ? COLOR.red : COLOR.navyHero }}>{value}</span>
      <span style={{ fontSize: 11.5, fontFamily: FONT.sans, color: warn ? COLOR.red : COLOR.navyHero, opacity: 0.8 }}>{label}</span>
    </div>
  );
}
