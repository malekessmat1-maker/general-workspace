import type { JobKind } from "../claude/models.ts";
import type { RenderPlan } from "../render/spec.ts";
import { cinematicFromPrompt, isEpochStyleId, socialFromPrompt } from "./editing.ts";
import { brollLabel } from "../claude/broll.ts";
import { epochMediaRef } from "./media-ref.ts";

export { EPOCH_MEDIA_PREFIX, epochMediaRef, parseEpochMediaRef } from "./media-ref.ts";

/**
 * Translations between Era and Epoch. Pure, so they're tested without either service.
 *
 *   Era transcript text ("[0.00–4.60] This@0.00 is@0.52 …")  →  Epoch's Transcript (words with start/end)
 *   Epoch's ETS timeline (exact times, timeline-time captions)  →  Era's render plan (source seconds)
 *
 * Era's renderer, storyboard and revisions keep working on the plan, whichever planner made it.
 */

export type EpochWord = { text: string; start: number; end: number; probability: number };
export type EpochTranscript = {
  language: string;
  duration: number;
  segments: { start: number; end: number; text: string; words: EpochWord[] }[];
  model: string;
};

export type EpochStyle = "dynamic_captions" | "full_motion" | "hybrid" | "popup";
export type EpochPlatform = "tiktok" | "reels" | "shorts" | "youtube" | "custom";

export const STYLE_FOR_KIND: Record<JobKind, EpochStyle> = {
  caption_only: "dynamic_captions",
  full_motion: "full_motion",
  hybrid: "hybrid",
  other: "popup",
};

/**
 * The style Epoch edits a job in: the style the customer picked from Epoch's library (the `editing` feature), else a
 * cinematic level the message asks for ("a cinematic complex edit"), else a social style it asks for ("make it viral",
 * "podcast clip"), else the base pack for the job's kind, as before.
 */
export function epochStyleFor(input: { kind: JobKind; epoch?: { style?: string }; prompt?: string }): string {
  const picked = input.epoch?.style;
  if (picked && isEpochStyleId(picked)) return picked;
  return cinematicFromPrompt(input.prompt) ?? socialFromPrompt(input.prompt) ?? STYLE_FOR_KIND[input.kind];
}

/** The platform a "Format: 16:9" line points at (vertical is TikTok unless the prompt names another). */
export function platformFor(prompt: string): EpochPlatform {
  const format = [...prompt.matchAll(/Format:\s*(9:16|16:9|1:1|4:5)\b/g)].at(-1)?.[1] ?? "9:16";
  if (format === "16:9") return "youtube";
  if (format !== "9:16") return "custom";
  if (/\b(reels?|instagram)\b/i.test(prompt)) return "reels";
  if (/\b(youtube\s+shorts?|shorts)\b/i.test(prompt)) return "shorts";
  return "tiktok";
}

/** Epoch graphics Era draws with its pro short-form templates (sandbox/render/src/ProShort.tsx). */
const PRO_MOVES = new Set(["word_cards", "node_map", "big_number", "cutout"]);
const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Era's stored transcript text back into words. A word ends where the next one starts (or at its line's end);
 * a long transcript stored without word times spreads its words evenly over the line.
 */
export function transcriptFromText(text: string): EpochTranscript | null {
  const lines = text.split("\n");
  const head = lines[0] ?? "";
  const language = /Language:\s*([a-z]{2,3})\b/.exec(head)?.[1] ?? "und";
  const duration = Number(/duration\s+([\d.]+)\s*s/.exec(head)?.[1] ?? NaN);
  const segments: EpochTranscript["segments"] = [];
  for (const line of lines.slice(1)) {
    const m = /^\[(\d+(?:\.\d+)?)[–-](\d+(?:\.\d+)?)\]\s+(.*)$/.exec(line.trim());
    if (!m) continue;
    const start = Number(m[1]), end = Number(m[2]);
    if (!(end > start)) continue;
    const tokens = m[3].split(/\s+/).filter(Boolean);
    const timed = tokens.map((t) => /^(.*)@(\d+(?:\.\d+)?)$/.exec(t));
    let words: EpochWord[];
    if (tokens.length && timed.every(Boolean)) {
      words = timed.map((x, i) => {
        const s = Math.max(start, Number(x![2]));
        const next = i + 1 < timed.length ? Number(timed[i + 1]![2]) : end;
        return { text: x![1], start: round(s), end: round(Math.max(s + 0.05, Math.min(next, end))), probability: 1 };
      });
    } else {
      const step = (end - start) / Math.max(1, tokens.length);
      words = tokens.map((t, i) => ({ text: t, start: round(start + i * step), end: round(start + (i + 1) * step), probability: 0.5 }));
    }
    words = words.filter((w) => w.text && w.end > w.start);
    segments.push({ start, end, text: words.map((w) => w.text).join(" "), words });
  }
  if (!segments.length) return null;
  const last = segments.at(-1)!.end;
  return { language, duration: Number.isFinite(duration) && duration >= last ? duration : last, segments, model: "faster-whisper" };
}

// ── ETS → Era plan ─────────────────────────────────────────────────────────

