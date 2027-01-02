import { test } from "node:test";
import assert from "node:assert/strict";
import { autoFixAll, stageA } from "../src/lib/engines/qa.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const scene = (start: number, end: number, extra = {}) => ({ start, end, type: "broll" as const, keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: true, detail: "", ...extra });
const words = (text: string, start: number, per: number) => text.split(" ").map((t, i) => ({ text: t, start: start + i * per, end: start + (i + 1) * per }));

const base = (): RenderSpec => ({
  version: 1, title: "t", kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 1800, duration: 60, hasFootage: true,
  segments: [{ srcIn: 0, srcOut: 60, frames: 1800, startFrame: 0, zoom: 1 }],
  captions: [{ start: 1, end: 3, text: "hello there", style: "clean_pop", words: words("hello there", 1, 1) }],
  scenes: [scene(10, 13)],
  zooms: [],
  sfx: [{ at: 2, sound: "pop" }],
  safe: { top: 0, bottom: 0, left: 0, right: 0 }, language: "en",
});

test("a clean spec passes", () => {
  assert.deepEqual(stageA(base()), []);
  const r = autoFixAll(base());
  assert.deepEqual(r.fixed, []);
  assert.deepEqual(r.spec, base());
});

test("metronome punch-ins: every other one goes, and its cut pieces go back to full frame", () => {
  const s = base();
  s.zooms = [0, 4, 8, 12, 16].map((t) => ({ start: t, end: t + 1, scale: 1.1 }));
  s.segments = [0, 4, 8, 12, 16].flatMap((t) => [
    { srcIn: t, srcOut: t + 1, frames: 30, startFrame: t * 30, zoom: 1.1 },
    { srcIn: t + 1, srcOut: t + 4, frames: 90, startFrame: (t + 1) * 30, zoom: 1 },
  ]);
  assert.equal(stageA(s)[0].ruleId, "QA_PACE_01");
  const r = autoFixAll(s);
  assert.deepEqual(r.spec.zooms.map((z) => z.start), [0, 8, 16]);
  assert.deepEqual(r.spec.segments.filter((g) => g.zoom > 1).map((g) => g.srcIn), [0, 8, 16]);
  assert.deepEqual(r.left, []);
});

test("unasked shake goes; asked shake stays", () => {
  const s = base();
  s.scenes = [scene(10, 13, { type: "graphic", cameraMove: "handheld" })];
  assert.equal(stageA(s, { asked: "shake it on the drop" }).length, 0);
  const r = autoFixAll(s);
  assert.equal(r.spec.scenes[0].cameraMove, undefined);
  assert.deepEqual(r.fixed, ["QA_SHAKE_01"]);
});

test("fast captions lose filler words, then split", () => {
  const s = base();
  const text = "so um basically we literally just tripled revenue in one quarter right okay";
  s.captions = [{ start: 0, end: 2.6, text, style: "clean_pop", words: words(text, 0, 0.2) }];
  assert.equal(stageA(s)[0].ruleId, "QA_CAPT_01");
  const r = autoFixAll(s);
  assert.ok(!r.spec.captions.some((c) => /\b(um|basically|literally)\b/.test(c.text)));
  assert.equal(r.left.filter((x) => x.ruleId === "QA_CAPT_01").length, 0);
  // Nothing to leave out: the caption is split at its middle word instead.
  const long = "revenue tripled across every single region during the third quarter of this year";
  s.captions = [{ start: 0, end: 6, text: long, style: "clean_pop", words: words(long, 0, 0.45) }];
  const r2 = autoFixAll(s);
  assert.equal(r2.spec.captions.length, 2);
  assert.equal(r2.spec.captions.map((c) => c.text).join(" "), long);
  assert.equal(r2.spec.captions[0].end, r2.spec.captions[1].start);
});

test("sound effects: no repeats within 10 s, at most 5 in any 10 s", () => {
  const s = base();
  s.sfx = Array.from({ length: 12 }, (_, i) => ({ at: i * 0.8, sound: "pop" as const, id: `fx${i % 3}` }));
  assert.equal(stageA(s)[0].ruleId, "QA_SFX_01");
  const r = autoFixAll(s);
  assert.deepEqual(r.left, []);
  assert.ok(r.spec.sfx!.length <= 5);
});

test("cutaways are kept between 1 and 6 s and off the hook", () => {
  const s = base();
  s.scenes = [scene(0, 0.4), scene(20, 30)];
  const r = autoFixAll(s);
  assert.deepEqual(r.spec.scenes.map((x) => [x.start, x.end]), [[0.5, 1.5], [20, 26]]);
  assert.deepEqual(r.left, []);
});
