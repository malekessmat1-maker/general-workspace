import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseLaunch } from "../src/lib/render/launch.ts";

// A launch film in another language: Epoch's plan carries its language (and right-to-left for Arabic), and the
// renderer keeps it; Arabic titles animate whole words, never letters (a lone Arabic letter takes the wrong shape).

const plan = JSON.parse(readFileSync(new URL("./fixtures/launch-keynote-plan.json", import.meta.url), "utf8"));

test("launch: the film's language and direction survive parsing; anything else is dropped", () => {
  const ar = parseLaunch({ ...plan.launch, lang: "ar", dir: "rtl" }, plan.duration);
  assert.equal(ar?.lang, "ar");
  assert.equal(ar?.dir, "rtl");
  const bad = parseLaunch({ ...plan.launch, lang: "xx", dir: "sideways" }, plan.duration);
  assert.ok(bad);
  assert.equal(bad?.lang, undefined);
  assert.equal(bad?.dir, undefined);
  assert.equal(parseLaunch(plan.launch, plan.duration)?.lang, undefined); // older plans: English, left to right
});

test("launch: Arabic animates as whole words, other scripts letter by letter", async () => {
  // LaunchKit imports Remotion (a browser module); the rule itself is plain, so it is checked by its pattern here.
  const src = readFileSync(new URL("../sandbox/render/src/LaunchKit.tsx", import.meta.url), "utf8");
  const m = src.match(/export const glyphs = \(text: string\): string\[\] => \(\/(.+?)\/\.test\(text\)/);
  assert.ok(m, "glyphs() is defined");
  const joining = new RegExp(m[1]);
  assert.ok(joining.test("شحنة"));
  for (const word of ["Voltly", "Знакомьтесь", "認識", "소개"]) assert.ok(!joining.test(word), word);
  const scenes = readFileSync(new URL("../sandbox/render/src/LaunchScenes.tsx", import.meta.url), "utf8");
  assert.ok(!/\.split\(""\)/.test(scenes), "titles split through glyphs(), never by letter directly");
});
