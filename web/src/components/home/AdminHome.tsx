import Link from "next/link";
import { Stat } from "@/components/Stat";
import { TermPicker } from "@/components/TermPicker";
import { Empty, PageHead, Section } from "@/components/ui";
import { vnd } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import type { Session } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { getTerms } from "@/lib/terms";

type Dash = {
  students: number; lecturers: number; courses: number; reviews: number; open_incidents: number; pending_requests: number;
  awaiting_publish: number; unassigned: number;
  enrollment: { code: string; name: string; capacity: number; enrolled: number; revenue: number }[];
  tuition: { due: number; paid: number; overdue_students: number }; grades: Record<string, number>;
};

export async function AdminHome({ s, termId }: { s: Session; termId?: string }) {
  const { t, lang } = await getDict();
  const { terms, term } = await getTerms(termId);
  if (!term) return (<><PageHead title={t.admin.dashTitle} /><Empty><Link className="link" href="/app/terms">{t.admin.newTerm}</Link></Empty></>);
  const sb = await supabaseServer();
  const { data } = await sb.rpc("dashboard", { p_term: term.id });
  const d = data as Dash;
  const todo = [
    { n: d.awaiting_publish, label: t.admin.awaiting, href: "/app/courses" },
    { n: d.pending_requests, label: t.admin.pendingReq, href: "/app/requests" },
    { n: d.open_incidents, label: t.admin.openInc, href: "/app/incidents" },
    { n: d.unassigned, label: t.admin.unassigned, href: "/app/courses" },
    { n: d.tuition.overdue_students, label: t.admin.overdueStudents, href: `/app/tuition?term=${term.id}&overdue=1` },
  ].filter((x) => x.n > 0);
  const maxEnroll = Math.max(1, ...d.enrollment.map((e) => e.capacity));
  const letters = ["A", "B", "C", "D", "F"];
  const gradeTotal = letters.reduce((a, l) => a + (d.grades[l] ?? 0), 0);
  const collectedPct = d.tuition.due ? Math.min(100, (d.tuition.paid / d.tuition.due) * 100) : 0;
  return (
    <>
      <PageHead title={t.admin.dashTitle} lead={`${s.institution.name} · ${term.name}`} actions={<TermPicker terms={terms} current={term} base="/app" label={t.common.term} />} />
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t.common.students} value={String(d.students)} />
        <Stat label={t.common.lecturers} value={String(d.lecturers)} />
        <Stat label={t.nav2.courses} value={String(d.courses)} hint={d.unassigned ? `${d.unassigned} ${t.common.noLecturer.toLowerCase()}` : undefined} />
        <Stat label={t.nav2.reviews} value={String(d.reviews)} />
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <Section title={t.admin.enrollmentByCourse}>
            <div className="card space-y-3 p-5">
              {d.enrollment.map((e) => (
                <div key={e.code} className="grid grid-cols-[64px_1fr_72px] items-center gap-3 text-[0.84rem]">
                  <span className="mono text-navy">{e.code}</span>
                  <div className="relative h-5 rounded bg-inset" title={e.name}>
                    <div className="absolute inset-y-0 left-0 rounded border border-line-strong" style={{ width: `${(e.capacity / maxEnroll) * 100}%` }} />
                    <div className={`absolute inset-y-0 left-0 rounded ${e.enrolled >= e.capacity ? "bg-bronze" : "bg-navy"}`} style={{ width: `${(e.enrolled / maxEnroll) * 100}%` }} />
                  </div>
                  <span className="tabular text-right text-muted">{e.enrolled}/{e.capacity}</span>
                </div>
              ))}
              <p className="pt-1 text-[0.76rem] text-subtle">{t.common.capacity}: {lang === "vi" ? "khung viền" : "outline"} · {t.common.full}: <span className="text-bronze">■</span></p>
            </div>
          </Section>
          <Section title={t.admin.gradeDist}>
            {gradeTotal === 0 ? <Empty>{t.common.none}</Empty> : (
              <div className="card flex items-end gap-4 p-5" style={{ height: 180 }}>
                {letters.map((l) => {
                  const n = d.grades[l] ?? 0;
                  return (
                    <div key={l} className="flex flex-1 flex-col items-center justify-end gap-1.5" style={{ height: "100%" }}>
                      <span className="tabular text-[0.8rem] text-muted">{n}</span>
                      <div className="w-full max-w-[56px] rounded-t bg-navy" style={{ height: `${(n / gradeTotal) * 100}%`, minHeight: n ? 4 : 0 }} />
                      <span className="text-[0.84rem] font-medium">{l}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>
        </div>
        <div>
          <Section title={t.admin.todo}>
            {todo.length === 0 ? <Empty>{t.common.done}</Empty> : (
              <ul className="card divide-y divide-line">
                {todo.map((x) => (
                  <li key={x.label}><Link href={x.href} className="flex items-center justify-between px-4 py-3 text-[0.88rem] hover:bg-inset"><span>{x.label}</span><b className="tabular font-medium text-bronze">{x.n}</b></Link></li>
                ))}
              </ul>
            )}
          </Section>
          <Section title={t.nav2.tuition}>
            <div className="card p-4">
              <div className="flex justify-between text-[0.84rem]"><span className="text-muted">{t.admin.collected}</span><b className="tabular font-medium">{vnd(d.tuition.paid, lang)}</b></div>
              <div className="mt-2 h-2 rounded-full bg-line"><div className="h-2 rounded-full bg-good" style={{ width: `${collectedPct}%` }} /></div>
              <div className="mt-2 flex justify-between text-[0.84rem]"><span className="text-muted">{t.admin.outstanding}</span><b className="tabular font-medium">{vnd(d.tuition.due - d.tuition.paid, lang)}</b></div>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
