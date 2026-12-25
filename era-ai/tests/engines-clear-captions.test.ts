import { test } from "node:test";
import assert from "node:assert/strict";
import { captionTopPx } from "../sandbox/render/src/captionStyle.ts";

const fonts = { inter: "Inter", montserrat: "Montserrat", anton: "Anton", arabic: "Cairo" } as never;
const spec = (style: string, language: string | null = "en") => ({
  safe: { top: 0.08, bottom: 0.1, left: 0.05, right: 0.05 }, language,
  captions: [{ start: 1, end: 3, text: "a caption", style, words: [] }],
}) as never;

test("captions shown with a text pop set how high it must sit; none shown means no limit", () => {
  const W = 1920, H = 1080;
  const top = captionTopPx(spec("clean_pop"), 2, 2.5, W, H, fonts);
  // 16:9: two lines of a 75.6 px look plus its lift reach well above the old text-pop spot (safe.bottom + 0.16).
  assert.ok(top > H * (0.1 + 0.16), `caption top ${top}`);
  assert.equal(captionTopPx(spec("clean_pop"), 3, 4, W, H, fonts), 0);
  assert.equal(captionTopPx(spec("clean_pop"), 0, 1, W, H, fonts), 0);
});

test("smaller looks reach less high, the phrase block counts its padding, Arabic is measured too", () => {
  const W = 1080, H = 1920;
  const pop = captionTopPx(spec("clean_pop"), 1, 2, W, H, fonts);
  const minimal = captionTopPx(spec("minimal"), 1, 2, W, H, fonts);
  const block = captionTopPx(spec("clean_block"), 1, 2, W, H, fonts);
  assert.ok(minimal < pop);
  assert.ok(block > H * 0.1);
  assert.ok(captionTopPx(spec("clean_pop", "ar"), 1, 2, W, H, fonts) > 0);
});
