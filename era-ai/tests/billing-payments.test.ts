import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import type { PlanConfig } from "../src/content/plans.ts";
import { plans as catalogue } from "../src/content/plans.ts";
import { decideInvoice, decideSubscription, parseBillingEvent, type BillingEvent, type SubscriptionContext } from "../src/lib/billing/lemonsqueezy-events.ts";
import { eventDedupeKey, receiveBillingWebhook, retryPendingEvents, type EventDeps, type Rpc } from "../src/lib/billing/payment-events.ts";
import { planForVariant, resolvePlans, upgradesFrom, variantEnvName } from "../src/lib/billing/plans.ts";
import { formatMinutes, minutesToQuarters } from "../src/lib/billing/units.ts";

/**
 * Plans, Lemon Squeezy subscription webhooks and the grants they produce.
 * Webhook bodies are simulated from the documented object shapes; nothing here
 * contacts Lemon Squeezy. The database part needs scripts/billing-test-db.sh.
 */

// Example values for tests ONLY — not proposals for real prices or allowances.
const TEST_PLANS: PlanConfig[] = [
  { id: "take", name: "Take", priceCents: 1000, interval: "month", generationCredits: 100, exportMinutes: 10, generationRolloverLimit: 30, exportRolloverMinutes: 0 },
  { id: "scene", name: "Scene", priceCents: 2500, interval: "month", generationCredits: 250, exportMinutes: 25, generationRolloverLimit: 60, exportRolloverMinutes: 5 },
  { id: "sequence", name: "Sequence", priceCents: 9000, interval: "year", generationCredits: 1200, exportMinutes: 120, generationRolloverLimit: 0, exportRolloverMinutes: 0 },
  { id: "feature", name: "Feature", priceCents: null, interval: "month", generationCredits: 500, exportMinutes: 50, generationRolloverLimit: 0, exportRolloverMinutes: 0 },
  { id: "studio", name: "Studio", priceCents: 5000, interval: "month", generationCredits: 400, exportMinutes: 12.3, generationRolloverLimit: 0, exportRolloverMinutes: 0 },
];
const ENV = { LEMONSQUEEZY_VARIANT_TAKE: "101", LEMONSQUEEZY_VARIANT_SCENE: "102", LEMONSQUEEZY_VARIANT_SEQUENCE: "103", LEMONSQUEEZY_VARIANT_FEATURE: "104", LEMONSQUEEZY_VARIANT_STUDIO: "105" };
const PLANS = resolvePlans(ENV, TEST_PLANS);

// ── Plans and units ────────────────────────────────────────────────────────

test("the shipped plan catalogue has no commercial values, so every plan is disabled", () => {
  const resolved = resolvePlans({}, catalogue);
  assert.equal(resolved.length, 5);
  for (const p of resolved) {
    assert.equal(p.ready, false, p.id);
    assert.equal(p.terms, null);
    assert.deepEqual(p.missing.slice(0, 6), [
      "price",
      "billing interval",
      "generation credits per period",
      "export minutes per period (multiples of 0.25)",
      "generation rollover limit",
      "export rollover limit (minutes, multiples of 0.25)",
    ]);
    assert.ok(p.missing.includes(`Lemon Squeezy variant (${variantEnvName(p.id)})`));
  }
});

test("a plan is enabled only when every value and its own variant are configured", () => {
  const [take, scene, sequence, feature, studio] = PLANS;
  assert.equal(take.ready, true);
  assert.deepEqual(take.terms, { id: "take", generation: 100, export: 40, generation_rollover: 30, export_rollover: 0 });
  assert.deepEqual(scene.terms, { id: "scene", generation: 250, export: 100, generation_rollover: 60, export_rollover: 20 });
  assert.equal(sequence.ready, true);
  assert.deepEqual([feature.ready, feature.missing], [false, ["price"]]);
  assert.deepEqual([studio.ready, studio.missing], [false, ["export minutes per period (multiples of 0.25)"]]); // 12.3 isn't whole quarters
  const shared = resolvePlans({ ...ENV, LEMONSQUEEZY_VARIANT_SCENE: "101" }, TEST_PLANS);
  assert.equal(shared[0].ready || shared[1].ready, false); // two plans on one variant: neither can be sold
  assert.equal(planForVariant(PLANS, "102")?.id, "scene");
  assert.equal(planForVariant(PLANS, "104"), null); // variant of a disabled plan
  // Upgrades: same interval, more expensive, at least as much of both allowances.
  assert.deepEqual(upgradesFrom(PLANS, "take").map((p) => p.id), ["scene"]);
  assert.deepEqual(upgradesFrom(PLANS, "scene"), []);
});

