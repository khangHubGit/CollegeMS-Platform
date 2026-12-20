import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/ActionForm";
import { CourseFields } from "@/components/CourseFields";
import { Badge, Empty, PageHead, Section, TableWrap } from "@/components/ui";
import { mark, vnd } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { adminDrop, adminEnroll, saveCourse } from "../../actions";

type Row = { enrollment_id: string; student_id: string; student_code: string; student_name: string; mark: number | null; letter: string | null };

export default async function CourseDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireSession(["admin"]);
  const { id } = await params;
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data: c } = await sb.from("courses").select("*, terms(name)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: book }, { data: studs }] = await Promise.all([
    sb.rpc("course_gradebook", { p_course: id }),
    sb.from("members").select("id, code, full_name").eq("role", "student").eq("status", "active").order("code"),
  ]);
  const rows = (book ?? []) as Row[];
  const inClass = new Set(rows.map((r) => r.student_id));
  const draft = c.grade_status === "draft";
  return (
    <>
      <p className="mb-2 text-[0.84rem]"><Link className="link" href={`/app/courses?term=${c.term_id}`}>← {t.nav2.courses}</Link></p>
      <PageHead title={`${c.code} · ${c.name}`} lead={`${(c.terms as { name: string }).name} · ${vnd(c.fee, lang)}`} actions={<Badge tone={c.grade_status === "published" ? "good" : c.grade_status === "submitted" ? "info" : "muted"}>{t.gradeStatus[c.grade_status as "draft"]}</Badge>} />
      <Section title={`${t.admin.roster} (${rows.length}/${c.capacity})`}>
        {rows.length === 0 ? <Empty>{t.common.none}</Empty> : (
          <TableWrap>
            <table className="table">
              <thead><tr><th>{t.common.code}</th><th>{t.common.name}</th><th>{t.common.mark}</th><th>{t.common.letter}</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.enrollment_id}>
                    <td className="mono"><Link className="link" href={`/app/people/${r.student_id}`}>{r.student_code}</Link></td>
                    <td>{r.student_name}</td>
                    <td className="tabular">{mark(r.mark)}</td>
                    <td>{r.letter ?? "—"}</td>
                    <td className="text-right">{draft && (
                      <ActionForm action={adminDrop} confirm={`${t.admin.remove} ${r.student_code}?`}>
                        <input type="hidden" name="enrollment" value={r.enrollment_id} />
                        <Submit className="btn btn-danger btn-sm">{t.admin.remove}</Submit>
                      </ActionForm>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
        {draft && (
          <ActionForm action={adminEnroll} className="mt-3 flex flex-wrap items-center gap-2">
            <input type="hidden" name="course" value={c.id} />
            <select name="student" className="field h-9 w-auto min-w-[260px]" aria-label={t.admin.enrollStudent}>
              {(studs ?? []).filter((s) => !inClass.has(s.id)).map((s) => <option key={s.id} value={s.id}>{s.code} · {s.full_name}</option>)}
            </select>
            <Submit className="btn btn-outline btn-sm">{t.admin.enrollStudent}</Submit>
          </ActionForm>
        )}
      </Section>
      <Section title={t.common.edit}>
        <ActionForm action={saveCourse} className="card space-y-3 p-4">
          <input type="hidden" name="id" value={c.id} />
          <CourseFields t={t} c={c} />
          <Submit>{t.common.save}</Submit>
        </ActionForm>
      </Section>
    </>
  );
}
