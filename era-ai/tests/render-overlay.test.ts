import { test } from "node:test";
import assert from "node:assert/strict";
import { frameKeys } from "../sandbox/render/src/frameKeys.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

// The renderer draws one overlay frame per key (sandbox/render/render.mjs): equal keys must mean equal pictures,
// and anything that moves must get its own key.

const spec = (over: Partial<RenderSpec> = {}): RenderSpec => ({
  version: 1, title: "t", kind: "caption_only", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 120, duration: 4,
  hasFootage: true, segments: [], scenes: [], zooms: [], safe: { top: 0.12, bottom: 0.18, left: 0.06, right: 0.06 }, language: "en",
  captions: [{ start: 1, end: 3, text: "hello there", style: "vu_yellow", words: [{ text: "hello", start: 1, end: 1.5 }, { text: "there", start: 1.5, end: 3 }] }],
  ...over,
} as RenderSpec);

test("overlay keys: nothing on screen is one look; a held caption is drawn once", () => {
  const k = frameKeys(spec(), 0, 119);
  assert.equal(k.length, 120);
  assert.ok(k.slice(0, 30).every((x) => x === "empty"));
  assert.ok(k.slice(90).every((x) => x === "empty"));
  // The caption fades in over 3 frames and each word pops over 3: those frames differ, the frames held between don't.
  assert.notEqual(k[30], k[31]);
  assert.equal(k[40], k[44]);
  assert.notEqual(k[44], k[46]); // "there" becomes the current word at 1.5 s (frame 45)
  const unique = new Set(k).size;
  assert.ok(unique < 20, `${unique} looks`);
});

test("overlay keys: every frame inside a scene is its own", () => {
  const k = frameKeys(spec({ scenes: [{ start: 2, end: 2.5, type: "text", keywords: ["x"], icons: [], palette: null, transition: false, fullFrame: false, detail: "" }] as unknown as RenderSpec["scenes"] }), 0, 119);
  assert.equal(new Set(k.slice(60, 75)).size, 15);
  assert.ok(k.slice(60, 75).every((x, i) => x === `f${60 + i}`));
});

test("overlay keys: a spring caption keeps moving until it settles", () => {
  const k = frameKeys(spec({ captions: [{ start: 0, end: 2, text: "pop", style: "clean_pop", words: [{ text: "pop", start: 0, end: 2 }] }] }), 0, 59);
  assert.ok(new Set(k.slice(0, 20)).size >= 15);
});
