import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeConfig } from "../src/lib/claude/config.ts";
import { CLAUDE_PLANS, creditsFor, formatCredits } from "../src/lib/claude/credits.ts";
import { ClaudeCallError } from "../src/lib/claude/errors.ts";
import { createMockClaude } from "../src/lib/claude/mock.ts";
import { HAIKU, JOB_KINDS, OPUS, SONNET, maxTokensFor, revisionTouchesMotion, routeModel } from "../src/lib/claude/models.ts";
import { cacheHitRatio, usageCost, worstCaseCost } from "../src/lib/claude/pricing.ts";
import { STYLE_SKILLS, SYSTEM_PROMPT, buildRequest, type JobInput } from "../src/lib/claude/prompt.ts";
import { publicJob, refusalResponse } from "../src/lib/claude/public.ts";
import { createClaudeService, isPlan, type ClaudeStore, type FinishArgs, type JobRow, type Refusal, type StartArgs } from "../src/lib/claude/service.ts";

// ── Configuration ────────────────────────────────────────────────────────────

test("config: MOCK_CLAUDE=true wins over a key; a key alone is live with its base URL", () => {
  assert.deepEqual(claudeConfig({ MOCK_CLAUDE: "true", ANTHROPIC_API_KEY: "k" }), { mode: "mock" });
  assert.deepEqual(claudeConfig({ ERA_CLAUDE_PLANNER: "on", ANTHROPIC_API_KEY: "k", ANTHROPIC_BASE_URL: "https://gateway.example/anthropic" }), {
    mode: "live", apiKey: "k", baseURL: "https://gateway.example/anthropic",
  });
  assert.deepEqual(claudeConfig({ ERA_CLAUDE_PLANNER: "on", ANTHROPIC_API_KEY: "k" }), { mode: "live", apiKey: "k", baseURL: undefined });
  // a key alone never plans: it pays for the prompt rewriter only
  for (const k of ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "ERA_REWRITE_API_KEY"]) assert.deepEqual(claudeConfig({ [k]: "k" }), { mode: "engine" });
  assert.equal(claudeConfig({ ERA_CLAUDE_PLANNER: "yes", ANTHROPIC_API_KEY: "k" }).mode, "engine");
  assert.equal(claudeConfig({}).mode, "off");
  assert.equal(claudeConfig({ MOCK_CLAUDE: "false" }).mode, "off");
  assert.equal(claudeConfig({ ERA_CLAUDE_PLANNER: "on", ANTHROPIC_API_KEY: "k", ANTHROPIC_BASE_URL: "http://plain.example" }).mode, "off");
  assert.equal(claudeConfig({ ERA_CLAUDE_PLANNER: "on", ANTHROPIC_API_KEY: "k", ANTHROPIC_BASE_URL: "not a url" }).mode, "off");
});

// ── Router ───────────────────────────────────────────────────────────────────

test("router: Opus only for full_motion/hybrid longer than 30 s; captions, cuts and reframes on Haiku; else Sonnet", () => {
  const ex = (kind: (typeof JOB_KINDS)[number], durationSeconds?: number | null, focus?: "captions" | "cuts" | "reframe") => routeModel({ kind, type: "export", durationSeconds, focus });
  assert.equal(ex("full_motion", 31), OPUS);
  assert.equal(ex("hybrid", 45), OPUS);
  assert.equal(ex("full_motion", 30), SONNET, "30 s exactly is not longer than 30 s");
  assert.equal(ex("hybrid", 12), SONNET);
  assert.equal(ex("full_motion"), SONNET, "unknown duration: never Opus");
  assert.equal(ex("caption_only", 600), HAIKU);
  assert.equal(ex("other", 90, "cuts"), HAIKU);
  assert.equal(ex("hybrid", 90, "reframe"), HAIKU, "a reframe of a motion piece is still a reframe");
  assert.equal(ex("other", 90), SONNET);
  for (const kind of JOB_KINDS) assert.equal(routeModel({ kind, type: "analysis", durationSeconds: 120 }), SONNET);
});

