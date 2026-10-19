import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { createMockClaude, mockTranscript } from "../src/lib/claude/mock.ts";
import { createClaudeService } from "../src/lib/claude/service.ts";
import { createSupabaseClaudeStore } from "../src/lib/claude/supabase-store.ts";

/**
 * Storyboard approval, rendering once, footage and export lifetime, preview stills and cost per
 * export, against the test database (scripts/billing-test-db.sh applies 20261022120000_claude_cost.sql).
 */

const URL = process.env.BILLING_TEST_DATABASE_URL;
const skip = URL ? false : "BILLING_TEST_DATABASE_URL is not set (run scripts/billing-test-db.sh)";
let pool: pg.Pool;
before(async () => {
  if (URL) pool = new pg.Pool({ connectionString: URL, max: 10 });
});
after(async () => {
  await pool?.end();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
async function call(fn: string, args: Record<string, unknown> = {}): Promise<J> {
  const entries = Object.entries({ p_token: "test-token", ...args });
  const sql = `select public.${fn}(${entries.map(([k], i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  const values = entries.map(([, v]) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v));
  return (await pool.query(sql, values)).rows[0].r;
}
async function newUser(credits = 20) {
  const uid = randomUUID();
  await pool.query("insert into public.profiles (id, email) values ($1, $2)", [uid, `${uid}@test.local`]);
  await call("server_claude_admin_adjust", { p_user_id: uid, p_delta_tenths: credits * 10, p_actor: "test", p_reason: "test credits" });
  return uid;
}
async function ready() {
  await pool.query("update public.claude_jobs set status = 'cancelled' where status = 'queued'");
  await pool.query("delete from public.claude_settings where key = 'SPEND_CEILING_USD'");
  await call("server_claude_admin_set_ceiling", { p_value: 1000, p_actor: "test" });
}

/** The real store on the test database with the mock Claude; preview stills go to a fake disk. */
function service(saved: Map<string, Uint8Array> = new Map()) {
  return createClaudeService({
    store: createSupabaseClaudeStore((fn, args) => call(fn, args)),
    client: createMockClaude(),
    transcriber: async () => ({ sandbox: "test", result: { ok: true, transcript: mockTranscript(), thumbnails: [{ t: 1.5, jpeg: Buffer.from("jpeg-1").toString("base64") }, { t: 4.5, jpeg: Buffer.from("jpeg-2").toString("base64") }] } }),
    savePreview: async (job, i, bytes) => {
      const key = `results/${job.user_id}/claude/${job.id}/still-${i}.jpg`;
      saved.set(key, bytes);
      return key;
    },
  });
}

test("a finished plan waits for approval; approving queues it once; only the latest plan can be approved", { skip }, async () => {
  await ready();
  const uid = await newUser();
  const s = service();
  const exp = await s.submit({ userId: uid, kind: "other", type: "export", prompt: "cut the dead air" });
  assert.ok(exp.ok && exp.job.status === "succeeded");
  assert.equal(exp.job.approval_status, "awaiting", "nothing renders until the customer approves");
  assert.equal(exp.job.render_status, null);

  const rev = await s.submit({ userId: uid, kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "shorter hook" });
  assert.ok(rev.ok && rev.job.approval_status === "awaiting");
  assert.equal((await call("server_claude_approve", { p_job_id: exp.job.id, p_user_id: uid })).code, "superseded", "an older plan can't be approved");
  assert.equal((await call("server_claude_approve", { p_job_id: rev.job.id, p_user_id: randomUUID() })).code, "not_found", "only the owner approves");

  const ok = await call("server_claude_approve", { p_job_id: rev.job.id, p_user_id: uid });
  assert.deepEqual([ok.ok, ok.already, ok.job.approval_status, ok.job.render_status], [true, false, "approved", "queued"]);
  const again = await call("server_claude_approve", { p_job_id: rev.job.id, p_user_id: uid });
  assert.deepEqual([again.ok, again.already, again.job.render_status], [true, true, "queued"], "approving twice doesn't render twice");
  await assert.rejects(pool.query("update public.claude_jobs set render_status = 'queued' where id = $1", [exp.job.id]), /render_needs_approval/, "the database refuses a render of an unapproved plan");
});

test("rendering: only approved plans are claimed; success keeps the export 7 days, deletes the footage once; a failure can be queued again", { skip }, async () => {
  await ready();
  const uid = await newUser();
  const s = service();
  const media = { key: `uploads/${uid}/2026-10-20/clip.mp4`, name: "clip.mp4" };
  const exp = await s.submit({ userId: uid, kind: "other", type: "export", prompt: "captions", media });
  assert.ok(exp.ok && exp.job.status === "succeeded", JSON.stringify(exp));
  const other = await s.submit({ userId: uid, kind: "other", type: "export", prompt: "not approved" });
  assert.ok(other.ok);
  await call("server_claude_approve", { p_job_id: exp.job.id, p_user_id: uid });

  const claimed: J[] = await call("server_claude_render_claim", { p_limit: 20 });
  const ids = claimed.map((j) => j.id);
  assert.ok(ids.includes(exp.job.id));
  assert.ok(!ids.includes(other.job.id), "an unapproved plan is never claimed");
  assert.equal((await call("server_claude_render_claim", { p_limit: 20 })).filter((j: J) => j.id === exp.job.id).length, 0, "claimed once");

  await assert.rejects(call("server_claude_render_finish", { p_job_id: exp.job.id, p_ok: true, p_render_key: `results/${randomUUID()}/x.mp4`, p_error: null }), /results folder/);
  const done = await call("server_claude_render_finish", { p_job_id: exp.job.id, p_ok: true, p_render_key: `results/${uid}/claude/${exp.job.id}.mp4`, p_error: null });
  assert.deepEqual([done.rendered, done.delete_source, done.job.render_status, done.job.has_render], [true, media.key, "rendered", true]);
  const row = (await pool.query("select export_expires_at - rendered_at as keep, source_deleted_at from public.claude_jobs where id = $1", [exp.job.id])).rows[0];
  assert.equal(row.keep.days, 7);
  assert.ok(row.source_deleted_at);
  assert.equal((await call("server_claude_render_finish", { p_job_id: exp.job.id, p_ok: true, p_render_key: `results/${uid}/again.mp4`, p_error: null })).code, "not_rendering", "a rendered plan isn't rendered again");

  // A failed render.
  const rev = await s.submit({ userId: uid, kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "yellow captions" });
  assert.ok(rev.ok);
  await call("server_claude_approve", { p_job_id: rev.job.id, p_user_id: uid });
  await call("server_claude_render_claim", { p_limit: 20 });
  const failed = await call("server_claude_render_finish", { p_job_id: rev.job.id, p_ok: false, p_render_key: null, p_error: "encoder crashed" });
  assert.equal(failed.rendered, false);
  assert.equal((await call("server_claude_render_requeue", { p_job_id: rev.job.id, p_actor: "admin:test" })).ok, true);
  await call("server_claude_render_claim", { p_limit: 20 });
  const second = await call("server_claude_render_finish", { p_job_id: rev.job.id, p_ok: true, p_render_key: `results/${uid}/claude/${rev.job.id}.mp4`, p_error: null });
  assert.equal(second.delete_source, null, "the footage was already deleted after the first render");
});

test("exports: the first download starts a 24-hour countdown; expired exports are listed for deletion once", { skip }, async () => {
  await ready();
  const uid = await newUser();
  const s = service();
  const exp = await s.submit({ userId: uid, kind: "other", type: "export", prompt: "x" });
  assert.ok(exp.ok);
  assert.equal((await call("server_claude_export_download", { p_job_id: exp.job.id, p_user_id: uid })).code, "gone", "nothing to download before it is rendered");
  await call("server_claude_approve", { p_job_id: exp.job.id, p_user_id: uid });
  await call("server_claude_render_claim", { p_limit: 20 });
  await call("server_claude_render_finish", { p_job_id: exp.job.id, p_ok: true, p_render_key: `results/${uid}/claude/${exp.job.id}.mp4`, p_error: null });

  const d1 = await call("server_claude_export_download", { p_job_id: exp.job.id, p_user_id: uid });
  assert.equal(d1.key, `results/${uid}/claude/${exp.job.id}.mp4`);
  const hours = (new Date(d1.expires_at).getTime() - Date.now()) / 3_600_000;
  assert.ok(hours > 23.9 && hours <= 24, `expires in ${hours} h`);
  const d2 = await call("server_claude_export_download", { p_job_id: exp.job.id, p_user_id: uid });
  assert.equal(d2.expires_at, d1.expires_at, "later downloads don't extend it");
  assert.equal((await call("server_claude_export_download", { p_job_id: exp.job.id, p_user_id: randomUUID() })).code, "gone", "only the owner downloads");

  const later = new Date(Date.now() + 25 * 3_600_000).toISOString();
  const due: J[] = await call("server_claude_exports_expired", { p_now: later, p_limit: 1000 });
  assert.ok(due.some((e) => e.job_id === exp.job.id && e.key === d1.key));
  await call("server_claude_export_deleted", { p_job_id: exp.job.id });
  assert.ok(!(await call("server_claude_exports_expired", { p_now: later, p_limit: 1000 })).some((e: J) => e.job_id === exp.job.id), "deleted once");
  assert.equal((await call("server_claude_export_download", { p_job_id: exp.job.id, p_user_id: uid })).code, "gone");
});

test("preview stills from the sandbox are saved and listed on the export", { skip }, async () => {
  await ready();
  const uid = await newUser();
  const saved = new Map<string, Uint8Array>();
  const exp = await service(saved).submit({ userId: uid, kind: "other", type: "export", prompt: "captions", media: { key: `uploads/${uid}/a.mp4` } });
  assert.ok(exp.ok && exp.job.status === "succeeded", JSON.stringify(exp));
  assert.deepEqual([...saved.keys()], [`results/${uid}/claude/${exp.job.id}/still-0.jpg`, `results/${uid}/claude/${exp.job.id}/still-1.jpg`]);
  assert.equal(Buffer.from(saved.get([...saved.keys()][1])!).toString(), "jpeg-2");
  const job = await call("server_claude_job", { p_job_id: exp.job.id, p_user_id: uid });
  assert.deepEqual(job.preview_times, [1.5, 4.5]);
  const tr = await call("server_claude_job_transcript", { p_job_id: exp.job.id, p_user_id: uid });
  assert.deepEqual(tr.previews.map((p: J) => p.key), [...saved.keys()]);
});

test("cost per export: an export's revisions count towards it; jobs on the customer's own key don't", { skip }, async () => {
  await ready();
  const before_ = await call("server_claude_cost_per_export");
  const uid = await newUser();
  const s = service();
  const exp = await s.submit({ userId: uid, kind: "other", type: "export", prompt: "a" });
  assert.ok(exp.ok);
  const rev = await s.submit({ userId: uid, kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "b" });
  assert.ok(rev.ok);
  const after_ = await call("server_claude_cost_per_export");
  assert.equal(after_.exports, before_.exports + 1);
  const added = Number(after_.total_cost_usd) - Number(before_.total_cost_usd);
  const expected = Number(exp.job.cost_usd) + Number(rev.job.cost_usd);
  assert.ok(Math.abs(added - expected) < 1e-6, `${added} vs ${expected}`);
  assert.ok(after_.by_model.some((m: J) => m.model === exp.job.model));
});

test("revisions after the first two free ones cost 0.5 credit", { skip }, async () => {
  await ready();
  const uid = await newUser(5);
  const s = service();
  const exp = await s.submit({ userId: uid, kind: "other", type: "export", prompt: "a" });
  assert.ok(exp.ok);
  const charges: number[] = [];
  for (const p of ["one", "two", "three"]) {
    const r = await s.submit({ userId: uid, kind: "other", type: "revision", parentJobId: exp.job.id, prompt: p });
    assert.ok(r.ok);
    charges.push(r.job.credits_tenths);
  }
  assert.deepEqual(charges, [0, 0, 5]);
});
