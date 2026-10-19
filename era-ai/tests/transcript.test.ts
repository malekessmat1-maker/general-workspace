import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mockTranscript } from "../src/lib/claude/mock.ts";
import { buildRequest } from "../src/lib/claude/prompt.ts";
import { HAIKU } from "../src/lib/claude/models.ts";
import { callbackSchema, transcriptSchema, transcriptText, TRANSCRIPT_TOKEN_BUDGET } from "../src/lib/claude/transcript.ts";

// Real output of sandbox/transcribe/transcribe.py (faster-whisper 1.2.1, CPU, int8):
// an English caption sample on "small", and a short Arabic clip, which switched to "medium".
const en = JSON.parse(readFileSync(new URL("./fixtures/transcript-en.json", import.meta.url), "utf8"));
const ar = JSON.parse(readFileSync(new URL("./fixtures/transcript-ar.json", import.meta.url), "utf8"));

test("the sandbox's real output matches the schema: small for English, medium for Arabic, word timestamps", () => {
  const e = transcriptSchema.parse(en);
  const a = transcriptSchema.parse(ar);
  assert.deepEqual([e.model, e.language], ["small", "en"]);
  assert.deepEqual([a.model, a.language], ["medium", "ar"]);
  for (const t of [e, a]) {
    assert.ok(t.segments.length > 0);
    for (const s of t.segments) {
      assert.ok(s.words.length > 0, "every segment has word timings");
      for (const w of s.words) assert.ok(w.start <= w.end && w.end <= t.duration + 0.5);
    }
  }
  assert.equal(a.segments[0].words[0].word, "مرحبا");
});

test("the prompt form: a language line, then one line per segment with each word's start time", () => {
  const text = transcriptText(transcriptSchema.parse(en));
  const [head, first] = text.split("\n");
  assert.match(head, /^Language: en \(detected, \d+%\) · duration 5\.21 s · faster-whisper small$/);
  assert.match(first, /^\[0\.00–4\.60\] This@0\.00 is@0\.52 what@1\.20 /);
  assert.match(transcriptText(transcriptSchema.parse(ar)), /\[0\.00–5\.78\] مرحبا@0\.00 بكم@1\.02/);
  assert.match(transcriptText({ ...mockTranscript(), segments: [] }), /No speech was detected/);
  // It goes into the cached transcript block of the edit prompt.
  const req = buildRequest(HAIKU, { kind: "caption_only", type: "export", prompt: "captions", transcript: text });
  const block = (req.messages[0].content as { type: string; text?: string; cache_control?: unknown }[])[0];
  assert.ok(block.text?.startsWith("Transcript (with times):\nLanguage: en"));
  assert.ok(block.cache_control);
});

test("callbacks: a transcript or an error; anything else is rejected", () => {
  assert.equal(callbackSchema.safeParse({ ok: true, transcript: en }).success, true);
  assert.equal(callbackSchema.safeParse({ ok: false, error: "The footage has no audio track to transcribe." }).success, true);
  assert.equal(callbackSchema.safeParse({ ok: true, transcript: { ...en, model: "large-v3" } }).success, false);
  assert.equal(callbackSchema.safeParse({ ok: true, transcript: { ...en, engine: "elevenlabs" } }).success, false);
  assert.equal(callbackSchema.safeParse({ ok: false, error: "" }).success, false);
  assert.equal(callbackSchema.safeParse({ ok: true }).success, false);
});

test("the reserved transcript budget covers 30 minutes of fast speech in the prompt form", () => {
  // 4 words a second for 30 minutes, long words, every word timed: still inside the budget at 2 characters a token.
  const words = Array.from({ length: 4 * 1800 }, (_, i) => ({ start: i / 4, end: i / 4 + 0.2, word: "communication", probability: 0.9 }));
  const segments = Array.from({ length: 720 }, (_, i) => ({ id: i, start: i * 2.5, end: i * 2.5 + 2.5, text: "", words: words.slice(i * 10, i * 10 + 10) }));
  const text = transcriptText({ ...mockTranscript(), duration: 1800, segments });
  assert.ok(text.length / 2 < TRANSCRIPT_TOKEN_BUDGET, `${text.length / 2} tokens`);
  assert.match(text, /communication@1799\.75$/, "fast speech still keeps every word's time");
});

test("a transcript past the budget drops word times first, then is cut at a line, never overrunning the reservation", () => {
  const seg = (i: number, n: number) => ({ id: i, start: i, end: i + 1, text: "word ".repeat(n).trim(), words: Array.from({ length: n }, (_, k) => ({ start: i + k / n, end: i + (k + 1) / n, word: "word", probability: 1 })) });
  const tr = { ...mockTranscript(), segments: Array.from({ length: 50 }, (_, i) => seg(i, 10)) };
  const full = transcriptText(tr);
  const compact = transcriptText(tr, 3_000);
  const cut = transcriptText(tr, 1_000);
  assert.match(full, /word@0\.00/);
  assert.match(compact, /word times omitted/);
  assert.doesNotMatch(compact, /@/);
  assert.ok(compact.length <= 3_000);
  assert.match(cut, /cut to fit\.\]$/);
  assert.ok(cut.length <= 1_000);
});
