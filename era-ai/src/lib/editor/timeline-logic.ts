import type { RenderCaption, RenderScene, RenderSpec, RenderZoom } from "../../../sandbox/render/src/types.ts";
import { FILLER, type QaRule, type Violation } from "../engines/qa.ts";
import { MIN_ITEM, normalize, rippleDeleteRange } from "./ops.ts";

/**
 * The manual editor timeline's pure logic (no DOM, no React): sub-lane packing, the transcript (word list, cutting
 * words out of the video, fillers, silences), punch-in lane edits, per-track mute/hide for the preview, where a check
 * points on the timeline, and suggested moments.
 *
 * Runs in Node tests (type stripping): erasable types and explicit .ts imports only.
 */

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

// ── Sub-lanes ───────────────────────────────────────────────────────────────

/**
 * Greedy row packer: each item (in start order) goes in the first row whose last item has ended, else a new row.
 * Returns the row of every item (by its index in `items`) and how many rows there are (at least 1).
 */
export function packRows(items: readonly { start: number; end: number }[], eps = 1e-6): { rows: number[]; count: number } {
  const order = items.map((x, i) => ({ i, start: x.start, end: Math.max(x.start, x.end) })).sort((a, b) => a.start - b.start || a.end - b.end || a.i - b.i);
  const ends: number[] = [];
  const rows = new Array<number>(items.length).fill(0);
  for (const it of order) {
    let r = ends.findIndex((e) => e <= it.start + eps);
    if (r < 0) {
      r = ends.length;
      ends.push(it.end);
    } else ends[r] = it.end;
    rows[it.i] = r;
  }
  return { rows, count: Math.max(1, ends.length) };
}

// ── Transcript ──────────────────────────────────────────────────────────────

/** One spoken word on the output timeline: `ci`/`wi` index the caption and its word. */
export type TWord = { text: string; start: number; end: number; ci: number; wi: number };

/** Every caption word, in time order. */
export function transcriptWords(spec: RenderSpec): TWord[] {
  const out: TWord[] = [];
  spec.captions.forEach((c, ci) => c.words.forEach((w, wi) => out.push({ text: w.text, start: w.start, end: w.end, ci, wi })));
  return out.sort((a, b) => a.start - b.start || a.ci - b.ci || a.wi - b.wi);
}

/** A word's letters only (punctuation stripped), as the filler check reads it. */
const bare = (t: string) => t.replace(/[^\p{L}']/gu, "");
export const isFiller = (t: string) => FILLER.test(bare(t));

export type Range = { start: number; end: number };

/** Sorts and merges ranges that overlap or nearly touch (within `gap` seconds). */
export function mergeRanges(ranges: readonly Range[], gap = 0): Range[] {
  const xs = ranges.filter((r) => r.end > r.start).map((r) => ({ ...r })).sort((a, b) => a.start - b.start);
  const out: Range[] = [];
  for (const r of xs) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end + gap) last.end = Math.max(last.end, r.end);
    else out.push(r);
  }
  return out;
}

/** The time ranges a selection of words covers: one range per run of words that follow each other in the transcript. */
export function wordRanges(words: readonly TWord[], selected: ReadonlySet<number>): Range[] {
  const out: Range[] = [];
  let run: Range | null = null;
  words.forEach((w, k) => {
    if (selected.has(k)) {
      if (run) run.end = Math.max(run.end, w.end);
      else run = { start: w.start, end: w.end };
    } else if (run) {
      out.push(run);
      run = null;
    }
  });
  if (run) out.push(run);
  return out;
}

/**
 * Splits every caption that straddles [a, b) into what is said before and after it, dropping the words inside, so a
 * ripple delete of that stretch takes only those words (a caption whose middle fell in the cut would go whole).
 */
