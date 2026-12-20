"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n-client";
import { loginEmail } from "@/lib/login";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LoginForm() {
  const { t } = useT();
  const router = useRouter();
  const [tab, setTab] = useState<"staff" | "admin">("staff");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = tab === "admin" ? String(f.get("email")) : loginEmail(String(f.get("school")), String(f.get("code")));
    setBusy(true);
    setErr(null);
    const sb = supabaseBrowser();
    const { error } = await sb.auth.signInWithPassword({ email, password: String(f.get("password")) });
    if (error) {
      setErr(t.auth.bad);
      setBusy(false);
      return;
    }
    router.replace("/app");
    router.refresh();
  }

  return (
    <div className="card w-full max-w-[420px] p-7">
      <h1 className="font-editorial text-[1.7rem] text-[#24231e]">{t.auth.signInTitle}</h1>
      <div className="mt-4 flex gap-5 border-b border-line" role="tablist">
        {(["staff", "admin"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className="tab cursor-pointer" onClick={() => setTab(k)}>
            {k === "staff" ? t.auth.tabStaff : t.auth.tabAdmin}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="mt-5 space-y-4">
        {tab === "staff" ? (
          <>
            <div>
              <label className="label" htmlFor="school">{t.auth.school}</label>
              <input id="school" name="school" className="field" required autoCapitalize="none" autoComplete="organization" />
            </div>
            <div>
              <label className="label" htmlFor="code">{t.auth.code}</label>
              <input id="code" name="code" className="field uppercase" required autoCapitalize="characters" autoComplete="username" />
              <p className="mt-1 text-[0.76rem] text-subtle">{t.auth.codeHint}</p>
            </div>
          </>
        ) : (
          <div>
            <label className="label" htmlFor="email">{t.auth.email}</label>
            <input id="email" name="email" type="email" className="field" required autoComplete="email" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="password">{t.auth.password}</label>
          <input id="password" name="password" type="password" className="field" required autoComplete="current-password" />
        </div>
        {err && <p role="alert" className="msg-err">{err}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{t.auth.signIn}</button>
      </form>
      <p className="mt-5 text-[0.86rem] text-muted">
        {t.auth.noAccount} <Link className="link" href="/signup">{t.auth.createSchool}</Link>
      </p>
      <form action="/demo" method="post" className="mt-2">
        <button className="link cursor-pointer text-[0.86rem]">{t.auth.orDemo}</button>
      </form>
    </div>
  );
}
