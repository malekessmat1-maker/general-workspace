import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeWav, encodeWav, launchVoiceFor, placeLines, splitLines, withLaunchVoice, wantsLaunchVoice } from "../src/lib/render/launch-voice.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const SR = 24_000;
const tone = (s: number) => Float32Array.from({ length: Math.round(s * SR) }, (_, i) => 0.3 * Math.sin(i / 5));
const silence = (s: number) => new Float32Array(Math.round(s * SR));
const join = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) out.set(p, (o += p.length) - p.length);
  return out;
};

test("each launch style gets a fitting library voice (none for the wordless sting)", () => {
  assert.deepEqual(launchVoiceFor("kinetic_reel", "en"), { voice: "blaze", style: "ad" });
  assert.equal(launchVoiceFor("keynote", "en")?.voice, "atlas");
  assert.equal(launchVoiceFor("keynote", "ar")?.voice, "faris");
  assert.equal(launchVoiceFor("logo_sting", "en"), null);
  assert.equal(launchVoiceFor(undefined, "en")?.voice, "nova");
});

test("a WAV survives encode → decode", () => {
  const x = join(tone(0.2), silence(0.1));
  const back = decodeWav(encodeWav(x, SR));
  assert.ok(back);
  assert.equal(back.sr, SR);
  assert.equal(back.samples.length, x.length);
  assert.ok(Math.abs(back.samples[100] - x[100]) < 1e-3);
});

test("one narration is cut back into its lines where each line's audio starts", () => {
  // line 1: 1.0 s of speech, 0.5 s pause, line 2: 0.8 s. Each line is its own chunk: its first word starts with its audio.
  const audio = join(silence(0.15), tone(1.0), silence(0.5), tone(0.8), silence(0.15));
  const words = [
    { word: "Meet", start: 0.15, end: 0.6 }, { word: "Era.", start: 0.62, end: 1.1 },
    { word: "Edit", start: 1.65, end: 2.1 }, { word: "faster.", start: 2.12, end: 2.4 },
  ];
  const parts = splitLines(audio, SR, words, [2, 2]);
  assert.ok(parts);
  assert.equal(parts.length, 2);
  assert.ok(Math.abs(parts[0].samples.length / SR - 1.64) < 0.01);
  assert.equal(parts[1].words[0].word, "Edit");
  assert.ok(parts[1].words[0].start < 0.05);
});

test("without matching word times the cuts are the pauses that fit the line ends in order", () => {
  // "One. Two." then "Gone.": the pause inside line 1 is shorter than the one between the lines.
  const audio = join(silence(0.1), tone(0.4), silence(0.2), tone(0.4), silence(0.8), tone(0.5), silence(0.1));
  const words = [{ word: "One.", start: 0.1, end: 0.5 }, { word: "Two.", start: 0.6, end: 1.0 }, { word: "Gone.", start: 1.2, end: 1.6 }];
  const parts = splitLines(audio, SR, words, [3, 1]); // 4 words in the script, 3 in the take
  assert.ok(parts);
  const cut = parts[0].samples.length / SR;
  assert.ok(cut > 1.15 && cut < 1.85, `cut at ${cut}`);
});

test("lines land on their scenes, never overlap; a closing line moves up to fit, one that can't is left out", () => {
  const t = placeLines([
    { start: 0, text: "a", samples: tone(1.0), words: [{ word: "a", start: 0, end: 1 }] },
    { start: 0.5, text: "b", samples: tone(1.0), words: [] },
    { start: 3.5, text: "c", samples: tone(1.0), words: [] },
    { start: 3.9, text: "d", samples: tone(1.0), words: [] },
  ], SR, 4);
  assert.ok(t);
  assert.deepEqual(t.placed.map((p) => p.at), [0.12, 1.27, 2.8]);
  assert.equal(t.words[0].start, 0.12);
  assert.equal(t.samples.length, 4 * SR);
});

const spec = (over: Partial<RenderSpec> = {}): RenderSpec => ({
  duration: 6, hasFootage: false, voiceover: { text: "x" },
  launch: { style: "kinetic_reel", scenes: [{ kind: "kinetic_title", start: 0, end: 3, say: "Meet Era" }, { kind: "cta", start: 3, end: 6, say: "Edit faster." }] },
  ...over,
}) as unknown as RenderSpec;

test("a launch film's lines are spoken once in Era's voice and stored; a cached narration is reused", async () => {
  assert.ok(wantsLaunchVoice(spec()));
  assert.ok(!wantsLaunchVoice(spec({ hasFootage: true })));
  assert.ok(!wantsLaunchVoice(spec({ voiceover: { text: "x", key: "results/u/voiceovers/a.wav" } })));
  const audio = join(silence(0.15), tone(0.8), silence(0.5), tone(0.8), silence(0.15));
  const saved = new Map<string, Uint8Array>();
  const calls: string[] = [];
  const deps = {
    speak: async (text: string, voice: string, style: string) => {
      calls.push(`${voice}/${style}: ${text}`);
      return { bytes: encodeWav(audio, SR), words: [
        { word: "Meet", start: 0.15, end: 0.5 }, { word: "Era.", start: 0.52, end: 0.95 },
        { word: "Edit", start: 1.45, end: 1.8 }, { word: "faster.", start: 1.82, end: 2.25 },
      ] };
    },
    key: (voice: string) => `results/u/voiceovers/${voice}.wav`,
    exists: async (k: string) => saved.has(k),
    save: async (k: string, b: Uint8Array) => void saved.set(k, b),
  };
  const out = await withLaunchVoice(spec(), deps);
  assert.ok(out?.voiceover?.key);
  assert.equal(out.voiceover.voice, "blaze");
  assert.deepEqual(calls, ["blaze/ad: Meet Era.\nEdit faster."]);
  assert.ok((out.voiceover.words ?? []).some((w) => w.word === "Edit" && w.start >= 3));
  const track = decodeWav(saved.get(out.voiceover.key)!);
  assert.equal(track?.samples.length, 6 * SR);
  // made ahead: only the stored narration, else wait for the request
  assert.equal(await withLaunchVoice(spec({ launch: { ...spec().launch!, style: "keynote" } }), { ...deps, onlyCached: true }), null);
  const again = await withLaunchVoice(spec(), { ...deps, onlyCached: true });
  assert.equal(again?.voiceover?.key, out.voiceover.key);
  assert.equal(calls.length, 1);
});

test("when the engine fails the render keeps its own voice", async () => {
  const out = await withLaunchVoice(spec(), {
    speak: async () => null, key: () => "results/u/voiceovers/x.wav", exists: async () => false, save: async () => {},
  });
  assert.equal(out?.voiceover?.key, undefined);
});
