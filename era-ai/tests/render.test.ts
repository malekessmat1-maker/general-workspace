import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { JobRow } from "../src/lib/claude/service.ts";
import { createRenderService, hashRenderToken, type BeginArgs, type FinishResult, type RenderStore } from "../src/lib/render/service.ts";
import {
  aspectFromPrompt, buildRenderSpec, captionStyle, clipFrames, cutList, DIMENSIONS, FPS, mapRange, parsePlan, quotedKeywords,
  RenderSpecError, sceneIcons, scenePalette, zoomScale, type RenderPlan,
} from "../src/lib/render/spec.ts";
import { canTransition, effectiveStatus, MAX_ATTEMPTS, publicRender, stageProgress, startDecision, type RenderRow } from "../src/lib/render/status.ts";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const realPlanText = fixture("plan-full-motion-16x9.json");
const realTranscript = JSON.parse(fixture("transcript-era-talk.json"));
const realPlan = (() => {
  const p = parsePlan(realPlanText);
  if (!p.ok) throw new Error(p.reason);
  return p.plan;
})();
const plan = (p: Partial<RenderPlan>): RenderPlan => ({ clips: [], captions: [], overlays: [], ...p });

// ── Plan parsing ────────────────────────────────────────────────────────────

test("parsePlan: a real plan parses; an error plan, garbage or nothing can't be rendered", () => {
  assert.equal(parsePlan(realPlanText).ok, true);
  assert.equal(parsePlan('{"error":"No transcript was given."}').ok, false);
  assert.equal(parsePlan("not json").ok, false);
  assert.equal(parsePlan('{"clips":[{"in":"a","out":2}]}').ok, false);
  assert.equal(parsePlan(null).ok, false);
});

test("the shape comes from the export prompt's Format line (last one wins), 9:16 by default", () => {
  assert.equal(aspectFromPrompt("Cut the dead air\n\nFormat: 16:9"), "16:9");
  assert.equal(aspectFromPrompt("Format: 1:1\nFormat: 4:5"), "4:5");
  assert.equal(aspectFromPrompt("no format here"), "9:16");
  assert.equal(aspectFromPrompt("Format: 21:9"), "9:16");
  assert.deepEqual(DIMENSIONS["9:16"], { width: 1080, height: 1920 });
  assert.deepEqual(DIMENSIONS["16:9"], { width: 1920, height: 1080 });
});

test("caption templates map to the six styles; unknown ones fall back by edit style", () => {
  assert.equal(captionStyle("Vu Blue", "hybrid"), "vu_blue");
  assert.equal(captionStyle("vu-yellow", "hybrid"), "vu_yellow");
  assert.equal(captionStyle("Clean Pop", "caption_only"), "clean_pop");
  assert.equal(captionStyle("Karaoke", "other"), "karaoke");
  assert.equal(captionStyle("Neon Wobble", "caption_only"), "vu_blue");
  assert.equal(captionStyle(undefined, "full_motion"), "clean_pop");
});

test("punch-in scale from the description, clamped to 1.05–1.5", () => {
  assert.equal(zoomScale("Punch-in 120% on the hook"), 1.2);
  assert.equal(zoomScale("Aggressive punch-in 130%"), 1.3);
  assert.equal(zoomScale("push in"), 1.15);
  assert.equal(zoomScale("zoom to 300%"), 1.5);
  assert.equal(zoomScale("zoom 100%"), 1.15);
});

test("scene text is only what the plan quotes; descriptions are never drawn", () => {
  assert.deepEqual(quotedKeywords("'Apple' text pop at 12.80; light-streak on 'cinematic' at 15.34", 3), ["Apple"]); // 'cinematic' is a timing cue
  assert.deepEqual(quotedKeywords("'70%' slams in, held through 'discount.'", 6), ["70%"]);
  assert.deepEqual(quotedKeywords("everything cuts to black; 'Here's what's interesting.' sits alone", 3), ["Here's what's interesting."]);
  assert.deepEqual(quotedKeywords("a calm product silhouette with a heart", 3), []);
  assert.deepEqual(quotedKeywords("“70%” slams in", 6), ["70%"]);
  assert.deepEqual(sceneIcons("a price tag icon and pushy arrows pointing at a product box"), ["tag", "arrow", "box"]);
  assert.equal(scenePalette("loud red with yellow banners").accent, "#FF3B30");
  assert.equal(scenePalette("Clean white screen frame").bg, "#F4F3EF");
  assert.equal(scenePalette("nothing in particular").accent, "#5B7CFF");
});