test("router: revisions never run on Opus; ones that don't touch motion run on Haiku", () => {
  for (const kind of JOB_KINDS) {
    assert.notEqual(routeModel({ kind, type: "revision", durationSeconds: 120, touchesMotion: true }), OPUS);
    assert.equal(routeModel({ kind, type: "revision", touchesMotion: false }), HAIKU);
  }
  assert.equal(routeModel({ kind: "hybrid", type: "revision", touchesMotion: true }), SONNET);
  assert.equal(revisionTouchesMotion("hybrid", "Make the lower third animate in faster"), true);
  assert.equal(revisionTouchesMotion("full_motion", "Add a zoom on the punchline"), true);
  assert.equal(revisionTouchesMotion("hybrid", "Fix the typo in caption 3 and start 0.2s later"), false);
  assert.equal(revisionTouchesMotion("caption_only", "Add graphics everywhere"), false, "a caption-only edit has no motion to touch");
});

// ── Pricing and credits ──────────────────────────────────────────────────────

test("pricing: real cost from usage, including cache writes (1.25×) and reads", () => {
  // Sonnet: 10K in, 2K cache write, 50K cache read, 3K out
  // = (10000×2 + 2000×2×1.25 + 50000×0.2 + 3000×10) / 1e6 = 0.065
  assert.equal(usageCost(SONNET, { input_tokens: 10_000, output_tokens: 3_000, cache_creation_input_tokens: 2_000, cache_read_input_tokens: 50_000 }), 0.065);
  assert.equal(usageCost(OPUS, { input_tokens: 20_000, output_tokens: 6_000 }), 0.2);
  assert.equal(usageCost(HAIKU, { input_tokens: 4_000, output_tokens: 3_000 }), 0.0019);
  // Haiku past 100K prompt tokens uses the long-prompt price.
  assert.equal(usageCost(HAIKU, { input_tokens: 150_000, output_tokens: 1_000 }), 0.0775);
});

test("pricing: worst case = every input token written to cache + the whole output budget", () => {
  assert.equal(worstCaseCost(SONNET, 18_000, 8_000), 0.125);
  assert.ok(worstCaseCost(OPUS, 1_000, 16_000) >= usageCost(OPUS, { input_tokens: 1_000, output_tokens: 16_000 }));
});

test("credits: export 1, Opus export 1.5, analysis 0.5, revisions free twice then 0.5", () => {
  assert.equal(creditsFor("export", SONNET), 10);
  assert.equal(creditsFor("export", HAIKU), 10);
  assert.equal(creditsFor("export", OPUS), 15);
  assert.equal(creditsFor("analysis", SONNET), 5);
  assert.deepEqual([0, 1, 2, 3].map((n) => creditsFor("revision", SONNET, n)), [0, 0, 5, 5]);
  assert.deepEqual([15, 10, 3, 5, 0].map(formatCredits), ["1.5", "1", "0.3", "0.5", "0"]);
  assert.deepEqual(CLAUDE_PLANS.map((p) => [p.id, p.priceUsd, p.billing, p.creditsTenths]), [
    ["take", 20, "monthly", 100],
    ["scene", 40, "monthly", 240],
    ["sequence", 100, "monthly", 640],
    ["feature", 300, "monthly", 2000],
    ["studio", 800, "monthly", 5400],
  ]);
});

// ── Prompt caching ───────────────────────────────────────────────────────────

const input = (over: Partial<JobInput> = {}): JobInput => ({ kind: "caption_only", type: "export", prompt: "Fast captions please", transcript: "0.00 hello 0.40 world", ...over });

