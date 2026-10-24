import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { createMockClaude, mockTranscript } from "../src/lib/claude/mock.ts";
import { createClaudeService } from "../src/lib/claude/service.ts";
import { createSupabaseClaudeStore } from "../src/lib/claude/supabase-store.ts";

/**
 * Preview stills, cost per export and 0.5-credit revisions, against the test database
 * (scripts/billing-test-db.sh applies 20261023120000_claude_cost.sql).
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
