/**
 * Review-link secrets, with Web Crypto only (runs on Workers, Node and in tests).
 *
 *  - The link token is HMAC-SHA256(key, nonce), base64url, 32 chars. Convex stores the random nonce and SHA-256(token);
 *    the key is derived from ERA_SERVER_TOKEN, which only the Next.js server holds. So the owner's page can always show
 *    the share link again, while a copy of the database alone can't produce a working link.
 *  - Passwords: PBKDF2-SHA256, 100 000 iterations (the most Workers allows), 16-byte salt.
 *  - After the right password the browser gets a signed, HttpOnly cookie for that link (12 hours), so the password isn't
 *    sent again with every request.
 */

const enc = new TextEncoder();

export function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export function randomId(bytes = 18): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256Hex(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))));
}

async function hmac(secret: string, label: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(`era-review:${label}:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** The link token for a nonce (32 url-safe chars). */
export async function linkToken(secret: string, nonce: string): Promise<string> {
  return b64url(await hmac(secret, "link", nonce)).slice(0, 32);
}

export const TOKEN = /^[A-Za-z0-9_-]{32}$/;

/** A fresh link: the nonce Convex keeps, the token for the URL, and the hash Convex looks it up by. */
export async function newLink(secret: string): Promise<{ nonce: string; token: string; hash: string }> {
  const nonce = randomId(18);
  const token = await linkToken(secret, nonce);
  return { nonce, token, hash: await sha256Hex(token) };
}

// Cloudflare Workers refuses PBKDF2 above 100 000 iterations.
const ITERATIONS = 100_000;

export async function hashPassword(password: string, saltB64?: string): Promise<{ salt: string; hash: string }> {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, base, 256);
  return { salt: b64url(salt), hash: b64url(new Uint8Array(bits)) };
}

export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function passwordMatches(password: string, salt: string, hash: string): Promise<boolean> {
  return safeEqual((await hashPassword(password, salt)).hash, hash);
}

export const GRANT_HOURS = 12;

/**
 * The unlock cookie's value for one link: "<expiry ms>.<sig>". Tied to the link's token hash and its password hash, so
 * changing the password ends every unlocked session.
 */
export async function grantFor(secret: string, tokenHash: string, passwordHash: string, now = Date.now()): Promise<string> {
  const exp = now + GRANT_HOURS * 3600_000;
  return `${exp}.${b64url(await hmac(secret, "grant", `${tokenHash}|${passwordHash}|${exp}`))}`;
}

export async function grantValid(secret: string, tokenHash: string, passwordHash: string, value: string | undefined, now = Date.now()): Promise<boolean> {
  const m = value?.match(/^(\d{12,14})\.([A-Za-z0-9_-]{20,60})$/);
  if (!m) return false;
  const exp = Number(m[1]);
  if (!(exp > now)) return false;
  const expect = b64url(await hmac(secret, "grant", `${tokenHash}|${passwordHash}|${exp}`));
  return safeEqual(expect, m[2]);
}

/** The cookie that holds a link's unlock grant (one per link, scoped to the link's paths). */
export const grantCookie = (tokenHash: string) => `era_rv_${tokenHash.slice(0, 16)}`;
