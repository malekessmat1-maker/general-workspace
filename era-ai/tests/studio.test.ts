import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  MAX_PLAN_CLIPS, STUDIO_PLAN_JSON_SCHEMA, clipSeconds, gatePlan, isPlainEdit, normalizePlan, parseStudioPlan, planRequest, rulePlan, toStudioAspect,
  type StudioAbilities, type StudioPlan,
} from "../src/lib/studio/plan.ts";
import { clipAttachments, clipName, initialProgress, runStudioPlan, type ClipStatus, type OrchestratorDeps } from "../src/lib/studio/orchestrate.ts";
import { applyStudioMedia, isOwnAttachmentKey, isOwnClipKey, isOwnVoiceoverKey, voiceoverKey } from "../src/lib/studio/media.ts";
import type { RenderScene, RenderSpec } from "../sandbox/render/src/types.ts";
import { inputFileName } from "../src/lib/box/render-input-names.ts";

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const VENDORS = /\b(claude|anthropic|opus|sonnet|haiku|kling|fal|fal\.ai|modal|wan|epoch|elevenlabs|openai|gpt|gemini|veo|google|pollinations|streamelements|cloudflare|flux)\b/i;

// ── the rules (used when the AI can't be asked) ─────────────────────────────

test("rules: the owner's example needs an edit, two AI clips and a voiceover", () => {
  const p = rulePlan('edit my clip into a 30s TikTok, add two AI shots of a sunset and a voiceover saying "Golden hour hits different"', { hasFootage: true, aspect: "9:16" });
  assert.equal(p.edit, true);
  assert.equal(p.aiClips.length, 2);
  assert.match(p.aiClips[0].prompt, /sunset/);
  assert.deepEqual(p.aiClips.map((c) => [c.seconds, c.aspect]), [[5, "9:16"], [5, "9:16"]]);
  assert.deepEqual(p.voiceover, { text: "Golden hour hits different", language: "en" });
});

test("rules: footage alone is an edit; a prompt with nothing to make is an edit (motion graphics)", () => {
  assert.deepEqual(rulePlan("tighten the pauses and add captions", { hasFootage: true }), { edit: true, aiClips: [], voiceover: null });
  assert.deepEqual(rulePlan("explain compound interest in 30 seconds", { hasFootage: false }), { edit: true, aiClips: [], voiceover: null });
});

test("rules: just an AI clip, or just a voiceover, needs no edit", () => {
  const clip = rulePlan("generate a video of a fox running through snow", { hasFootage: false, aspect: "16:9" });
  assert.equal(clip.edit, false);
  assert.equal(clip.aiClips.length, 1);
  assert.match(clip.aiClips[0].prompt, /fox running through snow/);
  assert.equal(clip.aiClips[0].aspect, "16:9");
  const vo = rulePlan("make a voiceover saying welcome to my channel", { hasFootage: false });
  assert.equal(vo.edit, false);
  assert.deepEqual(vo.voiceover, { text: "welcome to my channel", language: "en" });
});

test("rules: counts, caps and languages", () => {
  assert.equal(rulePlan("add 5 AI clips of the ocean to my video", { hasFootage: true }).aiClips.length, MAX_PLAN_CLIPS);
  assert.equal(rulePlan("add three ai b-roll shots of coffee", { hasFootage: true }).aiClips.length, 3);
  assert.equal(rulePlan("add an AI clip of a city at night, 10 seconds", { hasFootage: true }).aiClips[0].seconds, 10);
  assert.equal(rulePlan('narrate it: "مرحبا بكم"', { hasFootage: true }).voiceover?.language, "ar");
  assert.equal(rulePlan("cut it with no voiceover, just captions", { hasFootage: true }).voiceover, null);
  // a voiceover mentioned without words to say is left to the edit (nothing to record)
  assert.equal(rulePlan("add a voiceover", { hasFootage: true }).voiceover, null);
  // plain b-roll is stock footage in the edit, not paid AI clips
  assert.equal(rulePlan("add b-roll and captions", { hasFootage: true }).aiClips.length, 0);
});

