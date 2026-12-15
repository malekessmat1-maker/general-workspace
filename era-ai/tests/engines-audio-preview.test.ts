import { test } from "node:test";
import assert from "node:assert/strict";
import { BED, bedGain, cuesIn, duckAt, loopOffset, mixKey, previewWindows, speechSpans, synthCue, windowAt, WINDOW_TAIL } from "../src/lib/engines/audio/preview.ts";

test("preview windows: 30 s each, 1.9 s tail, clipped to the end", () => {
  const ws = previewWindows(75);
  assert.deepEqual(ws.map((w) => [w.start, w.end, w.tailEnd]), [[0, 30, 30 + WINDOW_TAIL], [30, 60, 60 + WINDOW_TAIL], [60, 75, 75]]);
  assert.equal(previewWindows(0).length, 1);
  assert.equal(windowAt(29.99, 75), 0);
  assert.equal(windowAt(30, 75), 1);
  assert.equal(windowAt(500, 75), 2);
});

test("preview bed: fades in and out, drops while someone speaks, recovers over the release", () => {
  const spans = speechSpans({ captions: [{ start: 2, end: 4, text: "a b", style: "clean" as never, words: [{ text: "a", start: 2, end: 2.8 }, { text: "b", start: 3, end: 3.9 }] }], voiceover: undefined });
  assert.deepEqual(spans, [{ start: 2, end: 3.9 }], "words under 0.3 s apart merge");
  assert.equal(bedGain(0, 20, 1, spans), 0);
  assert.ok(Math.abs(bedGain(1.5, 20, 1, spans) - BED.level) < 1e-9);
  assert.ok(Math.abs(bedGain(3, 20, 1, spans) - BED.level * BED.duck) < 1e-9);
  assert.ok(duckAt(3.9 + BED.release / 2, spans) > BED.duck && duckAt(3.9 + BED.release / 2, spans) < 1);
  assert.equal(duckAt(5, spans), 1);
  assert.ok(bedGain(19.5, 20, 1, spans) < bedGain(17, 20, 1, spans));
  assert.equal(bedGain(5, 20, 0, spans), 0);
});

test("preview cues, loops and the change key", () => {
  const cues = [{ at: 1, sound: "pop" as const }, { at: 29.8, sound: "whoosh" as const }, { at: 40, sound: "hit" as const }];
  assert.deepEqual(cuesIn(cues, 30, 60).map((c) => c.at), [29.8, 40]);
  assert.ok(Math.abs(loopOffset(70, 30) - 10) < 1e-9);
  for (const s of ["whoosh", "hit", "pop"] as const) {
    const x = synthCue(s);
    const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(peak > 0.01 && peak <= 1, s);
  }
  const base = { duration: 10, captions: [], sfx: [], music: { query: "calm", url: "https://x/a.mp3" } };
  assert.equal(mixKey(base), mixKey({ ...base }));
  assert.notEqual(mixKey(base), mixKey({ ...base, music: { ...base.music, volume: 0.5 } }));
});
