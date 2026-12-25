import { test } from "node:test";
import assert from "node:assert/strict";
import { mayNarrate, voiceGate } from "../src/lib/engines/voice.ts";

test("a real speaker keeps their voice", () => {
  const words: [number, number][] = Array.from({ length: 40 }, (_, i) => [i * 0.5, i * 0.5 + 0.4]);
  const g = voiceGate({ clips: [{ seconds: 20, words }] });
  assert.equal(g.mode, "original_speaker");
  assert.equal(g.reason, "real_speaker");
  assert.equal(mayNarrate(g), false);
  // ...unless the customer overrides it.
  assert.equal(mayNarrate(voiceGate({ clips: [{ seconds: 20, words }], override: "dub" })), true);
});

test("silent footage, pure AI video and animated scenes are narrated", () => {
  assert.equal(voiceGate({ clips: [{ seconds: 20, words: [] }] }).reason, "no_speaker");
  assert.equal(voiceGate({ clips: [{ seconds: 5, ai: true }, { seconds: 5, ai: true }] }).reason, "pure_ai");
  assert.equal(voiceGate({ clips: [], animated: true }).reason, "pure_ai");
  for (const g of [voiceGate({ clips: [{ seconds: 20, words: [] }] }), voiceGate({ clips: [{ seconds: 5, ai: true }] })]) assert.equal(mayNarrate(g), true);
});

test("footage not transcribed yet: Era waits instead of guessing", () => {
  assert.equal(voiceGate({ clips: [{ seconds: 20, words: null }] }).reason, "listening");
  assert.equal(voiceGate({ clips: [] }).reason, "empty");
});

test("a narrated archetype fills only the silent stretches over a real speaker", () => {
  const words: [number, number][] = Array.from({ length: 40 }, (_, i) => [i * 0.5, i * 0.5 + 0.4]);
  const g = voiceGate({ clips: [{ seconds: 20, words }], archetype: "essay" });
  assert.equal(g.reason, "audio_template");
  assert.equal(g.placement, "silent");
});
