/**
 * The editor's sound preview (Rushes 6.0, audio/player.js + mix.js), on Era's side: what the preview hears besides the
 * footage itself, which the player already plays. The music bed (looped, faded, ducked under speech), the sound
 * cues and a voiceover are mixed a window at a time, 30 s each, every window carrying 1.9 s past its end so the next
 * one can come in late without a gap. This file is the plan of the mix; components/editor/previewMixer.ts makes and
 * plays it in the browser. Pure: no browser or server-only import.
 *
 * Levels follow the render (sandbox/render/render.mjs audioGraph) closely enough to judge an edit by ear: the bed
 * sits well under the voice, fades in over 1 s and out over the last 2 s, and drops further while anyone speaks.
 */
import type { RenderCue, RenderSpec } from "../../../../sandbox/render/src/types.ts";

/** Seconds of mix in one window. */
export const WINDOW_SECONDS = 30;
/** Seconds a window carries past its end, for the next one to take over on. */
export const WINDOW_TAIL = 1.9;
/** Seconds before a join at which the next window is asked for. */
export const MAKE_AHEAD = 20;

/** The bed's level under the voice (linear), how far it drops while someone speaks, and how fast it moves. */
export const BED = { level: 0.28, duck: 0.4, attack: 0.015, release: 0.4, fadeIn: 1, fadeOut: 2 } as const;
/** Cues sit 6 dB under the voice, as in the render. */
export const CUE_GAIN = 0.5;

export type PreviewWindow = { k: number; start: number; end: number; tailEnd: number };
export type Span = { start: number; end: number };

/** The windows of a mix this long (at least one). */
export function previewWindows(duration: number): PreviewWindow[] {
  const d = Math.max(0, Number.isFinite(duration) ? duration : 0);
  const count = Math.max(1, Math.ceil(d / WINDOW_SECONDS - 1e-9));
  return Array.from({ length: count }, (_, k) => {
    const start = k * WINDOW_SECONDS;
    const end = Math.min(d, start + WINDOW_SECONDS);
    return { k, start, end, tailEnd: Math.min(d, end + WINDOW_TAIL) };
  });
}

/** Which window a time falls in. */
export const windowAt = (t: number, duration: number): number =>
  Math.max(0, Math.min(previewWindows(duration).length - 1, Math.floor(Math.max(0, t) / WINDOW_SECONDS + 1e-9)));

/**
 * When someone speaks, on the output timeline: caption words (or whole captions when they carry none) and the
 * voiceover's words, merged where the gap is under 0.3 s.
 */
export function speechSpans(spec: Pick<RenderSpec, "captions" | "voiceover">): Span[] {
  const raw: Span[] = [];
  for (const c of spec.captions ?? []) {
    if (c.words?.length) for (const w of c.words) raw.push({ start: w.start, end: w.end });
    else raw.push({ start: c.start, end: c.end });
  }
  for (const w of spec.voiceover?.words ?? []) raw.push({ start: w.start, end: w.end });
  const spans = raw.filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start).sort((a, b) => a.start - b.start);
  const out: Span[] = [];
  for (const s of spans) {
    const last = out[out.length - 1];
    if (last && s.start - last.end < 0.3) last.end = Math.max(last.end, s.end);
    else out.push({ ...s });
  }
  return out;
}

/** How far the bed is ducked at t (1 = not at all, BED.duck = fully), easing in over attack and out over release. */
export function duckAt(t: number, spans: readonly Span[]): number {
  let depth = 0;
  for (const s of spans) {
    if (s.start - BED.attack > t) break;
    if (t < s.start) depth = Math.max(depth, 1 - (s.start - t) / BED.attack);
    else if (t <= s.end) return BED.duck;
    else if (t - s.end < BED.release) depth = Math.max(depth, 1 - (t - s.end) / BED.release);
  }
  return 1 - depth * (1 - BED.duck);
}

