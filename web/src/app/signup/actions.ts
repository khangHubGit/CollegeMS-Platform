"use server";

import { redirect } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { str } from "@/lib/act";
import type { ActionResult } from "@/lib/result";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

// Creates the founding admin with the service role (confirmed, so no email is sent: BR-03),
// then the institution, then signs them in.
export async function createInstitution(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { t } = await getDict();
  const name = str(f, "name");
  const slug = str(f, "slug").toLowerCase();
  const adminName = str(f, "admin_name");
  const email = str(f, "email").toLowerCase();
  const password = String(f.get("password") ?? "");
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) return { error: t.auth.slugHint };
  if (password.length < 8) return { error: t.auth.pwShort };
  if (name.length < 2 || adminName.length < 2) return { error: t.errors.unknown.replace("{d}", "name") };

  const admin = supabaseAdmin();
  const { data: taken } = await admin.from("institutions").select("id").eq("slug", slug).maybeSingle();
  if (taken) return { error: t.auth.slugTaken };
  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: adminName } });
  if (error || !created.user) return { error: error?.message?.includes("already") ? t.auth.emailTaken : t.errors.unknown.replace("{d}", error?.message ?? "") };
  const { error: e2 } = await admin.rpc("create_institution", {
    p_user: created.user.id, p_name: name, p_slug: slug, p_admin_name: adminName, p_admin_email: email, p_with_sample: f.get("sample") === "on",
  });
  if (e2) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: e2.message.includes("slug") ? t.auth.slugTaken : t.errors.unknown.replace("{d}", e2.message) };
  }
  const sb = await supabaseServer();
  await sb.auth.signOut();
  await sb.auth.signInWithPassword({ email, password });
  redirect("/app");
}
