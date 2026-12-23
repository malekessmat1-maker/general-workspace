/**
 * Request signing between Era and Era Box (the Modal endpoint or the Docker runner): HMAC-SHA256 with
 * ERA_BOX_SECRET, using WebCrypto only, so it runs the same on Node, Vercel and Cloudflare Workers.
 *
 * The signed string is `METHOD\nPATH\nTIMESTAMP\nNONCE\nSHA256(BODY)`, so a captured request can't be
 * replayed against another path, with another body, after five minutes, or (the receiver keeps the nonces it
 * has seen for that window) twice. The receivers have their own copies: box/runner/sign.mjs and
 * box/modal/app.py; tests/box.test.ts checks they agree.
 *
 * Each request also states SHA256(BODY) in CONTENT_HASH_HEADER. The signature already covers that hash, so a
 * receiver can check a request before reading its body (and then that the body matches): the Mac's Era Box refuses
 * a forged start before its body once Era sends it. Receivers that don't read the header are unaffected.
 */

export const SIGNATURE_HEADER = "x-era-box-signature";
export const TIMESTAMP_HEADER = "x-era-box-timestamp";
export const NONCE_HEADER = "x-era-box-nonce";
/** SHA256(BODY) in hex, as signed: lets the receiver check the signature before the body arrives. */
export const CONTENT_HASH_HEADER = "x-era-box-content-sha256";
/** How far a request's timestamp may be from the receiver's clock. */
export const MAX_SKEW_SECONDS = 300;

const enc = new TextEncoder();
const bytes = (v: string | Uint8Array) => (typeof v === "string" ? enc.encode(v) : v);
const hex = (buf: ArrayBuffer | Uint8Array) => Array.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function sha256Hex(body: string | Uint8Array): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", bytes(body) as BufferSource));
}

export async function signingString(method: string, path: string, timestamp: string, nonce: string, body: string | Uint8Array): Promise<string> {
  return [method.toUpperCase(), path, timestamp, nonce, await sha256Hex(body)].join("\n");
}

async function signDigest(secret: string, method: string, path: string, timestamp: string, nonce: string, digest: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode([method.toUpperCase(), path, timestamp, nonce, digest].join("\n"))));
}

export async function sign(secret: string, method: string, path: string, timestamp: string, nonce: string, body: string | Uint8Array): Promise<string> {
  return signDigest(secret, method, path, timestamp, nonce, await sha256Hex(body));
}

/** Headers for one request. `now` is in milliseconds (for tests). */
export async function signedHeaders(secret: string, method: string, path: string, body: string | Uint8Array = "", now = Date.now()): Promise<Record<string, string>> {
  if (!secret || secret.length < 32) throw new Error("ERA_BOX_SECRET must be at least 32 characters");
  const timestamp = String(Math.floor(now / 1000));
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
  const digest = await sha256Hex(body); // hashed once: a render's job files can be tens of megabytes
  return {
    [TIMESTAMP_HEADER]: timestamp, [NONCE_HEADER]: nonce, [CONTENT_HASH_HEADER]: digest,
    [SIGNATURE_HEADER]: await signDigest(secret, method, path, timestamp, nonce, digest),
  };
}

export type VerifyResult = { ok: true; nonce: string } | { ok: false; reason: "missing" | "stale" | "bad-signature" };

/** Constant-time comparison of two hex strings of the same length. */
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checks a request's signature and freshness (nonce reuse is the receiver's job). */
export async function verify(
  secret: string, method: string, path: string, headers: Record<string, string | undefined>, body: string | Uint8Array, now = Date.now(),
): Promise<VerifyResult> {
  const timestamp = headers[TIMESTAMP_HEADER];
  const nonce = headers[NONCE_HEADER];
  const signature = headers[SIGNATURE_HEADER];
  if (!timestamp || !nonce || !signature || !/^\d{1,12}$/.test(timestamp) || !/^[0-9a-f]{16,64}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(signature)) {
    return { ok: false, reason: "missing" };
  }
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_SKEW_SECONDS) return { ok: false, reason: "stale" };
  if (!sameHex(await sign(secret, method, path, timestamp, nonce, body), signature)) return { ok: false, reason: "bad-signature" };
  return { ok: true, nonce };
}
