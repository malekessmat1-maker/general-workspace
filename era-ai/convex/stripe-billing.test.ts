import assert from "node:assert/strict";
import { test } from "vitest";
import { randomUUID } from "node:crypto";
import { plans as catalogue } from "../src/content/plans.ts";
import {
  createStripePaymentProvider,
  signStripePayload,
  type StripeApi,
  type StripeEvent,
} from "../src/lib/billing/payments/stripe.ts";
import { ProviderRequestError } from "../src/lib/billing/payments/types.ts";
import { resolvePlans } from "../src/lib/billing/plans.ts";
import type { Rpc } from "../src/lib/billing/rpc.ts";
import { receiveEvents, type EventDeps } from "../src/lib/billing/subscription-events.ts";
import { idOf, newUser as customer, rpc as gateway, setup as convex } from "./test.helpers";

/**
 * Signed Stripe events through the ledger and the wallet: the database half of tests/stripe-billing.test.ts, check for check, on Convex (the backend Era runs on).
 * The payment provider is simulated and signed with made-up secrets: nothing is contacted and no money moves.
 */

const KEYS = {
  STRIPE_SECRET_KEY: "sk_test_FAKEFAKEFAKE0001",
  STRIPE_WEBHOOK_SECRET: "whsec_FAKEFAKEFAKE0001",
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_FAKEFAKEFAKE0001",
};
const PRICES = { STRIPE_PRICE_TAKE: "price_take", STRIPE_PRICE_SCENE: "price_scene", STRIPE_PRICE_SEQUENCE: "price_sequence", STRIPE_PRICE_FEATURE: "price_feature", STRIPE_PRICE_STUDIO: "price_studio" };
const PLANS = resolvePlans(PRICES, catalogue);
const NOW = 1_792_400_000; // a fixed "now" in unix seconds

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

const t = convex();
/** Exactly what the Next.js server sends: undefined left out, dates as ISO text. */
const rpc: Rpc = (fn, args) => gateway(t)(fn, JSON.parse(JSON.stringify(args)));
/** Rows of one customer, oldest first. */
const rowsOf = async (table: "claude_credit_ledger" | "billing_subscriptions", uid: string) => {
  const user = await idOf(t, uid);
  return t.run(async (ctx) => (await ctx.db.query(table).collect()).filter((r) => r.user_id === user));
};
/** The wallet as it would stand after this much was spent. */
const leave = async (uid: string, tenths: number) => {
  const user = await idOf(t, uid);
  await t.run(async (ctx) => ctx.db.patch((await ctx.db.query("claude_wallets").withIndex("by_user", (q) => q.eq("user_id", user)).unique())!._id, { balance_tenths: tenths, plan_tenths: tenths }));
};

const deps = (): EventDeps => ({ rpc, plans: PLANS, acceptTestPayments: false, renewalNoticeDays: null, billingUrl: "https://era.test/settings?tab=billing", email: async () => true });

async function newUser() {
  const uid = randomUUID();
  await customer(t, { legacy: uid, email: `${uid}@test.local` });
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

test("checkout → plan and credits once; renewal resets the month; Stripe ids on the profile", async () => {
  const uid = await newUser();
  const subId = id("sub"), cus = id("cus"), first = id("in"), renewal = id("in");
  const sub = subscription({ id: subId, customer: cus, userId: uid, plan: "take", latestInvoice: first });
  const objects: Record<string, Record<string, unknown>> = { [subId]: sub, [first]: invoice({ id: first, sub: subId, userId: uid }) };
  const api = fakeApi(objects);

  const r = await deliver(api, event("checkout.session.completed", { id: id("cs"), mode: "subscription", subscription: subId, invoice: first, payment_status: "paid", client_reference_id: uid }));
  assert.deepEqual(r.map((x) => x.status), ["processed", "processed"], JSON.stringify(r));
  let w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths, w.plan], [100, 100, "take"], "Take grants 10 credits");

  // Stripe also sends these for the same purchase: nothing is granted twice.
  await deliver(api, event("customer.subscription.created", sub));
  await deliver(api, event("invoice.paid", objects[first]));
  w = await wallet(uid);
  assert.equal(w.balance_tenths, 100, "one grant per paid invoice, whichever event reports it");

  const user = await idOf(t, uid);
  const profile = (await t.run((ctx) => ctx.db.get(user)))!;
  assert.deepEqual({ stripe_customer_id: profile.stripe_customer_id, stripe_subscription_id: profile.stripe_subscription_id }, { stripe_customer_id: cus, stripe_subscription_id: subId });

  // Spend a little, then renew: unused plan credits expire and the new month is granted.
  await leave(uid, 50);
  await deliver(api, event("invoice.paid", invoice({ id: renewal, sub: subId, reason: "subscription_cycle", paidAt: NOW + 31 * 86400 })));
  w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths], [100, 100], "the renewal resets the month's credits (no rollover)");
});

