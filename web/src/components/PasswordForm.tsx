"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n-client";
import { supabaseBrowser } from "@/lib/supabase/client";

export function PasswordForm() {
  const { t } = useT();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const a = String(f.get("a")), b = String(f.get("b"));
    if (a.length < 8) return setErr(t.auth.pwShort);
    if (a !== b) return setErr(t.auth.mismatch);
    setBusy(true);
    const sb = supabaseBrowser();
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) { setErr(error.message); setBusy(false); return; }
    await sb.rpc("password_changed");
    router.replace("/app");
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <div><label className="label" htmlFor="a">{t.auth.newPw}</label><input id="a" name="a" type="password" className="field" required autoComplete="new-password" /></div>
      <div><label className="label" htmlFor="b">{t.auth.confirmPw}</label><input id="b" name="b" type="password" className="field" required autoComplete="new-password" /></div>
      {err && <p role="alert" className="msg-err">{err}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{t.auth.save}</button>
    </form>
  );
}