/** The bed's gain at t: level x the music's own volume x fades x ducking. */
export function bedGain(t: number, duration: number, volume: number | undefined, spans: readonly Span[]): number {
  if (t < 0 || t > duration) return 0;
  const fadeIn = Math.min(1, t / BED.fadeIn);
  const fadeOut = Math.min(1, Math.max(0, (duration - t) / BED.fadeOut));
  const v = Math.max(0, Math.min(2, volume ?? 1));
  return BED.level * v * fadeIn * fadeOut * duckAt(t, spans);
}

/** The bed's gain as points every `step` seconds across [from, to], for setValueCurveAtTime / setValueAtTime. */
export function bedCurve(from: number, to: number, duration: number, volume: number | undefined, spans: readonly Span[], step = 0.02): Float32Array<ArrayBuffer> {
  const n = Math.max(2, Math.ceil((to - from) / step) + 1);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = bedGain(from + i * step, duration, volume, spans);
  return out;
}

/** The cues that sound inside [from, to) (a cue that starts before `from` but still rings is included). */
export function cuesIn(cues: readonly RenderCue[] | undefined, from: number, to: number): RenderCue[] {
  return (cues ?? []).filter((c) => Number.isFinite(c.at) && c.at < to && c.at + 0.6 > from);
}

/** Where in a looped track of this length a time on the timeline falls. */
export const loopOffset = (t: number, trackSeconds: number): number => (trackSeconds > 0 ? ((t % trackSeconds) + trackSeconds) % trackSeconds : 0);

/**
 * The three sound-design cues, synthesised like the render's (no samples, nothing to license): a whoosh of
 * filtered noise peaking 0.18 s in, a sub hit with a pitch drop, and a short sine pop. Mono samples at `rate`.
 */
export function synthCue(sound: RenderCue["sound"], rate = 48000, seed = 1): Float32Array<ArrayBuffer> {
  const len = { whoosh: 0.5, hit: 0.45, pop: 0.15 }[sound] ?? 0.3;
  const n = Math.round(len * rate);
  const out = new Float32Array(n);
  if (sound === "whoosh") {
    let x = seed >>> 0 || 1, lp = 0, hp = 0, prev = 0;
    const aLp = 1 - Math.exp((-2 * Math.PI * 5500) / rate), aHp = Math.exp((-2 * Math.PI * 350) / rate);
    for (let i = 0; i < n; i++) {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      const white = ((x >>> 0) / 4294967296) * 2 - 1;
      lp += aLp * (white - lp);
      hp = aHp * (hp + lp - prev); prev = lp;
      const t = i / rate;
      const env = t < 0.18 ? Math.pow(t / 0.18, 2) : Math.pow(Math.max(0, 1 - (t - 0.18) / 0.32), 2);
      out[i] = hp * env * 0.7 * 0.708; // -3 dB
    }
  } else if (sound === "hit") {
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      ph += (2 * Math.PI * (50 + 160 * Math.exp(-28 * t))) / rate;
      out[i] = Math.sin(ph) * Math.exp(-8 * t) * 0.355; // -9 dB
    }
  } else {
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      out[i] = Math.sin(2 * Math.PI * (900 - 500 * t) * t) * Math.exp(-38 * t) * 0.1; // -20 dB
    }
  }
  return out;
}

/** A key that changes whenever the preview's sound would: windows made for an older key are thrown away. */
export function mixKey(spec: Pick<RenderSpec, "duration" | "music" | "sfx" | "voiceover" | "captions">): string {
  const words = speechSpans(spec).map((s) => `${s.start.toFixed(2)}-${s.end.toFixed(2)}`).join(",");
  return JSON.stringify([spec.duration, spec.music?.url ?? null, spec.music?.volume ?? 1, (spec.sfx ?? []).map((c) => [c.at, c.sound, c.url ?? null, c.gain ?? 1]), spec.voiceover?.url ?? null, words]);
}
