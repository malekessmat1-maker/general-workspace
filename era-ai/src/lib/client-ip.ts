/**
 * SECURITY (part-A finding 2 / part-B finding 4): `X-Forwarded-For` is client-settable. Cloudflare
 * appends the connecting socket's address to any `X-Forwarded-For` the client already sent, so the
 * *leftmost* entry — the one this used to read — is whatever the client put there. Sending a random
 * `X-Forwarded-For` on every request therefore gave each request its own rate-limit bucket.
 *
 * `CF-Connecting-IP` is set by Cloudflare's edge from the actual TCP connection and cannot be
 * overridden by the client (Cloudflare strips/overwrites it before the request reaches the Worker). It
 * is the only header this app's current deployment target (Cloudflare Workers, wrangler.jsonc) can trust
 * for the caller's real IP. `X-Forwarded-For`/`X-Real-IP` remain a fallback for local dev and any
 * non-Cloudflare target, where they are not attacker-controlled in the same way (no edge is rewriting
 * them), but are no longer tried first.
 *
 * Kept dependency-free (no next/server import) so it can be unit tested directly with plain `node:test`.
 */
export function clientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