function cutCaptions(captions: readonly RenderCaption[], a: number, b: number): RenderCaption[] {
  return captions.flatMap((c) => {
    if (c.end <= a || c.start >= b) return [c];
    const mid = (w: { start: number; end: number }) => (w.start + w.end) / 2;
    const before = c.words.filter((w) => mid(w) < a);
    const after = c.words.filter((w) => mid(w) >= b);
    const part = (words: typeof c.words, start: number, end: number): RenderCaption[] =>
      words.length && end - start >= MIN_ITEM / 2 ? [{ ...c, start: r6(start), end: r6(end), words, text: words.map((w) => w.text).join(" ") }] : [];
    if (!c.words.length) return c.start < a ? [{ ...c, end: a }] : c.end > b ? [{ ...c, start: b }] : [];
    return [...part(before, c.start, Math.min(c.end, a, before.at(-1)?.end ?? a)), ...part(after, Math.max(c.start, b, after[0]?.start ?? b), c.end)];
  });
}

/**
 * Cuts these stretches out of the whole video (footage, and everything on it moves up), keeping the words said
 * either side. Latest first, so the earlier ranges' times still hold. Without footage nothing changes.
 */
export function removeRanges(spec: RenderSpec, ranges: readonly Range[]): RenderSpec {
  if (!spec.hasFootage || !spec.segments.length) return spec;
  let cur = spec;
  for (const r of mergeRanges(ranges, 1 / spec.fps).reverse()) {
    const a = Math.max(0, r.start);
    const b = Math.min(cur.duration, r.end);
    if (b - a < 1 / cur.fps) continue;
    // Overlays, punch-ins and sounds aren't tied to a footage piece here: a cut through a pause must not take a
    // graphic that merely overlaps it. They are laid back on by the time map (shortened where they overlap the cut).
    const prepped = { ...cur, captions: cutCaptions(cur.captions, a, b), scenes: [], zooms: [], sfx: cur.sfx ? [] : cur.sfx };
    const next = rippleDeleteRange(prepped, a, b);
    if (next === prepped) continue;
    const cutLen = cur.duration - next.duration;
    const end = a + cutLen;
    const map = (x: number) => r6(x < a ? x : x < end ? a : x - cutLen);
    const keep = <T extends { start: number; end: number }>(xs: readonly T[]): T[] =>
      xs.map((x) => ({ ...x, start: map(x.start), end: map(x.end) })).filter((x) => x.end - x.start >= MIN_ITEM);
    cur = normalize({
      ...next,
      scenes: keep(cur.scenes),
      zooms: keep(cur.zooms ?? []),
      ...(cur.sfx ? { sfx: cur.sfx.filter((c) => c.at < a || c.at >= end).map((c) => ({ ...c, at: map(c.at) })) } : {}),
    });
  }
  return cur;
}

/** The stretches the filler words take (each word as said). */
export function fillerRanges(words: readonly TWord[]): Range[] {
  return words.filter((w) => isFiller(w.text)).map((w) => ({ start: w.start, end: w.end }));
}

/**
 * Pauses longer than `min` seconds between words (and before the first, and after the last word to the end), each
 * trimmed to leave `keep` seconds of breath either side.
 */
export function silenceRanges(spec: RenderSpec, words: readonly TWord[], min = 0.6, keep = 0.12): Range[] {
  if (!words.length) return [];
  const out: Range[] = [];
  const gap = (a: number, b: number, padA: number, padB: number) => {
    if (b - a > min) out.push({ start: r6(a + padA), end: r6(b - padB) });
  };
  gap(0, words[0].start, 0, keep);
  let end = words[0].end;
  for (let k = 1; k < words.length; k++) {
    gap(end, words[k].start, keep, keep);
    end = Math.max(end, words[k].end);
  }
  gap(end, spec.duration, keep, 0);
  return out.filter((r) => r.end - r.start >= 1 / spec.fps);
}

// ── Punch-ins (the zooms lane) ──────────────────────────────────────────────

export const ZOOM_DEFAULT = { len: 1.2, scale: 1.15 } as const;

export function addZoom(spec: RenderSpec, at: number, len: number = ZOOM_DEFAULT.len, scale: number = ZOOM_DEFAULT.scale): RenderSpec {
  const start = Math.max(0, Math.min(at, spec.duration - MIN_ITEM));
  const end = Math.min(spec.duration, Math.max(start + MIN_ITEM, start + len));
  const z: RenderZoom = { start: r6(start), end: r6(end), scale: clampScale(scale) };
  return normalize({ ...spec, zooms: [...(spec.zooms ?? []), z] });
}

export const clampScale = (s: number) => Math.round(Math.min(2.5, Math.max(1, Number.isFinite(s) ? s : 1)) * 100) / 100;