test("prompt: system prompt, style skills and transcript each carry a cache breakpoint; the task doesn't", () => {
  const req = buildRequest(HAIKU, input());
  const system = req.system as { text: string; cache_control?: unknown }[];
  assert.equal(system[0].text, SYSTEM_PROMPT);
  assert.equal(system[1].text, STYLE_SKILLS);
  assert.ok(system[0].cache_control && system[1].cache_control);
  const content = req.messages[0].content as { type: string; text?: string; cache_control?: unknown }[];
  assert.match(content[0].text ?? "", /^Transcript/);
  assert.ok(content[0].cache_control);
  assert.equal(content.at(-1)?.cache_control, undefined);
  const breakpoints = [...system, ...content].filter((b) => b.cache_control).length;
  assert.ok(breakpoints <= 4);
  assert.equal(req.max_tokens, 8_000);
  assert.deepEqual(req.output_config, { effort: "low" });
});

test("prompt: the cached prefix is byte-identical across jobs (no volatile content)", () => {
  const a = buildRequest(SONNET, input({ prompt: "one" }));
  const b = buildRequest(SONNET, input({ prompt: "two", kind: "other" }));
  assert.deepEqual(a.system, b.system);
  assert.deepEqual((a.messages[0].content as unknown[])[0], (b.messages[0].content as unknown[])[0]);
  const noTranscript = buildRequest(SONNET, input({ transcript: undefined }));
  assert.equal((noTranscript.messages[0].content as { cache_control?: unknown }[]).filter((c) => c.cache_control).length, 0);
});

test("prompt: the cached system prefix is well above the 512-token minimum of Haiku, Sonnet and Opus 5.5", () => {
  // Claude tokens run about 3.5–4 characters of English each; 4 characters a token is the conservative side.
  const chars = SYSTEM_PROMPT.length + STYLE_SKILLS.length;
  assert.ok(chars / 4 >= 512 * 1.5, `static prefix is only ~${Math.round(chars / 4)} tokens`);
  assert.match(SYSTEM_PROMPT, /storyboard/, "plans include the storyboard the customer approves");
});

test("cache hit ratio: cache reads over all input tokens", () => {
  assert.equal(cacheHitRatio({ input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 900, cache_creation_input_tokens: 0 }), 0.9);
  assert.equal(cacheHitRatio({ input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 900 }), 0);
  assert.equal(cacheHitRatio({ input_tokens: 0, output_tokens: 0 }), 0);
});

test("mock: the first request writes the cache, the next one with the same prefix reads it", async () => {
  const mock = createMockClaude();
  const first = await mock.send(buildRequest(SONNET, input({ prompt: "first" })));
  const second = await mock.send(buildRequest(SONNET, input({ prompt: "second" })));
  assert.ok((first.usage.cache_creation_input_tokens ?? 0) > 0);
  assert.equal(first.usage.cache_read_input_tokens, 0);
  assert.equal(second.usage.cache_read_input_tokens, first.usage.cache_creation_input_tokens);
  assert.equal(second.usage.cache_creation_input_tokens, 0);
});

// ── Service ──────────────────────────────────────────────────────────────────

type Store = ClaudeStore & { starts: StartArgs[]; finishes: FinishArgs[]; jobs: Map<string, JobRow> };

