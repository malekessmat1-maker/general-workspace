import assert from "node:assert/strict";
import { test } from "node:test";
import { kineticBeats, wantsKinetic, withKineticType } from "../src/lib/render/kinetic-plan.ts";
import { arcRound, headFor, heroIndex, kineticKind } from "../sandbox/render/src/kinetic.ts";
import { planFromTimeline } from "../src/lib/epoch/convert.ts";
import { buildRenderSpec, parsePlan } from "../src/lib/render/spec.ts";

const words = "So this weekend I'm trying to build a project in just 48 hours".split(" ").map((text, i) => ({ text, start: i * 0.4, end: i * 0.4 + 0.35 }));

test("kinetic beats are short phrases, in order, that lose no word", () => {
  const beats = kineticBeats([{ start: 0, end: 5.2, text: words.map((w) => w.text).join(" ") }]);
  assert.ok(beats.length >= 3);
  assert.ok(beats.every((b) => b.text.split(" ").length <= 6 && (b as { template?: string }).template === "kinetic" && b.end > b.start));
  assert.equal(beats.map((b) => b.text).join(" "), words.map((w) => w.text).join(" "));
  assert.ok(beats.every((b, i) => !i || b.start >= beats[i - 1].end - 1e-6));
});

test("words the planner left uncaptioned are written, words cut out are not", () => {
  const plan = { clips: [{ in: 0, out: 3 }], captions: [{ start: 1.2, end: 3, text: "I'm trying to build" }], overlays: [{ type: "text" }, { type: "zoom" }] };
  const out = withKineticType(plan, "#ff9b19", words);
  assert.match(out.captions[0].text, /^So this weekend/);
  assert.ok(!out.captions.some((c) => /48|hours/.test(c.text)));
  assert.deepEqual(out.overlays, [{ type: "zoom" }]);
  assert.equal((out as { captionAccent?: string }).captionAccent, "#FF9B19");
});

test("translated captions keep their own words", () => {
  const plan = { clips: [{ in: 0, out: 6 }], captions: [{ start: 0, end: 3, text: "este fin de semana intento" }], overlays: [] };
  assert.match(withKineticType(plan, null, words).captions.map((c) => c.text).join(" "), /^este fin de semana/);
});

test("asked for in words, and not when it is refused", () => {
  assert.ok(wantsKinetic("i want dynamic and animated captions"));
  assert.ok(wantsKinetic("put the text behind me"));
  assert.ok(!wantsKinetic("clean captions, no motion graphics"));
  assert.ok(!wantsKinetic("cut the silences"));
});

const spec = (faces: [number, number, number, number][], w = 1080, h = 1920) => ({ width: w, height: h, hasFootage: true, scenes: [], safe: { left: 0.05, right: 0.05, top: 0.05, bottom: 0.15 }, faces: { fps: 2, boxes: Array.from({ length: 10 }, () => faces) } }) as never;
const cap = (text: string, beat: number) => ({ start: 0, end: 2, text, style: "kinetic", beat, words: text.split(" ").map((t, i) => ({ text: t, start: i * 0.3, end: i * 0.3 + 0.3 })) }) as never;

test("a look gives way where it can't work", () => {
  assert.equal(heroIndex([{ text: "in" }, { text: "just" }, { text: "48" }, { text: "hours" }]), 2);
  assert.equal(kineticKind(cap("build the project", 0), spec([[0.4, 0.3, 0.6, 0.5]])), "behind");
  assert.notEqual(kineticKind(cap("build the project", 0), spec([])), "behind", "nobody to stand behind");
  assert.equal(kineticKind(cap("nobody cares", 1), spec([[0.42, 0.4, 0.58, 0.55]])), "arc");
  assert.notEqual(kineticKind(cap("nobody cares", 1), spec([[0.75, 0.4, 0.95, 0.55]])), "arc", "the arc would leave the frame");
  assert.equal(arcRound({ cx: 0.9, cy: 0.5, w: 0.2, h: 0.2 }, 1080, 1920).inside, false);
  assert.equal(headFor(spec([[0.4, 0.3, 0.6, 0.5]]), 0, 2).top, 0.3);
});

const rt = (s: number) => ({ value: Math.round(s * 1000), rate: 1000 });
const timeline = (over: object, probe = { width: 1920, height: 1080, rotation: 0 }) => ({
  id: "tl", canvas: { width: 1080, height: 1920 }, assets: [{ id: "a", probe }],
  tracks: [{ id: "video", kind: "video", items: [{ type: "clip", asset_ref: "a", timeline_start: rt(0), source_in: rt(0), source_out: rt(10), ...over }] }],
});
const path = (xs: [number, number][]) => ({ auto_reframe: { keys: xs.map(([t, x]) => ({ time: rt(t), center_x: x, center_y: 0.4 })) } });

test("wide footage in a vertical frame is cropped to the face, held still, and cut when it moves away", () => {
  const still = planFromTimeline(timeline(path([[0, 0.25], [2, 0.26], [5, 0.24], [9, 0.25]])));
  assert.equal(still.clips[0].pic?.length, 1);
  const [l, , r] = still.clips[0].pic![0].crop!;
  assert.ok(Math.abs(l + (1 - l - r) / 2 - 0.25) < 0.01, "centred on the face");
  assert.ok(Math.abs(1 - l - r - 0.3164) < 0.001, "9:16 of a 16:9 frame");
  const moved = planFromTimeline(timeline(path([[0, 0.25], [2, 0.25], [4, 0.8], [8, 0.8]])));
  assert.deepEqual(moved.clips[0].pic?.map((p) => p.src_in), [0, 4]);
  assert.equal(planFromTimeline(timeline(path([[0, 0.02]]))).clips[0].pic![0].crop![0], 0, "never past the edge");
  assert.equal(planFromTimeline(timeline(path([[0, 0.25]]), { width: 1080, height: 1920, rotation: 0 })).clips[0].pic, undefined, "vertical footage needs no crop");
  assert.equal(planFromTimeline(timeline({})).clips[0].pic, undefined);
});

test("kinetic captions reach the renderer with their beat and colour", () => {
  const plan = withKineticType({ clips: [{ in: 0, out: 5.2 }], captions: [{ start: 0, end: 5.2, text: words.map((w) => w.text).join(" ") }], overlays: [] }, "#FF9B19");
  const p = parsePlan(JSON.stringify(plan));
  assert.ok(p.ok);
  const s = buildRenderSpec({ plan: p.plan, kind: "hybrid", aspect: "9:16", hasFootage: true, sourceDuration: 6 });
  assert.ok(s.captions.length >= 3);
  assert.deepEqual(s.captions.map((c) => c.beat), s.captions.map((_, i) => i));
  assert.ok(s.captions.every((c) => c.style === "kinetic" && c.accent === "#FF9B19"));
});