test("aspect: 4:5 and unknown shapes become vertical", () => {
  assert.equal(toStudioAspect("4:5"), "9:16");
  assert.equal(toStudioAspect(undefined), "9:16");
  assert.equal(toStudioAspect("1:1"), "1:1");
  assert.equal(toStudioAspect("16:9"), "16:9");
});

// ── the AI's answer ─────────────────────────────────────────────────────────

test("AI plan: a valid answer is checked and normalised; junk is refused", () => {
  const ctx = { hasFootage: true, aspect: "9:16" };
  const ok = parseStudioPlan(JSON.stringify({ edit: false, aiClips: [{ prompt: "sunset over the sea", seconds: 8, aspect: "9:16" }], voiceover: null }), ctx);
  assert.deepEqual(ok, { edit: true, aiClips: [{ prompt: "sunset over the sea", seconds: 10, aspect: "9:16" }], voiceover: null }, "footage forces the edit; 8 s rounds to 10");
  assert.equal(parseStudioPlan("not json", ctx), null);
  assert.equal(parseStudioPlan('{"edit": "yes"}', ctx), null);
  assert.equal(parseStudioPlan({ edit: true, aiClips: [{ prompt: "x", seconds: 5, aspect: "4:3" }], voiceover: null }, ctx), null);
  // too many clips and a long script are trimmed rather than thrown away
  const many = parseStudioPlan({ edit: true, aiClips: Array.from({ length: 6 }, () => ({ prompt: "a fox", seconds: 5, aspect: "1:1" })), voiceover: { text: "x".repeat(5000), language: "en" } }, ctx);
  assert.equal(many?.aiClips.length, MAX_PLAN_CLIPS);
  assert.equal(many?.voiceover?.text.length, 1200);
  // wrapped in prose
  assert.ok(parseStudioPlan('Here: {"edit": true, "aiClips": [], "voiceover": null}', ctx));
});

test("AI plan: the request is small and structured, and says nothing about providers", () => {
  const r = planRequest("fast-model", "make it pop", { hasFootage: false, aspect: "4:5" });
  assert.equal(r.model, "fast-model");
  assert.ok(r.max_tokens <= 1000);
  assert.equal(r.output_config.format.type, "json_schema");
  assert.deepEqual(STUDIO_PLAN_JSON_SCHEMA.required, ["edit", "aiClips", "voiceover"]);
  assert.match(r.messages[0].content, /Video shape chosen: 9:16/);
  assert.doesNotMatch(r.system, VENDORS);
});

test("normalize: an empty plan becomes an edit", () => {
  assert.deepEqual(normalizePlan({ edit: false, aiClips: [], voiceover: null }, { hasFootage: false }), { edit: true, aiClips: [], voiceover: null });
  assert.equal(isPlainEdit({ edit: true, aiClips: [], voiceover: null }), true);
  assert.equal(isPlainEdit({ edit: true, aiClips: [], voiceover: { text: "hi", language: "en" } }), false);
});

// ── gating ──────────────────────────────────────────────────────────────────

const full: StudioAbilities = {
  clips: { tier: "premium", durations: [{ seconds: 5, credits: 120 }, { seconds: 10, credits: 240 }], aspects: ["9:16", "16:9", "1:1"] },
  voiceover: true,
  edit: true,
};
const plan: StudioPlan = { edit: true, aiClips: [{ prompt: "a sunset", seconds: 5, aspect: "9:16" }, { prompt: "a beach", seconds: 10, aspect: "1:1" }], voiceover: { text: "hello", language: "en" } };

test("gate: everything allowed — three steps, clips priced from the customer's tier", () => {
  const g = gatePlan(plan, full);
  assert.deepEqual(g.steps.map((s) => s.id), ["clips", "voiceover", "edit"]);
  assert.equal(g.steps[0].label, "Make 2 AI clips");
  assert.equal(g.steps[0].credits, 360);
  assert.equal(g.steps[2].label, "Edit it all together");
  assert.deepEqual(g.skipped, []);
});

