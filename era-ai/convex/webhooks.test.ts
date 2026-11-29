// @vitest-environment node
// (The webhook handlers run in Convex's Node runtime — node:crypto and Buffer — so this suite runs under Node.)
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockPaymentProvider } from "../src/lib/billing/payments/mock.ts";
import { signPayload } from "../src/lib/epoch/webhook.ts";
import { idOf, newUser, rpc, setup, type T } from "./test.helpers";

const ENV_KEYS = [
  "STRIPE_WEBHOOK_SECRET", "STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "STRIPE_PRICE_TAKE", "PAYMENT_PROVIDER", "BILLING_MOCK_WEBHOOK_SECRET",
  "KASHIER_MERCHANT_ID", "KASHIER_API_KEY", "KASHIER_SECRET", "KASHIER_MODE", "EPOCH_API_URL", "EPOCH_SERVICE_TOKEN", "EPOCH_WEBHOOK_SECRET",
  "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID", "VERCEL_ENV", "BILLING_ACCEPT_TEST_PAYMENTS",
];
const saved: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  for (const k of ENV_KEYS) delete process.env[k];
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  vi.unstubAllGlobals();
});

const post = (t: T, path: string, body: string, headers: Record<string, string> = {}) =>
  t.fetch(path, { method: "POST", body, headers: { "content-type": "application/json", ...headers } });
const now = () => Math.floor(Date.now() / 1000);
const UUID = "3f1c2a9e-8b7d-4c6e-9a1b-2d3e4f5a6b7c";

async function userWithUuid(t: T) {
  return newUser(t, { legacy: UUID, email: "sub@example.test" });
}

describe("Stripe /stripe/webhook", () => {
  const SECRET = "whsec_testonly0123456789";
  const sign = (body: string, t = now(), secret = SECRET) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;

  test("503 until the secret is set; 400 for a bad or stale signature", async () => {
    const t = setup();
    const body = JSON.stringify({ id: "evt_1", type: "checkout.session.completed", data: { object: {} } });
    expect((await post(t, "/stripe/webhook", body, { "stripe-signature": sign(body) })).status).toBe(503);
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    expect((await post(t, "/stripe/webhook", body)).status).toBe(400);
    expect((await post(t, "/stripe/webhook", body, { "stripe-signature": sign(body, now(), "whsec_someoneelse000") })).status).toBe(400);
    expect((await post(t, "/stripe/webhook", body, { "stripe-signature": sign(body, now() - 3600) })).status).toBe(400);
    expect((await post(t, "/stripe/webhook", body + " ", { "stripe-signature": sign(body) })).status).toBe(400);
  });

  test("a paid one-time checkout records the order once and switches on Priority", async () => {
    const t = setup();
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const user = await userWithUuid(t);
    const body = JSON.stringify({
      id: "evt_2", type: "checkout.session.completed",
      data: { object: { id: "cs_test_1", mode: "payment", amount_total: 1500, currency: "usd", payment_status: "paid", client_reference_id: UUID, metadata: { product_id: "priority", credits: "0" }, customer_details: { email: "sub@example.test" } } },
    });
    const r = await post(t, "/stripe/webhook", body, { "stripe-signature": sign(body) });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ received: true });
    expect((await post(t, "/stripe/webhook", body, { "stripe-signature": sign(body) })).status).toBe(200); // Stripe retries
    const orders = await t.run((ctx) => ctx.db.query("orders").collect());
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ session_id: "cs_test_1", user_id: await idOf(t, user), product_id: "priority", amount_total: 1500 });
    const id = await idOf(t, user);
    expect((await t.run((ctx) => ctx.db.get(id)))?.priority).toBe(true);
  });

  test("security (part-B finding 3): a one-time product paid under its price (e.g. a 100%-off promo code) grants nothing", async () => {
    const t = setup();
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const user = await userWithUuid(t);
    const body = (amountTotal: number, status: string) => JSON.stringify({
      id: "evt_promo", type: "checkout.session.completed",
      data: { object: { id: "cs_promo_1", mode: "payment", amount_total: amountTotal, currency: "usd", payment_status: status, client_reference_id: UUID, metadata: { product_id: "priority", credits: "0" }, customer_details: { email: "sub@example.test" } } },
    });
    // A 100%-off promo code: Stripe reports "no_payment_required" and amount_total 0.
    const free = body(0, "no_payment_required");
    const r1 = await post(t, "/stripe/webhook", free, { "stripe-signature": sign(free) });
    expect(r1.status).toBe(200);
    expect(await r1.json()).toMatchObject({ ignored: "amount below price" });
    // A promo code that still leaves the total under the product's price (priority is 499 cents).
    const partial = body(100, "paid");
    const r2 = await post(t, "/stripe/webhook", partial, { "stripe-signature": sign(partial) });
    expect(await r2.json()).toMatchObject({ ignored: "amount below price" });
    expect(await t.run((ctx) => ctx.db.query("orders").collect())).toHaveLength(0);
    const id = await idOf(t, user);
    expect((await t.run((ctx) => ctx.db.get(id)))?.priority).toBeFalsy();
  });

  test("a Stripe Billing subscription event is stored once and applied to the ledger (customer found by its uuid)", async () => {
    const t = setup();
    Object.assign(process.env, { STRIPE_WEBHOOK_SECRET: SECRET, STRIPE_SECRET_KEY: "sk_test_0123456789abcdef", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_0123456789abcdef", STRIPE_PRICE_TAKE: "price_1TakeTest" });
    const user = await userWithUuid(t);
    const sub = { id: "sub_TEST123", object: "subscription", status: "active", customer: "cus_TEST123", cancel_at_period_end: false, current_period_end: now() + 30 * 86400,
      latest_invoice: null, metadata: { era_user_id: UUID }, items: { data: [{ price: { id: "price_1TakeTest" }, current_period_end: now() + 30 * 86400 }] } };
    const body = JSON.stringify({ id: "evt_sub_1", created: now(), type: "customer.subscription.updated", data: { object: sub, previous_attributes: {} } });
    const r = await post(t, "/stripe/webhook", body, { "stripe-signature": sign(body) });
    expect(r.status).toBe(200);
    await post(t, "/stripe/webhook", body, { "stripe-signature": sign(body) });
    const events = await t.run((ctx) => ctx.db.query("billing_provider_events").collect());
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ provider: "stripe", status: "processed" });
    const subs = await t.run((ctx) => ctx.db.query("billing_subscriptions").collect());
    const id = await idOf(t, user);
    expect(subs[0]).toMatchObject({ provider_subscription_id: "sub_TEST123", user_id: id, status: "active", plan_id: "take" });
    // the profile follows the live Stripe subscription (the 20261020120000 trigger)
    expect(await t.run((ctx) => ctx.db.get(id))).toMatchObject({ stripe_customer_id: "cus_TEST123", stripe_subscription_id: "sub_TEST123" });
  });
});

