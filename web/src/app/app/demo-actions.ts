"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export async function switchPersona(memberId: string) {
  const sb = await supabaseServer();
  await sb.rpc("demo_switch", { p_member: memberId });
  revalidatePath("/app", "layout");
}
