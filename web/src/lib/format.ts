import type { Lang } from "./dict";

export const TZ = "Asia/Ho_Chi_Minh";

export function vnd(n: number | null | undefined, lang: Lang = "vi") {
  const v = Number(n ?? 0);
  return lang === "en" ? `${v.toLocaleString("en-US")}\u00a0₫` : `${v.toLocaleString("vi-VN")}\u00a0đ`;
}

export function fmtDate(d: string | Date | null | undefined, lang: Lang = "vi") {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtDateTime(d: string | Date | null | undefined, lang: Lang = "vi") {
  if (!d) return "—";
  return new Date(d).toLocaleString(lang === "en" ? "en-GB" : "vi-VN", {
    timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export function mark(n: number | string | null | undefined) {
  if (n === null || n === undefined || n === "") return "—";
  return Number(n).toFixed(2);
}

/** Credit-weighted GPA on the 10-point and 4-point scales (BR-15). */
export function gpa(rows: { credits: number; mark: number | null; grade_point: number | null }[]) {
  const graded = rows.filter((r) => r.mark !== null);
  const credits = graded.reduce((s, r) => s + r.credits, 0);
  if (!credits) return { gpa10: null, gpa4: null, credits: 0 };
  const g10 = graded.reduce((s, r) => s + Number(r.mark) * r.credits, 0) / credits;
  const g4 = graded.reduce((s, r) => s + Number(r.grade_point) * r.credits, 0) / credits;
  return { gpa10: g10, gpa4: g4, credits };
}