describe("simulated provider /billing/webhook/<name> (the generic signed-webhook path)", () => {
  const SECRET = "test-only-webhook-secret-0123456789";
  test("404 for another provider, 401 for a bad signature; subscription + first payment grant the plan's credits once", async () => {
    const t = setup();
    Object.assign(process.env, { PAYMENT_PROVIDER: "mock", BILLING_MOCK_WEBHOOK_SECRET: SECRET, STRIPE_PRICE_TAKE: "price_take" });
    const mock = createMockPaymentProvider({ secret: SECRET });
    const user = await userWithUuid(t);
    const subscribe = mock.deliver({ type: "subscription.updated", data: { id: "sub_m1", customer: "cus_m1", status: "active", price: "price_take", current_period_end: now() + 30 * 86400,
      cancel_at_period_end: false, ended_at: null, default_payment_method: true, updated: now() - 60, metadata: { era_user_id: UUID, era_plan_id: "take" } } });
    const h = (d: { headers: Headers }) => {
      const out: Record<string, string> = {};
      d.headers.forEach((value, key) => (out[key] = value));
      return out;
    };
    expect((await post(t, "/billing/webhook/stripe", subscribe.body, h(subscribe))).status).toBe(404);
    expect((await post(t, "/billing/webhook/kashier", subscribe.body, h(subscribe))).status).toBe(404);
    expect((await post(t, "/billing/webhook/mock", subscribe.body, { "x-mockpay-signature": "t=1,v1=" + "0".repeat(64) })).status).toBe(401);
    expect((await post(t, "/billing/webhook/mock", subscribe.body, h(subscribe))).status).toBe(200);
    const paid = mock.deliver({ type: "invoice.paid", data: { id: "in_m1", subscription: "sub_m1", billing_reason: "subscription_create", currency: "usd", subtotal: 2000, discount: 0, total: 2000,
      livemode: true, paid_at: now(), metadata: { era_user_id: UUID, era_plan_id: "take" } } });
    expect((await post(t, "/billing/webhook/mock", paid.body, h(paid))).status).toBe(200);
    expect((await post(t, "/billing/webhook/mock", paid.body, h(paid))).status).toBe(200);
    const call = rpc(t);
    expect(await call("server_claude_wallet", { p_user_id: user })).toMatchObject({ balance_tenths: 100, plan_tenths: 100, plan: "take" });
    expect((await call("server_billing_summary", { p_user_id: user })).subscription).toMatchObject({ plan_id: "take", status: "active" });
  });
});

