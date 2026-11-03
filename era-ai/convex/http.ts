import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { stage } from "./migrate/staging";

/**
 * HTTP endpoints at https://<deployment>.convex.site:
 *   /api/auth/*                     Convex Auth (sign-in, token refresh, JWKS)
 *   POST /stripe/webhook            was /api/stripe/webhook
 *   POST /paypal/webhook            was /api/paypal/webhook
 *   POST /kashier/webhook           was /api/kashier/webhook
 *   POST /billing/webhook/<name>    was /api/billing/webhook/[provider]
 *   POST /epoch/webhook             was /api/epoch/webhook
 * Each webhook is verified and applied in webhooks/node.ts (Node runtime: node:crypto), with the same checks and replies.
 */

const http = httpRouter();
auth.addHttpRoutes(http);

const headersOf = (req: Request) => {
  const out: Record<string, string> = {};
  req.headers.forEach((value, key) => (out[key.toLowerCase()] = value));
  return out;
};
const respond = (r: { status: number; body: string; headers?: Record<string, string> }) =>
  new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", ...(r.headers ?? {}) } });

/** Bodies above every route's own limit are refused before they are copied into an action. */
const MAX_BODY = 1_000_000;
const tooLarge = () => respond({ status: 413, body: JSON.stringify({ error: "Too large" }) });

http.route({
  path: "/stripe/webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return tooLarge();
    return respond(await ctx.runAction(internal.webhooks.node.stripe, { raw, headers: headersOf(req) }));
  }),
});

http.route({
  path: "/paypal/webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return tooLarge();
    return respond(await ctx.runAction(internal.webhooks.node.paypal, { raw, headers: headersOf(req) }));
  }),
});

http.route({
  path: "/kashier/webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return tooLarge();
    return respond(await ctx.runAction(internal.webhooks.node.kashier, { raw, headers: headersOf(req) }));
  }),
});

http.route({
  pathPrefix: "/billing/webhook/",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const name = decodeURIComponent(new URL(req.url).pathname.slice("/billing/webhook/".length));
    const raw = await req.text();
    if (raw.length > MAX_BODY) return tooLarge();
    return respond(await ctx.runAction(internal.webhooks.node.provider, { name, raw, headers: headersOf(req) }));
  }),
});

http.route({
  path: "/epoch/webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const declared = Number(req.headers.get("content-length") ?? "0");
    if (declared > MAX_BODY) return respond({ status: 413, body: JSON.stringify({ error: "Too large." }) });
    const raw = await req.arrayBuffer();
    if (raw.byteLength > MAX_BODY) return respond({ status: 413, body: JSON.stringify({ error: "Too large." }) });
    return respond(await ctx.runAction(internal.webhooks.node.epoch, { raw, headers: headersOf(req) }));
  }),
});

// One-off Supabase → Convex copy: open only while ERA_STAGING_OPEN=1 (see convex/migrate/staging.ts).
http.route({ path: "/migrate/stage", method: "POST", handler: stage });

export default http;
