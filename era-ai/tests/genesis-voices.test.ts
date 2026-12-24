import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { WAYS, WHO, isArabic, sampleOf, voiceRequest, type VoiceOver } from "../src/components/genesis/studio/voices.ts";

const none: VoiceOver = { seconds: 0, text: "", who: "", way: "", arabic: false };
const calm: VoiceOver = { seconds: 3.9, text: "It began in high school.", who: "woman", way: "calm", arabic: false };

test("every voice on the page has a sample to listen to, and no sample is left over", () => {
  const wanted = WHO.flatMap((w) => WAYS.map((y) => sampleOf(w.id, y.id).replace("/voices/", ""))).sort();
  assert.deepEqual(fs.readdirSync("public/voices").sort(), wanted);
});

test("a voice-over is asked for in a sentence, with the customer's words in quotation marks", () => {
  assert.equal(voiceRequest({ text: "It began in high school.", who: "woman", way: "calm" }, none), "Add a calm voice-over by a woman: “It began in high school.”");
  assert.equal(voiceRequest({ text: "Go!", who: "man", way: "energetic" }, none), "Add an energetic voice-over by a man: “Go!”");
  assert.equal(voiceRequest({ text: " First line.\n\nHe said “no” twice. ", who: "man", way: "serious" }, none), "Add a serious voice-over by a man: “First line. He said \"no\" twice.”");
});

test("the same words in another voice are read again; the same voice-over is not asked for twice; nothing to say is nothing to ask", () => {
  assert.equal(voiceRequest({ text: "It began  in high school. ", who: "man", way: "calm" }, calm), "Say the voice-over again, calm, by a man");
  assert.equal(voiceRequest({ text: calm.text, who: "woman", way: "calm" }, calm), null);
  assert.equal(voiceRequest({ text: "It ended there.", who: "woman", way: "calm" }, calm), "Add a calm voice-over by a woman: “It ended there.”");
  for (const text of ["", "  ", "...", "“”"]) assert.equal(voiceRequest({ text, who: "man", way: "calm" }, none), null, text);
});

test("Arabic letters are noticed, also between English words", () => {
  assert.ok(isArabic("القصة بدأت"));
  assert.ok(isArabic("Welcome to خان الخليلي"));
  assert.ok(!isArabic("Café Zürich, 40 % — déjà vu"));
});