test("a failed payment marks the plan past due and blocks new jobs until a payment goes through", async () => {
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
  assert.deepEqual((await rowsOf("billing_subscriptions", uid)).map((r) => "status" in r && r.status), ["past_due"]);

  // Stripe's retry succeeds: the renewal is granted and new jobs are allowed again.
  await deliver(api, event("invoice.paid", invoice({ id: renewal, sub: subId, reason: "subscription_cycle", paidAt: Math.floor(Date.now() / 1000) + 1 })));
  await deliver(api, event("customer.subscription.updated", { ...sub, status: "active" }, { created: Math.floor(Date.now() / 1000) + 2, previous: { status: "past_due" } }));
  assert.equal((await wallet(uid)).payment_blocked, false);
  assert.notEqual((await startJob(uid)).code, "payment_past_due");
});

test("cancellation: the plan runs to the period end; when Stripe deletes the subscription the plan ends and its credits expire once", async () => {
  const uid = await newUser();
  const subId = id("sub"), cus = id("cus"), first = id("in");
  const sub = subscription({ id: subId, customer: cus, userId: uid, plan: "scene", price: "price_scene" });
  const api = fakeApi({ [subId]: sub });
  const t = Math.floor(Date.now() / 1000);
  await deliver(api, event("customer.subscription.created", sub, { created: t }));
  await deliver(api, event("invoice.paid", invoice({ id: first, sub: subId, userId: uid, plan: "scene", cents: 4000 })));
  await rpc("server_claude_admin_adjust", { p_user_id: uid, p_delta_tenths: 15, p_actor: "admin:test", p_reason: "goodwill" });
  let w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths, w.plan], [255, 240, "scene"]);

  await deliver(api, event("customer.subscription.updated", { ...sub, cancel_at_period_end: true }, { created: t + 1, previous: { cancel_at_period_end: false } }));
  w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan], [255, "scene"], "still active until the period ends");

  const ended = { ...sub, status: "canceled", ended_at: t + 2, cancel_at_period_end: true };
  await deliver(api, event("customer.subscription.deleted", ended, { created: t + 2 }));
  w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths, w.plan], [15, 0, null], "the plan ends; operator credits stay");
  await deliver(api, event("customer.subscription.deleted", ended, { created: t + 3 }));
  assert.equal((await rowsOf("claude_credit_ledger", uid)).filter((r) => "entry" in r && r.entry === "expire").length, 1, "expired once");
  assert.equal((await startJob(uid)).code === "payment_past_due", false, "an ended plan isn't a failed payment");
});

test("test-mode payments grant nothing unless explicitly allowed", async () => {
  const uid = await newUser();
  const subId = id("sub");
  const sub = subscription({ id: subId, customer: id("cus"), userId: uid });
  const api = fakeApi({ [subId]: sub });
  await deliver(api, event("customer.subscription.created", sub));
  await deliver(api, event("invoice.paid", invoice({ id: id("in"), sub: subId, livemode: false })));
  assert.equal((await wallet(uid)).balance_tenths, 0);
});