test("units: export minutes convert to exact quarter-minutes; anything else is rejected", () => {
  assert.equal(minutesToQuarters(1), 4);
  assert.equal(minutesToQuarters(0.25), 1);
  assert.equal(minutesToQuarters(2.75), 11);
  assert.equal(minutesToQuarters(0.1), null);
  assert.equal(minutesToQuarters(-1), null);
  assert.deepEqual([formatMinutes(11), formatMinutes(4), formatMinutes(2)], ["2.75", "1", "0.5"]);
});

// ── Webhook bodies (shapes from the Lemon Squeezy docs) ────────────────────

const USER = "3f1c2a9e-8b7d-4c6e-9a1b-2d3e4f5a6b7c";
function subscriptionBody(event: string, o: { id?: string; variant?: number; status?: string; updated?: string; user?: string | null; processor?: string } = {}) {
  return {
    meta: { event_name: event, test_mode: false, custom_data: o.user === null ? undefined : { user_id: o.user ?? USER, plan_id: "take" } },
    data: {
      type: "subscriptions",
      id: o.id ?? "5001",
      attributes: {
        store_id: 1, customer_id: 9, order_id: 77, product_id: 3, variant_id: o.variant ?? 101, status: o.status ?? "active", cancelled: false,
        renews_at: "2026-11-15T00:00:00.000000Z", ends_at: null, payment_processor: o.processor ?? "stripe", test_mode: false,
        created_at: "2026-10-15T10:00:00.000000Z", updated_at: o.updated ?? "2026-10-15T10:00:00.000000Z",
      },
    },
  };
}
function invoiceBody(event: string, o: { id?: string; sub?: string; reason?: string; status?: string; subtotal?: number; total?: number; discount?: number; currency?: string; refunded?: number; created?: string; test?: boolean; user?: string } = {}) {
  return {
    meta: { event_name: event, test_mode: o.test ?? false, custom_data: { user_id: o.user ?? USER, plan_id: "take" } },
    data: {
      type: "subscription-invoices",
      id: o.id ?? "9001",
      attributes: {
        store_id: 1, subscription_id: Number(o.sub ?? "5001"), customer_id: 9, billing_reason: o.reason ?? "initial", currency: o.currency ?? "USD",
        status: o.status ?? "paid", refunded: o.status === "refunded", subtotal: o.subtotal ?? 1000, discount_total: o.discount ?? 0, tax: 0,
        total: o.total ?? o.subtotal ?? 1000, refunded_amount: o.refunded ?? 0, test_mode: o.test ?? false,
        created_at: o.created ?? "2026-10-15T10:00:05.000000Z", updated_at: o.created ?? "2026-10-15T10:00:05.000000Z",
      },
    },
  };
}
const asInvoice = (b: unknown) => parseBillingEvent(b) as Extract<BillingEvent, { kind: "invoice" }>;
const CTX: SubscriptionContext = { userId: USER, variantId: "101", planId: "take", pendingChangePlanId: null };

test("parses documented subscription and invoice webhooks; ignores everything else", () => {
  const s = parseBillingEvent(subscriptionBody("subscription_created"));
  assert.equal(s?.kind, "subscription");
  assert.deepEqual(s?.kind === "subscription" && [s.sub.id, s.sub.userId, s.sub.variantId, s.sub.status, s.sub.paymentProcessor], ["5001", USER, "101", "active", "stripe"]);
  const i = asInvoice(invoiceBody("subscription_payment_success"));
  assert.deepEqual([i.invoice.id, i.invoice.subscriptionId, i.invoice.billingReason, i.invoice.subtotal], ["9001", "5001", "initial", 1000]);
  assert.equal(parseBillingEvent({ meta: { event_name: "order_created" }, data: { type: "orders", id: "1", attributes: {} } }), null);
  const forged = parseBillingEvent({ meta: { event_name: "subscription_created", custom_data: { user_id: "not-a-uuid" } }, data: subscriptionBody("x").data });
  assert.equal(forged?.kind === "subscription" && forged.sub.userId, null); // only a real account id is accepted
});

test("a subscription without an Era account in its checkout data is never credited", () => {
  const d = decideSubscription(parseBillingEvent(subscriptionBody("subscription_created", { user: null })) as Extract<BillingEvent, { kind: "subscription" }>, PLANS);
  assert.equal(d.action, "incident");
  assert.equal(d.action === "incident" && d.incident.kind, "payment_unmatched");
});

