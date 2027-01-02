import { test } from "node:test";
import assert from "node:assert/strict";
import { creditsFor } from "../src/lib/claude/credits.ts";
import { createMockClaude } from "../src/lib/claude/mock.ts";
import { createClaudeService, type ClaudeStore, type EpochHook, type FinishArgs, type JobRow, type StartArgs } from "../src/lib/claude/service.ts";
import { createEpochClient, EpochError } from "../src/lib/epoch/client.ts";
import { planFromTimeline, platformFor, transcriptFromText, type EtsTimeline } from "../src/lib/epoch/convert.ts";
import { createEpochPlanner, parseMode, type EpochRun } from "../src/lib/epoch/planner.ts";
import { parsePlan } from "../src/lib/render/spec.ts";

const r = (seconds: number) => ({ value: Math.round(seconds * 1000), rate: 1000 });

const TEXT = [
  "Language: en (detected, 98%) · duration 12.00 s · faster-whisper small",
  "[0.00–2.00] So@0.00 here's@0.40 the@0.80 thing@1.10",
  "[5.00–7.00] money@5.00 matters@5.60",
].join("\n");

// ── converters ──────────────────────────────────────────────────────────────

test("Era's transcript text becomes Epoch words with ends", () => {
  const t = transcriptFromText(TEXT)!;
  assert.equal(t.language, "en");
  assert.equal(t.duration, 12);
  assert.deepEqual(t.segments[0].words.map((w) => [w.text, w.start, w.end]), [["So", 0, 0.4], ["here's", 0.4, 0.8], ["the", 0.8, 1.1], ["thing", 1.1, 2]]);
  assert.deepEqual(t.segments[1].words.at(-1), { text: "matters", start: 5.6, end: 7, probability: 1 });
  // a long transcript stored without word times: the words are spread over the line
  const compact = transcriptFromText("Language: ar (detected, 90%) · duration 4.00 s · faster-whisper medium · word times omitted\n[0.00–4.00] واحد اتنين")!;
  assert.deepEqual(compact.segments[0].words.map((w) => [w.start, w.end]), [[0, 2], [2, 4]]);
  assert.equal(transcriptFromText("Language: en · duration 1.00 s\nNo speech was detected in the footage."), null);
});

