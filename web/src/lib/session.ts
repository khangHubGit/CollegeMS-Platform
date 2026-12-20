import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Role = "admin" | "lecturer" | "student";
export type Session = {
  userId: string;
  memberId: string;
  role: Role;
  code: string;
  fullName: string;
  email: string | null;
  mustChangePassword: boolean;
  institution: { id: string; name: string; slug: string; isSandbox: boolean; expiresAt: string | null };
};

/** The signed-in member (or the persona a demo visitor acts as). Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const sb = await supabaseServer();
  // getClaims verifies the session token locally (no round trip to Supabase Auth).
  const { data: auth } = await sb.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return null;
  const { data } = await sb.rpc("whoami").maybeSingle();
  const w = data as null | {
    member_id: string; role: Role; code: string; full_name: string; email: string | null; must_change_password: boolean;
    institution_id: string; institution_name: string; slug: string; is_sandbox: boolean; expires_at: string | null;
  };
  if (!w) return null;
  return {
    userId, memberId: w.member_id, role: w.role, code: w.code, fullName: w.full_name, email: w.email,
    mustChangePassword: w.must_change_password,
    institution: { id: w.institution_id, name: w.institution_name, slug: w.slug, isSandbox: w.is_sandbox, expiresAt: w.expires_at },
  };
});

export async function requireSession(roles?: Role[]): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.mustChangePassword) redirect("/account/password");
  if (roles && !roles.includes(s.role)) redirect("/app");
  return s;
}
