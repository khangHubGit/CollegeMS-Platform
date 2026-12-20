import { ActionForm, Submit } from "@/components/ActionForm";
import { slotText } from "@/components/Timetable";
import { Empty, PageHead, Section } from "@/components/ui";
import { termCourses, type TermCourse } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { getTerms } from "@/lib/terms";
import { claimCourse, releaseCourse } from "../actions";

export const metadata = { title: "Teaching" };

export default async function Teaching() {
  await requireSession(["lecturer"]);
  const { t } = await getDict();
  const { term } = await getTerms();
  if (!term) return <Empty>{t.common.none}</Empty>;
  const courses = await termCourses(term.id);
  const mine = courses.filter((c) => c.i_teach);
  const open = courses.filter((c) => !c.lecturer_id && c.grade_status === "draft");
  const row = (c: TermCourse, action: "claim" | "release") => (
    <li key={c.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p><span className="mono text-navy">{c.code}</span> <span className="font-medium">{c.name}</span></p>
        <p className="text-[0.84rem] text-muted">{slotText(t, c)} · {c.credits} {t.common.credits.toLowerCase()} · {c.enrolled}/{c.capacity} {t.lecturer.enrolledCount}</p>
      </div>
      <ActionForm action={action === "claim" ? claimCourse : releaseCourse} confirm={action === "release" ? `${t.lecturer.release} ${c.code}?` : undefined}>
        <input type="hidden" name="course" value={c.id} />
        <input type="hidden" name="code" value={c.code} />
        <Submit className={action === "claim" ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm"}>{action === "claim" ? t.lecturer.claim : t.lecturer.release}</Submit>
      </ActionForm>
    </li>
  );
  return (
    <>
      <PageHead title={t.lecturer.teachingTitle} lead={`${term.name}. ${t.lecturer.teachingLead}`} />
      <Section title={t.lecturer.mine}>{mine.length ? <ul className="space-y-3">{mine.map((c) => row(c, "release"))}</ul> : <Empty>{t.common.none}</Empty>}</Section>
      <Section title={t.lecturer.open}>{open.length ? <ul className="space-y-3">{open.map((c) => row(c, "claim"))}</ul> : <Empty>{t.common.none}</Empty>}</Section>
    </>
  );
}