// ── Cut list math ───────────────────────────────────────────────────────────

test("clips snap to whole frames; empty, reversed and too-short clips are dropped; the footage end clamps", () => {
  const c = clipFrames([{ in: 1.01, out: 2.5 }, { in: 3, out: 3.02 }, { in: 5, out: 4 }, { in: -1, out: 0.5 }, { in: 9, out: 12 }], 30, 10);
  assert.deepEqual(c, [{ inF: 30, outF: 75 }, { inF: 0, outF: 15 }, { inF: 270, outF: 300 }]);
});

test("cut list: pieces are contiguous on the output, keep plan order, and split exactly at punch-ins", () => {
  const clips = [{ inF: 100, outF: 200 }, { inF: 0, outF: 50 }]; // a hook that opens on a later line
  const pieces = cutList(clips, [{ startF: 150, endF: 180, scale: 1.2 }]);
  assert.deepEqual(pieces.map((p) => [p.srcInF, p.srcOutF, p.startF, p.zoom]), [
    [100, 150, 0, 1], [150, 180, 50, 1.2], [180, 200, 80, 1], [0, 50, 100, 1],
  ]);
  const total = pieces.reduce((n, p) => n + p.srcOutF - p.srcInF, 0);
  assert.equal(total, 150);
});

test("cut list: a punch-in sliver shorter than two frames is folded in, never a flash", () => {
  const pieces = cutList([{ inF: 0, outF: 100 }], [{ startF: 99, endF: 140, scale: 1.3 }, { startF: -10, endF: 1, scale: 1.2 }]);
  assert.ok(pieces.every((p) => p.srcOutF - p.srcInF >= 2), JSON.stringify(pieces));
  assert.equal(pieces.reduce((n, p) => n + p.srcOutF - p.srcInF, 0), 100);
});

test("mapRange: a caption over a removed pause closes up; one inside a cut disappears; repeated footage repeats it", () => {
  const pieces = cutList([{ inF: 0, outF: 30 }, { inF: 60, outF: 90 }, { inF: 0, outF: 15 }], []);
  // Over the gap 30–60: one occurrence from 20 to 40 on the output, plus the repeat at the end (20 > 15, so only the first part).
  assert.deepEqual(mapRange(pieces, 20, 70).map((o) => [o.startF, o.endF]), [[20, 40]]);
  // Entirely inside the removed stretch.
  assert.deepEqual(mapRange(pieces, 35, 55), []);
  // Footage used twice (the plan repeats 0–15 at the end).
  assert.deepEqual(mapRange(pieces, 0, 10).map((o) => [o.startF, o.endF]), [[0, 10], [60, 70]]);
});

// ── The real plan → spec ────────────────────────────────────────────────────

