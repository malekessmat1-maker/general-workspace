import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

/**
 * Billing ledger tests against a real, throwaway PostgreSQL database with the
 * migration in supabase/migrations/20261015120000_billing_ledger.sql applied
 * (scripts/billing-test-db.sh sets one up). Skipped when BILLING_TEST_DATABASE_URL
 * is not set. Never point this at a real database: it creates and charges test users.
 */

const URL = process.env.BILLING_TEST_DATABASE_URL;
const TOKEN = process.env.BILLING_TEST_TOKEN ?? "test-token";
const skip = URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";

let pool: pg.Pool;
before(async () => {
  if (!URL) return;
  pool = new pg.Pool({ connectionString: URL, max: 30 });
  await unblock();
});
after(async () => {
  await pool?.end();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;

async function call(fn: string, args: Record<string, unknown> = {}, client?: pg.PoolClient): Promise<J> {
  const entries = Object.entries({ p_token: TOKEN, ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]: [string, unknown]) => (v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v));
  const res = await (client ?? pool).query(sql, values);
  return res.rows[0].r;
}

/** The ledger doesn't depend on any payment provider; tests use a neutral name. */
const PROVIDER = "testpay";
const DAY = 86_400_000;
// Payment dates start now, so they follow the plan-change requests the database stamps with now().
const T0 = Date.now();
const at = (days: number) => new Date(T0 + days * DAY);
const id = (p: string) => `${p}_${randomUUID().slice(0, 12)}`;

type Plan = { id: string; generation: number; export: number; generation_rollover: number; export_rollover: number };
const A: Plan = { id: "a", generation: 100, export: 40, generation_rollover: 30, export_rollover: 0 };
const B: Plan = { id: "b", generation: 250, export: 100, generation_rollover: 60, export_rollover: 20 };

async function unblock() {
  await call("server_billing_admin_set_controls", { p_blocked: false, p_reason: "tests", p_actor: "test:setup" });
}

async function newUser() {
  const uid = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [uid, `${uid}@test.local`]);
  return uid;
}

async function newProject(userId: string) {
  const ref = `ERA-${randomUUID().slice(0, 8).toUpperCase()}`;
  await pool.query("insert into public.projects (ref, user_id) values ($1, $2)", [ref, userId]);
  return ref;
}

async function upsertSub(userId: string, sub: string, plan: Plan | null, updatedAt: Date, status = "active") {
  return call("server_billing_upsert_subscription", {
    p_provider: PROVIDER, p_subscription_ref: sub, p_user_id: userId, p_customer_ref: `cus_${userId.slice(0, 8)}`, p_price_ref: plan ? `price_${plan.id}` : null,
    p_plan_id: plan?.id ?? null, p_status: status, p_current_period_end: null, p_cancel_at_period_end: false, p_ended_at: null,
    p_payment_method_status: "present", p_provider_updated_at: updatedAt,
  });
}

async function pay(userId: string, sub: string, kind: "initial" | "renewal" | "upgrade", plan: Plan, paidAt: Date, opts: { ref?: string; amount?: number } = {}) {
  return call("server_billing_apply_payment", {
    p_provider: PROVIDER, p_payment_ref: opts.ref ?? id("inv"), p_subscription_ref: sub, p_user_id: userId, p_kind: kind,
    p_plan: plan, p_amount_cents: opts.amount ?? 2000, p_currency: "USD", p_test_mode: false, p_paid_at: paidAt, p_actor: "test:webhook",
  });
}

/** A customer with an active subscription and its first paid period. */
async function subscriber(plan: Plan = A) {
  const user = await newUser();
  const sub = id("sub");
  await upsertSub(user, sub, plan, at(0));
  const ref = id("inv");
  const first = await pay(user, sub, "initial", plan, at(0), { ref });
  assert.equal(first.ok, true, JSON.stringify(first));
  return { user, sub, payment: ref, first };
}

async function bal(userId: string) {
  const s = await call("server_billing_summary", { p_user_id: userId });
  return { gen: s.generation, exp: s.export, frozen: s.frozen as boolean, s };
}

async function open(userId: string, o: { gen?: number; exp?: number; project?: string | null; request?: string; parent?: string | null; kind?: string } = {}, client?: pg.PoolClient) {
  return call("server_billing_open_operation", {
    p_user_id: userId, p_client_request_id: o.request ?? id("req"), p_project_ref: o.project ?? null, p_parent_operation_id: o.parent ?? null,
    p_kind: o.kind ?? "generate", p_provider: "mock", p_cost_control: "provider_cap", p_max_generation: o.gen ?? 30, p_max_export: o.exp ?? 0,
    p_request: { prompt: "test" }, p_actor: "test:orchestrator",
  }, client);
}

async function run(opId: string, job = id("job")) {
  const claimed = await call("server_billing_begin_submit", { p_operation_id: opId, p_actor: "test" });
  assert.equal(claimed.ok, true, JSON.stringify(claimed));
  const bound = await call("server_billing_submission_outcome", { p_operation_id: opId, p_outcome: "accepted", p_provider_job_id: job, p_retry_at: null, p_detail: null, p_actor: "test" });
  assert.equal(bound.ok, true, JSON.stringify(bound));
  return job;
}

