import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifies a provider webhook exactly as Motionvid documents it:
 *  - Standard Webhooks: headers webhook-id / webhook-timestamp / webhook-signature,
 *    HMAC-SHA256 over "{id}.{timestamp}.{rawBody}" with the base64 secret
 *    (an optional "whsec_" prefix is stripped), signatures "v1,<base64>" separated by spaces;
 *  - legacy: X-MotionVid-Signature = hex HMAC-SHA256 of the raw body with the secret.
 * The webhook is only a hint — the handler always re-reads the job from the API —
 * so a replayed delivery can't change a result.
 */

export const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

export type VerifiedWebhook = { eventId: string; event: string | null; providerJobId: string | null };

const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

function standardKey(secret: string): Buffer {
  return Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
}

export function signStandard(secret: string, id: string, timestamp: number, body: string): string {
  return "v1," + createHmac("sha256", standardKey(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
}

export function signLegacy(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

function parse(body: string): { event: string | null; providerJobId: string | null } {
  try {
    const j = JSON.parse(body) as { event?: unknown; data?: { videoId?: unknown; id?: unknown } };
    const id = j.data?.videoId ?? j.data?.id;
    return { event: typeof j.event === "string" ? j.event : null, providerJobId: typeof id === "string" ? id : null };
  } catch {
    return { event: null, providerJobId: null };
  }
}

export function verifyWebhook(
  secret: string,
  headers: { get(name: string): string | null },
  body: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifiedWebhook | null {
  if (!secret) return null;
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sig = headers.get("webhook-signature");
  if (id && ts && sig) {
    const t = Number(ts);
    if (!Number.isInteger(t) || Math.abs(nowSeconds - t) > WEBHOOK_TOLERANCE_SECONDS) return null;
    const expected = Buffer.from(signStandard(secret, id, t, body).slice(3), "base64");
    const match = sig.split(" ").some((part) => {
      const [version, value] = part.split(",", 2);
      return version === "v1" && !!value && safeEqual(Buffer.from(value, "base64"), expected);
    });
    return match ? { eventId: `std:${id}`.slice(0, 200), ...parse(body) } : null;
  }
  const legacy = headers.get("x-motionvid-signature");
  if (legacy && /^[0-9a-f]{64}$/i.test(legacy.trim())) {
    const expected = Buffer.from(signLegacy(secret, body), "hex");
    if (!safeEqual(Buffer.from(legacy.trim(), "hex"), expected)) return null;
    return { eventId: "legacy:" + createHash("sha256").update(body).digest("hex"), ...parse(body) };
  }
  return null;
}
