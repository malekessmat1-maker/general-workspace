import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../src/lib/editor/ops.ts";
import {
  acceptSuggestion,
  addZoom,
  fillerRanges,
  loudPeaks,
  mergeRanges,
  packRows,
  previewSpec,
  removeRanges,
  setZoomScale,
  silenceRanges,
  suggestMoments,
  transcriptWords,
  violationTarget,
  wordRanges,
} from "../src/lib/editor/timeline-logic.ts";
import { autoFixAll, stageA } from "../src/lib/engines/qa.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const w = (text: string, start: number, end: number) => ({ text, start, end });
// One 10-second piece of footage; two captions with word timings and a long pause between them.
const base = (): RenderSpec =>
  normalize({
    version: 1, title: "t", kind: "caption_only", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 300, duration: 10,
    hasFootage: true,
    segments: [{ srcIn: 0, srcOut: 10, frames: 300, startFrame: 0, zoom: 1 }],
    captions: [
      { start: 0.5, end: 3, text: "so um we grew", style: "clean_pop", words: [w("so", 0.5, 0.8), w("um", 0.8, 1.2), w("we", 1.2, 2), w("grew", 2, 3)] },
      { start: 5, end: 8, text: "NEVER by 70%", style: "clean_pop", words: [w("NEVER", 5, 6), w("by", 6, 7), w("70%", 7, 8)] },
    ],
    scenes: [],
    zooms: [],
    sfx: [],
    safe: { top: 0.1, bottom: 0.1, left: 0.05, right: 0.05 },
    language: "en",
  } as RenderSpec);

test("packRows: overlapping items go to new rows, touching ones share a row", () => {
  const { rows, count } = packRows([{ start: 0, end: 2 }, { start: 1, end: 3 }, { start: 2, end: 4 }, { start: 1.5, end: 1.8 }]);
  assert.deepEqual(rows, [0, 1, 0, 2]);
  assert.equal(count, 3);
  assert.deepEqual(packRows([]), { rows: [], count: 1 });
});

test("transcript: words in order; a selected run is one range; ranges merge", () => {
  const words = transcriptWords(base());
  assert.deepEqual(words.map((x) => x.text), ["so", "um", "we", "grew", "NEVER", "by", "70%"]);
  assert.deepEqual(wordRanges(words, new Set([1, 2, 5])), [{ start: 0.8, end: 2 }, { start: 6, end: 7 }]);
  assert.deepEqual(mergeRanges([{ start: 3, end: 4 }, { start: 0, end: 1 }, { start: 0.5, end: 2 }]), [{ start: 0, end: 2 }, { start: 3, end: 4 }]);
});

test("deleting words cuts that time out of the video and keeps the words either side", () => {
  const s = base();
  const words = transcriptWords(s);
  const next = removeRanges(s, wordRanges(words, new Set([1]))); // "um" 0.8–1.2
  assert.ok(Math.abs(next.duration - 9.6) < 0.05, `duration ${next.duration}`);
  assert.deepEqual(transcriptWords(next).map((x) => x.text), ["so", "we", "grew", "NEVER", "by", "70%"]);
  assert.equal(next.segments.length, 2);
  const never = transcriptWords(next).find((x) => x.text === "NEVER")!;
  assert.ok(Math.abs(never.start - 4.6) < 0.05);
});

test("remove fillers takes 'so' and 'um' out; remove silences closes the long pause", () => {
  const s = base();
  const words = transcriptWords(s);
  assert.deepEqual(fillerRanges(words), [{ start: 0.5, end: 0.8 }, { start: 0.8, end: 1.2 }]);
  const nf = removeRanges(s, fillerRanges(words));
  assert.deepEqual(transcriptWords(nf).map((x) => x.text), ["we", "grew", "NEVER", "by", "70%"]);
  const gaps = silenceRanges(s, words, 0.6, 0.12);
  assert.deepEqual(gaps, [{ start: 3.12, end: 4.88 }, { start: 8.12, end: 10 }]);
  const ns = removeRanges(s, gaps);
  assert.ok(ns.duration < 6.5 && ns.duration > 6, `duration ${ns.duration}`);
  assert.equal(transcriptWords(ns).length, 7);
});

test("without footage nothing is cut", () => {
  const s = { ...base(), hasFootage: false };
  assert.equal(removeRanges(s, [{ start: 1, end: 2 }]), s);
});

test("zooms: add, rescale (clamped), and the preview hides/mutes tracks without touching the spec", () => {
  let s = addZoom(base(), 2);
  assert.deepEqual(s.zooms, [{ start: 2, end: 3.2, scale: 1.15 }]);
  s = setZoomScale(s, 0, 9);
  assert.equal(s.zooms[0].scale, 2.5);
  const p = previewSpec({ ...s, music: { query: "x" } }, { zooms: { hidden: true }, audio: { muted: true }, segments: { muted: true } });
  assert.deepEqual(p.zooms, []);
  assert.equal(p.music, undefined);
  assert.equal(p.segments[0].volume, 0);
  assert.equal(s.zooms.length, 1);
  assert.equal(previewSpec(s, {}), s);
});

