import { Empty, PageHead, TableWrap } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Reviews" };
type Summary = { course_id: string; course_code: string; course_name: string; reviews: number; avg_rating: number | null; comments: string[] | null };
type Review = { id: string; rating: number; comment: string; created_at: string; lecturers: { members: { code: string; full_name: string } | null } | null; enrollments: { courses: { code: string } | null } | null };

const stars = (n: number) => "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));

export default async function Reviews() {
  const s = await requireSession(["lecturer", "admin"]);
  const { t, lang } = await getDict();
  const sb = await supabaseServer();
  if (s.role === "lecturer") {
    const { data } = await sb.rpc("my_review_summary");
    const list = (data ?? []) as Summary[];
    return (
      <>
        <PageHead title={t.lecturer.reviewsTitle} lead={t.lecturer.reviewsLead} />
        {list.length === 0 ? <Empty>{t.common.none}</Empty> : (
          <ul className="space-y-4">
            {list.map((c) => (
              <li key={c.course_id} className="card p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p><span className="mono text-navy">{c.course_code}</span> <span className="font-medium">{c.course_name}</span></p>
                  <p className="text-[0.9rem]">
                    {c.avg_rating ? <><span className="text-bronze" aria-hidden>{stars(Number(c.avg_rating))}</span> <b className="tabular font-medium">{Number(c.avg_rating).toFixed(1)}</b></> : "—"}{" "}
                    <span className="text-muted">· {c.reviews} {t.lecturer.count}</span>
                  </p>
                </div>
                {c.comments && <ul className="mt-3 space-y-2">{c.comments.map((m, i) => <li key={i} className="quote-rule text-[0.9rem] text-ink-soft">{m}</li>)}</ul>}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }
  const { data } = await sb.from("lecturer_reviews")
    .select("id, rating, comment, created_at, lecturers(members(code, full_name)), enrollments(courses(code))")
    .order("created_at", { ascending: false });
  const list = (data ?? []) as unknown as Review[];
  return (
    <>
      <PageHead title={t.admin.reviewsTitle} />
      {list.length === 0 ? <Empty>{t.common.none}</Empty> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>{t.common.date}</th><th>{t.common.lecturer}</th><th>{t.student.course}</th><th>{t.student.rating}</th><th>{t.student.comment}</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="text-muted">{fmtDate(r.created_at, lang)}</td>
                  <td>{r.lecturers?.members?.full_name}</td>
                  <td className="mono text-navy">{r.enrollments?.courses?.code}</td>
                  <td className="text-bronze" aria-label={`${r.rating}/5`}>{stars(r.rating)}</td>
                  <td>{r.comment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
