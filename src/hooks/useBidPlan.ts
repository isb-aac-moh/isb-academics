import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { cached, remember, takeEarly } from "../lib/queryCache";
import { pointsHeld } from "../lib/creditProgress";

export interface BidPlanEntry {
  id: string;
  user_id: string;
  course_id: string | null;
  term: string;
  planned_points: number;
  actual_points: number | null;
  is_backup: boolean;
}

// The points rules (total, minimum bid, reserve, credits needed) are per batch: see useCohort.

export const bidPlanKey = (userId: string) => `bid_plan:${userId}`;

export async function fetchBidPlan(userId: string) {
  const { data } = await supabase
    .from("bid_plan_entries")
    .select("*")
    .eq("user_id", userId)
    .order("term");
  return data;
}

export function useBidPlan(userId: string | undefined) {
  const hit = userId ? cached<BidPlanEntry[]>(bidPlanKey(userId)) : undefined;
  const [entries, setEntries] = useState<BidPlanEntry[]>(hit ?? []);
  const [loading, setLoading] = useState(!hit);

  const reload = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    const data = await takeEarly(bidPlanKey(userId), () => fetchBidPlan(userId));
    setEntries((data as BidPlanEntry[]) ?? []);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Keep the shared copy in step with every change, for the next page that asks.
  useEffect(() => {
    if (userId && !loading) remember(bidPlanKey(userId), entries);
  }, [userId, loading, entries]);

  async function addEntry(entry: { course_id: string | null; term: string; planned_points: number; is_backup: boolean }) {
    if (!userId) return;
    const alreadyExists = entries.some((e) => e.course_id === entry.course_id && e.term === entry.term);
    if (alreadyExists) return;
    const { data, error } = await supabase
      .from("bid_plan_entries")
      .insert({ ...entry, user_id: userId })
      .select("*")
      .single();
    if (!error && data) setEntries((prev) => [...prev, data as BidPlanEntry]);
  }

  async function removeEntry(id: string): Promise<boolean> {
    const { error } = await supabase.from("bid_plan_entries").delete().eq("id", id);
    if (!error) setEntries((prev) => prev.filter((e) => e.id !== id));
    return !error;
  }

  async function setBackup(id: string, isBackup: boolean): Promise<boolean> {
    const { data, error } = await supabase
      .from("bid_plan_entries")
      .update({ is_backup: isBackup })
      .eq("id", id)
      .select("*")
      .single();
    if (error || !data) return false;
    setEntries((prev) => prev.map((e) => (e.id === id ? (data as BidPlanEntry) : e)));
    return true;
  }

  // Marks a planned entry as reconciled against a real result — 0 means "didn't
  // get it" (a real winning bid is always >= the batch's minimum bid, so 0 is a safe
  // sentinel), a positive number is what was actually paid.
  async function resolveEntry(id: string, actualPoints: number) {
    const { data, error } = await supabase
      .from("bid_plan_entries")
      .update({ actual_points: actualPoints })
      .eq("id", id)
      .select("*")
      .single();
    if (!error && data) setEntries((prev) => prev.map((e) => (e.id === id ? (data as BidPlanEntry) : e)));
  }

  const pointsPlanned = pointsHeld(entries);

  return { entries, loading, addEntry, removeEntry, setBackup, resolveEntry, pointsPlanned };
}