function fakeStore(decide: (a: StartArgs) => Refusal | { status: "running" | "queued"; model?: string } = () => ({ status: "running" })): Store {
  const jobs = new Map<string, JobRow>();
  const starts: StartArgs[] = [];
  const finishes: FinishArgs[] = [];
  let n = 0;
  return {
    jobs, starts, finishes,
    async startJob(a) {
      starts.push(a);
      const d = decide(a);
      if ("ok" in d) return d;
      const model = (d.model ?? a.model) as JobRow["model"];
      const job: JobRow = {
        id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, user_id: a.userId, kind: a.kind, job_type: a.type, parent_job_id: a.parentJobId,
        routed_model: a.model, model, status: d.status, low_balance: d.status === "queued", queued_reason: d.status === "queued" ? "low_balance" : null,
        credits_tenths: creditsFor(a.type, model), refunded: false, est_cost_usd: a.est[model] ?? 0, cost_usd: null, input: a.input,
        output: null, error: null, created_at: "2026-10-19T00:00:00Z", started_at: null, finished_at: null,
      };
      jobs.set(job.id, job);
      return { ok: true, job, balance_tenths: 100 };
    },
    async finishJob(a) {
      finishes.push(a);
      const job = { ...jobs.get(a.jobId)!, status: a.ok ? "succeeded" : "failed", cost_usd: a.costUsd, output: a.output, error: a.error, refunded: !a.ok } as JobRow;
      jobs.set(job.id, job);
      return job;
    },
    async getJob(id, userId) {
      const j = jobs.get(id);
      return j && (userId === null || j.user_id === userId) ? j : null;
    },
    async getThread(exportId, userId) {
      const root = jobs.get(exportId);
      if (!root || root.user_id !== userId || root.job_type !== "export") return null;
      return [...jobs.values()].filter((j) => j.id === exportId || j.parent_job_id === exportId);
    },
    async beginTranscript() { return false; },
    async setTranscriptSandbox() {},
    async finishTranscript() { return null; },
    async claimQueued() {
      const out: JobRow[] = [];
      for (const j of jobs.values()) if (j.status === "queued") {
        const started = { ...j, status: "running" as const };
        jobs.set(j.id, started);
        out.push(started);
      }
      return out;
    },
  };
}

test("service: a caption-only export runs on Haiku and logs its real usage and cost", async () => {
  const store = fakeStore();
  const client = createMockClaude();
  const service = createClaudeService({ store, client });
  const r = await service.submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "Captions in Vu Blue", transcript: "0.0 hi" });
  assert.ok(r.ok);
  assert.equal(r.job.status, "succeeded");
  assert.equal(store.starts[0].model, HAIKU);
  assert.deepEqual(Object.keys(store.starts[0].est), [HAIKU]);
  const f = store.finishes[0];
  assert.equal(f.ok, true);
  assert.equal(f.costEstimated, false);
  assert.equal(f.costUsd, usageCost(HAIKU, f.usage));
  assert.ok(f.costUsd <= store.starts[0].est[HAIKU]!, "real cost stays under the reserved worst case");
  assert.ok(JSON.parse(f.output!).captions);
});

test("service: an Opus job carries a Sonnet estimate too, for low-balance downgrades", async () => {
  const store = fakeStore((a) => ({ status: "running", model: a.allowDowngrade ? SONNET : OPUS }));
  const service = createClaudeService({ store, client: createMockClaude() });
  const r = await service.submit({ userId: "u1", kind: "hybrid", type: "export", prompt: "Lower thirds and stats", allowDowngrade: true, durationSeconds: 60 });
  assert.ok(r.ok);
  assert.deepEqual(Object.keys(store.starts[0].est).sort(), [OPUS, SONNET].sort());
  assert.equal(r.job.model, SONNET);
  assert.equal(store.finishes[0].costUsd, usageCost(SONNET, store.finishes[0].usage));
});

test("service: a refused or queued job is never sent to Claude", async () => {
  for (const refusal of [
    { ok: false, code: "high_demand", reason: "ceiling_reached" },
    { ok: false, code: "insufficient_credits", reason: "x", needed_tenths: 15, balance_tenths: 3 },
    { ok: false, code: "daily_export_limit", reason: "x", limit: 5 },
  ] as Refusal[]) {
    const client = createMockClaude();
    const r = await createClaudeService({ store: fakeStore(() => refusal), client }).submit({ userId: "u", kind: "other", type: "export", prompt: "make it" });
    assert.deepEqual(r, refusal);
    assert.equal(client.calls, 0);
  }
  const client = createMockClaude();
  const store = fakeStore(() => ({ status: "queued" }));
  const service = createClaudeService({ store, client });
  const r = await service.submit({ userId: "u", kind: "full_motion", type: "export", prompt: "kinetic type" });
  assert.ok(r.ok && r.job.status === "queued");
  assert.equal(client.calls, 0);
  const ran = await service.runQueued();
  assert.equal(ran.length, 1);
  assert.equal(ran[0].status, "succeeded");
  assert.equal(client.calls, 1);
});

