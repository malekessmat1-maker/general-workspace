import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, test } from "vitest";
import { plans } from "../src/content/plans.ts";
import { ceiling, fund, idOf, job, newUser, rpc, setup, SONNET } from "./test.helpers";

/**
 * Credits and spending limits on Convex: the checks of tests/claude-db.test.ts and tests/epoch-db.test.ts that until now ran only on the
 * Postgres migrations (governor, credits and jobs tests here cover the others). Nothing is contacted and no money moves.
 */

let t = setup();
let call = rpc(t);
beforeEach(async () => {
  t = setup();
  call = rpc(t);
  await ceiling(t, 100);
});

const grant = (uid: string, plan: string, ref: string, kind = "initial", from: string | null = null) =>
  call("server_claude_grant_plan", { p_user_id: uid, p_plan: plan, p_payment_ref: ref, p_actor: "test", p_kind: kind, p_from_plan: from });
const wallet = async (uid: string) => {
  const w = await call("server_claude_wallet", { p_user_id: uid });
  return [w.balance_tenths, w.plan_tenths];
};
const start = (uid: string, est = 0.01) => call("server_claude_start_job", job(uid, { p_est: { [SONNET]: est }, p_kind: "other" }));
const finish = (id: string, ok: boolean) =>
  call("server_claude_finish_job", {
    p_job_id: id, p_ok: ok, p_model: SONNET, p_input_tokens: 1000, p_output_tokens: 200, p_cache_creation_input_tokens: 0, p_cache_read_input_tokens: 0, p_cost_usd: 0.005,
    p_cost_estimated: false, p_output: ok ? '{"title":"x"}' : null, p_error: ok ? null : "failed",
  });

test("every plan grants exactly the credits the catalogue sells, once per payment; unknown plans and kinds are refused", async () => {
  for (const p of plans) {
    const uid = await newUser(t);
    assert.equal((await grant(uid, p.id, `pay_${p.id}`)).granted_tenths, (p.credits ?? 0) * 10, p.id);
    assert.equal((await grant(uid, p.id, `pay_${p.id}`)).duplicate, true);
    assert.deepEqual(await wallet(uid), [(p.credits ?? 0) * 10, (p.credits ?? 0) * 10]);
  }
  const uid = await newUser(t);
  for (const old of ["starter", "pro", "free"]) await assert.rejects(grant(uid, old, `pay_${old}`), /unknown plan/);
  await assert.rejects(grant(uid, "scene", "pay_up", "upgrade"), /upgrades from/);
  await assert.rejects(grant(uid, "scene", "pay_k", "bonus"), /unknown payment kind/);
  assert.deepEqual(await wallet(uid), [0, 0]);
});

test("no rollover: unused plan credits expire at renewal, operator credits stay, a failed job gives plan credits back", async () => {
  const uid = await newUser(t);
  await fund(t, uid, 20);
  await grant(uid, "take", "pay_1");
  assert.deepEqual(await wallet(uid), [120, 100]);
  await finish((await start(uid)).job.id, true);
  assert.deepEqual(await wallet(uid), [110, 90]);
  const renewal = await grant(uid, "take", "pay_2", "renewal");
  assert.deepEqual([renewal.expired_tenths, renewal.granted_tenths, renewal.balance_tenths], [90, 100, 120]);
  assert.equal((await grant(uid, "take", "pay_2", "renewal")).duplicate, true);
  await finish((await start(uid)).job.id, false);
  assert.deepEqual(await wallet(uid), [120, 100]);
});

test("an upgrade grants only the difference; a refund takes back what its payment granted, once, and reports what was spent", async () => {
  const uid = await newUser(t);
  await grant(uid, "scene", "pay_1");
  const up = await grant(uid, "sequence", "pay_up", "upgrade", "scene");
  assert.deepEqual([up.granted_tenths, up.balance_tenths], [400, 640]);
  assert.equal((await grant(uid, "take", "pay_down", "upgrade", "scene")).granted_tenths, 0);
  const revoke = (ref: string) => call("server_claude_revoke_payment", { p_payment_ref: ref, p_actor: "test", p_reason: "refunded" });
  const r = await revoke("pay_up");
  assert.deepEqual([r.revoked_tenths, r.shortfall_tenths, r.balance_tenths], [400, 0, 240]);
  assert.equal((await revoke("pay_up")).duplicate, true);
  assert.equal((await revoke("pay_never_granted")).granted, false);
  for (let i = 0; i < 5; i++) await finish((await start(uid)).job.id, true);
  const spent = await revoke("pay_1");
  assert.deepEqual([spent.revoked_tenths, spent.shortfall_tenths, spent.balance_tenths], [190, 50, 0]);
  assert.deepEqual(await wallet(uid), [0, 0]);
});

test("the day's limit is what is left of the month, spread over its days, times 1.5, and many customers together never pass it", async () => {
  await ceiling(t, 1);
  const gov = await call("server_claude_governor");
  const cap = (1 / gov.days_remaining) * 1.5;
  assert.ok(Math.abs(Number(gov.daily_cap_usd) - cap) < 1e-6, `${gov.daily_cap_usd} is not ${cap}`);
  const users = await Promise.all(Array.from({ length: 12 }, () => newUser(t)));
  for (const u of users) await fund(t, u, 300);
  const est = Math.min(cap / 4, 0.02);
  const results = await Promise.all(users.map((u) => start(u, est)));
  const admitted = results.filter((r) => r.ok).length, fit = Math.min(12, Math.floor(Math.min(cap, 1) / est + 1e-9));
  assert.ok(admitted <= fit && admitted >= fit - 1, `admitted ${admitted} of ${fit} that fit`);
  for (const [i, u] of users.entries()) assert.deepEqual(await wallet(u), [results[i].ok ? 290 : 300, 0], "a refused request costs nothing");
});

