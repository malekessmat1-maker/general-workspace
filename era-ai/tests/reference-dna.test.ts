import { test } from "node:test";
import assert from "node:assert/strict";
import { creditsFor } from "../src/lib/claude/credits.ts";
import { createMockClaude } from "../src/lib/claude/mock.ts";
import { createClaudeService, type ClaudeStore, type EpochHook, type FinishArgs, type JobRow, type StartArgs } from "../src/lib/claude/service.ts";
import { bodySchema } from "../src/lib/claude/job-body.ts";
import { buildRequest } from "../src/lib/claude/prompt.ts";
import { createEpochClient } from "../src/lib/epoch/client.ts";
import type { EtsTimeline } from "../src/lib/epoch/convert.ts";
import { createEpochPlanner, referenceStyleName, type EpochRun } from "../src/lib/epoch/planner.ts";
import { dnaEditFields, dnaNoSfx, promptForJob, withCaptionTemplate } from "../src/lib/epoch/dna-map.ts";
import { activeDnaFrom } from "../src/lib/dna-active-core.ts";
import { blankDna, parseDna, type Dna } from "../src/lib/dna.ts";
import { briefToDna } from "../src/lib/brief-dna.ts";
import { parsePlan, scenePalette } from "../src/lib/render/spec.ts";

const TEXT = [
  "Language: en (detected, 98%) · duration 12.00 s · faster-whisper small",
  "[0.00–2.00] So@0.00 here's@0.40 the@0.80 thing@1.10",
  "[5.00–7.00] money@5.00 matters@5.60",
].join("\n");
const r = (seconds: number) => ({ value: Math.round(seconds * 1000), rate: 1000 });
const JOB_ID = "00000000-0000-4000-8000-000000000001";
const REF = { key: "uploads/u1/refs/videos/2026-12-27/ab12cd34-ref.mp4", name: "ref.mp4", duration: 14.2, analysis: { cuts: [{ start: 0, end: 1.2 }, { start: 1.2, end: 2.5 }], avgShotSec: 1.3, pace: "aggressive" as const, summary: "fast" } };

function dna(over: Partial<Dna> = {}): Dna {
  return { ...blankDna("Malek punchy"), id: "dna_abc12345", ...over };
}

// ── the job body ────────────────────────────────────────────────────────────

test("job body: a reference is its own field (key, name, duration, analysis), never frames", () => {
  const ok = bodySchema.safeParse({ type: "export", prompt: "edit it", media: { key: "uploads/u1/a.mp4" }, reference: REF });
  assert.ok(ok.success);
  assert.deepEqual(ok.data.reference?.analysis?.cuts.length, 2);
  assert.equal(ok.data.frames, undefined);
  // only a reference video key (uploads/<user>/refs/videos/…) is a reference
  assert.equal(bodySchema.safeParse({ type: "export", prompt: "x", reference: { ...REF, key: "uploads/u1/a.mp4" } }).success, false);
  assert.equal(bodySchema.safeParse({ type: "export", prompt: "x", reference: { ...REF, key: "uploads/u1/refs/videos/../../x.mp4" } }).success, true, "the route's own check (isOwnReferenceKey) refuses .. paths");
  // the prompt may be empty here (the route decides: only footage with a DNA on goes ahead)
  const empty = bodySchema.safeParse({ type: "export", prompt: "", media: { key: "uploads/u1/a.mp4" } });
  assert.ok(empty.success);
});

test("no more prompting: footage with no words and a DNA on is a full edit in the DNA's style", () => {
  const d = dna();
  assert.match(promptForJob("Format: 9:16", d, true)!, /^Edit this footage .*Era DNA “Malek punchy”[\s\S]*\n\nFormat: 9:16$/);
  assert.match(promptForJob("", d, true)!, /Era DNA/);
  assert.equal(promptForJob("Format: 9:16", null, true), null, "no DNA: words are needed");
  assert.equal(promptForJob("", d, false), null, "no footage (or a revision): words are needed");
  assert.equal(promptForJob("make it fast\n\nFormat: 9:16", d, true), "make it fast\n\nFormat: 9:16", "words of their own are kept");
});

// ── DNA as Epoch's fields ───────────────────────────────────────────────────

