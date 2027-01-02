import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { known, say, tongueOf } from "../src/components/genesis/studio/say.ts";

const DIR = new URL("../src/components/genesis/studio/", import.meta.url);
/** Pages that are still English only, in a page that says so by its direction: they are outside a room. */
const ENGLISH = ["VoiceRoom.tsx", "VoteRoom.tsx", "ClaudeSwitch.tsx", "Waking.tsx", "Room.tsx"];
const pages = readdirSync(DIR).filter((f) => f.endsWith(".tsx") && !ENGLISH.includes(f)).map((f) => [f, readFileSync(new URL(f, DIR), "utf8")] as const);

test("every sentence the pages ask for has an Arabic one", () => {
  const missing = pages.flatMap(([f, s]) => [...s.matchAll(/\b(?:L\(|k=)"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`) as string).filter((k) => !known(k)).map((k) => `${f}: ${k}`));
  assert.deepEqual(missing, []);
});

test("no English sentence stands in a page by itself", () => {
  // text between tags, and what a screen reader or an empty field says
  const ours = ["Era Autopilot", "Edit from Reference", "Era DNA", "JPEG, PNG, WebP, MP4, MOV", "Era edits videos in which somebody speaks. Films without speech come later."];
  const left = pages.flatMap(([f, s]) => [...s.matchAll(/(?:[a-z"}]>|\/>)\s*([A-Z][^<>{}=()]*[a-z]{2}[^<>{}=()]*)</g), ...s.matchAll(/(?:aria-label|placeholder|title|legend|ask|alt)="([^"]*[a-z]{2}[^"]*)"/g)]
    .map((m) => m[1].trim()).filter((t) => t && t !== "Supabase" && !ours.includes(t)).map((t) => `${f}: ${t}`));
  assert.deepEqual(left, []);
});

test("the values stand in the sentence, and an English page stays as it is", () => {
  assert.equal(say("en", "version {0}", 3), "version 3");
  assert.equal(say("ar", "version {0}", 3), "نسخة 3");
  assert.equal(say("ar", "something the engine says"), "something the engine says");
  assert.equal(say("en", "{0} of {1}", "{1}", "b"), "{1} of b");
});

test("what somebody pressed counts before what they wrote in, and that before their browser", () => {
  assert.equal(tongueOf("en", "ar-EG"), "en");
  assert.equal(tongueOf("ar?", "en-US"), "ar");
  assert.equal(tongueOf(null, "ar-EG,ar;q=0.9,en;q=0.8"), "ar");
  assert.equal(tongueOf("", "en-US,ar;q=0.5"), "en");
  assert.equal(tongueOf("nonsense", null), "en");
});
