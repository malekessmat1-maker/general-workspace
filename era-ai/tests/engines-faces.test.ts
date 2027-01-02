import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cardPlace, coversFace, facesIn, freeTop, textPopTop, type Box } from "../sandbox/render/src/faceroom.ts";
import { FACEFINDER_B64, FACEFINDER_SHA256 } from "../sandbox/render/src/engines/facefinder.mjs";
import { detectFaces } from "../sandbox/render/src/faces.mjs";

const safe = { top: 0.08, bottom: 0.12, left: 0.06, right: 0.06 };
// A speaker in a close-up: the face fills the middle of the frame.
const close = { fps: 2, boxes: Array.from({ length: 20 }, () => [[0.25, 0.45, 0.75, 0.75]] as [number, number, number, number][]) };

test("faces: the cascade is Rushes' facefinder, and a blank frame has no face", () => {
  const bytes = Buffer.from(FACEFINDER_B64, "base64");
  assert.equal(bytes.length, 239_632);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), FACEFINDER_SHA256);
  assert.deepEqual(detectFaces(new Uint8Array(256 * 456).fill(128), 256, 456), []);
});

test("faces: no track, nothing moves", () => {
  assert.deepEqual(facesIn({}, 0, 5), []);
  assert.equal(textPopTop({ safe }, 0, 2, 1080, 1920, 500, 120, 300), null);
  assert.equal(cardPlace({ safe }, 0, 2, 1080, 1920, 700, 300, 1200), null);
});

test("faces: a text pop over the face moves to the nearest free place, never below the captions", () => {
  const spec = { safe, faces: close };
  // Sits at 0.65-0.72 of the height: on the face. Captions reach 0.25 up from the bottom.
  const top = textPopTop(spec, 1, 3, 1080, 1920, 1920 * 0.28, 1920 * 0.07, 1920 * 0.25)!;
  assert.ok(top !== null);
  const box: Box = [safe.left, top / 1920, 1 - safe.right, top / 1920 + 0.07];
  assert.ok(!coversFace(facesIn(spec, 1, 3), box));
  assert.ok(top / 1920 + 0.07 <= 1 - 0.25 + 1e-9, "above the captions");
  assert.ok(top / 1920 >= safe.top);
});

test("faces: a text pop already clear stays, and a card flips side or moves down", () => {
  const spec = { safe, faces: { fps: 2, boxes: Array.from({ length: 10 }, () => [[0.05, 0.05, 0.45, 0.3]] as [number, number, number, number][]) } };
  assert.equal(textPopTop(spec, 0, 4, 1080, 1920, 1920 * 0.28, 1920 * 0.07, 1920 * 0.25), null);
  const p = cardPlace(spec, 0, 4, 1080, 1920, 1080 * 0.42, 1920 * 0.12, 1920 * 0.7)!;
  assert.ok(p.left > 1080 * 0.4, "the other side");
  const wide = cardPlace(spec, 0, 4, 1080, 1920, 1080 * 0.72, 1920 * 0.12, 1920 * 0.7)!;
  assert.ok(wide.top / 1920 >= 0.3, "moved below the face");
});

test("faces: nowhere free leaves it where it was", () => {
  const all: Box[] = [[0, 0, 1, 1]];
  assert.equal(freeTop(all, 0.5, 0.1, 0, 1, 0.05, 0.8), null);
});

test("depth captions: spans merge, the matte follows the frame, and they leave the bottom free", async () => {
  const { depthSpans } = await import("../sandbox/render/src/depth.mjs");
  const { captionLayout, captionTopPx } = await import("../sandbox/render/src/captionStyle.ts");
  const cap = (start: number, end: number, style: string) => ({ start, end, text: "Nobody tells you", style, words: [] });
  const spec = { safe, captions: [cap(0.3, 3, "depth"), cap(3, 4, "depth"), cap(5, 6, "clean_pop")], language: "en", width: 1080, height: 1920, fps: 30 } as never;
  assert.deepEqual(depthSpans(spec, 15), [[4, 60]]);
  const fonts = { inter: "i", anton: "a", montserrat: "m", arabic: "ar" };
  const withMattes = { ...(spec as object), depthMattes: { fps: 15, spans: [[4, 60]] } } as never;
  assert.equal(captionLayout(cap(0.3, 3, "depth") as never, withMattes, 30, 30, 1080, 1920, fonts).matte, "depth/m-19.png");
  assert.equal(captionLayout(cap(0.3, 3, "depth") as never, spec, 30, 30, 1080, 1920, fonts).matte, undefined);
  assert.equal(captionLayout(cap(5, 6, "clean_pop") as never, withMattes, 3, 30, 1080, 1920, fonts).matte, undefined);
  assert.equal(captionTopPx(spec, 0.5, 2.5, 1080, 1920, fonts), 0);
});
