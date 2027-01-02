import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "./rate-limit";
import { siteUrl } from "./site";

export { clientIp };

export function jsonError(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/**
 * Returns a 429 response when the caller exceeds the limit, otherwise null. Signed-in callers are counted by `who`
 * (their account), so that people who share an address do not use up each other's requests.
 */
export function limit(req: Request, bucket: string, max: number, windowMs = 60_000, who?: string) {
  const { ok, retryAfter } = rateLimit(`${bucket}:${who ? `account:${who}` : clientIp(req)}`, max, windowMs);
  if (ok) return null;
  return NextResponse.json(
    { error: "Too many requests. Please wait a moment and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

/**
 * Basic CSRF defence for JSON endpoints: browsers always send Origin on
 * cross-site POSTs, so reject any Origin that is not this site.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (curl, server-to-server)
  try {
    return new URL(origin).host === new URL(req.url).host || origin === siteUrl();
  } catch {
    return false;
  }
}

export async function readJson(req: Request, maxBytes = 32_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("Payload too large");
  return JSON.parse(text);
}