test("grants only for a paid USD invoice at the exact plan price, without a discount", () => {
  const ok = decideInvoice(asInvoice(invoiceBody("subscription_payment_success")), CTX, PLANS, { acceptTestPayments: false });
  assert.deepEqual(ok.action === "apply_payment" && [ok.kind, ok.terms.id, ok.terms.generation, ok.amountCents], ["initial", "take", 100, 1000]);
  // Tax added on top: the subtotal is the price.
  assert.equal(decideInvoice(asInvoice(invoiceBody("subscription_payment_success", { subtotal: 1000, total: 1200 })), CTX, PLANS, { acceptTestPayments: false }).action, "apply_payment");

  const refuse = (o: Parameters<typeof invoiceBody>[1], ctx: SubscriptionContext = CTX, accept = false) => {
    const d = decideInvoice(asInvoice(invoiceBody("subscription_payment_success", o)), ctx, PLANS, { acceptTestPayments: accept });
    return d.action === "incident" ? d.incident.kind : d.action;
  };
  assert.equal(refuse({}, null), "retry"); // subscription not known yet: try again
  assert.equal(refuse({ status: "pending" }), "payment_unmatched");
  assert.equal(refuse({ test: true }), "test_payment");
  assert.equal(refuse({ test: true }, CTX, true), "apply_payment");
  assert.equal(refuse({ currency: "EUR" }), "payment_amount_mismatch");
  assert.equal(refuse({ discount: 100, subtotal: 1000, total: 900 }), "payment_amount_mismatch");
  assert.equal(refuse({ subtotal: 900, total: 900 }), "payment_amount_mismatch");
  assert.equal(refuse({}, { ...CTX, variantId: "104" }), "payment_unmatched"); // a disabled plan's variant
  assert.equal(refuse({ user: "11111111-2222-4333-8444-555555555555" }), "subscription_owner_mismatch");
  assert.equal(refuse({ reason: "renewal" }), "apply_payment");
  assert.equal(refuse({ reason: "mystery" }), "event_unprocessable");
});

test("upgrade invoices grant only for a change Era requested; failed and recovered payments grant nothing", () => {
  const up = (pending: string | null, total = 750) =>
    decideInvoice(asInvoice(invoiceBody("subscription_payment_success", { reason: "updated", subtotal: total, total })), { ...CTX, pendingChangePlanId: pending }, PLANS, { acceptTestPayments: false });
  const yes = up("scene");
  assert.deepEqual(yes.action === "apply_payment" && [yes.kind, yes.terms.id], ["upgrade", "scene"]);
  const no = up(null);
  assert.equal(no.action === "incident" && no.incident.kind, "plan_change_unmatched");
  assert.equal(up("scene", 0).action, "ignore");
  for (const e of ["subscription_payment_failed", "subscription_payment_recovered"]) {
    assert.equal(decideInvoice(asInvoice(invoiceBody(e)), CTX, PLANS, { acceptTestPayments: false }).action, "ignore");
  }
});