async function usage(opId: string, unit: "generation" | "export", quantity: number, o: { mode?: string; ref?: string; final?: boolean; source?: string } = {}) {
  return call("server_billing_record_usage", {
    p_operation_id: opId, p_unit: unit, p_mode: o.mode ?? "cumulative", p_source: o.source ?? "provider_job", p_source_ref: o.ref ?? "total",
    p_quantity: quantity, p_final: o.final ?? true, p_actor: "test",
  });
}

const terminal = (opId: string, status = "completed", result: J = null, partial: J = null) =>
  call("server_billing_set_terminal", { p_operation_id: opId, p_status: status, p_result: result, p_partial: partial, p_actor: "test" });
const settle = (opId: string) => call("server_billing_settle", { p_operation_id: opId, p_actor: "test" });
const op = (opId: string) => call("server_billing_operation", { p_operation_id: opId });

/** Runs a whole job: reserve `max`, use `used`, settle. */
async function spend(userId: string, used: number, max = used) {
  const o = await open(userId, { gen: max });
  assert.equal(o.ok, true, JSON.stringify(o));
  await run(o.operation.id);
  await usage(o.operation.id, "generation", used);
  await terminal(o.operation.id);
  const s = await settle(o.operation.id);
  assert.equal(s.ok, true, JSON.stringify(s));
  return o.operation.id as string;
}

async function invariants() {
  const v = await call("server_billing_check_invariants");
  assert.deepEqual(v, [], JSON.stringify(v, null, 2));
}

async function openIncidents(userId: string, kind?: string) {
  const r = await pool.query("select kind, severity, blocks_account from billing.incidents where user_id = $1 and status = 'open' and ($2::text is null or kind = $2)", [userId, kind ?? null]);
  return r.rows;
}

// ── Payments → grants ──────────────────────────────────────────────────────

test("a paid initial payment grants exactly the plan allowance, once", { skip }, async () => {
  const { user, sub, payment, first } = await subscriber(A);
  assert.deepEqual(first.granted, { generation: 100, export: 40 });
  let b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 100, reserved: 0, available: 100, shortfall: 0 });
  assert.deepEqual(b.exp, { remaining: 40, reserved: 0, available: 40, shortfall: 0 });

  // The same notification again (webhook retry) changes nothing.
  const again = await pay(user, sub, "initial", A, at(0), { ref: payment });
  assert.equal(again.duplicate, true);
  b = await bal(user);
  assert.equal(b.gen.remaining, 100);
  const grants = await pool.query("select count(*)::int n from billing.ledger where user_id = $1 and entry = 'grant'", [user]);
  assert.equal(grants.rows[0].n, 2); // one generation lot, one export lot
  await invariants();
});

test("renewal: unused credits carry over up to the limit, the rest expires, then the new allowance is added — once", { skip }, async () => {
  const { user, sub } = await subscriber(A);
  await spend(user, 40);
  assert.equal((await bal(user)).gen.remaining, 60);

  const ref = id("inv");
  const r = await pay(user, sub, "renewal", A, at(31), { ref });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.carried, { generation: 30, export: 0 });
  assert.deepEqual(r.expired, { generation: 30, export: 40 });
  let b = await bal(user);
  assert.equal(b.gen.remaining, 130); // 30 carried + 100 new
  assert.equal(b.exp.remaining, 40); // export rollover limit 0: none carried, 40 new

  assert.equal((await pay(user, sub, "renewal", A, at(31), { ref })).duplicate, true);
  b = await bal(user);
  assert.equal(b.gen.remaining, 130);
  await invariants();
});

test("out-of-order and late payment notifications never double-grant or grant early", { skip }, async () => {
  const user = await newUser();
  const sub = id("sub");
  // Payment arrives before we know the subscription: retried later, nothing granted.
  const early = await pay(user, sub, "initial", A, at(0));
  assert.deepEqual([early.ok, early.code, early.retry], [false, "unknown_subscription", true]);
  await upsertSub(user, sub, A, at(0));
  // A renewal processed before the initial payment waits for it.
  const renewalRef = id("inv");
  const tooSoon = await pay(user, sub, "renewal", A, at(31), { ref: renewalRef });
  assert.deepEqual([tooSoon.ok, tooSoon.code], [false, "missing_previous_period"]);
  assert.equal((await bal(user)).gen.remaining, 0);
  assert.equal((await pay(user, sub, "initial", A, at(0))).ok, true);
  assert.equal((await pay(user, sub, "renewal", A, at(31), { ref: renewalRef })).ok, true);
  // A renewal dated before the current period is out of order: a person decides.
  const late = await pay(user, sub, "renewal", A, at(20));
  assert.deepEqual([late.ok, late.code], [false, "out_of_order"]);
  // A second "initial" for the same subscription is refused.
  assert.equal((await pay(user, sub, "initial", A, at(40))).code, "unexpected_initial");
  assert.equal((await bal(user)).gen.remaining, 30 + 100); // 30 carried (limit) + the renewal's 100

  // An older subscription update arriving late never overwrites a newer one.
  await upsertSub(user, sub, A, at(35), "past_due");
  const stale = await upsertSub(user, sub, A, at(33), "active");
  assert.deepEqual([stale.applied, stale.reason], [false, "stale"]);
  assert.equal((await bal(user)).s.subscription.status, "past_due");
  await invariants();
});