test("DNA → Epoch fields: pacing, brand, caption look, stock; skipped what Epoch can't do", () => {
  const d = dna({ style: { pacing: "punchy", transitions: ["cuts"], typography: "condensed", zooms: "none" }, avoid: ["stock", "emoji", "meme-sfx"] });
  const f = dnaEditFields(d, { prompt: "edit this\n\nFormat: 9:16", hasBrandKit: false });
  assert.equal(f.style, "viral_talking_head");
  assert.equal(f.brand?.font_family, "Bebas Neue");
  assert.equal(f.brand?.accent, d.captions.highlight.toUpperCase());
  assert.equal(f.captionTemplate, "Highlighter"); // blank DNA's caption look is "highlight"
  assert.equal(f.stockBroll, false);
  assert.ok(f.skipped.some((s) => /zooms/.test(s)) && f.skipped.some((s) => /emoji/.test(s)));
  assert.equal(dnaNoSfx(d, "edit this"), true);
});

test("the customer's own words beat the DNA", () => {
  const d = dna({ style: { pacing: "punchy", transitions: [], typography: "grotesk", zooms: "punch" }, avoid: ["stock", "meme-sfx"] });
  const f = dnaEditFields(d, { prompt: "a cinematic light edit with karaoke captions in #FF0000, add stock footage", hasBrandKit: false });
  assert.equal(f.style, undefined);
  assert.equal(f.captionTemplate, undefined);
  assert.equal(f.brand, undefined);
  assert.equal(f.stockBroll, undefined);
  assert.equal(dnaNoSfx(d, "add sound effects on the cuts"), false);
  // a style picked for the edit, and a learned reference, beat the DNA's pacing too
  assert.equal(dnaEditFields(d, { prompt: "x", epoch: { style: "popup" }, hasBrandKit: false }).style, undefined);
  assert.equal(dnaEditFields(d, { prompt: "x", hasBrandKit: false, hasReference: true }).style, undefined);
  // a brand kit stays in charge of a DNA without a brand of its own; a DNA with its own brand (Style Test) wins
  assert.equal(dnaEditFields(d, { prompt: "x", hasBrandKit: true }).brand, undefined);
  const withBrand = dna({ brand: { primary: "#112233", fontFamily: "Poppins", logoKey: "brand/u1/logo-abc.png" } });
  const fb = dnaEditFields(withBrand, { prompt: "x", hasBrandKit: true });
  assert.equal(fb.brand?.primary, "#112233");
  assert.equal(fb.brand?.font_family, "Poppins");
  assert.equal(fb.logoKey, "brand/u1/logo-abc.png");
});

test("caption look lands on every caption line; the plan stays renderable", () => {
  const plan = { clips: [{ in: 0, out: 2 }], captions: [{ start: 0, end: 1, text: "hi", template: "Clean Pop" }], overlays: [] };
  const out = withCaptionTemplate(plan, "Vu Blue");
  assert.equal(out.captions[0].template, "Vu Blue");
  assert.ok(parsePlan(JSON.stringify(out)).ok);
});

test("active DNA: read from the account's records; none, unknown or deleted is null", async () => {
  const d = dna();
  const store = new Map<string, unknown>([["prefs/active-dna", { id: d.id }], [`dna/${d.id}`, { dna: d, savedAt: "x" }]]);
  const read = async (c: string, n: string) => store.get(`${c}/${n}`) ?? null;
  assert.equal((await activeDnaFrom(read))?.name, "Malek punchy");
  store.delete(`dna/${d.id}`);
  assert.equal(await activeDnaFrom(read), null);
  assert.equal(await activeDnaFrom(async () => ({ id: "../../x" })), null);
  assert.equal(await activeDnaFrom(async () => { throw new Error("down"); }), null);
});