test("an Epoch timeline becomes an Era plan in source seconds", () => {
  const tl: EtsTimeline = {
    id: "tl_1",
    title: "Money mistake",
    metadata: { created_by: "heuristic" },
    tracks: [
      { kind: "video", items: [
        { type: "clip", timeline_start: r(2), source_in: r(5), source_out: r(7) }, // second on the timeline
        { type: "clip", timeline_start: r(0), source_in: r(0), source_out: r(2) },
      ] },
      { kind: "captions", items: [{ type: "captions", timeline_start: r(0), preset: "karaoke", words: [
        { text: "So", start: r(0), end: r(0.4) }, { text: "here's", start: r(0.4), end: r(0.8) },
        { text: "money", start: r(2), end: r(2.6) }, { text: "matters", start: r(2.6), end: r(4) },
      ] }] },
      { kind: "text", items: [{ type: "text", text: "Don't do this", timeline_start: r(2.2), duration: r(1) }] },
      { kind: "audio", enabled: false, items: [] },
    ],
  };
  const plan = planFromTimeline(tl);
  assert.deepEqual(plan.clips, [{ in: 0, out: 2 }, { in: 5, out: 7 }]);
  // the jump between clips splits the caption line; times are mapped back to the source
  assert.deepEqual(plan.captions, [
    { start: 0, end: 0.799, text: "So here's", template: "Karaoke" },
    { start: 5, end: 6.999, text: "money matters", template: "Karaoke" },
  ]);
  assert.deepEqual(plan.overlays, [{ start: 5.2, end: 6.199, type: "text", detail: "'Don’t do this'" }]);
  assert.match(plan.notes!, /Epoch's editor/);
  assert.ok(parsePlan(JSON.stringify(plan)).ok, "Era's renderer reads it");
});

test("a number's call-out and its counter are drawn once, and different texts still take turns", () => {
  const tl = (graphics: unknown[]) => ({
    id: "tl_1", title: "t", metadata: { created_by: "heuristic" },
    tracks: [
      { kind: "video", items: [{ type: "clip", timeline_start: r(0), source_in: r(0), source_out: r(10) }] },
      { kind: "motion_graphics", items: graphics },
    ],
  }) as unknown as EtsTimeline;
  const callout = (text: string, at: number, d: number) => ({ type: "motion_graphic", kind: "callout", timeline_start: r(at), duration: r(d), params: { text } });
  const shown = (g: unknown[]) => planFromTimeline(tl(g)).overlays.map((o) => [o.detail, o.start, o.end]);
  assert.deepEqual(shown([callout("3", 2, 2), callout("3", 2, 1.7)]), [["[primitive:stat_pop] '3'", 2, 3.999]]);
  assert.deepEqual(shown([callout("3", 2, 1), callout("3", 2.1, 2)]), [["[primitive:stat_pop] '3'", 2, 4.099]]);
  assert.deepEqual(shown([callout("3", 2, 2), callout("5", 3, 2)]), [["[primitive:stat_pop] '3'", 2, 3], ["[primitive:stat_pop] '5'", 3, 4.999]]);
  assert.deepEqual(shown([callout("3", 1, 1), callout("3", 5, 1)]), [["[primitive:stat_pop] '3'", 1, 1.999], ["[primitive:stat_pop] '3'", 5, 5.999]]);
});

test("platform and mode parsing", () => {
  assert.equal(platformFor("Captions please\n\nFormat: 16:9"), "youtube");
  assert.equal(platformFor("for my reels"), "reels");
  assert.equal(platformFor("a youtube short"), "shorts");
  assert.equal(platformFor("Format: 1:1"), "custom");
  assert.equal(platformFor("anything"), "tiktok");
  assert.equal(parseMode(" ON "), "on");
  assert.equal(parseMode("maybe"), "off");
  assert.equal(parseMode(undefined), "off");
});

// ── the client ──────────────────────────────────────────────────────────────

test("the client sends the service token for one user, uploads in parts and reports Epoch's errors", async () => {
  const calls: { url: string; method: string; headers: Headers; body: unknown }[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body });
    if (url.endsWith("/v1/assets/uploads")) return Response.json({ asset_id: "as_1", upload_id: "up", part_size: 4, part_count: 3, parts: [{ number: 1, url: "https://r2/p1" }] }, { status: 201 });
    if (url.includes("/parts?numbers=")) return Response.json({ parts: [{ number: 2, url: "https://r2/p2" }, { number: 3, url: "https://r2/p3" }] });
    if (url.startsWith("https://r2/")) return new Response(null, { status: 200, headers: { etag: `"e${url.at(-1)}"` } });
    if (url.endsWith("/complete")) return Response.json({ id: "as_1", status: "processing" });
    if (url.endsWith("/v1/edits")) return Response.json({ type: "about:blank", code: "asset_not_ready", detail: "The footage is still being processed." }, { status: 409 });
    return new Response("{}", { status: 404 });
  }) as typeof fetch;
  const c = createEpochClient({ url: "https://epoch.test/", token: "svc" }, f);
  const bytes = new TextEncoder().encode("0123456789");
  const asset = await c.upload("u1", { name: "a.mp4", size: 10, contentType: "video/mp4", read: async (s, e) => bytes.slice(s, e) }, transcriptFromText(TEXT)!);
  assert.equal(asset.id, "as_1");
  const api = calls.filter((x) => x.url.startsWith("https://epoch.test"));
  assert.ok(api.every((x) => x.headers.get("authorization") === "Bearer svc" && x.headers.get("x-epoch-user") === "u1"));
  const puts = calls.filter((x) => x.method === "PUT");
  assert.deepEqual(puts.map((p) => new TextDecoder().decode(p.body as Uint8Array)), ["0123", "4567", "89"]);
  const complete = JSON.parse(String(api.at(-1)!.body));
  assert.deepEqual(complete.parts, [{ number: 1, etag: "e1" }, { number: 2, etag: "e2" }, { number: 3, etag: "e3" }]);
  assert.equal(complete.transcript.segments.length, 2);
  await assert.rejects(c.edit("u1", { assetId: "as_1", style: "popup", platform: "tiktok", prompt: "", transcript: complete.transcript, idempotencyKey: "j" }),
    (e: unknown) => e instanceof EpochError && e.status === 409 && e.code === "asset_not_ready"); // prettier-ignore
});

