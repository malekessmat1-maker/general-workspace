"use node";

import { v } from "convex/values";
import { sendMail, smtpConfigured } from "../mailer";
import { internal } from "../_generated/api";
import { internalAction, type ActionCtx } from "../_generated/server";
// The app's own provider code, unchanged: the same signature checks, event normalisation and ledger decisions.
import { findProduct, creditPacks } from "../../src/content/pricing.ts";
import { site } from "../../src/content/site.ts";
import type { KashierProvider } from "../../src/lib/billing/kashier-billing.ts";
import { configuredProvider, selectPaymentProvider, type ProviderRuntime } from "../../src/lib/billing/payments/registry.ts";
import { verifyStripeSignature, type StripeProvider } from "../../src/lib/billing/payments/stripe.ts";
import { resolvePlans } from "../../src/lib/billing/plans.ts";
import { parseNoticeDays, receiveEvents, type EventDeps } from "../../src/lib/billing/subscription-events.ts";
import { eventUpdate, eventUserId, verifySignature, webhookSecrets, type EpochEvent } from "../../src/lib/epoch/webhook.ts";
import { parseCompletedOrder, PAYPAL_HOSTS, type Capture } from "../../src/lib/paypal-core.ts";
import { savedCardFromSession } from "../../src/lib/stripe-params.ts";

/**
 * Webhook processing in the Node runtime (node:crypto, Buffer): http.ts receives the request and hands the raw body and
 * headers here. Each handler mirrors its Next.js route (src/app/api/.../route.ts): same size limits, same signature
 * check, same status codes, and the same database effects, through the RPC registry (gateway.ts) instead of Supabase.
 */

type Reply = { status: number; body: string; headers?: Record<string, string> };
const reply = (status: number, body: unknown, headers?: Record<string, string>): Reply => ({ status, body: JSON.stringify(body), headers });
const replyArgs = { raw: v.string(), headers: v.record(v.string(), v.string()) };

function rpcFor(ctx: ActionCtx) {
  return async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
    // JSON round trip: no undefined or Date values reach Convex (they became null / strings in Postgres too)
    const clean = JSON.parse(JSON.stringify(args ?? {})) as Record<string, unknown>;
    return (await ctx.runMutation(internal.gateway.dispatch, { fn, args: clean })) as T;
  };
}

async function notifyOps(subject: string, text: string, ref: string): Promise<void> {
  const to = process.env.OPS_EMAIL || "eraaistudios1@gmail.com";
  if (!process.env.RESEND_API_KEY && !smtpConfigured()) {
    console.info(`[notify] ${subject} (${ref}) — email not configured`);
    return;
  }
  try {
    if (!(await sendMail({ to, subject, text }))) console.error(`[notify] the email provider refused ${ref}`);
  } catch (err) {
    console.error(`[notify] failed for ${ref}:`, (err as Error).message);
  }
}

async function sendCustomerEmail(to: string, subject: string, text: string): Promise<boolean> {
  try {
    return await sendMail({ to, subject, text });
  } catch {
    return false;
  }
}

/** lib/billing/server.ts billingEventDeps(), with the Convex RPC registry as its database. */
function eventDeps(ctx: ActionCtx): EventDeps {
  return {
    rpc: rpcFor(ctx),
    plans: resolvePlans(process.env),
    acceptTestPayments: process.env.BILLING_ACCEPT_TEST_PAYMENTS === "true",
    renewalNoticeDays: parseNoticeDays(process.env.BILLING_RENEWAL_NOTICE_DAYS),
    billingUrl: `${site.url}/settings?tab=billing`,
    notify: (subject, body) => notifyOps(subject, body, "billing"),
    email: sendCustomerEmail,
  };
}
const runtime = (ctx: ActionCtx): ProviderRuntime => ({ kashier: () => ({ deps: eventDeps(ctx), siteUrl: site.url }) });
const asHeaders = (h: Record<string, string>) => new Headers(h);

// ── Stripe (src/app/api/stripe/webhook/route.ts) ──────────────────────────

type CheckoutSession = {
  id: string; mode?: string; amount_total: number | null; currency: string | null; payment_status: string;
  customer_details?: { email?: string | null; name?: string | null } | null; metadata?: Record<string, string> | null; client_reference_id?: string | null;
};
type PaymentIntent = { id: string; amount: number; currency: string; status: string; metadata?: Record<string, string> | null };

