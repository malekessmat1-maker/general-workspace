import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { billingSpendingDecision, cappedRiskConfig, spendingDecision, withMargin } from "../src/lib/billing/capabilities.ts";
import { publicOperation } from "../src/lib/billing/chat-public.ts";
import { createMotionvidBillable, exportQuartersFor } from "../src/lib/billing/motionvid-billable.ts";
import { createOrchestrator } from "../src/lib/billing/orchestrator.ts";
import type { Rpc } from "../src/lib/billing/rpc.ts";

/**
 * Motionvid under the owner-approved capped-risk policy: its own estimate plus a
 * 50% margin is set aside, the real cost is charged (never more than the set-aside
 * amount), overruns are flagged and pause new jobs, a daily limit covers every
 * customer, and Motionvid's balance is cross-checked. Every Motionvid reply here
 * comes from a SCRIPTED FAKE (no network, no real Motionvid, no real credits).
 */

const ENV = { MOTIONVID_CAPPED_RISK: "on", MOTIONVID_DAILY_CREDIT_LIMIT: "1000000", MOTIONVID_SAFETY_MARGIN_PERCENT: "50" };
const REQ = (o: Partial<{ output: "motion" | "graphic"; durationSeconds: number }> = {}) => ({
  prompt: "A 15-second explainer on compound interest",
  options: { output: o.output ?? "motion", aspect: "9:16", durationSeconds: o.durationSeconds ?? 15 },
  references: [],
});

// ── Policy and units (no database) ─────────────────────────────────────────

test("capped risk is off unless switched on with a daily limit; the margin is at most 50%", () => {
  assert.deepEqual(cappedRiskConfig({}).on, false);
  assert.equal(cappedRiskConfig({ MOTIONVID_CAPPED_RISK: "on" }).on, false); // no daily limit
  assert.equal(cappedRiskConfig({ MOTIONVID_CAPPED_RISK: "on", MOTIONVID_DAILY_CREDIT_LIMIT: "0" }).on, false);
  assert.deepEqual(cappedRiskConfig({ MOTIONVID_CAPPED_RISK: "on", MOTIONVID_DAILY_CREDIT_LIMIT: "500" }), { on: true, marginPercent: 50, dailyLimit: 500 });
  assert.equal(cappedRiskConfig({ ...ENV, MOTIONVID_SAFETY_MARGIN_PERCENT: "60" }).on, false);
  assert.deepEqual(cappedRiskConfig({ ...ENV, MOTIONVID_SAFETY_MARGIN_PERCENT: "20" }), { on: true, marginPercent: 20, dailyLimit: 1000000 });
  assert.deepEqual([withMargin(14, 50), withMargin(7, 50), withMargin(5, 50), withMargin(3, 0)], [21, 11, 8, 3]);
});

test("only the billing engine can use capped risk; the old fixed-price path never opens Motionvid", () => {
  for (const op of ["generate", "revise", "render"] as const) assert.equal(spendingDecision("motionvid", op).ok, false); // old path, any settings
  assert.equal(billingSpendingDecision("motionvid", "generate", {}).ok, false);
  const on = billingSpendingDecision("motionvid", "generate", ENV);
  assert.equal(on.ok && on.control.kind, "estimate_margin");
  assert.equal(billingSpendingDecision("motionvid", "revise", ENV).ok, true);
  assert.equal(billingSpendingDecision("motionvid", "render", ENV).ok, false); // re-export stays off
});

test("Motionvid adapter: floors before sending, the estimate from its reply, the real cost and length when it completes", async () => {
  const mv = fakeMotionvid();
  const p = createMotionvidBillable({ apiKey: "test", marginPercent: 50, imageUrl: (r) => `https://era.test/${r.key}`, baseUrl: "https://mv.test", fetch: mv.fetch });
  assert.deepEqual(p.maxCost("generate", REQ()), { generation: 11, export: 0 }); // 7 to start a multi-scene job, +50%
  assert.deepEqual(p.maxCost("generate", REQ({ output: "graphic", durationSeconds: 5 })), { generation: 8, export: 0 }); // flat 5, +50%
  assert.equal(p.maxCost("render", REQ()), null);
  mv.next({ estimate: 14, exportMinutes: 0.5, cost: 12, seconds: [10, 5] });
  const sent = await p.submit("generate", REQ(), { generation: 11, export: 0 }, "k1");
  assert.deepEqual([sent.estimate, sent.providerBalance], [{ generation: 14, export: 2 }, 1000]);
  assert.equal((await p.status(sent.providerJobId, REQ())).state, "running");
  const done = await p.status(sent.providerJobId, REQ());
  assert.deepEqual(done.usage.map((u) => [u.unit, u.quantity, u.final]), [["generation", 12, true], ["export", 1, true]]);
  assert.equal(done.providerBalance, 988);
  assert.deepEqual([exportQuartersFor(15, "1080p"), exportQuartersFor(16, "1080p"), exportQuartersFor(60, "4K"), exportQuartersFor(0, "1080p")], [1, 2, 8, 0]);
  await p.cancel!(sent.providerJobId); // already completed: Motionvid answers 409 not_cancelable, which is fine
});