describe("Kashier /kashier/webhook", () => {
  const API_KEY = "kashier-api-key-test-only";
  // Mirrors the server's fixed signing key set (KASHIER_WEBHOOK_SIGNATURE_KEYS) — the data's own
  // `signatureKeys` field is attacker-controlled and is never used to pick what gets signed.
  const signData = (data: Record<string, unknown>) => {
    const keys = ["merchantOrderId", "status", "amount", "currency", "transactionId"].sort();
    const payload = keys.map((k) => `${k}=${encodeURIComponent(String(data[k] ?? ""))}`).join("&");
    return createHmac("sha256", API_KEY).update(payload).digest("hex");
  };
  test("404 until configured, 401 for a bad signature; a paid hosted checkout starts the subscription and grants once", async () => {
    const t = setup();
    const body = (data: Record<string, unknown>) => JSON.stringify({ event: "pay", data });
    expect((await post(t, "/kashier/webhook", body({}))).status).toBe(404);
    Object.assign(process.env, { KASHIER_MERCHANT_ID: "MID-123-456", KASHIER_API_KEY: API_KEY, KASHIER_SECRET: "kashier-secret-test-only", KASHIER_MODE: "test", PAYMENT_PROVIDER: "kashier", BILLING_ACCEPT_TEST_PAYMENTS: "true" });
    const user = await newUser(t);
    const call = rpc(t);
    await call("server_billing_kashier_checkout_create", { p_order_id: "era-s-abcdefgh12", p_kind: "subscribe", p_user_id: user, p_plan_id: "take", p_amount_cents: 2000, p_currency: "USD", p_subscription_ref: "ksub_abcdefghijklmnop", p_period_end: null });
    const data = { merchantOrderId: "era-s-abcdefgh12", status: "SUCCESS", amount: "20.00", currency: "USD", transactionId: "tx_1", cardDataToken: "tok_1", signatureKeys: ["merchantOrderId", "status", "amount", "currency"] };
    expect((await post(t, "/kashier/webhook", body(data), { "x-kashier-signature": "0".repeat(64) })).status).toBe(401);
    const ok = await post(t, "/kashier/webhook", body(data), { "x-kashier-signature": signData(data) });
    expect(ok.status).toBe(200);
    await post(t, "/kashier/webhook", body(data), { "x-kashier-signature": signData(data) });
    expect((await call("server_billing_kashier_checkout", { p_order_id: "era-s-abcdefgh12" })).status).toBe("paid");
    expect(await call("server_claude_wallet", { p_user_id: user })).toMatchObject({ balance_tenths: 100, plan: "take" });
  });
});