async function savedCardForSession(sessionId: string) {
  if (!process.env.STRIPE_SECRET_KEY || !/^cs_[\w]+$/.test(sessionId)) return null;
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent`, {
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Stripe-Version": "2024-06-20" },
  });
  if (!res.ok) return null;
  return savedCardFromSession(await res.json());
}

export const stripe = internalAction({
  args: replyArgs,
  handler: async (ctx, a): Promise<Reply> => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) return reply(503, { error: "Webhook not configured" });
    const payload = a.raw;
    if (payload.length > 512_000) return reply(413, { error: "Too large" });
    const headers = asHeaders(a.headers);
    if (!verifyStripeSignature(payload, headers.get("stripe-signature"), secret)) return reply(400, { error: "Invalid signature" });
    const rpc = rpcFor(ctx);
    const event = JSON.parse(payload) as { type: string; data: { object: CheckoutSession } };

    if (event.type === "payment_intent.succeeded") {
      const pi = event.data.object as unknown as PaymentIntent;
      const m = pi.metadata ?? {};
      if (m.source !== "auto_refill" || !m.user_id || !findProduct(m.product_id ?? "")) return reply(200, { received: true });
      try {
        await rpc("server_record_purchase", { p_session_id: pi.id, p_user_id: m.user_id, p_product_id: m.product_id, p_credits: Number(m.credits ?? 0), p_amount_total: pi.amount, p_currency: pi.currency, p_email: null });
      } catch (err) {
        console.error("[webhook] could not record auto-refill:", (err as Error).message);
        return reply(500, { error: "Could not record purchase" });
      }
      return reply(200, { received: true });
    }

    if (event.type === "checkout.session.completed" && event.data.object.mode !== "subscription") {
      const session = event.data.object;
      const productId = session.metadata?.product_id ?? "";
      const product = findProduct(productId);
      const order = {
        sessionId: session.id, productId, productName: product?.name ?? "unknown", credits: Number(session.metadata?.credits ?? 0), priority: productId === "priority",
        autoRefill: session.metadata?.auto_refill === "1", amountTotal: session.amount_total, currency: session.currency, paymentStatus: session.payment_status,
        email: session.customer_details?.email ?? null, createdAt: new Date().toISOString(),
      };
      const userId = session.client_reference_id ?? session.metadata?.user_id ?? null;
      // SECURITY (part-B finding 3): checkout for these products allows promo codes
      // (lib/stripe.ts's allow_promotion_codes: true), and this never checked the amount paid against
      // the product's price — an operator-created 100%-off promo code (or any larger-than-intended
      // code) granted the product for less than its price, "no_payment_required" included.
      if (product && (session.amount_total ?? 0) < product.priceCents) {
        console.error(`[webhook] checkout ${session.id} for ${productId} paid ${session.amount_total ?? 0} cents, priced at ${product.priceCents}; not granted`);
        await notifyOps("Stripe: one-time order paid under its price", JSON.stringify({ session: session.id, productId, amountTotal: session.amount_total, priceCents: product.priceCents, status: session.payment_status }, null, 2), session.id).catch(() => undefined);
        return reply(200, { received: true, ignored: "amount below price" });
      }
      if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
        try {
          await rpc("server_record_purchase", { p_session_id: session.id, p_user_id: userId, p_product_id: productId, p_credits: order.credits, p_amount_total: session.amount_total, p_currency: session.currency, p_email: order.email });
        } catch (err) {
          console.error("[webhook] could not record purchase:", (err as Error).message);
          return reply(500, { error: "Could not record purchase" });
        }
      }
      if (order.autoRefill && userId && order.credits > 0 && session.payment_status === "paid") {
        const card = await savedCardForSession(session.id);
        if (card) {
          await rpc("server_auto_refill_save", { p_user_id: userId, p_product_id: productId, p_customer_id: card.customerId, p_payment_method_id: card.paymentMethodId }).catch((err) =>
            console.error("[webhook] could not save auto-refill card:", (err as Error).message));
        }
      }
      await notifyOps(`New order: ${order.productName}`, JSON.stringify(order, null, 2), session.id);
      return reply(200, { received: true });
    }

    // A Stripe Billing event: normalized, stored and applied to the ledger.
    const provider = configuredProvider(process.env, "stripe", runtime(ctx)) as StripeProvider | null;
    if (!provider) return reply(200, { received: true, ignored: "Stripe Billing isn't configured" });
    let events;
    try {
      events = (await provider.receiveWebhook(payload, headers))?.events;
    } catch (err) {
      console.error("[stripe webhook] lookup failed:", (err as Error).message);
      return reply(503, { error: "Try again" });
    }
    if (!events) return reply(400, { error: "Invalid signature" });
    if (events.length === 0) return reply(200, { received: true });
    try {
      const results = await receiveEvents(eventDeps(ctx), provider.name, events);
      if (results.some((r) => r.status === "pending_retry")) return reply(503, { error: "Try again" });
      return reply(200, { received: true });
    } catch (err) {
      console.error("[stripe webhook] failed:", (err as Error).message);
      return reply(500, { error: "Try again" });
    }
  },
});

// ── PayPal (src/app/api/paypal/webhook/route.ts + src/lib/paypal.ts) ──────

const paypalHost = () => (process.env.PAYPAL_ENV === "live" ? PAYPAL_HOSTS.live : PAYPAL_HOSTS.sandbox);
const paypalConfigured = () => Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
let paypalToken: { value: string; until: number } | null = null;

async function paypalAccessToken(): Promise<string> {
  if (paypalToken && paypalToken.until > Date.now() + 60_000) return paypalToken.value;
  const basic = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString("base64");
  const res = await fetch(`${paypalHost()}/v1/oauth2/token`, {
    method: "POST", headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials",
  });
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!res.ok || !json.access_token) throw new Error(`PayPal auth failed (${res.status})`);
  paypalToken = { value: json.access_token, until: Date.now() + (json.expires_in ?? 300) * 1000 };
  return paypalToken.value;
}

async function paypalCall(path: string, init: { method: "GET" | "POST"; body?: unknown; requestId?: string }) {
  const res = await fetch(`${paypalHost()}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${await paypalAccessToken()}`, "Content-Type": "application/json", Prefer: "return=representation",
      ...(init.requestId ? { "PayPal-Request-Id": init.requestId } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return { res, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

/** Verifies a webhook with PayPal's verification API (PAYPAL_WEBHOOK_ID), exactly as verifyPayPalWebhook does. */
export async function verifyPayPalWebhook(headers: Headers, event: unknown): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId || !paypalConfigured()) return false;
  const h = (k: string) => headers.get(k) ?? "";
  const { res, json } = await paypalCall("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: {
      auth_algo: h("paypal-auth-algo"), cert_url: h("paypal-cert-url"), transmission_id: h("paypal-transmission-id"),
      transmission_sig: h("paypal-transmission-sig"), transmission_time: h("paypal-transmission-time"), webhook_id: webhookId, webhook_event: event,
    },
  });
  return res.ok && json.verification_status === "SUCCESS";
}

async function capturePayPalOrder(orderId: string): Promise<Capture | null> {
  if (!/^[A-Z0-9]{8,40}$/.test(orderId)) return null;
  const { res, json } = await paypalCall(`/v2/checkout/orders/${orderId}/capture`, { method: "POST", body: {}, requestId: `capture-${orderId}` });
  if (res.ok) return parseCompletedOrder(json);
  const again = await paypalCall(`/v2/checkout/orders/${orderId}`, { method: "GET" });
  return again.res.ok ? parseCompletedOrder(again.json) : null;
}

async function recordPayPalPurchase(ctx: ActionCtx, c: Capture) {
  const product = findProduct(c.productId);
  if (!product || c.currency !== "usd" || c.amountCents !== product.priceCents) {
    await notifyOps("PayPal payment needs a look", `Order ${c.orderId} for user ${c.userId}: ${c.productId} paid ${c.amountCents} ${c.currency}, which doesn't match the price. Nothing was credited.`, c.orderId);
    return { ok: false };
  }
  const pack = creditPacks.find((p) => p.id === product.id);
  await rpcFor(ctx)("server_record_purchase", { p_session_id: `paypal_${c.orderId}`, p_user_id: c.userId, p_product_id: product.id, p_credits: pack?.credits ?? 0, p_amount_total: c.amountCents, p_currency: "usd", p_email: c.email });
  return { ok: true, productName: product.name };
}