test("gate: a step the plan doesn't include is skipped with a plain reason, and the rest still runs", () => {
  const g = gatePlan(plan, { ...full, clips: null, clipsNote: "AI-generated shots and films are included with Sequence and above." , voiceover: false });
  assert.deepEqual(g.steps.map((s) => s.id), ["edit"]);
  assert.equal(g.steps[0].label, "Edit your video");
  assert.deepEqual(g.plan.aiClips, []);
  assert.equal(g.plan.voiceover, null);
  assert.deepEqual(g.skipped.map((s) => s.id), ["clips", "voiceover"]);
  assert.match(g.skipped[0].reason, /Sequence/);
  for (const s of g.skipped) assert.doesNotMatch(s.reason, VENDORS);
});

test("gate: clip lengths and shapes follow what the tier offers", () => {
  const ultra: StudioAbilities = { ...full, clips: { tier: "ultra", durations: [{ seconds: 4, credits: 160 }, { seconds: 6, credits: 240 }, { seconds: 8, credits: 320 }], aspects: ["9:16", "16:9"] } };
  const g = gatePlan(plan, ultra);
  assert.deepEqual(g.plan.aiClips.map((c) => [c.seconds, c.aspect]), [[4, "9:16"], [8, "9:16"]]);
  assert.equal(g.steps[0].credits, 480);
  assert.equal(clipSeconds(5, []), 5);
});

// ── orchestration ───────────────────────────────────────────────────────────

function fakes(over: Partial<OrchestratorDeps> & { statuses?: ClipStatus[][] } = {}) {
  const calls: string[] = [];
  let t = 0;
  const queues = over.statuses ?? [];
  const deps: OrchestratorDeps = {
    startClip: async (c, i) => (calls.push(`clip ${i} ${c.prompt}`), { ok: true, id: `s${i}` }),
    clipStatus: async (id) => queues[Number(id.slice(1))]?.shift() ?? { state: "succeeded", key: `results/${UID}/shots/${id}.mp4`, url: `/api/premium/shots/${id}/file` },
    makeVoiceover: async (v) => (calls.push(`vo ${v.text}`), { ok: true, result: { key: `results/${UID}/voiceovers/a.mp3`, url: null, text: v.text, voice: "adam" } }),
    startEdit: async (made) => (calls.push(`edit ${made.clips.length} ${made.voiceover ? "vo" : "-"}`), { ok: true, jobId: "job1" }),
    sleep: async (ms) => void (t += ms),
    now: () => t,
    pollMs: 1000,
    ...over,
  };
  return { deps, calls };
}

test("orchestrate: clips and voiceover first, then the edit with everything that was made", async () => {
  const { deps, calls } = fakes({ statuses: [[{ state: "running" }, { state: "running" }], []] });
  const seen: string[] = [];
  const r = await runStudioPlan(plan, deps, (p) => seen.push(`${p.clips.state}/${p.voiceover.state}/${p.edit.state}`));
  assert.equal(r.jobId, "job1");
  assert.equal(r.clips.length, 2);
  assert.deepEqual(r.clips.map((c) => c.index), [0, 1]);
  assert.equal(r.voiceover?.key, `results/${UID}/voiceovers/a.mp3`);
  assert.equal(calls.at(-1), "edit 2 vo");
  assert.deepEqual(r.failures, []);
  assert.equal(seen[0], "waiting/waiting/waiting");
  assert.equal(seen.at(-1), "done/done/done");
  assert.ok(seen.includes("done/done/running"));
});

test("orchestrate: a failed clip and a failed voiceover are reported, and the edit still runs with what succeeded", async () => {
  const { deps, calls } = fakes({
    statuses: [[{ state: "failed", message: "This video couldn't be made. Your credits were returned." }], []],
    makeVoiceover: async () => ({ ok: false, message: "Voiceovers are included with Scene and above." }),
  });
  const r = await runStudioPlan(plan, deps);
  assert.equal(r.clips.length, 1);
  assert.equal(r.voiceover, null);
  assert.equal(r.jobId, "job1");
  assert.equal(calls.at(-1), "edit 1 -");
  assert.equal(r.progress.clips.message, "1 of 2 clips made");
  assert.equal(r.progress.voiceover.state, "failed");
  assert.equal(r.failures.length, 2);
});

