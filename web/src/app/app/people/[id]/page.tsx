import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/ActionForm";
import { PersonFields } from "@/components/PersonFields";
import { Avatar, Badge, PageHead, Section, TableWrap } from "@/components/ui";
import { vnd } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { qrSvg } from "@/lib/qr";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { issueLogin, setMemberStatus, updatePerson } from "../../actions";

type Enr = { id: string; status: "enrolled" | "dropped"; fee_snapshot: number; courses: { id: string; code: string; name: string; terms: { name: string } | null } | null };

export default async function Person({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession(["admin"]);
  const { id } = await params;
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data: m } = await sb.from("members").select("*, students(*), lecturers(*)").eq("id", id).maybeSingle();
  if (!m) notFound();
  const extra = (m.role === "student" ? m.students : m.lecturers) ?? {};
  const { data: enr } = m.role === "student"
    ? await sb.from("enrollments").select("id, status, fee_snapshot, courses(id, code, name, terms(name))").eq("student_id", id).order("enrolled_at", { ascending: false })
    : { data: [] };
  const svg = m.role !== "admin" ? await qrSvg(m.id) : null;
  const active = m.status === "active";
  return (
    <>
      <p className="mb-2 text-[0.84rem]"><Link className="link" href={`/app/people?role=${m.role}`}>← {t.nav2.people}</Link></p>
      <PageHead
        title={m.full_name}
        lead={`${t.role[m.role as "student"]} · ${m.code}`}
        actions={<Badge tone={active ? "good" : "muted"}>{active ? t.admin.active : t.admin.archived}</Badge>}
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <Section title={t.admin.profile}>
            <ActionForm action={updatePerson} className="card space-y-3 p-4">
              <input type="hidden" name="member" value={m.id} />
              <input type="hidden" name="role" value={m.role} />
              <PersonFields t={t} role={m.role} p={{ ...m, ...extra }} />
              <Submit>{t.common.save}</Submit>
            </ActionForm>
          </Section>
          {m.role === "student" && (
            <Section title={t.nav2.courses}>
              <TableWrap>
                <table className="table">
                  <thead><tr><th>{t.common.term}</th><th>{t.common.code}</th><th>{t.common.name}</th><th>{t.common.fee}</th><th>{t.common.status}</th></tr></thead>
                  <tbody>
                    {((enr ?? []) as unknown as Enr[]).map((e) => (
                      <tr key={e.id}>
                        <td className="text-muted">{e.courses?.terms?.name}</td>
                        <td className="mono"><Link className="link" href={`/app/courses/${e.courses?.id}`}>{e.courses?.code}</Link></td>
                        <td>{e.courses?.name}</td>
                        <td className="tabular">{vnd(e.fee_snapshot, lang)}</td>
                        <td><Badge tone={e.status === "enrolled" ? "good" : "muted"}>{t.enrollStatus[e.status]}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </Section>
          )}
        </div>
        <div className="space-y-6">
          {svg && (
            <div className="card overflow-hidden" id="card">
              <div className="bg-navy px-4 py-2.5 text-[0.78rem] font-medium tracking-wide text-white uppercase">{s.institution.name}</div>
              <div className="flex items-center gap-3 px-4 pt-4">
                <Avatar name={m.full_name} size={44} />
                <div className="min-w-0"><p className="truncate font-medium">{m.full_name}</p><p className="mono text-navy">{m.code}</p></div>
              </div>
              <div className="mx-auto w-[180px] p-4" dangerouslySetInnerHTML={{ __html: svg }} />
              <p className="px-4 pb-3 text-center text-[0.72rem] text-subtle">{t.admin.card}</p>
            </div>
          )}
          {m.role !== "admin" && (
            <div className="card space-y-2 p-4">
              <p className="font-medium">{t.admin.login}</p>
              {s.institution.isSandbox ? <p className="text-[0.84rem] text-muted">{t.admin.demoNoLogin}</p> : (
                <ActionForm action={issueLogin} confirm={m.auth_user_id ? `${t.admin.resetPw}?` : undefined}>
                  <input type="hidden" name="member" value={m.id} />
                  <p className="mb-2 text-[0.84rem] text-muted">{m.auth_user_id ? t.admin.hasLogin : t.admin.noLogin}</p>
                  <Submit className="btn btn-outline btn-sm">{m.auth_user_id ? t.admin.resetPw : t.admin.createLogin}</Submit>
                </ActionForm>
              )}
            </div>
          )}
          {m.id !== s.memberId && (
            <ActionForm action={setMemberStatus} confirm={`${active ? t.admin.archive : t.admin.restore} ${m.code}?`}>
              <input type="hidden" name="member" value={m.id} />
              <input type="hidden" name="status" value={active ? "archived" : "active"} />
              <Submit className={active ? "btn btn-danger btn-sm" : "btn btn-outline btn-sm"}>{active ? t.admin.archive : t.admin.restore}</Submit>
            </ActionForm>
          )}
        </div>
      </div>
    </>
  );
}