test("a reservation crossing a renewal never expires; its later release keeps only the remaining rollover headroom", { skip }, async () => {
  const { user, sub } = await subscriber(B); // generation 250, rollover 60
  await spend(user, 150); // 100 left in period 1
  const o = await open(user, { gen: 50 });
  await run(o.operation.id);
  // Renewal while 50 are reserved: 50 unreserved → all 50 carried (limit 60); nothing reserved expires.
  const r = await pay(user, sub, "renewal", B, at(31));
  assert.deepEqual(r.carried, { generation: 50, export: 20 });
  assert.deepEqual(r.expired, { generation: 0, export: 80 });
  let b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 350, reserved: 50, available: 300, shortfall: 0 });

  // Used 20 of the 50: 30 released, but only 10 of rollover headroom remains (60 - 50) → 20 expire.
  await usage(o.operation.id, "generation", 20);
  await terminal(o.operation.id);
  const s = await settle(o.operation.id);
  assert.deepEqual(s.settlement.generation, { reserved: 50, used: 20, released: 30, excess: 0 });
  b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 310, reserved: 0, available: 310, shortfall: 0 }); // 50 + 10 carried + 250 new
  const p = await pool.query("select gen_carried_in, gen_released_kept from billing.periods p join billing.subscriptions s on s.id = p.subscription_id where s.provider_subscription_id = $1 and p.seq = 2", [sub]);
  assert.deepEqual(p.rows[0], { gen_carried_in: "50", gen_released_kept: "10" });
  await invariants();
});

test("upgrades grant only the positive difference, once; down-and-up cycles mint nothing", { skip }, async () => {
  const { user, sub } = await subscriber(A);
  await spend(user, 70);
  // Upgrade A → B that Era asked for, charged immediately.
  const change = await call("server_billing_request_plan_change", { p_user_id: user, p_provider: PROVIDER, p_subscription_ref: sub, p_to_plan_id: "b", p_actor: "test" });
  assert.equal(change.ok, true);
  const upRef = id("inv");
  const up = await pay(user, sub, "upgrade", B, at(10), { ref: upRef, amount: 1500 });
  assert.deepEqual(up.granted, { generation: 150, export: 60 });
  const b = await bal(user);
  assert.equal(b.gen.remaining, 30 + 150); // usage is not reset, no second full grant
  assert.equal(b.exp.remaining, 100);
  assert.equal((await pay(user, sub, "upgrade", B, at(10), { ref: upRef, amount: 1500 })).duplicate, true);

  // Downgrade in the customer portal, then upgrade again: nothing more is granted this period.
  await upsertSub(user, sub, A, at(12));
  await call("server_billing_request_plan_change", { p_user_id: user, p_provider: PROVIDER, p_subscription_ref: sub, p_to_plan_id: "b", p_actor: "test" });
  const again = await pay(user, sub, "upgrade", B, at(13), { amount: 900 });
  assert.deepEqual(again.granted, { generation: 0, export: 0 });
  assert.equal((await bal(user)).gen.remaining, 180);

  // An upgrade invoice Era didn't ask for, or one that wasn't paid, grants nothing.
  assert.equal((await pay(user, sub, "upgrade", B, at(14), { amount: 500 })).code, "plan_change_unmatched");
  await call("server_billing_request_plan_change", { p_user_id: user, p_provider: PROVIDER, p_subscription_ref: sub, p_to_plan_id: "b", p_actor: "test" });
  assert.equal((await pay(user, sub, "upgrade", B, at(15), { amount: 0 })).code, "unpaid_upgrade");
  // Next renewal on B: carry up to B's limit, then B's full allowance.
  const r = await pay(user, sub, "renewal", B, at(31));
  assert.deepEqual(r.carried, { generation: 60, export: 20 });
  assert.equal((await bal(user)).gen.remaining, 60 + 250);
  await invariants();
});

// ── Refunds and chargebacks ────────────────────────────────────────────────

test("full refund: unused credits revoked, spent credits become a shortfall that freezes new paid work", { skip }, async () => {
  const { user, payment } = await subscriber(A);
  await spend(user, 30);
  const r = await call("server_billing_reverse_payment", { p_provider: PROVIDER, p_payment_ref: payment, p_kind: "refund", p_refunded_cents: 2000, p_actor: "test:webhook", p_reason: "Customer refund" });
  assert.deepEqual(r.revoked, { generation: 70, export: 40 });
  assert.deepEqual(r.shortfall, { generation: 30, export: 0 });
  const b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 0, reserved: 0, available: 0, shortfall: 30 });
  assert.equal(b.frozen, true);
  assert.equal((await open(user, { gen: 1 })).code, "account_frozen");
  // Processing the same refund again does nothing.
  assert.equal((await call("server_billing_reverse_payment", { p_provider: PROVIDER, p_payment_ref: payment, p_kind: "refund", p_refunded_cents: 2000, p_actor: "test", p_reason: "again" })).duplicate, true);
  assert.equal((await bal(user)).gen.shortfall, 30);

  // Unfreezing needs the shortfall resolved and the incident closed, each with an actor and a reason.
  assert.equal((await call("server_billing_admin_unfreeze", { p_user_id: user, p_actor: "admin:ops@era.test", p_reason: "try" })).code, "shortfall_open");
  const sf = await pool.query("select id from billing.shortfalls where user_id = $1", [user]);
  await call("server_billing_admin_resolve_shortfall", { p_shortfall_id: sf.rows[0].id, p_actor: "admin:ops@era.test", p_reason: "Customer paid the balance by invoice" });
  assert.equal((await call("server_billing_admin_unfreeze", { p_user_id: user, p_actor: "admin:ops@era.test", p_reason: "try" })).code, "incident_open");
  for (const i of (await pool.query("select id from billing.incidents where user_id = $1 and status = 'open'", [user])).rows) {
    await call("server_billing_admin_resolve_incident", { p_incident_id: i.id, p_actor: "admin:ops@era.test", p_reason: "Settled with the customer" });
  }
  assert.equal((await call("server_billing_admin_unfreeze", { p_user_id: user, p_actor: "admin:ops@era.test", p_reason: "Resolved" })).ok, true);
  await invariants();
});

