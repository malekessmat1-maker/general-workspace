import { test } from "node:test";
import assert from "node:assert/strict";
import { brandRulesSchema, checkBrandRules, colorDistance, containsPhrase, readRules } from "../src/lib/teams/brand-rules.ts";
import { grantFor, grantValid, hashPassword, linkToken, newLink, passwordMatches, sha256Hex, TOKEN } from "../src/lib/review/tokens.ts";
import { frameAt, timeOfFrame, timecode } from "../src/components/review/timecode.ts";
import { shouldAutoRetry } from "../src/lib/render/service.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const spec = (over: Partial<RenderSpec> = {}): RenderSpec => ({
  version: 1, title: "Spring drop", kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 300, duration: 10, hasFootage: true,
  segments: [], zooms: [], safe: { top: 0, bottom: 0, left: 0, right: 0 }, language: "en",
  captions: [{ start: 0, end: 2, text: "This deal is guaranteed cheap", style: "clean_pop", words: [] }],
  scenes: [{ start: 1, end: 3, type: "text", keywords: ["70%"], icons: [], palette: { bg: "#000000", fg: "#FFFFFF", accent: "#00A3FF" }, transition: false, fullFrame: false, detail: "" }],
  ...over,
});

test("brand rules: banned words match whole words, in captions and voiceover", () => {
  const rules = brandRulesSchema.parse({ bannedWords: ["cheap", "guarantee"] });
  const v = checkBrandRules(spec(), rules);
  assert.equal(v.filter((x) => x.rule === "banned_word").length, 1, "'guarantee' must not match 'guaranteed'");
  assert.match(v[0].message, /cheap/);
  const spoken = checkBrandRules(spec({ captions: [], voiceover: { text: "it is cheap" } }), rules);
  assert.match(spoken[0].message, /voiceover/);
});

test("brand rules: Arabic phrases match by containment", () => {
  assert.equal(containsPhrase("عرض رخيص جدا", "رخيص"), true);
  assert.equal(containsPhrase("Ultra cheapskate", "cheap"), false);
});

test("brand rules: required disclaimers must be on screen", () => {
  const rules = brandRulesSchema.parse({ disclaimers: ["#ad", "Results may vary"] });
  const v = checkBrandRules(spec({ captions: [{ start: 0, end: 1, text: "Love it #ad", style: "clean_pop", words: [] }] }), rules);
  assert.deepEqual(v.map((x) => x.rule), ["disclaimer"]);
  assert.match(v[0].message, /Results may vary/);
});

test("brand rules: palette allows near shades and neutrals, flags others", () => {
  assert.ok(colorDistance("#00A3FF", "#00A0FF") < 3);
  const ok = brandRulesSchema.parse({ colors: ["#00A0FF"], colorTolerance: 10 });
  assert.equal(checkBrandRules(spec(), ok).length, 0, "black/white are neutral; accent is within tolerance");
  const off = brandRulesSchema.parse({ colors: ["#FF4D2E"], colorTolerance: 10 });
  const v = checkBrandRules(spec(), off);
  assert.equal(v[0].rule, "color");
  assert.match(v[0].message, /#00a3ff/);
});

test("brand rules: logo and fonts", () => {
  const launch = {
    version: 1 as const, brand: { name: "Voltly", colors: { bg: "#000000", fg: "#ffffff", accent: "#00A3FF", accent2: "#00A3FF", muted: "#888888" }, font: "anton" as const },
    look: { grain: 0, glow: 0, vignette: 0, grid: false, theme: "dark" as const }, bpm: 120, beat0: 0, scenes: [],
  };
  const rules = brandRulesSchema.parse({ fonts: ["inter"], logo: { required: true } });
  const v = checkBrandRules(spec({ launch }), rules, { logoKey: null });
  assert.deepEqual(v.map((x) => x.rule).sort(), ["font", "logo"]);
  // a launch film with a kit logo gets it at render time
  assert.equal(checkBrandRules(spec({ launch }), rules, { logoKey: "brand/u/logo-a.png" }).filter((x) => x.rule === "logo").length, 0);
});

test("brand rules: stored rules parse leniently", () => {
  assert.equal(readRules(null), null);
  assert.equal(readRules({ colors: ["red"] }), null);
  assert.deepEqual(readRules({ bannedWords: ["x"] })?.enforce, "warn");
});

test("review tokens: link token is derived from the nonce and hashed for lookup", async () => {
  const l = await newLink("s".repeat(32));
  assert.match(l.token, TOKEN);
  assert.equal(await linkToken("s".repeat(32), l.nonce), l.token);
  assert.notEqual(await linkToken("t".repeat(32), l.nonce), l.token, "another key gives another token");
  assert.equal(l.hash, await sha256Hex(l.token));
});

test("review tokens: passwords and unlock grants", async () => {
  const pw = await hashPassword("hunter22");
  assert.equal(await passwordMatches("hunter22", pw.salt, pw.hash), true);
  assert.equal(await passwordMatches("hunter23", pw.salt, pw.hash), false);
  const now = Date.now();
  const g = await grantFor("k".repeat(32), "h".repeat(64), pw.hash, now);
  assert.equal(await grantValid("k".repeat(32), "h".repeat(64), pw.hash, g, now), true);
  assert.equal(await grantValid("k".repeat(32), "h".repeat(64), "changed", g, now), false, "a new password ends old grants");
  assert.equal(await grantValid("k".repeat(32), "h".repeat(64), pw.hash, g, now + 13 * 3600_000), false, "grants expire");
  assert.equal(await grantValid("k".repeat(32), "h".repeat(64), pw.hash, "1.abc", now), false);
});

test("review player: frame-accurate time", () => {
  assert.equal(timecode(0, 30), "00:00:00");
  assert.equal(timecode(30 * 61 + 7, 30), "01:01:07");
  assert.equal(timecode(30 * 3600, 30), "01:00:00:00");
  for (const f of [0, 1, 29, 30, 1799]) assert.equal(frameAt(timeOfFrame(f, 30), 30), f);
});

test("renders retry once by themselves", () => {
  assert.equal(shouldAutoRetry({ status: "failed", attempt: 1 }), true);
  assert.equal(shouldAutoRetry({ status: "failed", attempt: 2 }), false);
  assert.equal(shouldAutoRetry({ status: "done", attempt: 1 }), false);
});
