import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { plans as catalogue } from "../src/content/plans.ts";
import { selectPaymentProvider } from "../src/lib/billing/payments/registry.ts";
import {
  createStripeApi,
  createStripePaymentProvider,
  normalizeStripeEvent,
  normalizeStripePayload,
  signStripePayload,
  STRIPE_API_VERSION,
  stripeConfig,
  verifyStripeSignature,
  type StripeApi,
  type StripeEvent,
} from "../src/lib/billing/payments/stripe.ts";
import { checkCapabilities, ProviderRequestError } from "../src/lib/billing/payments/types.ts";
import { planForPrice, resolvePlans } from "../src/lib/billing/plans.ts";
import type { Rpc } from "../src/lib/billing/rpc.ts";
import { receiveEvents, type EventDeps } from "../src/lib/billing/subscription-events.ts";

/**
 * Stripe Billing: configuration, signatures, event normalization (pre-basil and
 * basil payload shapes), the hosted actions, and — against the test database
 * (scripts/billing-test-db.sh) — signed Stripe events end to end through the
 * ledger and the Claude wallet. Nothing here contacts Stripe; every key and id is fake.
 */

const KEYS = {
  STRIPE_SECRET_KEY: "sk_test_FAKEFAKEFAKE0001",
  STRIPE_WEBHOOK_SECRET: "whsec_FAKEFAKEFAKE0001",
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_FAKEFAKEFAKE0001",
};
const PRICES = { STRIPE_PRICE_TAKE: "price_take", STRIPE_PRICE_SCENE: "price_scene", STRIPE_PRICE_SEQUENCE: "price_sequence", STRIPE_PRICE_FEATURE: "price_feature", STRIPE_PRICE_STUDIO: "price_studio" };
const PLANS = resolvePlans(PRICES, catalogue);
const NOW = 1_792_400_000; // a fixed "now" in unix seconds
const now = () => NOW * 1000;

// ── Configuration ───────────────────────────────────────────────────────────