test("Style Test → DNA: a valid profile with the brand (logo, fonts, colours)", () => {
  const dnaFromBrief = briefToDna({
    version: 2,
    captions: { style: "vu-blue", animation: "pop", textColor: "#FFFFFF", highlightColor: "#3B6CFF", size: "m", position: "bottom", wordsPerLine: "few", speed: 1 },
    motion: { types: ["type1", "type2"], elements: [] },
    palette: { id: "custom", colors: ["#112233", "#445566", "#0A0A0A", "#FFCC00"] },
    brand: { logoKey: "brand/u1/logo-abcd.png", fontFamily: "Anton", bodyFont: "Inter" },
  } as never, { name: "My Style Test" });
  const parsed = parseDna(dnaFromBrief);
  assert.ok(parsed, "passes the DNA schema");
  assert.equal(parsed.captions.style, "vu-blue");
  assert.deepEqual(parsed.brand, { primary: "#112233", secondary: "#445566", accent: "#FFCC00", logoKey: "brand/u1/logo-abcd.png", fontFamily: "Anton", bodyFont: "Inter" });
  const f = dnaEditFields(parsed, { prompt: "x", hasBrandKit: false });
  assert.equal(f.captionTemplate, "Vu Blue");
  assert.equal(f.brand?.font_family, "Anton");
});

// ── the service: DNA and reference on the job and its output ────────────────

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
        created_at: "2026-12-27T00:00:00Z", started_at: null, finished_at: null,
      };
      jobs.set(job.id, job);
      return { ok: true, job, balance_tenths: 100 };
    },
    async finishJob(a) {
      finishes.push(a);
      const job = { ...jobs.get(a.jobId)!, status: a.ok ? "succeeded" : "failed", output: a.output, error: a.error } as JobRow;
      jobs.set(job.id, job);
      return job;
    },
    async getJob(id) { return jobs.get(id) ?? null; },
    async getThread(exportId) { return [...jobs.values()].filter((j) => j.id === exportId || j.parent_job_id === exportId); },
    async beginTranscript() { return false; },
    async setTranscriptSandbox() {},
    async finishTranscript() { return null; },
    async claimQueued() { return []; },
  }; // prettier-ignore
}

test("service: the server's DNA is on the job, applied (no sfx) and recorded on the output; the reference is kept for changes", async () => {
  const s = store();
  const d = dna({ avoid: ["meme-sfx"] });
  const svc = createClaudeService({ store: s, client: createMockClaude() });
  const a = await svc.submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT, dna: d, reference: REF });
  assert.ok(a.ok);
  assert.equal(a.job.input.dna?.id, d.id);
  assert.equal(a.job.input.noSfx, true);
  assert.deepEqual(a.job.input.reference, REF);
  assert.equal(a.job.input.frames, undefined, "reference stills are never frames");
  const out = JSON.parse(a.job.output!);
  assert.equal(out.dnaId, d.id);
  assert.equal(out.dnaName, d.name);
  assert.equal(out.referenceUsed, false);
  assert.match(out.referenceReason, /isn't on/);
  assert.match(out.brand.accent, /^#[0-9A-F]{6}$/);
  assert.ok(parsePlan(a.job.output).ok);
  // the planner (Claude) reads the DNA brief and the reference once, from the server, not from the prompt
  const req = JSON.stringify(buildRequest("claude-haiku-5-5" as never, a.job.input));
  assert.match(req, /ERA DNA/);
  assert.match(req, /Style reference video \\"ref.mp4\\"/);
  // a change in the same chat keeps the export's reference
  const rev = await svc.submit({ userId: "u1", kind: "caption_only", type: "revision", parentJobId: a.job.id, prompt: "tighter", dna: d });
  assert.ok(rev.ok);
  assert.deepEqual(rev.job.input.reference, REF);
  // the DNA's colours are the renderer's default palette; a colour the overlay names still wins
  assert.deepEqual(scenePalette("a card", out.brand), out.brand);
  assert.notDeepEqual(scenePalette("a red card", out.brand), out.brand);
});

test("service: Epoch's own reference outcome is kept on the output", async () => {
  const s = store();
  const planned = JSON.stringify({ clips: [{ in: 0, out: 2 }], captions: [], overlays: [], referenceUsed: true, referenceReason: "learned" });
  const h: EpochHook = { applies: () => true, modeFor: async () => "on", plan: async () => planned, shadow: () => undefined };
  const a = await createClaudeService({ store: s, client: createMockClaude(), epoch: h }).submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "x", transcript: TEXT, reference: REF });
  assert.ok(a.ok);
  const out = JSON.parse(a.job.output!);
  assert.equal(out.referenceUsed, true);
  assert.equal(out.referenceReason, "learned");
});

