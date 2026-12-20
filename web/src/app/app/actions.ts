"use server";

import { revalidatePath } from "next/cache";
import { callRule, num, str } from "@/lib/act";
import { getDict } from "@/lib/i18n";
import { ruleMessage } from "@/lib/errors";
import { loginEmail } from "@/lib/login";
import type { ActionResult } from "@/lib/result";
import { requireSession } from "@/lib/session";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

// Every action runs as the signed-in member. The SQL functions check the role and the
// business rules again, so these wrappers only translate the outcome.

type A = (prev: ActionResult, f: FormData) => Promise<ActionResult>;

// ---- Student ---------------------------------------------------------------
export const enroll: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("enroll", { p_course: str(f, "course") }, `${t.student.enrolledOk} ${str(f, "code")}.`);
};
export const dropEnrollment: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("drop_enrollment", { p_enrollment: str(f, "enrollment") }, `${t.student.dropOk} ${str(f, "code")}.`);
};
export const submitReview: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("submit_review", { p_enrollment: str(f, "enrollment"), p_rating: num(f, "rating"), p_comment: str(f, "comment") }, t.student.reviewOk);
};
export const reportIncident: A = async (_, f) => {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("report_incident", {
    p_course: str(f, "course") || null, p_category: str(f, "category"), p_detail: str(f, "detail"),
  });
  if (error) return { error: ruleMessage(t, error) ?? "" };
  revalidatePath("/app", "layout");
  return { ok: `${t.student.reported}: ${data}` };
};

// ---- Lecturer --------------------------------------------------------------
export const claimCourse: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("claim_course", { p_course: str(f, "course") }, `${t.lecturer.claimed} ${str(f, "code")}.`);
};
export const releaseCourse: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("release_course", { p_course: str(f, "course") }, `${t.lecturer.released} ${str(f, "code")}.`);
};
export const saveMarks: A = async (_, f) => {
  const { t } = await getDict();
  const marks = [...f.entries()]
    .filter(([k]) => k.startsWith("mark:"))
    .map(([k, v]) => ({ enrollment_id: k.slice(5), mark: String(v).trim() === "" ? null : Number(String(v).replace(",", ".")) }));
  if (marks.some((m) => m.mark !== null && Number.isNaN(m.mark))) return { error: t.errors["BR-12"] };
  const course = str(f, "course");
  const res = await callRule("save_marks", { p_course: course, p_marks: marks }, t.common.saved);
  if (res?.error || f.get("intent") !== "submit") return res;
  return callRule("submit_grades", { p_course: course }, t.lecturer.submitted);
};
export const requestGradeChange: A = async (_, f) => {
  const { t } = await getDict();
  const m = Number(str(f, "mark").replace(",", "."));
  if (Number.isNaN(m)) return { error: t.errors["BR-12"] };
  return callRule("request_grade_change", { p_enrollment: str(f, "enrollment"), p_new_mark: m, p_reason: str(f, "reason") }, t.lecturer.requestSent);
};

// ---- Admin -----------------------------------------------------------------
export const publishGrades: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("publish_grades", { p_course: str(f, "course") }, t.admin.published);
};
export const returnGrades: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("return_grades", { p_course: str(f, "course") }, t.common.done);
};
export const assignLecturer: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("admin_assign", { p_course: str(f, "course"), p_lecturer: str(f, "lecturer") || null }, t.common.saved);
};
export const adminEnroll: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("admin_enroll", { p_student: str(f, "student"), p_course: str(f, "course") }, t.common.done);
};
export const adminDrop: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("admin_drop", { p_enrollment: str(f, "enrollment") }, t.common.done);
};
export const decideRequest: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("decide_grade_change", { p_request: str(f, "request"), p_approve: f.get("decision") === "approve", p_note: str(f, "note") }, t.common.done);
};
export const updateIncident: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("update_incident", { p_incident: str(f, "incident"), p_status: str(f, "status"), p_reply: str(f, "reply") }, t.common.saved);
};
export const recordPayment: A = async (_, f) => {
  const { t } = await getDict();
  const method = str(f, "method");
  let amount = Math.round(Number(str(f, "amount").replace(/[.,\s]/g, "")));
  if (method === "refund" && amount > 0) amount = -amount;
  return callRule("record_payment", { p_student: str(f, "student"), p_term: str(f, "term"), p_amount: amount, p_method: method, p_note: str(f, "note") }, t.common.saved);
};
export const setMemberStatus: A = async (_, f) => {
  const { t } = await getDict();
  return callRule("admin_set_member_status", { p_member: str(f, "member"), p_status: str(f, "status") }, t.common.saved);
};
export const createPerson: A = async (_, f) => {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const role = str(f, "role");
  const p = Object.fromEntries(["full_name", "email", "phone", "gender", "birth_date", "address", "cohort", "title", "department"].map((k) => [k, str(f, k)]));
  const { data, error } = await sb.rpc("admin_create_person", { p_role: role, p });
  if (error) return { error: humanError(t, error) };
  revalidatePath("/app", "layout");
  const { data: m } = await sb.from("members").select("code").eq("id", data as string).single();
  return { ok: `${t.admin.created} ${m?.code ?? ""}.` };
};
export const updatePerson: A = async (_, f) => {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const id = str(f, "member");
  const role = str(f, "role");
  const nul = (k: string) => str(f, k) || null;
  let { error } = await sb.from("members").update({ full_name: str(f, "full_name"), email: nul("email"), phone: nul("phone"), gender: nul("gender") }).eq("id", id);
  if (!error && role === "student") {
    ({ error } = await sb.from("students").update({ birth_date: nul("birth_date"), address: nul("address"), cohort: nul("cohort") }).eq("member_id", id));
  }
  if (!error && role === "lecturer") {
    ({ error } = await sb.from("lecturers").update({ title: nul("title"), department: nul("department"), birth_date: nul("birth_date"), address: nul("address") }).eq("member_id", id));
  }
  if (error) return { error: humanError(t, error) };
  revalidatePath("/app", "layout");
  return { ok: t.common.saved };
};

