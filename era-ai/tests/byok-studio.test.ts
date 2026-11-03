import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { byokSecret, decryptKey, encryptKey, isAnthropicKey, keyHint } from "../src/lib/claude/byok.ts";
import { CLAUDE_PLANS, NO_PLAN_EXPORT_LIMIT } from "../src/lib/claude/credits.ts";
import { createMockClaude } from "../src/lib/claude/mock.ts";
import { OPUS } from "../src/lib/claude/models.ts";
import { refusalResponse } from "../src/lib/claude/public.ts";
import { createClaudeService, type ClaudeStore, type JobRow, type StartArgs } from "../src/lib/claude/service.ts";
import { isHeavyMotion, outputCredits, outputCreditsTenths, projectCostLabel } from "../src/lib/credits.ts";

const KEY = "sk-ant-api03-" + "x".repeat(40) + "Wq9Z";
const USER = "3f1c2a9e-8b7d-4c6e-9a1b-2d3e4f5a6b7c";

test("BYOK keys are sealed with AES-256-GCM, bound to their user; only a hint is kept in the clear", () => {
  const secret = randomBytes(32);
  const sealed = encryptKey(KEY, secret, USER);
  assert.match(sealed, /^v1\./);
  assert.ok(!sealed.includes(KEY.slice(7, 30)));
  assert.notEqual(encryptKey(KEY, secret, USER), sealed); // fresh IV every time
  assert.equal(decryptKey(sealed, secret, USER), KEY);
  assert.equal(decryptKey(sealed, secret, "another-user"), null);
  assert.equal(decryptKey(sealed, randomBytes(32), USER), null);
  assert.equal(decryptKey(sealed.slice(0, -4) + "AAAA", secret, USER), null); // tampered
  assert.equal(keyHint(KEY), "Wq9Z");
  assert.equal(isAnthropicKey(KEY), true);
  assert.equal(isAnthropicKey("sk-proj-123"), false);
  assert.equal(byokSecret({}), null);
  assert.equal(byokSecret({ BYOK_ENCRYPTION_KEY: Buffer.alloc(16).toString("base64") }), null); // must be 32 bytes
  assert.equal(byokSecret({ BYOK_ENCRYPTION_KEY: secret.toString("base64") })?.length, 32);
});

test("plans: daily export limits and which include BYOK", () => {
  assert.deepEqual(CLAUDE_PLANS.map((p) => [p.id, p.exportsPerDay, p.byok]), [
    ["take", 3, false], ["scene", 5, false], ["sequence", 10, true], ["feature", 25, true], ["studio", 60, true],
  ]);
  assert.equal(NO_PLAN_EXPORT_LIMIT, 3);
  assert.match(refusalResponse({ ok: false, code: "daily_export_limit", reason: "x", limit: 10 }).message, /limit of 10 exports/);
  assert.equal(refusalResponse({ ok: false, code: "byok_unavailable", reason: "x" }).status, 409);
});

test("studio prices: 40 display credits a video, 60 for hybrid, full motion and motion graphics; length doesn't matter", () => {
  assert.equal(outputCredits("cut"), 40);
  assert.equal(outputCredits("retention"), 40);
  assert.equal(outputCredits("graphic"), 40);
  assert.equal(outputCredits("motion"), 60);
  assert.equal(outputCredits("director", "type1"), 40);
  assert.equal(outputCredits("director", ["type1", "type3"]), 60);
  assert.equal(outputCreditsTenths("director", "type2"), 15);
  assert.equal(isHeavyMotion([]), false);
  assert.equal(projectCostLabel({ credits: 0, credits_tenths: 15 }), "60 credits");
  assert.equal(projectCostLabel({ credits: 0, credits_tenths: 10 }), "40 credits");
  assert.equal(projectCostLabel({ credits: 0, credits_tenths: 0 }), "Included");
  assert.equal(projectCostLabel({ credits: 40, credits_tenths: null }), "40 old studio credits");
});

function store(): ClaudeStore & { starts: StartArgs[] } {
  const starts: StartArgs[] = [];
  let job: JobRow;
  return {
    starts,
    async startJob(a) {
      starts.push(a);
      job = {
        id: "00000000-0000-4000-8000-000000000001", user_id: a.userId, kind: a.kind, job_type: a.type, parent_job_id: null, routed_model: a.model, model: a.model,
        status: "running", low_balance: false, queued_reason: null, credits_tenths: a.byok ? 0 : 15, refunded: false, est_cost_usd: 0, cost_usd: null,
        input: a.input, output: null, error: null, created_at: "", started_at: null, finished_at: null, byok: Boolean(a.byok),
      };
      return { ok: true, job, balance_tenths: 100 };
    },
    async finishJob(a) {
      return { ...job, status: a.ok ? "succeeded" : "failed", output: a.output, error: a.error };
    },
    async getJob() { return null; },
    async getThread() { return null; },
    async claimQueued() { return []; },
    async beginTranscript() { return false; },
    async setTranscriptSandbox() {},
    async finishTranscript() { return null; },
  };
}

test("service: a customer's own key runs the job on their client and marks it BYOK", async () => {
  const era = createMockClaude();
  const own = createMockClaude();
  let eraCalls = 0;
  let ownCalls = 0;
  const count = (c: typeof era, bump: () => void) => ({ ...c, send: (r: Parameters<typeof c.send>[0]) => (bump(), c.send(r)) });
  const s1 = store();
  const service = createClaudeService({ store: s1, client: count(era, () => eraCalls++), byok: async () => count(own, () => ownCalls++) });
  const r = await service.submit({ userId: "u", kind: "hybrid", type: "export", prompt: "make it move", durationSeconds: 45 });
  assert.equal(r.ok, true);
  assert.deepEqual([s1.starts[0].byok, s1.starts[0].model, eraCalls, ownCalls], [true, OPUS, 0, 1]);

  // No key: Era's client and credits.
  const s2 = store();
  await createClaudeService({ store: s2, client: era, byok: async () => null }).submit({ userId: "u", kind: "other", type: "export", prompt: "cut it" });
  assert.equal(s2.starts[0].byok, false);

  // A saved key that can't be opened is refused rather than silently charged to credits.
  const s3 = store();
  const refused = await createClaudeService({ store: s3, client: era, byok: async () => ({ refuse: "it can't be read" }) }).submit({ userId: "u", kind: "other", type: "export", prompt: "cut it" });
  assert.deepEqual(refused, { ok: false, code: "byok_unavailable", reason: "it can't be read" });
  assert.equal(s3.starts.length, 0);
});
