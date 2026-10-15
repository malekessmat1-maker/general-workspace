import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { spendingDecision } from "../src/lib/billing/capabilities.ts";
import { createCappedMockProvider } from "../src/lib/billing/mock-provider.ts";
import { createOrchestrator } from "../src/lib/billing/orchestrator.ts";
import type { Rpc } from "../src/lib/billing/payment-events.ts";

/**
 * The job runner end to end: the real ledger functions in a throwaway Postgres
 * (scripts/billing-test-db.sh) and a simulated provider with an enforceable cap.
 * Nothing here contacts Motionvid or any other real service.
 */

const URL = process.env.BILLING_TEST_DATABASE_URL;
const skip = URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";
let pool: pg.Pool;

const rpc: Rpc = async (fn, args) => {
  const entries = Object.entries({ p_token: "test-token", ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]: [string, unknown]) => (v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v));
  return (await pool.query(sql, values)).rows[0].r;
};

const unblock = () => rpc("server_billing_admin_set_controls", { p_blocked: false, p_reason: "tests", p_actor: "test:setup" });

before(async () => {
  if (!URL) return;
  pool = new pg.Pool({ connectionString: URL, max: 10 });
  await unblock();
});
after(async () => {
  await pool?.end();
});

function harness() {
  const provider = createCappedMockProvider();
  const saved: string[] = [];
  const notes: string[] = [];
  const orch = createOrchestrator({
    rpc,
    providers: { mock: provider },
    spending: spendingDecision,
    saveArtifact: async (key, a) => {
      if (a.url.includes("fail")) return null;
      saved.push(key);
      return 4096;
    },
    notify: async (s) => void notes.push(s),
  });
  return { orch, provider, saved, notes };
}

async function customer(credits = 100, exportQuarters = 20) {
  const user = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [user, `${user}@test.local`]);
  if (credits) await rpc("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: credits, p_actor: "test", p_reason: "test allowance" });
  if (exportQuarters) await rpc("server_billing_admin_adjust", { p_user_id: user, p_unit: "export", p_amount: exportQuarters, p_actor: "test", p_reason: "test allowance" });
  return user;
}

const bal = async (user: string) => {
  const s = await rpc<{ generation: { remaining: number; reserved: number; available: number; shortfall: number }; export: { remaining: number; reserved: number; available: number }; frozen: boolean }>("server_billing_summary", { p_user_id: user });
  return s;
};

const input = (user: string, request: Record<string, unknown>, id = `req_${randomUUID().slice(0, 12)}`) => ({
  userId: user,
  clientRequestId: id,
  projectRef: null,
  parentOperationId: null,
  kind: "generate" as const,
  provider: "mock",
  request,
});

async function runToEnd(h: ReturnType<typeof harness>, id: string, max = 6) {
  let op = null;
  for (let i = 0; i < max; i++) {
    op = await h.orch.refresh(id);
    if (op && ["settled", "reconciling", "released"].includes(op.state)) break;
  }
  return op!;
}

const invariants = async () => assert.deepEqual(await rpc("server_billing_check_invariants", {}), []);

test("start → send with the cap → follow → settle actual usage and release the rest; the video is kept in Era storage", { skip }, async () => {
  const h = harness();
  const user = await customer(100, 20);
  const out = await h.orch.start(input(user, { durationSeconds: 30, mock: { use: 22, exportUse: 1 } }));
  assert.ok(out.ok, JSON.stringify(out));
  assert.equal(out.operation.state, "running");
  assert.deepEqual([out.operation.max_generation, out.operation.max_export], [30, 2]);
  let b = await bal(user);
  assert.deepEqual([b.generation.reserved, b.export.reserved], [30, 2]);
  const done = await runToEnd(h, out.operation.id);
  assert.equal(done.state, "settled");
  assert.deepEqual(done.result, { key: `results/${user}/${out.operation.id}.mp4`, size: 4096 });
  b = await bal(user);
  assert.deepEqual([b.generation.remaining, b.generation.reserved, b.export.remaining], [78, 0, 19]);
  assert.equal(h.provider.calls.submit, 1);
  await invariants();
});