test("refund notifications reverse the payment: full or partial", () => {
  const full = decideInvoice(asInvoice(invoiceBody("subscription_payment_refunded", { status: "refunded", refunded: 1000 })), null, PLANS, { acceptTestPayments: false });
  assert.deepEqual(full, { action: "reverse_payment", kind: "refund", paymentRef: "9001", refundedCents: 1000 });
  const part = decideInvoice(asInvoice(invoiceBody("subscription_payment_refunded", { status: "partial_refund", refunded: 300 })), null, PLANS, { acceptTestPayments: false });
  assert.deepEqual(part, { action: "reverse_payment", kind: "partial_refund", paymentRef: "9001", refundedCents: 300 });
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

function deps(notes: string[] = []): EventDeps {
  return { rpc, plans: PLANS, acceptTestPayments: false, notify: async (s) => void notes.push(s) };
}
async function newUser() {
  const id = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [id, `${id}@test.local`]);
  return id;
}
/** Lemon Squeezy ids are positive integers (never a leading zero). */
const subRef = () => String(100_000_000 + Math.floor(Math.random() * 800_000_000));
const send = (d: EventDeps, body: { meta: { event_name: string } }) => receiveBillingWebhook(d, body.meta.event_name, JSON.stringify(body), body);
const bal = async (user: string) => (await rpc<{ generation: { remaining: number; shortfall: number }; export: { remaining: number }; frozen: boolean }>("server_billing_summary", { p_user_id: user }));

test("webhooks end to end: subscription, first payment, duplicate delivery, renewal with rollover", { skip }, async () => {
  const user = await newUser();
  const sub = subRef();
  const d = deps();
  const created = await send(d, subscriptionBody("subscription_created", { id: sub, user }));
  assert.deepEqual(created.handled && created.result.status, "processed");
  const pay = invoiceBody("subscription_payment_success", { id: `${sub}1`, sub, user });
  assert.deepEqual((await send(d, pay)).handled && "ok", "ok");
  let b = await bal(user);
  assert.deepEqual([b.generation.remaining, b.export.remaining], [100, 40]);
  // The same delivery again, and a redelivery with a different body, never grant twice.
  const dup = await send(d, pay);
  assert.equal(dup.handled && dup.result.detail, "duplicate delivery");
  await send(d, { ...pay, meta: { ...pay.meta, test_mode: false, retried: true } as typeof pay.meta });
  b = await bal(user);
  assert.equal(b.generation.remaining, 100);
  // Renewal a month later: 30 carried (limit), 70 expire, 100 granted.
  await send(d, invoiceBody("subscription_payment_success", { id: `${sub}2`, sub, user, reason: "renewal", created: "2026-11-15T00:00:05.000000Z" }));
  b = await bal(user);
  assert.equal(b.generation.remaining, 130);
  assert.equal(eventDedupeKey("x", "{}"), eventDedupeKey("x", "{}"));
});

test("webhooks out of order: a payment before its subscription waits, then is granted exactly once by the retry sweep", { skip }, async () => {
  const user = await newUser();
  const sub = subRef();
  const d = deps();
  const early = await send(d, invoiceBody("subscription_payment_success", { id: `${sub}1`, sub, user }));
  assert.equal(early.handled && early.result.status, "pending_retry");
  assert.equal((await bal(user)).generation.remaining, 0);
  await send(d, subscriptionBody("subscription_created", { id: sub, user }));
  await pool.query("update billing.provider_events set received_at = now() - interval '2 minutes' where status = 'pending_retry'");
  const swept = await retryPendingEvents(d);
  assert.ok(swept.processed >= 1);
  assert.equal((await bal(user)).generation.remaining, 100);
  await retryPendingEvents(d);
  assert.equal((await bal(user)).generation.remaining, 100);
  // An older subscription update arriving late doesn't overwrite the newer state.
  await send(d, subscriptionBody("subscription_updated", { id: sub, user, status: "past_due", updated: "2026-10-20T00:00:00.000000Z" }));
  await send(d, subscriptionBody("subscription_updated", { id: sub, user, status: "active", updated: "2026-10-18T00:00:00.000000Z" }));
  assert.equal((await rpc<{ subscription: { status: string } }>("server_billing_summary", { p_user_id: user })).subscription.status, "past_due");
});

test("webhooks: an Era-requested upgrade grants the difference; a refund revokes and records the shortfall", { skip }, async () => {
  const user = await newUser();
  const sub = subRef();
  const notes: string[] = [];
  const d = deps(notes);
  await send(d, subscriptionBody("subscription_created", { id: sub, user }));
  await send(d, invoiceBody("subscription_payment_success", { id: `${sub}1`, sub, user, created: new Date(Date.now() - 3_600_000).toISOString() }));
  await rpc("server_billing_request_plan_change", { p_user_id: user, p_provider: "lemonsqueezy", p_subscription_ref: sub, p_to_plan_id: "scene", p_actor: `user:${user}` });
  await send(d, invoiceBody("subscription_payment_success", { id: `${sub}2`, sub, user, reason: "updated", subtotal: 750, total: 750, created: new Date(Date.now() + 60_000).toISOString() }));
  let b = await bal(user);
  assert.deepEqual([b.generation.remaining, b.export.remaining], [250, 100]);
  // A test-mode payment never grants in this configuration.
  const test = await send(d, invoiceBody("subscription_payment_success", { id: `${sub}3`, sub, user, reason: "renewal", test: true, created: "2026-12-01T00:00:00.000000Z" }));
  assert.equal(test.handled && test.result.status, "needs_review");
  // The first payment is refunded: its 100/40 are revoked; nothing was spent, so no shortfall.
  await send(d, invoiceBody("subscription_payment_refunded", { id: `${sub}1`, sub, user, status: "refunded", refunded: 1000 }));
  b = await bal(user);
  assert.deepEqual([b.generation.remaining, b.export.remaining, b.generation.shortfall, b.frozen], [150, 60, 0, false]);
  assert.ok(notes.some((n) => n.includes("refund")));
  assert.deepEqual(await rpc("server_billing_check_invariants", {}), []);
});
