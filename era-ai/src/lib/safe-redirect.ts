/**
 * Validates a same-site relative redirect target (typically a `next`/`return` query parameter) before
 * it's used in a redirect. Shared by the auth callback route, the auth form and the early-access page.
 *
 * SECURITY (part-A finding 1): the old check in each of those three places was
 * `value.startsWith("/") && !value.startsWith("//")`, which is not enough:
 *   - `/\evil.example/login` starts with "/", not "//" — but the WHATWG URL parser (what both
 *     `new URL()` and browsers use) normalizes a leading backslash the same as a forward slash, so this
 *     resolves to `https://evil.example/login`.
 *   - `/%09/evil.example` decodes (by the time a query param reaches this function) to a string with an
 *     embedded TAB character; the URL spec strips ASCII tab/newline/CR from a URL before parsing it, so
 *     this also collapses to `//evil.example` — a scheme-relative (protocol-relative) URL.
 * Fix: reject backslashes and C0 control characters outright, then parse what's left against a fixed,
 * opaque base with the URL constructor and require the parsed origin to still be that same opaque base —
 * the one thing a same-site relative path can never change.
 */
export function safeNext(value: string | null | undefined, fallback = "/create"): string {
  if (!value) return fallback;
  // Backslash, and any ASCII control character (tab, CR, LF, NUL, ...): the WHATWG URL parser treats
  // these specially (normalizing "\" to "/", stripping tab/CR/LF entirely), which is exactly how the
  // bypasses above work. Refuse them before any parsing happens.
  if (/[\\\x00-\x1f]/.test(value)) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  try {
    const OPAQUE_BASE = "https://safe-redirect.invalid";
    const u = new URL(value, OPAQUE_BASE);
    if (u.origin !== OPAQUE_BASE) return fallback;
    const rel = `${u.pathname}${u.search}${u.hash}`;
    return rel.startsWith("/") ? rel : fallback;
  } catch {
    return fallback;
  }
}
