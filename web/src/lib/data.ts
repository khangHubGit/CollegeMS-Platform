import "server-only";
import { supabaseServer } from "./supabase/server";

export type TermCourse = {
  id: string; code: string; name: string; description: string | null; credits: number; fee_per_credit: number; fee: number;
  capacity: number; day_of_week: number; period_start: number; period_end: number; room: string | null;
  grade_status: "draft" | "submitted" | "published"; lecturer_id: string | null; lecturer_code: string | null;
  lecturer_name: string | null; enrolled: number; my_enrollment_id: string | null; my_status: "enrolled" | "dropped" | null; i_teach: boolean;
};

export async function termCourses(termId: string) {
  const sb = await supabaseServer();
  const { data } = await sb.rpc("term_courses", { p_term: termId });
  return (data ?? []) as TermCourse[];
}

export type Result = {
  enrollment_id: string; course_id: string; term_id: string; course_code: string; course_name: string; credits: number;
  fee_snapshot: number; status: "enrolled" | "dropped"; grade_status: TermCourse["grade_status"]; mark: number | null;
  letter: string | null; grade_point: number | null; lecturer_name: string | null; reviewed: boolean;
};

export async function myResults() {
  const sb = await supabaseServer();
  const { data } = await sb.rpc("my_results");
  return (data ?? []) as Result[];
}

export type Balance = { student_id: string; student_code: string; student_name: string; due: number; paid: number; balance: number; overdue: boolean };

export async function balances(termId: string) {
  const sb = await supabaseServer();
  const { data } = await sb.rpc("tuition_balances", { p_term: termId });
  return (data ?? []) as Balance[];
}