export function setZoomScale(spec: RenderSpec, i: number, scale: number): RenderSpec {
  if (!spec.zooms?.[i]) return spec;
  return { ...spec, zooms: spec.zooms.map((z, j) => (j === i ? { ...z, scale: clampScale(scale) } : z)) };
}

/** The index a just-added item ends up at once the list is sorted by start (normalize sorts). */
export function indexAt(list: readonly { start: number }[], start: number): number {
  let best = -1;
  list.forEach((x, i) => {
    if (Math.abs(x.start - start) < 1e-4 && best < 0) best = i;
  });
  return best;
}

// ── Track state (lock / mute / hide) ────────────────────────────────────────

export type TrackKey = "scenes" | "captions" | "zooms" | "segments" | "sfx" | "audio";
export type TrackFlags = { locked?: boolean; muted?: boolean; hidden?: boolean };
export type TrackState = Partial<Record<TrackKey, TrackFlags>>;

/** Which switches a track has: picture tracks hide, sound tracks mute, the footage both; every track locks. */
export const TRACK_SWITCHES: Record<TrackKey, { mute: boolean; hide: boolean }> = {
  scenes: { mute: false, hide: true },
  captions: { mute: false, hide: true },
  zooms: { mute: false, hide: true },
  segments: { mute: true, hide: false },
  sfx: { mute: true, hide: false },
  audio: { mute: true, hide: false },
};

/** The spec the preview plays: hidden tracks drawn without, muted tracks silent. The export is never affected. */
export function previewSpec(spec: RenderSpec, ts: TrackState): RenderSpec {
  if (!Object.values(ts).some((f) => f?.hidden || f?.muted)) return spec;
  const out: RenderSpec = { ...spec };
  if (ts.scenes?.hidden) out.scenes = [];
  if (ts.captions?.hidden) out.captions = [];
  if (ts.zooms?.hidden) out.zooms = [];
  if (ts.segments?.muted) out.segments = spec.segments.map((s) => ({ ...s, volume: 0 }));
  if (ts.sfx?.muted) out.sfx = [];
  if (ts.audio?.muted) {
    out.music = undefined;
    out.voiceover = undefined;
  }
  return out;
}

// ── Checks on the timeline ──────────────────────────────────────────────────

/** The timeline item a check is about (its first), to select when its badge is clicked. */
export function violationTarget(v: Violation): { kind: "zooms" | "scenes" | "captions" | "sfx"; i: number } | null {
  const kind: Record<QaRule, "zooms" | "scenes" | "captions" | "sfx"> = { QA_PACE_01: "zooms", QA_SHAKE_01: "scenes", QA_CAPT_01: "captions", QA_SFX_01: "sfx", QA_BROLL_01: "scenes" };
  return v.ids.length ? { kind: kind[v.ruleId], i: v.ids[0] } : null;
}

// ── Suggested moments ───────────────────────────────────────────────────────

export type Suggestion = { kind: "zoom" | "graphic"; start: number; end: number; label: string; reason: string };

const EMPHASIS = /^(never|always|every|everything|nothing|biggest|best|worst|secret|free|now|important|huge|insane|only|first|last|stop|must|exactly|literally)$/i;
const NUMBERISH = /\d/;

/**
 * Moments worth a punch-in (an emphasised word: shouted, in capitals, a strong word, or a loudness peak) or a graphic
 * (a number or a figure said aloud), clear of what is already there and of each other. At most `max`, in time order.
 */
