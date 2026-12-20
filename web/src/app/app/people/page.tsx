import Link from "next/link";
import { ActionForm, Submit } from "@/components/ActionForm";
import { PersonFields } from "@/components/PersonFields";
import { Avatar, Badge, Empty, PageHead, TableWrap } from "@/components/ui";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { createPerson } from "../actions";

export const metadata = { title: "People" };
type M = { id: string; code: string; full_name: string; email: string | null; phone: string | null; status: "active" | "archived"; auth_user_id: string | null };

export default async function People({ searchParams }: { searchParams: Promise<{ role?: string; q?: string }> }) {
  const s = await requireSession(["admin"]);
  const { t } = await getDict();
  const sp = await searchParams;
  const role = sp.role === "lecturer" || sp.role === "admin" ? sp.role : "student";
  const q = (sp.q ?? "").trim();
  const sb = await supabaseServer();
  let query = sb.from("members").select("id, code, full_name, email, phone, status, auth_user_id").eq("role", role).order("status").order("code");
  if (q) query = query.or(`full_name.ilike.%${q.replace(/[%,()]/g, "")}%,code.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data } = await query;
  const list = (data ?? []) as M[];
  const tabs = [["student", t.common.students], ["lecturer", t.common.lecturers], ["admin", t.role.admin]] as const;
  return (
    <>
      <PageHead title={t.admin.peopleTitle} lead={t.admin.peopleLead} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4 border-b border-line">
        <nav className="flex gap-5">
          {tabs.map(([k, label]) => <Link key={k} href={`/app/people?role=${k}`} aria-current={role === k ? "page" : undefined} className="tab">{label}</Link>)}
        </nav>
        <form className="mb-2"><input type="hidden" name="role" value={role} /><input name="q" defaultValue={q} placeholder={t.common.search} className="field h-9 w-[240px]" aria-label={t.common.search} /></form>
      </div>
      {role !== "admin" && (
        <details className="card mb-5 p-4">
          <summary className="cursor-pointer font-medium text-navy">+ {role === "student" ? t.admin.newStudent : t.admin.newLecturer}</summary>
          <ActionForm action={createPerson} resetOnOk className="mt-4 space-y-3">
            <input type="hidden" name="role" value={role} />
            <PersonFields t={t} role={role} />
            <Submit>{t.common.add}</Submit>
          </ActionForm>
        </details>
      )}
      {list.length === 0 ? <Empty>{t.common.none}</Empty> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>{t.common.code}</th><th>{t.common.name}</th><th>{t.auth.email}</th><th>{t.admin.phone}</th>{!s.institution.isSandbox && <th>{t.admin.login}</th>}<th>{t.common.status}</th></tr></thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id} className={m.status === "archived" ? "opacity-60" : ""}>
                  <td className="mono"><Link className="link" href={`/app/people/${m.id}`}>{m.code}</Link></td>
                  <td><span className="flex items-center gap-2"><Avatar name={m.full_name} size={26} />{m.full_name}</span></td>
                  <td className="text-muted">{m.email ?? "—"}</td>
                  <td className="tabular text-muted">{m.phone ?? "—"}</td>
                  {!s.institution.isSandbox && <td className="text-muted">{m.auth_user_id ? t.admin.hasLogin : t.admin.noLogin}</td>}
                  <td><Badge tone={m.status === "active" ? "good" : "muted"}>{m.status === "active" ? t.admin.active : t.admin.archived}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
