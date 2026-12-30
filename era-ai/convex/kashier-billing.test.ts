import assert from "node:assert/strict";
import { test } from "vitest";
import { createHmac, randomUUID } from "node:crypto";
import { plans as catalogue } from "../src/content/plans.ts";
import { createKashierPaymentProvider, MAX_RENEWAL_ATTEMPTS, type KashierProvider } from "../src/lib/billing/kashier-billing.ts";
import {
  addMonth,
  kashierConfig,
  kashierOrderHash,
  kashierSignaturePayload,
  renewalOrderId,
  type KashierApi,
} from "../src/lib/billing/payments/kashier.ts";
import { ProviderRequestError } from "../src/lib/billing/payments/types.ts";
import { resolvePlans } from "../src/lib/billing/plans.ts";
import type { Rpc } from "../src/lib/billing/rpc.ts";
import type { EventDeps } from "../src/lib/billing/subscription-events.ts";
import { idOf, newUser as customer, rpc as gateway, setup as convex } from "./test.helpers";

/**
 * Signed Kashier webhooks and the renewals Era runs: the database half of tests/kashier-billing.test.ts, check for check, on Convex (the backend Era runs on).
 * The payment provider is simulated and signed with made-up secrets: nothing is contacted and no money moves.
 */

const ENV = { KASHIER_MERCHANT_ID: "MID-1234-567", KASHIER_API_KEY: "test-payment-api-key", KASHIER_SECRET: "test-secret-key-0001", KASHIER_MODE: "live" };
const CFG = kashierConfig(ENV) as Extract<ReturnType<typeof kashierConfig>, { ok: true }>;
const PLANS = resolvePlans({ ...ENV, PAYMENT_PROVIDER: "kashier" }, catalogue);
const SITE = "https://era.test";

// ── Fakes ───────────────────────────────────────────────────────────────────

type Call = { op: string; body?: Record<string, unknown>; hash?: string };
function fakeApi(o: { pay?: (body: Record<string, unknown>) => Record<string, unknown> | Error; tokens?: Record<string, unknown>[] } = {}) {
  const calls: Call[] = [];
  const api: KashierApi = {
    async createSession(body) {
      calls.push({ op: "session", body });
      return { status: "CREATED", _id: "sess1", sessionUrl: `https://payments.kashier.io/session/sess1?mode=live` };
    },
    async payWithToken(body, hash) {
      calls.push({ op: "pay", body, hash });
      const r = o.pay?.(body) ?? captured(body);
      if (r instanceof Error) throw r;
      return r;
    },
    async listTokens() {
      calls.push({ op: "tokens" });
      return o.tokens ?? [];
    },
    async deleteToken(token) {
      calls.push({ op: "delete", body: { token } });
    },
  };
  return { api, calls };
}
const captured = (body: Record<string, unknown>) => ({
  status: "SUCCESS",
  response: { status: "CAPTURED", result: "SUCCESS", amount: Number((body.order as { amount: string }).amount), currency: "USD", transactionId: `TX-${randomUUID().slice(0, 8)}` },
});
const declined = () => ({ status: "SUCCESS", response: { status: "FAILED", result: "FAILURE", transactionResponseCode: "51" }, messages: { en: "Insufficient funds" } });

/** A webhook as Kashier sends it, signed with the Payment API key. */
function webhook(event: string, data: Record<string, unknown>, key = ENV.KASHIER_API_KEY) {
  const full = { ...data, signatureKeys: ["amount", "currency", "merchantOrderId", "status", "transactionId"] };
  const body = JSON.stringify({ event, data: full });
  const sig = createHmac("sha256", key).update(kashierSignaturePayload(full)!).digest("hex");
  return { body, headers: { get: (n: string) => (n === "x-kashier-signature" ? sig : null) } };
}

const t = convex();
/** Exactly what the Next.js server sends: undefined left out, dates as ISO text. */
const rpc: Rpc = (fn, args) => gateway(t)(fn, JSON.parse(JSON.stringify(args)));
/** Rows of one customer, oldest first. */
const rowsOf = async (table: "billing_subscriptions", uid: string) => {
  const user = await idOf(t, uid);
  return t.run(async (ctx) => (await ctx.db.query(table).collect()).filter((r) => r.user_id === user));
};
/** The wallet as it would stand after this much was spent. */
const leave = async (uid: string, tenths: number) => {
  const user = await idOf(t, uid);
  await t.run(async (ctx) => ctx.db.patch((await ctx.db.query("claude_wallets").withIndex("by_user", (q) => q.eq("user_id", user)).unique())!._id, { balance_tenths: tenths, plan_tenths: tenths }));
};