// ── the planner: import → learn → poll → edit with my_style (real client, mocked fetch) ──────────

const TIMELINE: EtsTimeline = {
  id: "tl_9", title: "t", metadata: { created_by: "heuristic" },
  tracks: [
    { kind: "video", items: [{ type: "clip", timeline_start: r(0), source_in: r(0), source_out: r(2) }] },
    { kind: "captions", items: [{ type: "captions", preset: "pop_bold", words: [{ text: "So", start: r(0), end: r(0.4) }, { text: "here's", start: r(0.4), end: r(0.8) }] }] },
  ],
} as EtsTimeline;

function epochFetch(learn: "ready" | "failed" | "never" | "error") {
  const calls: { method: string; path: string; body: unknown }[] = [];
  let polls = 0;
  const f = (async (url: string | URL, init?: RequestInit) => {
    const u = new URL(String(url));
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    calls.push({ method, path: u.pathname, body });
    const p = u.pathname;
    if (p === "/v1/assets/uploads") return Response.json({ asset_id: "as_main", upload_id: "up1", part_size: 100, part_count: 1, parts: [{ number: 1, url: "https://parts.test/1" }] });
    if (u.host === "parts.test") return new Response(null, { status: 200, headers: { etag: "e1" } });
    if (p.endsWith("/complete")) return Response.json({ id: "as_main", status: "processing" });
    if (p === "/v1/assets/import") return Response.json({ id: body.filename === "ref.mp4" ? "as_ref" : "as_main", status: "processing" });
    if (p.startsWith("/v1/assets/") && method === "GET") return Response.json({ id: p.split("/").pop(), status: "ready" });
    if (p.endsWith("/learn")) {
      if (learn === "error") return Response.json({ code: "bad_video", detail: "nope" }, { status: 409 });
      return Response.json({ name: decodeURIComponent(p.split("/")[3]), learned: { status: "queued", videos: body.asset_ids, measured: 0, progress: 0, card: [], tweaks: {} } }, { status: 202 });
    }
    if (p.startsWith("/v1/my-styles/") && method === "GET") {
      polls++;
      const status = learn === "never" ? "measuring" : polls < 2 ? "measuring" : learn;
      return Response.json({
        name: "ref", learned: {
          status, videos: ["as_ref"], measured: 1, progress: 1, card: ["Very fast cuts (0.8 s per shot)", "Big yellow uppercase captions"], tweaks: {},
          error: status === "failed" ? "none of the videos could be measured" : null,
          profile: { shot_median_s: 0.8, edits_per_min: 70, punch_ins_per_min: 6, grade: { saturation: 0.41, warmth: 0.08 } },
          pack: status === "ready" ? { id: "learned-abc", captions: { color: "#FFE14D", uppercase: true, font_size: 96 } } : null,
        },
      }); // prettier-ignore
    }
    if (p.startsWith("/v1/my-styles/") && method === "DELETE") return Response.json({ deleted: true });
    if (p === "/v1/edits") return Response.json({ edits: [{ id: "tl_9", timeline: TIMELINE, critique: { score: 80 }, valid: true }] });
    return Response.json({ code: "nope" }, { status: 404 });
  }) as typeof fetch;
  return { f, calls };
}

function referencePlanner(f: typeof fetch, runs = new Map<string, EpochRun>()) {
  let t = 0;
  return createEpochPlanner({
    client: createEpochClient({ url: "https://epoch.test", token: "svc" }, f),
    defaultMode: "on", userMode: async () => null,
    footage: async (key) => ({ name: key.split("/").pop()!, size: 10, contentType: "video/mp4", read: async () => new Uint8Array(10) }),
    readUrl: async (key) => `https://r2.test/${key}`,
    record: async (run) => void runs.set(run.job_id, run), runFor: async (id) => runs.get(id) ?? null,
    now: () => t, sleep: async (ms) => void (t += ms), referencePollMs: 1_000, referenceTimeoutMs: 5_000,
  }); // prettier-ignore
}