describe("Epoch /epoch/webhook", () => {
  const SECRET = "whsec_epoch_test_only_0123";
  const headers = (raw: string, t = now(), secret = SECRET, id?: string) => ({ "epoch-signature": `t=${t},v1=${signPayload(secret, t, raw)}`, ...(id ? { "epoch-event-id": id } : {}) });
  test("404 until configured; 400 for bad signatures or ids; a failed job is refunded once; repeats change nothing; another owner's event is ignored", async () => {
    const t = setup();
    const raw = JSON.stringify({ id: "evt_ep_1", type: "job.failed", user_id: UUID, data: { id: "ep_job_9", error: "gpu on fire" } });
    expect((await post(t, "/epoch/webhook", raw, headers(raw))).status).toBe(404);
    Object.assign(process.env, { EPOCH_API_URL: "https://epoch.example.test", EPOCH_SERVICE_TOKEN: "svc_test", EPOCH_WEBHOOK_SECRET: `whsec_old_000000000,${SECRET}` });
    const user = await userWithUuid(t);
    const call = rpc(t);
    await call("server_claude_admin_adjust", { p_user_id: user, p_delta_tenths: 30, p_actor: "ops", p_reason: "test credits" });
    const j = await call("server_epoch_gen_start", { p_user_id: user, p_kind: "speech", p_credits: 20, p_params: {} });
    await call("server_epoch_gen_submitted", { p_id: j.job.id, p_epoch_job_id: "ep_job_9" });
    const bad = await post(t, "/epoch/webhook", raw, headers(raw, now(), "whsec_wrong_0000000"));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ code: "invalid_signature" });
    expect((await post(t, "/epoch/webhook", raw, headers(raw, now() - 301))).status).toBe(400);
    expect((await post(t, "/epoch/webhook", raw, headers(raw, now(), SECRET, "evt_other"))).status).toBe(400);
    const ok = await post(t, "/epoch/webhook", raw, headers(raw, now(), SECRET, "evt_ep_1"));
    expect(await ok.json()).toEqual({ ok: true, duplicate: false, matched: true });
    expect(await (await post(t, "/epoch/webhook", raw, headers(raw))).json()).toEqual({ ok: true, duplicate: true, matched: false });
    expect((await call("server_claude_wallet", { p_user_id: user })).balance_tenths).toBe(30);
    expect((await call("server_epoch_gen_get", { p_user_id: user, p_id: j.job.id })).status).toBe("failed");
    // an event naming someone else as the owner is recorded but not applied
    const j2 = await call("server_epoch_gen_start", { p_user_id: user, p_kind: "speech", p_credits: 0, p_params: {} });
    await call("server_epoch_gen_submitted", { p_id: j2.job.id, p_epoch_job_id: "ep_job_10" });
    const other = JSON.stringify({ id: "evt_ep_2", type: "job.succeeded", user_id: "someone-else", data: { id: "ep_job_10", result: {} } });
    expect(await (await post(t, "/epoch/webhook", other, headers(other))).json()).toEqual({ ok: true, duplicate: false, matched: false });
    expect((await call("server_epoch_gen_get", { p_user_id: user, p_id: j2.job.id })).status).toBe("running");
  });
});

describe("PayPal /paypal/webhook", () => {
  function paypalApi(verification: "SUCCESS" | "FAILURE", userId: string) {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init: { body?: string }) => {
      calls.push(String(url));
      if (url.endsWith("/v1/oauth2/token")) return Response.json({ access_token: "tok", expires_in: 3600 });
      if (url.endsWith("/v1/notifications/verify-webhook-signature")) {
        const b = JSON.parse(init.body ?? "{}");
        return Response.json({ verification_status: b.webhook_id === "WH-TEST" && b.transmission_sig === "sig" ? verification : "FAILURE" });
      }
      if (url.includes("/v2/checkout/orders/ORDER12345/capture")) {
        return Response.json({ id: "ORDER12345", status: "COMPLETED", payer: { email_address: "sub@example.test" },
          purchase_units: [{ payments: { captures: [{ id: "CAP1", status: "COMPLETED", custom_id: `${userId}|api_access`, amount: { value: "49.00", currency_code: "USD" } }] } }] });
      }
      return new Response("{}", { status: 404 });
    });
    return calls;
  }
  const event = JSON.stringify({ event_type: "CHECKOUT.ORDER.APPROVED", resource: { id: "ORDER12345" } });
  const sigHeaders = { "paypal-auth-algo": "SHA256withRSA", "paypal-cert-url": "https://api.sandbox.paypal.com/cert", "paypal-transmission-id": "t1", "paypal-transmission-sig": "sig", "paypal-transmission-time": "2026-11-01T00:00:00Z" };

  test("401 unless PayPal verifies the delivery; an approved order is captured and recorded once", async () => {
    const t = setup();
    Object.assign(process.env, { PAYPAL_CLIENT_ID: "cid", PAYPAL_CLIENT_SECRET: "csecret", PAYPAL_WEBHOOK_ID: "WH-TEST" });
    const user = await userWithUuid(t);
    paypalApi("FAILURE", UUID);
    expect((await post(t, "/paypal/webhook", event, sigHeaders)).status).toBe(401);
    expect((await post(t, "/paypal/webhook", "not json", sigHeaders)).status).toBe(400);
    paypalApi("SUCCESS", UUID);
    expect((await post(t, "/paypal/webhook", event, { ...sigHeaders, "paypal-transmission-sig": "forged" })).status).toBe(401);
    expect((await post(t, "/paypal/webhook", event, sigHeaders)).status).toBe(200);
    expect((await post(t, "/paypal/webhook", event, sigHeaders)).status).toBe(200);
    const orders = await t.run((ctx) => ctx.db.query("orders").collect());
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ session_id: "paypal_ORDER12345", product_id: "api_access", user_id: await idOf(t, user), amount_total: 4900 });
    expect(await rpc(t)("server_api_entitled", { p_user_id: user })).toBe(true);
  });
});
