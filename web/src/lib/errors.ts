import type { Dict } from "./dict";

/** The database sends rule details as bare values; these add the words a reader needs. */
function readable(t: Dict, code: string, detail: string) {
  if (code === "BR-09" || code === "BR-10-clash") {
    // "IT007 1 1-3" = course, weekday, first and last period
    const m = /^(.+) ([1-7]) (\d+)-(\d+)$/.exec(detail);
    if (m) return `${m[1]} (${t.days[Number(m[2])]}, ${t.common.period} ${m[3]}–${m[4]})`;
  }
  if (code === "BR-08-capacity") {
    // "IT011 3" = course, capacity
    const m = /^(.+) (\d+)$/.exec(detail);
    if (m) return `${m[1]} (${m[2]}/${m[2]})`;
  }
  return detail;
}

/** Turns a Postgres error raised by app.fail('BR-xx', detail) into a sentence. */
export function ruleMessage(t: Dict, error: { message?: string; details?: string | null } | null | undefined) {
  if (!error) return null;
  const code = error.message ?? "";
  const detail = error.details ?? "";
  const template = (t.errors as Record<string, string>)[code];
  if (template) return template.replace("{d}", () => readable(t, code, detail));
  return t.errors.unknown.replace("{d}", () => code);
}