function refJob(input: Partial<JobRow["input"]> = {}): JobRow {
  return {
    id: JOB_ID, user_id: "u1", kind: "caption_only", job_type: "export", parent_job_id: null, routed_model: "claude-haiku-5-5", model: "claude-haiku-5-5",
    status: "running", low_balance: false, queued_reason: null, credits_tenths: 10, refunded: false, est_cost_usd: 0, cost_usd: null,
    input: { kind: "caption_only", type: "export", prompt: "edit it\n\nFormat: 9:16", transcript: TEXT, media: { key: "uploads/u1/a.mp4", name: "a.mp4" }, reference: { ...REF }, ...input },
    output: null, error: null, created_at: "", started_at: null, finished_at: null,
  }; // prettier-ignore
}

test("planner: the reference is imported, learned under a job-scoped name, then the edit uses it as my_style", async () => {
  const { f, calls } = epochFetch("ready");
  const out = await referencePlanner(f).plan(refJob());
  assert.ok(out);
  const name = referenceStyleName(JOB_ID);
  assert.equal(name, `ref-${JOB_ID}`);
  const learnAt = calls.findIndex((c) => c.path === `/v1/my-styles/${name}/learn`);
  const editAt = calls.findIndex((c) => c.path === "/v1/edits");
  assert.ok(learnAt >= 0 && editAt > learnAt, "learn before edit");
  assert.deepEqual(calls[learnAt].body, { asset_ids: ["as_ref"], tweaks: {} });
  const edit = calls[editAt].body as Record<string, unknown>;
  assert.equal(edit.my_style, name);
  assert.equal(edit.style, undefined, "the learned pack fills the style");
  assert.ok(calls.some((c) => c.method === "DELETE" && c.path === `/v1/my-styles/${name}`), "the job's style is removed after the edit");
  const plan = JSON.parse(out);
  assert.equal(plan.referenceUsed, true);
  assert.match(plan.referenceReason, /learned/);
  assert.equal(plan.referenceStyle.pace.shotSeconds, 0.8);
  assert.equal(plan.referenceStyle.captions.color, "#FFE14D");
  assert.equal(plan.referenceStyle.zoomsPerMinute, 6);
  assert.deepEqual(plan.referenceStyle.summary.slice(0, 1), ["Very fast cuts (0.8 s per shot)"]);
  assert.ok(parsePlan(out).ok);
});

test("planner: learning fails, errors or times out → the edit goes on without it, referenceUsed false with why", async () => {
  for (const [mode, why] of [["failed", /couldn't learn.*none of the videos/], ["error", /couldn't read the reference/], ["never", /took too long/]] as const) {
    const { f, calls } = epochFetch(mode);
    const out = await referencePlanner(f).plan(refJob());
    assert.ok(out, `${mode}: still planned`);
    const plan = JSON.parse(out);
    assert.equal(plan.referenceUsed, false, mode);
    assert.match(plan.referenceReason, why);
    const edit = calls.find((c) => c.path === "/v1/edits")!.body as Record<string, unknown>;
    assert.equal(edit.my_style, undefined, `${mode}: no my_style`);
    assert.equal(typeof edit.style, "string");
  }
});

test("planner: the active DNA goes to Epoch as fields and is recorded on the plan", async () => {
  const { f, calls } = epochFetch("ready");
  const d = dna({ style: { pacing: "punchy", transitions: [], typography: "editorial", zooms: "punch" }, avoid: ["stock"], captions: { ...blankDna().captions, style: "vu-yellow" } });
  const out = await referencePlanner(f).plan(refJob({ reference: undefined, dna: d }));
  const edit = calls.find((c) => c.path === "/v1/edits")!.body as Record<string, unknown> & { brand: Record<string, unknown> };
  assert.equal(edit.style, "viral_talking_head");
  assert.equal(edit.stock_broll, false);
  assert.equal(edit.brand.font_family, "Playfair Display");
  assert.equal(edit.prompt, "edit it\n\nFormat: 9:16", "no DNA prose in Epoch's prompt");
  const plan = JSON.parse(out!);
  assert.equal(plan.dnaId, d.id);
  assert.equal(plan.dnaName, d.name);
  assert.ok(plan.dnaApplied.length >= 3);
  assert.ok(plan.captions.every((c: { template: string }) => c.template === "Vu Yellow"));
  assert.equal(calls.some((c) => c.path.endsWith("/learn")), false, "no reference, nothing learned");
});
