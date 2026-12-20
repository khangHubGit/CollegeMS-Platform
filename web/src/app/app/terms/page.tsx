import { ActionForm, Submit } from "@/components/ActionForm";
import { Badge, PageHead } from "@/components/ui";
import type { Dict } from "@/lib/dict";
import { fmtDate } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { getTerms, windowOpen, type Term } from "@/lib/terms";
import { saveTerm } from "../actions";

export const metadata = { title: "Terms" };
const day = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);

function TermFields({ t, x }: { t: Dict; x?: Term }) {
  const a = t.admin;
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <div><label className="label">{t.common.code}</label><input name="code" className="field" defaultValue={x?.code} required maxLength={20} /></div>
      <div className="sm:col-span-2"><label className="label">{t.common.name}</label><input name="name" className="field" defaultValue={x?.name} required maxLength={80} /></div>
      <div><label className="label">{a.creditCap}</label><input name="credit_cap" type="number" min={1} max={40} className="field" defaultValue={x?.credit_cap ?? 24} required /></div>
      <div><label className="label">{a.starts}</label><input name="starts_on" type="date" className="field" defaultValue={x?.starts_on} required /></div>
      <div><label className="label">{a.ends}</label><input name="ends_on" type="date" className="field" defaultValue={x?.ends_on} required /></div>
      <div><label className="label">{a.enrollOpens}</label><input name="enroll_opens_at" type="date" className="field" defaultValue={x ? day(x.enroll_opens_at) : undefined} required /></div>
      <div><label className="label">{a.enrollCloses}</label><input name="enroll_closes_at" type="date" className="field" defaultValue={x ? day(x.enroll_closes_at) : undefined} required /></div>
      <div><label className="label">{a.feeDue}</label><input name="fee_due_on" type="date" className="field" defaultValue={x?.fee_due_on} required /></div>
    </div>
  );
}

export default async function Terms() {
  await requireSession(["admin"]);
  const { t, lang } = await getDict();
  const { terms } = await getTerms();
  return (
    <>
      <PageHead title={t.admin.termsTitle} lead={t.admin.termsLead} />
      <details className="card mb-6 p-4">
        <summary className="cursor-pointer font-medium text-navy">+ {t.admin.newTerm}</summary>
        <ActionForm action={saveTerm} resetOnOk className="mt-4 space-y-3"><TermFields t={t} /><Submit>{t.common.add}</Submit></ActionForm>
      </details>
      <ul className="space-y-3">
        {terms.map((x) => (
          <li key={x.id} className="card p-4">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-medium">{x.name}</span>
                <span className="mono text-subtle">{x.code}</span>
                <span className="text-[0.84rem] text-muted">{fmtDate(x.starts_on, lang)} → {fmtDate(x.ends_on, lang)}</span>
                <Badge tone={windowOpen(x) ? "good" : "muted"}>{t.student.window}: {windowOpen(x) ? t.student.windowOpen : t.student.windowClosed}</Badge>
                <span className="text-[0.84rem] text-muted">{t.admin.feeDue} {fmtDate(x.fee_due_on, lang)} · {t.admin.creditCap} {x.credit_cap}</span>
              </summary>
              <ActionForm action={saveTerm} className="mt-4 space-y-3"><input type="hidden" name="id" value={x.id} /><TermFields t={t} x={x} /><Submit>{t.common.save}</Submit></ActionForm>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