export function suggestMoments(spec: RenderSpec, opts: { peaks?: readonly number[]; max?: number } = {}): Suggestion[] {
  const words = transcriptWords(spec);
  const max = opts.max ?? 8;
  const out: Suggestion[] = [];
  const overlaps = (a: number, b: number, xs: readonly { start: number; end: number }[]) => xs.some((x) => x.start < b && x.end > a);
  const free = (s: Suggestion) =>
    !overlaps(s.start, s.end, s.kind === "zoom" ? spec.zooms ?? [] : spec.scenes) &&
    !out.some((o) => o.kind === s.kind && Math.abs(o.start - s.start) < (s.kind === "zoom" ? 3 : 4));
  const push = (s: Suggestion) => {
    const start = r6(Math.max(0, s.start));
    const end = r6(Math.min(spec.duration, s.end));
    if (end - start < MIN_ITEM) return;
    const x = { ...s, start, end };
    if (free(x)) out.push(x);
  };
  for (const w of words) {
    const t = w.text.trim();
    if (NUMBERISH.test(t)) push({ kind: "graphic", start: w.start - 0.1, end: w.start + 1.6, label: t.replace(/[^\p{L}\p{N}%$€£.,+-]/gu, "").slice(0, 24) || t, reason: `"${t}" is a figure: show it on screen` });
  }
  for (const w of words) {
    const t = w.text.trim();
    const letters = bare(t);
    const loud = /!$/.test(t) || (letters.length >= 2 && letters === letters.toUpperCase() && /\p{Lu}/u.test(letters)) || EMPHASIS.test(letters);
    if (loud) push({ kind: "zoom", start: w.start - 0.05, end: w.start + ZOOM_DEFAULT.len, label: letters || t, reason: `"${t}" is stressed: punch in` });
  }
  for (const p of opts.peaks ?? []) {
    const near = words.find((w) => w.start <= p + 0.15 && w.end >= p - 0.15);
    push({ kind: "zoom", start: p - 0.1, end: p - 0.1 + ZOOM_DEFAULT.len, label: near ? bare(near.text) || "Loud" : "Loud", reason: "The voice peaks here: punch in" });
  }
  return out.sort((a, b) => a.start - b.start).slice(0, max);
}

/** Puts a suggestion on the timeline: a punch-in, or a text pop with the figure. */
export function acceptSuggestion(spec: RenderSpec, s: Suggestion): RenderSpec {
  if (s.kind === "zoom") return addZoom(spec, s.start, s.end - s.start);
  const like = spec.scenes.find((x) => x.type === "text") ?? spec.scenes[0];
  const scene: RenderScene = {
    start: s.start,
    end: s.end,
    type: "text",
    keywords: [s.label],
    icons: [],
    palette: like?.palette ?? { bg: "#0b0b0f", fg: "#ffffff", accent: "#ffd400" },
    transition: false,
    fullFrame: false,
    detail: "Suggested in the editor",
  };
  return normalize({ ...spec, scenes: [...spec.scenes, scene] });
}

/**
 * Loudness peaks on the output timeline, from each source's level envelope (`levels[src][k]` is the level of the
 * k-th 1/`perSec` s of that source): local maxima well above the video's typical level, at least `spacing` s apart.
 */
export function loudPeaks(spec: RenderSpec, levels: readonly (ArrayLike<number> | null | undefined)[], perSec: number, spacing = 2): number[] {
  if (!spec.hasFootage || !spec.segments.length) return [];
  const step = 0.1;
  const samples: { t: number; v: number }[] = [];
  for (const seg of spec.segments) {
    const env = levels[seg.src ?? 0];
    if (!env || !env.length) continue;
    const a = seg.startFrame / spec.fps;
    const b = (seg.startFrame + seg.frames) / spec.fps;
    const sp = seg.speed && seg.speed > 0 ? seg.speed : 1;
    for (let t = a; t < b; t += step) {
      const k = Math.floor((seg.srcIn + (t - a) * sp) * perSec);
      let v = 0;
      for (let j = k; j < k + Math.max(1, Math.round(step * perSec * sp)) && j < env.length; j++) v = Math.max(v, env[j] ?? 0);
      samples.push({ t: r6(t), v });
    }
  }
  if (samples.length < 5) return [];
  const vals = samples.map((s) => s.v);
  const mean = vals.reduce((x, y) => x + y, 0) / vals.length;
  const sd = Math.sqrt(vals.reduce((x, y) => x + (y - mean) ** 2, 0) / vals.length);
  const bar = mean + 1.5 * sd;
  const cands = samples.filter((s, k) => s.v > bar && s.v >= (samples[k - 1]?.v ?? 0) && s.v >= (samples[k + 1]?.v ?? 0)).sort((x, y) => y.v - x.v);
  const picked: number[] = [];
  for (const c of cands) if (!picked.some((p) => Math.abs(p - c.t) < spacing)) picked.push(c.t);
  return picked.sort((x, y) => x - y);
}