test("paths without an enforceable maximum are refused before anything is reserved or sent", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const mv = await h.orch.start({ ...input(user, { durationSeconds: 30 }), provider: "motionvid" });
  assert.deepEqual([mv.ok, !mv.ok && mv.code], [false, "spending_path_disabled"]);
  const unbounded = await h.orch.start(input(user, { durationSeconds: "forever" }));
  assert.deepEqual([unbounded.ok, !unbounded.ok && unbounded.code], [false, "no_enforceable_maximum"]);
  assert.equal(h.provider.calls.submit, 0);
  assert.equal((await bal(user)).generation.reserved, 0);
});

test("not enough allowance: refused before sending, the request is kept, and it starts only when the customer presses Resume after paying", { skip }, async () => {
  const h = harness();
  const user = await customer(20, 20);
  const req = { durationSeconds: 30, mock: { use: 25 } };
  const refused = await h.orch.start(input(user, req, "draft-req-0001"));
  assert.ok(!refused.ok && refused.code === "insufficient_allowance");
  assert.deepEqual(!refused.ok && refused.code === "insufficient_allowance" && refused.generation, { available: 20, required: 30 });
  assert.equal(h.provider.calls.submit, 0);
  const draft = await rpc<{ ok: boolean; draft: { id: string } }>("server_billing_save_draft", {
    p_user_id: user, p_client_request_id: "draft-req-0001", p_project_ref: null, p_parent_operation_id: null, p_kind: "generate", p_provider: "mock",
    p_request: req, p_max_generation: 30, p_max_export: 2, p_reason: "insufficient_allowance",
  });
  assert.equal(draft.ok, true);
  // Payment arrives: entitlement refreshes, but nothing starts by itself.
  await rpc("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: 50, p_actor: "test", p_reason: "paid plan" });
  assert.equal(h.provider.calls.submit, 0);
  assert.equal((await rpc<unknown[]>("server_billing_drafts", { p_user_id: user })).length, 1);
  // The customer sees "Resume reserves 30 credits and 2 export quarter-minutes", then presses Resume.
  const q = h.orch.quote("mock", "generate", req);
  assert.deepEqual(q.ok && [q.generation, q.export], [30, 2]);
  const resumed = await h.orch.start(input(user, req, `resume-${draft.draft.id}`));
  assert.ok(resumed.ok);
  await rpc("server_billing_close_draft", { p_draft_id: draft.draft.id, p_user_id: user, p_status: "resumed", p_operation_id: resumed.operation.id });
  assert.equal((await runToEnd(h, resumed.operation.id)).state, "settled");
  assert.equal((await bal(user)).generation.remaining, 70 - 25);
  assert.deepEqual(await rpc("server_billing_drafts", { p_user_id: user }), []);
  await invariants();
});

test("a duplicate click or a retry of finished work never charges or sends again", { skip }, async () => {
  const h = harness();
  const user = await customer(100, 20);
  const i = input(user, { durationSeconds: 20, mock: { use: 10 } });
  const first = await h.orch.start(i);
  assert.ok(first.ok);
  await runToEnd(h, first.operation.id);
  const again = await h.orch.start(i);
  assert.ok(again.ok && again.duplicate);
  assert.equal(again.operation.state, "settled");
  await h.orch.refresh(first.operation.id);
  assert.equal(h.provider.calls.submit, 1);
  assert.equal((await bal(user)).generation.remaining, 90);
  await invariants();
});

test("crash just before sending: the durable reservation is sent once by the sweep", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const r = await rpc<{ ok: boolean; operation: { id: string } }>("server_billing_open_operation", {
    p_user_id: user, p_client_request_id: `req_${randomUUID().slice(0, 10)}`, p_project_ref: null, p_parent_operation_id: null, p_kind: "generate",
    p_provider: "mock", p_cost_control: "provider_cap", p_max_generation: 15, p_max_export: 1, p_request: { durationSeconds: 15 }, p_actor: "test",
  });
  // (the process dies here, before sending)
  await h.orch.sweep();
  await h.orch.sweep();
  const op = await rpc<{ state: string }>("server_billing_operation", { p_operation_id: r.operation.id });
  // Sent exactly once (the sweep also picks up other tests' due jobs, so count this one's).
  assert.equal([...h.provider.jobs.values()].filter((j) => j.key === r.operation.id).length, 1);
  assert.ok(["running", "settled"].includes(op.state), op.state);
  await invariants();
});

