import { describe, expect, it } from "vitest";
import { onboardingSteps } from "./onboarding";

describe("onboarding steps", () => {
  it("asks a brand-new account everything", () => {
    expect(onboardingSteps({ cohort_year: null }, null)).toEqual(["batch", "background", "goals"]);
  });
  it("asks an existing student nothing", () => {
    expect(onboardingSteps({ cohort_year: 2027 }, { onboarded_at: "2026-12-16" })).toEqual([]);
  });
  it("asks for a batch again if an admin cleared it, without repeating setup", () => {
    expect(onboardingSteps({ cohort_year: null }, { onboarded_at: "2026-12-16" })).toEqual(["batch"]);
  });
});
