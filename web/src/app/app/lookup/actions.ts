"use server";

import { verifyQr } from "@/lib/qr";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

/** Returns the member id behind a scanned card, if the signature is valid and the member is in this institution. */
export async function resolveQr(token: string): Promise<string | null> {
  await requireSession(["admin"]);
  const id = verifyQr(token);
  if (!id) return null;
  const sb = await supabaseServer();
  const { data } = await sb.from("members").select("id").eq("id", id).maybeSingle();
  return data?.id ?? null;
}
