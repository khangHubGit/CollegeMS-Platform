/** Lecturers and students sign in with institution code + user code; Auth needs an email, so we derive one. */
export function loginEmail(slug: string, code: string) {
  return `${code.trim().toLowerCase()}@${slug.trim().toLowerCase()}.collegems.app`;
}