test("chat wording: out of credits, paused for today, and the real charge", () => {
  const op = (o: Record<string, unknown>) =>
    ({ id: "00000000-0000-4000-8000-000000000001", state: "settled", kind: "generate", stop_code: null, result: null, partial_result: null, request: REQ(),
       created_at: "2026-10-15T10:00:00Z", terminal_at: null, terminal_status: "completed", reservations: [{ unit: "generation", amount: 21, consumed: 12, released: 9, status: "settled" }], ...o }) as never;
  const ready = publicOperation(op({ result: { key: "results/u/x.mp4", size: 10 } }), 1);
  assert.deepEqual([ready.phase, ready.hasFile, ready.cost], ["ready", true, { setAside: 21, charged: 12 }]);
  assert.match(ready.detail, /charged 12 credits/);
  const refused = publicOperation(op({ state: "released", stop_code: "out_of_credits", reservations: [] }), 1);
  assert.deepEqual([refused.label, refused.active], ["Out of credits", false]);
  const stopped = publicOperation(op({ terminal_status: "canceled", stop_code: "out_of_credits", reservations: [{ unit: "generation", amount: 11, consumed: 0, released: 11, status: "settled" }] }), 1);
  assert.equal(stopped.label, "Stopped: out of credits");
  assert.match(stopped.detail, /Nothing was charged/);
  assert.equal(publicOperation(op({ state: "stopping", stop_code: "out_of_credits" }), 1).active, true);
  assert.equal(publicOperation(op({ state: "released", stop_code: "daily_limit", reservations: [] }), 1).label, "Paused for today");
});

// ── End to end against the ledger (needs the test database) ───────────────

type Script = { estimate?: number | null; exportMinutes?: number; cost?: number | null; seconds?: number[]; fail?: boolean };
/** A scripted stand-in for Motionvid's documented API. Balance moves only by reported costs, unless a test moves it. */
function fakeMotionvid() {
  let n = 0;
  let balance = 1000;
  const queue: Script[] = [];
  const jobs = new Map<string, Script & { polls: number; canceled: boolean; charged: boolean }>();
  const calls: string[] = [];
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const fakeFetch = (async (url: string, init?: { method?: string }) => {
    const path = new URL(url).pathname;
    const method = init?.method ?? "GET";
    calls.push(`${method} ${path}`);
    const create = method === "POST" && (path === "/v1/videos" || path.endsWith("/edit"));
    if (create) {
      const s = queue.shift() ?? {};
      const id = `vj_${++n}_${randomUUID().slice(0, 6)}`;
      jobs.set(id, { ...s, polls: 0, canceled: false, charged: false });
      return json(202, {
        id,
        status: "queued",
        ...(s.estimate === null ? {} : { estimated_credits: s.estimate ?? 10 }),
        estimated_export_minutes: s.exportMinutes ?? 0.5,
        credits_remaining: balance,
      });
    }
    const id = path.split("/")[3];
    const job = jobs.get(id);
    if (!job) return json(404, { error: { code: "not_found" } });
    if (method === "POST" && path.endsWith("/cancel")) {
      if (job.charged || job.fail) return json(409, { error: { code: "not_cancelable" } });
      job.canceled = true;
      return json(200, { id, status: "canceling" });
    }
    job.polls++;
    if (job.canceled) return json(200, { id, status: "canceled" });
    if (job.polls < 2) return json(200, { id, status: "processing", phase: "generating" });
    if (job.fail) return json(200, { id, status: "failed" });
    if (!job.charged) {
      balance -= job.cost ?? 0;
      job.charged = true;
    }
    return json(200, {
      id,
      status: "completed",
      ...(job.cost === null ? {} : { credits_cost: job.cost ?? 0 }),
      credits_remaining: balance,
      download_url: "https://cdn.mv.test/video.mp4",
      scenes: (job.seconds ?? [15]).map((d, i) => ({ id: `s${i}`, title: "Scene", duration_seconds: d })),
    });
  }) as unknown as typeof globalThis.fetch;
  return {
    fetch: fakeFetch,
    calls,
    next: (s: Script) => queue.push(s),
    /** Something outside Era (a hidden charge) moves Motionvid's balance. */
    spend: (credits: number) => void (balance -= credits),
  };
}