test("chargeback of an unused payment revokes it without a shortfall; a partial refund freezes for review", { skip }, async () => {
  const c = await subscriber(A);
  const cb = await call("server_billing_reverse_payment", { p_provider: PROVIDER, p_payment_ref: c.payment, p_kind: "chargeback", p_refunded_cents: null, p_actor: "admin:ops@era.test", p_reason: "Dispute lost" });
  assert.deepEqual([cb.revoked, cb.shortfall], [{ generation: 100, export: 40 }, { generation: 0, export: 0 }]);
  assert.equal((await bal(c.user)).frozen, false);

  const p = await subscriber(A);
  const partial = await call("server_billing_reverse_payment", { p_provider: PROVIDER, p_payment_ref: p.payment, p_kind: "partial_refund", p_refunded_cents: 500, p_actor: "test:webhook", p_reason: "Partial refund" });
  assert.equal(partial.action, "review");
  const b = await bal(p.user);
  assert.equal(b.frozen, true);
  assert.equal(b.gen.remaining, 100); // no revocation rule is configured for partial refunds: a person decides
  assert.deepEqual((await openIncidents(p.user, "partial_refund_review")).map((i) => i.blocks_account), [true]);
  assert.equal((await call("server_billing_reverse_payment", { p_provider: PROVIDER, p_payment_ref: p.payment, p_kind: "partial_refund", p_refunded_cents: 500, p_actor: "test", p_reason: "again" })).duplicate, true);
  await invariants();
});

test("refund while its credits fund a running job: the job is stopped, later usage is a shortfall and the rest is revoked", { skip }, async () => {
  const { user, payment } = await subscriber(A);
  const o = await open(user, { gen: 50 });
  await run(o.operation.id);
  const r = await call("server_billing_reverse_payment", { p_provider: PROVIDER, p_payment_ref: payment, p_kind: "refund", p_refunded_cents: 2000, p_actor: "test", p_reason: "Refund" });
  assert.deepEqual(r.revoked, { generation: 50, export: 40 });
  assert.deepEqual(r.stopping, [{ operation_id: o.operation.id, state: "stopping" }]);
  assert.equal((await op(o.operation.id)).state, "stopping");

  await usage(o.operation.id, "generation", 20);
  await terminal(o.operation.id, "canceled");
  await settle(o.operation.id);
  const b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 0, reserved: 0, available: 0, shortfall: 20 });
  assert.equal(b.frozen, true);
  await invariants();
});

// ── Reservations, concurrency and the one-active-job rule ─────────────────

test("reserve 30, use 22: exactly 22 is charged and 8 released (no double deduction)", { skip }, async () => {
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30 });
  assert.equal(o.ok, true);
  let b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 100, reserved: 30, available: 70, shortfall: 0 });
  await run(o.operation.id);
  await usage(o.operation.id, "generation", 22);
  await terminal(o.operation.id);
  const s = await settle(o.operation.id);
  assert.deepEqual(s.settlement.generation, { reserved: 30, used: 22, released: 8, excess: 0 });
  b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 78, reserved: 0, available: 78, shortfall: 0 });
  assert.equal((await settle(o.operation.id)).duplicate, true);
  assert.equal((await bal(user)).gen.remaining, 78);
  await invariants();
});

test("not enough allowance: refused before anything is reserved or sent", { skip }, async () => {
  const user = await newUser();
  await call("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: 20, p_actor: "admin:ops@era.test", p_reason: "Test credit" });
  const r = await open(user, { gen: 30 });
  assert.deepEqual([r.ok, r.code, r.generation], [false, "insufficient_allowance", { available: 20, required: 30 }]);
  const exp = await open(user, { gen: 10, exp: 4 });
  assert.deepEqual([exp.code, exp.export], ["insufficient_allowance", { available: 0, required: 4 }]);
  const n = await pool.query("select count(*)::int n from billing.operations where user_id = $1", [user]);
  assert.equal(n.rows[0].n, 0);
  assert.deepEqual((await bal(user)).gen, { remaining: 20, reserved: 0, available: 20, shortfall: 0 });
  await invariants();
});

test("concurrent tabs racing for the same balance: exactly one reservation wins", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A); // 100 credits
  const clients = await Promise.all(Array.from({ length: 10 }, () => pool.connect()));
  try {
    const results = await Promise.all(clients.map((c) => open(user, { gen: 60 }, c)));
    const won = results.filter((r) => r.ok);
    assert.equal(won.length, 1);
    assert.ok(results.filter((r) => !r.ok).every((r) => r.code === "active_job"));
  } finally {
    clients.forEach((c) => c.release());
  }
  assert.deepEqual((await bal(user)).gen, { remaining: 100, reserved: 60, available: 40, shortfall: 0 });
  await invariants();
});

