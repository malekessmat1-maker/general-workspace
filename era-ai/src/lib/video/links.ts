import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Short-lived, signed links to a customer's private upload, so the video
 * provider can fetch reference images without storage ever being made public.
 * The token carries only the storage key and an expiry; the route that serves
 * it streams the bytes and nothing else.
 */

const b64url = (b: Buffer) => b.toString("base64url");

export function signFileLink(secret: string, key: string, expiresAt: number): string {
  const payload = b64url(Buffer.from(JSON.stringify({ k: key, e: expiresAt })));
  const mac = b64url(createHmac("sha256", secret).update(`file-link:${payload}`).digest());
  return `${payload}.${mac}`;
}

/** Returns the storage key, or null if the token is forged, malformed or expired. */
export function verifyFileLink(secret: string, token: string, nowSeconds = Math.floor(Date.now() / 1000)): string | null {
  if (!secret || typeof token !== "string" || token.length > 1200) return null;
  const [payload, mac, extra] = token.split(".");
  if (!payload || !mac || extra !== undefined) return null;
  const expected = createHmac("sha256", secret).update(`file-link:${payload}`).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const { k, e } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { k?: unknown; e?: unknown };
    if (typeof k !== "string" || typeof e !== "number" || e < nowSeconds) return null;
    return k;
  } catch {
    return null;
  }
}