test("crash just after sending: flagged as uncertain, never re-sent, then bound from the provider's records", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const r = await rpc<{ operation: { id: string } }>("server_billing_open_operation", {
    p_user_id: user, p_client_request_id: `req_${randomUUID().slice(0, 10)}`, p_project_ref: null, p_parent_operation_id: null, p_kind: "generate",
    p_provider: "mock", p_cost_control: "provider_cap", p_max_generation: 15, p_max_export: 1, p_request: { durationSeconds: 15, mock: { use: 9 } }, p_actor: "test",
  });
  const id = r.operation.id;
  await rpc("server_billing_begin_submit", { p_operation_id: id, p_actor: "worker" });
  await h.provider.submit("generate", { durationSeconds: 15, mock: { use: 9 } }, { generation: 15, export: 1 }, id); // reached the provider…
  // …and the worker died before recording it. Five minutes later the sweep notices.
  await pool.query("update billing.operations set updated_at = now() - interval '6 minutes' where id = $1", [id]);
  await h.orch.sweep();
  assert.equal((await rpc<{ state: string }>("server_billing_operation", { p_operation_id: id })).state, "submission_uncertain");
  await h.orch.sweep();
  assert.equal(h.provider.calls.submit, 1); // never re-sent
  assert.equal((await bal(user)).generation.reserved, 15);
  const bound = await h.orch.reconcile(id);
  assert.ok(bound && ["running", "settled"].includes(bound.state));
  assert.equal((await runToEnd(h, id)).state, "settled");
  assert.equal(h.provider.jobs.size, 1);
  assert.equal((await bal(user)).generation.remaining, 91);
  await invariants();
});

test("unknown outcome: the reservation is kept, nothing is re-sent, and only an operator releases it", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const out = await h.orch.start(input(user, { durationSeconds: 15, mock: { submit: "uncertain" } }));
  assert.ok(out.ok);
  assert.equal(out.operation.state, "submission_uncertain");
  for (let i = 0; i < 3; i++) await h.orch.sweep();
  assert.equal((await h.orch.reconcile(out.operation.id))?.state, "submission_uncertain"); // not in the provider's records: still a person's call
  assert.equal(h.provider.calls.submit, 1);
  assert.equal((await bal(user)).generation.reserved, 15);
  assert.ok(h.notes.some((n) => n.includes("outcome unknown")));
  const rel = await rpc<{ ok: boolean }>("server_billing_admin_release_unsent", { p_operation_id: out.operation.id, p_actor: "admin:ops@era.test", p_reason: "Not in the provider's job list" });
  assert.equal(rel.ok, true);
  assert.equal((await bal(user)).generation.reserved, 0);
  await invariants();
});

test("busy provider: the job waits as reserved and stays the account's active job; a clear refusal releases everything", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const busy = await h.orch.start(input(user, { durationSeconds: 15, mock: { submit: "busy" } }));
  assert.ok(busy.ok);
  assert.equal(busy.operation.state, "reserved");
  const rejected = await h.orch.start(input(user, { durationSeconds: 15, mock: { submit: "reject" } }));
  assert.ok(!rejected.ok && rejected.code === "active_job"); // the busy one is still this account's active job
  await rpc("server_billing_request_stop", { p_operation_id: busy.operation.id, p_reason: "test", p_actor: "user" });
  const r2 = await h.orch.start(input(user, { durationSeconds: 15, mock: { submit: "reject" } }));
  assert.ok(r2.ok);
  assert.equal(r2.operation.state, "released");
  assert.equal((await bal(user)).generation.reserved, 0);
  await invariants();
});