test("service: a refusal from Claude fails the job (refunded) with its real cost logged", async () => {
  const store = fakeStore();
  const r = await createClaudeService({ store, client: createMockClaude() }).submit({ userId: "u", kind: "other", type: "export", prompt: "[mock:refusal]" });
  assert.ok(r.ok);
  assert.equal(r.job.status, "failed");
  assert.equal(store.finishes[0].ok, false);
  assert.ok(store.finishes[0].costUsd > 0);
  assert.equal(store.finishes[0].costEstimated, false);
});

test("service: a timeout books the worst case; a clear 4xx books nothing", async () => {
  const store = fakeStore();
  const service = createClaudeService({ store, client: createMockClaude() });
  await service.submit({ userId: "u", kind: "other", type: "export", prompt: "[mock:timeout]" });
  assert.equal(store.finishes[0].costEstimated, true);
  assert.equal(store.finishes[0].costUsd, store.starts[0].est[SONNET]);
  await service.submit({ userId: "u", kind: "other", type: "export", prompt: "[mock:bad_request]" });
  assert.equal(store.finishes[1].costEstimated, false);
  assert.equal(store.finishes[1].costUsd, 0);
});

test("service: a client error that isn't classified is treated as possibly billed", async () => {
  const store = fakeStore();
  const client = { countTokens: async () => { throw new Error("count down"); }, send: async () => { throw new Error("boom"); } };
  await createClaudeService({ store, client }).submit({ userId: "u", kind: "other", type: "export", prompt: "make it" });
  assert.equal(store.finishes[0].costEstimated, true);
  assert.ok(store.finishes[0].costUsd > 0);
  assert.ok(new ClaudeCallError("x", "none") instanceof Error);
});

test("service: a revision inherits the export's kind and transcript, runs on Sonnet/Haiku, and sees the current plan", async () => {
  const store = fakeStore();
  const service = createClaudeService({ store, client: createMockClaude() });
  const exp = await service.submit({ userId: "u", kind: "full_motion", type: "export", prompt: "an animated explainer", transcript: "0.0 welcome" });
  assert.ok(exp.ok && exp.job.status === "succeeded");
  const rev = await service.submit({ userId: "u", kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "make the title animate in bigger" });
  assert.ok(rev.ok);
  const s = store.starts[1];
  assert.equal(s.model, SONNET, "a change to motion runs on Sonnet");
  assert.equal(s.kind, "full_motion");
  assert.equal(s.input.transcript, "0.0 welcome");
  assert.equal(s.input.previousPlan, exp.job.output);
  // Someone else's export can't be revised.
  const other = await service.submit({ userId: "intruder", kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "x" });
  assert.deepEqual(other, { ok: false, code: "invalid_parent", reason: "that export was not found" });
});

test("service: a revision knows whether the chat so far asks for no sound effects", async () => {
  const store = fakeStore();
  const service = createClaudeService({ store, client: createMockClaude() });
  const exp = await service.submit({ userId: "u", kind: "full_motion", type: "export", prompt: "an explainer, no sfx", sfxPack: "whoosh_hit" });
  assert.ok(exp.ok);
  const revise = (prompt: string) => service.submit({ userId: "u", kind: "other", type: "revision", parentJobId: exp.job.id, prompt, sfxPack: "whoosh_hit" });
  assert.ok((await revise("make the title bigger")).ok);
  assert.ok((await revise("add sfx on the cuts")).ok);
  assert.deepEqual(store.starts.map((s) => s.input.noSfx), [undefined, true, false]);
});

