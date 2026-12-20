import { ActionForm, Submit } from "@/components/ActionForm";
import { slotText } from "@/components/Timetable";
import { Badge, Empty, PageHead } from "@/components/ui";
import { termCourses } from "@/lib/data";
import { fmtDateTime, vnd } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { getTerms, windowOpen } from "@/lib/terms";
import { dropEnrollment, enroll } from "../actions";

export const metadata = { title: "Enroll" };

export default async function Enroll() {
  await requireSession(["student"]);
  const { t, lang } = await getDict();
  const { term } = await getTerms();
  if (!term) return <Empty>{t.common.none}</Empty>;
  const courses = await termCourses(term.id);
  const open = windowOpen(term);
  const credits = courses.filter((c) => c.my_status === "enrolled").reduce((a, c) => a + c.credits, 0);
  return (
    <>
      <PageHead title={t.student.enrollTitle} lead={t.student.enrollLead} />
      <div className="card mb-5 flex flex-wrap gap-x-8 gap-y-2 px-5 py-3 text-[0.86rem]">
        <span><span className="text-muted">{t.common.term}:</span> <b className="font-medium">{term.name}</b></span>
        <span>
          <span className="text-muted">{t.student.window}:</span> {fmtDateTime(term.enroll_opens_at, lang)} → {fmtDateTime(term.enroll_closes_at, lang)}{" "}
          <Badge tone={open ? "good" : "muted"}>{open ? t.student.windowOpen : t.student.windowClosed}</Badge>
        </span>
        <span><span className="text-muted">{t.student.cap}:</span> <b className="tabular font-medium">{credits} / {term.credit_cap}</b></span>
      </div>
      <ul className="space-y-3">
        {courses.map((c) => {
          const enrolled = c.my_status === "enrolled";
          const left = c.capacity - c.enrolled;
          return (
            <li key={c.id} className={`card p-4 ${enrolled ? "border-[#b9c7da] bg-[#f7f9fc]" : ""}`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="mono text-navy">{c.code}</span>
                    <span className="font-medium text-ink">{c.name}</span>
                    {enrolled && <Badge tone="good">{t.student.enrolled}</Badge>}
                  </p>
                  <p className="mt-1 text-[0.84rem] text-muted">
                    {slotText(t, c)} · {c.lecturer_name ?? t.common.noLecturer}
                  </p>
                  <p className="mt-0.5 text-[0.84rem] text-muted">
                    {c.credits} {t.common.credits.toLowerCase()} · {vnd(c.fee, lang)} ·{" "}
                    <span className={left <= 0 ? "text-bad" : ""}>{left <= 0 ? t.common.full : `${left} ${t.common.seatsLeft}`}</span>
                  </p>
                </div>
                <div className="shrink-0 sm:text-right">
                  {enrolled ? (
                    <ActionForm action={dropEnrollment} confirm={`${t.student.drop} ${c.code}?`}>
                      <input type="hidden" name="enrollment" value={c.my_enrollment_id ?? ""} />
                      <input type="hidden" name="code" value={c.code} />
                      <Submit className="btn btn-outline btn-sm">{t.student.drop}</Submit>
                    </ActionForm>
                  ) : (
                    <ActionForm action={enroll}>
                      <input type="hidden" name="course" value={c.id} />
                      <input type="hidden" name="code" value={c.code} />
                      <Submit className="btn btn-primary btn-sm">{t.student.enroll}</Submit>
                    </ActionForm>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
