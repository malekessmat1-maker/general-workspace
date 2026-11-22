import type { RenderSpec } from "../../../sandbox/render/src/types.ts";

/**
 * A launch film's voiceover in Era's own voices (the speech engine behind /api/generate-voiceover) instead of the
 * renderer's built-in voice. Each scene's `say` line is spoken in a library voice that suits the film's style, then
 * laid where its scene starts — or just after the line before it ends — exactly as the renderer places its own
 * (sandbox/render/launch-audio.mjs launchVoiceover), and the whole track is one WAV the render gets as the edit's
 * voiceover (so the score ducks under it like any voiceover). Word times come along, shifted to the film's clock.
 * Anything that fails leaves the spec as it was: the render then speaks the lines itself, as before.
 */

/** The voice and delivery for each launch style (src/lib/render/launch.ts LAUNCH_STYLES); null: no voice at all. */
export const LAUNCH_VOICES: Record<string, { en: string; ar: string; style: string } | null> = {
  product_launch: { en: "nova", ar: "noor", style: "ad" },
  kinetic_reel: { en: "blaze", ar: "omar", style: "ad" },
  keynote: { en: "atlas", ar: "faris", style: "narration" },
  hook_3s: { en: "orion", ar: "faris", style: "dramatic" },
  brand_film: { en: "sage", ar: "noor", style: "calm" },
  making_of: { en: "milo", ar: "yasmin", style: "conversational" },
  logo_sting: null,
};

export function launchVoiceFor(style: string | undefined, language: string): { voice: string; style: string } | null {
  const v = LAUNCH_VOICES[style ?? "product_launch"] ?? (style && style in LAUNCH_VOICES ? null : LAUNCH_VOICES.product_launch);
  if (!v) return null;
  return { voice: language === "ar" ? v.ar : v.en, style: v.style };
}

export type Word = { word: string; start: number; end: number };
export type SpokenLine = { bytes: Uint8Array; words: Word[] };

/** A PCM WAV's samples as mono floats, or null when it isn't one (8/16/24/32-bit integer or 32-bit float). */
export function decodeWav(bytes: Uint8Array): { samples: Float32Array; sr: number } | null {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (bytes.length < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let fmt: { format: number; channels: number; sr: number; bits: number } | null = null;
  let o = 12;
  while (o + 8 <= bytes.length) {
    const id = tag(o);
    const size = dv.getUint32(o + 4, true);
    const body = o + 8;
    if (id === "fmt ") {
      fmt = { format: dv.getUint16(body, true), channels: dv.getUint16(body + 2, true), sr: dv.getUint32(body + 4, true), bits: dv.getUint16(body + 14, true) };
    } else if (id === "data" && fmt) {
      const { format, channels, sr, bits } = fmt;
      const width = bits / 8;
      if (!channels || !width || (format !== 1 && format !== 3 && format !== 0xfffe)) return null;
      const end = Math.min(bytes.length, body + size);
      const frames = Math.floor((end - body) / (width * channels));
      const out = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) {
          const p = body + (i * channels + c) * width;
          if (format === 3) sum += dv.getFloat32(p, true);
          else if (bits === 16) sum += dv.getInt16(p, true) / 32768;
          else if (bits === 24) sum += (((dv.getUint8(p + 2) << 24) | (dv.getUint8(p + 1) << 16) | (dv.getUint8(p) << 8)) >> 8) / 8388608;
          else if (bits === 32) sum += dv.getInt32(p, true) / 2147483648;
          else if (bits === 8) sum += (dv.getUint8(p) - 128) / 128;
          else return null;
        }
        out[i] = sum / channels;
      }
      return { samples: out, sr };
    }
    o = body + size + (size % 2);
  }
  return null;
}

/** Mono floats as a 16-bit PCM WAV. */
export function encodeWav(samples: Float32Array, sr: number): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2);
  const dv = new DataView(out.buffer);
  const put = (o: number, s: string) => [...s].forEach((ch, i) => (out[o + i] = ch.charCodeAt(0)));
  put(0, "RIFF");
  dv.setUint32(4, 36 + samples.length * 2, true);
  put(8, "WAVE");
  put(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  put(36, "data");
  dv.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) dv.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return out;
}

