import { test } from "node:test";
import assert from "node:assert/strict";
import { blankDna, dnaSchema } from "../src/lib/dna.ts";
import { dnaFromReferences, frameStats, presetOf, type FrameStats } from "../src/lib/engines/styleclone.ts";

/** A flat frame of one colour, with a band of fine stripes (captions) near the bottom when asked. */
function frame(rgb: [number, number, number], captions: boolean): FrameStats {
  const w = 64, h = 112, px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, stripe = captions && y > 80 && y < 88 && x % 2 === 0;
    px[i] = stripe ? 255 : rgb[0]; px[i + 1] = stripe ? 255 : rgb[1]; px[i + 2] = stripe ? 255 : rgb[2]; px[i + 3] = 255;
  }
  return frameStats(px, w, h);
}

const fast = () => presetOf({
  name: "fast.mp4", seconds: 20, cuts: Array.from({ length: 12 }, (_, i) => 1.5 * (i + 1)),
  frames: Array.from({ length: 40 }, (_, i) => frame(i % 2 ? [12, 12, 16] : [230, 40, 60], true)),
});

test("a fast, red-accented reference: punchy pacing, punch-ins, its accent as the highlight, a valid profile", () => {
  const p = fast();
  assert.ok(p.rhythm.avgShot < 2.2);
  const { dna, lines } = dnaFromReferences(blankDna("Mine"), [p]);
  assert.equal(dna.style.pacing, "punchy");
  assert.ok(["punch", "dynamic"].includes(dna.style.zooms));
  assert.match(dna.captions.highlight, /^#[0-9A-F]{6}$/);
  assert.ok(dnaSchema.safeParse(dna).success);
  assert.match(lines[0], /1 reference/);
  assert.match(dna.notes, /Matched to references/);
});

test("a slow reference gives calm pacing; matching again replaces the note instead of adding another", () => {
  const slow = presetOf({ name: "slow.mp4", seconds: 30, cuts: [8, 16, 24], frames: Array.from({ length: 30 }, () => frame([40, 60, 90], false)) });
  const once = dnaFromReferences(blankDna("Mine"), [slow]).dna;
  assert.equal(once.style.pacing, "calm");
  const twice = dnaFromReferences(once, [slow]).dna;
  assert.equal(twice.notes.match(/Matched to references/g)!.length, 1);
  assert.deepEqual(dnaFromReferences(once, []).dna, once);
});
