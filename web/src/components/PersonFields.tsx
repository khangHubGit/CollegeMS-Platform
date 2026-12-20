import type { Dict } from "@/lib/dict";

type P = { full_name?: string; email?: string | null; phone?: string | null; gender?: string | null; birth_date?: string | null; address?: string | null; cohort?: string | null; title?: string | null; department?: string | null };

export function PersonFields({ t, role, p = {} }: { t: Dict; role: "student" | "lecturer" | "admin"; p?: P }) {
  const a = t.admin;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div><label className="label">{a.fullName}</label><input name="full_name" className="field" defaultValue={p.full_name} required minLength={2} maxLength={100} /></div>
      <div><label className="label">{t.auth.email}</label><input name="email" type="email" className="field" defaultValue={p.email ?? ""} /></div>
      <div><label className="label">{a.phone}</label><input name="phone" className="field" defaultValue={p.phone ?? ""} pattern="[0-9+ .\-]{8,20}" /></div>
      <div>
        <label className="label">{a.gender}</label>
        <select name="gender" className="field" defaultValue={p.gender ?? ""}>
          <option value="">—</option>
          {Object.entries(a.genders).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {role !== "admin" && <div><label className="label">{a.birth}</label><input name="birth_date" type="date" className="field" defaultValue={p.birth_date ?? ""} /></div>}
      {role !== "admin" && <div><label className="label">{a.address}</label><input name="address" className="field" defaultValue={p.address ?? ""} maxLength={255} /></div>}
      {role === "student" && <div><label className="label">{a.cohort}</label><input name="cohort" className="field" defaultValue={p.cohort ?? ""} maxLength={20} /></div>}
      {role === "lecturer" && <div><label className="label">{a.title}</label><input name="title" className="field" defaultValue={p.title ?? ""} maxLength={20} /></div>}
      {role === "lecturer" && <div><label className="label">{a.department}</label><input name="department" className="field" defaultValue={p.department ?? ""} maxLength={100} /></div>}
    </div>
  );
}