const DB_URL = process.env.BILLING_TEST_DATABASE_URL;
const skip = DB_URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";
let pool: pg.Pool;
const rpc: Rpc = async (fn, args) => {
  const entries = Object.entries({ p_token: "test-token", ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]: [string, unknown]) => (v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v));
  return (await pool.query(sql, values)).rows[0].r;
};
const unblock = () => rpc("server_billing_admin_set_controls", { p_blocked: false, p_reason: "tests", p_actor: "test:setup" });
before(async () => {
  if (!DB_URL) return;
  pool = new pg.Pool({ connectionString: DB_URL, max: 10 });
  await unblock();
});
after(async () => {
  await pool?.end();
});

function harness(env: Record<string, string> = ENV) {
  const mv = fakeMotionvid();
  const notes: string[] = [];
  const provider = createMotionvidBillable({ apiKey: "test", marginPercent: Number(env.MOTIONVID_SAFETY_MARGIN_PERCENT ?? 50), imageUrl: (r) => `https://era.test/${r.key}`, baseUrl: "https://mv.test", fetch: mv.fetch });
  const orch = createOrchestrator({
    rpc,
    providers: { motionvid: provider },
    spending: (p, op) => billingSpendingDecision(p, op, env),
    saveArtifact: async () => 4096,
    notify: async (s) => void notes.push(s),
  });
  return { orch, mv, notes };
}
async function customer(credits: number, exportQuarters = 20) {
  const user = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [user, `${user}@test.local`]);
  if (credits) await rpc("server_billing_admin_adjust", { p_user_id: user, p_unit: "generation", p_amount: credits, p_actor: "test", p_reason: "test allowance" });
  if (exportQuarters) await rpc("server_billing_admin_adjust", { p_user_id: user, p_unit: "export", p_amount: exportQuarters, p_actor: "test", p_reason: "test allowance" });
  return user;
}
const bal = (user: string) => rpc<{ generation: { remaining: number; reserved: number; available: number; shortfall: number }; export: { remaining: number }; frozen: boolean }>("server_billing_summary", { p_user_id: user });
const start = (h: ReturnType<typeof harness>, user: string, extra: Record<string, unknown> = {}) =>
  h.orch.start({ userId: user, clientRequestId: `req_${randomUUID().slice(0, 12)}`, projectRef: null, parentOperationId: null, kind: "generate", provider: "motionvid", request: REQ(), ...extra });
async function runToEnd(h: ReturnType<typeof harness>, id: string) {
  let op = null;
  for (let i = 0; i < 6; i++) {
    op = await h.orch.refresh(id);
    if (op && ["settled", "reconciling", "released"].includes(op.state)) break;
  }
  return op!;
}
const incidents = async (opId: string) => (await pool.query("select kind, severity, blocks_account from billing.incidents where operation_id = $1 order by created_at", [opId])).rows;
const invariants = async () => assert.deepEqual(await rpc("server_billing_check_invariants", {}), []);

test("the estimate plus 50% is set aside when Motionvid replies; the real cost is charged and the rest released; the balance cross-check matches", { skip }, async () => {
  const h = harness();
  const user = await customer(100);
  h.mv.next({ estimate: 14, exportMinutes: 0.5, cost: 12, seconds: [15] });
  const out = await start(h, user);
  assert.equal(out.ok, true);
  const id = out.ok ? out.operation.id : "";
  const held = await bal(user);
  assert.equal(held.generation.reserved, 21); // 14 + 50%
  const op = await runToEnd(h, id);
  assert.equal(op.state, "settled");
  const after = await bal(user);
  assert.deepEqual([after.generation.remaining, after.generation.reserved, after.export.remaining], [88, 0, 19]); // charged 12 credits and 1 quarter-minute
  const check = (await pool.query("select kind, expected, observed, difference from billing.provider_checks where operation_id = $1", [id])).rows;
  assert.deepEqual(check, [{ kind: "job", expected: "12", observed: "12", difference: "0" }]);
  await invariants();
});

