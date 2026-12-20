import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/ActionForm";
import { Badge, Empty, PageHead, Section, TableWrap } from "@/components/ui";
import { fmtDateTime, mark } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { requestGradeChange, saveMarks } from "../../actions";

type Row = { enrollment_id: string; student_code: string; student_name: string; mark: number | null; letter: string | null; pending_request: boolean };
type Req = { id: string; old_mark: number | null; new_mark: number; reason: string; status: "pending" | "approved" | "rejected"; decision_note: string | null; created_at: string; enrollment_id: string };

export default async function Gradebook({ params }: { params: Promise<{ course: string }> }) {
  await requireSession(["lecturer"]);
  const { course } = await params;
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data: c } = await sb.from("courses").select("id, code, name, grade_status, submitted_at, published_at").eq("id", course).maybeSingle();
  if (!c) notFound();
  const { data, error } = await sb.rpc("course_gradebook", { p_course: course });
  if (error) notFound();
  const rows = (data ?? []) as Row[];
  const { data: reqs } = await sb.from("grade_change_requests").select("id, old_mark, new_mark, reason, status, decision_note, created_at, enrollment_id").order("created_at", { ascending: false });
  const byEnrollment = new Map(rows.map((r) => [r.enrollment_id, r]));
  const myReqs = ((reqs ?? []) as Req[]).filter((r) => byEnrollment.has(r.enrollment_id));
  const draft = c.grade_status === "draft";
  return (
    <>
      <p className="mb-2 text-[0.84rem]"><Link className="link" href="/app/grading">← {t.nav2.grading}</Link></p>
      <PageHead
        title={`${c.code} · ${c.name}`}
        lead={draft ? t.lecturer.gradingLead : `${t.gradeStatus[c.grade_status as "submitted"]} · ${fmtDateTime(c.published_at ?? c.submitted_at, lang)}`}
        actions={<Badge tone={c.grade_status === "published" ? "good" : c.grade_status === "submitted" ? "info" : "muted"}>{t.gradeStatus[c.grade_status as "draft"]}</Badge>}
      />
      {rows.length === 0 ? <Empty>{t.common.none}</Empty> : draft ? (
        <ActionForm action={saveMarks}>
          <input type="hidden" name="course" value={c.id} />
          <TableWrap>
            <table className="table">
              <thead><tr><th>{t.common.code}</th><th>{t.common.name}</th><th className="w-[160px]">{t.common.mark} <span className="font-normal text-subtle">({t.lecturer.blank})</span></th><th>{t.common.letter}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.enrollment_id}>
                    <td className="mono text-navy">{r.student_code}</td>
                    <td>{r.student_name}</td>
                    <td><input name={`mark:${r.enrollment_id}`} defaultValue={r.mark ?? ""} inputMode="decimal" className="field tabular h-9 w-[110px]" aria-label={`${t.common.mark} ${r.student_code}`} pattern="^(10([.,]0{1,2})?|[0-9]([.,][0-9]{1,2})?)$" /></td>
                    <td>{r.letter ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          <div className="mt-4 flex flex-wrap gap-2">
            <Submit className="btn btn-outline" name="intent" value="draft">{t.lecturer.saveDraft}</Submit>
            <Submit name="intent" value="submit">{t.lecturer.submit}</Submit>
          </div>
        </ActionForm>
      ) : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>{t.common.code}</th><th>{t.common.name}</th><th>{t.common.mark}</th><th>{t.common.letter}</th><th>{t.lecturer.requestChange}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.enrollment_id}>
                  <td className="mono text-navy">{r.student_code}</td>
                  <td>{r.student_name}</td>
                  <td className="tabular font-medium">{mark(r.mark)}</td>
                  <td>{r.letter ?? "—"}</td>
                  <td>
                    {r.pending_request ? <Badge tone="warn">{t.lecturer.pending}</Badge> : (
                      <details>
                        <summary className="link cursor-pointer text-[0.84rem]">{t.lecturer.requestChange}</summary>
                        <ActionForm action={requestGradeChange} className="mt-2 w-[240px] space-y-2">
                          <input type="hidden" name="enrollment" value={r.enrollment_id} />
                          <input name="mark" inputMode="decimal" className="field h-9 tabular" placeholder={t.lecturer.newMark} required />
                          <textarea name="reason" className="field" rows={2} placeholder={t.lecturer.reason} required minLength={5} maxLength={500} />
                          <Submit className="btn btn-primary btn-sm">{t.student.send}</Submit>
                        </ActionForm>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
      {myReqs.length > 0 && (
        <div className="mt-8">
          <Section title={t.lecturer.myRequests}>
            <TableWrap>
              <table className="table">
                <thead><tr><th>{t.common.students}</th><th>{t.admin.old}</th><th>{t.admin.new}</th><th>{t.lecturer.reason}</th><th>{t.common.status}</th></tr></thead>
                <tbody>
                  {myReqs.map((q) => (
                    <tr key={q.id}>
                      <td>{byEnrollment.get(q.enrollment_id)?.student_code}</td>
                      <td className="tabular">{mark(q.old_mark)}</td>
                      <td className="tabular">{mark(q.new_mark)}</td>
                      <td className="text-muted">{q.reason}{q.decision_note ? ` · ${q.decision_note}` : ""}</td>
                      <td><Badge tone={q.status === "approved" ? "good" : q.status === "rejected" ? "bad" : "warn"}>{t.requestStatus[q.status]}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </Section>
        </div>
      )}
    </>
  );
}
