import "server-only";
import { supabaseServer } from "./supabase/server";

export type Term = {
  id: string; code: string; name: string; starts_on: string; ends_on: string;
  enroll_opens_at: string; enroll_closes_at: string; fee_due_on: string; credit_cap: number;
};

/** All terms, newest first, plus the one to show: ?term= if valid, else the current one. */
export async function getTerms(wanted?: string) {
  const sb = await supabaseServer();
  const { data } = await sb.from("terms").select("*").order("starts_on", { ascending: false });
  const terms = (data ?? []) as Term[];
  const today = new Date().toISOString().slice(0, 10);
  const current =
    terms.find((t) => t.id === wanted) ??
    terms.find((t) => t.starts_on <= today && today <= t.ends_on) ??
    terms.find((t) => new Date(t.enroll_opens_at) <= new Date() && new Date() <= new Date(t.enroll_closes_at)) ??
    terms[0] ?? null;
  return { terms, term: current };
}

export function windowOpen(t: Term) {
  const now = new Date();
  return new Date(t.enroll_opens_at) <= now && now <= new Date(t.enroll_closes_at);
}