test("real full-motion plan (16:9, 55 s talking head): the spec matches the plan's cut, deterministic", () => {
  const spec = buildRenderSpec({ plan: realPlan, kind: "full_motion", aspect: aspectFromPrompt("…\n\nFormat: 16:9"), hasFootage: true, transcript: realTranscript });
  assert.equal(spec.width, 1920);
  assert.equal(spec.height, 1080);
  assert.equal(spec.fps, FPS);
  // The plan says 42.01 s; whole frames give 42.03 s.
  assert.ok(Math.abs(spec.duration - 42.01) < 0.1, String(spec.duration));
  assert.equal(spec.durationInFrames, spec.segments.reduce((n, s) => n + s.frames, 0));
  for (let i = 1; i < spec.segments.length; i++) assert.equal(spec.segments[i].startFrame, spec.segments[i - 1].startFrame + spec.segments[i - 1].frames);
  for (const s of spec.segments) assert.ok(Math.abs((s.srcOut - s.srcIn) * FPS - s.frames) < 1e-6);
  // Every punch-in landed on the footage: 1.2, 1.15, 1.3, 1.1, 1.25, 1.25, 1.2, 1.15.
  assert.deepEqual(spec.segments.filter((s) => s.zoom > 1).map((s) => s.zoom), [1.2, 1.15, 1.3, 1.1, 1.25, 1.25, 1.2, 1.15]);
  assert.equal(spec.zooms.length, 8);
  // All 32 captions are on screen, in order, never overlapping, inside the video.
  assert.equal(spec.captions.length, 32);
  for (let i = 0; i < spec.captions.length; i++) {
    const c = spec.captions[i];
    assert.ok(c.start >= 0 && c.end <= spec.duration + 1e-9 && c.end > c.start);
    if (i) assert.ok(spec.captions[i - 1].end <= c.start + 1e-9);
    assert.equal(c.words.length, c.text.split(" ").length);
    for (const w of c.words) assert.ok(w.start >= c.start - 1e-9 && w.end <= c.end + 1e-9);
  }
  assert.equal(spec.captions[0].start, 0); // the 4 s silent intro is gone
  assert.equal(spec.captions[0].style, "clean_pop");
  assert.equal(spec.captions[3].style, "vu_yellow");
  // Word timings come from the transcript where it lines up: "some of the most expensive brands" starts at 5.60 in the source.
  assert.ok(Math.abs(spec.captions[1].words[4].start - (6.58 - 4.0333)) < 0.05);
  // Motion: full-frame scenes (full_motion), the "70%" text pop over them, section changes as transitions.
  assert.equal(spec.scenes.filter((s) => s.fullFrame).length, 14);
  const pop = spec.scenes.find((s) => s.type === "text");
  assert.ok(pop && !pop.fullFrame && pop.keywords[0] === "70%");
  assert.equal(spec.scenes.filter((s) => s.transition).length, 4);
  assert.ok(spec.scenes.every((s) => s.start >= 0 && s.end <= spec.duration + 1e-9));
  // Deterministic: the same inputs give the same spec.
  assert.deepEqual(buildRenderSpec({ plan: realPlan, kind: "full_motion", aspect: "16:9", hasFootage: true, transcript: realTranscript }), spec);
  assert.ok(JSON.stringify(spec).length < 100_000);
});

test("the same plan as hybrid: graphics become cards over the footage; as caption-only: only text pops stay", () => {
  const hybrid = buildRenderSpec({ plan: realPlan, kind: "hybrid", aspect: "9:16", hasFootage: true, transcript: realTranscript });
  assert.ok(hybrid.scenes.every((s) => !s.fullFrame));
  assert.deepEqual(hybrid.safe, { top: 0.12, bottom: 0.2, left: 0.06, right: 0.14 }); // vertical: TikTok's buttons and description
  const captions = buildRenderSpec({ plan: realPlan, kind: "caption_only", aspect: "9:16", hasFootage: true, transcript: realTranscript });
  assert.deepEqual(captions.scenes.map((s) => s.type), ["text"]);
});

test("spec edge cases: no clips uses the whole footage; no footage only for full motion; cuts over 8 minutes are refused", () => {
  const whole = buildRenderSpec({ plan: plan({ captions: [{ start: 1, end: 2, text: "hi there" }] }), kind: "caption_only", aspect: "1:1", hasFootage: true, sourceDuration: 12 });
  assert.equal(whole.durationInFrames, 360);
  assert.deepEqual(whole.segments.map((s) => [s.srcIn, s.srcOut]), [[0, 12]]);
  assert.equal(whole.captions[0].words.length, 2);

  assert.throws(() => buildRenderSpec({ plan: plan({ clips: [{ in: 0, out: 5 }] }), kind: "hybrid", aspect: "9:16", hasFootage: false }), RenderSpecError);
  const anim = buildRenderSpec({ plan: plan({ duration: 8, overlays: [{ start: 0, end: 8, type: "graphic", detail: "'Hello'" }] }), kind: "full_motion", aspect: "9:16", hasFootage: false });
  assert.equal(anim.hasFootage, false);
  assert.equal(anim.durationInFrames, 240);
  assert.equal(anim.scenes[0].fullFrame, true);

  assert.throws(() => buildRenderSpec({ plan: plan({ clips: [{ in: 0, out: 9 * 60 }] }), kind: "other", aspect: "9:16", hasFootage: true, sourceDuration: 20 * 60 }), /longer than 8 minutes/);
  assert.equal(buildRenderSpec({ plan: plan({ clips: [{ in: 600, out: 1080 }] }), kind: "other", aspect: "9:16", hasFootage: true, sourceDuration: 20 * 60 }).duration, 480);
  assert.throws(() => buildRenderSpec({ plan: plan({}), kind: "other", aspect: "9:16", hasFootage: true }), /no cuts/);
  assert.throws(() => buildRenderSpec({ plan: plan({ clips: [{ in: 0, out: 0.2 }] }), kind: "other", aspect: "9:16", hasFootage: true }), /half a second/);
});