/** A provider on a controllable clock and fake Kashier API, writing to the test database. */
function setup(o: Parameters<typeof fakeApi>[0] = {}, cfg = CFG) {
  const fake = fakeApi(o);
  const clock = { t: Date.now() };
  const notes: string[] = [];
  const deps: EventDeps = { rpc, plans: PLANS, acceptTestPayments: false, renewalNoticeDays: null, billingUrl: `${SITE}/settings`, email: async () => true, notify: async (s) => void notes.push(s) };
  const k: KashierProvider = createKashierPaymentProvider(cfg, () => ({ deps, siteUrl: SITE, api: fake.api, now: () => clock.t }));
  return { k, ...fake, clock, notes };
}
const DAY = 86_400_000;
/** This customer's renewal charges (other tests' subscriptions in the shared database fall due too). */
const pays = (s: ReturnType<typeof setup>, uid: string) => s.calls.filter((c) => c.op === "pay" && (c.body!.customer as { reference: string }).reference === uid);

async function newUser() {
  const uid = randomUUID();
  await customer(t, { legacy: uid, email: `${uid}@test.local` });
  return uid;
}
const wallet = (uid: string) => rpc<{ balance_tenths: number; plan_tenths: number; plan: string | null; payment_blocked: boolean }>("server_claude_wallet", { p_user_id: uid });
const subscription = async (uid: string) =>
  (await rowsOf("billing_subscriptions", uid)).filter((r) => r.provider === "kashier").map((r) => ({ ref: r.provider_subscription_id, status: r.status, current_period_end: r.current_period_end!, cancel_at_period_end: r.cancel_at_period_end }))[0];

/** Subscribes through the hosted checkout and delivers Kashier's paid webhook. */
async function subscribe(s: ReturnType<typeof setup>, uid: string, plan = "take", card: Record<string, unknown> = { cardDataToken: `tok-${uid}`, agreementId: `agr-${uid}` }) {
  await s.k.startSubscription({ userId: uid, email: null, planId: plan, priceRef: `kashier_${plan}`, successUrl: `${SITE}/ok`, cancelUrl: `${SITE}/pricing`, idempotencyKey: "i" });
  const order = String(s.calls.filter((c) => c.op === "session").at(-1)!.body!.order);
  const price = PLANS.find((p) => p.id === plan)!.priceCents! / 100;
  const hook = webhook("pay", { merchantOrderId: order, status: "SUCCESS", amount: price, currency: "USD", transactionId: `TX-${order}`, ...card });
  const results = await s.k.receiveWebhook(hook.body, hook.headers);
  return { order, hook, results };
}

test("first payment: plan active for a month, credits granted once, card saved", async () => {
  const s = setup();
  const uid = await newUser();
  const { hook, results } = await subscribe(s, uid);
  assert.ok(results && results.every((r) => r.status === "processed"), JSON.stringify(results));
  let w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan, w.payment_blocked], [100, "take", false]);
  const sub = await subscription(uid);
  assert.equal(sub.status, "active");
  assert.ok(Math.abs(new Date(sub.current_period_end).getTime() - (Date.now() + 30.5 * DAY)) < 3 * DAY, "renews about a month later");
  const card = await rpc<{ card_token: string; agreement_id: string }>("server_billing_kashier_card", { p_subscription_ref: sub.ref });
  assert.deepEqual([card.card_token, card.agreement_id], [`tok-${uid}`, `agr-${uid}`]);

  await s.k.receiveWebhook(hook.body, hook.headers); // Kashier retries the same delivery
  w = await wallet(uid);
  assert.equal(w.balance_tenths, 100, "a repeated webhook grants nothing more");

  const forged = webhook("pay", JSON.parse(hook.body).data, "wrong-key");
  assert.equal(await s.k.receiveWebhook(forged.body, forged.headers), null, "a forged signature is refused");
});

