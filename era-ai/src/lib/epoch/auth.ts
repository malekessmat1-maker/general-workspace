/**
 * How Era's server authenticates to Epoch. Every call Era makes to Epoch builds its headers here (EPOCH-9 P0-8).
 *
 * Two modes, chosen by EPOCH_SIGNED_TOKENS:
 *   - "1": a signed per-user service token, `Authorization: Bearer est1.<b64url(claims)>.<b64url(HMAC-SHA256)>`.
 *     The claims name the user and plan tier the call acts for and expire after 5 minutes, so a leaked token is
 *     worth one user for minutes, not every user forever. Signed with EPOCH_SERVICE_SIGNING_KEY (falling back to
 *     EPOCH_SERVICE_TOKEN); verified by Epoch's `epoch.api.auth.verify_service_token`.
 *   - anything else (today's live default): the shared `Bearer <EPOCH_SERVICE_TOKEN>` with `X-Epoch-User`, because
 *     the live Epoch doesn't know signed tokens yet. Flip the flag only once Epoch with the verifier is deployed.
 *
 * Web Crypto only (crypto.subtle), so it runs on Cloudflare Workers as well as Node.
 */

export const SIGNED_PREFIX = "est1.";
/** Epoch refuses a token that lives longer than this (SERVICE_TOKEN_MAX_S). */
export const SERVICE_TOKEN_MAX_S = 600;
export const SERVICE_TOKEN_TTL_S = 300;
/** The tier Epoch assumes when none is sent (what Era's calls get today: no x-epoch-tier header is sent). */
export const DEFAULT_TIER = "take";

type Env = Record<string, string | undefined>;

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(key: string, data: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

/** Same character rule Epoch applies to a service user id. */
export function validServiceUser(userId: string): boolean {
  return userId.length > 0 && userId.length <= 80 && /^[A-Za-z0-9_-]+$/.test(userId);
}

/** A signed service token for one user, exactly as Epoch's `sign_service_token` makes it. */
export async function signServiceToken(
  key: string,
  userId: string,
  opts: { tier?: string; ttlS?: number; nowS?: number } = {},
): Promise<string> {
  if (!key) throw new Error("No Epoch signing key.");
  if (!validServiceUser(userId)) throw new Error("Bad Epoch service user id.");
  const tier = (opts.tier ?? DEFAULT_TIER).slice(0, 20) || DEFAULT_TIER;
  const iat = Math.trunc(opts.nowS ?? Date.now() / 1000);
  const exp = iat + Math.min(opts.ttlS ?? SERVICE_TOKEN_TTL_S, SERVICE_TOKEN_MAX_S);
  // key order and compact separators match Python's json.dumps(..., separators=(",", ":"))
  const body = b64url(enc.encode(JSON.stringify({ u: userId, t: tier, iat, exp, aud: "epoch" })));
  const sig = b64url(await hmac(key, SIGNED_PREFIX + body));
  return `${SIGNED_PREFIX}${body}.${sig}`;
}

export function signedTokensEnabled(env: Env = process.env): boolean {
  return env.EPOCH_SIGNED_TOKENS === "1";
}

/**
 * The key signed tokens use: EPOCH_SERVICE_SIGNING_KEY, else EPOCH_SERVICE_TOKEN. Empty when the token is worked out from
 * Era Box's secret (./token.ts): the caller's `token` is the key then. Not imported here, because this file is also part
 * of the browser's code (types and helpers of ./client.ts) and node:crypto cannot be.
 */
export function signingKey(env: Env = process.env): string {
  return env.EPOCH_SERVICE_SIGNING_KEY?.trim() || (env.EPOCH_TOKEN_FROM_BOX === "1" ? "" : env.EPOCH_SERVICE_TOKEN?.trim() || "");
}

export type EpochAuthOptions = {
  /** The shared service token (EPOCH_SERVICE_TOKEN): the legacy bearer. */
  token: string;
  /** The plan tier the call acts for; goes into the signed token (legacy mode sends no tier, as today). */
  tier?: string;
  env?: Env;
  nowS?: number;
};

/**
 * The auth headers for one Epoch call acting for `userId`. Signed mode also sends X-Epoch-User (harmless, and it
 * keeps Epoch's request logs readable); Epoch takes the user from the token.
 */
export async function epochAuthHeaders(userId: string, opts: EpochAuthOptions): Promise<Record<string, string>> {
  const env = opts.env ?? process.env;
  if (signedTokensEnabled(env)) {
    const key = signingKey(env) || opts.token;
    const signed = await signServiceToken(key, userId, { tier: opts.tier, nowS: opts.nowS });
    return { Authorization: `Bearer ${signed}`, "X-Epoch-User": userId };
  }
  return { Authorization: `Bearer ${opts.token}`, "X-Epoch-User": userId };
}
