import Link from "next/link";
import { Stat } from "@/components/Stat";
import { slotText } from "@/components/Timetable";
import { Badge, Empty, PageHead, Section } from "@/components/ui";
import { balances, myResults, termCourses } from "@/lib/data";
import { gpa, vnd } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import type { Session } from "@/lib/session";
import { getTerms, windowOpen } from "@/lib/terms";

export async function StudentHome({ s }: { s: Session }) {
  const { t, lang } = await getDict();
  const { term } = await getTerms();
  const [results, courses, bal] = await Promise.all([
    myResults(),
    term ? termCourses(term.id) : Promise.resolve([]),
    term ? balances(term.id) : Promise.resolve([]),
  ]);
  const mine = courses.filter((c) => c.my_status === "enrolled");
  const credits = mine.reduce((a, c) => a + c.credits, 0);
  const g = gpa(results.filter((r) => r.status === "enrolled"));
  const b = bal[0];
  return (
    <>
      <PageHead
        title={`${t.student.hello}, ${s.fullName.split(" ").slice(-1)[0]}`}
        lead={term ? `${term.name} · ${t.student.window}: ${windowOpen(term) ? t.student.windowOpen : t.student.windowClosed}` : undefined}
        actions={term && windowOpen(term) ? <Link href="/app/enroll" className="btn btn-primary">{t.nav2.enroll}</Link> : undefined}
      />
      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <Stat label={t.student.creditsThisTerm} value={`${credits} / ${term?.credit_cap ?? "—"}`} />
        <Stat label={t.student.balance} value={vnd(Math.max(0, b?.balance ?? 0), lang)} hint={b?.overdue ? t.student.overdue : undefined} tone={b?.overdue ? "bad" : undefined} />
        <Stat label={t.student.gpa} value={g.gpa10 === null ? "—" : g.gpa10.toFixed(2)} hint={g.gpa4 === null ? undefined : `${g.gpa4.toFixed(2)} ${t.student.gpa4} · ${g.credits} ${t.common.credits.toLowerCase()}`} />
      </div>
      <Section title={t.student.nextClasses} aside={<Link className="link text-[0.86rem]" href="/app/schedule">{t.nav2.schedule}</Link>}>
        {mine.length === 0 ? <Empty>{t.common.none}</Empty> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {mine.map((c) => (
              <li key={c.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="mono text-navy">{c.code}</p>
                    <p className="font-medium text-ink">{c.name}</p>
                  </div>
                  <Badge tone={c.grade_status === "published" ? "good" : c.grade_status === "submitted" ? "info" : "muted"}>{t.gradeStatus[c.grade_status]}</Badge>
                </div>
                <p className="mt-2 text-[0.84rem] text-muted">{slotText(t, c)}</p>
                <p className="text-[0.84rem] text-muted">{c.lecturer_name ?? t.common.noLecturer}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