test("the card token comes from Kashier's token list when the webhook doesn't carry it", async () => {
  const uid = await newUser();
  const s = setup({ tokens: [{ token: "tok-other", customerReference: "someone-else" }, { token: `tok-listed-${uid}`, agreementId: "agr-listed", customerReference: uid, cardNumber: "5123********2346" }] });
  await subscribe(s, uid, "take", {});
  const card = await rpc<{ card_token: string; agreement_id: string; masked_card: string }>("server_billing_kashier_card", { p_subscription_ref: (await subscription(uid)).ref });
  assert.deepEqual([card.card_token, card.agreement_id, card.masked_card], [`tok-listed-${uid}`, "agr-listed", "5123********2346"]);
});

test("renewal: Era charges the saved token at the period end; credits reset; nothing is charged twice", async () => {
  const s = setup();
  const uid = await newUser();
  await subscribe(s, uid);
  await leave(uid, 30);
  const first = await subscription(uid);

  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 0, "not due yet");
  s.clock.t = new Date(first.current_period_end).getTime() + 60_000;
  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 1);
  const pay = pays(s, uid)[0];
  const order = renewalOrderId(first.ref, new Date(first.current_period_end).toISOString(), 1);
  assert.deepEqual(
    { op: pay.body!.apiOperation, source: pay.body!.interactionSource, token: (pay.body!.paymentMethod as { card: { cardToken: string } }).card.cardToken, order: (pay.body!.order as { reference: string }).reference, amount: (pay.body!.order as { amount: string }).amount },
    { op: "PAY", source: "CONTAUTH", token: `tok-${uid}`, order, amount: "20.00" },
  );
  assert.equal(pay.hash, kashierOrderHash(ENV.KASHIER_API_KEY, { merchantId: ENV.KASHIER_MERCHANT_ID, orderId: order, amount: "20.00", currency: "USD", customerReference: uid }));
  const w = await wallet(uid);
  assert.deepEqual([w.balance_tenths, w.plan_tenths], [100, 100], "unused plan credits expire and the month is granted");
  const next = await subscription(uid);
  assert.equal(new Date(next.current_period_end).toISOString(), addMonth(new Date(first.current_period_end).toISOString()));

  // Kashier's webhook for the same charge confirms it: nothing more is granted.
  const hook = webhook("pay", { merchantOrderId: order, status: "SUCCESS", amount: 20, currency: "USD", transactionId: "TX-r1" });
  await s.k.receiveWebhook(hook.body, hook.headers);
  assert.equal((await wallet(uid)).balance_tenths, 100);
  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 1, "the next period isn't due");
});

test("failed renewal: past due and new jobs blocked; retried after a day; a successful retry restores the plan", async () => {
  let fail = true;
  const s = setup({ pay: (b) => (fail ? declined() : captured(b)) });
  const uid = await newUser();
  await subscribe(s, uid);
  const sub = await subscription(uid);
  s.clock.t = new Date(sub.current_period_end).getTime() + 60_000;
  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 1);
  assert.equal((await subscription(uid)).status, "past_due");
  let w = await wallet(uid);
  assert.equal(w.payment_blocked, true, "new jobs are paused");

  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 1, "no retry the same day");
  s.clock.t += DAY;
  fail = false;
  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 2);
  assert.equal((await subscription(uid)).status, "active");
  w = await wallet(uid);
  assert.deepEqual([w.payment_blocked, w.balance_tenths], [false, 100]);
});