// ── the switch inside the Claude service ───────────────────────────────────

type Store = ClaudeStore & { finishes: FinishArgs[]; jobs: Map<string, JobRow> };
function store(): Store {
  const jobs = new Map<string, JobRow>();
  const finishes: FinishArgs[] = [];
  let n = 0;
  return {
    jobs, finishes,
    async startJob(a: StartArgs) {
      const job: JobRow = {
        id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, user_id: a.userId, kind: a.kind, job_type: a.type, parent_job_id: a.parentJobId,
        routed_model: a.model, model: a.model, status: "running", low_balance: false, queued_reason: null, credits_tenths: creditsFor(a.type, a.model),
        refunded: false, est_cost_usd: a.est[a.model] ?? 0, cost_usd: null, input: a.input, output: null, error: null,
        created_at: "2026-10-27T00:00:00Z", started_at: null, finished_at: null,
      };
      jobs.set(job.id, job);
      return { ok: true, job, balance_tenths: 100 };
    },
    async finishJob(a) {
      finishes.push(a);
      const job = { ...jobs.get(a.jobId)!, status: a.ok ? "succeeded" : "failed", cost_usd: a.costUsd, output: a.output, error: a.error } as JobRow;
      jobs.set(job.id, job);
      return job;
    },
    async getJob(id) { return jobs.get(id) ?? null; },
    async getThread(exportId) { return [...jobs.values()].filter((j) => j.id === exportId || j.parent_job_id === exportId); },
    async beginTranscript() { return false; },
    async setTranscriptSandbox() {},
    async finishTranscript() { return null; },
    async claimQueued() { return []; },
  };
}

const EPOCH_PLAN = JSON.stringify({ title: "by Epoch", clips: [{ in: 0, out: 2 }], captions: [], overlays: [] });
function hook(mode: "off" | "shadow" | "on", plan: string | null = EPOCH_PLAN) {
  const seen = { planned: 0, shadowed: [] as JobRow[] };
  const h: EpochHook = {
    applies: (job) => job.job_type === "export",
    modeFor: async () => mode,
    plan: async () => (seen.planned++, plan),
    shadow: (job) => void seen.shadowed.push(job),
  };
  return { h, seen };
}

test("on: Epoch plans with no Claude cost; when Epoch can't, Claude does", async () => {
  const s = store();
  const { h, seen } = hook("on");
  const svc = createClaudeService({ store: s, client: createMockClaude(), epoch: h });
  const a = await svc.submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT });
  assert.ok(a.ok);
  assert.deepEqual(JSON.parse(a.job.output!), { ...JSON.parse(EPOCH_PLAN), planner: "epoch" });
  assert.equal(s.finishes[0].costUsd, 0);
  assert.equal(s.finishes[0].usage.input_tokens, 0);
  assert.equal(seen.planned, 1);

  const s2 = store();
  const fallback = hook("on", null);
  const b = await createClaudeService({ store: s2, client: createMockClaude(), epoch: fallback.h }).submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT });
  assert.ok(b.ok && b.job.output !== EPOCH_PLAN && JSON.parse(b.job.output!).captions, "Claude's plan");
  assert.ok(s2.finishes[0].costUsd > 0);
  // The downgrade is recorded on the plan, not hidden.
  assert.equal(JSON.parse(b.job.output!).planner, "vivi");
  assert.equal(JSON.parse(b.job.output!).plannerFallbackReason, "Era's editing engine returned no plan");

  const s3 = store();
  const broken: EpochHook = { ...fallback.h, plan: async () => { throw new Error("tunnel down"); } };
  const c = await createClaudeService({ store: s3, client: createMockClaude(), epoch: broken }).submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT });
  assert.ok(c.ok);
  assert.match(JSON.parse(c.job.output!).plannerFallbackReason, /tunnel down/);
});

