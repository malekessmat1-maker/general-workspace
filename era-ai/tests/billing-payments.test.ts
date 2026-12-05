import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import type { PlanConfig } from "../src/content/plans.ts";
import { plans as catalogue } from "../src/content/plans.ts";
import { paymentFailedNotice, planCancelled, planWelcome, renewalReminder } from "../src/lib/billing/notices.ts";
import { createMockPaymentProvider, MOCK_CAPABILITIES, MOCK_SIGNATURE_HEADER, normalizeMockEvent, type MockEvent } from "../src/lib/billing/payments/mock.ts";
import { selectPaymentProvider } from "../src/lib/billing/payments/registry.ts";
import { checkCapabilities, type BillingEvent } from "../src/lib/billing/payments/types.ts";
import { planForPrice, priceEnvName, resolvePlans, upgradesFrom } from "../src/lib/billing/plans.ts";
import type { Rpc } from "../src/lib/billing/rpc.ts";
import {
  decideDispute,
  decideFailure,
  decidePayment,
  decidePaymentMethod,
  decideRefund,
  decideRenewalUpcoming,
  decideSubscription,
  isBillingEvent,
  parseNoticeDays,
  receiveEvents,
  retryPendingEvents,
  sendRenewalReminders,
  type EventDeps,
  type SubscriptionContext,
} from "../src/lib/billing/subscription-events.ts";

/**
 * Plans, the provider-independent payment layer and the grants it produces.
 * Every webhook here comes from the SIMULATED provider (payments/mock.ts), signed
 * with a test secret: nothing contacts a real payment provider and no money
 * moves. The database part needs scripts/billing-test-db.sh.
 */

// Example values for tests ONLY — not proposals for real prices or allowances.
const TEST_PLANS: PlanConfig[] = [
  { id: "take", name: "Take", priceCents: 1000, interval: "month", credits: 100, blurb: "t" },
  { id: "scene", name: "Scene", priceCents: 2500, interval: "month", credits: 250, blurb: "s" },
  { id: "sequence", name: "Sequence", priceCents: 9000, interval: "year", credits: 1200, blurb: "q" },
  { id: "feature", name: "Feature", priceCents: null, interval: "month", credits: 500, blurb: "f" },
  { id: "studio", name: "Studio", priceCents: 5000, interval: "month", credits: 0, blurb: "u" },
];
const ENV = { STRIPE_PRICE_TAKE: "price_take", STRIPE_PRICE_SCENE: "price_scene", STRIPE_PRICE_SEQUENCE: "price_sequence", STRIPE_PRICE_FEATURE: "price_feature", STRIPE_PRICE_STUDIO: "price_studio" };
const PLANS = resolvePlans(ENV, TEST_PLANS);
const SECRET = "test-only-webhook-secret-0123456789";
const BILLING_URL = "https://era.test/settings?tab=billing";
const USER = "3f1c2a9e-8b7d-4c6e-9a1b-2d3e4f5a6b7c";
const now = () => Math.floor(Date.now() / 1000);
const DAY = 86_400;

// ── Plans and units ────────────────────────────────────────────────────────

test("the shipped plan catalogue: the owner-approved monthly plans, sold only once each has its provider price", () => {
  const unpriced = resolvePlans({}, catalogue);
  assert.equal(unpriced.length, 5);
  for (const p of unpriced) {
    assert.equal(p.ready, false, p.id);
    assert.deepEqual(p.missing, [`price reference at the payment provider (${priceEnvName(p.id)})`]);
  }
  const priced = resolvePlans(ENV, catalogue);
  assert.deepEqual(
    priced.map((p) => [p.id, p.priceCents, p.interval, p.terms?.generation, p.terms?.export, p.terms?.generation_rollover, p.terms?.export_rollover]),
    [
      ["take", 2000, "month", 10, 0, 0, 0],
      ["scene", 4000, "month", 24, 0, 0, 0],
      ["sequence", 10000, "month", 64, 0, 0, 0],
      ["feature", 30000, "month", 200, 0, 0, 0],
      ["studio", 80000, "month", 540, 0, 0, 0],
    ],
  );
});

test("a plan is enabled only when every value and its own provider price are configured", () => {
  const [take, scene, sequence, feature, studio] = PLANS;
  assert.equal(take.ready, true);
  // Credits are the only cap: no export allowance and nothing rolls over.
  assert.deepEqual(take.terms, { id: "take", generation: 100, export: 0, generation_rollover: 0, export_rollover: 0 });
  assert.deepEqual(scene.terms, { id: "scene", generation: 250, export: 0, generation_rollover: 0, export_rollover: 0 });
  assert.equal(sequence.ready, true);
  assert.deepEqual([feature.ready, feature.missing], [false, ["price"]]);
  assert.deepEqual([studio.ready, studio.missing], [false, ["credits per period"]]); // a plan needs at least one credit
  const shared = resolvePlans({ ...ENV, STRIPE_PRICE_SCENE: "price_take" }, TEST_PLANS);
  assert.equal(shared[0].ready || shared[1].ready, false); // two plans on one price: neither can be sold
  assert.equal(resolvePlans({ ...ENV, STRIPE_PRICE_TAKE: "price take; drop" }, TEST_PLANS)[0].ready, false); // not a price id
  assert.equal(planForPrice(PLANS, "price_scene")?.id, "scene");
  assert.equal(planForPrice(PLANS, "price_feature"), null); // price of a disabled plan
  assert.equal(planForPrice(PLANS, null), null);
  // Upgrades: same interval, more expensive, at least as many credits.
  assert.deepEqual(upgradesFrom(PLANS, "take").map((p) => p.id), ["scene"]);
  assert.deepEqual(upgradesFrom(PLANS, "scene"), []);
});

