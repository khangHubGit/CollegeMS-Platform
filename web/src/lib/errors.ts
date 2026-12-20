import type { Dict } from "./dict";

/** Turns a Postgres error raised by app.fail('BR-xx', detail) into a sentence. */
export function ruleMessage(t: Dict, error: { message?: string; details?: string | null } | null | undefined) {
  if (!error) return null;
  const code = error.message ?? "";
  const detail = error.details ?? "";
  const template = (t.errors as Record<string, string>)[code];
  if (template) return template.replace("{d}", detail);
  return t.errors.unknown.replace("{d}", code);
}