// ── Statuses ────────────────────────────────────────────────────────────────

const row = (o: Partial<RenderRow> = {}): RenderRow => ({
  id: "11111111-1111-4111-8111-111111111111", user_id: "u1", plan_job_id: "j1", export_id: "j1", status: "queued", attempt: 1, progress: 0,
  mock: false, output_key: null, output_bytes: null, duration_s: null, aspect: "9:16", error: null, created_at: "2026-10-19T10:00:00Z",
  started_at: "2026-10-19T10:00:00Z", finished_at: null, expires_at: null, ...o,
});

test("status transitions: queued → rendering → done → expired; failures and expiries can start again", () => {
  assert.ok(canTransition("queued", "rendering"));
  assert.ok(canTransition("rendering", "done"));
  assert.ok(canTransition("rendering", "failed"));
  assert.ok(canTransition("done", "expired"));
  assert.ok(canTransition("failed", "queued"));
  assert.ok(canTransition("expired", "queued"));
  assert.ok(!canTransition("done", "queued"));
  assert.ok(!canTransition("done", "failed"));
  assert.ok(!canTransition("failed", "done"));
  assert.ok(!canTransition("expired", "done"));
});

test("idempotent starts: a live or finished render is reused; failed and expired ones start again, up to the attempt cap", () => {
  const now = new Date("2026-10-19T12:00:00Z");
  assert.deepEqual(startDecision(null, now), { action: "start" });
  assert.deepEqual(startDecision(row({ status: "queued" }), now), { action: "reuse" });
  assert.deepEqual(startDecision(row({ status: "rendering" }), now), { action: "reuse" });
  assert.deepEqual(startDecision(row({ status: "done", expires_at: "2026-10-20T10:00:00Z" }), now), { action: "reuse" });
  assert.deepEqual(startDecision(row({ status: "done", expires_at: "2026-10-19T11:00:00Z" }), now), { action: "start" }); // past 24 h
  assert.deepEqual(startDecision(row({ status: "failed", attempt: 2 }), now), { action: "start" });
  assert.equal(startDecision(row({ status: "failed", attempt: MAX_ATTEMPTS }), now).action, "refuse");
});

test("publicRender: the file link only when done and not expired; never the storage key", () => {
  const now = new Date("2026-10-19T12:00:00Z");
  const done = publicRender(row({ status: "done", output_key: "results/u1/renders/x-1.mp4", expires_at: "2026-10-20T11:00:00Z", output_bytes: 1000 }), now);
  assert.equal(done.videoUrl, "/api/claude/renders/11111111-1111-4111-8111-111111111111/file");
  assert.equal(done.downloadUrl, `${done.videoUrl}?download=1`);
  assert.ok(!JSON.stringify(done).includes("results/"));
  const expired = publicRender(row({ status: "done", output_key: "results/u1/renders/x-1.mp4", expires_at: "2026-10-19T11:00:00Z" }), now);
  assert.equal(expired.status, "expired");
  assert.equal(expired.videoUrl, null);
  assert.equal(expired.canRetry, true);
  assert.equal(effectiveStatus({ status: "done", expires_at: "2026-10-19T11:00:00Z" }, now), "expired");
  const mock = publicRender(row({ status: "done", mock: true, expires_at: "2026-10-20T11:00:00Z" }), now);
  assert.equal(mock.videoUrl, null);
  const failed = publicRender(row({ status: "failed", error: "boom" }), now);
  assert.equal(failed.error, "boom");
  assert.equal(failed.canRetry, true);
  assert.equal(publicRender(row({ status: "failed", attempt: MAX_ATTEMPTS }), now).canRetry, false);
});

test("stage progress never goes backwards across stages", () => {
  const seq = [stageProgress("download", 0), stageProgress("download", 1), stageProgress("cut", 0.5), stageProgress("render", 0), stageProgress("render", 1), stageProgress("upload", 1)];
  for (let i = 1; i < seq.length; i++) assert.ok(seq[i] >= seq[i - 1]);
  assert.equal(seq.at(-1), 1);
});

// ── The service with a fake store (the database's rules, in memory) ────────

