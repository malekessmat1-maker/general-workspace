import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addCaption,
  deleteSegment,
  moveItem,
  moveSegment,
  normalize,
  retimeWord,
  rippleDeleteRange,
  segmentAt,
  setAspect,
  setCaptionText,
  setSpeed,
  setTransition,
  snap,
  splitAt,
  transitionAtPiece,
  trimSegment,
} from "../src/lib/editor/ops.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

// Three 2-second pieces of footage (0–2, 2–4, 4–6 on the output), a caption in each, a text pop in the second.
const base = (): RenderSpec =>
  normalize({
    version: 1, title: "t", kind: "caption_only", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 180, duration: 6,
    hasFootage: true,
    segments: [
      { srcIn: 10, srcOut: 12, frames: 60, startFrame: 0, zoom: 1 },
      { srcIn: 20, srcOut: 22, frames: 60, startFrame: 60, zoom: 1 },
      { srcIn: 30, srcOut: 32, frames: 60, startFrame: 120, zoom: 1 },
    ],
    captions: [
      { start: 0.2, end: 1.8, text: "one a", style: "clean_pop", words: [{ text: "one", start: 0.2, end: 1 }, { text: "a", start: 1, end: 1.8 }] },
      { start: 2.2, end: 3.8, text: "two b", style: "clean_pop", words: [{ text: "two", start: 2.2, end: 3 }, { text: "b", start: 3, end: 3.8 }] },
      { start: 4.2, end: 5.8, text: "three c", style: "clean_pop", words: [{ text: "three", start: 4.2, end: 5 }, { text: "c", start: 5, end: 5.8 }] },
    ],
    scenes: [{ start: 2.5, end: 3.5, type: "text", keywords: ["WOW"], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: false, detail: "" }],
    zooms: [],
    sfx: [{ at: 2.4, sound: "pop" }],
    safe: { top: 0.1, bottom: 0.1, left: 0.05, right: 0.05 },
    language: "en",
  } as RenderSpec);

const texts = (s: RenderSpec) => s.captions.map((c) => c.text);
const contiguous = (s: RenderSpec) => s.segments.every((x, i) => x.startFrame === (i ? s.segments[i - 1].startFrame + s.segments[i - 1].frames : 0));

test("split: one piece becomes two at the playhead, source times continuous", () => {
  const s = splitAt(base(), 3);
  assert.equal(s.segments.length, 4);
  assert.deepEqual([s.segments[1].srcIn, s.segments[1].srcOut, s.segments[2].srcIn, s.segments[2].srcOut], [20, 21, 21, 22]);
  assert.equal(s.duration, 6);
  assert.ok(contiguous(s));
  assert.equal(segmentAt(s, 3.01), 2);
});

test("ripple delete of a piece takes its caption, pop and sound with it, and moves the rest up", () => {
  const s = deleteSegment(base(), 1);
  assert.equal(s.duration, 4);
  assert.deepEqual(texts(s), ["one a", "three c"]);
  assert.equal(s.scenes.length, 0);
  assert.equal((s.sfx ?? []).length, 0);
  assert.equal(s.captions[1].start, 2.2);
  assert.equal(s.captions[1].words[0].start, 2.2);
  assert.ok(contiguous(s));
});

test("delete without ripple keeps every other item's time", () => {
  const s = deleteSegment(base(), 0, false);
  assert.equal(s.duration, 4);
  assert.deepEqual(texts(s), ["one a", "two b"]);
  assert.equal(s.captions[1].start, 2.2);
});

test("reorder moves a piece with its linked items", () => {
  const s = moveSegment(base(), 2, 0);
  assert.deepEqual(s.segments.map((x) => x.srcIn), [30, 10, 20]);
  assert.deepEqual(texts(s), ["three c", "one a", "two b"]);
  assert.equal(s.captions[0].start, 0.2);
  assert.equal(s.scenes[0].start, 4.5);
  assert.equal(s.sfx?.[0].at, 4.4);
});

test("trim in point: the piece starts later in its source, later pieces move up", () => {
  const s = trimSegment(base(), 1, "in", 0.5);
  assert.equal(s.segments[1].srcIn, 20.5);
  assert.equal(s.segments[1].frames, 45);
  assert.equal(s.duration, 5.5);
  assert.equal(s.captions[2].start, 3.7);
  // The second caption keeps its footage moment (2.2 → cut off before 2.5, so it now starts with the piece)
  assert.equal(s.captions[1].start, 2);
  assert.ok(contiguous(s));
});

test("trim out point longer is capped by the source length", () => {
  const s = trimSegment(base(), 2, "out", 10, 33);
  assert.equal(s.segments[2].srcOut, 33);
  assert.equal(s.duration, 7);
});

test("speed: a piece at 2x is half as long and its items are retimed with it", () => {
  const s = setSpeed(base(), 1, 2);
  assert.equal(s.segments[1].frames, 30);
  assert.equal(s.segments[1].srcOut, 22);
  assert.equal(s.duration, 5);
  assert.equal(s.captions[1].start, 2.1);
  assert.equal(s.captions[2].start, 3.2);
});

test("caption text change re-spreads its words; word retime keeps order", () => {
  let s = setCaptionText(base(), 0, "hello brave new world");
  assert.equal(s.captions[0].words.length, 4);
  assert.equal(s.captions[0].words[0].start, 0.2);
  assert.equal(s.captions[0].words[3].end, 1.8);
  s = retimeWord(s, 0, 1, 0.1, 5);
  const w = s.captions[0].words;
  assert.ok(w[1].start > w[0].start && w[1].end <= w[2].end);
});

test("ripple delete range cuts the video under an overlay", () => {
  const s = rippleDeleteRange(base(), 2.5, 3.5);
  assert.equal(s.duration, 5);
  assert.equal(s.scenes.length, 0);
  assert.ok(contiguous(s));
});

test("transitions sit on cuts and follow their piece", () => {
  let s = setTransition(base(), 2, "flash");
  assert.equal(transitionAtPiece(s, 2)?.kind, "flash");
  s = moveSegment(s, 2, 1);
  assert.equal(transitionAtPiece(s, 1)?.kind, "flash");
  s = setTransition(s, 1, null);
  assert.equal((s.transitions ?? []).length, 0);
});

test("aspect, add, move, snap", () => {
  let s = setAspect(base(), "16:9");
  assert.deepEqual([s.width, s.height], [1920, 1080]);
  s = addCaption(s, 5.5, "end card", "minimal", 2);
  assert.equal(s.captions.at(-1)?.end, 6);
  s = moveItem(s, "scenes", 0, 0.5);
  assert.equal(s.scenes[0].start, 0.5);
  assert.equal(snap(2.03, [2, 4], 0.1), 2);
  assert.equal(snap(2.5, [2, 4], 0.1), 2.5);
});

test("trim: an unknown or unreadable source length never blocks a trim", () => {
  for (const len of [Number.NaN, Number.POSITIVE_INFINITY, 0]) {
    const s = trimSegment(base(), 1, "out", -0.5, len);
    assert.equal(s.segments[1].frames, 45);
  }
});