test("suggestions: a figure gets a graphic, a stressed word a punch-in; accepting adds it; existing items block them", () => {
  const s = base();
  const sug = suggestMoments(s);
  assert.deepEqual(sug.map((x) => [x.kind, x.label]), [["zoom", "NEVER"], ["graphic", "70%"]]);
  const withZoom = acceptSuggestion(s, sug[0]);
  assert.equal(withZoom.zooms.length, 1);
  const withPop = acceptSuggestion(s, sug[1]);
  assert.deepEqual(withPop.scenes[0].keywords, ["70%"]);
  assert.equal(withPop.scenes[0].type, "text");
  assert.deepEqual(suggestMoments(withZoom).map((x) => x.kind), ["graphic"]);
  assert.ok(suggestMoments(s, { peaks: [1.5] }).some((x) => x.kind === "zoom" && x.label === "we"));
});

test("loudPeaks finds the loud moment on the output timeline", () => {
  const s = base();
  const env = new Array(100).fill(0.1); // 10 per second, 10 s
  env[42] = 0.9; // source 4.2 s
  assert.deepEqual(loudPeaks(s, [env], 10), [4.2]);
});

test("a check points at its item, and one-click fix fixes only that rule", () => {
  const s = {
    ...base(),
    zooms: [0, 1, 2, 3, 4].map((k) => ({ start: k * 2, end: k * 2 + 0.5, scale: 1.2 })),
    scenes: [{ start: 0, end: 0.4, type: "broll", keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: false, detail: "" }],
  } as RenderSpec;
  const pace = stageA(s).find((c) => c.ruleId === "QA_PACE_01")!;
  assert.deepEqual(violationTarget(pace), { kind: "zooms", i: 0 });
  const r = autoFixAll(s, { only: ["QA_PACE_01"] });
  assert.deepEqual(r.fixed, ["QA_PACE_01"]);
  assert.ok(r.left.some((c) => c.ruleId === "QA_BROLL_01"));
});

import { diffSpecs, scopedInstruction, targetSpan } from "../src/lib/editor/scopedFix.ts";

test("scoped fix: the instruction names the item, its id, kind, times and the comment", () => {
  const s = base();
  const text = scopedInstruction(s, { kind: "captions", i: 1 }, "  make this   bigger ");
  assert.match(text, /Fix only the caption "NEVER by 70%" at 5\.00 s to 8\.00 s/);
  assert.match(text, /Scope: item captions#1 \(kind captions, 5\.00 s to 8\.00 s\)/);
  assert.match(text, /The customer's comment: make this bigger$/);
  const range = scopedInstruction(s, { range: { start: 0.5, end: 3 } }, "too slow");
  assert.match(range, /from 0\.50 s to 3\.00 s \(where it says "so um we grew"\)/);
  assert.equal(targetSpan(s, { kind: "scenes", i: 4 }), null);
});

test("scoped fix: the diff finds what the revision changed", () => {
  const s = base();
  assert.deepEqual(diffSpecs(s, s), { changed: [], removed: 0, any: false });
  const next = { ...addZoom(s, 2), captions: [s.captions[0], { ...s.captions[1], text: "NEVER EVER" }] };
  const d = diffSpecs(s, next);
  assert.deepEqual(d.changed, [{ kind: "captions", i: 1 }, { kind: "zooms", i: 0 }]);
  assert.equal(d.removed, 0);
  assert.equal(diffSpecs(s, { ...s, captions: [s.captions[0]] }).removed, 1);
  assert.equal(diffSpecs(s, { ...s, grade: { look: "vintage_film" } }).any, true);
});

test("cutting a pause keeps an overlay that overlaps it (shortened) and moves the ones after it up", () => {
  const pop = { type: "text", keywords: ["X"], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: false, detail: "" };
  const s = { ...base(), scenes: [{ ...pop, start: 2.5, end: 4.5 }, { ...pop, start: 6, end: 7 }, { ...pop, start: 3.5, end: 4.5 }], zooms: [{ start: 5.5, end: 6.5, scale: 1.2 }], sfx: [{ at: 4, sound: "pop" as const }, { at: 6, sound: "hit" as const }] } as RenderSpec;
  const next = removeRanges(s, [{ start: 3, end: 5 }]);
  assert.ok(Math.abs(next.duration - 8) < 0.05);
  // [2.5, 4.5] → [2.5, 3]; [6, 7] → [4, 5]; [3.5, 4.5] was all in the cut: gone
  assert.deepEqual(next.scenes.map((x) => [x.start, x.end]), [[2.5, 3], [4, 5]]);
  assert.deepEqual(next.zooms.map((z) => [z.start, z.end]), [[3.5, 4.5]]);
  assert.deepEqual(next.sfx!.map((c) => c.at), [4]);
});