export const paypal = internalAction({
  args: replyArgs,
  handler: async (ctx, a): Promise<Reply> => {
    if (a.raw.length > 100_000) return reply(413, { error: "Too large" });
    let event: { event_type?: string; resource?: { id?: string; supplementary_data?: { related_ids?: { order_id?: string } } } };
    try {
      event = JSON.parse(a.raw);
    } catch {
      return reply(400, { error: "Bad JSON" });
    }
    if (!(await verifyPayPalWebhook(asHeaders(a.headers), event))) return reply(401, { error: "Invalid signature" });
    const orderId = event.event_type === "CHECKOUT.ORDER.APPROVED" ? event.resource?.id
      : event.event_type === "PAYMENT.CAPTURE.COMPLETED" ? event.resource?.supplementary_data?.related_ids?.order_id : undefined;
    if (!orderId) return reply(200, { received: true });
    try {
      const capture = await capturePayPalOrder(orderId);
      if (capture) await recordPayPalPurchase(ctx, capture);
    } catch (err) {
      console.error("[paypal webhook] failed:", (err as Error).message);
      return reply(500, { error: "Try again" });
    }
    return reply(200, { received: true });
  },
});

// ── Kashier (src/app/api/kashier/webhook/route.ts) ────────────────────────

export const kashier = internalAction({
  args: replyArgs,
  handler: async (ctx, a): Promise<Reply> => {
    const provider = configuredProvider(process.env, "kashier", runtime(ctx)) as KashierProvider | null;
    if (!provider) return reply(404, { error: "Not found" });
    if (a.raw.length > 256_000) return reply(413, { error: "Too large" });
    try {
      const results = await provider.receiveWebhook(a.raw, asHeaders(a.headers));
      if (!results) return reply(401, { error: "Invalid signature" });
      if (results.some((r) => r.status === "pending_retry")) return reply(503, { error: "Try again" });
      return reply(200, { received: true });
    } catch (err) {
      console.error("[kashier webhook] failed:", (err as Error).message);
      return reply(500, { error: "Try again" });
    }
  },
});

