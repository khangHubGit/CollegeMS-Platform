import { NextResponse } from "next/server";
import { getLang } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

// "Try the demo": sign in anonymously and get a private sandbox college (BR-24).
export async function POST(req: Request) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (user && !user.is_anonymous) await sb.auth.signOut();
  if (!user || !user.is_anonymous) {
    const { error } = await sb.auth.signInAnonymously();
    if (error) return NextResponse.redirect(new URL("/?demo=busy", req.url), { status: 303 });
  }
  const { error } = await sb.rpc("start_demo", { p_lang: await getLang() });
  if (error) return NextResponse.redirect(new URL("/?demo=busy", req.url), { status: 303 });
  return NextResponse.redirect(new URL("/app", req.url), { status: 303 });
}
