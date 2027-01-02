import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * The runner's copy of src/lib/box/sign.ts (verification side). Signed string:
 * `METHOD\nPATH\nTIMESTAMP\nNONCE\nSHA256(BODY)`, HMAC-SHA256 with ERA_BOX_SECRET, hex.
 * tests/box.test.ts checks the two implementations agree.
 */

export const SIGNATURE_HEADER = "x-era-box-signature";
export const TIMESTAMP_HEADER = "x-era-box-timestamp";
export const NONCE_HEADER = "x-era-box-nonce";
export const MAX_SKEW_SECONDS = 300;

const sha256 = (body) => createHash("sha256").update(body).digest("hex");

export function sign(secret, method, path, timestamp, nonce, body) {
  const text = [method.toUpperCase(), path, timestamp, nonce, sha256(body)].join("\n");
  return createHmac("sha256", secret).update(text).digest("hex");
}

/**
 * Verifies one request. `seen` is a Map of nonce -> expiry (ms) used to refuse replays within the window.
 * Returns null when the request is good, otherwise the reason.
 */
export function verifyRequest(secret, method, path, headers, body, seen, now = Date.now()) {
  const timestamp = headers[TIMESTAMP_HEADER];
  const nonce = headers[NONCE_HEADER];
  const signature = headers[SIGNATURE_HEADER];
  if (typeof timestamp !== "string" || typeof nonce !== "string" || typeof signature !== "string") return "missing";
  if (!/^\d{1,12}$/.test(timestamp) || !/^[0-9a-f]{16,64}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(signature)) return "missing";
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_SKEW_SECONDS) return "stale";
  const expected = Buffer.from(sign(secret, method, path, timestamp, nonce, body), "hex");
  const given = Buffer.from(signature, "hex");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "bad-signature";
  if (seen) {
    for (const [n, until] of seen) if (until < now) seen.delete(n);
    if (seen.has(nonce)) return "replayed";
    seen.set(nonce, now + 2 * MAX_SKEW_SECONDS * 1000);
  }
  return null;
}