test("service: a change sent without a sound pack keeps the chat's last one, not the export's", async () => {
  const store = fakeStore();
  const service = createClaudeService({ store, client: createMockClaude() });
  const exp = await service.submit({ userId: "u", kind: "full_motion", type: "export", prompt: "an explainer", sfxPack: "whoosh_hit" });
  assert.ok(exp.ok);
  const revise = (prompt: string, sfxPack?: string) => service.submit({ userId: "u", kind: "other", type: "revision", parentJobId: exp.job.id, prompt, sfxPack });
  assert.ok((await revise("yellow captions", "none")).ok);
  assert.ok((await revise("bigger captions")).ok);
  assert.deepEqual(store.starts.map((s) => [s.input.sfxPack, s.input.noSfx]), [["whoosh_hit", undefined], ["none", true], ["none", true]]);
});

test("service: frames are only sent for reference-video analysis", async () => {
  const store = fakeStore();
  const service = createClaudeService({ store, client: createMockClaude() });
  await service.submit({ userId: "u", kind: "other", type: "export", prompt: "x", frames: ["https://cdn.example/f1.jpg"] });
  await service.submit({ userId: "u", kind: "hybrid", type: "analysis", prompt: "what style is this", frames: ["https://cdn.example/f1.jpg"] });
  assert.equal(store.starts[0].input.frames, undefined);
  assert.deepEqual(store.starts[1].input.frames, ["https://cdn.example/f1.jpg"]);
  assert.equal(store.starts[1].model, SONNET);
});

// ── Customer-facing shapes ───────────────────────────────────────────────────

test("public: customers never see costs or estimates; refusals read clearly", async () => {
  const store = fakeStore();
  const r = await createClaudeService({ store, client: createMockClaude() }).submit({ userId: "u", kind: "other", type: "export", prompt: "make it" });
  assert.ok(r.ok);
  const pub = publicJob(r.job) as Record<string, unknown>;
  assert.equal("cost_usd" in pub || "costUsd" in pub || "est_cost_usd" in pub || "input" in pub, false);
  assert.equal(pub.credits, "40", "display credits: 10 stored tenths = 40");
  assert.ok(pub.plan);
  // no model names reach customers: only the tier they picked
  assert.equal("model" in pub, false);
  assert.equal(pub.tier, "medium");
  assert.doesNotMatch(JSON.stringify(pub), /claude|haiku|sonnet|opus/i);
  assert.equal(refusalResponse({ ok: false, code: "high_demand", reason: "daily_cap" }).status, 503);
  assert.match(refusalResponse({ ok: false, code: "high_demand", reason: "daily_cap" }).message, /high demand/);
  assert.equal(refusalResponse({ ok: false, code: "insufficient_credits", reason: "", needed_tenths: 15, balance_tenths: 3 }).message, "This needs 60 credits and you have 12.");
  assert.equal(refusalResponse({ ok: false, code: "daily_export_limit", reason: "", limit: 5 }).status, 429);
});

test("service: a second revision changes the latest plan in the chat, not the original export", async () => {
  const store = fakeStore();
  const service = createClaudeService({ store, client: createMockClaude() });
  const exp = await service.submit({ userId: "u", kind: "caption_only", type: "export", prompt: "captions", transcript: "0.0 hi" });
  assert.ok(exp.ok);
  const first = await service.submit({ userId: "u", kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "yellow" });
  assert.ok(first.ok);
  store.jobs.set(first.job.id, { ...store.jobs.get(first.job.id)!, output: '{"title":"after first revision"}' });
  await service.submit({ userId: "u", kind: "other", type: "revision", parentJobId: exp.job.id, prompt: "bigger" });
  assert.equal(store.starts[2].input.previousPlan, '{"title":"after first revision"}');
  assert.equal(store.starts[2].model, HAIKU);
});

test("service: a repeated request id returns the existing job without calling Claude", async () => {
  const client = createMockClaude();
  const store = fakeStore();
  const original = store.startJob;
  let seen: JobRow | null = null;
  store.startJob = async (a) => {
    if (seen && a.clientRequestId === "req-12345678") return { ok: true, job: seen, balance_tenths: 40, duplicate: true };
    const r = await original(a);
    if (r.ok) seen = r.job;
    return r;
  };
  const service = createClaudeService({ store, client });
  const a = await service.submit({ userId: "u", kind: "other", type: "export", prompt: "make it", clientRequestId: "req-12345678" });
  const b = await service.submit({ userId: "u", kind: "other", type: "export", prompt: "make it", clientRequestId: "req-12345678" });
  assert.ok(a.ok && b.ok);
  assert.equal(b.duplicate, true);
  assert.equal(b.job.id, a.job.id);
  assert.equal(client.calls, 1);
  assert.equal(store.starts[0].clientRequestId, "req-12345678");
});

