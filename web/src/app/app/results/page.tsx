import { ActionForm, Submit } from "@/components/ActionForm";
import { Badge, Empty, PageHead, TableWrap } from "@/components/ui";
import { myResults } from "@/lib/data";
import { gpa, mark } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { getTerms } from "@/lib/terms";
import { submitReview } from "../actions";

export const metadata = { title: "Results" };

export default async function Results() {
  await requireSession(["student"]);
  const { t } = await getDict();
  const [{ terms }, rows] = await Promise.all([getTerms(), myResults()]);
  const active = rows.filter((r) => r.status === "enrolled");
  const all = gpa(active);
  if (!active.length) return (<><PageHead title={t.student.resultsTitle} lead={t.student.resultsLead} /><Empty>{t.common.none}</Empty></>);
  return (
    <>
      <PageHead
        title={t.student.resultsTitle}
        lead={t.student.resultsLead}
        actions={all.gpa10 !== null ? (
          <div className="card px-4 py-2 text-right">
            <p className="text-[0.76rem] text-muted">{t.student.gpa}</p>
            <p className="font-editorial text-[1.4rem] leading-tight">{all.gpa10.toFixed(2)} <span className="text-[0.85rem] text-muted">· {all.gpa4!.toFixed(2)} {t.student.gpa4}</span></p>
          </div>
        ) : undefined}
      />
      {terms.map((term) => {
        const list = active.filter((r) => r.term_id === term.id);
        if (!list.length) return null;
        const g = gpa(list);
        return (
          <section key={term.id} className="mb-8">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-editorial text-[1.2rem]">{term.name}</h2>
              {g.gpa10 !== null && <p className="text-[0.86rem] text-muted">GPA {g.gpa10.toFixed(2)} · {g.gpa4!.toFixed(2)} {t.student.gpa4}</p>}
            </div>
            <TableWrap>
              <table className="table">
                <thead><tr><th>{t.common.code}</th><th>{t.common.name}</th><th>{t.common.credits}</th><th>{t.common.lecturer}</th><th>{t.common.mark}</th><th>{t.common.letter}</th><th>{t.student.review}</th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.enrollment_id}>
                      <td className="mono text-navy">{r.course_code}</td>
                      <td>{r.course_name}</td>
                      <td className="tabular">{r.credits}</td>
                      <td className="text-muted">{r.lecturer_name ?? "—"}</td>
                      <td className="tabular font-medium">{r.grade_status === "published" ? mark(r.mark) : <Badge tone={r.grade_status === "submitted" ? "info" : "muted"}>{t.gradeStatus[r.grade_status]}</Badge>}</td>
                      <td>{r.letter ?? "—"}</td>
                      <td>
                        {r.reviewed ? <span className="text-[0.82rem] text-subtle">{t.student.reviewed}</span> : r.lecturer_name ? (
                          <details>
                            <summary className="link cursor-pointer text-[0.84rem]">{t.student.review}</summary>
                            <ActionForm action={submitReview} className="mt-2 w-[260px] space-y-2">
                              <input type="hidden" name="enrollment" value={r.enrollment_id} />
                              <label className="label" htmlFor={`rt-${r.enrollment_id}`}>{t.student.rating}</label>
                              <select id={`rt-${r.enrollment_id}`} name="rating" className="field h-9" defaultValue="5">
                                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                              </select>
                              <textarea name="comment" className="field" rows={3} required minLength={5} maxLength={1000} placeholder={t.student.comment} />
                              <p className="text-[0.74rem] text-subtle">{t.student.reviewNote}</p>
                              <Submit className="btn btn-primary btn-sm">{t.student.send}</Submit>
                            </ActionForm>
                          </details>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </section>
        );
      })}
    </>
  );
}