test("the same request id from two tabs creates one operation", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const req = id("same-click");
  const clients = await Promise.all(Array.from({ length: 5 }, () => pool.connect()));
  try {
    const results = await Promise.all(clients.map((c) => open(user, { gen: 30, request: req }, c)));
    assert.ok(results.every((r) => r.ok));
    assert.equal(new Set(results.map((r) => r.operation.id)).size, 1);
    assert.equal(results.filter((r) => !r.duplicate).length, 1);
  } finally {
    clients.forEach((c) => c.release());
  }
  assert.equal((await bal(user)).gen.reserved, 30);
  await invariants();
});

test("one active job per account: a second job waits until the first is finished", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const first = await open(user, { gen: 20 });
  await run(first.operation.id);
  const second = await open(user, { gen: 20 });
  assert.deepEqual([second.ok, second.code, second.operation_id], [false, "active_job", first.operation.id]);
  // The database itself refuses a second active operation, whatever the caller does.
  await assert.rejects(
    pool.query("insert into billing.operations (user_id, client_request_id, kind, provider, cost_control, max_generation, max_export, state) values ($1, $2, 'generate', 'mock', 'provider_cap', 1, 0, 'running')", [user, id("direct")]),
    /operations_one_active_per_user/,
  );
  await usage(first.operation.id, "generation", 5);
  await terminal(first.operation.id);
  await settle(first.operation.id);
  assert.equal((await open(user, { gen: 20 })).ok, true);
  await invariants();
});

test("cross-account access is refused: projects, parent jobs, subscriptions and payments", { skip }, async () => {
  await unblock();
  const x = await subscriber(A);
  const y = await subscriber(A);
  const xProject = await newProject(x.user);
  assert.equal((await open(y.user, { project: xProject })).code, "project_not_found");
  const xOp = await open(x.user, { project: xProject });
  assert.equal(xOp.ok, true);
  const yProject = await newProject(y.user);
  assert.equal((await open(y.user, { project: yProject, parent: xOp.operation.id, kind: "revise" })).code, "parent_not_found");
  assert.equal((await upsertSub(y.user, x.sub, A, at(5))).code, "owner_mismatch");
  assert.equal((await pay(y.user, x.sub, "renewal", A, at(31))).code, "owner_mismatch");
  assert.equal((await call("server_billing_request_plan_change", { p_user_id: y.user, p_provider: PROVIDER, p_subscription_ref: x.sub, p_to_plan_id: "b", p_actor: "t" })).code, "subscription_not_found");
  await invariants();
});

test("simultaneous customers are each charged only their own job's usage", { skip }, async () => {
  await unblock();
  const u = await subscriber(A);
  const v = await subscriber(A);
  const ou = await open(u.user, { gen: 40 });
  const ov = await open(v.user, { gen: 40 });
  await Promise.all([run(ou.operation.id), run(ov.operation.id)]);
  await Promise.all([usage(ou.operation.id, "generation", 25), usage(ov.operation.id, "generation", 7)]);
  await Promise.all([terminal(ou.operation.id), terminal(ov.operation.id)]);
  await Promise.all([settle(ou.operation.id), settle(ov.operation.id)]);
  assert.equal((await bal(u.user)).gen.remaining, 75);
  assert.equal((await bal(v.user)).gen.remaining, 93);
  await invariants();
});

// ── Usage reports ──────────────────────────────────────────────────────────

test("usage: duplicates count once, cumulative totals take the latest, incremental reports add up", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 40 });
  await run(o.operation.id);
  assert.equal((await usage(o.operation.id, "generation", 10, { ref: "poll-1", final: false })).ok, true);
  assert.equal((await usage(o.operation.id, "generation", 10, { ref: "poll-1", final: false })).duplicate, true);
  await usage(o.operation.id, "generation", 15, { ref: "poll-2", final: false });
  await usage(o.operation.id, "generation", 22, { ref: "poll-3", final: true });
  await terminal(o.operation.id);
  assert.deepEqual((await settle(o.operation.id)).settlement.generation, { reserved: 40, used: 22, released: 18, excess: 0 });

  const inc = await open(user, { gen: 40 });
  await run(inc.operation.id);
  await usage(inc.operation.id, "generation", 5, { mode: "incremental", ref: "scene-1", final: false });
  await usage(inc.operation.id, "generation", 7, { mode: "incremental", ref: "scene-2", final: true });
  await usage(inc.operation.id, "generation", 7, { mode: "incremental", ref: "scene-2", final: true }); // duplicate delivery
  await terminal(inc.operation.id);
  assert.equal((await settle(inc.operation.id)).settlement.generation.used, 12);
  assert.equal((await bal(user)).gen.remaining, 100 - 22 - 12);
  await invariants();
});

