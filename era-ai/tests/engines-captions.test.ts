import { test } from "node:test";
import assert from "node:assert/strict";
import { oneCaptionLayer, repeatsCaptions } from "../src/lib/engines/captions.ts";
import type { RenderCaption, RenderScene } from "../sandbox/render/src/types.ts";

const cap = (start: number, end: number, text: string): RenderCaption => ({ start, end, text, style: "clean_pop", words: [] });
const pop = (start: number, end: number, keywords: string[], over: Partial<RenderScene> = {}): RenderScene => ({
  start, end, type: "text", keywords, icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: false, detail: "", ...over,
});

test("one caption layer: a pop repeating the caption on screen is left out", () => {
  const caps = [cap(0, 2, "We grew revenue by"), cap(2, 4, "seventy percent last year.")];
  assert.equal(repeatsCaptions(pop(1.5, 3, ["revenue by seventy percent"]), caps), true, "a run across two captions");
  assert.equal(repeatsCaptions(pop(1.5, 3, ["seventy revenue"]), caps), false, "not in order");
  assert.equal(repeatsCaptions(pop(5, 6, ["seventy percent"]), caps), false, "not on screen together");
  assert.equal(repeatsCaptions(pop(2, 3, ["70%"]), caps), false, "one-word emphasis stays");
  assert.equal(repeatsCaptions(pop(2, 3, ["seventy percent"], { fullFrame: true }), caps), false, "full-frame graphics are not pops");
  assert.equal(repeatsCaptions(pop(0, 1, ["Wow"]), [cap(0, 1, "Wow!")]), true, "a one-word pop that is the whole caption");
  const r = oneCaptionLayer([pop(1.5, 3, ["revenue by seventy percent"]), pop(2, 3, ["70%"])], caps);
  assert.equal(r.dropped, 1);
  assert.deepEqual(r.scenes.map((s) => s.keywords[0]), ["70%"]);
});

test("one caption layer: Arabic words compare the same way", () => {
  const caps = [cap(0, 3, "هذا هو السر الحقيقي للنجاح")];
  assert.equal(repeatsCaptions(pop(1, 2, ["السر الحقيقي"]), caps), true);
  assert.equal(repeatsCaptions(pop(1, 2, ["النجاح السر"]), caps), false);
});
