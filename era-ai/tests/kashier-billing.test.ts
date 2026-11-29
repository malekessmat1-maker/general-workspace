import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import pg from "pg";
import { plans as catalogue } from "../src/content/plans.ts";
import { createKashierPaymentProvider, KASHIER_CAPABILITIES, MAX_RENEWAL_ATTEMPTS, type KashierProvider } from "../src/lib/billing/kashier-billing.ts";
import { activeProviderName } from "../src/lib/billing/payments/choice.ts";
import {
  addMonth,
  amountString,
  kashierConfig,
  kashierOrderHash,
  kashierSignaturePayload,
  renewalOrderId,
  toCents,
  verifyKashierSignature,
  type KashierApi,
} from "../src/lib/billing/payments/kashier.ts";
import { selectPaymentProvider } from "../src/lib/billing/payments/registry.ts";
import { checkCapabilities, ProviderRequestError } from "../src/lib/billing/payments/types.ts";
import { planForPrice, resolvePlans } from "../src/lib/billing/plans.ts";
import type { Rpc } from "../src/lib/billing/rpc.ts";
import type { EventDeps } from "../src/lib/billing/subscription-events.ts";

/**
 * Kashier: configuration, the order hash and webhook signature (against Kashier's published test
 * vectors), the hosted checkout request, and — against the test database (scripts/billing-test-db.sh) —
 * signed webhooks and Era-run renewals end to end through the ledger and the Claude wallet. Kashier's
 * API is faked; nothing is sent anywhere and every key is made up.
 */

