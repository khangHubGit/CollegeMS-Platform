import Link from "next/link";
import { TermPicker } from "@/components/TermPicker";
import { Badge, Empty, PageHead } from "@/components/ui";
import { termCourses } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { getTerms } from "@/lib/terms";

export const metadata = { title: "Grading" };

export default async function Grading({ searchParams }: { searchParams: Promise<{ term?: string }> }) {
  await requireSession(["lecturer"]);
  const { t } = await getDict();
  const { terms, term } = await getTerms((await searchParams).term);
  const mine = term ? (await termCourses(term.id)).filter((c) => c.i_teach) : [];
  return (
    <>
      <PageHead title={t.lecturer.gradingTitle} lead={t.lecturer.gradingLead} actions={<TermPicker terms={terms} current={term} base="/app/grading" label={t.common.term} />} />
      {mine.length === 0 ? <Empty>{t.common.none}</Empty> : (
        <ul className="space-y-3">
          {mine.map((c) => (
            <li key={c.id} className="card flex items-center justify-between gap-3 p-4">
              <div>
                <p><span className="mono text-navy">{c.code}</span> <span className="font-medium">{c.name}</span></p>
                <p className="text-[0.84rem] text-muted">{c.enrolled} {t.lecturer.enrolledCount}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={c.grade_status === "published" ? "good" : c.grade_status === "submitted" ? "info" : "muted"}>{t.gradeStatus[c.grade_status]}</Badge>
                <Link className="btn btn-outline btn-sm" href={`/app/grading/${c.id}`}>{t.lecturer.open2}</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