test("too few credits even to start: refused before anything is sent to Motionvid", { skip }, async () => {
  const h = harness();
  const user = await customer(10); // a multi-scene job needs 11 set aside to start
  const out = await start(h, user);
  assert.deepEqual(!out.ok && out.code === "insufficient_allowance" && out.generation, { available: 10, required: 11 });
  assert.equal(h.mv.calls.length, 0);
});

test("out of credits for the estimate: the queued job is cancelled at once, nothing is charged, and the chat is told", { skip }, async () => {
  const h = harness();
  const user = await customer(20);
  h.mv.next({ estimate: 30, cost: 0 }); // needs 45 set aside; the customer has 20
  const out = await start(h, user);
  assert.equal(out.ok, true);
  const id = out.ok ? out.operation.id : "";
  assert.ok(h.mv.calls.some((c) => c.startsWith("POST") && c.endsWith("/cancel")), "cancelled at Motionvid straight away");
  const op = await runToEnd(h, id);
  assert.deepEqual([op.state, op.stop_code], ["settled", "out_of_credits"]);
  const b = await bal(user);
  assert.deepEqual([b.generation.remaining, b.generation.reserved, b.generation.available], [20, 0, 20]);
  const shown = publicOperation(op as never, 1);
  assert.equal(shown.label, "Stopped: out of credits");
  assert.deepEqual((await incidents(id)).map((i) => i.kind), ["unreported_provider_usage"]); // only the floor was ever set aside
  await invariants();
});

test("a job that costs more than was set aside: the customer pays only that, the overrun is flagged and new jobs pause; the account stays open", { skip }, async () => {
  const h = harness();
  const user = await customer(100);
  h.mv.next({ estimate: 10, cost: 22 }); // 15 set aside, 22 charged by Motionvid
  const out = await start(h, user);
  const id = out.ok ? out.operation.id : "";
  await runToEnd(h, id);
  const b = await bal(user);
  assert.deepEqual([b.generation.remaining, b.generation.shortfall, b.frozen], [85, 0, false]);
  const row = (await pool.query("select overrun_generation from billing.operations where id = $1", [id])).rows[0];
  assert.equal(row.overrun_generation, "7");
  assert.deepEqual(await incidents(id), [{ kind: "cost_overrun", severity: "critical", blocks_account: false }]);
  const controls = await rpc<{ submissions_blocked: boolean }>("server_billing_status", {});
  assert.equal(controls.submissions_blocked, true);
  assert.ok(h.notes.some((n) => n.includes("cost more than was set aside")));
  const next = await start(h, await customer(100));
  assert.equal(!next.ok && next.code, "submissions_blocked");
  await unblock();
  await invariants();
});

test("a failed job: Motionvid reports no cost, so the customer is charged nothing and it's flagged for the cross-check", { skip }, async () => {
  const h = harness();
  const user = await customer(50);
  h.mv.next({ estimate: 10, fail: true });
  const out = await start(h, user);
  const id = out.ok ? out.operation.id : "";
  const op = await runToEnd(h, id);
  assert.equal(op.state, "settled");
  assert.equal((await bal(user)).generation.remaining, 50);
  assert.ok((await incidents(id)).some((i) => i.kind === "unreported_provider_usage"));
  await invariants();
});

test("gap cross-check: Motionvid's balance dropping between jobs (a cost Era never saw) is flagged", { skip }, async () => {
  const h = harness();
  const user = await customer(100);
  h.mv.next({ estimate: 6, cost: 5 });
  const a = await start(h, user);
  await runToEnd(h, a.ok ? a.operation.id : "");
  h.mv.spend(9); // e.g. a failed job's hidden cost, or use outside Era
  h.mv.next({ estimate: 6, cost: 5 });
  const b = await start(h, user);
  const id = b.ok ? b.operation.id : "";
  const gap = (await pool.query("select expected, observed, difference from billing.provider_checks where operation_id = $1 and kind = 'gap'", [id])).rows;
  assert.deepEqual(gap, [{ expected: "0", observed: "9", difference: "9" }]);
  assert.ok((await incidents(id)).some((i) => i.kind === "provider_usage_mismatch"));
  await runToEnd(h, id);
  await invariants();
});

