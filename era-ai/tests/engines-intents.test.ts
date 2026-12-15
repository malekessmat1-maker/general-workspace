import { test } from "node:test";
import assert from "node:assert/strict";
import { beatsOf, intentNotes, wordsOfTranscript } from "../src/lib/engines/intents.ts";

const tr = [
  "Language: en (detected, 99%) · duration 20.00 s · faster-whisper small",
  "[0.00–2.00] Stop@0.00 scrolling.@0.50 Here's@1.00 the@1.30 secret.@1.60",
  "[3.00–6.00] We@3.00 grew@3.40 revenue@3.80 by@4.30 300%@4.60 last@5.20 year.@5.60",
  "[7.00–9.00] Here@7.00 are@7.30 three@7.60 things@8.00 to@8.30 fix.@8.60",
  "[10.00–12.00] That's@10.00 why@10.40 it@10.80 works.@11.20",
  "[13.00–15.00] Follow@13.00 for@13.50 part@13.90 two.@14.40",
].join("\n");

test("transcript text becomes timed words, a word ending where the next starts", () => {
  const w = wordsOfTranscript(tr);
  assert.equal(w.length, 26);
  assert.deepEqual(w[0], [0, 0.5, "Stop"]);
  assert.deepEqual(w[4], [1.6, 2, "secret."]);
  // A segment without word times is spread over its span.
  assert.deepEqual(wordsOfTranscript("[0.00–2.00] hello world"), [[0, 1, "hello"], [1, 2, "world"]]);
});

test("the eight intents: hook, statistic, list, punchline and CTA are found in order", () => {
  const beats = beatsOf(wordsOfTranscript(tr));
  assert.deepEqual(beats.map((b) => b.intent), ["hook", "hook", "statistic", "list", "punchline", "cta_loop"]);
  assert.deepEqual(beats.find((b) => b.intent === "punchline")!.treatment.breath, [0.2, 0.5]);
});

test("Arabic speech gets beats too", () => {
  const ar = "[0.00–3.00] زودنا@0.00 المبيعات@0.60 300%@1.40 السنة@2.00 اللي@2.40 فاتت.@2.70\n[4.00–6.00] تابعني@4.00 عشان@4.60 الجزء@5.00 التاني.@5.50\n[7.00–9.00] كان@7.00 يوم@7.50 عادي@8.00 جدا.@8.50";
  const beats = beatsOf(wordsOfTranscript(ar));
  assert.equal(beats[0].intent, "statistic");
  assert.equal(beats[1].intent, "cta_loop");
});

test("notes for the planner list the beats with their treatment, and nothing when there is nothing", () => {
  const notes = intentNotes(tr)!;
  assert.match(notes, /^Beats in the speech/);
  assert.match(notes, /3\.00–6\.00 Statistic "We grew revenue by 300% last year\.": show the number/);
  assert.match(notes, /Punchline .*silence before it/);
  assert.equal(intentNotes(undefined), null);
  assert.equal(intentNotes("Language: en\nNo speech was detected in the footage."), null);
});
