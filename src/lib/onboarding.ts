import type { StudentAcademicProfile, User } from "../types";

// Which first-sign-in questions a person still has to answer (see pages/Onboarding.tsx).

export type Step = "batch" | "background" | "goals";

export function onboardingSteps(user: Pick<User, "cohort_year">, profile: Pick<StudentAcademicProfile, "onboarded_at"> | null): Step[] {
  const steps: Step[] = [];
  if (user.cohort_year == null) steps.push("batch");
  if (!profile?.onboarded_at) steps.push("background", "goals");
  return steps;
}
