import Link from "next/link";
import { ActionForm, Submit } from "@/components/ActionForm";
import { Stat } from "@/components/Stat";
import { TermPicker } from "@/components/TermPicker";
import { Badge, Empty, PageHead, Section, TableWrap } from "@/components/ui";
import { balances } from "@/lib/data";
import { fmtDate, fmtDateTime, vnd } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { getTerms } from "@/lib/terms";
import { recordPayment } from "../actions";

export const metadata = { title: "Tuition" };
type PaymentRow = { id: string; amount: number; method: string; note: string | null; paid_at: string; members: { code: string; full_name: string } | null };

export default async function Tuition({ searchParams }: { searchParams: Promise<{ term?: string; overdue?: string }> }) {
  const s = await requireSession(["student", "admin"]);
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const { terms, term } = await getTerms(sp.term);
  if (!term) return <Empty>{t.common.none}</Empty>;
  const sb = await supabaseServer();
  const [rows, { data: pay }] = await Promise.all([
    balances(term.id),
    sb.from("payments").select("id, amount, method, note, paid_at, members:student_id(code, full_name)").eq("term_id", term.id).order("paid_at", { ascending: false }).limit(s.role === "admin" ? 30 : 100),
  ]);
  const payments = (pay ?? []) as unknown as PaymentRow[];
  const picker = <TermPicker terms={terms} current={term} base="/app/tuition" label={t.common.term} />;

  if (s.role === "student") {
    const b = rows[0];
    return (
      <>
        <PageHead title={t.student.tuitionTitle} lead={t.student.tuitionLead} actions={picker} />
        <div className="mb-8 grid gap-3 sm:grid-cols-3">
          <Stat label={t.student.due} value={vnd(b?.due ?? 0, lang)} hint={`${t.student.dueBy} ${fmtDate(term.fee_due_on, lang)}`} />
          <Stat label={t.student.paid} value={vnd(b?.paid ?? 0, lang)} />
          <Stat label={t.student.balance} value={vnd(b?.balance ?? 0, lang)} tone={b?.overdue ? "bad" : (b?.balance ?? 0) <= 0 ? "good" : undefined} hint={b?.overdue ? t.student.overdue : undefined} />
        </div>
        <Section title={t.student.payments}>
          {payments.length === 0 ? <Empty>{t.common.none}</Empty> : <PaymentTable rows={payments} t={t} lang={lang} showStudent={false} />}
        </Section>
      </>
    );
  }

  const onlyOverdue = sp.overdue === "1";
  const list = onlyOverdue ? rows.filter((r) => r.overdue) : rows;
  const total = rows.reduce((a, r) => ({ due: a.due + Number(r.due), paid: a.paid + Number(r.paid) }), { due: 0, paid: 0 });
  return (
    <>
      <PageHead title={t.admin.tuitionTitle} lead={t.admin.tuitionLead} actions={picker} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label={t.student.due} value={vnd(total.due, lang)} hint={`${t.student.dueBy} ${fmtDate(term.fee_due_on, lang)}`} />
        <Stat label={t.admin.collected} value={vnd(total.paid, lang)} />
        <Stat label={t.admin.outstanding} value={vnd(total.due - total.paid, lang)} hint={`${rows.filter((r) => r.overdue).length} ${t.admin.overdueStudents}`} tone={rows.some((r) => r.overdue) ? "bad" : "good"} />
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <Section
          title={t.nav2.tuition}
          aside={<Link className="link text-[0.84rem]" href={`/app/tuition?term=${term.id}${onlyOverdue ? "" : "&overdue=1"}`}>{onlyOverdue ? t.common.total : t.admin.onlyOverdue}</Link>}
        >
          <TableWrap>
            <table className="table">
              <thead><tr><th>{t.common.code}</th><th>{t.common.name}</th><th className="text-right">{t.student.due}</th><th className="text-right">{t.student.paid}</th><th className="text-right">{t.student.balance}</th><th /></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.student_id}>
                    <td className="mono text-navy">{r.student_code}</td>
                    <td>{r.student_name}</td>
                    <td className="tabular text-right">{vnd(r.due, lang)}</td>
                    <td className="tabular text-right">{vnd(r.paid, lang)}</td>
                    <td className={`tabular text-right font-medium ${r.balance > 0 ? "text-ink" : "text-good"}`}>{vnd(r.balance, lang)}</td>
                    <td>{r.overdue && <Badge tone="bad">{t.student.overdue}</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Section>
        <Section title={t.admin.record}>
          <ActionForm action={recordPayment} resetOnOk className="card space-y-3 p-4">
            <input type="hidden" name="term" value={term.id} />
            <div>
              <label className="label" htmlFor="student">{t.common.students}</label>
              <select id="student" name="student" className="field" required>
                {rows.map((r) => <option key={r.student_id} value={r.student_id}>{r.student_code} · {r.student_name} ({vnd(r.balance, lang)})</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="amount">{t.admin.amount}</label><input id="amount" name="amount" inputMode="numeric" className="field tabular" required /></div>
            <div>
              <label className="label" htmlFor="method">{t.admin.method}</label>
              <select id="method" name="method" className="field">{Object.entries(t.method).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </div>
            <div><label className="label" htmlFor="note">{t.admin.note}</label><input id="note" name="note" className="field" maxLength={200} /></div>
            <Submit>{t.admin.record}</Submit>
          </ActionForm>
        </Section>
      </div>
      <Section title={t.student.payments}>
        {payments.length === 0 ? <Empty>{t.common.none}</Empty> : <PaymentTable rows={payments} t={t} lang={lang} showStudent />}
      </Section>
    </>
  );
}

function PaymentTable({ rows, t, lang, showStudent }: {
  rows: { id: string; amount: number; method: string; note: string | null; paid_at: string; members: { code: string; full_name: string } | null }[];
  t: Awaited<ReturnType<typeof getDict>>["t"]; lang: "vi" | "en"; showStudent: boolean;
}) {
  return (
    <TableWrap>
      <table className="table">
        <thead><tr><th>{t.common.date}</th>{showStudent && <th>{t.common.students}</th>}<th>{t.admin.method}</th><th className="text-right">{t.admin.amount}</th><th>{t.admin.note}</th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="text-muted">{fmtDateTime(p.paid_at, lang)}</td>
              {showStudent && <td><span className="mono text-navy">{p.members?.code}</span> {p.members?.full_name}</td>}
              <td>{t.method[p.method as keyof typeof t.method]}</td>
              <td className={`tabular text-right ${p.amount < 0 ? "text-bad" : ""}`}>{vnd(p.amount, lang)}</td>
              <td className="text-muted">{p.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}
