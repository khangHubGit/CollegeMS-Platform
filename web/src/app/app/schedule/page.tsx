import { PageHead } from "@/components/ui";
import { TermPicker } from "@/components/TermPicker";
import { Timetable } from "@/components/Timetable";
import { termCourses } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { getTerms } from "@/lib/terms";

export const metadata = { title: "Timetable" };

export default async function Schedule({ searchParams }: { searchParams: Promise<{ term?: string }> }) {
  const s = await requireSession(["student", "lecturer"]);
  const { t } = await getDict();
  const { terms, term } = await getTerms((await searchParams).term);
  const courses = term ? await termCourses(term.id) : [];
  const mine = courses.filter((c) => (s.role === "student" ? c.my_status === "enrolled" : c.i_teach));
  return (
    <>
      <PageHead title={t.nav2.schedule} lead={term?.name} actions={<TermPicker terms={terms} current={term} base="/app/schedule" label={t.common.term} />} />
      <Timetable t={t} slots={mine.map((c) => ({ ...c, sub: s.role === "student" ? c.lecturer_name : `${c.enrolled} ${t.lecturer.enrolledCount}` }))} />
    </>
  );
}