test("daily limit across all customers: a job that would pass it is refused, or cancelled once its estimate is known; nothing is charged", { skip }, async () => {
  const today = await rpc<{ committed: number }>("server_billing_provider_today", { p_provider: "motionvid" });
  const committed = Number(today.committed);
  // Room for the 11-credit floor but not for 10 + 50% = 15.
  const h = harness({ ...ENV, MOTIONVID_DAILY_CREDIT_LIMIT: String(committed + 14) });
  const user = await customer(100);
  h.mv.next({ estimate: 10, cost: 10 });
  const out = await start(h, user);
  const id = out.ok ? out.operation.id : "";
  assert.ok(h.mv.calls.some((c) => c.endsWith("/cancel")));
  const op = await runToEnd(h, id);
  assert.deepEqual([op.state, op.stop_code], ["settled", "daily_limit"]);
  assert.equal((await bal(user)).generation.remaining, 100);
  assert.ok(h.notes.some((n) => n.startsWith("Daily spending limit reached")));
  // No room even for the floor: refused before sending.
  const h2 = harness({ ...ENV, MOTIONVID_DAILY_CREDIT_LIMIT: String(committed + 5) });
  const refused = await start(h2, await customer(100));
  assert.equal(!refused.ok && refused.code, "daily_limit");
  assert.equal(h2.mv.calls.length, 0);
  await invariants();
});

test("an edit: the estimate from Motionvid's reply, or what the original cost when the reply has none", { skip }, async () => {
  const h = harness();
  const user = await customer(100);
  h.mv.next({ estimate: 14, cost: 12 });
  const first = await start(h, user);
  const firstOp = await runToEnd(h, first.ok ? first.operation.id : "");
  h.mv.next({ estimate: null, cost: 4 }); // the edit's reply carries no estimate
  const edit = await h.orch.start({
    userId: user,
    clientRequestId: `req_${randomUUID().slice(0, 12)}`,
    projectRef: null,
    parentOperationId: firstOp.id,
    kind: "revise",
    provider: "motionvid",
    request: { ...REQ(), parentProviderJobId: firstOp.provider_job_id, parentUsedGeneration: 12 },
  });
  assert.equal(edit.ok, true);
  const id = edit.ok ? edit.operation.id : "";
  assert.equal((await bal(user)).generation.reserved, 18); // the original's 12 + 50%
  assert.ok(h.mv.calls.some((c) => c === `POST /v1/videos/${firstOp.provider_job_id}/edit`));
  await runToEnd(h, id);
  assert.equal((await bal(user)).generation.remaining, 84); // 12 + 4
  await invariants();
});

test("a new chat's project is created together with its first job, and only if the job opens", { skip }, async () => {
  const h = harness();
  const poor = await customer(3);
  const ref1 = `ERA-${randomUUID().slice(0, 6).toUpperCase()}`;
  const refused = await start(h, poor, { projectRef: ref1, newProject: { title: "Video · t", prompt: "p", aspect: "9:16", duration_seconds: 15 } });
  assert.equal(refused.ok, false);
  assert.equal((await pool.query("select count(*)::int as n from public.projects where ref = $1", [ref1])).rows[0].n, 0);
  const user = await customer(100);
  const ref2 = `ERA-${randomUUID().slice(0, 6).toUpperCase()}`;
  h.mv.next({ estimate: 6, cost: 5 });
  const ok = await start(h, user, { projectRef: ref2, newProject: { title: "Video · t", prompt: "p", aspect: "9:16", duration_seconds: 15 } });
  assert.equal(ok.ok && ok.operation.project_ref, ref2);
  const ops = await rpc<unknown[]>("server_billing_project_operations", { p_user_id: user, p_project_ref: ref2 });
  assert.equal(ops.length, 1);
  const chats = await rpc<{ ref: string }[]>("server_billing_chat_projects", { p_user_id: user, p_limit: 10 });
  assert.deepEqual(chats.map((c) => c.ref), [ref2]);
  await runToEnd(h, ok.ok ? ok.operation.id : "");
  await invariants();
});