test("shadow: the customer gets Claude's plan and Epoch is asked afterwards; off and own-key jobs never reach Epoch", async () => {
  const s = store();
  const shadowed: JobRow[] = [];
  const h: EpochHook = { applies: () => true, modeFor: async () => "shadow", plan: async () => assert.fail("not in shadow"), shadow: (j) => void shadowed.push(j) };
  const a = await createClaudeService({ store: s, client: createMockClaude(), epoch: h }).submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT });
  assert.ok(a.ok && a.job.status === "succeeded");
  assert.equal(shadowed.length, 1);
  assert.equal(shadowed[0].output, a.job.output);

  let asked = 0;
  const off: EpochHook = { applies: () => true, modeFor: async () => (asked++, "off"), plan: async () => assert.fail("off"), shadow: () => assert.fail("off") };
  const b = await createClaudeService({ store: store(), client: createMockClaude(), epoch: off }).submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT });
  assert.ok(b.ok && b.job.status === "succeeded" && asked === 1);

  const own: EpochHook = { applies: () => true, modeFor: async () => assert.fail("own key stays on Claude"), plan: async () => null, shadow: () => assert.fail("own key") };
  const c = await createClaudeService({ store: store(), client: createMockClaude(), epoch: own, byok: async () => createMockClaude() })
    .submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT });
  assert.ok(c.ok && c.job.status === "succeeded");
});

// ── the planner (Epoch side of the switch) ─────────────────────────────────

function job(over: Partial<JobRow> = {}): JobRow {
  return {
    id: "00000000-0000-4000-8000-000000000001", user_id: "u1", kind: "caption_only", job_type: "export", parent_job_id: null, routed_model: "claude-haiku-5-5",
    model: "claude-haiku-5-5", status: "running", low_balance: false, queued_reason: null, credits_tenths: 10, refunded: false, est_cost_usd: 0.01, cost_usd: null,
    input: { kind: "caption_only", type: "export", prompt: "captions\n\nFormat: 9:16", transcript: TEXT, media: { key: "uploads/u1/a.mp4" } },
    output: null, error: null, created_at: "2026-10-27T00:00:00Z", started_at: null, finished_at: null, ...over,
  };
}

const TIMELINE: EtsTimeline = { id: "tl_9", title: "t", metadata: { created_by: "heuristic" },
  tracks: [{ kind: "video", items: [{ type: "clip", timeline_start: r(0), source_in: r(0), source_out: r(2) }] }] }; // prettier-ignore

function fakeEpoch(overrides: Record<string, unknown> = {}) {
  const calls: string[] = [];
  const client = {
    upload: async () => (calls.push("upload"), { id: "as_9", status: "processing" }),
    waitReady: async () => (calls.push("ready"), { id: "as_9", status: "ready" }),
    edit: async () => (calls.push("edit"), { id: "tl_9", timeline: TIMELINE, critique: { score: 82 }, valid: true }),
    revise: async () => (calls.push("revise"), { timeline: TIMELINE, explanation: "Captions are now yellow." }),
    reviewPair: async () => (calls.push("pair"), { id: "rvp_1" }),
    final: async () => (calls.push("final"), { recorded: true }),
    ...overrides,
  };
  return { client: client as never, calls };
}

function planner(client: never, runs = new Map<string, EpochRun>()) {
  return createEpochPlanner({
    client, defaultMode: "shadow", userMode: async (u) => (u === "pinned" ? "on" : null),
    footage: async () => ({ name: "a.mp4", size: 3, contentType: "video/mp4", read: async () => new Uint8Array(3) }),
    record: async (run) => void runs.set(run.job_id, run), runFor: async (id) => runs.get(id) ?? null, now: () => 1000,
  });
}