test("usage: a total that goes down, a changed report or mixed modes block settlement for a person", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(B);
  for (const bad of ["decrease", "changed", "mixed"] as const) {
    const o = await open(user, { gen: 40 });
    await run(o.operation.id);
    // A running total may grow under the same reference…
    await usage(o.operation.id, "generation", 15, { ref: "a", final: false });
    assert.equal((await usage(o.operation.id, "generation", 20, { ref: "a", final: bad === "changed" })).ok, true);
    // …but it may not go down, a final total may not change, and modes may not be mixed.
    const r =
      bad === "decrease"
        ? await usage(o.operation.id, "generation", 12, { ref: "b" })
        : bad === "changed"
          ? await usage(o.operation.id, "generation", 25, { ref: "a" })
          : await usage(o.operation.id, "generation", 3, { mode: "incremental", ref: "c" });
    assert.equal(r.code, "conflicting_usage", bad);
    await terminal(o.operation.id);
    const s = await settle(o.operation.id);
    assert.equal(s.code, "conflicting_usage", bad);
    const after = await op(o.operation.id);
    assert.equal(after.state, "reconciling");
    assert.deepEqual(after.reservations.map((x: J) => x.status), ["held"]);
    // An operator checks the provider's records and settles it by hand.
    const m = await call("server_billing_admin_settle_manual", { p_operation_id: o.operation.id, p_generation: 20, p_export: 0, p_actor: "admin:ops@era.test", p_reason: "Checked the provider dashboard" });
    assert.equal(m.ok, true, JSON.stringify(m));
  }
  await invariants();
});

test("generation and export are reserved, charged and released separately", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30, exp: 8 });
  let b = await bal(user);
  assert.deepEqual([b.gen.reserved, b.exp.reserved], [30, 8]);
  await run(o.operation.id);
  await usage(o.operation.id, "generation", 22);
  // Export usage hasn't arrived: nothing settles, both reservations stay.
  await terminal(o.operation.id);
  assert.deepEqual([(await settle(o.operation.id)).code, (await op(o.operation.id)).state], ["missing_usage", "reconciling"]);
  await usage(o.operation.id, "export", 4);
  const s = await settle(o.operation.id);
  assert.deepEqual(s.settlement, { generation: { reserved: 30, used: 22, released: 8, excess: 0 }, export: { reserved: 8, used: 4, released: 4, excess: 0 } });
  b = await bal(user);
  assert.deepEqual([b.gen.remaining, b.exp.remaining], [78, 36]);
  assert.deepEqual(await openIncidents(user, "missing_usage"), []); // closed by the settlement
  await invariants();
});

// ── Failures: crashes, uncertainty, stopping, missing usage, cap breach ───

test("crash before submission: the reserved job can still be sent, or is released if it may no longer be", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30 });
  // (process dies here) — the intent and reservation are durable.
  assert.equal((await op(o.operation.id)).state, "reserved");
  const due = await call("server_billing_due", { p_limit: 100 });
  assert.ok(due.submit.includes(o.operation.id));
  // Submissions were blocked meanwhile: the job is released, not sent.
  await call("server_billing_admin_set_controls", { p_blocked: true, p_reason: "Emergency stop drill", p_actor: "admin:ops@era.test" });
  const claim = await call("server_billing_begin_submit", { p_operation_id: o.operation.id, p_actor: "sweep" });
  assert.deepEqual([claim.ok, claim.code, claim.state], [false, "submissions_blocked", "released"]);
  assert.equal((await open(user, { gen: 30 })).code, "submissions_blocked");
  await unblock();
  assert.deepEqual((await bal(user)).gen, { remaining: 100, reserved: 0, available: 100, shortfall: 0 });
  await invariants();
});

test("crash after sending, or an unknown outcome: the reservation is kept and the request is never re-sent", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30 });
  await call("server_billing_begin_submit", { p_operation_id: o.operation.id, p_actor: "worker" });
  // (process dies while the request is in flight) — after 5 minutes the sweep sees it.
  await pool.query("update billing.operations set updated_at = now() - interval '6 minutes' where id = $1", [o.operation.id]);
  assert.ok((await call("server_billing_due", { p_limit: 100 })).stale_submitting.includes(o.operation.id));
  await call("server_billing_submission_outcome", { p_operation_id: o.operation.id, p_outcome: "uncertain", p_provider_job_id: null, p_retry_at: null, p_detail: "worker stopped mid-request", p_actor: "sweep" });
  assert.equal((await op(o.operation.id)).state, "submission_uncertain");
  assert.equal((await call("server_billing_begin_submit", { p_operation_id: o.operation.id, p_actor: "sweep" })).code, "not_claimable");
  assert.equal((await bal(user)).gen.reserved, 30);
  assert.equal((await openIncidents(user, "uncertain_submission")).length, 1);
  // It still counts as the account's active job.
  assert.equal((await open(user, { gen: 10 })).code, "active_job");

  // Reconciled from the provider's records: the job did arrive.
  const bound = await call("server_billing_submission_outcome", { p_operation_id: o.operation.id, p_outcome: "accepted", p_provider_job_id: id("job"), p_retry_at: null, p_detail: "found in provider records", p_actor: "admin:ops@era.test" });
  assert.equal(bound.operation.state, "running");
  assert.deepEqual(await openIncidents(user, "uncertain_submission"), []);

  // A second uncertain job that an operator confirms never arrived is released.
  await usage(o.operation.id, "generation", 10);
  await terminal(o.operation.id);
  await settle(o.operation.id);
  const o2 = await open(user, { gen: 30 });
  await call("server_billing_begin_submit", { p_operation_id: o2.operation.id, p_actor: "worker" });
  await call("server_billing_submission_outcome", { p_operation_id: o2.operation.id, p_outcome: "uncertain", p_provider_job_id: null, p_retry_at: null, p_detail: "timeout", p_actor: "worker" });
  const rel = await call("server_billing_admin_release_unsent", { p_operation_id: o2.operation.id, p_actor: "admin:ops@era.test", p_reason: "Not in the provider's job list" });
  assert.equal(rel.ok, true);
  assert.deepEqual((await bal(user)).gen, { remaining: 90, reserved: 0, available: 90, shortfall: 0 });
  await invariants();
});

