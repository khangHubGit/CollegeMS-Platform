import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/ActionForm";
import { AuthPage } from "@/components/AuthPage";
import { getDict } from "@/lib/i18n";
import { createInstitution } from "./actions";

export const metadata: Metadata = { title: "Create your institution" };

export default async function Signup() {
  const { t } = await getDict();
  return (
    <AuthPage>
      <div className="card w-full max-w-[460px] p-7">
        <h1 className="font-editorial text-[1.7rem] text-[#24231e]">{t.auth.createTitle}</h1>
        <p className="mt-1 text-[0.88rem] text-muted">{t.auth.createLead}</p>
        <ActionForm action={createInstitution} className="mt-5 space-y-4">
          <div><label className="label" htmlFor="name">{t.auth.schoolName}</label><input id="name" name="name" className="field" required maxLength={120} /></div>
          <div>
            <label className="label" htmlFor="slug">{t.auth.slug}</label>
            <input id="slug" name="slug" className="field lowercase" required pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" autoCapitalize="none" />
            <p className="mt-1 text-[0.76rem] text-subtle">{t.auth.slugHint}</p>
          </div>
          <div><label className="label" htmlFor="admin_name">{t.auth.adminName}</label><input id="admin_name" name="admin_name" className="field" required maxLength={100} /></div>
          <div><label className="label" htmlFor="email">{t.auth.email}</label><input id="email" name="email" type="email" className="field" required autoComplete="email" /></div>
          <div><label className="label" htmlFor="password">{t.auth.password}</label><input id="password" name="password" type="password" minLength={8} className="field" required autoComplete="new-password" /></div>
          <label className="flex items-center gap-2 text-[0.88rem] text-ink-soft"><input type="checkbox" name="sample" defaultChecked /> {t.auth.withSample}</label>
          <Submit className="btn btn-primary w-full">{t.auth.create}</Submit>
        </ActionForm>
        <p className="mt-5 text-[0.86rem] text-muted"><Link className="link" href="/login">{t.auth.signInTitle}</Link></p>
      </div>
    </AuthPage>
  );
}
