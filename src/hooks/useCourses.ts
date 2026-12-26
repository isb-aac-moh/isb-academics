import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { cached, fetchShared } from "../lib/queryCache";
import { loadCohort } from "./useCohort";
import type { Course, GatingCoreCourse } from "../types";

type CourseData = { courses: Course[]; gatingCourses: GatingCoreCourse[] };

/** One batch's courses. With no cohortId, the signed-in student's own batch (students never see
    another batch's courses). showAll=true includes disabled courses: for admin, and for naming a
    dropped course on a student's saved bid. */
export function loadCourses(showAll = false, cohortId?: string, force = false) {
  return fetchShared<CourseData>(`courses:${showAll}:${cohortId ?? "mine"}`, async () => {
    let query = supabase.from("courses").select("*").order("term").order("code");
    if (!showAll) query = query.eq("is_active", true);
    const [coursesRes, gatingRes, mine] = await Promise.all([
      query,
      supabase.from("gating_core_courses").select("*"),
      cohortId ? null : loadCohort().catch(() => null),
    ]);
    const batch = cohortId ?? mine?.id;
    return {
      courses: ((coursesRes.data as Course[]) ?? []).filter((c) => c.cohort_id === batch),
      gatingCourses: (gatingRes.data as GatingCoreCourse[]) ?? [],
    };
  }, force);
}

export function useCourses(showAll = false, cohortId?: string) {
  const hit = cached<CourseData>(`courses:${showAll}:${cohortId ?? "mine"}`);
  const [courses, setCourses] = useState<Course[]>(hit?.courses ?? []);
  const [gatingCourses, setGatingCourses] = useState<GatingCoreCourse[]>(hit?.gatingCourses ?? []);
  const [loading, setLoading] = useState(!hit);

  // Called with no argument by an admin after a save (forces a fresh read); the mount effect asks
  // for the shared copy and lets a request already in flight answer it.
  const reload = useCallback(async (force = true) => {
    const data = await loadCourses(showAll, cohortId, force);
    setCourses(data.courses);
    setGatingCourses(data.gatingCourses);
    setLoading(false);
  }, [showAll, cohortId]);

  useEffect(() => {
    reload(false);
  }, [reload]);

  return { courses, gatingCourses, loading, reload };
}
