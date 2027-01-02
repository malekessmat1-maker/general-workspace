import "server-only";
import { createDecipheriv, createHash, scrypt, timingSafeEqual } from "node:crypto";
// Bundled at build time: lookups, salted hashes and the codes sealed with the admin access code (never plaintext).
import sheet from "../../../db/seed/client-codes.json";

const digest = (s: string) => createHash("sha256").update(s).digest();

export interface CodeSheet {
  kdf: { salt: string; N: number; r: number; p: number };
  verifier: string;
  codes: { label: string; lookup: string; secretHash: string; cipher: string }[];
}
export const CODE_SHEET = sheet as CodeSheet;

/** Key that seals the code sheet: scrypt of the admin access code (case-insensitive, like sign-in). */
function sheetKey(code: string): Promise<Buffer> {
  const { salt, N, r, p } = CODE_SHEET.kdf;
  return new Promise((resolve, reject) =>
    scrypt(code.trim().toLowerCase(), Buffer.from(salt, "base64"), 32, { N, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

function open(key: Buffer, sealed: string): string | null {
  try {
    const buf = Buffer.from(sealed, "base64");
    const d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(buf.length - 16));
    return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** The key for the code sheet if `code` is the access code it was sealed with, else null. */
export async function unlockCodeSheet(code: string): Promise<Buffer | null> {
  if (!code.trim() || !CODE_SHEET.verifier) return null;
  const key = await sheetKey(code);
  return open(key, CODE_SHEET.verifier) === "power-admin" ? key : null;
}

/** Decrypts every sealed code with the sheet key and stores it for the admin Client codes page. */
export async function materializeCodes(key: Buffer) {
  const { q } = await import("./db");
  const rows = await q<{ lookup: string; code_cipher: string | null }>(`select lookup, code_cipher from client_codes where code_cipher is not null and code_plain is null`);
  for (const r of rows) {
    const code = revealCode(key, r.code_cipher);
    if (code) await q(`update client_codes set code_plain = $2 where lookup = $1`, [r.lookup, code]);
  }
  return rows.length;
}

/** Reveals one sealed client code with a key from unlockCodeSheet. */
export const revealCode = (key: Buffer, cipher: string | null | undefined) => (cipher ? open(key, cipher) : null);

/** ADMIN_ACCESS_CODE from the environment (fast check). Case-insensitive: phone keyboards capitalise letters. */
function matchesEnv(input: string) {
  const expected = process.env.ADMIN_ACCESS_CODE?.trim();
  if (!expected) return false;
  return timingSafeEqual(digest(input.trim().toLowerCase()), digest(expected.toLowerCase()));
}

/**
 * The admin access code: ADMIN_ACCESS_CODE, or the code the client code sheet is sealed with (so the studio opens with
 * that code even before the environment variable is updated). Portal-code-shaped input skips the slower sheet check.
 */
export async function isAdminCode(input: string) {
  const t = input.trim();
  const env = matchesEnv(input);
  if (!env && (t.length < 16 || /^pwr/i.test(t))) return false;
  const key = t.length >= 16 && !/^pwr/i.test(t) ? await unlockCodeSheet(t) : null;
  // Signing in with the code the sheet is sealed with also makes the client codes visible in the studio.
  if (key) await materializeCodes(key).catch(() => null);
  return env || key !== null;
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