test("orchestrate: a clip that never starts, throws or takes too long doesn't stop the rest", async () => {
  const { deps } = fakes({
    startClip: async (_c, i) => (i === 0 ? { ok: false, message: "Not enough credits." } : { ok: true, id: "s1" }),
    clipStatus: async () => ({ state: "running" }),
    clipTimeoutMs: 5_000,
    makeVoiceover: async () => {
      throw new Error("boom");
    },
  });
  const r = await runStudioPlan(plan, deps);
  assert.equal(r.clips.length, 0);
  assert.equal(r.progress.clips.state, "failed");
  assert.equal(r.progress.voiceover.state, "failed");
  assert.equal(r.jobId, "job1", "the edit still runs on the footage alone");
  assert.match(r.failures.join(" "), /taking too long/);
});

test("orchestrate: no edit step means nothing is edited; an edit that fails is reported", async () => {
  const onlyClip: StudioPlan = { edit: false, aiClips: [{ prompt: "a fox", seconds: 5, aspect: "9:16" }], voiceover: null };
  const { deps, calls } = fakes();
  const r = await runStudioPlan(onlyClip, deps);
  assert.equal(r.jobId, null);
  assert.equal(r.progress.edit.state, "skipped");
  assert.ok(!calls.some((c) => c.startsWith("edit")));
  const bad = await runStudioPlan(plan, fakes({ startEdit: async () => ({ ok: false, message: "This needs 40 credits and you have 0." }) }).deps);
  assert.equal(bad.progress.edit.state, "failed");
  assert.equal(bad.progress.edit.message, "This needs 40 credits and you have 0.");
  assert.deepEqual(initialProgress(onlyClip).voiceover, { state: "skipped" });
});

test("orchestrate: made clips become named video attachments", () => {
  assert.equal(clipName({ index: 1, prompt: "  a   beach at dawn " }), "AI clip 2 — a beach at dawn");
  assert.deepEqual(clipAttachments([{ index: 0, prompt: "sunset", key: "k.mp4", url: null, seconds: 5 }]), [{ kind: "video", key: "k.mp4", name: "AI clip 1 — sunset", role: "use" }]);
});

// ── keys and the render ─────────────────────────────────────────────────────

test("keys: only the customer's own clips, voiceovers and uploads", () => {
  assert.equal(isOwnClipKey(`results/${UID}/shots/abc.mp4`, UID), true);
  assert.equal(isOwnClipKey(`results/${OTHER}/shots/abc.mp4`, UID), false);
  assert.equal(isOwnClipKey(`results/${UID}/shots/../x.mp4`, UID), false);
  assert.equal(isOwnVoiceoverKey(voiceoverKey(UID, "adam", "hello"), UID), true);
  assert.equal(voiceoverKey(UID, "adam", "hello"), voiceoverKey(UID, "adam", " hello "), "the same words reuse the same file");
  assert.equal(isOwnAttachmentKey(`uploads/${UID}/2026-11-07/a.mp4`, UID), true);
  assert.equal(isOwnAttachmentKey(`results/${UID}/shots/a.mp4`, UID), true);
  assert.equal(isOwnAttachmentKey(`uploads/${OTHER}/a.mp4`, UID), false);
  assert.equal(isOwnAttachmentKey(`results/${UID}/renders/a.mp4`, UID), false);
});

