import { createHmac } from "node:crypto";

/**
 * Era's server signs one short-lived service token per Genesis request, naming the signed-in customer.
 * Same `est1.` format Epoch and Genesis verify (epoch.api.auth.sign_service_token): base64url JSON claims
 * {u, t, iat, exp, aud:"epoch"} + HMAC-SHA256 over "est1." + body. Lifetime is capped at 10 minutes.
 */
export const SIGNED_PREFIX = "est1.";
export const SERVICE_TOKEN_MAX_S = 600;
const USER_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function signServiceToken(key: string, userId: string, opts: { tier?: string; ttlS?: number; now?: number } = {}): string {
  if (!key) throw new Error("GENESIS_SERVICE_KEY is empty");
  if (!USER_ID.test(userId)) throw new Error("user id is not a safe Genesis owner id");
  const t = Math.floor(opts.now ?? Date.now() / 1000);
  const ttl = Math.min(Math.max(1, opts.ttlS ?? 300), SERVICE_TOKEN_MAX_S);
  const body = b64(JSON.stringify({ u: userId, t: opts.tier ?? "take", iat: t, exp: t + ttl, aud: "epoch" }));
  const sig = createHmac("sha256", key).update(SIGNED_PREFIX + body).digest("base64url");
  return `${SIGNED_PREFIX}${body}.${sig}`;
}

/** Genesis owner ids allow [A-Za-z0-9_-]; Era account ids are UUIDs, which already fit. */
export function genesisOwnerId(accountId: string): string {
  if (USER_ID.test(accountId)) return accountId;
  const safe = accountId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
  if (!USER_ID.test(safe)) throw new Error("account id can't be mapped to a Genesis owner id");
  return safe;
}