/**
 * The lines laid on one track `duration` seconds long: each at its scene's start (+0.12 s), or just after the line
 * before it ends (+0.15 s); a line that would run past the end (−0.2 s) is left out — the renderer's own rules.
 */
export function placeLines(
  lines: { start: number; text: string; samples: Float32Array; words: Word[] }[], sr: number, duration: number,
): { samples: Float32Array; words: Word[]; placed: { at: number; seconds: number; text: string }[] } | null {
  const track = new Float32Array(Math.max(1, Math.round(duration * sr)));
  const words: Word[] = [];
  const placed: { at: number; seconds: number; text: string }[] = [];
  let free = 0;
  for (const ln of [...lines].sort((a, b) => a.start - b.start)) {
    const len = ln.samples.length / sr;
    const at = Math.max(ln.start + 0.12, free);
    if (len <= 0 || at + len > duration - 0.2) continue;
    const from = Math.round(at * sr);
    for (let i = 0; i < ln.samples.length && from + i < track.length; i++) track[from + i] += ln.samples[i];
    for (const w of ln.words) words.push({ word: w.word, start: round(at + w.start), end: round(at + w.end) });
    placed.push({ at: round(at), seconds: round(len), text: ln.text });
    free = at + len + 0.15;
  }
  return placed.length ? { samples: track, words, placed } : null;
}

const round = (x: number) => Math.round(x * 1000) / 1000;

export type LaunchVoiceDeps = {
  /** One line spoken in a library voice: its WAV and word times, or null. */
  speak: (text: string, voice: string, style: string, language: string) => Promise<SpokenLine | null>;
  /** The track's storage key for this film's lines and voice (results/<user>/voiceovers/…wav). */
  key: (voice: string, signature: string) => string;
  exists: (key: string) => Promise<boolean>;
  save: (key: string, bytes: Uint8Array) => Promise<void>;
  /** At most this long for the narration; past it the renderer's own voice speaks the lines. */
  budgetMs?: number;
  /** Use only a narration already spoken for these lines: none yet → null (the caller renders later). */
  onlyCached?: boolean;
};

/** Whether this render is a launch film whose lines the renderer would otherwise speak with its built-in voice. */
export function wantsLaunchVoice(spec: RenderSpec): boolean {
  if (!spec.launch || spec.hasFootage) return false;
  if (spec.voiceover?.key || spec.voiceover?.url) return false;
  return spec.launch.scenes.some((s) => typeof s.say === "string" && s.say.trim());
}

/**
 * One narration cut back into its lines: the engine reads all the lines in one go (one voice, one take, one job),
 * and each cut falls in the quietest 150 ms within 0.7 s of where the word times put the gap between two lines.
 * `counts[i]`: how many words line i has (split on whitespace, like the engine's word times).
 */
export function splitLines(
  samples: Float32Array, sr: number, words: Word[], counts: number[],
): { samples: Float32Array; words: Word[] }[] | null {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!words.length || counts.some((c) => c <= 0)) return null;
  // Word i of the script → index in `words` (the same count normally; proportionally if the engine split differently).
  const at = (i: number) => words[Math.min(words.length - 1, Math.round((i * words.length) / total))];
  const cuts: number[] = [0];
  let seen = 0;
  for (let k = 0; k < counts.length - 1; k++) {
    seen += counts[k];
    const last = at(seen - 1);
    const next = at(seen);
    const guess = (last.end + next.start) / 2;
    cuts.push(quietest(samples, sr, Math.max(cuts[cuts.length - 1] + 0.1, guess - 0.7), guess + 0.7));
  }
  cuts.push(samples.length / sr);
  const out: { samples: Float32Array; words: Word[] }[] = [];
  seen = 0;
  for (let k = 0; k < counts.length; k++) {
    const a = Math.round(cuts[k] * sr);
    const b = Math.round(cuts[k + 1] * sr);
    if (b - a < sr * 0.1) return null;
    const mine: Word[] = [];
    for (let i = seen; i < seen + counts[k]; i++) {
      const w = at(i);
      mine.push({ word: w.word, start: Math.max(0, w.start - cuts[k]), end: Math.max(0, Math.min(w.end, cuts[k + 1]) - cuts[k]) });
    }
    seen += counts[k];
    out.push({ samples: samples.subarray(a, b), words: mine });
  }
  return out;
}