test("stop mid-job: 'stopping' until the provider confirms, charges made while stopping are settled, the partial video is delivered", { skip }, async () => {
  const h = harness();
  const user = await customer(100, 20);
  const out = await h.orch.start(input(user, { durationSeconds: 40, mock: { use: 40, partial: true } }));
  assert.ok(out.ok);
  await h.orch.refresh(out.operation.id); // queued
  const stopping = await h.orch.stop(out.operation.id, "Customer pressed stop", "user");
  assert.equal(stopping?.state, "stopping");
  assert.equal((await bal(user)).generation.reserved, 40); // kept while charges are possible
  let op = await h.orch.refresh(out.operation.id); // provider still finishing a scene
  assert.equal(op?.state, "stopping");
  op = await runToEnd(h, out.operation.id);
  assert.equal(op.state, "settled");
  assert.deepEqual(op.partial_result, { key: `results/${user}/${out.operation.id}-partial.mp4`, size: 4096 });
  assert.equal(op.result, null); // a partial is never labelled as the finished video
  assert.equal((await bal(user)).generation.remaining, 80); // 20 used before it stopped
  assert.ok(h.provider.calls.cancel >= 1);
  await invariants();
});

test("a failed job without a valid partial artifact: nothing to download, the project is kept, usage still settles", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const out = await h.orch.start(input(user, { durationSeconds: 30, mock: { use: 20, outcome: "failed" } }));
  assert.ok(out.ok);
  const op = await runToEnd(h, out.operation.id);
  assert.deepEqual([op.state, op.result, op.partial_result], ["settled", null, null]);
  assert.equal((await bal(user)).generation.remaining, 90);
  await invariants();
});

test("no usage from the provider: the reservation stays held and the job waits for reconciliation", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const out = await h.orch.start(input(user, { durationSeconds: 30, mock: { noUsage: true } }));
  assert.ok(out.ok);
  const op = await runToEnd(h, out.operation.id);
  assert.equal(op.state, "reconciling");
  assert.equal((await bal(user)).generation.reserved, 30);
  // A second job is allowed (the first isn't running), but only with what's actually available.
  const next = await h.orch.start(input(user, { durationSeconds: 80 }));
  assert.ok(!next.ok && next.code === "insufficient_allowance");
  await invariants();
});

test("provider charges above the enforceable maximum: incident, account frozen, every new submission blocked", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const other = await customer();
  const out = await h.orch.start(input(user, { durationSeconds: 30, mock: { overspend: 5 } }));
  assert.ok(out.ok);
  const op = await runToEnd(h, out.operation.id);
  assert.equal(op.state, "settled");
  const b = await bal(user);
  assert.deepEqual([b.generation.remaining, b.generation.shortfall, b.frozen], [70, 5, true]);
  assert.ok(h.notes.some((n) => n.startsWith("CRITICAL")));
  const blocked = await h.orch.start(input(other, { durationSeconds: 15 }));
  assert.ok(!blocked.ok && blocked.code === "submissions_blocked");
  await invariants();
  await unblock();
});

test("usage that isn't a whole number of units is flagged, never rounded", { skip }, async () => {
  const h = harness();
  const user = await customer();
  const out = await h.orch.start(input(user, { durationSeconds: 30 }));
  assert.ok(out.ok);
  const job = h.provider.jobs.get(out.operation.provider_job_id!)!;
  const real = h.provider.status.bind(h.provider);
  h.provider.status = async (id) => {
    const s = await real(id);
    return { ...s, usage: s.usage.map((u) => (u.unit === "generation" ? { ...u, quantity: u.quantity + 0.5 } : u)) };
  };
  const op = await runToEnd(h, out.operation.id);
  assert.equal(op.state, "reconciling");
  const inc = await pool.query("select kind from billing.incidents where user_id = $1 and kind = 'non_integer_usage'", [user]);
  assert.ok(inc.rowCount! >= 1);
  assert.equal((await bal(user)).generation.reserved, 30);
  assert.ok(job);
});

test("two customers at once are each charged only their own job", { skip }, async () => {
  const h = harness();
  const [u, v] = await Promise.all([customer(), customer()]);
  const [a, b] = await Promise.all([h.orch.start(input(u, { durationSeconds: 30, mock: { use: 25 } })), h.orch.start(input(v, { durationSeconds: 30, mock: { use: 7 } }))]);
  assert.ok(a.ok && b.ok);
  await Promise.all([runToEnd(h, a.operation.id), runToEnd(h, b.operation.id)]);
  assert.equal((await bal(u)).generation.remaining, 75);
  assert.equal((await bal(v)).generation.remaining, 93);
  await invariants();
});
