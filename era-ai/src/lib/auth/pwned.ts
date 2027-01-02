/**
 * Leaked-password check (what Supabase Auth's "leaked password protection" did, now on Era's own worker).
 *
 * Uses the Pwned Passwords range API with k-anonymity: only the first 5 hex characters of the password's SHA-1 leave
 * the worker, never the password or its full hash, and Add-Padding hides the real size of the answer. If the service
 * is slow or down the check is skipped (fail open), so sign-up never breaks because of it.
 */

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 3000;

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** How many times the password appears in known breaches; 0 when it doesn't, null when the check couldn't run. */
export async function pwnedCount(password: string, f: Fetch = fetch): Promise<number | null> {
  try {
    const hash = await sha1Hex(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const res = await f(RANGE_URL + prefix, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    for (const line of (await res.text()).split("\n")) {
      const [s, n] = line.trim().split(":");
      if (s === suffix) return Number(n) || 0; // padding entries have a count of 0
    }
    return 0;
  } catch {
    return null;
  }
}

/** True only when the password is known to be breached (a failed check counts as not breached). */
export async function isPwnedPassword(password: string, f: Fetch = fetch): Promise<boolean> {
  return ((await pwnedCount(password, f)) ?? 0) > 0;
}

/**
 * The new password in a Convex Auth proxy request (/api/auth), for the flows that set one: sign-up and reset with a
 * code. Sign-in, codes and refreshes return null: an existing password isn't re-checked at sign-in.
 */
export function newPasswordIn(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const { action, args } = body as { action?: unknown; args?: { params?: Record<string, unknown> } };
  if (action !== "auth:signIn") return null;
  const params = args?.params;
  if (!params) return null;
  if (params.flow === "signUp" && typeof params.password === "string") return params.password;
  if (params.flow === "reset-verification" && typeof params.newPassword === "string") return params.newPassword;
  return null;
}

/** The error code the browser maps to customer copy (friendlyAuthError). */
export const PWNED_PASSWORD = "PwnedPassword";