function scene(o: Partial<RenderScene>): RenderScene {
  return { start: 0, end: 2, type: "broll", keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f50" }, transition: false, fullFrame: false, detail: "", ...o };
}
function spec(scenes: RenderScene[]): RenderSpec {
  return {
    version: 1, title: "t", kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 900, duration: 30, hasFootage: true,
    segments: [], captions: [], scenes, zooms: [], sfx: [], safe: { top: 0.1, bottom: 0.2, left: 0.05, right: 0.05 }, language: null,
  } as RenderSpec;
}
const clipA = { kind: "video", key: `results/${UID}/shots/a.mp4`, name: "AI clip 1 — a sunset" };
const clipB = { kind: "video", key: `results/${UID}/shots/b.mp4`, name: "AI clip 2 — a beach" };

test("render: clips land on the scenes that name them, then on video cutaways, then on new cutaways", () => {
  const s = spec([
    scene({ start: 2, end: 4, want: { kind: "video", query: "city lights" } }),
    scene({ start: 8, end: 11, want: { kind: "video", query: "AI clip 2 — a beach" } }),
  ]);
  const out = applyStudioMedia(s, { userId: UID, attachments: [clipA, clipB] });
  assert.equal(out.scenes[1].media?.key, clipB.key, "named");
  assert.equal(out.scenes[0].media?.key, clipA.key, "first video cutaway");
  assert.ok(out.scenes.every((x) => !x.media || x.fullFrame));

  const none = applyStudioMedia(spec([]), { userId: UID, attachments: [clipA, clipB] });
  assert.equal(none.scenes.length, 2, "new cutaways");
  assert.deepEqual(none.scenes.map((x) => x.media?.key), [clipA.key, clipB.key]);
  assert.ok(none.scenes[0].start > 0 && none.scenes[1].end < 30);
});

test("render: someone else's clip or voiceover is ignored; the customer's voiceover is laid in", () => {
  const out = applyStudioMedia(spec([]), {
    userId: UID,
    attachments: [{ kind: "video", key: `results/${OTHER}/shots/x.mp4`, name: "AI clip 1 — x" }, { kind: "photo", key: `uploads/${UID}/p.png`, name: "photo" }],
    voiceover: { key: `results/${OTHER}/voiceovers/v.mp3`, text: "hi" },
  });
  assert.equal(out.scenes.length, 0);
  assert.equal(out.voiceover, undefined);
  const mine = applyStudioMedia(spec([]), { userId: UID, voiceover: { key: `results/${UID}/voiceovers/v.mp3`, text: "hi there", voice: "adam" } });
  assert.deepEqual(mine.voiceover, { text: "hi there", voice: "adam", key: `results/${UID}/voiceovers/v.mp3`, url: "" });
});

test("render inputs keep their file type inside the job (an AI clip stays an .mp4, a voiceover an .mp3)", () => {
  assert.equal(inputFileName(`results/${UID}/shots/a.mp4`, 0), "generated-0.mp4");
  assert.equal(inputFileName(`results/${UID}/voiceovers/v.mp3`, 1), "generated-1.mp3");
  assert.equal(inputFileName(`results/${UID}/generated/x.png`, 2), "generated-2.png");
  assert.equal(inputFileName("weird", 3), "generated-3.png");
});

// ── customer copy ───────────────────────────────────────────────────────────

test("customer copy in the new studio, tool pages and nav never names a vendor or model", () => {
  const strip = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/^\s*\*.*$/gm, "");
  const files = [
    "src/lib/studio/plan.ts",
    "src/lib/studio/orchestrate.ts",
    "src/components/studio/StudioRun.tsx",
    "src/components/tools/AiVideoTool.tsx",
    "src/components/tools/VoiceTool.tsx",
    "src/components/tools/ToolHeader.tsx",
    "src/app/video/page.tsx",
    "src/app/voice/page.tsx",
    "src/app/edit/page.tsx",
    "src/app/create/page.tsx",
    "src/content/site.ts",
    "src/components/layout/SiteHeader.tsx",
    "src/components/create/Composer.tsx",
    "src/components/chat/ChatApp.tsx",
    "src/lib/assistant.ts",
  ];
  for (const f of files) {
    // import paths and identifiers aren't copy: check string literals and JSX text only
    const code = strip(readFileSync(f, "utf8")).replace(/^import .*$/gm, "");
    const strings = [...code.matchAll(/"([^"\n]*)"|`([^`]*)`|>([^<>{}\n]+)</g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
    // URL paths (/api/claude/…) are routes, not words a customer reads
    for (const s of strings) assert.doesNotMatch(s.replace(/\/api\/[\w/${}.?=&-]*/g, ""), VENDORS, `${f}: ${s}`);
  }
});
