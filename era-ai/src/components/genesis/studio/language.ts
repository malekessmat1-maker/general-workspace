/** Does somebody write Arabic? What stands in quotation marks is a title or a name, and does not decide it. */
export function isArabic(request: string): boolean {
  const own = request.replace(/"[^"]*"|“[^”]*”|«[^»]*»/g, " ");
  return /[\u0600-\u06ff]/.test(/\p{L}/u.test(own) ? own : request);
}

/** What the engine says, as a sentence of its own. */
export const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?؟]["”]?$/.test(s) ? "" : ".");
