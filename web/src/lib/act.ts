import "server-only";
import { revalidatePath } from "next/cache";
import { getDict } from "./i18n";
import { ruleMessage } from "./errors";
import { supabaseServer } from "./supabase/server";
import type { ActionResult } from "./result";

/** Calls one SQL function as the signed-in user and turns its outcome into a form message. */
export async function callRule(fn: string, args: Record<string, unknown>, ok: string, revalidate = "/app"): Promise<ActionResult> {
  const { t } = await getDict();
  const sb = await supabaseServer();
  const { error } = await sb.rpc(fn, args);
  if (error) return { error: ruleMessage(t, error) ?? t.errors.unknown };
  revalidatePath(revalidate, "layout");
  return { ok };
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const num = (f: FormData, k: string) => {
  const v = str(f, k);
  return v === "" ? null : Number(v);
};