function fakeStore(jobs: JobRow[]) {
  const renders = new Map<string, RenderRow & { token_hash: string | null; sandbox: string | null }>();
  let n = 0;
  const store: RenderStore = {
    async getJob(id, userId) {
      return jobs.find((j) => j.id === id && j.user_id === userId) ?? null;
    },
    async getTranscript() {
      return realTranscript;
    },
    async getRender(id, userId) {
      const r = renders.get(id);
      return r && (userId === null || r.user_id === userId) ? r : null;
    },
    async forJob(planJobId, userId) {
      return [...renders.values()].find((r) => r.plan_job_id === planJobId && r.user_id === userId) ?? null;
    },
    async begin(a: BeginArgs) {
      const existing = [...renders.values()].find((r) => r.plan_job_id === a.planJobId) ?? null;
      const d = startDecision(existing);
      if (existing && d.action === "reuse") return { ok: true, render: existing, started: false };
      if (d.action === "refuse") return { ok: false, code: "attempts", reason: d.reason };
      const r = existing
        ? Object.assign(existing, { status: "queued" as const, attempt: existing.attempt + 1, token_hash: a.tokenHash, error: null, output_key: null, expires_at: null })
        : { ...row({ id: `r${++n}`, plan_job_id: a.planJobId, export_id: a.exportId, user_id: a.userId, aspect: a.aspect }), token_hash: a.tokenHash, sandbox: null };
      renders.set(r.id, r);
      return { ok: true, render: { ...r }, started: true };
    },
    async setSandbox(id, sandbox) {
      const r = renders.get(id)!;
      r.sandbox = sandbox;
      r.status = "rendering";
    },
    async progress(id, tokenHash, p) {
      const r = renders.get(id);
      if (!r || r.token_hash !== tokenHash) return false;
      r.progress = Math.max(r.progress ?? 0, p);
      return true;
    },
    async finish(id, tokenHash, result: FinishResult) {
      const r = renders.get(id);
      if (!r || r.token_hash !== tokenHash || (r.status !== "queued" && r.status !== "rendering")) return null;
      r.token_hash = null;
      if (result.ok) Object.assign(r, { status: "done", mock: "mock" in result, output_key: "key" in result ? result.key : null, expires_at: new Date(Date.now() + 86_400_000).toISOString() });
      else Object.assign(r, { status: "failed", error: result.error });
      return { render: { ...r }, sandbox: r.sandbox };
    },
  };
  return { store, renders };
}

const job = (o: Partial<JobRow>): JobRow => ({
  id: "exp", user_id: "u1", kind: "full_motion", job_type: "export", parent_job_id: null, routed_model: "claude-opus-5-5", model: "claude-opus-5-5",
  status: "succeeded", low_balance: false, queued_reason: null, credits_tenths: 15, refunded: false, est_cost_usd: 0.1, cost_usd: 0.05,
  input: { kind: "full_motion", type: "export", prompt: "Cut the dead air\n\nFormat: 16:9", media: { key: "uploads/u1/2026-10-19/a.mov" } },
  output: realPlanText, error: null, created_at: "2026-10-19T10:00:00Z", started_at: null, finished_at: null, transcript_status: "done", ...o,
});

test("service: repeat clicks start one render; a failure is retried free on the same render; tokens work once", async () => {
  const { store, renders } = fakeStore([job({})]);
  const tokens: string[] = [];
  const service = createRenderService({ store, runner: async (r, token, spec, mediaKey) => {
    tokens.push(token);
    assert.equal(spec.aspect, "16:9");
    assert.equal(mediaKey, "uploads/u1/2026-10-19/a.mov");
    return { sandbox: `render-${r.id}-${r.attempt}` };
  } });
  const a = await service.start("u1", "exp");
  const b = await service.start("u1", "exp");
  assert.ok(a.ok && b.ok);
  assert.equal(tokens.length, 1);
  assert.equal(a.ok && a.started, true);
  assert.equal(b.ok && b.started, false);
  const id = a.ok ? a.render.id : "";
  assert.equal(renders.get(id)!.status, "rendering");

  assert.equal(await service.progress(id, "wrong-token-wrong-token", 0.5), false);
  assert.equal(await service.progress(id, tokens[0], 0.5), true);
  assert.equal((await service.complete(id, tokens[0], { ok: false, error: "Chrome crashed." }))?.render.status, "failed");
  assert.equal(await service.complete(id, tokens[0], { ok: true, key: "x", bytes: 1, duration: 1 }), null); // used once

  const retry = await service.start("u1", "exp");
  assert.ok(retry.ok && retry.started);
  assert.equal(renders.get(id)!.attempt, 2);
  assert.equal(tokens.length, 2);
  assert.notEqual(tokens[1], tokens[0]);
  assert.equal(renders.get(id)!.token_hash, hashRenderToken(tokens[1]));
  const done = await service.complete(id, tokens[1], { ok: true, key: "results/u1/renders/r1-2.mp4", bytes: 9, duration: 42 });
  assert.equal(done?.render.status, "done");
  const again = await service.start("u1", "exp");
  assert.ok(again.ok && !again.started && again.render.status === "done");
});