test("Stripe is selected only with all three keys, well-formed and in the same mode", () => {
  assert.equal(stripeConfig({}).ok, false);
  assert.match((stripeConfig({ STRIPE_SECRET_KEY: KEYS.STRIPE_SECRET_KEY }) as { reason: string }).reason, /STRIPE_WEBHOOK_SECRET, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY/);
  assert.equal(stripeConfig({ ...KEYS, STRIPE_SECRET_KEY: "nope" }).ok, false);
  assert.equal(stripeConfig({ ...KEYS, STRIPE_WEBHOOK_SECRET: "secret" }).ok, false);
  assert.match((stripeConfig({ ...KEYS, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_FAKEFAKEFAKE0001" }) as { reason: string }).reason, /different modes/);
  const ok = stripeConfig(KEYS);
  assert.ok(ok.ok && ok.live === false);
  assert.ok(stripeConfig({ ...KEYS, STRIPE_SECRET_KEY: "rk_test_FAKEFAKEFAKE0001" }).ok, "restricted keys work");

  assert.equal(selectPaymentProvider({}).provider, null, "no keys: nothing is sold");
  assert.equal(selectPaymentProvider(KEYS).provider?.name, "stripe");
  assert.equal(selectPaymentProvider({ ...KEYS, BILLING_PAYMENT_PROVIDER: "stripe" }).provider?.name, "stripe");
  assert.equal(selectPaymentProvider({ ...KEYS, BILLING_PAYMENT_PROVIDER: "none" }).provider, null, "the off switch wins");
  assert.equal(selectPaymentProvider({ ...KEYS, BILLING_PAYMENT_PROVIDER: "paddle" }).provider, null);
  assert.ok(checkCapabilities(createStripePaymentProvider({ ...KEYS_CFG, api: fakeApi({}) }).capabilities).ok);
});

test("plan prices come from STRIPE_PRICE_<PLAN>; a plan without one stays disabled", () => {
  assert.ok(PLANS.every((p) => p.ready));
  assert.equal(planForPrice(PLANS, "price_scene")?.id, "scene");
  const partial = resolvePlans({ STRIPE_PRICE_TAKE: "price_take" }, catalogue);
  assert.deepEqual(partial.filter((p) => p.ready).map((p) => p.id), ["take"]);
  assert.match(partial[1].missing.join(), /STRIPE_PRICE_SCENE/);
  assert.equal(resolvePlans({ BILLING_PRICE_TAKE: "price_take" }, catalogue)[0].ready, false, "the old variable names are no longer read");
});

// ── Signatures ──────────────────────────────────────────────────────────────

test("webhook signatures: valid, tampered, stale, wrong secret, several v1 values", () => {
  const body = JSON.stringify({ id: "evt_1" });
  const secret = KEYS.STRIPE_WEBHOOK_SECRET;
  const header = signStripePayload(body, secret, NOW);
  assert.ok(verifyStripeSignature(body, header, secret, NOW));
  assert.ok(verifyStripeSignature(body, header, secret, NOW + 299));
  assert.equal(verifyStripeSignature(body, header, secret, NOW + 301), false, "older than 5 minutes");
  assert.equal(verifyStripeSignature(body + " ", header, secret, NOW), false, "tampered body");
  assert.equal(verifyStripeSignature(body, header, "whsec_other", NOW), false);
  assert.equal(verifyStripeSignature(body, null, secret, NOW), false);
  assert.equal(verifyStripeSignature(body, `t=${NOW}`, secret, NOW), false);
  const rolled = `t=${NOW},v1=${"0".repeat(64)},${header.split(",")[1]}`;
  assert.ok(verifyStripeSignature(body, rolled, secret, NOW), "any matching v1 (secret rotation) is accepted");
});

// ── Fixtures ────────────────────────────────────────────────────────────────

const KEYS_CFG = { secretKey: KEYS.STRIPE_SECRET_KEY, webhookSecret: KEYS.STRIPE_WEBHOOK_SECRET, live: false };
const id = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 20)}`;

type Calls = { method: "get" | "post"; path: string; data?: Record<string, unknown>; key?: string }[];
function fakeApi(objects: Record<string, Record<string, unknown>>, calls: Calls = []): StripeApi {
  return {
    async get(path, query) {
      calls.push({ method: "get", path, data: query });
      if (path === "/invoice_payments") {
        const inv = Object.values(objects).find((o) => o.object === "invoice" && o.payment_intent === query?.["payment[payment_intent]"]);
        return { data: inv ? [{ invoice: inv.id }] : [] };
      }
      const o = objects[path.split("/").pop()!];
      if (!o) throw new ProviderRequestError(`No such object: ${path}`, true);
      return o;
    },
    async post(path, form, key) {
      calls.push({ method: "post", path, data: form, key });
      if (path === "/checkout/sessions") return { id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" };
      if (path === "/billing_portal/sessions") return { url: "https://billing.stripe.com/p/session/test_1" };
      return { id: path.split("/").pop() };
    },
  };
}

/** A subscription in the basil shape (period on the item) or the older one (period on the subscription). */
function subscription(o: { id: string; customer: string; userId?: string; plan?: string; price?: string; status?: string; periodEnd?: number; basil?: boolean; cancelAtPeriodEnd?: boolean; cancelAt?: number | null; endedAt?: number | null; latestInvoice?: string | null }) {
  const periodEnd = o.periodEnd ?? NOW + 30 * 86400;
  const basil = o.basil ?? true;
  return {
    id: o.id,
    object: "subscription",
    customer: o.customer,
    status: o.status ?? "active",
    cancel_at_period_end: o.cancelAtPeriodEnd ?? false,
    cancel_at: o.cancelAt ?? null,
    ended_at: o.endedAt ?? null,
    default_payment_method: "pm_1",
    latest_invoice: o.latestInvoice ?? null,
    metadata: o.userId ? { era_user_id: o.userId, era_plan: o.plan ?? "take" } : {},
    ...(basil ? {} : { current_period_end: periodEnd }),
    items: { data: [{ id: `si_${o.id}`, price: { id: o.price ?? "price_take" }, ...(basil ? { current_period_end: periodEnd } : {}) }] },
  };
}

function invoice(o: { id: string; sub: string; userId?: string; plan?: string; reason?: string; cents?: number; status?: string; basil?: boolean; livemode?: boolean; paidAt?: number; discount?: number; attempt?: number; nextAttempt?: number | null; paymentIntent?: string }) {
  const cents = o.cents ?? 2000;
  const meta = o.userId ? { era_user_id: o.userId, era_plan: o.plan ?? "take" } : {};
  const link = (o.basil ?? true) ? { parent: { type: "subscription_details", subscription_details: { subscription: o.sub, metadata: meta } } } : { subscription: o.sub, subscription_details: { metadata: meta } };
  return {
    id: o.id,
    object: "invoice",
    ...link,
    billing_reason: o.reason ?? "subscription_create",
    status: o.status ?? "paid",
    currency: "usd",
    subtotal: cents,
    total: cents - (o.discount ?? 0),
    total_discount_amounts: o.discount ? [{ amount: o.discount }] : [],
    amount_due: cents,
    livemode: o.livemode ?? true,
    attempt_count: o.attempt ?? 1,
    next_payment_attempt: o.nextAttempt ?? null,
    status_transitions: { paid_at: o.paidAt ?? NOW },
    payment_intent: o.paymentIntent ?? null,
  };
}

const event = (type: string, object: Record<string, unknown>, o: { id?: string; created?: number; previous?: Record<string, unknown> } = {}): StripeEvent => ({
  id: o.id ?? id("evt"),
  type,
  created: o.created ?? NOW,
  livemode: true,
  data: { object, ...(o.previous ? { previous_attributes: o.previous } : {}) },
});

// ── Normalization ───────────────────────────────────────────────────────────

test("subscriptions: both payload shapes, status mapping, cancellation at period end, owner from metadata", () => {
  const user = randomUUID();
  for (const basil of [true, false]) {
    const [e] = normalizeStripePayload(event("customer.subscription.updated", subscription({ id: "sub_a", customer: "cus_a", userId: user, basil, periodEnd: NOW + 100 })), now);
    assert.equal(e.kind, "subscription");
    if (e.kind !== "subscription") continue;
    assert.equal(e.subscription.ref, "sub_a");
    assert.equal(e.subscription.customerRef, "cus_a");
    assert.equal(e.subscription.userId, user);
    assert.equal(e.subscription.priceRef, "price_take");
    assert.equal(e.subscription.currentPeriodEnd, new Date((NOW + 100) * 1000).toISOString());
    assert.equal(e.subscription.paymentMethod, "present");
  }
  const status = (s: string) => {
    const [e] = normalizeStripePayload(event("customer.subscription.updated", subscription({ id: "sub_b", customer: "cus_b", status: s })), now);
    return e?.kind === "subscription" ? e.subscription.status : null;
  };
  assert.equal(status("incomplete_expired"), "expired");
  assert.equal(status("past_due"), "past_due");
  assert.equal(status("weird"), null, "an unknown status is not guessed");
  const portalCancel = normalizeStripePayload(event("customer.subscription.updated", subscription({ id: "sub_c", customer: "cus_c", periodEnd: NOW + 500, cancelAt: NOW + 500 })), now)[0];
  assert.ok(portalCancel.kind === "subscription" && portalCancel.subscription.cancelAtPeriodEnd, "cancel_at at the period end counts as cancelling at period end");
  const deleted = normalizeStripePayload(event("customer.subscription.deleted", subscription({ id: "sub_d", customer: "cus_d", status: "canceled", endedAt: NOW })), now)[0];
  assert.ok(deleted.kind === "subscription" && deleted.subscription.status === "canceled" && deleted.subscription.endedAt);
  const bad = subscription({ id: "sub_e", customer: "cus_e" });
  bad.metadata = { era_user_id: "not-a-uuid", era_plan: "take" };
  const e = normalizeStripePayload(event("customer.subscription.created", bad), now)[0];
  assert.ok(e.kind === "subscription" && e.subscription.userId === null, "a malformed account id is dropped, never trusted");
});

test("invoices: paid ones become payments (reason from billing_reason), others don't; failures carry retries", () => {
  for (const basil of [true, false]) {
    const [p] = normalizeStripePayload(event("invoice.paid", invoice({ id: "in_1", sub: "sub_a", basil, discount: 0 })), now);
    assert.ok(p.kind === "payment_succeeded");
    if (p.kind !== "payment_succeeded") continue;
    assert.deepEqual([p.payment.ref, p.payment.subscriptionRef, p.payment.reason, p.payment.currency, p.payment.totalCents, p.payment.testMode], ["in_1", "sub_a", "initial", "USD", 2000, false]);
  }
  const reason = (r: string) => {
    const [p] = normalizeStripePayload(event("invoice.paid", invoice({ id: "in_2", sub: "sub_a", reason: r })), now);
    return p?.kind === "payment_succeeded" ? p.payment.reason : null;
  };
  assert.equal(reason("subscription_cycle"), "renewal");
  assert.equal(reason("subscription_update"), "plan_change");
  assert.equal(reason("manual"), null, "a manual invoice grants nothing");
  assert.deepEqual(normalizeStripePayload(event("invoice.paid", invoice({ id: "in_3", sub: "sub_a", status: "open" })), now), [], "only paid invoices");
  const disc = normalizeStripePayload(event("invoice.paid", invoice({ id: "in_4", sub: "sub_a", discount: 500 })), now)[0];
  assert.ok(disc.kind === "payment_succeeded" && disc.payment.discountCents === 500, "discounts are reported (and the ledger refuses them)");
  const test_ = normalizeStripePayload(event("invoice.paid", invoice({ id: "in_5", sub: "sub_a", livemode: false })), now)[0];
  assert.ok(test_.kind === "payment_succeeded" && test_.payment.testMode);

  const [f] = normalizeStripePayload(event("invoice.payment_failed", invoice({ id: "in_6", sub: "sub_a", reason: "subscription_cycle", status: "open", attempt: 2, nextAttempt: NOW + 86400 })), now);
  assert.ok(f.kind === "payment_failed" && f.failure.attempt === 2 && !f.failure.final && f.failure.reason === "renewal");
  const [last] = normalizeStripePayload(event("invoice.payment_failed", invoice({ id: "in_6", sub: "sub_a", reason: "subscription_cycle", status: "open", attempt: 4, nextAttempt: null })), now);
  assert.ok(last.kind === "payment_failed" && last.failure.final);

  const [u] = normalizeStripePayload(event("invoice.upcoming", { ...invoice({ id: "in_7", sub: "sub_a", status: "draft", nextAttempt: NOW + 3 * 86400 }), id: undefined }), now);
  assert.ok(u.kind === "renewal_upcoming" && u.renewal.subscriptionRef === "sub_a");
  assert.deepEqual(normalizeStripePayload(event("customer.created", { id: "cus_1" }), now), [], "unrelated events are ignored");
});

test("checkout, refunds and disputes are completed with lookups at Stripe", async () => {
  const user = randomUUID();
  const sub = subscription({ id: "sub_k", customer: "cus_k", userId: user, latestInvoice: "in_k" });
  const inv = invoice({ id: "in_k", sub: "sub_k", userId: user, paymentIntent: "pi_k" });
  const calls: Calls = [];
  const api = fakeApi({ sub_k: sub, in_k: inv, ch_k: { id: "ch_k", payment_intent: "pi_k" } }, calls);

  const session = { id: "cs_1", object: "checkout.session", mode: "subscription", subscription: "sub_k", invoice: "in_k", payment_status: "paid", client_reference_id: user };
  const out = await normalizeStripeEvent(event("checkout.session.completed", session, { id: "evt_co" }), api, now);
  assert.deepEqual(out.map((e) => [e.id, e.kind]), [["evt_co:subscription", "subscription"], ["evt_co:payment", "payment_succeeded"]]);
  assert.equal(out[0].occurredAt, new Date(NOW * 1000).toISOString(), "the fetched subscription is dated when it was read");
  assert.deepEqual(await normalizeStripeEvent(event("checkout.session.completed", { ...session, mode: "payment" }), api, now), [], "one-time purchases aren't plan events");
  const unpaid = await normalizeStripeEvent(event("checkout.session.completed", { ...session, payment_status: "unpaid" }), api, now);
  assert.deepEqual(unpaid.map((e) => e.kind), ["subscription"], "no payment until the invoice is paid");

  const created = await normalizeStripeEvent(event("customer.subscription.created", sub, { id: "evt_cr" }), api, now);
  assert.deepEqual(created.map((e) => e.kind), ["subscription", "payment_succeeded"]);
  const plainUpdate = await normalizeStripeEvent(event("customer.subscription.updated", sub, { previous: { cancel_at_period_end: true } }), api, now);
  assert.deepEqual(plainUpdate.map((e) => e.kind), ["subscription"], "only a status change looks up the invoice");

  const refunded = await normalizeStripeEvent(event("charge.refunded", { id: "ch_k", payment_intent: "pi_k", amount_refunded: 2000, refunded: true }), api, now);
  assert.ok(refunded[0]?.kind === "payment_refunded" && refunded[0].refund.paymentRef === "in_k" && refunded[0].refund.full);
  const legacy = await normalizeStripeEvent(event("charge.refunded", { id: "ch_x", invoice: "in_k", amount_refunded: 500, refunded: false }), api, now);
  assert.ok(legacy[0]?.kind === "payment_refunded" && !legacy[0].refund.full && legacy[0].refund.refundedCents === 500);
  assert.deepEqual(await normalizeStripeEvent(event("charge.refunded", { id: "ch_y", payment_intent: "pi_other", amount_refunded: 499, refunded: true }), api, now), [], "a one-time purchase refund isn't a plan refund");

  const lost = await normalizeStripeEvent(event("charge.dispute.closed", { id: "dp_1", charge: "ch_k", status: "lost", amount: 2000 }), api, now);
  assert.ok(lost[0]?.kind === "payment_disputed" && lost[0].dispute.status === "lost" && lost[0].dispute.paymentRef === "in_k");
  const opened = await normalizeStripeEvent(event("charge.dispute.created", { id: "dp_2", charge: "ch_k", status: "needs_response", amount: 2000 }), api, now);
  assert.ok(opened[0]?.kind === "payment_disputed" && opened[0].dispute.status === "opened");

  await assert.rejects(normalizeStripeEvent(event("checkout.session.completed", { ...session, subscription: "sub_missing" }), api, now), "a failed lookup throws, so Stripe delivers again");
});

// ── Hosted actions ──────────────────────────────────────────────────────────

test("checkout session: subscription mode, the plan's price, the account id, email prefilled or the existing customer", async () => {
  const calls: Calls = [];
  const stripe = createStripePaymentProvider({ ...KEYS_CFG, api: fakeApi({}, calls) });
  const user = randomUUID();
  const { url } = await stripe.startSubscription({ userId: user, email: "a@b.test", planId: "scene", priceRef: "price_scene", successUrl: "https://era.test/ok", cancelUrl: "https://era.test/pricing", idempotencyKey: "k1" });
  assert.match(url, /^https:\/\/checkout\.stripe\.com\//);
  const c = calls[0];
  assert.equal(c.path, "/checkout/sessions");
  assert.equal(c.key, "k1");
  assert.deepEqual(
    { mode: c.data!.mode, price: c.data!["line_items[0][price]"], qty: c.data!["line_items[0][quantity]"], ref: c.data!.client_reference_id, email: c.data!.customer_email, subUser: c.data!["subscription_data[metadata][era_user_id]"], subPlan: c.data!["subscription_data[metadata][era_plan]"] },
    { mode: "subscription", price: "price_scene", qty: 1, ref: user, email: "a@b.test", subUser: user, subPlan: "scene" },
  );
  assert.equal("allow_promotion_codes" in c.data!, false, "no promotion codes: discounted payments aren't granted");
  await stripe.startSubscription({ userId: user, email: "a@b.test", customerRef: "cus_old", planId: "take", priceRef: "price_take", successUrl: "https://era.test/ok", cancelUrl: "https://era.test/pricing", idempotencyKey: "k2" });
  assert.equal(calls[1].data!.customer, "cus_old");
  assert.equal("customer_email" in calls[1].data!, false, "a returning customer keeps their Stripe customer");
});

test("upgrade, cancel and the Customer Portal", async () => {
  const calls: Calls = [];
  const stripe = createStripePaymentProvider({ ...KEYS_CFG, api: fakeApi({ sub_u: subscription({ id: "sub_u", customer: "cus_u" }) }, calls) });
  await stripe.changePlan({ subscriptionRef: "sub_u", priceRef: "price_scene", idempotencyKey: "pc1" });
  const change = calls.find((c) => c.method === "post")!;
  assert.deepEqual(change.data, { "items[0][id]": "si_sub_u", "items[0][price]": "price_scene", proration_behavior: "always_invoice", payment_behavior: "error_if_incomplete" });
  assert.equal(change.key, "pc1");
  await stripe.cancelAtPeriodEnd({ subscriptionRef: "sub_u", idempotencyKey: "c1" });
  assert.deepEqual(calls.at(-1)!.data, { cancel_at_period_end: true });
  const url = await stripe.manageUrl({ customerRef: "cus_u", returnUrl: "https://era.test/settings?tab=billing" });
  assert.match(url, /^https:\/\/billing\.stripe\.com\//);
  assert.deepEqual(calls.at(-1)!.data, { customer: "cus_u", return_url: "https://era.test/settings?tab=billing" });
});

test("REST client: pinned version, idempotency key, 4xx is a definite refusal, 5xx and network errors are unknown", async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const respond = (status: number, body: unknown) => async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), init: init! });
    return new Response(JSON.stringify(body), { status });
  };
  const ok = createStripeApi("sk_test_x", respond(200, { id: "sub_1" }) as typeof fetch);
  await ok.post("/subscriptions/sub_1", { cancel_at_period_end: true }, "idem-1");
  const h = seen[0].init.headers as Record<string, string>;
  assert.equal(seen[0].url, "https://api.stripe.com/v1/subscriptions/sub_1");
  assert.equal(h["Stripe-Version"], STRIPE_API_VERSION);
  assert.equal(h["Idempotency-Key"], "idem-1");
  assert.equal(seen[0].init.body, "cancel_at_period_end=true");
  const refused = await createStripeApi("sk_test_x", respond(402, { error: { message: "Your card was declined." } }) as typeof fetch).post("/x", {}).catch((e) => e);
  assert.ok(refused instanceof ProviderRequestError && refused.definite && /declined/.test(refused.message));
  const unknown = await createStripeApi("sk_test_x", respond(503, {}) as typeof fetch).get("/x").catch((e) => e);
  assert.ok(unknown instanceof ProviderRequestError && !unknown.definite);
  const offline = await createStripeApi("sk_test_x", (async () => { throw new Error("ECONNRESET"); }) as typeof fetch).get("/x").catch((e) => e);
  assert.ok(offline instanceof ProviderRequestError && !offline.definite);
});

test("receiveWebhook refuses unsigned or stale deliveries", async () => {
  const stripe = createStripePaymentProvider({ ...KEYS_CFG, api: fakeApi({}), now });
  const body = JSON.stringify(event("invoice.paid", invoice({ id: "in_s", sub: "sub_s" })));
  const headers = (h: string | null) => ({ get: (n: string) => (n === "stripe-signature" ? h : null) });
  assert.equal(await stripe.receiveWebhook(body, headers(null)), null);
  assert.equal(await stripe.receiveWebhook(body, headers(signStripePayload(body, "whsec_wrong", NOW))), null);
  assert.equal(await stripe.receiveWebhook(body, headers(signStripePayload(body, KEYS.STRIPE_WEBHOOK_SECRET, NOW - 600))), null);
  const ok = await stripe.receiveWebhook(body, headers(signStripePayload(body, KEYS.STRIPE_WEBHOOK_SECRET, NOW)));
  assert.equal(ok?.events[0].kind, "payment_succeeded");
  assert.equal(stripe.verifyWebhook(body, headers(signStripePayload(body, KEYS.STRIPE_WEBHOOK_SECRET, NOW)))?.events[0].kind, "payment_succeeded");
});

// ── End to end against the test database ────────────────────────────────────

const URL = process.env.BILLING_TEST_DATABASE_URL;
const skip = URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";
let pool: pg.Pool;
const rpc: Rpc = async (fn, args) => {
  const entries = Object.entries({ p_token: "test-token", ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]: [string, unknown]) => (v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v));
  return (await pool.query(sql, values)).rows[0].r;
};
before(async () => {
  if (URL) pool = new pg.Pool({ connectionString: URL, max: 5 });
});
after(async () => {
  await pool?.end();
});

const deps = (): EventDeps => ({ rpc, plans: PLANS, acceptTestPayments: false, renewalNoticeDays: null, billingUrl: "https://era.test/settings?tab=billing", email: async () => true });

async function newUser() {
  const uid = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [uid, `${uid}@test.local`]);
  return uid;
}

/** Signs a Stripe event, receives it like /api/stripe/webhook does, and applies it. */
async function deliver(api: StripeApi, e: StripeEvent) {
  const stripe = createStripePaymentProvider({ ...KEYS_CFG, api, now: () => Date.now() });
  const body = JSON.stringify(e);
  const verified = await stripe.receiveWebhook(body, { get: () => signStripePayload(body, KEYS.STRIPE_WEBHOOK_SECRET) });
  assert.ok(verified, "the signed delivery must verify");
  return receiveEvents(deps(), "stripe", verified.events);
}

const wallet = async (uid: string) => (await rpc<{ balance_tenths: number; plan_tenths: number; plan: string | null; payment_blocked: boolean }>("server_claude_wallet", { p_user_id: uid }));
const startJob = (uid: string) =>
  rpc<{ ok: boolean; code?: string }>("server_claude_start_job", {
    p_user_id: uid, p_kind: "other", p_job_type: "export", p_parent_job_id: null, p_model: "claude-sonnet-5-5",
    p_est: { "claude-sonnet-5-5": 0.01 }, p_allow_downgrade: false, p_input: { prompt: "p" },
  });
const createProject = (uid: string) =>
  rpc<{ ok: boolean; error?: string }>("server_create_project", {
    p_user_id: uid, p_ref: `ERA-${randomUUID().slice(0, 8)}`, p_mode: "generate", p_title: "t", p_prompt: "p", p_look_id: null, p_aspect: "9:16",
    p_duration: 30, p_brief: null, p_files: [], p_credits: 10,
  });

test("checkout → plan and credits once; renewal resets the month; Stripe ids on the profile", { skip }, async () => {
  const uid = await newUser();
  const subId = id("sub"), cus = id("cus"), first = id("in"), renewal = id("in");
  const sub = subscription({ id: subId, customer: cus, userId: uid, plan: "take", latestInvoice: first });
  const objects: Record<string, Record<string, unknown>> = { [subId]: sub, [first]: invoice({ id: first, sub: subId, userId: uid }) };
  const api = fakeApi(objects);

  const r = await deliver(api, event("checkout.session.completed", { id: id("cs"), mode: "subscription", subscription: subId, invoice: first, payment_status: "paid", client_reference_id: uid }));
  assert.deepEqual(r.map((x) => x.status), ["processed", "processed"], JSON.stringify(r));
  let w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths, w.plan], [120, 120, "take"], "Take grants 12 credits");

  // Stripe also sends these for the same purchase: nothing is granted twice.
  await deliver(api, event("customer.subscription.created", sub));
  await deliver(api, event("invoice.paid", objects[first]));
  w = await wallet(uid);
  assert.equal(w.balance_tenths, 120, "one grant per paid invoice, whichever event reports it");

  const profile = (await pool.query("select stripe_customer_id, stripe_subscription_id from public.profiles where id = $1", [uid])).rows[0];
  assert.deepEqual(profile, { stripe_customer_id: cus, stripe_subscription_id: subId });

  // Spend a little, then renew: unused plan credits expire and the new month is granted.
  await pool.query("update public.claude_wallets set balance_tenths = 50, plan_tenths = 50 where user_id = $1", [uid]);
  await deliver(api, event("invoice.paid", invoice({ id: renewal, sub: subId, reason: "subscription_cycle", paidAt: NOW + 31 * 86400 })));
  w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths], [120, 120], "the renewal resets the month's credits (no rollover)");
});

test("a failed payment marks the plan past due and blocks new jobs until a payment goes through", { skip }, async () => {
  const uid = await newUser();
  const subId = id("sub"), cus = id("cus"), first = id("in"), renewal = id("in");
  const sub = subscription({ id: subId, customer: cus, userId: uid });
  const api = fakeApi({ [subId]: sub });
  await deliver(api, event("customer.subscription.created", sub));
  await deliver(api, event("invoice.paid", invoice({ id: first, sub: subId, userId: uid })));
  assert.equal((await wallet(uid)).payment_blocked, false);
  assert.notEqual((await startJob(uid)).code, "payment_past_due");

  const failed = invoice({ id: renewal, sub: subId, reason: "subscription_cycle", status: "open", attempt: 1, nextAttempt: NOW + 3 * 86400 });
  const [f] = await deliver(api, event("invoice.payment_failed", failed, { created: Math.floor(Date.now() / 1000) }));
  assert.equal(f.status, "processed");
  assert.equal((await wallet(uid)).payment_blocked, true, "blocked as soon as the failure arrives");
  assert.equal((await startJob(uid)).code, "payment_past_due");
  assert.deepEqual(await createProject(uid), { ok: false, error: "payment_past_due" });

  await deliver(api, event("customer.subscription.updated", { ...sub, status: "past_due" }, { created: Math.floor(Date.now() / 1000), previous: { status: "active" } }));
  assert.equal((await pool.query("select status from billing.subscriptions where provider_subscription_id = $1", [subId])).rows[0].status, "past_due");

  // Stripe's retry succeeds: the renewal is granted and new jobs are allowed again.
  await deliver(api, event("invoice.paid", invoice({ id: renewal, sub: subId, reason: "subscription_cycle", paidAt: Math.floor(Date.now() / 1000) + 1 })));
  await deliver(api, event("customer.subscription.updated", { ...sub, status: "active" }, { created: Math.floor(Date.now() / 1000) + 2, previous: { status: "past_due" } }));
  assert.equal((await wallet(uid)).payment_blocked, false);
  assert.notEqual((await startJob(uid)).code, "payment_past_due");
});

test("cancellation: the plan runs to the period end; when Stripe deletes the subscription the plan ends and its credits expire once", { skip }, async () => {
  const uid = await newUser();
  const subId = id("sub"), cus = id("cus"), first = id("in");
  const sub = subscription({ id: subId, customer: cus, userId: uid, plan: "scene", price: "price_scene" });
  const api = fakeApi({ [subId]: sub });
  const t = Math.floor(Date.now() / 1000);
  await deliver(api, event("customer.subscription.created", sub, { created: t }));
  await deliver(api, event("invoice.paid", invoice({ id: first, sub: subId, userId: uid, plan: "scene", cents: 4000 })));
  await pool.query("insert into public.claude_wallets (user_id) values ($1) on conflict do nothing", [uid]);
  await rpc("server_claude_admin_adjust", { p_user_id: uid, p_delta_tenths: 15, p_actor: "admin:test", p_reason: "goodwill" });
  let w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths, w.plan], [275, 260, "scene"]);

  await deliver(api, event("customer.subscription.updated", { ...sub, cancel_at_period_end: true }, { created: t + 1, previous: { cancel_at_period_end: false } }));
  w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan], [275, "scene"], "still active until the period ends");

  const ended = { ...sub, status: "canceled", ended_at: t + 2, cancel_at_period_end: true };
  await deliver(api, event("customer.subscription.deleted", ended, { created: t + 2 }));
  w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths, w.plan], [15, 0, null], "the plan ends; operator credits stay");
  await deliver(api, event("customer.subscription.deleted", ended, { created: t + 3 }));
  assert.equal((await pool.query("select count(*)::int as n from public.claude_credit_ledger where user_id = $1 and entry = 'expire'", [uid])).rows[0].n, 1, "expired once");
  assert.equal((await startJob(uid)).code === "payment_past_due", false, "an ended plan isn't a failed payment");
});

test("test-mode payments grant nothing unless explicitly allowed", { skip }, async () => {
  const uid = await newUser();
  const subId = id("sub");
  const sub = subscription({ id: subId, customer: id("cus"), userId: uid });
  const api = fakeApi({ [subId]: sub });
  await deliver(api, event("customer.subscription.created", sub));
  await deliver(api, event("invoice.paid", invoice({ id: id("in"), sub: subId, livemode: false })));
  assert.equal((await wallet(uid)).balance_tenths, 0);
});