test("models: a revision gets the same output room as an export (it rewrites the whole plan)", () => {
  assert.equal(maxTokensFor(SONNET, "revision"), maxTokensFor(SONNET, "export"));
  assert.equal(maxTokensFor(HAIKU, "revision"), 8_000);
  assert.equal(maxTokensFor(OPUS, "export"), 16_000);
  assert.equal(maxTokensFor(SONNET, "analysis"), 4_000);
});

test("revisions: a clarification reply is not a plan, so it never replaces the current one", () => {
  assert.equal(isPlan('{"title":"x","clips":[]}'), true);
  assert.equal(isPlan('{"error":"say what to change"}'), false);
  assert.equal(isPlan("not json"), false);
  assert.equal(isPlan(null), false);
});

test("service: Epoch's plan that can't be stored falls back to Claude instead of leaving the job running", async () => {
  const store = fakeStore();
  const realFinish = store.finishJob.bind(store);
  let calls = 0;
  store.finishJob = async (a) => {
    calls++;
    if (calls === 1) throw new Error("server_claude_finish_job: Value is too large");
    return realFinish(a);
  };
  const epoch = {
    applies: () => true,
    modeFor: async () => "on" as const,
    plan: async () => JSON.stringify({ title: "e", clips: [{ in: 0, out: 1 }], captions: [] }),
    shadow: () => undefined,
  };
  const client = createMockClaude();
  const service = createClaudeService({ store, client, epoch });
  const r = await service.submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "Captions", transcript: "0.0 hi" });
  assert.ok(r.ok);
  assert.equal(r.job.status, "succeeded");
  assert.equal(client.calls, 1, "Claude planned after Epoch's plan couldn't be stored");
});

test("service: an Epoch plan longer than the store keeps goes to Claude, never cut mid-JSON", async () => {
  const { MAX_STORED_OUTPUT } = await import("../src/lib/claude/service.ts");
  const store = fakeStore();
  const big = JSON.stringify({ title: "e", clips: [{ in: 0, out: 1 }], captions: [], pad: "x".repeat(MAX_STORED_OUTPUT) });
  const epoch = { applies: () => true, modeFor: async () => "on" as const, plan: async () => big, shadow: () => undefined };
  const client = createMockClaude();
  const r = await createClaudeService({ store, client, epoch }).submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "Captions", transcript: "0.0 hi" });
  assert.ok(r.ok && r.job.status === "succeeded");
  assert.equal(client.calls, 1);
  assert.ok(store.finishes.every((f) => (f.output ?? "").length <= MAX_STORED_OUTPUT));
});

test("service: a reply that isn't a plan is stored as it is (never swapped for a made-up plan) and shown as a refusal", async () => {
  const store = fakeStore();
  const base = createMockClaude();
  const client = {
    ...base,
    send: async (r: Parameters<typeof base.send>[0]) => ({ ...(await base.send(r)), content: [{ type: "text", text: '{"error":"Which part should I cut?"}', citations: null }] }) as Awaited<ReturnType<typeof base.send>>,
  };
  const r = await createClaudeService({ store, client }).submit({ userId: "u", kind: "other", type: "export", prompt: "cut it" });
  assert.ok(r.ok);
  assert.equal(r.job.output, '{"error":"Which part should I cut?"}');
  const pub = publicJob(r.job);
  assert.deepEqual(pub.plan, { error: "Which part should I cut?" });
  assert.doesNotMatch(JSON.stringify(pub), /AI Studio Plan|Zero-cost|\$0\.00/);
});