test("planner: on plans via Epoch and records the run; a revision goes to the same Epoch timeline", async () => {
  const runs = new Map<string, EpochRun>();
  const { client, calls } = fakeEpoch();
  const p = planner(client, runs);
  assert.equal(await p.modeFor("pinned"), "on");
  assert.equal(await p.modeFor("anyone"), "shadow");
  const out = await p.plan(job());
  assert.deepEqual(JSON.parse(out!).clips, [{ in: 0, out: 2 }]);
  assert.deepEqual(calls, ["upload", "ready", "edit"]);
  const run = runs.get(job().id)!;
  assert.equal(run.used, true);
  assert.equal(run.epoch_timeline_id, "tl_9");
  assert.equal(run.critique_score, 82);

  const rev = job({ id: "00000000-0000-4000-8000-000000000002", job_type: "revision", parent_job_id: job().id, input: { kind: "caption_only", type: "revision", prompt: "yellow captions" } });
  const revised = await p.plan(rev);
  assert.equal(JSON.parse(revised!).notes, "Captions are now yellow.");
  assert.ok(calls.includes("revise"));
  // a revision of a Claude-planned export stays on Claude
  assert.equal(await p.plan({ ...rev, parent_job_id: "00000000-0000-4000-8000-00000000dead" }), null);
});

test("planner: failures fall back to Claude and are recorded; shadow makes a review pair; export tells Epoch once", async () => {
  const runs = new Map<string, EpochRun>();
  const down = fakeEpoch({ upload: async () => { throw new EpochError(503, "down", "Epoch is down"); } });
  assert.equal(await planner(down.client, runs).plan(job()), null);
  assert.equal(runs.get(job().id)!.status, "failed");
  assert.match(runs.get(job().id)!.error!, /down/);
  assert.equal(await planner(down.client, runs).plan(job({ input: { kind: "caption_only", type: "export", prompt: "x" } })), null, "no transcript or footage");

  const ok = fakeEpoch();
  const shadowRuns = new Map<string, EpochRun>();
  await planner(ok.client, shadowRuns).shadow(job({ status: "succeeded", output: JSON.stringify({ clips: [{ in: 0, out: 1 }] }) }));
  const s = shadowRuns.get(job().id)!;
  assert.equal(s.mode, "shadow");
  assert.equal(s.used, false);
  assert.equal(s.review_pair_id, "rvp_1");
  await planner(ok.client, shadowRuns).shadow(job({ status: "failed" }));
  assert.equal(ok.calls.filter((c) => c === "edit").length, 1, "failed jobs are not shadowed");

  // exported: only for Epoch-planned exports, once
  const exp = fakeEpoch();
  const used = new Map<string, EpochRun>([[job().id, { job_id: job().id, user_id: "u1", mode: "on", status: "ok", used: true, epoch_timeline_id: "tl_9" }]]);
  let sent = false;
  const mark = async () => (sent ? false : (sent = true));
  await planner(exp.client, used).exported(job().id, "u1", mark);
  await planner(exp.client, used).exported(job().id, "u1", mark);
  await planner(exp.client, used).exported(job().id, "someone-else", async () => true);
  assert.deepEqual(exp.calls, ["final"]);
});

test("planner: an Epoch plan Era's renderer can't read is never stored: the other planner takes the edit", async () => {
  const runs = new Map<string, EpochRun>();
  const far: EtsTimeline = { id: "tl_far", tracks: [{ kind: "video", items: [{ type: "clip", timeline_start: r(0), source_in: r(0), source_out: r(10_000_000) }] }] };
  const bad = fakeEpoch({ edit: async () => ({ id: "tl_far", timeline: far, critique: { score: 50 }, valid: true }) });
  assert.equal(await planner(bad.client, runs).plan(job()), null);
  assert.equal(runs.get(job().id)!.status, "failed");
  assert.match(runs.get(job().id)!.error!, /renderer can read/);
  // a long title is trimmed rather than failing the plan
  const long = fakeEpoch({ edit: async () => ({ id: "tl_9", timeline: { ...TIMELINE, title: "x".repeat(500) }, critique: { score: 80 }, valid: true }) });
  const out = await planner(long.client).plan(job());
  assert.equal(JSON.parse(out!).title.length, 300);
});