const ENV = { KASHIER_MERCHANT_ID: "MID-1234-567", KASHIER_API_KEY: "test-payment-api-key", KASHIER_SECRET: "test-secret-key-0001", KASHIER_MODE: "live" };
const STRIPE = { STRIPE_SECRET_KEY: "sk_test_FAKEFAKEFAKE0001", STRIPE_WEBHOOK_SECRET: "whsec_FAKEFAKEFAKE0001", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_FAKEFAKEFAKE0001" };
const CFG = kashierConfig(ENV) as Extract<ReturnType<typeof kashierConfig>, { ok: true }>;
const PLANS = resolvePlans({ ...ENV, PAYMENT_PROVIDER: "kashier" }, catalogue);
const SITE = "https://era.test";

// ── Configuration and selection ─────────────────────────────────────────────

test("Kashier needs all four settings; PAYMENT_PROVIDER picks the provider, unset prefers Stripe", () => {
  assert.equal(kashierConfig({}).ok, false);
  assert.match((kashierConfig({ ...ENV, KASHIER_MODE: "prod" }) as { reason: string }).reason, /test" or "live/);
  assert.equal(kashierConfig({ ...ENV, KASHIER_MERCHANT_ID: "12345" }).ok, false);
  const test_ = kashierConfig({ ...ENV, KASHIER_MODE: "test" });
  assert.ok(test_.ok && test_.apiHost === "https://test-api.kashier.io" && test_.fepHost === "https://test-fep.kashier.io");
  assert.ok(CFG.ok && CFG.apiHost === "https://api.kashier.io" && CFG.fepHost === "https://fep.kashier.io");

  assert.equal(activeProviderName({}), null, "nothing configured: payments coming soon");
  assert.equal(activeProviderName(ENV), "kashier");
  assert.equal(activeProviderName({ ...ENV, ...STRIPE }), "stripe", "unset prefers Stripe");
  assert.equal(activeProviderName({ ...ENV, ...STRIPE, PAYMENT_PROVIDER: "kashier" }), "kashier");
  assert.equal(activeProviderName({ ...STRIPE, PAYMENT_PROVIDER: "kashier" }), null, "the chosen provider must be configured");
  assert.equal(activeProviderName({ ...ENV, PAYMENT_PROVIDER: "none" }), null);
  assert.equal(selectPaymentProvider({ ...ENV, PAYMENT_PROVIDER: "kashier" }).provider?.name, "kashier");
  assert.equal(selectPaymentProvider({ ...ENV, ...STRIPE, PAYMENT_PROVIDER: "stripe" }).provider?.name, "stripe");
  assert.ok(checkCapabilities(KASHIER_CAPABILITIES).ok);
});

test("with Kashier every plan sells at its own price; payments on kashier_<plan> are recognised either way", () => {
  assert.ok(PLANS.every((p) => p.ready && p.priceRef === `kashier_${p.id}`));
  assert.equal(planForPrice(PLANS, "kashier_scene")?.id, "scene");
  const stripePlans = resolvePlans({ ...STRIPE }, catalogue);
  assert.equal(stripePlans[0].ready, false, "Stripe still needs its price ids");
  assert.equal(planForPrice(stripePlans, "kashier_take")?.id, "take", "a Kashier renewal is still matched while Stripe sells");
});

// ── Hashes, signatures, helpers ─────────────────────────────────────────────

test("order hash and webhook signature match Kashier's published test vectors", () => {
  assert.equal(kashierOrderHash("11111", { merchantId: "mid-0-1", orderId: "99", amount: "20", currency: "EGP" }), "606a8a1307d64caf4e2e9bb724738f115a8972c27eccb2a8acd9194c357e4bec");
  const expectWithRef = createHmac("sha256", "k").update("/?payment=MID-1-2.o.20.00.USD.cust").digest("hex");
  assert.equal(kashierOrderHash("k", { merchantId: "MID-1-2", orderId: "o", amount: "20.00", currency: "USD", customerReference: "cust" }), expectWithRef, "the customer reference is appended for token payments");

  // Kashier's published "pay" test vector signs over its full field set. The second argument is the
  // fixed set *this test* asks for — production code never takes this list from the request; it always
  // uses the narrower KASHIER_WEBHOOK_SIGNATURE_KEYS default (see the dedicated test below). This test
  // exists to pin the HMAC primitive itself against Kashier's documented vector.
  const fullTestVectorKeys = ["transactionResponseCode", "amount", "channel", "currency", "kashierOrderId", "merchantOrderId", "method", "orderReference", "status", "transactionId"];
  const data = {
    amount: 1, channel: "online | e-commerce", currency: "EGP", kashierOrderId: "9ad06b17-755b-4e21-9774-aff3e2726ac9", merchantOrderId: "1653481557813",
    method: "card", orderReference: "TEST-ORD-38855", status: "SUCCESS", transactionId: "TX-249893963", transactionResponseCode: "00",
    signatureKeys: ["bogus", "ignored-by-design"], // attacker-shaped field: must have no effect at all
  };
  assert.equal(kashierSignaturePayload(data, fullTestVectorKeys), "amount=1&channel=online%20%7C%20e-commerce&currency=EGP&kashierOrderId=9ad06b17-755b-4e21-9774-aff3e2726ac9&merchantOrderId=1653481557813&method=card&orderReference=TEST-ORD-38855&status=SUCCESS&transactionId=TX-249893963&transactionResponseCode=00");
  const sig = "9610477b2255b2a8ef84fd89adfaa5f1305ff9c20324205851890f1ea03109f4";
  assert.ok(verifyKashierSignature(data, sig, "11111", fullTestVectorKeys));
  assert.ok(verifyKashierSignature(data, sig.toUpperCase(), "11111", fullTestVectorKeys), "hex compare is case-insensitive");
  assert.equal(verifyKashierSignature({ ...data, amount: 100 }, sig, "11111", fullTestVectorKeys), false, "a changed amount fails");
  assert.equal(verifyKashierSignature(data, sig, "22222", fullTestVectorKeys), false);
  assert.equal(verifyKashierSignature(data, null, "11111", fullTestVectorKeys), false);
  assert.equal(kashierSignaturePayload(data, []), null, "an empty required-key list is refused");
});

test("the attacker-supplied signatureKeys list is never trusted (webhook signature forgery)", () => {
  // Regression for part-B finding 1: an attacker who holds a signature over an arbitrary string (e.g.
  // their own hosted-checkout redirect query, signed with the same Payment API key) used to be able to
  // pick `signatureKeys` so the "signed" string matched that string exactly, while the fields that
  // actually drive credits (merchantOrderId/status/amount/currency) were never bound by the signature.
  // The fix: the key set is a server-side constant (KASHIER_WEBHOOK_SIGNATURE_KEYS) — `data.signatureKeys`
  // is read nowhere any more, so an attacker has no way to choose what gets signed.
  const key = "attacker-cannot-choose-this-key";
  const legitimateRedirectString = "paymentStatus=SUCCESS&orderId=some-other-order&amount=1.00&currency=EGP";
  const legitimateSig = createHmac("sha256", key).update(legitimateRedirectString).digest("hex");
  // The attacker tries to reuse that signature by naming the whole query string as a single bogus key,
  // and claims a huge amount for someone else's order via the real fields.
  const forgedData: Record<string, unknown> = {
    [legitimateRedirectString]: "",
    merchantOrderId: "era-s-victim-order",
    status: "SUCCESS",
    amount: "800.00",
    currency: "USD",
    transactionId: "tx-forged",
    signatureKeys: [legitimateRedirectString],
  };
  // The payload actually signed uses the real fixed fields, not the attacker's bogus key name.
  assert.equal(kashierSignaturePayload(forgedData), "amount=800.00&currency=USD&merchantOrderId=era-s-victim-order&status=SUCCESS&transactionId=tx-forged");
  assert.equal(verifyKashierSignature(forgedData, legitimateSig, key), false, "the forged signature does not verify");
  // A `requiredKeys` list with a non-identifier entry (defence in depth, in case it's ever composed
  // from anything other than the hardcoded constant) is refused outright rather than silently used.
  assert.equal(kashierSignaturePayload(forgedData, [legitimateRedirectString]), null, "a non-identifier required key is rejected");
  // Also: a payload that omits one of the fields the signature must bind fails closed, even with an
  // otherwise-valid-looking signature over the fields that are present.
  const partial = { merchantOrderId: "era-s-x", status: "SUCCESS", amount: "20.00", currency: "USD" }; // no transactionId
  assert.equal(kashierSignaturePayload(partial), null);
});

test("amounts, months and order ids", () => {
  assert.equal(amountString(2000), "20.00");
  assert.equal(amountString(80000), "800.00");
  assert.deepEqual([toCents(20), toCents("40.00"), toCents("1e3"), toCents(-1)], [2000, 4000, null, null]);
  assert.equal(addMonth("2026-01-31T10:00:00.000Z"), "2026-02-28T10:00:00.000Z");
  assert.equal(addMonth("2028-01-31T10:00:00.000Z"), "2028-02-29T10:00:00.000Z");
  assert.equal(addMonth("2026-12-15T00:00:00.000Z"), "2027-01-15T00:00:00.000Z");
  const id = renewalOrderId("ksub_0123456789abcdef01234567", "2026-11-19T07:41:00.000Z", 2);
  assert.equal(id, "era-r-0123456789abcdef01234567-20261119-2");
  assert.match(id, /^era-r-[a-z0-9-]{8,60}$/, "fits the database check");
});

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
    async getOrderStatus() {
      calls.push({ op: "order-status" });
      return null; // not configured in tests: the reconfirmation step is a no-op (see KASHIER_REVERIFY_PATH)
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

test("checkout: a hosted session that charges the first month and saves the card under a monthly agreement", async () => {
  const { api, calls } = fakeApi();
  const recorded: { fn: string; args: Record<string, unknown> }[] = [];
  const rpc: Rpc = async (fn, args) => {
    recorded.push({ fn, args });
    return { ok: true } as never;
  };
  const deps = { rpc, plans: PLANS, acceptTestPayments: false, renewalNoticeDays: null, billingUrl: `${SITE}/settings` } as EventDeps;
  const k = createKashierPaymentProvider(CFG, () => ({ deps, siteUrl: SITE, api, now: () => Date.parse("2026-10-19T12:00:00Z"), random: () => "0123456789abcdef01234567" }));
  const user = randomUUID();
  const { url } = await k.startSubscription({ userId: user, email: "a@b.test", planId: "scene", priceRef: "kashier_scene", successUrl: `${SITE}/settings?tab=billing&checkout=plan`, cancelUrl: `${SITE}/pricing`, idempotencyKey: "x" });
  assert.match(url, /^https:\/\/payments\.kashier\.io\/session\//);
  assert.deepEqual(recorded[0], {
    fn: "server_billing_kashier_checkout_create",
    args: { p_order_id: "era-s-0123456789abcdef01234567", p_kind: "subscribe", p_user_id: user, p_plan_id: "scene", p_amount_cents: 4000, p_currency: "USD", p_subscription_ref: "ksub_0123456789abcdef01234567", p_period_end: null },
  }, "the checkout is recorded before the customer sees Kashier");
  const b = calls[0].body!;
  assert.deepEqual(
    { amount: b.amount, currency: b.currency, order: b.order, mid: b.merchantId, save: b.saveCard, source: b.interactionSource, hook: b.serverWebhook, ref: (b.customer as { reference: string }).reference, methods: b.allowedMethods },
    { amount: "40.00", currency: "USD", order: "era-s-0123456789abcdef01234567", mid: "MID-1234-567", save: "forced", source: "RECURRING", hook: `${SITE}/api/kashier/webhook`, ref: user, methods: "card" },
  );
  assert.deepEqual((b.agreement as Record<string, unknown>).type, "RECURRING");
  assert.equal((b.agreement as Record<string, unknown>).paymentFrequency, "MONTHLY");
  await assert.rejects(k.changePlan({ subscriptionRef: "ksub_x", priceRef: "kashier_studio", idempotencyKey: "y" }), (e) => e instanceof ProviderRequestError && e.definite);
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
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [uid, `${uid}@test.local`]);
  return uid;
}
const wallet = (uid: string) => rpc<{ balance_tenths: number; plan_tenths: number; plan: string | null; payment_blocked: boolean }>("server_claude_wallet", { p_user_id: uid });
const subscription = async (uid: string) =>
  (await pool.query("select provider_subscription_id as ref, status, current_period_end, cancel_at_period_end from billing.subscriptions where user_id = $1 and provider = 'kashier'", [uid])).rows[0];

/** Subscribes through the hosted checkout and delivers Kashier's paid webhook. */
async function subscribe(s: ReturnType<typeof setup>, uid: string, plan = "take", card: Record<string, unknown> = { cardDataToken: `tok-${uid}`, agreementId: `agr-${uid}` }) {
  await s.k.startSubscription({ userId: uid, email: null, planId: plan, priceRef: `kashier_${plan}`, successUrl: `${SITE}/ok`, cancelUrl: `${SITE}/pricing`, idempotencyKey: "i" });
  const order = String(s.calls.filter((c) => c.op === "session").at(-1)!.body!.order);
  const price = PLANS.find((p) => p.id === plan)!.priceCents! / 100;
  const hook = webhook("pay", { merchantOrderId: order, status: "SUCCESS", amount: price, currency: "USD", transactionId: `TX-${order}`, ...card });
  const results = await s.k.receiveWebhook(hook.body, hook.headers);
  return { order, hook, results };
}

test("first payment: plan active for a month, credits granted once, card saved", { skip }, async () => {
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

test("the card token comes from Kashier's token list when the webhook doesn't carry it", { skip }, async () => {
  const uid = await newUser();
  const s = setup({ tokens: [{ token: "tok-other", customerReference: "someone-else" }, { token: `tok-listed-${uid}`, agreementId: "agr-listed", customerReference: uid, cardNumber: "5123********2346" }] });
  await subscribe(s, uid, "take", {});
  const card = await rpc<{ card_token: string; agreement_id: string; masked_card: string }>("server_billing_kashier_card", { p_subscription_ref: (await subscription(uid)).ref });
  assert.deepEqual([card.card_token, card.agreement_id, card.masked_card], [`tok-listed-${uid}`, "agr-listed", "5123********2346"]);
});

test("renewal: Era charges the saved token at the period end; credits reset; nothing is charged twice", { skip }, async () => {
  const s = setup();
  const uid = await newUser();
  await subscribe(s, uid);
  await pool.query("update public.claude_wallets set balance_tenths = 30, plan_tenths = 30 where user_id = $1", [uid]);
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

test("failed renewal: past due and new jobs blocked; retried after a day; a successful retry restores the plan", { skip }, async () => {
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

test("every retry fails: the plan is unpaid; the customer pays with a new card and the plan continues", { skip }, async () => {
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

test("an unknown outcome is never charged again; Kashier's webhook settles it", { skip }, async () => {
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

test("cancel: no renewal; at the period end the plan ends, its credits expire and the card is deleted", { skip }, async () => {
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

test("a refund takes the payment's credits back; test-mode payments grant nothing", { skip }, async () => {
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
