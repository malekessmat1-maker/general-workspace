import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Bring-your-own Anthropic keys. A key is encrypted here (AES-256-GCM) before it is stored, so the
 * database only ever holds ciphertext and the last four characters. The encryption key is
 * BYOK_ENCRYPTION_KEY: 32 random bytes, base64 (set in Vercel as Sensitive; never in code).
 */

const ANTHROPIC_KEY = /^sk-ant-[A-Za-z0-9_-]{20,200}$/;

export const isAnthropicKey = (k: string) => ANTHROPIC_KEY.test(k);
export const keyHint = (k: string) => k.slice(-4);

/** The 32-byte encryption key, or null when it isn't set correctly (BYOK is then off). */
export function byokSecret(env: Record<string, string | undefined> = process.env): Buffer | null {
  const raw = env.BYOK_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  const buf = Buffer.from(raw, "base64");
  return buf.length === 32 ? buf : null;
}

/** "v1." + base64(iv ‖ tag ‖ ciphertext). The user id is bound in as associated data. */
export function encryptKey(plain: string, secret: Buffer, userId: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secret, iv);
  c.setAAD(Buffer.from(userId));
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return "v1." + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}

/** The plain key, or null when the ciphertext doesn't open with this secret and user. */
export function decryptKey(sealed: string, secret: Buffer, userId: string): string | null {
  if (!sealed.startsWith("v1.")) return null;
  try {
    const buf = Buffer.from(sealed.slice(3), "base64");
    const d = createDecipheriv("aes-256-gcm", secret, buf.subarray(0, 12));
    d.setAAD(Buffer.from(userId));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
