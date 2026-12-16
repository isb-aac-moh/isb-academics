import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { invalidate } from "../lib/queryCache";
import type { CohortTerm } from "../lib/cohort";

// Admin view of every batch (cohorts + cohort_terms), for the Batches, Term setup and Import tabs
// and the batch picker at the top of Admin. Students read only their own batch, through useCohort.

export interface Batch {
  id: string;
  name: string;
  class_year: number;
  campus: string;
  total_bid_points: number;
  min_bid: number;
  reserve_per_credit: number;
  elective_credits_required: number;
  live_bidding_terms: string[];
  term_credit_limits: Record<string, { min: number; max: number }>;
  is_active: boolean;
  auto_live_round: boolean; // a daily job opens and closes the live round from the terms' bidding dates
  terms: CohortTerm[];
}

type TermRow = CohortTerm & { cohort_id: string };

export function useBatches() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [b, t] = await Promise.all([
      supabase.from("cohorts").select("*").order("class_year").order("campus"),
      supabase.from("cohort_terms").select("*").order("starts_on"),
    ]);
    const terms = (t.data as TermRow[]) ?? [];
    setBatches(((b.data as Omit<Batch, "terms">[]) ?? []).map((row) => ({
      ...row,
      elective_credits_required: Number(row.elective_credits_required),
      terms: terms.filter((x) => x.cohort_id === row.id),
    })));
    setError(b.error?.message ?? t.error?.message ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Students' own cached copy of their batch must not outlive an admin edit made in this tab.
  function afterWrite() {
    invalidate("cohort");
    return reload();
  }

  async function saveBatch(id: string, updates: Partial<Omit<Batch, "id" | "terms">>) {
    const { error } = await supabase.from("cohorts").update({ ...updates, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return error.message;
    await afterWrite();
    return null;
  }

  async function saveTerms(id: string, terms: CohortTerm[]) {
    const { error } = await supabase
      .from("cohort_terms")
      .upsert(terms.map((t) => ({ ...t, cohort_id: id, bidding_opens_on: t.bidding_opens_on || null, bidding_closes_on: t.bidding_closes_on || null })), { onConflict: "cohort_id,term" });
    if (error) return error.message;
    await afterWrite();
    return null;
  }

  async function createBatch(p: { name: string; classYear: number; campus: string; sourceId: string; copyCourses: boolean }) {
    const { data, error } = await supabase.rpc("create_cohort", {
      p_name: p.name, p_class_year: p.classYear, p_campus: p.campus, p_source_cohort: p.sourceId, p_copy_courses: p.copyCourses,
    });
    if (error) return { id: null, error: error.message };
    await afterWrite();
    return { id: data as string, error: null };
  }

  return { batches, loading, error, reload, saveBatch, saveTerms, createBatch };
}

const PICK_KEY = "admin-batch";

/** Which batch the Admin tabs are working on: the last one picked on this browser, else the admin's own. */
export function pickInitialBatch(batches: Batch[], ownId: string | undefined): string | undefined {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(PICK_KEY);
  } catch {
    // Storage blocked: fall back to the admin's own batch.
  }
  return batches.find((b) => b.id === saved)?.id ?? ownId ?? batches.at(-1)?.id;
}

export function rememberBatch(id: string) {
  try {
    localStorage.setItem(PICK_KEY, id);
  } catch {
    // Not remembered across visits; the pick still applies now.
  }
}