test("busy provider: a clear 'try later' goes back to reserved; a clear refusal releases everything", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30 });
  await call("server_billing_begin_submit", { p_operation_id: o.operation.id, p_actor: "w" });
  await call("server_billing_submission_outcome", { p_operation_id: o.operation.id, p_outcome: "retry_later", p_provider_job_id: null, p_retry_at: new Date(Date.now() + 60_000), p_detail: "429", p_actor: "w" });
  assert.equal((await op(o.operation.id)).state, "reserved");
  assert.equal((await bal(user)).gen.reserved, 30);
  await pool.query("update billing.operations set next_attempt_at = now() where id = $1", [o.operation.id]);
  await call("server_billing_begin_submit", { p_operation_id: o.operation.id, p_actor: "w" });
  await call("server_billing_submission_outcome", { p_operation_id: o.operation.id, p_outcome: "rejected", p_provider_job_id: null, p_retry_at: null, p_detail: "400 invalid_request", p_actor: "w" });
  assert.equal((await op(o.operation.id)).state, "released");
  assert.equal((await bal(user)).gen.reserved, 0);
  await invariants();
});

test("stopping: the reservation is kept while charges are possible and charges during stopping are settled", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30 });
  await run(o.operation.id);
  const stop = await call("server_billing_request_stop", { p_operation_id: o.operation.id, p_reason: "Customer pressed stop", p_actor: "user" });
  assert.deepEqual([stop.state, stop.cancel], ["stopping", true]);
  assert.equal((await bal(user)).gen.reserved, 30);
  await usage(o.operation.id, "generation", 12, { ref: "p1", final: false });
  await usage(o.operation.id, "generation", 18, { ref: "p2", final: true });
  await terminal(o.operation.id, "canceled");
  assert.deepEqual((await settle(o.operation.id)).settlement.generation, { reserved: 30, used: 18, released: 12, excess: 0 });

  // Stopping a job that was never sent releases it at once.
  const o2 = await open(user, { gen: 30 });
  assert.equal((await call("server_billing_request_stop", { p_operation_id: o2.operation.id, p_reason: "Changed my mind", p_actor: "user" })).state, "released");
  assert.equal((await bal(user)).gen.remaining, 82);
  await invariants();
});

test("missing usage: the reservation stays held and the job is flagged until real usage arrives", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30 });
  await run(o.operation.id);
  await terminal(o.operation.id, "failed");
  const s = await settle(o.operation.id);
  assert.deepEqual([s.ok, s.code], [false, "missing_usage"]);
  assert.equal((await op(o.operation.id)).state, "reconciling");
  assert.equal((await bal(user)).gen.reserved, 30);
  assert.equal((await openIncidents(user, "missing_usage")).length, 1);
  // Not treated as free, not estimated: once the provider reports 6, 6 is charged.
  await usage(o.operation.id, "generation", 6);
  assert.equal((await settle(o.operation.id)).ok, true);
  assert.equal((await bal(user)).gen.remaining, 94);
  // A report arriving after settlement is flagged, never charged silently.
  assert.equal((await usage(o.operation.id, "generation", 9, { ref: "late" })).code, "operation_closed");
  assert.equal((await openIncidents(user, "late_usage")).length, 1);
  await invariants();
});

test("cost above the enforceable maximum: settled up to the cap, the excess is a shortfall, and all new submissions stop", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const other = await subscriber(A);
  const o = await open(user, { gen: 30 });
  await run(o.operation.id);
  await usage(o.operation.id, "generation", 40);
  await terminal(o.operation.id);
  const s = await settle(o.operation.id);
  assert.equal(s.cap_breach, true);
  assert.deepEqual(s.settlement.generation, { reserved: 30, used: 40, released: 0, excess: 10 });
  const b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 70, reserved: 0, available: 70, shortfall: 10 });
  assert.equal(b.frozen, true);
  assert.deepEqual((await openIncidents(user, "cap_breach")).map((i) => i.severity), ["critical"]);
  // Everyone's new submissions are blocked until an operator lifts the stop.
  const blocked = await open(other.user, { gen: 5 });
  assert.equal(blocked.code, "submissions_blocked");
  await invariants();
  await unblock();
});

test("export used without any export reservation is a cap breach too", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  const o = await open(user, { gen: 30, exp: 0 });
  await run(o.operation.id);
  await usage(o.operation.id, "generation", 10);
  await usage(o.operation.id, "export", 2);
  await terminal(o.operation.id);
  const s = await settle(o.operation.id);
  assert.deepEqual(s.settlement.export, { reserved: 0, used: 2, released: 0, excess: 2 });
  assert.equal((await bal(user)).exp.shortfall, 2);
  await invariants();
  await unblock();
});