test("service: \"no sfx\" in the customer's words wins over the sound pack the chat sends by itself", async () => {
  const input = (prompt: string, extra = {}) => ({ kind: "full_motion" as const, type: "export" as const, prompt: `${prompt}\n\nSFX slot: whoosh_hit\n\nFormat: 16:9`, sfxPack: "whoosh_hit", media: { key: "uploads/u1/2026-10-19/a.mov" }, ...extra });
  const rev = (id: string, parent: string, prompt: string, extra = {}) => job({ id, job_type: "revision", parent_job_id: parent, input: { ...input(prompt, extra), type: "revision" } });
  const { store } = fakeStore([
    job({ id: "loud", input: input("cut the dead air") }), job({ id: "quiet", input: input("cut the dead air, i dont want any sfx") }),
    rev("quiet-more", "quiet", "bigger captions"), rev("quiet-back", "quiet", "add sfx on the cuts"),
    rev("later-more", "loud", "bigger captions", { noSfx: true }), // "no sfx" was said in a change between these two
  ]);
  const sounds: Record<string, number> = {};
  const service = createRenderService({ store, runner: async (r, _t, spec) => {
    sounds[r.plan_job_id] = spec.sfx?.length ?? 0;
    return { sandbox: "s" };
  } });
  for (const id of ["loud", "quiet", "quiet-more", "quiet-back", "later-more"]) assert.ok((await service.start("u1", id)).ok, id);
  assert.ok(sounds.loud > 0 && sounds["quiet-back"] > 0, JSON.stringify(sounds));
  assert.deepEqual([sounds.quiet, sounds["quiet-more"], sounds["later-more"]], [0, 0, 0]);
});

test("service: a revision renders its own plan with the export's footage and shape; refusals say why", async () => {
  const revisedPlan = JSON.stringify({ ...realPlan, captions: realPlan.captions.slice(0, 3) });
  const jobs = [
    job({}),
    job({ id: "rev", job_type: "revision", parent_job_id: "exp", input: { kind: "full_motion", type: "revision", prompt: "fewer captions" }, output: revisedPlan }),
    job({ id: "running", status: "running", output: null }),
    job({ id: "nofoot", kind: "hybrid", input: { kind: "hybrid", type: "export", prompt: "x" } }),
    job({ id: "planerr", output: '{"error":"missing transcript"}' }),
  ];
  const { store } = fakeStore(jobs);
  let ran = 0;
  const service = createRenderService({ store, runner: async (_r, _t, spec, mediaKey) => {
    ran++;
    assert.equal(spec.aspect, "16:9");
    assert.equal(spec.captions.length, 3);
    assert.equal(mediaKey, "uploads/u1/2026-10-19/a.mov");
    return { sandbox: "s" };
  } });
  assert.ok((await service.start("u1", "rev")).ok);
  assert.equal(ran, 1);
  assert.deepEqual(await service.start("u2", "rev"), { ok: false, code: "not_found", reason: "That plan was not found." });
  assert.equal(((await service.start("u1", "running")) as { code: string }).code, "not_ready");
  assert.equal(((await service.start("u1", "nofoot")) as { code: string }).code, "no_footage");
  assert.equal(((await service.start("u1", "planerr")) as { code: string }).code, "invalid_plan");
});

