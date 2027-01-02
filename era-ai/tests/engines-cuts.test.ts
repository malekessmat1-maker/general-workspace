import { test } from "node:test";
import assert from "node:assert/strict";
import { RUSHES_CUTS, hookOnset, tightenClips } from "../src/lib/render/spec.ts";

const fps = 30;

test("cuts: pauses over half a second go, 20 ms before speech and 160 ms after are kept", () => {
  // Words 0.5-2.0 and 2.7-4.8 (a 0.7 s pause), clip 0-5 s: mostly talking.
  const words = [{ start: 0.5, end: 2 }, { start: 2.7, end: 4.8 }];
  const out = tightenClips([{ inF: 0, outF: 150 }], words, fps, RUSHES_CUTS);
  // The pause splits the clip: the first span ends 160 ms (5 frames) after 2.0 s, the second starts 1 frame before 2.7 s.
  assert.deepEqual(out.map((c) => [c.inF, c.outF]), [[0, 65], [80, 150]]);
  // Era's own rule keeps a 0.7 s pause.
  assert.equal(tightenClips([{ inF: 0, outF: 150 }], words, fps).length, 1);
});

test("cuts: the first word is heard within 100 ms", () => {
  const words = [{ start: 1.2, end: 2 }];
  assert.deepEqual(hookOnset([{ inF: 0, outF: 90 }, { inF: 100, outF: 160 }], words, fps), [{ inF: 35, outF: 90 }, { inF: 100, outF: 160 }]);
  assert.deepEqual(hookOnset([{ inF: 34, outF: 90 }], words, fps), [{ inF: 34, outF: 90 }], "already within 100 ms");
  assert.deepEqual(hookOnset([{ inF: 0, outF: 38 }], [{ start: 1.25, end: 1.3 }], fps), [{ inF: 0, outF: 38 }], "never leaves a sliver");
});