type RTime = { value: number; rate: number };
type EtsEffect = { name: string; params?: Record<string, unknown>; enabled?: boolean; start?: RTime | null; duration?: RTime | null };
type EtsTransition = { name: string; duration?: RTime; params?: Record<string, unknown> };
type EtsSpeedCurve = { keys: { time: RTime; speed: number }[] };
type EtsItem = {
  type: string;
  id?: string;
  /** The asset a clip plays (the footage, or one of the customer's b-roll). */
  asset_ref?: string;
  timeline_start: RTime;
  source_in?: RTime;
  source_out?: RTime;
  speed?: number | EtsSpeedCurve | object;
  duration?: RTime;
  text?: string;
  words?: { text: string; start: RTime; end: RTime }[];
  preset?: string;
  kind?: string;
  params?: Record<string, unknown>;
  /** A clip's crop (fractions cut off each side): speaker switching frames one person. */
  transform?: { crop?: { left?: number; top?: number; right?: number; bottom?: number } };
  /** Wide footage cut for a narrower frame: where the face is, over source time. */
  auto_reframe?: { keys?: { time: RTime; center_x: number; center_y?: number; zoom?: number }[] } | null;
  effects?: EtsEffect[];
  transition_in?: EtsTransition | null;
  transition_out?: EtsTransition | null;
  keyframes?: { property: string; time: RTime; value: number | string }[];
  /** Captions: the key-word colour, and the Era styles' accent. */
  highlight_color?: string | null;
  accent?: { color?: string | null } | null;
  /** A freeze frame: one source frame held as a still. */
  freeze?: unknown;
};
export type EtsTimeline = {
  id: string;
  title?: string;
  metadata?: { created_by?: string; notes?: string | null };
  canvas?: { width: number; height: number };
  assets?: { id: string; probe?: { width?: number | null; height?: number | null; rotation?: number | null } | null }[];
  tracks?: { id?: string; kind: string; enabled?: boolean; items?: EtsItem[] }[];
};

/** What an Epoch counter lands on, as text: prefix, the number (its decimals), suffix ("$28K", "5%"). */
function counterText(p: EtsItem["params"]): string {
  const to = Number(p?.to);
  if (!Number.isFinite(to)) return "";
  const decimals = Math.min(Math.max(Math.trunc(Number(p?.decimals) || 0), 0), 3);
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 12) : "");
  return `${str(p?.prefix)}${to.toFixed(decimals)}${str(p?.suffix)}`.trim();
}

const sec = (t: RTime | undefined | null) => (t && t.rate > 0 ? t.value / t.rate : 0);
const quote = (text: string, max = 200) => `'${text.slice(0, max).replace(/'/g, "’")}'`;

/**
 * The Era caption template closest to each of Epoch's 58 caption presets (ets/registry.py CAPTION_PRESETS), by how the
 * words look: a coloured spoken word in heavy capitals (Vu Yellow / Vu Blue), a lit word on dim ones (Karaoke), a box or
 * pill behind the word (Word Pill), a calm line on a bar (Clean Block), a marker stroke (Highlighter), glow and
 * metallic fills (Vu Glow), quiet type (Minimal), and plain bold pops (Clean Pop).
 */
export const TEMPLATE_FOR_PRESET: Record<string, string> = {
  pop_bold: "Clean Pop", karaoke: "Karaoke", highlight_keyword: "Vu Yellow", typewriter: "Minimal", bounce_in: "Clean Pop",
  emoji_inserts: "Clean Pop", minimal_clean: "Minimal",
  // motion pack v1
  word_box: "Word Pill", box_pop: "Word Pill", gradient_fill: "Vu Glow", outline_pop: "Clean Pop", karaoke_fill: "Karaoke",
  emoji_pop: "Clean Pop", neon_glow: "Vu Glow", one_word: "Vu Yellow", subtitle_bar: "Clean Block", underline_sweep: "Highlighter",
  word_rise: "Clean Pop", spotlight: "Karaoke",
  // Era house styles
  minimal: "Minimal", soft_rise: "Minimal", serif_story: "Minimal", yellow_punch: "Vu Yellow", editor_box: "Clean Block",
  chrome: "Vu Glow", ultraviolet: "Vu Glow", blue_shine: "Vu Blue", gilded: "Vu Glow", hype_stack: "Vu Yellow",
  vu_blue: "Vu Blue", vu_glow: "Vu Glow", vu_yellow: "Vu Yellow",
  // office round 1 and later
  bold_punch: "Vu Yellow", punch_green: "Vu Yellow", pill_purple: "Word Pill", pill_yellow: "Word Pill", karaoke_clean: "Karaoke",
  duo_pop: "Clean Pop", flash_bounce: "Clean Pop", glide_pill: "Word Pill", masri_punch: "Vu Yellow", dim_reveal: "Karaoke",
  marker_sweep: "Highlighter", ali_clean: "Minimal", iman_luxe: "Vu Glow", editorial_serif: "Minimal", sticker_pop: "Word Pill",
  size_ladder: "Vu Yellow", lalezar_hype: "Vu Yellow", masri_bold_pop: "Clean Pop", speaker_color: "Vu Blue", viral_pop: "Vu Yellow",
  number_pop: "Clean Pop", bilingual_stack: "Clean Block", negative_box: "Clean Block", kinetic_max: "Vu Yellow",
  whip_punch: "Vu Yellow", masri_viral: "Vu Yellow",
};

/** Hue (0–360) of a #RRGGBB colour, or null for greys and anything unreadable. */
function hueOf(hex: string | null | undefined): number | null {
  const m = /^#([0-9a-f]{6})/i.exec(hex ?? "");
  if (!m) return null;
  const n = Number.parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.15) return null;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** The caption template for a captions item: its preset's, the coloured-word styles following the key-word colour
 * (a blue accent reads as Vu Blue, a yellow or amber one as Vu Yellow), since Era's plan has no colour of its own. */
export function captionTemplate(item: Pick<EtsItem, "preset" | "highlight_color" | "accent">): string {
  const base = TEMPLATE_FOR_PRESET[item.preset ?? ""] ?? "Clean Pop";
  if (base !== "Vu Yellow" && base !== "Vu Blue") return base;
  const h = hueOf(item.accent?.color ?? item.highlight_color);
  if (h === null) return base;
  if (h >= 185 && h <= 255) return "Vu Blue";
  if (h >= 35 && h <= 70) return "Vu Yellow";
  return base;
}