// BR-03: a sign-in for a lecturer or student, with a temporary password shown once.
export const issueLogin: A = async (_, f) => {
  const { t } = await getDict();
  const s = await requireSession(["admin"]);
  if (s.institution.isSandbox) return { error: t.admin.demoNoLogin };
  const sb = await supabaseServer();
  const { data: m } = await sb.from("members").select("id, code, auth_user_id, institution_id").eq("id", str(f, "member")).single();
  if (!m || m.institution_id !== s.institution.id) return { error: t.errors.NOT_FOUND };
  const temp = tempPassword();
  const admin = supabaseAdmin();
  if (m.auth_user_id) {
    const { error } = await admin.auth.admin.updateUserById(m.auth_user_id, { password: temp });
    if (error) return { error: t.errors.unknown.replace("{d}", error.message) };
  } else {
    const { data, error } = await admin.auth.admin.createUser({ email: loginEmail(s.institution.slug, m.code), password: temp, email_confirm: true });
    if (error || !data.user) return { error: t.errors.unknown.replace("{d}", error?.message ?? "") };
    await admin.rpc("link_login", { p_member: m.id, p_user: data.user.id });
  }
  await admin.from("members").update({ must_change_password: true }).eq("id", m.id);
  revalidatePath("/app", "layout");
  return { ok: `${t.admin.loginInfo} “${s.institution.slug}”, ${m.code}.`, secret: temp };
};

// ---- Terms and courses (admin; RLS allows admins to write these tables) -------
export const saveTerm: A = async (_, f) => {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const row = {
    code: str(f, "code"), name: str(f, "name"), starts_on: str(f, "starts_on"), ends_on: str(f, "ends_on"),
    enroll_opens_at: new Date(`${str(f, "enroll_opens_at")}T00:00:00+07:00`).toISOString(),
    enroll_closes_at: new Date(`${str(f, "enroll_closes_at")}T23:59:59+07:00`).toISOString(),
    fee_due_on: str(f, "fee_due_on"), credit_cap: num(f, "credit_cap"),
  };
  const id = str(f, "id");
  const { error } = id ? await sb.from("terms").update(row).eq("id", id) : await sb.from("terms").insert(row);
  if (error) return { error: humanError(t, error) };
  revalidatePath("/app", "layout");
  return { ok: t.common.saved };
};
export const saveCourse: A = async (_, f) => {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const row = {
    code: str(f, "code").toUpperCase(), name: str(f, "name"), description: str(f, "description") || null,
    credits: num(f, "credits"), fee_per_credit: num(f, "fee_per_credit"), capacity: num(f, "capacity"),
    day_of_week: num(f, "day_of_week"), period_start: num(f, "period_start"), period_end: num(f, "period_end"), room: str(f, "room") || null,
  };
  const id = str(f, "id");
  const { error } = id ? await sb.from("courses").update(row).eq("id", id) : await sb.from("courses").insert({ ...row, term_id: str(f, "term") });
  if (error) return { error: humanError(t, error) };
  revalidatePath("/app", "layout");
  return { ok: t.common.saved };
};

function humanError(t: Awaited<ReturnType<typeof getDict>>["t"], error: { message: string; details?: string | null; code?: string }) {
  if (error.code === "23505") return t.errors.unknown.replace("{d}", "duplicate code");
  if (error.code === "23514") return t.errors.unknown.replace("{d}", "invalid value");
  return ruleMessage(t, error) ?? error.message;
}

function tempPassword() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