/** The middle of the quietest 150 ms window between `from` and `to` seconds. */
function quietest(x: Float32Array, sr: number, from: number, to: number): number {
  const win = Math.max(1, Math.round(0.15 * sr));
  const step = Math.max(1, Math.round(0.01 * sr));
  const a = Math.max(0, Math.round(from * sr));
  const b = Math.min(x.length - win, Math.round(to * sr));
  let best = (from + to) / 2;
  let lowest = Infinity;
  for (let i = a; i <= b; i += step) {
    let e = 0;
    for (let j = i; j < i + win; j += 4) e += x[j] * x[j];
    if (e < lowest) {
      lowest = e;
      best = (i + win / 2) / sr;
    }
  }
  return best;
}

export async function withLaunchVoice(spec: RenderSpec, deps: LaunchVoiceDeps): Promise<RenderSpec | null> {
  if (!wantsLaunchVoice(spec) || !spec.launch) return spec;
  const scenes = spec.launch.scenes.filter((s) => typeof s.say === "string" && s.say.trim()).slice(0, 24);
  // Every line ends a sentence, so the engine pauses between lines and the cuts land in silence.
  const lines = scenes.map((s) => {
    const t = s.say!.trim().slice(0, 190);
    return /[.!?…؟]$/.test(t) ? t : `${t}.`;
  });
  const text = lines.join(" ");
  const language = /[\u0600-\u06FF]/.test(text) ? "ar" : "en";
  const pick = launchVoiceFor(spec.launch.style, language);
  if (!pick) return spec;
  const signature = `launch|${pick.style}|${spec.duration}|${scenes.map((s, i) => `${s.start}:${lines[i]}`).join("|")}`;
  const key = deps.key(pick.voice, signature);
  const voiceover = { text: text.slice(0, 5_000), voice: pick.voice, key };
  if (await deps.exists(key).catch(() => false)) return { ...spec, voiceover };
  if (deps.onlyCached) return null;
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), deps.budgetMs ?? 100_000));
  const spoken = await Promise.race([deps.speak(text, pick.voice, pick.style, language).catch(() => null), timeout]);
  const wav = spoken ? decodeWav(spoken.bytes) : null;
  if (!spoken || !wav) return spec;
  const parts = splitLines(wav.samples, wav.sr, spoken.words, lines.map((l) => l.split(/\s+/).filter(Boolean).length));
  if (!parts) return spec;
  const placedLines = parts.map((p, i) => {
    const cut = trimSilence(p.samples, wav.sr);
    const shift = cut.from / wav.sr;
    const words = p.words.map((w) => ({ ...w, start: Math.max(0, w.start - shift), end: Math.max(0, w.end - shift) }));
    return { start: scenes[i].start, text: lines[i], samples: cut.samples, words };
  });
  const track = placeLines(placedLines, wav.sr, spec.duration);
  // A line that can't fit is dropped by placeLines; a film missing most of its lines keeps the renderer's voice.
  if (!track || track.placed.length < Math.ceil(lines.length / 2)) return spec;
  await deps.save(key, encodeWav(track.samples, wav.sr));
  return { ...spec, voiceover: { ...voiceover, words: track.words } };
}

/**
 * The line with the engine's lead-in and tail room cut down to 40 ms, so it starts on its scene's cue (the voiceover
 * engine adds a breath of room at both ends of a track; the word times move with the cut).
 */
export function trimSilence(x: Float32Array, sr: number): { samples: Float32Array; from: number } {
  const floor = 0.01;
  let a = 0;
  while (a < x.length && Math.abs(x[a]) < floor) a++;
  let b = x.length;
  while (b > a && Math.abs(x[b - 1]) < floor) b--;
  const pad = Math.round(0.04 * sr);
  const from = Math.max(0, a - pad);
  return { samples: x.subarray(from, Math.min(x.length, b + pad)), from };
}
