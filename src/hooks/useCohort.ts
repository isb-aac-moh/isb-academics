import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { cached, fetchShared } from "../lib/queryCache";
import { DEFAULT_TERM_CREDIT_LIMITS } from "../lib/creditProgress";
import type { Cohort, CohortTerm } from "../lib/cohort";

// The signed-in student's batch: term dates, points rules, live bidding round and term credit
// limits. The my_cohort() database function matches users.cohort_year and users.campus to a
// cohorts row. null means no batch matches, and pages say so instead of guessing.

type CohortRow = {
  id: string; name: string;
  total_bid_points: number; min_bid: number; reserve_per_credit: number; elective_credits_required: number | string;
  live_bidding_terms: string[]; term_credit_limits: Record<string, { min: number; max: number }>;
  terms: CohortTerm[];
};

const KEY = "cohort";

export function loadCohort(force = false) {
  return fetchShared<Cohort | null>(KEY, async () => {
    const { data, error } = await supabase.rpc("my_cohort");
    if (error) throw error;
    const row = data as CohortRow | null;
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      totalBidPoints: row.total_bid_points,
      minBid: row.min_bid,
      reservePerCredit: row.reserve_per_credit,
      // numeric in Postgres; PostgREST can send it as a string.
      electiveCreditsRequired: Number(row.elective_credits_required),
      liveBiddingTerms: row.live_bidding_terms ?? [],
      // Merged over the defaults so a term missing from the stored value still has a sane limit.
      termCreditLimits: { ...DEFAULT_TERM_CREDIT_LIMITS, ...(row.term_credit_limits ?? {}) },
      terms: row.terms ?? [],
    };
  }, force);
}

export function useCohort() {
  const hit = cached<Cohort | null>(KEY);
  const [cohort, setCohort] = useState<Cohort | null>(hit ?? null);
  const [loading, setLoading] = useState(hit === undefined);

  const reload = useCallback(async (force = true) => {
    try {
      setCohort(await loadCohort(force));
    } catch (e) {
      console.error("[useCohort] load failed:", e);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    reload(false);
  }, [reload]);

  return { cohort, loading };
}
