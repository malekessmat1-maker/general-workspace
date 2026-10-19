import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { createRenderService, hashRenderToken } from "../src/lib/render/service.ts";
import { buildRenderSpec, parsePlan } from "../src/lib/render/spec.ts";
import { createSupabaseRenderStore, sweepRenders } from "../src/lib/render/supabase-store.ts";

/**
 * Render functions (supabase/migrations/20261022120000_claude_renders.sql) against a real, throwaway
 * PostgreSQL (scripts/billing-test-db.sh sets one up). Skipped when BILLING_TEST_DATABASE_URL is not set.
 */

const DB_URL = process.env.BILLING_TEST_DATABASE_URL;
const TOKEN = process.env.BILLING_TEST_TOKEN ?? "test-token";
const skip = DB_URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";

let pool: pg.Pool;
before(async () => {
  if (!DB_URL) return;
  pool = new pg.Pool({ connectionString: DB_URL, max: 30 });
});
after(async () => {
  await pool?.end();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
async function call(fn: string, args: Record<string, unknown> = {}, token = TOKEN): Promise<J> {
  const entries = Object.entries({ p_token: token, ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v));
  return (await pool.query(sql, values)).rows[0].r;
}
const rpc = <T,>(fn: string, args: Record<string, unknown>) => call(fn, args) as Promise<T>;

const planText = readFileSync(new URL("./fixtures/plan-full-motion-16x9.json", import.meta.url), "utf8");
const plan = (() => {
  const p = parsePlan(planText);
  if (!p.ok) throw new Error(p.reason);
  return p.plan;
})();
const spec = buildRenderSpec({ plan, kind: "full_motion", aspect: "16:9", hasFootage: true, sourceDuration: 57.86 });
const hash = (s: string) => hashRenderToken(s);

async function newUser() {
  const uid = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [uid, `${uid}@test.local`]);
  return uid;
}
/** A finished export (or revision) with a plan, as the Claude pipeline leaves it. */
async function planJob(uid: string, o: { status?: string; parent?: string | null; output?: string | null } = {}) {
  const id = randomUUID();
  await pool.query(
    `insert into public.claude_jobs (id, user_id, kind, job_type, parent_job_id, routed_model, model, status, credits_tenths, est_cost_usd, input, output)
     values ($1, $2, 'full_motion', $3, $4, 'claude-sonnet-5-5', 'claude-sonnet-5-5', $5, 15, 0, $6, $7)`,
    [id, uid, o.parent ? "revision" : "export", o.parent ?? null, o.status ?? "succeeded",
      JSON.stringify({ kind: "full_motion", type: "export", prompt: "x\n\nFormat: 16:9", media: { key: `uploads/${uid}/a.mov` } }),
      o.output === undefined ? planText : o.output],
  );
  return id;
}
const begin = (uid: string, jobId: string, exportId: string, token = randomUUID() + randomUUID()) =>
  call("server_claude_render_begin", { p_user_id: uid, p_plan_job_id: jobId, p_export_id: exportId, p_media_key: `uploads/${uid}/a.mov`, p_aspect: "16:9", p_spec: spec, p_token_hash: hash(token) });
const finish = (id: string, token: string, o: { ok?: boolean; key?: string | null; error?: string; mock?: boolean } = {}) =>
  call("server_claude_render_finish", { p_render_id: id, p_token_hash: hash(token), p_ok: o.ok ?? true, p_mock: o.mock ?? false, p_output_key: o.key ?? null,
    p_output_bytes: 1000, p_duration: 42.03, p_error: o.error ?? null });
async function clearActive() {
  await pool.query("update public.claude_renders set status = 'failed', token_hash = null where status in ('queued', 'rendering')");
  await pool.query("delete from public.claude_settings where key = 'RENDER_MAX_ACTIVE'");
}

test("begin is idempotent: concurrent clicks start one render; a live or finished render is returned", { skip }, async () => {
  await clearActive();
  const uid = await newUser();
  const exp = await planJob(uid);
  const results = await Promise.all(Array.from({ length: 6 }, () => begin(uid, exp, exp)));
  assert.equal(results.filter((r) => r.ok && r.started).length, 1);
  assert.equal(new Set(results.map((r) => r.render.id)).size, 1);
  const again = await begin(uid, exp, exp);
  assert.equal(again.started, false);
  assert.equal(again.render.status, "queued");
  assert.equal(again.render.attempt, 1);
  assert.equal(again.render.token_hash, undefined); // never returned
});

test("only a finished plan of the customer's own export; footage must be theirs; the token is required", { skip }, async () => {
  await clearActive();
  const uid = await newUser();
  const other = await newUser();
  const exp = await planJob(uid);
  assert.equal((await begin(other, exp, exp)).code, "not_found");
  const running = await planJob(uid, { status: "failed", output: null });
  assert.equal((await begin(uid, running, running)).code, "not_ready");
  const rev = await planJob(uid, { parent: exp });
  assert.equal((await begin(uid, rev, randomUUID())).code, "not_found"); // wrong export for that revision
  assert.equal((await begin(uid, rev, exp)).started, true);
  await assert.rejects(call("server_claude_render_begin", { p_user_id: uid, p_plan_job_id: exp, p_export_id: exp, p_media_key: `uploads/${other}/a.mov`, p_aspect: "16:9", p_spec: spec, p_token_hash: hash("t".repeat(40)) }), /invalid media key/);
  await assert.rejects(call("server_claude_render_get", { p_render_id: randomUUID(), p_user_id: uid }, "wrong"), /forbidden/);
  const leaked = await pool.query("select has_table_privilege('anon', 'public.claude_renders', 'select') a");
  assert.equal(leaked.rows[0].a, false);
});

test("limits: 2 renders in progress per customer, RENDER_MAX_ACTIVE across Era", { skip }, async () => {
  await clearActive();
  const uid = await newUser();
  const jobs = [await planJob(uid), await planJob(uid), await planJob(uid)];
  assert.equal((await begin(uid, jobs[0], jobs[0])).started, true);
  assert.equal((await begin(uid, jobs[1], jobs[1])).started, true);
  assert.equal((await begin(uid, jobs[2], jobs[2])).code, "busy");
  await clearActive();
  await pool.query("insert into public.claude_settings (key, value, updated_by) values ('RENDER_MAX_ACTIVE', '1', 'test')");
  const a = await newUser(), b = await newUser();
  const ja = await planJob(a), jb = await planJob(b);
  assert.equal((await begin(a, ja, ja)).started, true);
  assert.equal((await begin(b, jb, jb)).code, "high_demand");
  await clearActive();
});

test("finish: the token works once; done keeps the file 24 h; the output key must be the render's own path", { skip }, async () => {
  await clearActive();
  const uid = await newUser();
  const exp = await planJob(uid);
  const token = "a".repeat(43);
  const r = (await begin(uid, exp, exp, token)).render;
  await call("server_claude_render_sandbox", { p_render_id: r.id, p_sandbox: "render-x" });
  assert.equal(await call("server_claude_render_progress", { p_render_id: r.id, p_token_hash: hash(token), p_progress: 0.4 }), true);
  assert.equal(await call("server_claude_render_progress", { p_render_id: r.id, p_token_hash: hash(token), p_progress: 0.2 }), true);
  assert.equal(await call("server_claude_render_progress", { p_render_id: r.id, p_token_hash: hash("b".repeat(43)), p_progress: 0.9 }), false);
  const media = await call("server_claude_render_media", { p_render_id: r.id, p_token_hash: hash(token) });
  assert.deepEqual(media, { user_id: uid, key: `uploads/${uid}/a.mov` });
  assert.equal(await call("server_claude_render_media", { p_render_id: r.id, p_token_hash: hash("b".repeat(43)) }), null);

  let row = await call("server_claude_render_get", { p_render_id: r.id, p_user_id: uid });
  assert.equal(row.status, "rendering");
  assert.equal(row.progress, 0.4); // never backwards

  await assert.rejects(finish(r.id, token, { key: `results/${uid}/renders/someone-else.mp4` }), /invalid output key/);
  assert.equal((await finish(r.id, "c".repeat(43), { key: `results/${uid}/renders/${r.id}-1.mp4` })).ok, false);
  const done = await finish(r.id, token, { key: `results/${uid}/renders/${r.id}-1.mp4` });
  assert.equal(done.ok, true);
  assert.equal(done.sandbox, "render-x");
  assert.equal(done.render.status, "done");
  const hours = (new Date(done.render.expires_at).getTime() - Date.now()) / 3_600_000;
  assert.ok(hours > 23.9 && hours <= 24.01, String(hours));
  assert.equal((await finish(r.id, token, { key: `results/${uid}/renders/${r.id}-1.mp4` })).ok, false); // once
  assert.equal(await call("server_claude_render_media", { p_render_id: r.id, p_token_hash: hash(token) }), null);
  row = await call("server_claude_render_for_job", { p_plan_job_id: exp, p_user_id: uid });
  assert.equal(row.output_key, `results/${uid}/renders/${r.id}-1.mp4`);
});

test("a failed render starts again free on the same row (attempt + 1), up to 5 attempts", { skip }, async () => {
  await clearActive();
  const uid = await newUser();
  const exp = await planJob(uid);
  let id = "";
  for (let attempt = 1; attempt <= 5; attempt++) {
    const token = `${attempt}`.repeat(43);
    const r = await begin(uid, exp, exp, token);
    assert.equal(r.started, true);
    assert.equal(r.render.attempt, attempt);
    id ||= r.render.id;
    assert.equal(r.render.id, id);
    assert.equal((await finish(id, token, { ok: false, error: "Chrome crashed." })).render.status, "failed");
  }
  const capped = await begin(uid, exp, exp);
  assert.equal(capped.code, "attempts");
  const wallet = await pool.query("select count(*)::int n from public.claude_credit_ledger where job_id = $1", [exp]);
  assert.equal(wallet.rows[0].n, 0); // rendering never touches credits
});

test("sweep: expired files are returned for deletion (render again is free); dead renders fail", { skip }, async () => {
  await clearActive();
  const uid = await newUser();
  const exp = await planJob(uid);
  const token = "e".repeat(43);
  const r = (await begin(uid, exp, exp, token)).render;
  await finish(r.id, token, { key: `results/${uid}/renders/${r.id}-1.mp4` });
  await pool.query("update public.claude_renders set expires_at = now() - interval '1 minute' where id = $1", [r.id]);
  // An expired render can be started again even before the sweep has run.
  const stuckJob = await planJob(uid);
  const s = (await begin(uid, stuckJob, stuckJob)).render;
  await call("server_claude_render_sandbox", { p_render_id: s.id, p_sandbox: "render-stuck" });
  await pool.query("update public.claude_renders set started_at = now() - interval '51 minutes' where id = $1", [s.id]);

  const swept = await sweepRenders(rpc);
  assert.ok(swept.expired.some((e) => e.id === r.id && e.key === `results/${uid}/renders/${r.id}-1.mp4`));
  assert.ok(swept.stuck.some((x) => x.id === s.id && x.sandbox === "render-stuck"));
  const row = await call("server_claude_render_get", { p_render_id: r.id, p_user_id: uid });
  assert.equal(row.status, "expired");
  assert.equal(row.output_key, null);
  assert.equal((await call("server_claude_render_get", { p_render_id: s.id, p_user_id: uid })).status, "failed");
  const again = await begin(uid, exp, exp);
  assert.equal(again.started, true);
  assert.equal(again.render.attempt, 2);
});

test("end to end: the service and the real database functions agree (mock runner, then a sandbox callback)", { skip }, async () => {
  await clearActive();
  const uid = await newUser();
  const exp = await planJob(uid);
  const store = createSupabaseRenderStore(rpc);
  let token = "";
  const service = createRenderService({ store, runner: async (r, t) => {
    token = t;
    return { sandbox: `render-${r.id}-${r.attempt}` };
  } });
  const a = await service.start(uid, exp);
  assert.ok(a.ok && a.started && a.render.status === "rendering");
  const b = await service.start(uid, exp);
  assert.ok(b.ok && !b.started && b.render.id === (a.ok ? a.render.id : ""));
  const id = a.ok ? a.render.id : "";
  assert.equal(await service.progress(id, token, 0.5), true);
  const done = await service.complete(id, token, { ok: true, key: `results/${uid}/renders/${id}-1.mp4`, bytes: 123, duration: 42.03 });
  assert.equal(done?.render.status, "done");
  assert.equal(done?.render.output_bytes, 123);
  assert.equal(done?.sandbox, `render-${id}-1`);
  const stored = await store.getRender(id, uid);
  assert.equal(stored?.duration_s, 42.03);
  assert.equal(await store.getRender(id, await newUser()), null);
});
