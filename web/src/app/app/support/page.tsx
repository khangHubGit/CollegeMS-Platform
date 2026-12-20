import { ActionForm, Submit } from "@/components/ActionForm";
import { Badge, Empty, PageHead, Section } from "@/components/ui";
import { myResults } from "@/lib/data";
import { fmtDateTime } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { reportIncident } from "../actions";

export const metadata = { title: "Support" };
type Incident = { id: string; code: string; category: string; detail: string; status: "open" | "in_progress" | "resolved"; admin_reply: string | null; created_at: string; courses: { code: string } | null };

export default async function Support() {
  await requireSession(["student"]);
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const [{ data }, results] = await Promise.all([
    sb.from("incidents").select("id, code, category, detail, status, admin_reply, created_at, courses(code)").order("created_at", { ascending: false }),
    myResults(),
  ]);
  const list = (data ?? []) as unknown as Incident[];
  const courses = results.filter((r) => r.status === "enrolled");
  const tone = { open: "warn", in_progress: "info", resolved: "good" } as const;
  return (
    <>
      <PageHead title={t.student.supportTitle} lead={t.student.supportLead} />
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <Section title={t.nav2.incidents}>
          {list.length === 0 ? <Empty>{t.common.none}</Empty> : (
            <ul className="space-y-3">
              {list.map((i) => (
                <li key={i.id} className="card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono text-navy">{i.code}</span>
                    <Badge tone={tone[i.status]}>{t.incidentStatus[i.status]}</Badge>
                    <span className="text-[0.8rem] text-subtle">{t.category[i.category as keyof typeof t.category]}{i.courses ? ` · ${i.courses.code}` : ""} · {fmtDateTime(i.created_at, lang)}</span>
                  </div>
                  <p className="mt-2 text-[0.9rem]">{i.detail}</p>
                  {i.admin_reply && <p className="quote-rule mt-2 text-[0.86rem] text-ink-soft"><b className="font-medium">{t.student.reply}:</b> {i.admin_reply}</p>}
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title={t.student.newIncident}>
          <ActionForm action={reportIncident} resetOnOk className="card space-y-3 p-4">
            <div>
              <label className="label" htmlFor="course">{t.student.course}</label>
              <select id="course" name="course" className="field">
                <option value="">{t.student.noCourse}</option>
                {courses.map((c) => <option key={c.enrollment_id} value={c.course_id}>{c.course_code} · {c.course_name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="category">{t.student.category}</label>
              <select id="category" name="category" className="field">
                {Object.entries(t.category).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="detail">{t.student.describe}</label>
              <textarea id="detail" name="detail" className="field" rows={4} required minLength={5} maxLength={1000} />
            </div>
            <Submit>{t.student.send}</Submit>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}
