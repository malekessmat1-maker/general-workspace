import { convexSiteUrl, onConvex } from "../backend.ts";

/**
 * Payment and Epoch webhooks on ERA_BACKEND=convex. Phase A re-implemented every webhook as a Convex HTTP action
 * (convex/http.ts) with the same verification and replies. Until the providers are re-pointed at those URLs
 * (docs/convex/MIGRATION.md, cutover), the Next.js routes forward each delivery there unchanged: same method, raw
 * body bytes and signature headers, so the signature still verifies, and the provider gets Convex's status and body
 * back (a 5xx still asks it to redeliver). Nothing is processed in Next.js on Convex, so a delivery that reaches both
 * URLs during the switch is still applied once (the events are idempotent by id either way).
 *
 * On Supabase (the default) this returns null and the route runs as before.
 */

/** Next.js route → Convex HTTP action path. */
export const CONVEX_WEBHOOK_PATHS = {
  stripe: "/stripe/webhook",
  paypal: "/paypal/webhook",
  kashier: "/kashier/webhook",
  epoch: "/epoch/webhook",
  billing: (provider: string) => `/billing/webhook/${encodeURIComponent(provider)}`,
} as const;

/** Headers a provider signs with or that describe the body; hop-by-hop and host headers are left out. */
const DROP = new Set(["host", "connection", "content-length", "transfer-encoding", "keep-alive", "upgrade", "accept-encoding", "x-forwarded-host", "x-forwarded-proto", "x-forwarded-for", "x-forwarded-port", "x-real-ip"]);

export async function forwardWebhookToConvex(
  req: Request,
  path: string,
  opts: { backendIsConvex?: boolean; siteUrl?: string; fetchImpl?: typeof fetch; maxBytes?: number } = {},
): Promise<Response | null> {
  if (!(opts.backendIsConvex ?? onConvex())) return null;
  const site = opts.siteUrl ?? convexSiteUrl();
  if (!site) return Response.json({ error: "Webhook not configured" }, { status: 503 });
  const body = await req.arrayBuffer();
  if (body.byteLength > (opts.maxBytes ?? 1_000_000)) return Response.json({ error: "Too large" }, { status: 413 });
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!DROP.has(key.toLowerCase())) headers.set(key, value);
  });
  try {
    const res = await (opts.fetchImpl ?? fetch)(`${site}${path}`, { method: "POST", headers, body, redirect: "manual", cache: "no-store" });
    const text = await res.text();
    return new Response(text, { status: res.status, headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" } });
  } catch (err) {
    console.error("[webhook forward] failed:", (err as Error).message);
    return Response.json({ error: "Try again" }, { status: 502 });
  }
}
