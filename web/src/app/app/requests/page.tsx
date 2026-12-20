import { ActionForm, Submit } from "@/components/ActionForm";
import { Badge, Empty, PageHead, TableWrap } from "@/components/ui";
import { fmtDateTime, mark } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { decideRequest } from "../actions";

export const metadata = { title: "Grade changes" };
type R = {
  id: string; old_mark: number | null; new_mark: number; reason: string; status: "pending" | "approved" | "rejected"; decision_note: string | null; created_at: string;
  requester: { code: string; full_name: string } | null;
  enrollments: { members: { code: string; full_name: string } | null; courses: { code: string; name: string } | null } | null;
};

export default async function Requests() {
  await requireSession(["admin"]);
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data } = await sb.from("grade_change_requests")
    .select("id, old_mark, new_mark, reason, status, decision_note, created_at, requester:members!grade_change_requests_requested_by_fkey(code, full_name), enrollments(members:student_id(code, full_name), courses(code, name))")
    .order("status").order("created_at", { ascending: false });
  const list = (data ?? []) as unknown as R[];
  return (
    <>
      <PageHead title={t.admin.requestsTitle} lead={t.admin.requestsLead} />
      {list.length === 0 ? <Empty>{t.common.none}</Empty> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>{t.common.date}</th><th>{t.student.course}</th><th>{t.common.students}</th><th>{t.admin.old} → {t.admin.new}</th><th>{t.lecturer.reason}</th><th>{t.admin.by}</th><th>{t.common.status}</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="text-muted">{fmtDateTime(r.created_at, lang)}</td>
                  <td className="mono text-navy">{r.enrollments?.courses?.code}</td>
                  <td>{r.enrollments?.members?.code} · {r.enrollments?.members?.full_name}</td>
                  <td className="tabular">{mark(r.old_mark)} → <b className="font-medium">{mark(r.new_mark)}</b></td>
                  <td className="max-w-[240px]">{r.reason}</td>
                  <td className="text-muted">{r.requester?.full_name}</td>
                  <td>
                    {r.status === "pending" ? (
                      <ActionForm action={decideRequest} className="flex w-[220px] flex-col gap-1.5">
                        <input type="hidden" name="request" value={r.id} />
                        <input name="note" className="field h-8 text-[0.82rem]" placeholder={t.admin.note} maxLength={500} aria-label={t.admin.note} />
                        <div className="flex gap-1.5">
                          <Submit className="btn btn-primary btn-sm" name="decision" value="approve">{t.admin.approve}</Submit>
                          <Submit className="btn btn-outline btn-sm" name="decision" value="reject">{t.admin.reject}</Submit>
                        </div>
                      </ActionForm>
                    ) : (
                      <><Badge tone={r.status === "approved" ? "good" : "bad"}>{t.requestStatus[r.status]}</Badge>{r.decision_note && <p className="mt-1 text-[0.78rem] text-subtle">{r.decision_note}</p>}</>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
