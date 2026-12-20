import { redirect } from "next/navigation";
import { AuthPage } from "@/components/AuthPage";
import { PasswordForm } from "@/components/PasswordForm";
import { getDict } from "@/lib/i18n";
import { getSession } from "@/lib/session";

export default async function ChangePassword() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.institution.isSandbox) redirect("/app");
  const { t } = await getDict();
  return (
    <AuthPage>
      <div className="card w-full max-w-[420px] p-7">
        <h1 className="font-editorial text-[1.7rem] text-[#24231e]">{t.auth.changeTitle}</h1>
        {s.mustChangePassword && <p className="mt-1 text-[0.88rem] text-muted">{t.auth.changeLead}</p>}
        <PasswordForm />
      </div>
    </AuthPage>
  );
}