type CutKind = NonNullable<RenderPlan["clips"][number]["fx"]>[number]["kind"];
type SceneTransition = NonNullable<RenderPlan["overlays"][number]["transition"]>;

/** An Epoch transition (17 kinds) as the renderer's cut transition over footage, and as a cutaway's entry. */
const TRANSITIONS: Record<string, [CutKind, SceneTransition]> = {
  crossfade: ["dip_black", "dissolve"],
  dip_to_color: ["dip_black", "dissolve"],
  whip_pan: ["whip", "whip_pan"],
  slide: ["whip", "whip_pan"],
  push: ["whip", "whip_pan"],
  luma_wipe: ["whip", "whip_pan"],
  zoom_in: ["zoom_blur", "zoom_punch"],
  zoom_out: ["zoom_blur", "zoom_punch"],
  zoom_through: ["zoom_blur", "zoom_punch"],
  spin: ["zoom_blur", "zoom_punch"],
  blur_transition: ["zoom_blur", "dissolve"],
  glitch: ["glitch", "glitch"],
  flash: ["flash", "flash"],
  light_leak: ["film_burn", "film_burn"],
  film_burn: ["film_burn", "film_burn"],
  iris: ["dip_black", "dissolve"],
};
/** A dip to a light colour is a flash, not a dip to black. */
function cutKindOf(t: EtsTransition | null | undefined): CutKind | null {
  if (!t || t.name === "cut") return null;
  if (t.name === "dip_to_color" && typeof t.params?.color === "string" && (hueOf(t.params.color) === null && /^#[c-f]/i.test(t.params.color))) return "flash";
  return TRANSITIONS[t.name]?.[0] ?? null;
}

/** Effects that land as a short accent on the footage at their start (the renderer's cut transitions). */
const ACCENT_FX: Record<string, CutKind> = { flash: "flash", glitch: "glitch", rgb_split: "glitch", chromatic_aberration: "glitch", light_leak: "film_burn" };

/** Epoch's built-in LUT looks (motion/luts.py) by the closest of Era's four. */
const LOOK_FOR_LUT: Record<string, NonNullable<RenderPlan["grade"]>> = {
  teal_orange: "teal_orange", cairo_night: "teal_orange",
  warm_film: "vintage_film", vintage_fade: "vintage_film", golden_hour_mena: "vintage_film", desert_dust: "vintage_film", pastel_portrait: "vintage_film",
  cool_clean: "clean_high_contrast", punchy_social: "clean_high_contrast", bw_contrast: "clean_high_contrast",
  bw_soft: "moody_documentary", bleach_bypass: "moody_documentary", moody_forest: "moody_documentary", noir_blue: "moody_documentary",
};

const MAX_WORDS_PER_LINE = 6;
const LINE_GAP = 0.6; // a pause this long starts a new caption line

/** The longest pause (s) cut out of the speech that a figure or key phrase plays on over. */
const MAX_SKIP = 2;

/** A clip's timeline run: [tlStart, tlEnd) plays source from srcIn at `speed` source seconds per timeline second. */
type Piece = { tlStart: number; tlEnd: number; srcIn: number; speed: number; clip: number };

/** Timeline seconds a speed curve takes to play `srcLen` source seconds (keys linear in between, held outside). */
function curveLength(curve: EtsSpeedCurve, srcLen: number): number {
  const keys = curve.keys.map((k) => ({ t: sec(k.time), s: Math.max(0.01, Number(k.speed) || 1) })).sort((a, b) => a.t - b.t);
  if (!keys.length) return srcLen;
  const at = (t: number) => {
    if (t <= keys[0].t) return keys[0].s;
    for (let i = 1; i < keys.length; i++) if (t < keys[i].t) return keys[i - 1].s + ((keys[i].s - keys[i - 1].s) * (t - keys[i - 1].t)) / (keys[i].t - keys[i - 1].t);
    return keys[keys.length - 1].s;
  };
  const dt = 0.001;
  let used = 0, t = 0;
  while (used < srcLen && t < 3600) { used += at(t) * dt; t += dt; }
  return t;
}

const isCurve = (v: unknown): v is EtsSpeedCurve => Boolean(v && typeof v === "object" && Array.isArray((v as EtsSpeedCurve).keys) && (v as EtsSpeedCurve).keys.length);

/** A clip's speed on Epoch's timeline: its constant speed, or a ramp's average (source length over timeline length). */
function speedOf(c: EtsItem): { speed: number; ramp: boolean } {
  const srcLen = sec(c.source_out) - sec(c.source_in);
  if (isCurve(c.speed)) {
    const tl = curveLength(c.speed, srcLen);
    return { speed: tl > 0 ? srcLen / tl : 1, ramp: true };
  }
  const v = typeof c.speed === "number" && c.speed > 0 ? c.speed : 1;
  return { speed: v, ramp: false };
}
/** Timeline seconds a clip lasts. */
const clipLength = (c: EtsItem) => (sec(c.source_out) - sec(c.source_in)) / speedOf(c).speed;

/** Where a timeline second came from in the source (null inside a gap). */
function toSource(pieces: Piece[], t: number): number | null {
  const p = pieces.find((x) => t >= x.tlStart - 1e-6 && t < x.tlEnd - 1e-9); // a boundary belongs to the next clip
  return p ? p.srcIn + (t - p.tlStart) * p.speed : null;
}

/** Whether piece j + 1 goes on where piece j stops in the source, or at most `skip` seconds further on. */
function follows(pieces: Piece[], j: number, skip: number): boolean {
  const outOf = (p: Piece) => p.srcIn + (p.tlEnd - p.tlStart) * p.speed;
  if (Math.abs(pieces[j + 1].speed - pieces[j].speed) >= 1e-6) return false;
  const out = outOf(pieces[j]), next = pieces[j + 1].srcIn;
  if (Math.abs(next - out) < 0.05) return true;
  return next > out && next - out <= skip && !pieces.some((p) => p.srcIn < next - 1e-3 && outOf(p) > out + 1e-3);
}

/**
 * A timeline span [t0, t1) in source seconds, kept inside one run of pieces that play the source continuously.
 * Overlays live in source time, so a span that crosses into a piece taken from elsewhere in the source (story order,
 * a cold open, a J/L cut) would otherwise stretch from its start to wherever that later piece came from and cover
 * everything in between. Returns null when t0 is in a gap.
 * `skip` (s): how much of the source a cut inside the span may leave out, a pause taken out of the sentence: a graphic
 * plays on over that cut. Only when no other piece shows the part left out.
 */
function toSourceSpan(pieces: Piece[], t0: number, t1: number, skip = 0): [number, number] | null {
  const i = pieces.findIndex((x) => t0 >= x.tlStart - 1e-6 && t0 < x.tlEnd - 1e-9);
  if (i < 0) return null;
  let j = i;
  while (
    j + 1 < pieces.length &&
    t1 > pieces[j].tlEnd + 1e-6 &&
    Math.abs(pieces[j + 1].tlStart - pieces[j].tlEnd) < 0.05 &&
    follows(pieces, j, skip)
  ) j++;
  const tEnd = Math.min(t1, pieces[j].tlEnd) - 1e-3;
  const start = pieces[i].srcIn + (t0 - pieces[i].tlStart) * pieces[i].speed;
  const end = pieces[j].srcIn + (tEnd - pieces[j].tlStart) * pieces[j].speed;
  return end > start ? [start, end] : null;
}

/** The same words, or the same figure (a number's call-out and its counter, whichever says what it counts). */
function saysSame(a: RenderPlan["overlays"][number], b: RenderPlan["overlays"][number]): boolean {
  const first = (d = "") => (/^\[primitive:stat_pop\] ('[^']*')/.exec(d)?.[1] ?? null);
  return a.detail === b.detail || (first(a.detail) !== null && first(a.detail) === first(b.detail));
}

/** Text pops that overlap one another take turns (each ends where the next begins) instead of drawing on top of each
 * other; the same words twice at once (a number's call-out and its counter) are one; a bare tick or punctuation mark
 * (a checklist's ticks) isn't drawn on its own. */
function untangleText(overlays: RenderPlan["overlays"]): RenderPlan["overlays"] {
  const kept = overlays.filter((o) => o.type !== "text" || /[\p{L}\p{N}]/u.test(o.detail ?? ""));
  const texts = kept.filter((o) => o.type === "text").sort((a, b) => a.start - b.start);
  for (let k = 0; k + 1 < texts.length; k++) {
    const a = texts[k], b = texts[k + 1];
    if (b.start >= a.end) continue;
    if (saysSame(a, b)) {
      if ((a.detail ?? "").length > (b.detail ?? "").length) b.detail = a.detail; // the one that says what it counts
      b.start = a.start;
      b.end = Math.max(a.end, b.end);
      a.end = a.start; // dropped below
    } else a.end = round(Math.max(a.start + 0.25, b.start));
  }
  return kept.filter((o) => o.end > o.start);
}

type PicRun = NonNullable<RenderPlan["clips"][number]["pic"]>[number];

/** How much of the footage's width the output frame shows (1: the footage isn't wider than the frame). */
function widthShare(tl: EtsTimeline, assetId: string | undefined): number {
  const p = tl.assets?.find((a) => a.id === assetId)?.probe;
  const c = tl.canvas;
  if (!p?.width || !p.height || !c?.width || !c.height) return 1;
  const [w, h] = (p.rotation ?? 0) % 180 ? [p.height, p.width] : [p.width, p.height];
  return Math.min(1, c.width / c.height / (w / h));
}

/** A face has to move this far (share of the frame's width) before the crop cuts to it: steadier than chasing it. */
const REFRAME_STEP = 0.35;

/**
 * Wide footage in a narrower frame: the crop that keeps the face Epoch follows in the picture, from source second
 * `from` to `to`. Held still while the face stays near it (a locked-off shot), cut to its new place when it leaves.
 */
function faceCrops(v: EtsItem, from: number, to: number, share: number): { from: number; crop?: [number, number, number, number] }[] {
  const keys = (v.auto_reframe?.keys ?? []).map((k) => ({ t: sec(k.time), x: k.center_x })).filter((k) => Number.isFinite(k.t) && Number.isFinite(k.x)).sort((a, b) => a.t - b.t);
  if (share > 0.99 || !keys.length) return [{ from }];
  const inside = keys.filter((k) => k.t >= from - 0.5 && k.t <= to + 0.5);
  const use = inside.length ? inside : [keys.reduce((a, b) => (Math.abs(b.t - from) < Math.abs(a.t - from) ? b : a))];
  const spans: { from: number; xs: number[] }[] = [{ from, xs: [use[0].x] }];
  for (const k of use.slice(1)) {
    const cur = spans.at(-1)!;
    const mid = [...cur.xs].sort((a, b) => a - b)[cur.xs.length >> 1];
    if (Math.abs(k.x - mid) > share * REFRAME_STEP && k.t - cur.from >= 1 && to - k.t >= 1) spans.push({ from: k.t, xs: [k.x] });
    else cur.xs.push(k.x);
  }
  return spans.map((s) => {
    const x = [...s.xs].sort((a, b) => a - b)[s.xs.length >> 1];
    const left = Math.round(Math.min(1 - share, Math.max(0, x - share / 2)) * 1e4) / 1e4;
    return { from: s.from, crop: [left, 0, Math.max(0, Math.round((1 - share - left) * 1e4) / 1e4), 0] };
  });
}

/** The picture runs over cut clip `c` (timeline order): every footage clip that overlaps it, from where it starts,
 * cropped like it. None when the picture is simply `c`'s own footage. Only clips of the same footage count (Era
 * renders one main footage; another camera's clip leaves `c`'s own picture there). */
function pictureOf(c: EtsItem, footage: EtsItem[], share: number): PicRun[] | undefined {
  const t0 = sec(c.timeline_start), t1 = t0 + (sec(c.source_out) - sec(c.source_in));
  const runs: PicRun[] = [];
  for (const v of footage) {
    if (v.asset_ref !== c.asset_ref || typeof v.speed === "object" || (v.speed ?? 1) !== 1) continue;
    const v0 = sec(v.timeline_start), v1 = v0 + (sec(v.source_out) - sec(v.source_in));
    if (v1 <= t0 + 1e-6 || v0 >= t1 - 1e-6) continue;
    const a = Math.max(t0, v0);
    const k = v.transform?.crop;
    const crop = k && [k.left, k.top, k.right, k.bottom].some((x) => (x ?? 0) > 0)
      ? ([k.left ?? 0, k.top ?? 0, k.right ?? 0, k.bottom ?? 0].map((x) => Math.min(0.95, Math.max(0, x))) as [number, number, number, number])
      : undefined;
    const from = round(sec(v.source_in) + (a - v0));
    if (crop) runs.push({ at: round(a - t0), src_in: from, crop });
    else {
      const upto = from + (Math.min(t1, v1) - a);
      for (const f of faceCrops(v, from, upto, share)) runs.push({ at: round(a - t0 + (f.from - from)), src_in: round(f.from), ...(f.crop ? { crop: f.crop } : {}) });
    }
  }
  runs.sort((x, y) => x.at - y.at);
  const own = runs.length === 1 && runs[0].at === 0 && !runs[0].crop && Math.abs(runs[0].src_in - sec(c.source_in)) < 0.02;
  return runs.length && !own ? runs : undefined;
}

const live = (e: EtsEffect) => e.enabled !== false;
/** An effect's timeline span on its item [t0, t1). */
function effectSpan(item: EtsItem, e: EtsEffect, itemLen: number): [number, number] {
  const t0 = sec(item.timeline_start) + Math.max(0, sec(e.start));
  const t1 = e.duration ? t0 + sec(e.duration) : sec(item.timeline_start) + itemLen;
  return [t0, Math.max(t0, t1)];
}

/** The punch-ins an item's effects and scale keyframes make: [t0, t1, scale] on the timeline. */
function punchIns(item: EtsItem, itemLen: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  const t = sec(item.timeline_start);
  for (const e of (item.effects ?? []).filter(live)) {
    const p = e.params ?? {};
    if (e.name === "zoom_punch") {
      const amount = Number(p.amount ?? 1.15);
      if (!(amount >= 1.04)) continue;
      const [t0, t1] = effectSpan(item, e, itemLen);
      const release = Number(p.release_ms ?? 0);
      // released: in, held, back out (attack + hold + release); otherwise held to the effect's (or clip's) end
      const end = !e.duration && release > 0 ? Math.min(t1, t0 + (Number(p.attack_ms ?? 120) + Number(p.hold_ms ?? 0) + release) / 1000) : t1;
      out.push([t0, end, amount]);
    } else if (e.name === "smooth_zoom") {
      // Era's zooms are held, not animated: a push in is tight for the half of the move where it has arrived (a pull
      // out for the half before it leaves), so the shot still steps in or out where Epoch moved it.
      const a = Number(p.start_scale ?? 1), b = Number(p.end_scale ?? 1.08);
      const peak = Math.max(a, b);
      if (!(peak >= 1.05 - 1e-9) || Math.abs(a - b) < 0.02) continue;
      const [t0, t1] = effectSpan(item, e, itemLen);
      const mid = (t0 + t1) / 2;
      out.push(b > a ? [mid, t1, peak] : [t0, mid, peak]);
    }
  }
  const keys = (item.keyframes ?? []).filter((k) => k.property === "scale" && typeof k.value === "number").sort((a, b) => sec(a.time) - sec(b.time));
  if (keys.length) {
    const big = keys.filter((k) => (k.value as number) >= 1.04);
    if (big.length) {
      const t0 = t + sec(big[0].time);
      const last = keys[keys.length - 1];
      const t1 = (last.value as number) >= 1.04 ? t + itemLen : t + sec(last.time);
      out.push([t0, Math.max(t0 + 0.1, t1), Math.max(...big.map((k) => k.value as number))]);
    }
  }
  return out;
}

/**
 * An Epoch timeline as an Era render plan. Only the main footage track (id "video") is the cut, in timeline order,
 * each clip at its own speed; the dialogue track instead when there is one (J/L cuts, speaker switching). Captions,
 * text, graphics and cutaways (timeline time) are mapped back to source seconds, which is what Era's plan uses.
 * Clips of the customer's b-roll (`brollAssets`: their Epoch asset ids, in the job's b-roll order) become cutaways
 * ("B-roll <n>"). Transitions and short effects land as accents on the cut, punch-ins as zooms, the look as the grade,
 * the music track as the plan's music, sound effects on the graphics they land with, a logo sting as a logo scene.
 */
export function planFromTimeline(tl: EtsTimeline, brollAssets: readonly string[] = []): RenderPlan {
  const tracks = (tl.tracks ?? []).filter((t) => t.enabled !== false);
  const dropped = new Set<string>();
  const videoTracks = tracks.filter((t) => t.kind === "video");
  // The main footage: Epoch's "video" track. The logo sting ("logo"), a split screen's second speaker ("video_b") and
  // the b-roll track are never cuts of it (an old timeline without ids: every other video track, as before).
  const SIDE = new Set(["logo", "video_b", "broll"]);
  const mainTracks = videoTracks.some((t) => t.id === "video") ? videoTracks.filter((t) => t.id === "video") : videoTracks.filter((t) => !SIDE.has(t.id ?? ""));
  const clipsOf = (ts: typeof tracks) => ts.flatMap((t) => t.items ?? []).filter((i) => i.type === "clip" && i.source_in && i.source_out);
  // B-roll: a clip of one of the given b-roll assets, or any clip on Epoch's own "broll" track (a revision, where the
  // asset ids aren't passed: those are numbered in the order they first appear).
  const onBrollTrack = new Set(clipsOf(videoTracks.filter((t) => t.id === "broll")));
  const isBroll = (i: EtsItem) => (Boolean(i.asset_ref) && brollAssets.includes(i.asset_ref!)) || onBrollTrack.has(i);
  const mainItems = clipsOf(mainTracks);
  const brollItems = [...mainItems.filter(isBroll), ...onBrollTrack];
  const brollOrder = [...brollAssets];
  for (const i of brollItems) if (i.asset_ref && !brollOrder.includes(i.asset_ref)) brollOrder.push(i.asset_ref);
  const clips = mainItems.filter((i) => !isBroll(i)).sort((a, b) => sec(a.timeline_start) - sec(b.timeline_start));
  if (clipsOf(videoTracks.filter((t) => t.id === "video_b")).length) dropped.add("the split screen's second speaker (Era renders one picture at a time)");
  // The dialogue on its own track (J/L cuts, speaker switching): the sound's cut is the plan's cut, and the picture
  // clips over each piece of it become that clip's picture runs.
  const dialog = clipsOf(tracks.filter((t) => t.kind === "voice" && t.id === "dialog")).sort((a, b) => sec(a.timeline_start) - sec(b.timeline_start));
  const cut = dialog.length ? dialog : clips;
  const pieces: Piece[] = [];
  const planClips: RenderPlan["clips"] = [];
  for (const c of cut) {
    const srcIn = sec(c.source_in), srcOut = sec(c.source_out);
    if (!(srcOut > srcIn)) continue;
    const { speed, ramp } = speedOf(c);
    const pic = speed === 1 && !ramp ? pictureOf(c, clips, widthShare(tl, c.asset_ref)) : undefined;
    // Era plays 0.25–4×: a speed outside that is held to it (the source stays exactly what Epoch chose)
    const playAt = Math.round(Math.min(4, Math.max(0.25, speed)) * 1000) / 1000;
    planClips.push({ in: round(srcIn), out: round(srcOut), ...(pic ? { pic } : {}), ...(playAt !== 1 ? { speed: playAt } : {}) });
    const tlStart = sec(c.timeline_start);
    pieces.push({ tlStart, tlEnd: tlStart + (srcOut - srcIn) / speed, srcIn, speed, clip: planClips.length - 1 });
  }

  // ── accents on the cut: transitions between footage clips, short effects (flash, glitch, light leak) ──
  const accents: { t: number; kind: CutKind }[] = [];
  const accent = (t: number, kind: CutKind | null) => { if (kind) accents.push({ t, kind }); };
  const footage = [...clips].sort((a, b) => sec(a.timeline_start) - sec(b.timeline_start));
  for (const [i, c] of footage.entries()) {
    const t0 = sec(c.timeline_start);
    const prev = footage[i - 1];
    // the join into this clip: its own transition in, or the one before's transition out (also across a title card
    // on black: Era's cut has no black, so the clips meet there). A fade-in at the very start isn't a join.
    if (prev) accent(t0, cutKindOf(c.transition_in ?? prev.transition_out));
    if (c.freeze) dropped.add("freeze frames (Era's cut can't hold a still)");
    for (const e of (c.effects ?? []).filter(live)) {
      if (ACCENT_FX[e.name]) accent(effectSpan(c, e, clipLength(c))[0], ACCENT_FX[e.name]);
      else if (e.name === "shake") dropped.add("camera shake on the footage");
      else if (e.name === "letterbox") dropped.add("letterbox bars");
    }
    // a speed ramp: Era plays it at its average speed, with a zoom blur where it kicks in (unless an accent is there)
    if (speedOf(c).ramp && i > 0) accent(t0, "zoom_blur");
  }
  // ── the look: a LUT on the adjustment track, else a film finish (grain), else the packs' punchy contrast ──
  let grade: RenderPlan["grade"];
  let finish = false;
  for (const adj of tracks.filter((t) => t.kind === "adjustment").flatMap((t) => t.items ?? [])) {
    const len = sec(adj.duration);
    for (const e of (adj.effects ?? []).filter(live)) {
      if (e.name === "lut") {
        const id = String(e.params?.asset_ref ?? "").replace(/^(?:look|lut)_/, "");
        grade ??= LOOK_FOR_LUT[id];
        if (!LOOK_FOR_LUT[id]) dropped.add(`the "${id.slice(0, 40)}" colour look`);
      } else if (e.name === "film_grain") finish = true;
      else if (e.name === "letterbox") dropped.add("letterbox bars");
      else if (ACCENT_FX[e.name] && e.start) accent(effectSpan(adj, e, len)[0], ACCENT_FX[e.name]);
    }
  }
  if (!grade && finish) grade = "vintage_film";
  if (!grade && footage.length) {
    const punchy = footage.filter((c) => (c.effects ?? []).some((e) => live(e) && ((e.name === "contrast" && Number(e.params?.amount ?? 1.1) >= 1.1) || (e.name === "saturation" && Number(e.params?.amount ?? 1.1) >= 1.15))));
    if (punchy.length * 2 > footage.length) grade = "clean_high_contrast";
  }
  for (const a of accents.sort((x, y) => x.t - y.t)) {
    const p = pieces.find((x) => a.t >= x.tlStart - 1e-6 && a.t < x.tlEnd - 1e-9);
    if (!p) continue;
    const c = planClips[p.clip];
    const at = round(Math.max(0, (a.t - p.tlStart) * p.speed));
    const fx = (c.fx ??= []);
    if (fx.some((f) => Math.abs(f.at - at) < 0.15)) continue;
    fx.push({ at: at < 0.01 ? 0 : at, kind: a.kind });
  }

  const captions: RenderPlan["captions"] = [];
  for (const item of tracks.filter((t) => t.kind === "captions").flatMap((t) => t.items ?? [])) {
    if (item.type !== "captions" || !item.words?.length) continue;
    const template = captionTemplate(item);
    let line: { start: number; end: number; words: string[] } | null = null;
    const flush = () => {
      if (line && line.words.length) captions.push({ start: round(line.start), end: round(line.end), text: line.words.join(" "), template });
      line = null;
    };
    for (const w of item.words) {
      const s = toSource(pieces, sec(w.start)), e = toSource(pieces, sec(w.end) - 1e-3);
      if (s === null || e === null || e <= s) continue;
      const cur = line as { start: number; end: number; words: string[] } | null;
      if (cur && (cur.words.length >= MAX_WORDS_PER_LINE || s - cur.end > LINE_GAP || s < cur.end - 1e-6)) flush();
      if (!line) line = { start: s, end: e, words: [] };
      line.words.push(w.text);
      line.end = Math.max(line.end, e);
    }
    flush();
  }

  const overlays: RenderPlan["overlays"] = [];
  // where each overlay starts on Epoch's timeline (to find the sound effects that land with it)
  const tlAt = new Map<RenderPlan["overlays"][number], number>();
  const add = (t0: number, o: RenderPlan["overlays"][number]) => { overlays.push(o); tlAt.set(o, t0); };
  for (const item of tracks.filter((t) => t.kind === "text").flatMap((t) => t.items ?? [])) {
    if (item.type !== "text" || !item.text) continue;
    const t0 = sec(item.timeline_start);
    const span = toSourceSpan(pieces, t0, t0 + sec(item.duration));
    if (!span) continue;
    add(t0, { start: round(span[0]), end: round(span[1]), type: "text", detail: quote(item.text) });
  }
  // Epoch's graphics track: number call-outs and counters as text pops, the pro moves full frame, a lower third as a
  // title card (its shapes and lines are Epoch's own).
  for (const item of tracks.filter((t) => t.kind === "motion_graphics").flatMap((t) => t.items ?? [])) {
    const t0 = sec(item.timeline_start);
    const span = toSourceSpan(pieces, t0, t0 + sec(item.duration));
    // The pro short-form moves (Epoch's pro_shortform pack): drawn full frame by Era's ProShort templates.
    const pro = typeof item.params?.pro === "string" ? item.params.pro : "";
    if (PRO_MOVES.has(pro)) {
      const words = (Array.isArray(item.params?.words) ? item.params.words : [])
        .filter((w: unknown): w is string => typeof w === "string" && w.trim().length > 0).slice(0, 6);
      if (!span || !words.length) continue;
      const quoted = words.map((w: string) => quote(w, 60)).join(" ");
      add(t0, { start: round(span[0]), end: round(span[1]), type: "graphic", detail: `[primitive:${pro}] ${quoted}` });
      continue;
    }
    if (item.kind === "lower_third") {
      // No motion template draws a lower third: its title goes on a card over the footage (a title card full frame).
      const title = typeof item.params?.title === "string" ? item.params.title.trim() : "";
      if (span && title) add(t0, { start: round(span[0]), end: round(span[1]), type: "graphic", detail: `Lower third ${quote(title, 80)}` });
      continue;
    }
    if (item.kind === "progress_bar") { dropped.add("the progress bar (no Era template draws one)"); continue; }
    const text = item.kind === "callout" ? (typeof item.params?.text === "string" ? item.params.text.trim() : "") : item.kind === "counter" ? counterText(item.params) : "";
    const over = toSourceSpan(pieces, t0, t0 + sec(item.duration), MAX_SKIP);
    if (!text || !over) continue;
    const label = typeof item.params?.label === "string" ? item.params.label.trim().slice(0, 60) : "";
    const detail = item.params?.role === "phrase" ? `[primitive:key_phrase] ${quote(text.slice(0, 60))}`
      : !pro && /\d/.test(text) && text.length <= 12 ? `[primitive:stat_pop] ${quote(text)}${label ? ` ${quote(label)}` : ""}`
      : quote(text);
    add(t0, { start: round(over[0]), end: round(over[1]), type: "text", detail });
  }

  // Punch-ins on the footage (zoom_punch, smooth_zoom, scale keyframes): Era's zooms, held for the effect's span.
  for (const c of footage) {
    for (const [t0, t1, scale] of punchIns(c, clipLength(c))) {
      const span = toSourceSpan(pieces, t0, t1);
      if (span) overlays.push({ start: round(span[0]), end: round(span[1]), type: "zoom", detail: `Punch-in to ${Math.round(Math.min(1.5, scale) * 100)}%` });
    }
  }

  // The customer's b-roll: a full-frame cutaway over the cut for as long as the b-roll clip plays (one per moment),
  // entering with its transition and moving like Epoch moved it.
  const cutaways = new Set<string>();
  for (const item of brollItems.sort((a, b) => sec(a.timeline_start) - sec(b.timeline_start))) {
    const t0 = sec(item.timeline_start);
    const len = clipLength(item);
    const span = toSourceSpan(pieces, t0, t0 + Math.max(0, len));
    const at = `${round(t0)}`;
    if (!span || cutaways.has(at)) continue;
    const [start, end] = span;
    cutaways.add(at);
    const look = cutawayLook(item, len);
    // The customer's own b-roll is fetched from Era by its number; a stock or library cutaway Epoch chose lives in
    // Epoch's storage, so the plan names it on the timeline and the render asks Epoch for a link (epochMediaRef).
    const own = Boolean(item.asset_ref) && brollAssets.includes(item.asset_ref!);
    const ref = !own && item.asset_ref ? epochMediaRef(tl.id, item.asset_ref) : null;
    if (ref) {
      add(t0, { start: round(start), end: round(end), type: "broll", detail: "Stock cutaway", media: { kind: "video", query: ref }, ...look });
      continue;
    }
    const n = Math.max(0, brollOrder.indexOf(item.asset_ref ?? ""));
    add(t0, { start: round(start), end: round(end), type: "broll", detail: `Cutaway to ${brollLabel(n)}`, media: { kind: "video", query: brollLabel(n) }, ...look });
  }

  // The logo sting (montage trailers): the brand's logo full frame where it plays, or, on the black after the last
  // shot (which Era's cut doesn't have), over the last seconds of the cut as the outro.
  for (const item of clipsOf(videoTracks.filter((t) => t.id === "logo"))) {
    const ref = item.asset_ref ? epochMediaRef(tl.id, item.asset_ref) : null;
    if (!ref) continue;
    const t0 = sec(item.timeline_start), len = Math.max(0.5, clipLength(item));
    let span = toSourceSpan(pieces, t0, t0 + len);
    if (!span && pieces.length) {
      const last = pieces.reduce((a, b) => (b.tlEnd > a.tlEnd ? b : a));
      if (t0 >= last.tlEnd - 1e-3) {
        const d = Math.min(len, 2.5, (last.tlEnd - last.tlStart) * 0.9);
        span = toSourceSpan(pieces, last.tlEnd - d, last.tlEnd);
      }
    }
    if (span) add(t0, { start: round(span[0]), end: round(span[1]), type: "graphic", detail: "Brand logo sting", media: { kind: "logo", query: ref } });
  }

  overlays.sort((a, b) => a.start - b.start);
  const untangled = untangleText(overlays);

  // Sound effects: Era's renderer sounds each graphic as it enters, so an Epoch effect becomes the sound of the graphic
  // it lands with (its asset "sfx_<sound>" names the family). The render drops every effect when the customer said
  // no sound effects (lib/render/sfx.ts), so this never adds one they didn't want.
  let loose = 0;
  for (const s of tracks.filter((t) => t.kind === "sfx").flatMap((t) => t.items ?? [])) {
    if (s.type !== "clip" || !s.asset_ref) continue;
    const name = s.asset_ref.replace(/^sfx_/, "").slice(0, 80);
    const t = sec(s.timeline_start);
    let best: RenderPlan["overlays"][number] | null = null;
    for (const o of untangled) {
      const at = tlAt.get(o);
      if (at === undefined || o.type === "zoom" || o.sfx || at < t - 0.25 || at > t + 2.5) continue;
      if (!best || Math.abs(at - t) < Math.abs(tlAt.get(best)! - t)) best = o;
    }
    if (best) best.sfx = name;
    else loose++;
  }
  if (loose) dropped.add(`${loose} sound effect${loose === 1 ? "" : "s"} away from any graphic`);

  // The music Epoch cut the edit to: the same track, linked from Epoch at render time.
  const musicClip = tracks.filter((t) => t.kind === "music").flatMap((t) => t.items ?? []).find((i) => i.type === "clip" && i.asset_ref);
  const music = musicClip ? epochMediaRef(tl.id, musicClip.asset_ref!) ?? undefined : undefined;

  const by = tl.metadata?.created_by === "brain" ? "Epoch's model" : "Epoch's editor";
  const left = dropped.size ? ` Not carried over: ${[...dropped].join("; ")}.` : "";
  return {
    title: tl.title?.slice(0, 300),
    clips: planClips,
    captions: captions.sort((a, b) => a.start - b.start),
    overlays: untangled,
    ...(music ? { music } : {}),
    ...(grade ? { grade } : {}),
    notes: `Planned by ${by}.${tl.metadata?.notes ? ` ${tl.metadata.notes}` : ""}${left}`,
  };
}

/** How a cutaway enters and moves: its transition in, its camera (a ramp, a punch, a shake, a drift) and its optics. */
function cutawayLook(item: EtsItem, len: number): Pick<RenderPlan["overlays"][number], "transition" | "cameraMove" | "vfx"> {
  const out: Pick<RenderPlan["overlays"][number], "transition" | "cameraMove" | "vfx"> = {};
  const tr = item.transition_in && item.transition_in.name !== "cut" ? TRANSITIONS[item.transition_in.name]?.[1] : undefined;
  if (tr) out.transition = tr;
  const fx = (item.effects ?? []).filter(live).map((e) => e.name);
  if (speedOf(item).ramp) out.cameraMove = "speed_ramp";
  else if (punchIns({ ...item, effects: (item.effects ?? []).filter((e) => e.name === "zoom_punch") }, len).length) out.cameraMove = "crash_zoom";
  else if (fx.includes("shake")) out.cameraMove = "handheld";
  else if (fx.includes("smooth_zoom") || (item.keyframes ?? []).some((k) => k.property === "scale")) out.cameraMove = "dolly_in";
  if (fx.some((n) => n === "glitch" || n === "rgb_split" || n === "chromatic_aberration")) out.vfx = "chromatic";
  else if (fx.includes("light_leak") || fx.includes("glow")) out.vfx = "halation";
  return out;
}
