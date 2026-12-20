import type { Dict } from "@/lib/dict";

type C = { code?: string; name?: string; description?: string | null; credits?: number; fee_per_credit?: number; capacity?: number; day_of_week?: number; period_start?: number; period_end?: number; room?: string | null };

export function CourseFields({ t, c = {} }: { t: Dict; c?: C }) {
  const a = t.admin;
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <div><label className="label">{t.common.code}</label><input name="code" className="field uppercase" defaultValue={c.code} required pattern="[A-Za-z0-9-]{2,12}" /></div>
      <div className="sm:col-span-3"><label className="label">{t.common.name}</label><input name="name" className="field" defaultValue={c.name} required maxLength={150} /></div>
      <div className="sm:col-span-4"><label className="label">{t.common.detail}</label><input name="description" className="field" defaultValue={c.description ?? ""} maxLength={500} /></div>
      <div><label className="label">{t.common.credits}</label><input name="credits" type="number" min={1} max={10} className="field" defaultValue={c.credits ?? 3} required /></div>
      <div><label className="label">{a.feePerCredit}</label><input name="fee_per_credit" type="number" min={0} step={1000} className="field" defaultValue={c.fee_per_credit ?? 650000} required /></div>
      <div><label className="label">{t.common.capacity}</label><input name="capacity" type="number" min={1} max={500} className="field" defaultValue={c.capacity ?? 40} required /></div>
      <div><label className="label">{t.common.room}</label><input name="room" className="field" defaultValue={c.room ?? ""} maxLength={20} /></div>
      <div>
        <label className="label">{a.day}</label>
        <select name="day_of_week" className="field" defaultValue={c.day_of_week ?? 1}>{[1, 2, 3, 4, 5, 6, 7].map((d) => <option key={d} value={d}>{t.days[d]}</option>)}</select>
      </div>
      <div><label className="label">{a.from}</label><input name="period_start" type="number" min={1} max={12} className="field" defaultValue={c.period_start ?? 1} required /></div>
      <div><label className="label">{a.to}</label><input name="period_end" type="number" min={1} max={12} className="field" defaultValue={c.period_end ?? 3} required /></div>
    </div>
  );
}