test("service: a sandbox that can't start fails the render (free retry); the mock finishes at once without a file", async () => {
  const { store } = fakeStore([job({})]);
  const broken = createRenderService({ store, runner: async () => {
    throw new Error("quota");
  } });
  const r = await broken.start("u1", "exp");
  assert.ok(r.ok && r.render.status === "failed" && /couldn't start/.test(r.render.error ?? ""));
  assert.doesNotMatch(r.render.error ?? "", /try again in a minute/i);

  const { store: s2 } = fakeStore([job({})]);
  const mock = createRenderService({ store: s2, runner: async (_r, _t, spec) => ({ sandbox: "mock", result: { ok: true, mock: true, duration: spec.duration } }) });
  const m = await mock.start("u1", "exp");
  assert.ok(m.ok && m.render.status === "done" && m.render.mock);
  assert.equal(publicRender(m.render).videoUrl, null);
});

test("service: real media is found once, before the render is recorded, and a failing finder doesn't stop the render", async () => {
  const withMedia = JSON.stringify({ ...realPlan, overlays: [...realPlan.overlays, { start: 12, end: 14, type: "broll", detail: "'Apple'", media: { kind: "logo", query: "Apple" } }] });
  const { store } = fakeStore([job({ output: withMedia })]);
  let searched = 0;
  const seen: number[] = [];
  const service = createRenderService({
    store,
    media: async (spec) => {
      searched++;
      return { ...spec, scenes: spec.scenes.map((s) => (s.want ? { ...s, media: { kind: "logo" as const, url: "https://cdn/apple.svg", color: "#000000", credit: "c" } } : s)) };
    },
    runner: async (_r, _t, spec) => {
      seen.push(spec.scenes.filter((s) => s.media).length);
      return { sandbox: "s" };
    },
  });
  assert.ok((await service.start("u1", "exp")).ok);
  assert.ok((await service.start("u1", "exp")).ok); // a repeat click reuses the render: no second search
  assert.equal(searched, 1);
  assert.deepEqual(seen, [1]);

  const { store: s2 } = fakeStore([job({ output: withMedia })]);
  const failing = createRenderService({ store: s2, media: async () => { throw new Error("search down"); }, runner: async (_r, _t, spec) => {
    assert.equal(spec.scenes.filter((s) => s.media).length, 0);
    // What was dropped travels with the render, so the chat can say the video has no b-roll and why.
    assert.equal(spec.droppedLayers?.[0]?.layer, "media");
    return { sandbox: "s" };
  } });
  const started = await failing.start("u1", "exp");
  assert.ok(started.ok);
  assert.equal(started.droppedLayers?.length, 1);
  assert.match(started.droppedLayers![0].reason, /search down/);
  const { store: s3 } = fakeStore([job({ output: withMedia })]);
  const preview = await createRenderService({ store: s3, media: async () => { throw new Error("search down"); }, runner: async () => ({ sandbox: "s" }) }).preview("u1", "exp");
  assert.ok(preview.ok && preview.droppedLayers[0].layer === "media");
});

test("service: preview gives the chat's player the exact spec and media a render would use, and starts nothing", async () => {
  const { store, renders } = fakeStore([job({}), job({ id: "rev", job_type: "revision", parent_job_id: "exp", input: { kind: "full_motion", type: "revision", prompt: "shorter" } })]);
  let mediaCalls = 0;
  const service = createRenderService({
    store,
    runner: async () => assert.fail("a preview never starts a render"),
    media: async (spec) => (mediaCalls++, { ...spec, title: `${spec.title} (with media)` }),
  });
  const p = await service.preview("u1", "rev");
  assert.ok(p.ok);
  assert.equal(p.exportId, "exp"); // a revision plays the export's footage
  assert.equal(p.mediaKey, "uploads/u1/2026-10-19/a.mov");
  assert.equal(p.spec.aspect, "16:9");
  assert.match(p.spec.title, /with media/);
  assert.equal(mediaCalls, 1);
  assert.equal(renders.size, 0);
  assert.deepEqual(await service.preview("u2", "rev"), { ok: false, code: "not_found", reason: "That plan was not found." });
});

test("service: AI clips and a voiceover made from the same prompt go into the render; someone else's are ignored", async () => {
  const input = {
    kind: "full_motion" as const, type: "export" as const, prompt: "Cut the dead air\n\nFormat: 16:9", media: { key: "uploads/u1/2026-10-19/a.mov" },
    attachments: [
      { kind: "video" as const, key: "results/u1/shots/s1.mp4", name: "AI clip 1 — a sunset" },
      { kind: "video" as const, key: "results/u2/shots/s9.mp4", name: "AI clip 2 — not mine" },
    ],
    voiceover: { key: "results/u1/voiceovers/v.mp3", text: "Golden hour hits different", voice: "adam" },
  };
  const { store } = fakeStore([job({ input })]);
  let seen: Parameters<Parameters<typeof createRenderService>[0]["runner"]>[2] | null = null;
  const service = createRenderService({ store, runner: async (_r, _t, spec) => {
    seen = spec;
    return { sandbox: "s" };
  } });
  assert.ok((await service.start("u1", "exp")).ok);
  const keys = seen!.scenes.flatMap((s) => (s.media?.key ? [s.media.key] : []));
  assert.deepEqual(keys, ["results/u1/shots/s1.mp4"]);
  assert.equal(seen!.voiceover?.key, "results/u1/voiceovers/v.mp3");
  assert.equal(seen!.voiceover?.text, "Golden hour hits different");
});

test("service: a finished plan renders ahead; asking for it then reuses that render; one per project at a time", async () => {
  const revisedPlan = JSON.stringify({ ...realPlan, captions: realPlan.captions.slice(0, 3) });
  const jobs = [
    job({}),
    job({ id: "rev", job_type: "revision", parent_job_id: "exp", input: { kind: "full_motion", type: "revision", prompt: "fewer captions" }, output: revisedPlan }),
    job({ id: "ana", job_type: "analysis" }),
    job({ id: "fail", status: "failed", output: null }),
  ];
  const { store } = fakeStore(jobs);
  let ran = 0;
  const service = createRenderService({ store, runner: async () => (ran++, { sandbox: "s" }) });
  assert.deepEqual(await service.prerender("u1", jobs[0]), { started: true, reason: "started" });
  // The customer asks: the render made ahead comes back, nothing new starts.
  const asked = await service.start("u1", "exp");
  assert.ok(asked.ok && !asked.started);
  assert.equal(ran, 1);
  // A revision while the export is still rendering waits (it renders when asked, or ahead once the project is free).
  assert.equal((await service.prerender("u1", jobs[1])).started, false);
  assert.equal(ran, 1);
  // Analyses and failed plans are never rendered; a throwing store never throws out of prerender.
  assert.equal((await service.prerender("u1", jobs[2])).started, false);
  assert.equal((await service.prerender("u1", jobs[3])).started, false);
  const broken = createRenderService({ store: { ...store, forJob: async () => { throw new Error("db down"); } }, runner: async () => ({ sandbox: "s" }) });
  assert.equal((await broken.prerender("u1", jobs[0])).started, false);
});

test("service: a hand edit (manual editor) renders its own timeline, rebuilt against the plan it came from", async () => {
  const edit = {
    aspect: "1:1",
    segments: [{ srcIn: 2, frames: 45, zoom: 1, look: "mono" }, { srcIn: 10, frames: 30, zoom: 1.3, speed: 2 }],
    captions: [{ start: 0.2, end: 1, text: "edited by hand", style: "minimal", words: [] }],
    scenes: [],
    transitions: [{ at: 1.5, kind: "flash" }],
  };
  const manual = job({
    id: "man", job_type: "revision", parent_job_id: "exp", credits_tenths: 0,
    input: { kind: "full_motion", type: "revision", prompt: "Edited by hand", manual: { from: "exp", spec: edit } },
  });
  const { store } = fakeStore([job({}), manual]);
  let rendered: import("../sandbox/render/src/types.ts").RenderSpec | null = null;
  const service = createRenderService({ store, runner: async (_r, _t, spec, mediaKey) => {
    rendered = spec;
    assert.equal(mediaKey, "uploads/u1/2026-10-19/a.mov");
    return { sandbox: "s" };
  } });
  const r = await service.start("u1", "man");
  assert.ok(r.ok && r.started);
  const s = rendered as unknown as import("../sandbox/render/src/types.ts").RenderSpec;
  assert.equal(s.aspect, "1:1");
  assert.equal(s.segments.length, 2);
  assert.equal(s.segments[0].look, "mono");
  assert.equal(s.segments[1].srcOut, 12); // 30 frames at 2x
  assert.equal(s.durationInFrames, 75);
  assert.equal(s.captions[0].text, "edited by hand");
  assert.deepEqual(s.transitions, [{ at: 1.5, kind: "flash" }]);

  // An edit claiming another project's plan is refused.
  const stray = job({ id: "stray", job_type: "revision", parent_job_id: "exp", input: { kind: "full_motion", type: "revision", prompt: "x", manual: { from: "other", spec: edit } } });
  const other = job({ id: "other", parent_job_id: null });
  const { store: s2 } = fakeStore([job({}), stray, other]);
  const refused = await createRenderService({ store: s2, runner: async () => ({ sandbox: "s" }) }).start("u1", "stray");
  assert.equal(refused.ok, false);
});
