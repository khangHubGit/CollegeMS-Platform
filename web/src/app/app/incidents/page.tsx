import { ActionForm, Submit } from "@/components/ActionForm";
import { Badge, Empty, PageHead } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { updateIncident } from "../actions";

export const metadata = { title: "Incidents" };
type I = { id: string; code: string; category: string; detail: string; status: "open" | "in_progress" | "resolved"; admin_reply: string | null; created_at: string; courses: { code: string } | null; members: { code: string; full_name: string } | null };

export default async function Incidents() {
  await requireSession(["admin"]);
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  const { data } = await sb.from("incidents").select("id, code, category, detail, status, admin_reply, created_at, courses(code), members:student_id(code, full_name)").order("status").order("created_at", { ascending: false });
  const list = (data ?? []) as unknown as I[];
  const tone = { open: "warn", in_progress: "info", resolved: "good" } as const;
  return (
    <>
      <PageHead title={t.admin.incidentsTitle} lead={t.admin.incidentsLead} />
      {list.length === 0 ? <Empty>{t.common.none}</Empty> : (
        <ul className="space-y-3">
          {list.map((i) => (
            <li key={i.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono text-navy">{i.code}</span>
                <Badge tone={tone[i.status]}>{t.incidentStatus[i.status]}</Badge>
                <span className="text-[0.8rem] text-subtle">{i.members?.code} · {i.members?.full_name} · {t.category[i.category as keyof typeof t.category]}{i.courses ? ` · ${i.courses.code}` : ""} · {fmtDateTime(i.created_at, lang)}</span>
              </div>
              <p className="mt-2 text-[0.9rem]">{i.detail}</p>
              <ActionForm action={updateIncident} className="mt-3 grid gap-2 sm:grid-cols-[160px_1fr_auto] sm:items-start">
                <input type="hidden" name="incident" value={i.id} />
                <select name="status" className="field h-9" defaultValue={i.status} aria-label={t.common.status}>
                  {(["open", "in_progress", "resolved"] as const).map((k) => <option key={k} value={k}>{t.incidentStatus[k]}</option>)}
                </select>
                <input name="reply" className="field h-9" defaultValue={i.admin_reply ?? ""} placeholder={t.student.reply} maxLength={1000} aria-label={t.student.reply} />
                <Submit className="btn btn-outline btn-sm h-9">{t.common.save}</Submit>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
