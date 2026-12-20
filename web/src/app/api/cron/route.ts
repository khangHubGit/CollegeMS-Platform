import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

// Vercel Cron, once a day: removes expired demo colleges and keeps the free
// Supabase project from pausing after 7 quiet days.
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { data, error } = await supabaseAdmin().rpc("cleanup_sandboxes");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ removed: data });
}
