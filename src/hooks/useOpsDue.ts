import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

// What needs doing now and soon, from the database's ops_due() planner (see docs/WORKFLOWS.md).

export type DueJob = { kind: string; cohort_id: string | null; term: string | null; title: string; detail: string; when_on: string; urgency: "now" | "soon" };

export function useOpsDue() {
  const [jobs, setJobs] = useState<DueJob[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const { data, error } = await supabase.rpc("ops_due");
    setJobs((data as DueJob[]) ?? []);
    setError(error?.message ?? null);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  async function markDone(job: DueJob) {
    const { error } = await supabase.rpc("mark_ops_done", { p_kind: job.kind, p_cohort_id: job.cohort_id ?? "", p_term: job.term ?? "" });
    if (error) setError(error.message);
    await reload();
  }

  return { jobs, error, reload, markDone };
}