test("operators: a limit has to be positive, an adjustment never takes a balance below zero", async () => {
  await assert.rejects(call("server_claude_admin_set_ceiling", { p_value: 0, p_actor: "test" }), /between 0 and 1,000,000/);
  const uid = await newUser(t);
  await fund(t, uid, 15);
  await assert.rejects(fund(t, uid, -16), /insufficient credits/);
  assert.deepEqual(await wallet(uid), [15, 0]);
});

const gen = (uid: string, o: Record<string, unknown> = {}) =>
  call("server_epoch_gen_start", { p_user_id: uid, p_kind: "dub", p_source_job_id: null, p_voice_id: null, p_params: {}, p_credits: 12, p_client_request_id: null, ...o });

test("voice and dub jobs: too few credits costs nothing, an unlimited account pays nothing, another customer's job can be neither read nor used", async () => {
  const poor = await newUser(t);
  await fund(t, poor, 10);
  assert.deepEqual(await gen(poor), { ok: false, error: "insufficient_credits", balance_tenths: 10, required_tenths: 12 });
  assert.deepEqual(await wallet(poor), [10, 0]);
  const admin = await newUser(t, { unlimited: true });
  assert.equal((await gen(admin)).job.credits_tenths, 0);

  const alice = await newUser(t), bob = await newUser(t);
  for (const u of [alice, bob]) await fund(t, u, 50);
  const j = await gen(alice);
  assert.equal(await call("server_epoch_gen_get", { p_user_id: bob, p_id: j.job.id }), null);
  assert.deepEqual(await call("server_epoch_gen_list", { p_user_id: bob, p_source_job_id: null, p_kind: null }), []);
  const source = (await start(alice)).job.id;
  await finish(source, true);
  assert.deepEqual(await gen(bob, { p_source_job_id: source }), { ok: false, error: "not_found" });
  assert.deepEqual(await wallet(bob), [50, 0]);
});

test("a message about a failed voice job pays back once; one that names another customer changes nothing", async () => {
  const alice = await newUser(t), bob = await newUser(t);
  for (const u of [alice, bob]) await fund(t, u, 50);
  const j = await gen(alice);
  await call("server_epoch_gen_submitted", { p_id: j.job.id, p_epoch_job_id: "dub_1" });
  const tell = (id: string, status: string, user?: string) =>
    call("server_epoch_gen_event", { p_event_id: id, p_type: "job.failed", p_epoch_job_id: "dub_1", p_status: status, p_result: null, p_error: "x", p_progress: null, ...(user ? { p_user_id: user } : {}) });
  const forged = `evt_${randomUUID()}`, real = `evt_${randomUUID()}`;
  assert.deepEqual(await tell(forged, "failed", bob), { duplicate: false, matched: false, mismatch: true });
  assert.deepEqual([await wallet(alice), await wallet(bob)], [[38, 0], [50, 0]]);
  assert.deepEqual(await tell(real, "failed", alice), { duplicate: false, matched: true });
  assert.deepEqual(await tell(real, "failed", alice), { duplicate: true, matched: false });
  await tell(`evt_${randomUUID()}`, "succeeded", alice);
  assert.equal((await wallet(alice))[0], 50);
  const user = await idOf(t, alice);
  const entries = await t.run(async (ctx) => (await ctx.db.query("claude_credit_ledger").collect()).filter((l) => l.user_id === user).map((l) => l.entry));
  assert.deepEqual(entries.slice(1), ["epoch", "epoch_refund"]);
});

test("a failed job gives back the kind of credits it was paid with: permanent ones stay permanent, plan credits still expire", async () => {
  for (const [kind, fail] of [
    ["job", async (uid: string) => finish((await start(uid)).job.id, false)],
    ["voice", async (uid: string) => call("server_epoch_gen_finish", { p_id: (await gen(uid, { p_credits: 10 })).job.id, p_status: "failed", p_result: null, p_error: "x" })],
  ] as const) {
    const permanent = await newUser(t);
    await fund(t, permanent, 50);
    await fail(permanent);
    assert.deepEqual(await wallet(permanent), [50, 0], kind);
    const both = await newUser(t);
    await fund(t, both, 50);
    await grant(both, "take", `pay_1_${kind}`);
    await call("server_claude_admin_adjust", { p_user_id: both, p_delta_tenths: -145, p_actor: "test", p_reason: "nearly empty" });
    await fund(t, both, 20);
    assert.deepEqual(await wallet(both), [25, 5], kind);
    await fail(both); // 10: five from the plan, five permanent
    assert.deepEqual(await wallet(both), [25, 5], kind);
    assert.equal((await grant(both, "take", `pay_2_${kind}`, "renewal")).expired_tenths, 5, kind);
    assert.deepEqual(await wallet(both), [120, 100], kind);
  }
});
