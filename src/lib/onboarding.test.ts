import { describe, expect, it } from "vitest";
import { onboardingSteps } from "./onboarding";

describe("onboarding steps", () => {
  it("asks a brand-new account everything", () => {
    expect(onboardingSteps({ cohort_year: null }, null)).toEqual(["batch", "background", "goals", "sharing"]);
  });
  it("asks an existing student only the question they haven't answered", () => {
    expect(onboardingSteps({ cohort_year: 2027 }, { onboarded_at: "2026-12-16", share_bid_results: null })).toEqual(["sharing"]);
  });
  it("asks nothing once everything is answered, whatever the answer", () => {
    expect(onboardingSteps({ cohort_year: 2027 }, { onboarded_at: "2026-12-16", share_bid_results: false })).toEqual([]);
  });
  it("asks for a batch again if an admin cleared it, without repeating setup", () => {
    expect(onboardingSteps({ cohort_year: null }, { onboarded_at: "2026-12-16", share_bid_results: true })).toEqual(["batch"]);
  });
});