// ── Guards ─────────────────────────────────────────────────────────────────

test("the ledger is append-only and every function needs the server token", { skip }, async () => {
  await assert.rejects(pool.query("update billing.ledger set amount = amount + 1"), /append-only/);
  await assert.rejects(pool.query("delete from billing.ledger"), /append-only/);
  await assert.rejects(pool.query("select public.server_billing_summary(p_token => 'wrong', p_user_id => gen_random_uuid())"), /forbidden/);
  // Without an enforceable maximum nothing can be reserved at all.
  const user = await newUser();
  await assert.rejects(
    call("server_billing_open_operation", { p_user_id: user, p_client_request_id: id("req"), p_project_ref: null, p_parent_operation_id: null, p_kind: "generate", p_provider: "testprovider", p_cost_control: "none", p_max_generation: 30, p_max_export: 0, p_request: {}, p_actor: "t" }),
    /no enforceable maximum cost/,
  );
});

test("operator adjustments need an actor and a reason and never remove reserved credits", { skip }, async () => {
  await unblock();
  const { user } = await subscriber(A);
  await assert.rejects(call("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: 10, p_actor: "admin:ops@era.test", p_reason: "" }), /reason is required/);
  await call("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: 10, p_actor: "admin:ops@era.test", p_reason: "Goodwill credit" });
  const o = await open(user, { gen: 100 });
  assert.equal(o.ok, true);
  assert.equal((await call("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: -11, p_actor: "admin:ops@era.test", p_reason: "Correction" })).code, "insufficient_available");
  assert.equal((await call("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: -10, p_actor: "admin:ops@era.test", p_reason: "Correction" })).ok, true);
  const b = await bal(user);
  assert.deepEqual(b.gen, { remaining: 100, reserved: 100, available: 0, shortfall: 0 });
  const audit = await pool.query("select actor, action, reason from billing.audit_log where target = $1 order by id", [user]);
  assert.deepEqual(audit.rows.map((r) => r.action), ["adjust", "adjust"]);
  await invariants();
});

test("randomised run: grants, jobs, renewals, upgrades and refunds keep every invariant", { skip }, async () => {
  await unblock();
  let seed = 20261015;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const people = await Promise.all([subscriber(A), subscriber(B), subscriber(A)]);
  const state = people.map((p) => ({ ...p, day: 0, plan: p === people[1] ? B : A, payments: [p.payment] as string[], open: null as string | null }));
  for (let step = 0; step < 150; step++) {
    const s = pick(state);
    const action = pick(["job", "job", "job", "finish", "renew", "upgrade", "refund", "adjust"] as const);
    if (action === "job" && !s.open) {
      const r = await open(s.user, { gen: 1 + Math.floor(rand() * 60), exp: Math.floor(rand() * 6) });
      if (r.ok) {
        s.open = r.operation.id;
        if (rand() < 0.9) await run(r.operation.id);
      }
    } else if (action === "finish" && s.open) {
      const o = await op(s.open);
      if (o.state === "reserved") {
        await call("server_billing_request_stop", { p_operation_id: s.open, p_reason: "random stop", p_actor: "t" });
      } else {
        const over = rand() < 0.05;
        await usage(s.open, "generation", over ? Number(o.max_generation) + 3 : Math.floor(rand() * (Number(o.max_generation) + 1)));
        await usage(s.open, "export", Math.floor(rand() * (Number(o.max_export) + 1)));
        await terminal(s.open, pick(["completed", "failed", "canceled"]));
        await settle(s.open);
        if (over) await unblock();
      }
      s.open = null;
    } else if (action === "renew") {
      s.day += 31;
      const ref = id("inv");
      const r = await pay(s.user, s.sub, "renewal", s.plan, at(s.day), { ref });
      if (r.ok) s.payments.push(ref);
    } else if (action === "upgrade" && s.plan === A) {
      await call("server_billing_request_plan_change", { p_user_id: s.user, p_provider: PROVIDER, p_subscription_ref: s.sub, p_to_plan_id: "b", p_actor: "t" });
      const ref = id("inv");
      const r = await pay(s.user, s.sub, "upgrade", B, at(s.day + 1), { ref, amount: 1000 });
      if (r.ok) {
        s.payments.push(ref);
        s.plan = B;
      }
    } else if (action === "refund" && rand() < 0.3) {
      await call("server_billing_reverse_payment", { p_provider: PROVIDER, p_payment_ref: pick(s.payments), p_kind: pick(["refund", "chargeback"]), p_refunded_cents: null, p_actor: "t", p_reason: "random reversal" });
    } else if (action === "adjust") {
      await call("server_billing_admin_adjust", { p_user_id: s.user, p_unit: pick(["generation", "export"]), p_amount: 1 + Math.floor(rand() * 20), p_actor: "t", p_reason: "random credit" });
    }
    if (step % 10 === 0) await invariants();
    for (const p of state) {
      const b = await bal(p.user);
      for (const unit of [b.gen, b.exp]) {
        assert.ok(unit.remaining >= 0 && unit.reserved >= 0 && unit.available >= 0 && unit.reserved <= unit.remaining, JSON.stringify(unit));
      }
    }
  }
  await invariants();
  await unblock();
});
