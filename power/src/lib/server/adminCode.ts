import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Case-insensitive: the code box capitalises letters on phone keyboards. */
export function isAdminCode(input: string) {
  const expected = process.env.ADMIN_ACCESS_CODE?.trim();
  if (!expected) return false;
  return timingSafeEqual(digest(input.trim().toLowerCase()), digest(expected.toLowerCase()));
}

// Per-instance limiter. Use a shared store (e.g. Upstash) when running several instances.
const attempts = new Map<string, { n: number; reset: number }>();
export function codeAttemptsExceeded(ip: string) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.reset < now) {
    attempts.set(ip, { n: 1, reset: now + 15 * 60_000 });
    return false;
  }
  return ++a.n > Number(process.env.POWER_CODE_ATTEMPTS ?? 12);
}