// ── Signed payment webhooks for the selected provider (src/app/api/billing/webhook/[provider]/route.ts) ──

export const provider = internalAction({
  args: { ...replyArgs, name: v.string() },
  handler: async (ctx, a): Promise<Reply> => {
    const { provider } = selectPaymentProvider(process.env, runtime(ctx));
    if (!provider || provider.name !== a.name || a.name === "stripe") return reply(404, { error: "Not found" });
    if (a.raw.length > 256_000) return reply(413, { error: "Too large" });
    const verified = provider.verifyWebhook(a.raw, asHeaders(a.headers));
    if (!verified) return reply(401, { error: "Invalid signature" });
    try {
      const results = await receiveEvents(eventDeps(ctx), provider.name, verified.events);
      if (results.some((r) => r.status === "pending_retry")) return reply(503, { error: "Try again" });
      return reply(200, { received: true });
    } catch (err) {
      console.error("[billing webhook] failed:", (err as Error).message);
      return reply(500, { error: "Try again" });
    }
  },
});

// ── Epoch (src/lib/epoch/routes.ts webhook) ───────────────────────────────

const MAX_WEBHOOK_BYTES = 1_000_000;
const NO_STORE = { "Cache-Control": "private, no-store" };
const epochErr = (status: number, message: string, extra: Record<string, unknown> = {}) => reply(status, { error: message, ...extra }, NO_STORE);

export const epoch = internalAction({
  args: { raw: v.bytes(), headers: v.record(v.string(), v.string()) },
  handler: async (ctx, a): Promise<Reply> => {
    const url = process.env.EPOCH_API_URL?.trim();
    const token = process.env.EPOCH_SERVICE_TOKEN?.trim();
    if (!url || !token || !/^https?:\/\//.test(url)) return epochErr(404, "Not found.");
    const secrets = webhookSecrets(process.env.EPOCH_WEBHOOK_SECRET);
    if (!secrets.length) return epochErr(404, "Not found.");
    const headers = asHeaders(a.headers);
    if (Number(headers.get("content-length") ?? "0") > MAX_WEBHOOK_BYTES) return epochErr(413, "Too large.");
    const raw = new Uint8Array(a.raw);
    if (raw.byteLength > MAX_WEBHOOK_BYTES) return epochErr(413, "Too large.");
    const check = verifySignature(raw, headers.get("epoch-signature"), secrets);
    if (!check.ok) return epochErr(400, "Invalid signature.", { code: check.code });
    let event: EpochEvent;
    try {
      event = JSON.parse(new TextDecoder().decode(raw)) as EpochEvent;
    } catch {
      return epochErr(400, "Invalid payload.");
    }
    if (typeof event?.id !== "string" || !/^[A-Za-z0-9_.:-]{1,120}$/.test(event.id) || typeof event.type !== "string" || event.type.length > 80) return epochErr(400, "Invalid payload.");
    const headerId = headers.get("epoch-event-id");
    if (headerId && headerId !== event.id) return epochErr(400, "Event id mismatch.");
    const u = eventUpdate(event);
    try {
      const r = await rpcFor(ctx)<{ duplicate: boolean; matched: boolean; mismatch?: boolean }>("server_epoch_gen_event", {
        p_event_id: event.id, p_type: event.type, p_epoch_job_id: u?.epochJobId ?? null, p_status: u?.status ?? null, p_result: u?.result ?? null,
        p_error: u?.error ?? null, p_progress: u?.progress ?? null, p_user_id: eventUserId(event),
      });
      if (r.mismatch) console.warn(JSON.stringify({ evt: "epoch_webhook_user_mismatch", event: event.id, type: event.type }));
      return reply(200, { ok: true, duplicate: r.duplicate, matched: r.matched }, NO_STORE);
    } catch (e) {
      console.error("[epoch/webhook] couldn't record event:", (e as Error).message);
      return epochErr(500, "Try again later.");
    }
  },
});