// ── Provider selection and capabilities ────────────────────────────────────

test("no payment provider is selected by default, and the simulator never runs on a Vercel deployment", () => {
  assert.equal(selectPaymentProvider({}).provider, null);
  assert.equal(selectPaymentProvider({ BILLING_PAYMENT_PROVIDER: "none" }).provider, null);
  const unknown = selectPaymentProvider({ BILLING_PAYMENT_PROVIDER: "acmepay" });
  assert.equal(unknown.provider, null);
  assert.match(unknown.reason ?? "", /isn't a supported payment provider/);
  for (const VERCEL_ENV of ["production", "preview", "development"]) {
    assert.equal(selectPaymentProvider({ BILLING_PAYMENT_PROVIDER: "mock", BILLING_MOCK_WEBHOOK_SECRET: SECRET, VERCEL_ENV }).provider, null, VERCEL_ENV);
  }
  assert.equal(selectPaymentProvider({ BILLING_PAYMENT_PROVIDER: "mock", BILLING_MOCK_WEBHOOK_SECRET: "too-short" }).provider, null);
  assert.equal(selectPaymentProvider({ BILLING_PAYMENT_PROVIDER: "mock", BILLING_MOCK_WEBHOOK_SECRET: SECRET }).provider?.name, "mock");
});

test("a provider is usable only with every required capability (upgrades and renewal notices are optional)", () => {
  assert.deepEqual(checkCapabilities(MOCK_CAPABILITIES), { ok: true, missing: [] });
  assert.deepEqual(checkCapabilities({ ...MOCK_CAPABILITIES, recurringStoredPaymentMethod: false, signedWebhooks: false }).missing, ["recurringStoredPaymentMethod", "signedWebhooks"]);
  assert.equal(checkCapabilities({ ...MOCK_CAPABILITIES, hostedPaymentEntry: false }).ok, false); // card details must never reach Era
  assert.equal(checkCapabilities({ ...MOCK_CAPABILITIES, immediateProratedUpgrade: false, upcomingRenewalEvents: false }).ok, true);
});

// ── Simulated provider: signatures and normalization ───────────────────────

type SubOpts = { id: string; user?: string | null; price?: string | null; status?: "incomplete" | "trialing" | "active" | "past_due" | "unpaid" | "paused" | "canceled" | "expired"; periodEnd?: number | null; cancel?: boolean; endedAt?: number | null; pm?: boolean | null; updated?: number };
const subEvent = (o: SubOpts): MockEvent => ({
  type: "subscription.updated",
  data: {
    id: o.id,
    customer: `cus_${o.id}`,
    status: o.status ?? "active",
    price: o.price === undefined ? "price_take" : o.price,
    current_period_end: o.periodEnd === undefined ? now() + 30 * DAY : o.periodEnd,
    cancel_at_period_end: o.cancel ?? false,
    ended_at: o.endedAt ?? null,
    default_payment_method: o.pm === undefined ? true : o.pm,
    updated: o.updated ?? now(),
    metadata: o.user === null ? {} : { era_user_id: o.user ?? USER, era_plan_id: "take" },
  },
});
type Reason = "subscription_create" | "subscription_cycle" | "subscription_update";
const paidEvent = (o: { id: string; sub: string; user?: string; reason?: Reason; subtotal?: number; total?: number; discount?: number; currency?: string; live?: boolean; paidAt?: number; plan?: string }): MockEvent => ({
  type: "invoice.paid",
  data: {
    id: o.id,
    subscription: o.sub,
    billing_reason: o.reason ?? "subscription_create",
    currency: o.currency ?? "usd",
    subtotal: o.subtotal ?? 1000,
    discount: o.discount ?? 0,
    total: o.total ?? o.subtotal ?? 1000,
    livemode: o.live ?? true,
    paid_at: o.paidAt ?? now(),
    metadata: { era_user_id: o.user ?? USER, era_plan_id: o.plan ?? "take" },
  },
});
const failedEvent = (o: { id: string; sub: string; reason?: Reason; attempt?: number; next?: number | null }): MockEvent => ({
  type: "invoice.payment_failed",
  data: { id: o.id, subscription: o.sub, billing_reason: o.reason ?? "subscription_cycle", attempt_count: o.attempt ?? 1, amount_due: 1000, currency: "usd", failure_code: "card_declined", next_payment_attempt: o.next === undefined ? now() + 3 * DAY : o.next },
});
const norm = <K extends BillingEvent["kind"]>(e: MockEvent, created = now()) => normalizeMockEvent(`evt_${randomUUID()}`, created, e) as Extract<BillingEvent, { kind: K }>;

test("webhook signatures: a valid one passes; tampered, wrong-secret, stale, future, missing or malformed ones fail", () => {
  const p = createMockPaymentProvider({ secret: SECRET });
  const e = subEvent({ id: "sub_sig" });
  const ok = p.deliver(e);
  assert.equal(p.verifyWebhook(ok.body, ok.headers)?.events[0].kind, "subscription");
  assert.equal(p.verifyWebhook(ok.body.replace('"active"', '"canceled"'), ok.headers), null); // body changed after signing
  const wrong = p.deliver(e, { secret: "a-different-secret-entirely" });
  assert.equal(p.verifyWebhook(wrong.body, wrong.headers), null);
  const t = now();
  const stale = p.deliver(e, { t: t - 301 });
  assert.equal(p.verifyWebhook(stale.body, stale.headers, t), null); // replayed later
  const future = p.deliver(e, { t: t + 301 });
  assert.equal(p.verifyWebhook(future.body, future.headers, t), null);
  const edge = p.deliver(e, { t: t - 299 });
  assert.ok(p.verifyWebhook(edge.body, edge.headers, t));
  assert.equal(p.verifyWebhook(ok.body, new Headers()), null);
  assert.equal(p.verifyWebhook(ok.body, new Headers({ [MOCK_SIGNATURE_HEADER]: "t=abc,v1=zz" })), null);
  assert.equal(p.verifyWebhook("not json", new Headers({ [MOCK_SIGNATURE_HEADER]: p.sign("not json", t) }), t), null); // signed, but not an event
});

test("normalization: payment reasons, test mode, final failures, and only a real account id is accepted", () => {
  const paid = norm<"payment_succeeded">(paidEvent({ id: "in_1", sub: "sub_1", reason: "subscription_cycle", live: false }));
  assert.deepEqual([paid.kind, paid.payment.reason, paid.payment.testMode, paid.payment.currency], ["payment_succeeded", "renewal", true, "USD"]);
  assert.equal(norm<"payment_succeeded">(paidEvent({ id: "in_2", sub: "sub_1", reason: "subscription_update" })).payment.reason, "plan_change");
  assert.equal(norm<"payment_failed">(failedEvent({ id: "in_3", sub: "sub_1", next: null })).failure.final, true);
  assert.equal(norm<"payment_failed">(failedEvent({ id: "in_3", sub: "sub_1" })).failure.final, false);
  const forged = norm<"subscription">({ ...subEvent({ id: "sub_2" }), data: { ...(subEvent({ id: "sub_2" }).data as object), metadata: { era_user_id: "not-a-uuid" } } } as MockEvent);
  assert.equal(forged.subscription.userId, null);
  assert.equal(isBillingEvent(paid), true);
  assert.equal(isBillingEvent({ ...paid, kind: "mystery" }), false);
  assert.equal(isBillingEvent({ ...paid, id: "" }), false);
  assert.equal(isBillingEvent({ id: "x", occurredAt: new Date().toISOString(), kind: "subscription", subscription: { ref: "s", status: "on_hold" } }), false);
});

test("the simulator's API calls are idempotent by key, like a real provider's", async () => {
  const p = createMockPaymentProvider({ secret: SECRET });
  const input = { userId: USER, email: null, planId: "take", priceRef: "price_take", successUrl: "https://era.test/s", cancelUrl: "https://era.test/c", idempotencyKey: "k1" };
  const a = await p.startSubscription(input);
  const b = await p.startSubscription(input);
  const c = await p.startSubscription({ ...input, idempotencyKey: "k2" });
  assert.equal(a.url, b.url);
  assert.notEqual(a.url, c.url);
  assert.match(a.url, /^https:\/\//);
});

// ── Decisions (pure) ───────────────────────────────────────────────────────

const CTX: NonNullable<SubscriptionContext> = { userId: USER, priceRef: "price_take", customerRef: "cus_1", planId: "take", status: "active", cancelAtPeriodEnd: false, pendingChangePlanId: null };
const pay = (o: Partial<Parameters<typeof paidEvent>[0]> = {}, ctx: SubscriptionContext = CTX, accept = false) => {
  const d = decidePayment(norm<"payment_succeeded">(paidEvent({ id: "in_1", sub: "sub_1", ...o })), ctx, PLANS, { acceptTestPayments: accept });
  return d.action === "incident" ? d.incident.kind : d.action;
};

test("subscriptions: the owner comes from checkout metadata or Era's own record; mismatches and unknown owners go to a person", () => {
  const withUser = decideSubscription(norm<"subscription">(subEvent({ id: "sub_1" })), null, PLANS);
  assert.deepEqual(withUser.action === "upsert_subscription" && [withUser.userId, withUser.planId], [USER, "take"]);
  const noMeta = decideSubscription(norm<"subscription">(subEvent({ id: "sub_1", user: null })), CTX, PLANS);
  assert.equal(noMeta.action === "upsert_subscription" && noMeta.userId, USER); // later updates may omit metadata
  const nobody = decideSubscription(norm<"subscription">(subEvent({ id: "sub_1", user: null })), null, PLANS);
  assert.equal(nobody.action === "incident" && nobody.incident.kind, "payment_unmatched");
  const other = decideSubscription(norm<"subscription">(subEvent({ id: "sub_1", user: "11111111-2222-4333-8444-555555555555" })), CTX, PLANS);
  assert.equal(other.action === "incident" && other.incident.kind, "subscription_owner_mismatch");
  const unknownPrice = decideSubscription(norm<"subscription">(subEvent({ id: "sub_1", price: "price_other" })), null, PLANS);
  assert.equal(unknownPrice.action === "upsert_subscription" && unknownPrice.planId, null);
});

test("grants only for a confirmed USD payment at the exact plan price, without a discount", () => {
  assert.equal(pay(), "apply_payment");
  assert.equal(pay({ subtotal: 1000, total: 1200 }), "apply_payment"); // tax added on top: the subtotal is the price
  assert.equal(pay({}, null), "retry"); // subscription not known yet: try again later
  assert.equal(pay({ live: false }), "test_payment");
  assert.equal(pay({ live: false }, CTX, true), "apply_payment");
  assert.equal(pay({ currency: "eur" }), "payment_amount_mismatch");
  assert.equal(pay({ discount: 100, subtotal: 1000, total: 900 }), "payment_amount_mismatch");
  assert.equal(pay({ subtotal: 900, total: 900 }), "payment_amount_mismatch");
  assert.equal(pay({}, { ...CTX, priceRef: "price_feature" }), "payment_unmatched"); // a disabled plan's price
  assert.equal(pay({ plan: "scene" }), "payment_unmatched"); // checkout said Scene, the subscription is on Take
  assert.equal(pay({ user: "11111111-2222-4333-8444-555555555555" }), "subscription_owner_mismatch");
  assert.equal(pay({ reason: "subscription_cycle" }), "apply_payment");
  const ok = decidePayment(norm<"payment_succeeded">(paidEvent({ id: "in_9", sub: "sub_1" })), CTX, PLANS, { acceptTestPayments: false });
  assert.deepEqual(ok.action === "apply_payment" && [ok.kind, ok.terms.id, ok.terms.generation, ok.amountCents], ["initial", "take", 100, 1000]);
});

test("upgrade payments grant only for a change Era requested; failures, refunds and disputes decide deterministically", () => {
  const up = (pending: string | null, total = 750) => pay({ reason: "subscription_update", subtotal: total, total }, { ...CTX, pendingChangePlanId: pending });
  assert.equal(up("scene"), "apply_payment");
  assert.equal(up(null), "plan_change_unmatched");
  assert.equal(up("feature"), "plan_change_unmatched"); // not a sellable plan
  assert.equal(up("scene", 0), "ignore");
  assert.equal(decideFailure(norm<"payment_failed">(failedEvent({ id: "in_1", sub: "sub_1" }))).action, "record_failure");
  const refund = (amount: number, full: boolean) => decideRefund(norm<"payment_refunded">({ type: "refund.created", data: { invoice: "in_1", amount, full } }));
  assert.deepEqual(refund(1000, true), { action: "reverse_payment", kind: "refund", paymentRef: "in_1", refundedCents: 1000 });
  assert.deepEqual(refund(300, false), { action: "reverse_payment", kind: "partial_refund", paymentRef: "in_1", refundedCents: 300 });
  assert.equal(refund(0, false).action, "incident");
  const dispute = (status: "needs_response" | "won" | "lost") => decideDispute(norm<"payment_disputed">({ type: "dispute.updated", data: { invoice: "in_1", status, amount: 1000 } }));
  assert.deepEqual(dispute("needs_response"), { action: "dispute", status: "opened", paymentRef: "in_1", amountCents: 1000 });
  assert.equal(dispute("won").action, "dispute");
  assert.deepEqual(dispute("lost"), { action: "reverse_payment", kind: "chargeback", paymentRef: "in_1", refundedCents: null });
  const method = decidePaymentMethod(norm<"payment_method_updated">({ type: "payment_method.updated", data: { customer: "cus_1", subscription: "sub_1", status: "detached" } }));
  assert.equal(method.action === "set_payment_method" && method.status, "missing");
});

test("renewal notices from the provider: only when reminders are on, inside the window, for a plan that renews", () => {
  const at = now();
  const upcoming = (inDays: number) => norm<"renewal_upcoming">({ type: "invoice.upcoming", data: { subscription: "sub_1", next_payment_attempt: at + inDays * DAY, amount_due: 1000, currency: "usd" } });
  const o = (days: number | null) => ({ provider: "mock", renewalNoticeDays: days, billingUrl: BILLING_URL, now: at * 1000 });
  assert.equal(decideRenewalUpcoming(upcoming(3), CTX, PLANS, o(null)).action, "ignore");
  assert.equal(decideRenewalUpcoming(upcoming(20), CTX, PLANS, o(7)).action, "ignore"); // the daily run sends it nearer the date
  assert.equal(decideRenewalUpcoming(upcoming(3), { ...CTX, cancelAtPeriodEnd: true }, PLANS, o(7)).action, "ignore");
  assert.equal(decideRenewalUpcoming(upcoming(3), null, PLANS, o(7)).action, "ignore");
  const d = decideRenewalUpcoming(upcoming(3), CTX, PLANS, o(7));
  assert.equal(d.action, "notice");
  assert.match(d.action === "notice" ? d.notice.text : "", /\$10\.00/);
  assert.deepEqual([parseNoticeDays(undefined), parseNoticeDays("7"), parseNoticeDays("0"), parseNoticeDays("31"), parseNoticeDays("2.5")], [null, 7, null, null, null]);
});

test("customer notices: one dedupe key per renewal day, per failure stage and per cancellation", () => {
  const r1 = renewalReminder({ provider: "mock", subscriptionRef: "sub_1", planName: "Take", renewsAt: "2026-11-15T00:00:00.000Z", charge: { source: "plan", cents: 1000, interval: "month" }, billingUrl: BILLING_URL });
  const r2 = renewalReminder({ provider: "mock", subscriptionRef: "sub_1", planName: "Take", renewsAt: "2026-11-15T05:00:00+00:00", charge: null, billingUrl: BILLING_URL });
  assert.equal(r1.key, r2.key); // the provider's notice and Era's daily run share one key
  assert.match(r1.text, /November 15, 2026/);
  assert.match(r1.text, /\$10\.00 per month/);
  assert.ok(r1.text.includes(BILLING_URL));
  const f = (final: boolean) => paymentFailedNotice({ provider: "mock", paymentRef: "in_1", reason: "renewal", final, nextRetryAt: "2026-11-18T00:00:00Z", planName: "Take", billingUrl: BILLING_URL });
  assert.notEqual(f(false).key, f(true).key);
  assert.match(f(false).text, /try again on November 18, 2026/);
  assert.doesNotMatch(f(true).text, /try again on/);
  const c = (ended: boolean) => planCancelled({ provider: "mock", subscriptionRef: "sub_1", planName: "Take", endsAt: "2026-11-15T00:00:00Z", ended, billingUrl: BILLING_URL });
  assert.notEqual(c(false).key, c(true).key);
  assert.match(c(false).text, /stays active until November 15, 2026/);
});

test("welcome notice: one key per subscription, from contact@eraai.live, with the plan named and a link to start", () => {
  const w = planWelcome({ provider: "mock", subscriptionRef: "sub_1", planName: "Take", appUrl: "https://era.test/", from: "Era AI <contact@eraai.live>", replyTo: "contact@eraai.live" });
  assert.equal(w.kind, "welcome");
  assert.equal(w.key, "welcome:mock:sub_1");
  assert.equal(w.from, "Era AI <contact@eraai.live>");
  assert.match(w.subject, /Welcome to Era AI — your Take plan is active/);
  assert.match(w.text, /Era Take plan is now active/);
  assert.ok(w.text.includes("https://era.test/"));
  assert.ok(w.html?.includes('href="https://era.test/"'));
  const unnamed = planWelcome({ provider: "mock", subscriptionRef: "sub_2", planName: null, appUrl: "https://era.test/", from: "x <a@b.c>", replyTo: "a@b.c" });
  assert.equal(unnamed.subject, "Welcome to Era AI — your plan is active");
});

// ── End to end against the ledger (needs the test database) ───────────────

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

type Mail = { to: string; subject: string; text: string; html?: string; from?: string };
const mockpay = createMockPaymentProvider({ secret: SECRET });
function deps(o: { notes?: string[]; mail?: Mail[]; renewalNoticeDays?: number | null } = {}): EventDeps {
  return {
    rpc,
    plans: PLANS,
    acceptTestPayments: false,
    renewalNoticeDays: o.renewalNoticeDays ?? null,
    billingUrl: BILLING_URL,
    notify: async (s) => void o.notes?.push(s),
    email: async (to, subject, text, opts) => {
      o.mail?.push({ to, subject, text, html: opts?.html, from: opts?.from });
      return true;
    },
  };
}
async function newUser() {
  const id = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [id, `${id}@test.local`]);
  return id;
}
const subRef = () => `sub_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
/** Signs the event the way the simulated provider would, verifies it, and hands it to Era. */
async function send(d: EventDeps, e: MockEvent, o: { id?: string; t?: number } = {}) {
  const delivery = mockpay.deliver(e, o);
  const verified = mockpay.verifyWebhook(delivery.body, delivery.headers);
  assert.ok(verified, "the simulated delivery must verify");
  const [result] = await receiveEvents(d, mockpay.name, verified.events);
  return result;
}
type Summary = {
  generation: { remaining: number; shortfall: number };
  export: { remaining: number };
  frozen: boolean;
  period: { seq: number } | null;
  subscription: { status: string; cancel_at_period_end: boolean; payment_method_status: string; last_payment_failed_at: string | null; current_period_end: string | null } | null;
};
const summary = (user: string) => rpc<Summary>("server_billing_summary", { p_user_id: user });
/** The VIVI credits (Claude wallet) in tenths: [balance, of which plan credits]. */
const credits = async (user: string) => {
  const w = await rpc<{ balance_tenths: number; plan_tenths: number }>("server_claude_wallet", { p_user_id: user });
  return [w.balance_tenths, w.plan_tenths];
};
const isWelcome = (m: Mail) => m.subject.startsWith("Welcome to Era AI");
/** The billing notices one customer got (the welcome after the first payment has its own test). */
const mailTo = (mail: Mail[], user: string) => mail.filter((m) => m.to === `${user}@test.local` && !isWelcome(m));
const welcomesTo = (mail: Mail[], user: string) => mail.filter((m) => m.to === `${user}@test.local` && isWelcome(m));
/** A subscriber on Take with its first payment granted (100 ledger credits; 12 VIVI credits). */
async function subscriber(d: EventDeps, o: { periodEnd?: number } = {}) {
  const user = await newUser();
  const sub = subRef();
  await send(d, subEvent({ id: sub, user, periodEnd: o.periodEnd, updated: now() - 60 }));
  await send(d, paidEvent({ id: `in_${sub}_1`, sub, user, paidAt: now() - 3600 }));
  return { user, sub };
}

test("signed webhooks end to end: subscription, first payment, duplicate and re-sent deliveries, renewal without rollover", { skip }, async () => {
  const user = await newUser();
  const sub = subRef();
  const d = deps();
  assert.equal((await send(d, subEvent({ id: sub, user }))).status, "processed");
  const first = paidEvent({ id: `in_${sub}_1`, sub, user, paidAt: now() - 3600 });
  assert.equal((await send(d, first, { id: `evt_${sub}_1` })).detail, "initial applied");
  let s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.export.remaining, s.period?.seq], [100, 0, 1]);
  assert.deepEqual(await credits(user), [100, 100]); // Take: 10 VIVI credits
  // The same delivery again (same event id), and the same payment under a new event id, never grant twice.
  assert.equal((await send(d, first, { id: `evt_${sub}_1` })).detail, "duplicate delivery");
  assert.equal((await send(d, first, { id: `evt_${sub}_1b` })).detail, "already applied");
  assert.equal((await summary(user)).generation.remaining, 100);
  assert.deepEqual(await credits(user), [100, 100]);
  // A VIVI export spends 1 credit, then the renewal is paid a month later: the unused 11 expire and 12 are granted.
  await rpc("server_claude_admin_set_ceiling", { p_value: 100, p_actor: "test" });
  const job = await rpc<{ ok: boolean; job: { id: string } }>("server_claude_start_job", {
    p_user_id: user, p_kind: "other", p_job_type: "export", p_parent_job_id: null, p_model: "claude-sonnet-5-5",
    p_est: { "claude-sonnet-5-5": 0.01 }, p_allow_downgrade: false, p_input: { prompt: "p" },
  });
  assert.equal(job.ok, true);
  assert.deepEqual(await credits(user), [90, 90]);
  await send(d, paidEvent({ id: `in_${sub}_2`, sub, user, reason: "subscription_cycle", paidAt: now() + 30 * DAY }));
  s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.period?.seq], [100, 2]);
  assert.deepEqual(await credits(user), [100, 100]);
  const expired = await pool.query("select delta_tenths::int d from public.claude_credit_ledger where user_id = $1 and entry = 'expire'", [user]);
  assert.deepEqual(expired.rows, [{ d: -90 }]);
  assert.deepEqual(await rpc("server_billing_check_invariants", {}), []);
});

test("first payment: the customer gets one welcome email from contact@eraai.live, however often it is delivered; renewals don't send another", { skip }, async () => {
  const mail: Mail[] = [];
  const d = deps({ mail });
  const user = await newUser();
  const sub = subRef();
  await send(d, subEvent({ id: sub, user }));
  const first = paidEvent({ id: `in_${sub}_1`, sub, user, paidAt: now() - 3600 });
  assert.equal((await send(d, first, { id: `evt_${sub}_w1` })).detail, "initial applied");
  assert.equal((await send(d, first, { id: `evt_${sub}_w1b` })).detail, "already applied");
  await send(d, paidEvent({ id: `in_${sub}_2`, sub, user, reason: "subscription_cycle", paidAt: now() + 30 * DAY }));
  const welcomes = welcomesTo(mail, user);
  assert.equal(welcomes.length, 1);
  assert.equal(welcomes[0].from, "Era AI <contact@eraai.live>");
  assert.match(welcomes[0].subject, /Take plan is active/);
  assert.ok(welcomes[0].html?.includes("<html"));
});

test("a renewal date passing grants nothing; only the confirmed renewal payment does, exactly once", { skip }, async () => {
  const d = deps();
  const { user, sub } = await subscriber(d);
  // The provider moves the subscription into its next period (and even marks it past due) before any payment.
  await send(d, subEvent({ id: sub, user, periodEnd: now() + 60 * DAY, updated: now() }));
  await send(d, subEvent({ id: sub, user, status: "past_due", periodEnd: now() + 60 * DAY, updated: now() + 1 }));
  await retryPendingEvents(d);
  await sendRenewalReminders(deps({ renewalNoticeDays: 30 }));
  let s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.period?.seq, s.subscription?.status], [100, 1, "past_due"]);
  // Now the renewal is paid: granted once, however often it is delivered.
  const renewal = paidEvent({ id: `in_${sub}_2`, sub, user, reason: "subscription_cycle", paidAt: now() + 30 * DAY });
  await send(d, renewal);
  await send(d, renewal);
  s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.period?.seq], [100, 2]);
  const grants = await pool.query("select count(*)::int n from public.claude_credit_ledger where user_id = $1 and entry = 'grant'", [user]);
  assert.equal(grants.rows[0].n, 2);
});

test("failed renewal: recorded per attempt, nothing granted, one email when it fails and one when retries end; a later success grants once", { skip }, async () => {
  const notes: string[] = [];
  const mail: Mail[] = [];
  const d = deps({ notes, mail });
  const { user, sub } = await subscriber(d);
  const fail1 = failedEvent({ id: `in_${sub}_2`, sub, attempt: 1 });
  assert.match((await send(d, fail1, { id: `evt_${sub}_f1` })).detail, /payment failure recorded \(attempt 1\); nothing granted; customer emailed/);
  assert.equal((await send(d, fail1, { id: `evt_${sub}_f1` })).detail, "duplicate delivery");
  assert.equal((await send(d, fail1, { id: `evt_${sub}_f1b` })).detail, "failure already recorded");
  await send(d, failedEvent({ id: `in_${sub}_2`, sub, attempt: 2 }));
  assert.equal(mailTo(mail, user).length, 1); // the second attempt doesn't email again
  assert.match(mailTo(mail, user)[0].subject, /didn't go through/);
  let s = await summary(user);
  assert.equal(s.generation.remaining, 100);
  assert.ok(s.subscription?.last_payment_failed_at);
  // Retries end: one more email, and the operator is told.
  await send(d, failedEvent({ id: `in_${sub}_2`, sub, attempt: 3, next: null }));
  assert.equal(mailTo(mail, user).length, 2);
  assert.match(mailTo(mail, user)[1].text, /won't try again automatically/);
  assert.ok(notes.some((n) => n.startsWith("Plan payment failed for good")));
  // The customer fixes their card and the provider's next attempt succeeds: granted exactly once.
  const paid = paidEvent({ id: `in_${sub}_2`, sub, user, reason: "subscription_cycle", paidAt: now() + 30 * DAY });
  await send(d, paid);
  await send(d, paid, { id: `evt_${sub}_again` });
  s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.period?.seq], [100, 2]);
  const failures = await pool.query("select attempt, final from billing.payment_failures where provider_payment_id = $1 order by attempt", [`in_${sub}_2`]);
  assert.deepEqual(failures.rows, [{ attempt: 1, final: false }, { attempt: 2, final: false }, { attempt: 3, final: true }]);
});

test("out of order: a payment before its subscription waits, then is granted exactly once by the retry sweep", { skip }, async () => {
  const user = await newUser();
  const sub = subRef();
  const d = deps();
  const early = await send(d, paidEvent({ id: `in_${sub}_1`, sub, user }));
  assert.equal(early.status, "pending_retry");
  assert.equal((await summary(user)).generation.remaining, 0);
  await send(d, subEvent({ id: sub, user, updated: now() - 60 }));
  await pool.query("update billing.provider_events set received_at = now() - interval '2 minutes' where status = 'pending_retry'");
  assert.ok((await retryPendingEvents(d)).processed >= 1);
  assert.equal((await summary(user)).generation.remaining, 100);
  await retryPendingEvents(d);
  assert.equal((await summary(user)).generation.remaining, 100);
  // An older subscription update arriving late doesn't overwrite the newer state.
  await send(d, subEvent({ id: sub, user, status: "past_due", updated: now() + 100 }));
  assert.equal((await send(d, subEvent({ id: sub, user, status: "active", updated: now() + 50 }))).detail, "older update ignored");
  assert.equal((await summary(user)).subscription?.status, "past_due");
});

test("an Era-requested upgrade grants the difference; test-mode payments grant nothing; a refund revokes", { skip }, async () => {
  const notes: string[] = [];
  const d = deps({ notes });
  const { user, sub } = await subscriber(d);
  await rpc("server_billing_request_plan_change", { p_user_id: user, p_provider: "mock", p_subscription_ref: sub, p_to_plan_id: "scene", p_actor: `user:${user}` });
  await send(d, paidEvent({ id: `in_${sub}_up`, sub, user, reason: "subscription_update", subtotal: 750, total: 750, paidAt: now() + 60 }));
  let s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.export.remaining], [250, 0]);
  assert.deepEqual(await credits(user), [240, 240]); // Take 10 + the difference to Scene, 14
  // A plan change Era didn't request grants nothing.
  assert.equal((await send(d, paidEvent({ id: `in_${sub}_up2`, sub, user, reason: "subscription_update", subtotal: 500, total: 500, paidAt: now() + 120 }))).status, "needs_review");
  const test = await send(d, paidEvent({ id: `in_${sub}_t`, sub, user, reason: "subscription_cycle", live: false, paidAt: now() + 30 * DAY }));
  assert.equal(test.status, "needs_review");
  // The first payment is refunded: its 100 ledger credits and 12 VIVI credits are revoked; nothing was spent, so no shortfall.
  await send(d, { type: "refund.created", data: { invoice: `in_${sub}_1`, amount: 1000, full: true } });
  s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.export.remaining, s.generation.shortfall, s.frozen], [150, 0, 0, false]);
  assert.deepEqual(await credits(user), [140, 140]);
  assert.equal((await send(d, { type: "refund.created", data: { invoice: `in_${sub}_1`, amount: 1000, full: true } }, { id: `evt_${sub}_r2` })).detail, "already reversed");
  assert.deepEqual(await credits(user), [140, 140]);
  assert.ok(notes.some((n) => n.includes("refund")));
  assert.deepEqual(await rpc("server_billing_check_invariants", {}), []);
});

test("disputes: opened freezes new paid work for review; lost reverses the payment as a chargeback; won is noted", { skip }, async () => {
  const d = deps();
  const { user, sub } = await subscriber(d);
  const dispute = (status: "needs_response" | "won" | "lost", ref = `in_${sub}_1`): MockEvent => ({ type: "dispute.updated", data: { invoice: ref, status, amount: 1000 } });
  assert.equal((await send(d, dispute("needs_response"))).detail, "dispute opened; account frozen for review");
  let s = await summary(user);
  assert.deepEqual([s.frozen, s.generation.remaining], [true, 100]);
  assert.equal((await send(d, dispute("lost"))).detail, "chargeback applied");
  assert.equal((await send(d, dispute("lost"))).detail, "already reversed");
  s = await summary(user);
  assert.deepEqual([s.generation.remaining, s.export.remaining, s.generation.shortfall, s.frozen], [0, 0, 0, true]);
  assert.deepEqual(await credits(user), [0, 0]);
  const pay = await pool.query("select status from billing.payments where provider = 'mock' and provider_payment_id = $1", [`in_${sub}_1`]);
  assert.equal(pay.rows[0].status, "charged_back");
  // Another customer's dispute is won: noted for a person, who lifts the freeze.
  const other = await subscriber(d);
  await send(d, dispute("needs_response", `in_${other.sub}_1`));
  await send(d, dispute("won", `in_${other.sub}_1`));
  const inc = await pool.query("select severity, blocks_account from billing.incidents where user_id = $1 and kind = 'payment_disputed' order by created_at", [other.user]);
  assert.deepEqual(inc.rows, [{ severity: "critical", blocks_account: true }, { severity: "warning", blocks_account: false }]);
  assert.equal((await summary(other.user)).generation.remaining, 100);
  // A dispute on a payment Era never granted waits (it may be recorded shortly), then goes to a person.
  assert.equal((await send(d, dispute("needs_response", "in_unknown"))).status, "pending_retry");
  assert.deepEqual(await rpc("server_billing_check_invariants", {}), []);
});

test("cancellation: confirmed once by email, the plan stops renewing, its end is confirmed once, and nothing is granted or revoked", { skip }, async () => {
  const mail: Mail[] = [];
  const d = deps({ mail, renewalNoticeDays: 7 });
  const end = now() + 2 * DAY;
  const { user, sub } = await subscriber(d, { periodEnd: end });
  await send(d, subEvent({ id: sub, user, periodEnd: end, cancel: true, updated: now() }));
  await send(d, subEvent({ id: sub, user, periodEnd: end, cancel: true, updated: now() + 1 }), { id: `evt_${sub}_c2` });
  let s = await summary(user);
  assert.deepEqual([s.subscription?.cancel_at_period_end, s.generation.remaining], [true, 100]);
  assert.deepEqual(mailTo(mail, user).map((m) => m.subject), ["Your Era Take plan won't renew"]);
  // A cancelling plan gets no renewal reminder.
  await sendRenewalReminders(d);
  assert.equal(mailTo(mail, user).length, 1);
  // The period ends.
  await send(d, subEvent({ id: sub, user, status: "canceled", periodEnd: end, cancel: true, endedAt: end, updated: now() + 2 }));
  await send(d, subEvent({ id: sub, user, status: "canceled", periodEnd: end, cancel: true, endedAt: end, updated: now() + 3 }));
  s = await summary(user);
  assert.deepEqual([s.subscription?.status, s.generation.remaining, s.period?.seq], ["canceled", 100, 1]);
  assert.deepEqual(mailTo(mail, user).map((m) => m.subject), ["Your Era Take plan won't renew", "Your Era Take plan has ended"]);
});

test("payment method: removal is recorded with one notice, a late older update is ignored, and a new card is recorded", { skip }, async () => {
  const mail: Mail[] = [];
  const d = deps({ mail });
  const { user, sub } = await subscriber(d);
  const method = (status: "attached" | "detached"): MockEvent => ({ type: "payment_method.updated", data: { customer: `cus_${sub}`, subscription: sub, status } });
  const t = now();
  assert.match((await send(d, method("detached"), { t })).detail, /payment method missing; customer emailed/);
  assert.equal((await summary(user)).subscription?.payment_method_status, "missing");
  assert.equal((await send(d, method("attached"), { t: t - 100 })).detail, "older payment-method update ignored");
  assert.equal((await summary(user)).subscription?.payment_method_status, "missing");
  await send(d, method("attached"), { t: t + 10 });
  assert.equal((await summary(user)).subscription?.payment_method_status, "present");
  assert.equal(mailTo(mail, user).length, 1);
  // A customer-level event for a customer Era doesn't know is ignored.
  assert.equal((await send(d, { type: "payment_method.updated", data: { customer: "cus_nobody", subscription: null, status: "detached" } })).status, "ignored");
});

test("renewal reminders: off unless configured; then one per renewal, shared between Era's run and the provider's notice", { skip }, async () => {
  const mail: Mail[] = [];
  const off = deps({ mail });
  const renewsAt = now() + 3 * DAY;
  const { user, sub } = await subscriber(off, { periodEnd: renewsAt });
  assert.deepEqual(await sendRenewalReminders(off), { due: 0, sent: 0 });
  const on = deps({ mail, renewalNoticeDays: 7 });
  await sendRenewalReminders(on);
  await sendRenewalReminders(on);
  assert.equal(mailTo(mail, user).length, 1);
  assert.match(mailTo(mail, user)[0].text, /renews automatically on/);
  assert.match(mailTo(mail, user)[0].text, /\$10\.00 per month/);
  const upcoming: MockEvent = { type: "invoice.upcoming", data: { subscription: sub, next_payment_attempt: renewsAt, amount_due: 1000, currency: "usd" } };
  assert.equal((await send(on, upcoming)).detail, "customer already emailed");
  assert.equal(mailTo(mail, user).length, 1);
});

test("a second live subscription on one account is reported as a possible duplicate charge", { skip }, async () => {
  const notes: string[] = [];
  const d = deps({ notes });
  const { user } = await subscriber(d);
  const second = subRef();
  assert.match((await send(d, subEvent({ id: second, user }))).detail, /second live subscription reported/);
  const inc = await pool.query("select severity from billing.incidents where user_id = $1 and kind = 'duplicate_subscription'", [user]);
  assert.deepEqual(inc.rows, [{ severity: "critical" }]);
  assert.ok(notes.some((n) => n.includes("duplicate subscription")));
});

test("a stuck event goes to a person after the retry limit, and is processed under the provider it came from", { skip }, async () => {
  const user = await newUser();
  const sub = subRef();
  const d = deps();
  await send(d, paidEvent({ id: `in_${sub}_1`, sub, user }));
  await pool.query("update billing.provider_events set attempts = 9, received_at = now() - interval '2 minutes' where payload->'payment'->>'subscriptionRef' = $1", [sub]);
  await retryPendingEvents(d);
  const row = await pool.query("select provider, status from billing.provider_events where payload->'payment'->>'subscriptionRef' = $1", [sub]);
  assert.deepEqual(row.rows, [{ provider: "mock", status: "needs_review" }]);
  const inc = await pool.query("select count(*)::int as n from billing.incidents where kind = 'event_unprocessable' and details->>'providerEvent' is not null and details->>'kind' = 'payment_succeeded' and dedupe_key like 'mock:stuck:%'");
  assert.ok(inc.rows[0].n >= 1);
});
