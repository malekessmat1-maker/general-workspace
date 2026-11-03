import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

/**
 * The Epoch features migration (supabase/migrations/20261027180000_epoch_features.sql) against a real, throwaway
 * PostgreSQL (scripts/billing-test-db.sh sets one up). Skipped when BILLING_TEST_DATABASE_URL is not set.
 * Never point this at a real database: it creates and charges test users.
 */

const URL = process.env.BILLING_TEST_DATABASE_URL;
const TOKEN = process.env.BILLING_TEST_TOKEN ?? "test-token";
const skip = URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";

let pool: pg.Pool;
before(() => {
  if (URL) pool = new pg.Pool({ connectionString: URL, max: 10 });
});
after(async () => {
  await pool?.end();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;

async function call(fn: string, args: Record<string, unknown> = {}, token = TOKEN): Promise<J> {
  const entries = Object.entries({ p_token: token, ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]) => (v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v));
  return (await pool.query(sql, values)).rows[0].r;
}

async function newUser(credits = 0, unlimited = false) {
  const uid = randomUUID();
  await pool.query("insert into public.profiles (id, email, unlimited) values ($1, $2, $3)", [uid, `${uid}@test.local`, unlimited]);
  if (credits) await call("server_claude_admin_adjust", { p_user_id: uid, p_delta_tenths: credits * 10, p_actor: "test", p_reason: "test credits" });
  return uid;
}
const balance = async (uid: string) => Number((await call("server_claude_wallet", { p_user_id: uid })).balance_tenths);
const ledger = async (uid: string) => (await pool.query("select entry, delta_tenths, epoch_job_id from public.claude_credit_ledger where user_id = $1 and entry like 'epoch%' order by id", [uid])).rows;
const start = (uid: string, over: Record<string, unknown> = {}) =>
  call("server_epoch_gen_start", { p_user_id: uid, p_kind: "dub", p_credits: 12, p_params: { language: "es" }, p_source_job_id: null, p_voice_id: 3, p_client_request_id: null, ...over });

test("every function needs the server token", { skip }, async () => {
  const uid = await newUser();
  await assert.rejects(call("server_epoch_user", { p_user_id: uid }, "wrong"), /forbidden/);
  await assert.rejects(call("server_epoch_gen_get", { p_user_id: uid, p_id: randomUUID() }, "wrong"), /forbidden/);
  await assert.rejects(call("server_epoch_gen_event", { p_event_id: "evt_x", p_type: "job.failed", p_epoch_job_id: null, p_status: null, p_result: null, p_error: null, p_progress: null }, "wrong"), /forbidden/);
  // and the tables can't be read by clients at all
  const { rows } = await pool.query("select relrowsecurity from pg_class where relname in ('epoch_jobs', 'epoch_webhook_events')");
  assert.deepEqual(rows.map((r) => r.relrowsecurity), [true, true]);
});

test("feature override: null follows the default, [] is none, unknown names are refused", { skip }, async () => {
  const uid = await newUser();
  assert.deepEqual(await call("server_epoch_user", { p_user_id: uid }), { mode: null, features: null });
  await call("server_epoch_set_features", { p_user_id: uid, p_features: ["voice", "dub", "voice"] });
  assert.deepEqual((await call("server_epoch_user", { p_user_id: uid })).features, ["dub", "voice"]);
  await call("server_epoch_set_features", { p_user_id: uid, p_features: [] });
  assert.deepEqual((await call("server_epoch_user", { p_user_id: uid })).features, []);
  await call("server_epoch_set_features", { p_user_id: uid, p_features: null });
  assert.equal((await call("server_epoch_user", { p_user_id: uid })).features, null);
  await assert.rejects(call("server_epoch_set_features", { p_user_id: uid, p_features: ["teleport"] }), /invalid feature/);
  await assert.rejects(call("server_epoch_set_features", { p_user_id: randomUUID(), p_features: null }), /user not found/);
});

test("a job is charged on the shared wallet and refunded once when it fails", { skip }, async () => {
  const uid = await newUser(5);
  const r = await start(uid);
  assert.equal(r.ok, true);
  assert.equal(r.job.status, "preparing");
  assert.equal(await balance(uid), 38);
  await call("server_epoch_gen_submitted", { p_id: r.job.id, p_epoch_job_id: `dub_${r.job.id.slice(0, 8)}` });
  const failed = await call("server_epoch_gen_finish", { p_id: r.job.id, p_status: "failed", p_result: null, p_error: "lip sync failed" });
  assert.equal(failed.status, "failed");
  assert.equal(failed.refunded, true);
  assert.equal(await balance(uid), 50);
  // finishing again (a webhook and a poll racing) changes nothing
  await call("server_epoch_gen_finish", { p_id: r.job.id, p_status: "failed", p_result: null, p_error: "again" });
  await call("server_epoch_gen_finish", { p_id: r.job.id, p_status: "succeeded", p_result: { asset_id: "as_1" }, p_error: null });
  assert.equal(await balance(uid), 50);
  assert.deepEqual((await ledger(uid)).map((l) => [l.entry, Number(l.delta_tenths)]), [["epoch", -12], ["epoch_refund", 12]]);
  // a success is never refunded
  const ok = await start(uid);
  await call("server_epoch_gen_finish", { p_id: ok.job.id, p_status: "succeeded", p_result: { asset_id: "as_2" }, p_error: null });
  await call("server_epoch_gen_finish", { p_id: ok.job.id, p_status: "failed", p_result: null, p_error: "late" });
  assert.equal(await balance(uid), 38);
  assert.equal((await call("server_epoch_gen_get", { p_user_id: uid, p_id: ok.job.id })).status, "succeeded");
});

test("short of credits is refused with nothing charged; unlimited accounts pay nothing; free jobs need no credits", { skip }, async () => {
  const poor = await newUser(1);
  const r = await start(poor, { p_credits: 12 });
  assert.deepEqual(r, { ok: false, error: "insufficient_credits", balance_tenths: 10, required_tenths: 12 });
  assert.equal(await balance(poor), 10);
  assert.equal((await pool.query("select count(*)::int as n from public.epoch_jobs where user_id = $1", [poor])).rows[0].n, 0);
  const free = await start(poor, { p_kind: "voice", p_credits: 0 });
  assert.equal(free.ok, true);
  assert.equal(await balance(poor), 10);

  const admin = await newUser(0, true);
  const a = await start(admin, { p_credits: 12 });
  assert.equal(a.ok, true);
  assert.equal(a.job.credits_tenths, 0);
  assert.deepEqual(await ledger(admin), []);
});

test("a request id returns the same job without charging twice", { skip }, async () => {
  const uid = await newUser(5);
  const a = await start(uid, { p_client_request_id: "req_abcdefgh" });
  const b = await start(uid, { p_client_request_id: "req_abcdefgh" });
  assert.equal(b.duplicate, true);
  assert.equal(b.job.id, a.job.id);
  assert.equal(await balance(uid), 38);
});

test("one customer can't read, list or start from another's jobs", { skip }, async () => {
  const alice = await newUser(5);
  const bob = await newUser(5);
  const j = await start(alice);
  assert.equal(await call("server_epoch_gen_get", { p_user_id: bob, p_id: j.job.id }), null);
  assert.deepEqual(await call("server_epoch_gen_list", { p_user_id: bob, p_source_job_id: null, p_kind: null }), []);
  assert.equal((await call("server_epoch_gen_list", { p_user_id: alice, p_source_job_id: null, p_kind: "dub" })).length, 1);
  // a VIVI job of Alice's can't be the source of Bob's dub
  const job = (await pool.query(
    `insert into public.claude_jobs (user_id, kind, job_type, routed_model, model, status, credits_tenths, est_cost_usd, input)
     values ($1, 'caption_only', 'export', 'claude-haiku-5-5', 'claude-haiku-5-5', 'succeeded', 0, 0, '{"prompt":"x"}') returning id`, [alice])).rows[0].id;
  assert.deepEqual(await start(bob, { p_source_job_id: job }), { ok: false, error: "not_found" });
  assert.equal(await balance(bob), 50);
  assert.equal((await start(alice, { p_source_job_id: job })).ok, true);
});

test("webhook events: applied once per event id, in the same transaction as the update", { skip }, async () => {
  const uid = await newUser(5);
  const j = await start(uid);
  const epochId = `dub_${randomUUID().slice(0, 12)}`;
  await call("server_epoch_gen_submitted", { p_id: j.job.id, p_epoch_job_id: epochId });
  const ev = (id: string, status: string | null) =>
    call("server_epoch_gen_event", { p_event_id: id, p_type: status === "failed" ? "job.failed" : "dub.succeeded", p_epoch_job_id: epochId, p_status: status, p_result: { asset_id: "as_9" }, p_error: "x", p_progress: 1 });
  const first = `evt_${randomUUID()}`;
  assert.deepEqual(await ev(first, "failed"), { duplicate: false, matched: true });
  assert.deepEqual(await ev(first, "failed"), { duplicate: true, matched: false });
  assert.equal(await balance(uid), 50, "refunded exactly once");
  // a different event for a job that's already final changes nothing
  assert.deepEqual(await ev(`evt_${randomUUID()}`, "succeeded"), { duplicate: false, matched: true });
  assert.equal((await call("server_epoch_gen_get", { p_user_id: uid, p_id: j.job.id })).status, "failed");
  // the event's user_id is only a cross-check: Bob's id on Alice's job applies nothing
  const bob = await newUser(5);
  const j2 = await start(uid);
  const epoch2 = `dub_${randomUUID().slice(0, 12)}`;
  await call("server_epoch_gen_submitted", { p_id: j2.job.id, p_epoch_job_id: epoch2 });
  const forged = await call("server_epoch_gen_event", { p_event_id: `evt_${randomUUID()}`, p_type: "job.failed", p_epoch_job_id: epoch2, p_status: "failed", p_result: null, p_error: "x", p_progress: null, p_user_id: bob });
  assert.deepEqual(forged, { duplicate: false, matched: false, mismatch: true });
  assert.equal((await call("server_epoch_gen_get", { p_user_id: uid, p_id: j2.job.id })).status, "running");
  assert.equal(await balance(uid), 38, "no refund from a mismatched event");
  assert.equal(await balance(bob), 50);
  assert.deepEqual(await call("server_epoch_gen_event", { p_event_id: `evt_${randomUUID()}`, p_type: "dub.succeeded", p_epoch_job_id: epoch2, p_status: "succeeded", p_result: { asset_id: "as_2" }, p_error: null, p_progress: 1, p_user_id: uid }),
                   { duplicate: false, matched: true }); // prettier-ignore
  // events about jobs Era didn't start are recorded and ignored
  assert.deepEqual(await call("server_epoch_gen_event", { p_event_id: `evt_${randomUUID()}`, p_type: "job.succeeded", p_epoch_job_id: "other_job", p_status: "succeeded", p_result: null, p_error: null, p_progress: 1 }),
                   { duplicate: false, matched: false }); // prettier-ignore
});

test("credit history lists Epoch charges and refunds", { skip }, async () => {
  const uid = await newUser(5);
  const j = await start(uid);
  await call("server_epoch_gen_finish", { p_id: j.job.id, p_status: "failed", p_result: null, p_error: "x" });
  const h = await call("server_claude_history", { p_user_id: uid, p_limit: 10 });
  assert.deepEqual(h.slice(0, 2).map((r: J) => [r.entry, r.epoch_job_id]), [["epoch_refund", j.job.id], ["epoch", j.job.id]]);
});
