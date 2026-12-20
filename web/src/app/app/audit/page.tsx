import { Empty, PageHead, TableWrap } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Audit log" };
type Row = { id: number; action: string; entity: string; entity_id: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null; at: string; members: { code: string; full_name: string } | null };
const skip = new Set(["id", "institution_id", "created_at", "member_id", "fee"]);

function diff(r: Row) {
  if (r.action === "update" && r.before && r.after) {
    return Object.keys(r.after).filter((k) => !skip.has(k) && JSON.stringify(r.before![k]) !== JSON.stringify(r.after![k]))
      .map((k) => `${k}: ${fmt(r.before![k])} → ${fmt(r.after![k])}`).join(" · ");
  }
  const row = r.after ?? r.before ?? {};
  return ["code", "name", "full_name", "status", "mark", "amount", "new_mark"].filter((k) => k in row && row[k] !== null).map((k) => `${k}: ${fmt(row[k])}`).join(" · ");
}
const fmt = (v: unknown) => (v === null || v === undefined ? "∅" : typeof v === "string" && v.length > 40 ? `${v.slice(0, 40)}…` : String(v));

export default async function Audit({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireSession(["admin"]);
  const { t, lang } = await getDict();
  const page = Math.max(0, Number((await searchParams).page) || 0);
  const sb = await supabaseServer();
  const { data } = await sb.from("audit_log").select("id, action, entity, entity_id, before, after, at, members:actor_member_id(code, full_name)").order("at", { ascending: false }).range(page * 50, page * 50 + 49);
  const list = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHead title={t.admin.auditTitle} lead={t.admin.auditLead} />
      {list.length === 0 ? <Empty>{t.common.none}</Empty> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>{t.common.date}</th><th>{t.admin.actor}</th><th>{t.admin.action}</th><th>{t.admin.entity}</th><th>{t.admin.changes}</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-muted">{fmtDateTime(r.at, lang)}</td>
                  <td className="whitespace-nowrap">{r.members ? `${r.members.code} · ${r.members.full_name}` : t.admin.system}</td>
                  <td><span className="mono">{r.action}</span></td>
                  <td><span className="mono text-navy">{r.entity}</span></td>
                  <td className="mono text-[0.78rem] text-ink-soft">{diff(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
      <div className="mt-4 flex gap-3 text-[0.86rem]">
        {page > 0 && <a className="link" href={`/app/audit?page=${page - 1}`}>←</a>}
        {list.length === 50 && <a className="link" href={`/app/audit?page=${page + 1}`}>→</a>}
      </div>
    </>
  );
}
