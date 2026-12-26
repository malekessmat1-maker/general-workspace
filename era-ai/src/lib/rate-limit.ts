/**
 * Fixed-window rate limiter kept in process memory. Adequate for a single
 * instance; for multi-instance deployments swap the Map for a shared store
 * such as Redis/Upstash (same interface). See HANDOVER.md.
 */
type Window = { count: number; resetAt: number };
const windows = new Map<string, Window>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    if (windows.size > 10_000) {
      for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
    }
    return { ok: true, retryAfter: 0 };
  }
  current.count += 1;
  return { ok: current.count <= limit, retryAfter: Math.ceil((current.resetAt - now) / 1000) };
}

/** The caller's address, as the network in front of this site gives it. */
export function clientIp(req: Request): string {
  const seen = req.headers.get("cf-connecting-ip")?.trim();
  if (seen) return seen;
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
