import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { createHash } from "node:crypto";
import { createMockClaude, mockTranscript } from "../src/lib/claude/mock.ts";
import { TRANSCRIPT_TOKEN_BUDGET } from "../src/lib/claude/transcript.ts";
import { usageCost, worstCaseCost } from "../src/lib/claude/pricing.ts";
import { createClaudeService } from "../src/lib/claude/service.ts";
import { createSupabaseClaudeStore } from "../src/lib/claude/supabase-store.ts";

/**
 * Claude studio tests against a real, throwaway PostgreSQL with
 * supabase/migrations/20261019120000_claude_studio.sql applied (scripts/billing-test-db.sh sets one up).
 * Skipped when BILLING_TEST_DATABASE_URL is not set. Never point this at a real database.
 */

const URL = process.env.BILLING_TEST_DATABASE_URL;
const TOKEN = process.env.BILLING_TEST_TOKEN ?? "test-token";
const skip = URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";

let pool: pg.Pool;
before(async () => {
  if (!URL) return;
  pool = new pg.Pool({ connectionString: URL, max: 30 });
});
after(async () => {
  await pool?.end();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
const HAIKU = "claude-haiku-5-5", SONNET = "claude-sonnet-5-5", OPUS = "claude-opus-5-5";

async function call(fn: string, args: Record<string, unknown> = {}, token = TOKEN): Promise<J> {
  const entries = Object.entries({ p_token: token, ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v));
  return (await pool.query(sql, values)).rows[0].r;
}

/** Spend is global, so each test starts from a clean month with a $100 ceiling. */
async function resetSpend(ceiling: number | null = 100) {
  await pool.query("delete from public.claude_spend_days");
  await pool.query("delete from public.claude_spend_months");
  await pool.query("delete from public.claude_settings");
  // Queued jobs left by earlier tests would be claimed first.
  await pool.query("update public.claude_jobs set status = 'cancelled' where status = 'queued'");
  if (ceiling !== null) await call("server_claude_admin_set_ceiling", { p_value: ceiling, p_actor: "test" });
}
async function setMonthSpend(usd: number) {
  await pool.query("insert into public.claude_spend_months (month, month_spend_usd) values (date_trunc('month', (now() at time zone 'utc'))::date, $1) on conflict (month) do update set month_spend_usd = $1", [usd]);
}
async function setTodaySpend(usd: number) {
  await pool.query("insert into public.claude_spend_days (day, spend_usd) values ((now() at time zone 'utc')::date, $1) on conflict (day) do update set spend_usd = $1", [usd]);
}
async function spend() {
  const m = (await pool.query("select month_spend_usd::float m, reserved_usd::float r from public.claude_spend_months")).rows[0] ?? { m: 0, r: 0 };
  const d = (await pool.query("select spend_usd::float s, reserved_usd::float r from public.claude_spend_days")).rows[0] ?? { s: 0, r: 0 };
  return { month: m.m, monthReserved: m.r, today: d.s, todayReserved: d.r };
}
async function daysRemaining(): Promise<number> {
  return (await pool.query("select ((date_trunc('month', (now() at time zone 'utc')) + interval '1 month')::date - (now() at time zone 'utc')::date) d")).rows[0].d;
}

/** A customer with `credits` from an operator adjustment (plans are tested on their own below). */
async function newUser(credits?: number) {
  const uid = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [uid, `${uid}@test.local`]);
  if (credits) await call("server_claude_admin_adjust", { p_user_id: uid, p_delta_tenths: credits * 10, p_actor: "test", p_reason: "test credits" });
  return uid;
}
const grant = (uid: string, plan: string, ref: string, kind = "initial", from: string | null = null) =>
  call("server_claude_grant_plan", { p_user_id: uid, p_plan: plan, p_payment_ref: ref, p_actor: "test", p_kind: kind, p_from_plan: from });
const wallet = (uid: string) => call("server_claude_wallet", { p_user_id: uid });
const balance = async (uid: string) => (await call("server_claude_wallet", { p_user_id: uid })).balance_tenths as number;

function start(uid: string, o: { kind?: string; type?: string; parent?: string | null; model?: string; est?: Record<string, number>; downgrade?: boolean; byok?: boolean } = {}) {
  const model = o.model ?? SONNET;
  return call("server_claude_start_job", {
    p_user_id: uid, p_kind: o.kind ?? "other", p_job_type: o.type ?? "export", p_parent_job_id: o.parent ?? null, p_model: model,
    p_est: o.est ?? { [model]: 0.01, ...(model === OPUS ? { [SONNET]: 0.008 } : {}) }, p_allow_downgrade: o.downgrade ?? false, p_input: { prompt: "p" },
    ...(o.byok ? { p_byok: true } : {}),
  });
}
function finish(jobId: string, ok: boolean, cost = 0.005) {
  return call("server_claude_finish_job", {
    p_job_id: jobId, p_ok: ok, p_model: SONNET, p_input_tokens: 1000, p_output_tokens: 200, p_cache_creation_input_tokens: 300,
    p_cache_read_input_tokens: 4000, p_cost_usd: cost, p_cost_estimated: false, p_output: ok ? '{"title":"x"}' : null, p_error: ok ? null : "failed",
  });
}

beforeEach(async () => {
  if (URL) await resetSpend();
});

test("no ceiling set: every call is refused as high demand", { skip }, async () => {
  await resetSpend(null);
  const uid = await newUser(30);
  assert.deepEqual(await start(uid), { ok: false, code: "high_demand", reason: "ceiling_not_set" });
});

test("no free tier: a new account has no credits and is refused", { skip }, async () => {
  const uid = await newUser();
  assert.equal(await balance(uid), 0);
  const r = await start(uid);
  assert.equal(r.code, "insufficient_credits");
  assert.equal(r.needed_tenths, 10);
});

test("the five plans grant their monthly credits once per payment: Take 10, Scene 24, Sequence 64, Feature 200, Studio 540", { skip }, async () => {
  const amounts: Record<string, number> = {};
  for (const plan of ["take", "scene", "sequence", "feature", "studio"]) {
    const uid = await newUser();
    const ref = `pay_${plan}_${uid}`;
    amounts[plan] = (await grant(uid, plan, ref)).granted_tenths;
    assert.equal((await grant(uid, plan, ref)).duplicate, true);
    assert.deepEqual([(await wallet(uid)).balance_tenths, (await wallet(uid)).plan_tenths], [amounts[plan], amounts[plan]]);
  }
  assert.deepEqual(amounts, { take: 100, scene: 240, sequence: 640, feature: 2000, studio: 5400 });
  const uid = await newUser();
  for (const old of ["starter", "pro", "free"]) await assert.rejects(grant(uid, old, `pay_${old}_${uid}`), /unknown plan/);
  await assert.rejects(grant(uid, "scene", `pay_up_${uid}`, "upgrade"), /upgrades from/);
  await assert.rejects(grant(uid, "scene", `pay_k_${uid}`, "bonus"), /unknown payment kind/);
});

test("no rollover: unused plan credits expire at renewal, operator credits stay; jobs spend plan credits first", { skip }, async () => {
  const uid = await newUser(2);
  await grant(uid, "take", `pay_1_${uid}`);
  assert.deepEqual([(await wallet(uid)).balance_tenths, (await wallet(uid)).plan_tenths], [120, 100]);
  const r = await start(uid);
  await finish(r.job.id, true);
  assert.deepEqual([(await wallet(uid)).balance_tenths, (await wallet(uid)).plan_tenths], [110, 90]);
  const renewal = await grant(uid, "take", `pay_2_${uid}`, "renewal");
  assert.deepEqual([renewal.expired_tenths, renewal.granted_tenths, renewal.balance_tenths], [90, 100, 120]);
  assert.equal((await grant(uid, "take", `pay_2_${uid}`, "renewal")).duplicate, true);
  assert.deepEqual([(await wallet(uid)).balance_tenths, (await wallet(uid)).plan_tenths], [120, 100]);
  // A failed job's refund goes back to plan credits, so it expires like them.
  const f = await start(uid);
  await finish(f.job.id, false);
  assert.deepEqual([(await wallet(uid)).balance_tenths, (await wallet(uid)).plan_tenths], [120, 100]);
});

test("an upgrade grants only the difference; a refund revokes what its payment granted, once", { skip }, async () => {
  const uid = await newUser();
  await grant(uid, "scene", `pay_1_${uid}`);
  const up = await grant(uid, "sequence", `pay_up_${uid}`, "upgrade", "scene");
  assert.deepEqual([up.granted_tenths, up.balance_tenths], [400, 640]);
  assert.equal((await grant(uid, "take", `pay_down_${uid}`, "upgrade", "scene")).granted_tenths, 0);
  const revoke = (ref: string) => call("server_claude_revoke_payment", { p_payment_ref: ref, p_actor: "test", p_reason: "refunded" });
  const r = await revoke(`pay_up_${uid}`);
  assert.deepEqual([r.revoked_tenths, r.shortfall_tenths, r.balance_tenths], [400, 0, 240]);
  assert.equal((await revoke(`pay_up_${uid}`)).duplicate, true);
  assert.equal((await revoke("pay_never_granted")).granted, false);
  // Credits already spent can't be taken back: the rest is reported as a shortfall.
  for (let i = 0; i < 5; i++) await finish((await start(uid)).job.id, true);
  const r2 = await revoke(`pay_1_${uid}`);
  assert.deepEqual([r2.revoked_tenths, r2.shortfall_tenths, r2.balance_tenths], [190, 50, 0]);
  assert.deepEqual([(await wallet(uid)).balance_tenths, (await wallet(uid)).plan_tenths], [0, 0]);
});

test("the database's plan credits match the plan catalogue", { skip }, async () => {
  const { plans } = await import("../src/content/plans.ts");
  for (const p of plans) {
    const v = (await pool.query("select claude.plan_tenths($1) t", [p.id])).rows[0].t;
    assert.equal(v, (p.credits ?? 0) * 10, p.id);
  }
});

test("an export reserves its worst case, then records the real cost and one usage row", { skip }, async () => {
  const uid = await newUser(5);
  const r = await start(uid, { kind: "caption_only", model: HAIKU, est: { [HAIKU]: 0.02 } });
  assert.equal(r.ok, true);
  assert.equal(r.job.status, "running");
  assert.equal(r.job.credits_tenths, 10);
  assert.equal(r.balance_tenths, 40);
  assert.deepEqual(await spend(), { month: 0, monthReserved: 0.02, today: 0, todayReserved: 0.02 });
  const f = await finish(r.job.id, true, 0.0042);
  assert.equal(f.job.status, "succeeded");
  assert.deepEqual(await spend(), { month: 0.0042, monthReserved: 0, today: 0.0042, todayReserved: 0 });
  const u = (await pool.query("select model, input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens, cost_usd::float c, outcome from public.claude_usage where job_id = $1", [r.job.id])).rows;
  assert.deepEqual(u, [{ model: SONNET, input_tokens: 1000, output_tokens: 200, cache_creation_input_tokens: 300, cache_read_input_tokens: 4000, c: 0.0042, outcome: "succeeded" }]);
  // Finishing twice changes nothing.
  assert.equal((await finish(r.job.id, true, 9)).already, true);
  assert.equal((await spend()).month, 0.0042);
});

test("a failed job refunds its credits once and still logs what it cost", { skip }, async () => {
  const uid = await newUser(5);
  const r = await start(uid);
  assert.equal(await balance(uid), 40);
  await finish(r.job.id, false, 0.003);
  assert.equal(await balance(uid), 50);
  const job = await call("server_claude_job", { p_job_id: r.job.id, p_user_id: uid });
  assert.equal(job.status, "failed");
  assert.equal(job.refunded, true);
  assert.equal((await spend()).month, 0.003);
  const refunds = (await pool.query("select count(*)::int n from public.claude_credit_ledger where job_id = $1 and entry = 'refund'", [r.job.id])).rows[0].n;
  assert.equal(refunds, 1);
});

test("Opus exports cost 1.5 credits", { skip }, async () => {
  const uid = await newUser(5);
  const r = await start(uid, { kind: "full_motion", model: OPUS });
  assert.equal(r.job.model, OPUS);
  assert.equal(r.job.credits_tenths, 15);
  assert.equal(r.balance_tenths, 35);
});

test("reference-video analysis costs 0.5 credits", { skip }, async () => {
  const uid = await newUser(5);
  const r = await start(uid, { type: "analysis" });
  assert.equal(r.job.credits_tenths, 5);
});

test("revisions: two free per export, then 0.5 each; never on Opus; only the owner's finished export", { skip }, async () => {
  const uid = await newUser(5);
  const exp = await start(uid);
  await assert.rejects(start(uid, { type: "revision", parent: exp.job.id }).then((r) => { if (!r.ok) throw new Error(r.reason); }), /not finished/);
  await finish(exp.job.id, true);
  const charges = [];
  for (let i = 0; i < 4; i++) {
    const r = await start(uid, { type: "revision", parent: exp.job.id });
    charges.push(r.job.credits_tenths);
    await finish(r.job.id, true);
  }
  assert.deepEqual(charges, [0, 0, 5, 5]);
  await assert.rejects(start(uid, { type: "revision", parent: exp.job.id, model: OPUS }), /revisions run on Sonnet or Haiku/);
  const stranger = await newUser(5);
  assert.equal((await start(stranger, { type: "revision", parent: exp.job.id })).code, "invalid_parent");
});

test("daily export limits follow the plan: no plan 3, Take 3, Scene 5, Sequence 10, Feature 25, Studio 60 (failed ones don't count)", { skip }, async () => {
  const limits: Record<string, number> = {};
  for (const plan of [null, "take", "scene", "sequence", "feature", "studio"]) {
    const uid = await newUser(plan ? 0 : 5);
    if (plan) await grant(uid, plan, `pay_cap_${plan}_${uid}`);
    limits[plan ?? "none"] = (await wallet(uid)).export_limit;
  }
  assert.deepEqual(limits, { none: 3, take: 3, scene: 5, sequence: 10, feature: 25, studio: 60 });

  const uid = await newUser(30);
  const failed = await start(uid);
  await finish(failed.job.id, false);
  for (let i = 0; i < 3; i++) {
    const r = await start(uid);
    assert.equal(r.ok, true, `export ${i + 1}`);
    await finish(r.job.id, true);
  }
  assert.deepEqual(await start(uid), { ok: false, code: "daily_export_limit", reason: "daily export limit reached", limit: 3 });
  assert.equal((await wallet(uid)).exports_today, 3);
  // Revisions and analyses aren't exports.
  assert.equal((await start(uid, { type: "analysis" })).ok, true);
  // A Scene subscription at the billing layer lifts the limit to 5 (it wins over older grants).
  await pool.query("insert into billing.accounts (user_id) values ($1) on conflict do nothing", [uid]);
  await pool.query(
    "insert into billing.subscriptions (provider, provider_subscription_id, user_id, plan_id, status, provider_updated_at) values ('mock', $1, $2, 'scene', 'active', now())",
    [`sub_cap_${uid}`, uid],
  );
  assert.equal((await wallet(uid)).export_limit, 5);
  assert.equal((await start(uid)).ok, true);
});

test("BYOK: only on Sequence and up with a saved key; 0 credits, no governor, no daily limit", { skip }, async () => {
  const save = (uid: string) => call("server_claude_byok_save", { p_user_id: uid, p_ciphertext: "v1." + "A".repeat(60), p_hint: "abcd" });
  const scene = await newUser();
  await grant(scene, "scene", `pay_b1_${scene}`);
  assert.equal((await save(scene)).code, "plan_required");
  assert.equal((await start(scene, { byok: true })).code, "byok_unavailable");

  const uid = await newUser();
  await grant(uid, "sequence", `pay_b2_${uid}`);
  assert.equal((await start(uid, { byok: true })).code, "byok_unavailable"); // no key saved yet
  assert.deepEqual(await save(uid), { ok: true, hint: "abcd" });
  assert.deepEqual((await wallet(uid)).byok, { allowed: true, saved: true, hint: "abcd" });
  assert.equal((await call("server_claude_byok_get", { p_user_id: uid })).usable, true);

  // Era's governor is stopped (no ceiling): Era-paid jobs are refused, BYOK jobs still run, for free.
  await resetSpend(null);
  assert.equal((await start(uid)).code, "high_demand");
  const before = await spend();
  for (let i = 0; i < 12; i++) {
    const r = await start(uid, { kind: "hybrid", model: OPUS, byok: true });
    assert.equal(r.ok, true, `byok export ${i + 1}`);
    assert.deepEqual([r.job.status, r.job.model, r.job.credits_tenths, r.job.byok], ["running", OPUS, 0, true]);
    await finish(r.job.id, i % 2 === 0, 0.2);
  }
  assert.equal(await balance(uid), 640); // nothing charged
  assert.deepEqual(await spend(), before); // nothing reserved or counted against Era's month or day
  assert.equal((await wallet(uid)).exports_today, 0);
  const usage = await pool.query("select count(*)::int n from public.claude_usage u join public.claude_jobs j on j.id = u.job_id where j.user_id = $1 and j.byok", [uid]);
  assert.equal(usage.rows[0].n, 12); // still recorded
  // Revisions of a BYOK export are free too, even past the 2 free ones.
  await resetSpend();
  const exp = await start(uid, { byok: true });
  await finish(exp.job.id, true);
  for (let i = 0; i < 3; i++) {
    const r = await start(uid, { type: "revision", parent: exp.job.id, byok: true });
    assert.equal(r.job.credits_tenths, 0);
    await finish(r.job.id, true);
  }
  assert.equal(await balance(uid), 640);

  // Deleting the key, or a plan that no longer includes it, stops BYOK.
  await call("server_claude_byok_delete", { p_user_id: uid });
  assert.equal(await call("server_claude_byok_get", { p_user_id: uid }), null);
  assert.equal((await start(uid, { byok: true })).code, "byok_unavailable");
  // The key table is not readable by the browser roles.
  await assert.rejects(pool.query("set role anon; select * from public.claude_byok_keys"), /permission denied/);
  await pool.query("reset role");
});

test("studio projects charge the same credits: 1 a video, 1.5 for heavy motion; unlimited accounts aren't charged", { skip }, async () => {
  const create = (uid: string, ref: string, tenths: number) =>
    call("server_create_project", {
      p_user_id: uid, p_ref: ref, p_mode: "edit", p_title: "t", p_prompt: "p", p_look_id: null, p_aspect: "9:16",
      p_duration: 600, p_brief: null, p_files: [], p_credits: tenths,
    });
  const uid = await newUser();
  await grant(uid, "take", `pay_s_${uid}`);
  const ref = (n: number) => `ERA-T${uid.slice(0, 6).toUpperCase()}${n}`;
  const a = await create(uid, ref(1), 15);
  assert.deepEqual([a.ok, a.charged_tenths, a.balance_tenths], [true, 15, 85]);
  assert.deepEqual([(await wallet(uid)).balance_tenths, (await wallet(uid)).plan_tenths], [85, 85]);
  const p = await pool.query("select credits, credits_tenths from public.projects where ref = $1", [ref(1)]);
  assert.deepEqual(p.rows[0], { credits: 0, credits_tenths: 15 });
  const row = await pool.query("select entry, delta_tenths::int d, project_ref from public.claude_credit_ledger where user_id = $1 and entry = 'project'", [uid]);
  assert.deepEqual(row.rows, [{ entry: "project", d: -15, project_ref: ref(1) }]);
  // Not enough credits: refused, nothing created.
  const poor = await newUser(1);
  assert.deepEqual(await create(poor, ref(2), 15), { ok: false, error: "insufficient_credits", balance_tenths: 10, required_tenths: 15 });
  assert.equal((await pool.query("select count(*)::int n from public.projects where ref = $1", [ref(2)])).rows[0].n, 0);
  // An unlimited (admin) account makes projects without being charged.
  const admin = await newUser();
  await pool.query("update public.profiles set unlimited = true where id = $1", [admin]);
  const free = await create(admin, ref(3), 15);
  assert.deepEqual([free.ok, free.charged_tenths, free.balance_tenths], [true, 0, null]);
  // The customer's history lists both kinds of entries.
  const h = await call("server_claude_history", { p_user_id: uid, p_limit: 10 });
  assert.deepEqual(h.map((e: { entry: string }) => e.entry), ["project", "grant"]);
});

test("at 70% of the ceiling: LOW_BALANCE_MODE queues Opus jobs, or runs them on Sonnet when allowed", { skip }, async () => {
  await setMonthSpend(70);
  const uid = await newUser(30);
  const queued = await start(uid, { kind: "hybrid", model: OPUS });
  assert.equal(queued.job.status, "queued");
  assert.equal(queued.job.low_balance, true);
  assert.equal(queued.job.queued_reason, "low_balance");
  assert.equal(queued.job.credits_tenths, 15, "credits are held while it waits");
  assert.equal((await spend()).monthReserved, 0, "a queued job reserves no spend");
  const down = await start(uid, { kind: "hybrid", model: OPUS, downgrade: true });
  assert.equal(down.job.status, "running");
  assert.equal(down.job.model, SONNET);
  assert.equal(down.job.routed_model, OPUS);
  assert.equal(down.job.credits_tenths, 10);
  assert.equal(Number(down.job.est_cost_usd), 0.008, "reserves the Sonnet estimate");
  // Non-Opus jobs run as normal.
  assert.equal((await start(uid, { kind: "caption_only", model: HAIKU, est: { [HAIKU]: 0.001 } })).job.status, "running");
  const gov = await call("server_claude_governor");
  assert.equal(gov.mode, "low_balance");
});

test("queued jobs start once the month is back under 70%, and can be cancelled with a refund", { skip }, async () => {
  await setMonthSpend(80);
  const uid = await newUser(30);
  const a = await start(uid, { kind: "full_motion", model: OPUS });
  const b = await start(uid, { kind: "full_motion", model: OPUS });
  assert.deepEqual(await call("server_claude_claim_queued", { p_limit: 5 }), [], "nothing starts in low-balance mode");
  await call("server_claude_admin_set_ceiling", { p_value: 1000, p_actor: "test" });
  const claimed = await call("server_claude_claim_queued", { p_limit: 1 });
  assert.equal(claimed.length, 1);
  assert.equal(claimed[0].id, a.job.id);
  assert.equal(claimed[0].status, "running");
  assert.equal((await spend()).monthReserved, 0.01);
  const before = await balance(uid);
  const c = await call("server_claude_admin_cancel_job", { p_job_id: b.job.id, p_actor: "test", p_reason: "customer asked" });
  assert.equal(c.job.status, "cancelled");
  assert.equal(await balance(uid), before + 15);
});

test("at 100% of the ceiling, or when a call would pass it, every call is refused", { skip }, async () => {
  const uid = await newUser(30);
  await setMonthSpend(100);
  assert.deepEqual(await start(uid), { ok: false, code: "high_demand", reason: "ceiling_reached" });
  assert.equal((await call("server_claude_governor")).mode, "stopped");
  await resetSpend(100);
  await setMonthSpend(99.995);
  assert.equal((await start(uid, { est: { [SONNET]: 0.01 } })).reason, "ceiling_reached");
});

test("daily cap = (ceiling − month spend) ÷ days left × 1.5", { skip }, async () => {
  const uid = await newUser(30);
  await setMonthSpend(40);
  const days = await daysRemaining();
  const cap = ((100 - 40) / days) * 1.5;
  const gov = await call("server_claude_governor");
  assert.equal(gov.days_remaining, days);
  assert.ok(Math.abs(Number(gov.daily_cap_usd) - cap) < 1e-6);
  await setTodaySpend(cap - 0.005);
  assert.deepEqual(await start(uid, { est: { [SONNET]: 0.01 } }), { ok: false, code: "high_demand", reason: "daily_cap" });
  assert.equal((await start(uid, { est: { [SONNET]: 0.004 } })).ok, true);
});

test("concurrent requests can't jointly pass today's cap", { skip }, async () => {
  await resetSpend(1);
  const days = await daysRemaining();
  const cap = (1 / days) * 1.5;
  const users = await Promise.all(Array.from({ length: 12 }, () => newUser(30)));
  const est = Math.min(cap / 4, 0.02);
  const results = await Promise.all(users.map((u) => start(u, { est: { [SONNET]: est } })));
  const admitted = results.filter((r) => r.ok).length;
  const s = await spend();
  assert.ok(s.todayReserved <= cap + 1e-9, `reserved ${s.todayReserved} under cap ${cap}`);
  const fit = Math.floor(cap / est + 1e-9);
  assert.ok(admitted <= fit && admitted >= Math.min(12, fit) - 1, `admitted ${admitted} of ${fit} that fit`);
});

test("the ledger and usage log are append-only; clients can't read the tables; the token is required", { skip }, async () => {
  const uid = await newUser(5);
  await assert.rejects(pool.query("update public.claude_credit_ledger set delta_tenths = 999 where user_id = $1", [uid]), /append-only/);
  await assert.rejects(pool.query("delete from public.claude_credit_ledger where user_id = $1", [uid]), /append-only/);
  await assert.rejects(call("server_claude_wallet", { p_user_id: uid }, "wrong"), /forbidden/);
  const client = await pool.connect();
  try {
    await client.query("set role anon");
    for (const t of ["claude_usage", "claude_settings", "claude_wallets", "claude_jobs", "claude_credit_ledger", "claude_spend_months"]) {
      await assert.rejects(client.query(`select * from public.${t}`), /permission denied/, t);
    }
    await assert.rejects(client.query("select claude.ceiling()"), /permission denied/);
  } finally {
    await client.query("reset role");
    client.release();
  }
});

test("admin: ceiling must be positive; adjustments never take a balance below zero", { skip }, async () => {
  await assert.rejects(call("server_claude_admin_set_ceiling", { p_value: 0, p_actor: "test" }), /between 0 and 1,000,000/);
  const uid = await newUser();
  await call("server_claude_admin_adjust", { p_user_id: uid, p_delta_tenths: 15, p_actor: "test", p_reason: "goodwill" });
  assert.equal(await balance(uid), 15);
  await assert.rejects(call("server_claude_admin_adjust", { p_user_id: uid, p_delta_tenths: -16, p_actor: "test", p_reason: "oops" }), /insufficient credits/);
  const o = await call("server_claude_admin_overview", { p_limit: 10 });
  assert.equal(o.governor.ceiling_usd, 100);
  assert.ok(Array.isArray(o.recent) && Array.isArray(o.open) && Array.isArray(o.by_model));
});

test("end to end: the service, the mock Claude and the real database functions agree", { skip }, async () => {
  const store = createSupabaseClaudeStore(<T,>(fn: string, args: Record<string, unknown>) => call(fn, args) as Promise<T>);
  const service = createClaudeService({ store, client: createMockClaude() });
  const uid = await newUser(5);
  const transcript = Array.from({ length: 200 }, (_, i) => `${(i * 0.4).toFixed(2)} word${i}`).join(" ");
  const exp = await service.submit({ userId: uid, kind: "caption_only", type: "export", prompt: "Vu Blue captions, fast pace", transcript });
  assert.ok(exp.ok, JSON.stringify(exp));
  assert.equal(exp.job.status, "succeeded");
  assert.equal(exp.job.model, HAIKU);
  const rev = await service.submit({ userId: uid, kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "make captions yellow" });
  assert.ok(rev.ok && rev.job.status === "succeeded");
  assert.equal(rev.job.credits_tenths, 0);
  const rows = (await pool.query("select u.model, input_tokens, output_tokens, cache_creation_input_tokens w, cache_read_input_tokens r, u.cost_usd::float c from public.claude_usage u join public.claude_jobs j on j.id = u.job_id where j.user_id = $1 order by u.id", [uid])).rows;
  assert.equal(rows.length, 2);
  assert.ok(rows[0].w > 0, "the export writes the cache");
  assert.ok(rows[1].r > 0, "the revision reads the cached system prompt, skills and transcript");
  for (const r of rows) assert.equal(r.c, usageCost(HAIKU, { input_tokens: r.input_tokens, output_tokens: r.output_tokens, cache_creation_input_tokens: r.w, cache_read_input_tokens: r.r }));
  const s = await spend();
  assert.equal(s.monthReserved, 0);
  assert.ok(Math.abs(s.month - rows.reduce((n, r) => n + r.c, 0)) < 1e-9);
  assert.equal(await balance(uid), 40);
  const failed = await service.submit({ userId: uid, kind: "other", type: "export", prompt: "[mock:refusal]" });
  assert.ok(failed.ok && failed.job.status === "failed" && failed.job.refunded);
  assert.equal(await balance(uid), 40);
});

test("footage: transcribed in the sandbox first, stored on the job, then the Claude call uses it; failures refund", { skip }, async () => {
  const store = createSupabaseClaudeStore(<T,>(fn: string, args: Record<string, unknown>) => call(fn, args) as Promise<T>);
  const started: { jobId: string; token: string }[] = [];
  const service = createClaudeService({
    store, client: createMockClaude(),
    transcriber: async (job, token) => (started.push({ jobId: job.id, token }), { sandbox: `transcribe-${job.id}` }),
  });
  const uid = await newUser(5);
  const media = { key: `uploads/${uid}/2026-10-19/abcd-talk.mp4`, name: "talk.mp4" };
  const exp = await service.submit({ userId: uid, kind: "caption_only", type: "export", prompt: "Vu Blue captions", media });
  assert.ok(exp.ok, JSON.stringify(exp));
  assert.deepEqual([exp.job.status, exp.job.transcript_status, exp.job.credits_tenths], ["running", "pending", 10]);
  assert.ok(Number(exp.job.est_cost_usd) >= worstCaseCost(HAIKU, TRANSCRIPT_TOKEN_BUDGET, 0), "the reservation covers the longest transcript allowed");
  assert.equal(await balance(uid), 40);
  const { token } = started[0];
  const hash = createHash("sha256").update(token).digest("hex");
  // The sandbox may fetch this job's footage with its token, and nothing else.
  assert.deepEqual(await call("server_claude_transcript_media", { p_job_id: exp.job.id, p_token_hash: hash }), { user_id: uid, key: media.key });
  assert.equal(await call("server_claude_transcript_media", { p_job_id: exp.job.id, p_token_hash: "0".repeat(64) }), null);
  assert.equal((await pool.query("select transcript_sandbox from public.claude_jobs where id = $1", [exp.job.id])).rows[0].transcript_sandbox, `transcribe-${exp.job.id}`);
  // A wrong token is ignored; the right one completes the job.
  const transcript = mockTranscript();
  assert.equal(await service.completeTranscript(exp.job.id, "x".repeat(43), { ok: true, transcript }), null);
  const done = await service.completeTranscript(exp.job.id, token, { ok: true, transcript });
  assert.equal(done?.job.status, "succeeded");
  assert.equal(done?.sandbox, `transcribe-${exp.job.id}`);
  const row = (await pool.query("select transcript, transcript_status, transcript_token_hash, input->>'transcript' t from public.claude_jobs where id = $1", [exp.job.id])).rows[0];
  assert.deepEqual([row.transcript_status, row.transcript_token_hash, row.transcript.language, row.transcript.segments[0].words.length], ["done", null, "en", 12]);
  assert.match(row.t, /^Language: en .*\n\[0\.00–4\.80\] This@0\.00 is@0\.40/);
  assert.deepEqual(await call("server_claude_job_transcript", { p_job_id: exp.job.id, p_user_id: uid }), row.transcript);
  assert.equal(await call("server_claude_job_transcript", { p_job_id: exp.job.id, p_user_id: (await newUser()) }), null);
  // The token works once, and the media link is closed.
  assert.equal(await service.completeTranscript(exp.job.id, token, { ok: true, transcript }), null);
  assert.equal(await call("server_claude_transcript_media", { p_job_id: exp.job.id, p_token_hash: hash }), null);
  // Revisions reuse the transcript without transcribing again.
  const rev = await service.submit({ userId: uid, kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "bigger captions" });
  assert.ok(rev.ok && rev.job.status === "succeeded");
  assert.equal(started.length, 1);

  // A failed transcription fails the job and refunds it; Claude is never called.
  const bad = await service.submit({ userId: uid, kind: "hybrid", type: "export", prompt: "pop-ups", media });
  assert.ok(bad.ok && bad.job.transcript_status === "pending");
  assert.equal(await balance(uid), 30, "a hybrid export of unknown length runs on Sonnet: 1 credit");
  const failed = await service.completeTranscript(bad.job.id, started[1].token, { ok: false, error: "The footage has no audio track to transcribe." });
  assert.deepEqual([failed?.job.status, failed?.job.refunded, failed?.job.transcript_status], ["failed", true, "failed"]);
  assert.match(failed?.job.error ?? "", /no audio track.*refunded/);
  assert.equal(await balance(uid), 40);
  const usage = await pool.query("select count(*)::int n from public.claude_usage where job_id = $1", [bad.job.id]);
  assert.equal(usage.rows[0].n, 1);
  assert.equal(Number((await pool.query("select cost_usd from public.claude_usage where job_id = $1", [bad.job.id])).rows[0].cost_usd), 0);

  // A sandbox that can't start fails the job straight away, refunded.
  const broken = createClaudeService({ store, client: createMockClaude(), transcriber: async () => { throw new Error("no sandbox"); } });
  const r = await broken.submit({ userId: uid, kind: "caption_only", type: "export", prompt: "captions", media });
  assert.ok(r.ok && r.job.status === "failed" && r.job.refunded);
  assert.equal(await balance(uid), 40);
  assert.equal((await spend()).monthReserved, 0);
  // Only an export with footage can wait for a transcript.
  await assert.rejects(call("server_claude_transcript_begin", { p_job_id: rev.job.id, p_token_hash: "a".repeat(64) }), /only a running export with footage/);
  const plain = await start(uid);
  await assert.rejects(call("server_claude_transcript_begin", { p_job_id: plain.job.id, p_token_hash: "a".repeat(64) }), /only a running export with footage/);
});

test("chat: the thread is the export and its revisions (owner only); the chat list shows exports newest first", { skip }, async () => {
  const uid = await newUser(30);
  const exp = await start(uid);
  await finish(exp.job.id, true);
  const rev = await start(uid, { type: "revision", parent: exp.job.id });
  await finish(rev.job.id, true);
  const thread = await call("server_claude_thread", { p_user_id: uid, p_export_id: exp.job.id });
  assert.deepEqual(thread.map((j: J) => [j.id, j.job_type]), [[exp.job.id, "export"], [rev.job.id, "revision"]]);
  assert.equal(await call("server_claude_thread", { p_user_id: uid, p_export_id: rev.job.id }), null, "a revision isn't a chat");
  const stranger = await newUser();
  assert.equal(await call("server_claude_thread", { p_user_id: stranger, p_export_id: exp.job.id }), null);
  const second = await start(uid);
  const chats = await call("server_claude_chats", { p_user_id: uid, p_limit: 10 });
  assert.deepEqual(chats.map((c: J) => c.id), [second.job.id, exp.job.id]);
  assert.equal(chats[0].title, "p");
  assert.deepEqual(await call("server_claude_chats", { p_user_id: stranger, p_limit: 10 }), []);
});

test("an Idempotency-Key repeats the same job: nothing more is started or charged, even under high demand", { skip }, async () => {
  const uid = await newUser(5);
  const args = (key: string) => ({
    p_user_id: uid, p_kind: "other", p_job_type: "export", p_parent_job_id: null, p_model: SONNET,
    p_est: { [SONNET]: 0.01 }, p_allow_downgrade: false, p_input: { prompt: "p" }, p_client_request_id: key,
  });
  const first = await call("server_claude_start_job", args("key-abcdef12"));
  assert.equal(first.ok, true);
  const again = await call("server_claude_start_job", args("key-abcdef12"));
  assert.equal(again.duplicate, true);
  assert.equal(again.job.id, first.job.id);
  assert.equal(await balance(uid), 40, "charged once");
  await setMonthSpend(100);
  const during = await call("server_claude_start_job", args("key-abcdef12"));
  assert.equal(during.job.id, first.job.id, "a retry during high demand still finds its job");
  assert.equal((await call("server_claude_start_job", args("key-other-123"))).code, "high_demand");
  // The same key from another customer is a different job.
  const other = await newUser(5);
  const theirs = await call("server_claude_start_job", { ...args("key-abcdef12"), p_user_id: other });
  await resetSpend();
  assert.notEqual(theirs.job?.id, first.job.id);
  await assert.rejects(call("server_claude_start_job", args("bad key!")), /invalid request id/);
});
