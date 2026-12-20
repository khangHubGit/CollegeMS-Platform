import Link from "next/link";
import { ActionForm, Submit } from "@/components/ActionForm";
import { CourseFields } from "@/components/CourseFields";
import { TermPicker } from "@/components/TermPicker";
import { slotText } from "@/components/Timetable";
import { Badge, Empty, PageHead, TableWrap } from "@/components/ui";
import { termCourses } from "@/lib/data";
import { vnd } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { getTerms } from "@/lib/terms";
import { assignLecturer, publishGrades, returnGrades, saveCourse } from "../actions";

export const metadata = { title: "Courses" };

export default async function Courses({ searchParams }: { searchParams: Promise<{ term?: string }> }) {
  await requireSession(["admin"]);
  const { t, lang } = await getDict();
  const { terms, term } = await getTerms((await searchParams).term);
  if (!term) return <Empty><Link className="link" href="/app/terms">{t.admin.newTerm}</Link></Empty>;
  const sb = await supabaseServer();
  const [courses, { data: lec }] = await Promise.all([
    termCourses(term.id),
    sb.from("members").select("id, code, full_name").eq("role", "lecturer").eq("status", "active").order("code"),
  ]);
  const lecturers = lec ?? [];
  return (
    <>
      <PageHead title={t.admin.coursesTitle} lead={t.admin.coursesLead} actions={<TermPicker terms={terms} current={term} base="/app/courses" label={t.common.term} />} />
      <details className="card mb-6 p-4">
        <summary className="cursor-pointer font-medium text-navy">+ {t.admin.newCourse}</summary>
        <ActionForm action={saveCourse} resetOnOk className="mt-4 space-y-3">
          <input type="hidden" name="term" value={term.id} />
          <CourseFields t={t} />
          <Submit>{t.common.add}</Submit>
        </ActionForm>
      </details>
      <TableWrap>
        <table className="table">
          <thead><tr><th>{t.common.code}</th><th>{t.common.name}</th><th>{t.common.schedule}</th><th>{t.common.capacity}</th><th>{t.common.fee}</th><th>{t.common.lecturer}</th><th>{t.common.status}</th></tr></thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id}>
                <td className="mono"><Link className="link" href={`/app/courses/${c.id}`}>{c.code}</Link></td>
                <td>{c.name}<div className="text-[0.76rem] text-subtle">{c.credits} {t.common.credits.toLowerCase()} × {vnd(c.fee_per_credit, lang)}</div></td>
                <td className="text-[0.82rem] text-muted">{slotText(t, c)}</td>
                <td className="tabular">{c.enrolled}/{c.capacity}</td>
                <td className="tabular">{vnd(c.fee, lang)}</td>
                <td>
                  {c.grade_status === "draft" ? (
                    <ActionForm action={assignLecturer} className="flex items-center gap-1.5">
                      <input type="hidden" name="course" value={c.id} />
                      <select name="lecturer" className="field h-8 w-[150px] text-[0.82rem]" defaultValue={c.lecturer_id ?? ""} aria-label={t.admin.assign}>
                        <option value="">{t.common.noLecturer}</option>
                        {lecturers.map((l) => <option key={l.id} value={l.id}>{l.code} · {l.full_name}</option>)}
                      </select>
                      <Submit className="btn btn-outline btn-sm">{t.common.save}</Submit>
                    </ActionForm>
                  ) : <span className="text-[0.86rem]">{c.lecturer_name ?? "—"}</span>}
                </td>
                <td>
                  <Badge tone={c.grade_status === "published" ? "good" : c.grade_status === "submitted" ? "info" : "muted"}>{t.gradeStatus[c.grade_status]}</Badge>
                  {c.grade_status === "submitted" && (
                    <div className="mt-2 flex gap-1.5">
                      <ActionForm action={publishGrades}><input type="hidden" name="course" value={c.id} /><Submit className="btn btn-primary btn-sm">{t.admin.publish}</Submit></ActionForm>
                      <ActionForm action={returnGrades}><input type="hidden" name="course" value={c.id} /><Submit className="btn btn-outline btn-sm">{t.admin.returnGrades}</Submit></ActionForm>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  );
}