test("every retry fails: the plan is unpaid; the customer pays with a new card and the plan continues", async () => {
  const s = setup({ pay: () => declined() });
  const uid = await newUser();
  await subscribe(s, uid);
  const sub = await subscription(uid);
  const periodEnd = new Date(sub.current_period_end).getTime();
  for (const day of [0, 1, 3, 7]) {
    s.clock.t = periodEnd + day * DAY + 60_000;
    await s.k.runRenewals();
  }
  assert.equal(pays(s, uid).length, MAX_RENEWAL_ATTEMPTS);
  assert.equal((await subscription(uid)).status, "unpaid");
  s.clock.t += 30 * DAY;
  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, MAX_RENEWAL_ATTEMPTS, "no more automatic charges");
  assert.equal((await wallet(uid)).payment_blocked, true);

  const { url } = await s.k.recoveryCheckout({ userId: uid, email: null, subscriptionRef: sub.ref, returnUrl: `${SITE}/settings` });
  assert.match(url, /^https:\/\//);
  const session = s.calls.filter((c) => c.op === "session").at(-1)!.body!;
  assert.match(String(session.order), /^era-f-/);
  assert.equal(session.saveCard, "forced", "the new card is saved for the next renewals");
  const hook = webhook("pay", { merchantOrderId: session.order, status: "SUCCESS", amount: 20, currency: "USD", transactionId: "TX-fix", cardDataToken: "tok-new" });
  const res = await s.k.receiveWebhook(hook.body, hook.headers);
  assert.ok(res?.every((x) => x.status === "processed"), JSON.stringify(res));
  const after_ = await subscription(uid);
  assert.equal(after_.status, "active");
  assert.equal(new Date(after_.current_period_end).toISOString(), addMonth(new Date(sub.current_period_end).toISOString()), "the unpaid month is the one paid");
  assert.equal((await wallet(uid)).payment_blocked, false);
  assert.equal((await rpc<{ card_token: string }>("server_billing_kashier_card", { p_subscription_ref: sub.ref })).card_token, "tok-new");
});

test("an unknown outcome is never charged again; Kashier's webhook settles it", async () => {
  const s = setup({ pay: () => new ProviderRequestError("socket hang up", false) });
  const uid = await newUser();
  await subscribe(s, uid);
  const sub = await subscription(uid);
  s.clock.t = new Date(sub.current_period_end).getTime() + 60_000;
  await s.k.runRenewals();
  s.clock.t += 2 * DAY;
  const r = await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 1, "no second charge while the first is unanswered");
  const order1 = renewalOrderId(sub.ref, new Date(sub.current_period_end).toISOString(), 1);
  assert.ok(r.stuck.includes(order1));
  assert.ok(s.notes.some((n) => n.includes("outcome unknown")), "a person is told");
  await assert.rejects(s.k.recoveryCheckout({ userId: uid, email: null, subscriptionRef: sub.ref, returnUrl: SITE }), "nor a second payment by hand");

  const order = renewalOrderId(sub.ref, new Date(sub.current_period_end).toISOString(), 1);
  const hook = webhook("pay", { merchantOrderId: order, status: "SUCCESS", amount: 20, currency: "USD", transactionId: "TX-late" });
  await s.k.receiveWebhook(hook.body, hook.headers);
  assert.equal((await subscription(uid)).status, "active");
  assert.equal((await wallet(uid)).balance_tenths, 100, "the renewal is granted once");
});

test("cancel: no renewal; at the period end the plan ends, its credits expire and the card is deleted", async () => {
  const s = setup();
  const uid = await newUser();
  await subscribe(s, uid, "scene");
  const sub = await subscription(uid);
  await s.k.cancelAtPeriodEnd({ subscriptionRef: sub.ref, idempotencyKey: "c" });
  assert.equal((await subscription(uid)).cancel_at_period_end, true);
  assert.equal((await wallet(uid)).plan, "scene", "still active until the period ends");
  s.clock.t = new Date(sub.current_period_end).getTime() + 60_000;
  await s.k.runRenewals();
  assert.equal(pays(s, uid).length, 0, "never charged");
  assert.ok(s.calls.some((c) => c.op === "delete" && c.body!.token === `tok-${uid}`));
  const w = await wallet(uid);
  assert.deepEqual([w.plan, w.plan_tenths, (await subscription(uid)).status], [null, 0, "canceled"]);
});

test("a refund takes the payment's credits back; test-mode payments grant nothing", async () => {
  const s = setup();
  const uid = await newUser();
  const { order } = await subscribe(s, uid);
  const hook = webhook("refund", { merchantOrderId: order, status: "SUCCESS", amount: 20, currency: "USD", transactionId: "TX-refund" });
  const res = await s.k.receiveWebhook(hook.body, hook.headers);
  assert.ok(res?.every((x) => x.status === "processed"), JSON.stringify(res));
  assert.equal((await wallet(uid)).balance_tenths, 0);

  const t = setup({}, kashierConfig({ ...ENV, KASHIER_MODE: "test" }) as typeof CFG);
  const uid2 = await newUser();
  await subscribe(t, uid2);
  assert.equal((await wallet(uid2)).balance_tenths, 0, "test mode: nothing granted unless BILLING_ACCEPT_TEST_PAYMENTS=true");
});
