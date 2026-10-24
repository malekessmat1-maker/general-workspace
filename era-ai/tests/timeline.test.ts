import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MIN_CLIP,
  addText,
  clipStarts,
  initialEdit,
  isUntouched,
  locate,
  moveClip,
  moveText,
  removeClip,
  resizeText,
  splitAt,
  textsAt,
  toInstructions,
  editFromPlan,
  totalDuration,
  trimClip,
  updateText,
} from "../src/lib/timeline.ts";

test("a new edit is the whole source, untouched", () => {
  const e = initialEdit(12.5);
  assert.equal(e.clips.length, 1);
  assert.equal(totalDuration(e), 12.5);
  assert.ok(isUntouched(e, 12.5));
});

test("split, then ripple-delete the middle", () => {
  let e = initialEdit(10);
  e = splitAt(e, 3);
  e = splitAt(e, 5);
  assert.deepEqual(e.clips.map((c) => [c.in, c.out]), [[0, 3], [3, 5], [5, 10]]);
  e = removeClip(e, e.clips[1].id);
  assert.deepEqual(e.clips.map((c) => [c.in, c.out]), [[0, 3], [5, 10]]);
  assert.equal(totalDuration(e), 8);
  // timeline 4s is source 6s (1s into the second clip)
  assert.deepEqual(locate(e.clips, 4), { index: 1, source: 6 });
  assert.equal(isUntouched(e, 10), false);
});

test("split refuses slivers and the last clip can't be deleted", () => {
  const e = initialEdit(10);
  assert.equal(splitAt(e, MIN_CLIP / 2), e);
  assert.equal(splitAt(e, 10 - MIN_CLIP / 2), e);
  assert.equal(removeClip(e, e.clips[0].id), e);
});

test("reorder clips", () => {
  let e = splitAt(splitAt(initialEdit(9), 3), 6);
  const [a, b, c] = e.clips.map((x) => x.id);
  e = moveClip(e, c, 0);
  assert.deepEqual(e.clips.map((x) => x.id), [c, a, b]);
  assert.deepEqual(clipStarts(e.clips), [0, 3, 6]);
  assert.equal(moveClip(e, c, 0), e);
});

test("trim stays inside the source and keeps a minimum length", () => {
  let e = initialEdit(10);
  const id = e.clips[0].id;
  e = trimClip(e, id, "in", -4, 10);
  assert.equal(e.clips[0].in, 0);
  e = trimClip(e, id, "in", 2, 10);
  e = trimClip(e, id, "out", 99, 10);
  assert.deepEqual([e.clips[0].in, e.clips[0].out], [2, 10]);
  e = trimClip(e, id, "out", 1, 10);
  assert.equal(e.clips[0].out, 2 + MIN_CLIP);
});

test("text overlays: add, move, resize, and they shrink with the cut", () => {
  let e = initialEdit(10);
  const r = addText(e, 9.5, "Hello");
  e = r.edit;
  assert.deepEqual([e.texts[0].start, e.texts[0].end], [8, 10]); // pushed back so it fits
  e = moveText(e, r.id, 1);
  assert.deepEqual([e.texts[0].start, e.texts[0].end], [1, 3]);
  e = resizeText(e, r.id, "end", 5);
  assert.equal(e.texts[0].end, 5);
  assert.equal(textsAt(e.texts, 4).length, 1);
  assert.equal(textsAt(e.texts, 5).length, 0);
  e = updateText(e, r.id, { text: "x".repeat(500), position: "top" });
  assert.equal(e.texts[0].text.length, 120);
  assert.equal(e.texts[0].position, "top");
  // cut the timeline down to 4 s: the text is clipped to fit
  e = trimClip(e, e.clips[0].id, "out", 4, 10);
  assert.equal(e.texts[0].end, 4);
});

test("cut list for VIVI lists the kept parts and text", () => {
  let e = splitAt(initialEdit(20), 5);
  e = removeClip(e, e.clips[0].id);
  e = addText(e, 0, "Watch this").edit;
  const s = toInstructions(e, 20);
  assert.match(s, /1\. 0:05\.0 – 0:20\.0/);
  assert.match(s, /“Watch this” from 0:00\.0 to 0:02\.0, bottom of frame/);
  assert.ok(toInstructions(e, 20, 50).length <= 50);
});

test("editFromPlan maps VIVI's clips and source-timed captions onto the timeline", () => {
  const e = editFromPlan({ clips: [{ in: 2, out: 5 }, { in: 10, out: 12 }, { in: 3, out: 3.05 }], captions: [{ start: 10.5, end: 11.5, text: " Second " }, { start: 7, end: 8, text: "cut away" }, { start: 2, end: 3, text: "First" }] }, 20);
  assert.ok(e);
  assert.deepEqual(e.clips.map((c) => [c.in, c.out]), [[2, 5], [10, 12]]);
  assert.deepEqual(e.texts.map((x) => [x.text, x.start, x.end]), [["Second", 3.5, 4.5], ["First", 0, 1]]);
  assert.equal(editFromPlan({ clips: [] }, 20), null);
  assert.equal(editFromPlan(null, 20), null);
  assert.deepEqual(editFromPlan({ clips: [{ in: 18, out: 40 }] }, 20)?.clips.map((c) => [c.in, c.out]), [[18, 20]]);
});
