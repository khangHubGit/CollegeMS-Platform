import Link from "next/link";
import { Stat } from "@/components/Stat";
import { slotText } from "@/components/Timetable";
import { Badge, Empty, PageHead, Section } from "@/components/ui";
import { termCourses } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import type { Session } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { getTerms } from "@/lib/terms";

export async function LecturerHome({ s }: { s: Session }) {
  const { t } = await getDict();
  const { term } = await getTerms();
  const courses = term ? await termCourses(term.id) : [];
  const mine = courses.filter((c) => c.i_teach);
  const sb = await supabaseServer();
  const { count } = await sb.from("grade_change_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  return (
    <>
      <PageHead title={`${t.student.hello}, ${s.fullName}`} lead={term?.name} actions={<Link className="btn btn-primary" href="/app/grading">{t.nav2.grading}</Link>} />
      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <Stat label={t.lecturer.mine} value={String(mine.length)} />
        <Stat label={t.common.students} value={String(mine.reduce((a, c) => a + Number(c.enrolled), 0))} />
        <Stat label={t.lecturer.pending} value={String(count ?? 0)} />
      </div>
      <Section title={t.lecturer.mine} aside={<Link className="link text-[0.86rem]" href="/app/teaching">{t.nav2.teaching}</Link>}>
        {mine.length === 0 ? <Empty>{t.common.none}</Empty> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {mine.map((c) => (
              <li key={c.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="mono text-navy">{c.code}</p><p className="font-medium">{c.name}</p></div>
                  <Badge tone={c.grade_status === "published" ? "good" : c.grade_status === "submitted" ? "info" : "muted"}>{t.gradeStatus[c.grade_status]}</Badge>
                </div>
                <p className="mt-2 text-[0.84rem] text-muted">{slotText(t, c)} · {c.enrolled}/{c.capacity} {t.lecturer.enrolledCount}</p>
                <Link className="link mt-2 inline-block text-[0.86rem]" href={`/app/grading/${c.id}`}>{t.lecturer.open2}</Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
