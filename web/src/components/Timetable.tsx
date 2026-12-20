import type { Dict } from "@/lib/dict";

export type Slot = { id: string; code: string; name: string; day_of_week: number; period_start: number; period_end: number; room: string | null; sub?: string | null };

// Weekly grid: Monday–Saturday × periods 1–12 (morning 1–6, afternoon 7–12), as Vietnamese timetables are laid out.
export function Timetable({ slots, t }: { slots: Slot[]; t: Dict }) {
  const days = [1, 2, 3, 4, 5, 6];
  const periods = Array.from({ length: 12 }, (_, i) => i + 1);
  return (
    <div className="card overflow-x-auto">
      <div className="grid min-w-[760px]" style={{ gridTemplateColumns: "56px repeat(6, 1fr)", gridTemplateRows: `36px repeat(12, 34px)` }}>
        <div className="border-b border-line bg-inset" />
        {days.map((d) => (
          <div key={d} className="border-b border-l border-line bg-inset px-2 py-2 text-center text-[0.8rem] font-medium text-muted">{t.days[d]}</div>
        ))}
        {periods.map((p) => (
          <div key={p} className={`px-2 pt-1 text-right text-[0.72rem] text-subtle ${p === 7 ? "border-t border-line-strong" : "border-t border-[#f1eee6]"}`} style={{ gridColumn: 1, gridRow: p + 1 }}>
            {p}
          </div>
        ))}
        {days.map((d) =>
          periods.map((p) => (
            <div key={`${d}-${p}`} className={`border-l border-line ${p === 7 ? "border-t border-line-strong" : "border-t border-[#f1eee6]"}`} style={{ gridColumn: d + 1, gridRow: p + 1 }} />
          )),
        )}
        {slots.filter((s) => s.day_of_week <= 6).map((s) => (
          <div
            key={s.id}
            className="m-[3px] overflow-hidden rounded-md border border-[#c9d3e0] bg-[#eef2f7] px-2 py-1.5"
            style={{ gridColumn: s.day_of_week + 1, gridRow: `${s.period_start + 1} / ${s.period_end + 2}` }}
          >
            <p className="mono text-[0.72rem] text-navy">{s.code}</p>
            <p className="text-[0.8rem] leading-snug font-medium text-ink">{s.name}</p>
            <p className="text-[0.72rem] text-muted">
              {t.common.period} {s.period_start}–{s.period_end}{s.room ? ` · ${s.room}` : ""}
            </p>
            {s.sub && <p className="truncate text-[0.72rem] text-subtle">{s.sub}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function slotText(t: Dict, c: { day_of_week: number; period_start: number; period_end: number; room?: string | null }) {
  return `${t.days[c.day_of_week]}, ${t.common.period} ${c.period_start}–${c.period_end}${c.room ? ` · ${c.room}` : ""}`;
}
