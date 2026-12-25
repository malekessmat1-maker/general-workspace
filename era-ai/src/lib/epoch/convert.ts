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
type EtsItem = {
  type: string;
  id?: string;
  /** The asset a clip plays (the footage, or one of the customer's b-roll). */
  asset_ref?: string;
  timeline_start: RTime;
  source_in?: RTime;
  source_out?: RTime;
  speed?: number | object;
  duration?: RTime;
  text?: string;
  words?: { text: string; start: RTime; end: RTime }[];
  preset?: string;
  kind?: string;
  params?: Record<string, unknown>;
  /** A clip's crop (fractions cut off each side): speaker switching frames one person. */
  transform?: { crop?: { left?: number; top?: number; right?: number; bottom?: number } };
};
export type EtsTimeline = {
  id: string;
  title?: string;
  metadata?: { created_by?: string; notes?: string | null };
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

const sec = (t: RTime | undefined) => (t && t.rate > 0 ? t.value / t.rate : 0);

/** Era caption templates closest to Epoch's presets. */
const TEMPLATE_FOR_PRESET: Record<string, string> = {
  pop_bold: "Clean Pop",
  karaoke: "Karaoke",
  highlight_keyword: "Vu Yellow",
  minimal_clean: "Minimal",
  typewriter: "Minimal",
  bounce_in: "Clean Pop",
  emoji_inserts: "Clean Pop",
};

const MAX_WORDS_PER_LINE = 6;
const LINE_GAP = 0.6; // a pause this long starts a new caption line

type Piece = { tlStart: number; tlEnd: number; srcIn: number };

/** Where a timeline second came from in the source (null inside a gap, or in a clip that isn't plain speed). */
function toSource(pieces: Piece[], t: number): number | null {
  const p = pieces.find((x) => t >= x.tlStart - 1e-6 && t < x.tlEnd - 1e-9); // a boundary belongs to the next clip
  return p ? p.srcIn + (t - p.tlStart) : null;
}

/**
 * A timeline span [t0, t1) in source seconds, kept inside one run of pieces that play the source continuously.
 * Overlays live in source time, so a span that crosses into a piece taken from elsewhere in the source (story order,
 * a cold open, a J/L cut) would otherwise stretch from its start to wherever that later piece came from and cover
 * everything in between. Returns null when t0 is in a gap.
 */
function toSourceSpan(pieces: Piece[], t0: number, t1: number): [number, number] | null {
  const i = pieces.findIndex((x) => t0 >= x.tlStart - 1e-6 && t0 < x.tlEnd - 1e-9);
  if (i < 0) return null;
  let j = i;
  while (
    j + 1 < pieces.length &&
    t1 > pieces[j].tlEnd + 1e-6 &&
    Math.abs(pieces[j + 1].tlStart - pieces[j].tlEnd) < 0.05 &&
    Math.abs(pieces[j + 1].srcIn - (pieces[j].srcIn + (pieces[j].tlEnd - pieces[j].tlStart))) < 0.05
  ) j++;
  const tEnd = Math.min(t1, pieces[j].tlEnd) - 1e-3;
  const start = pieces[i].srcIn + (t0 - pieces[i].tlStart);
  const end = pieces[j].srcIn + (tEnd - pieces[j].tlStart);
  return end > start ? [start, end] : null;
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
    if (b.detail === a.detail) {
      b.start = a.start;
      b.end = Math.max(a.end, b.end);
      a.end = a.start; // dropped below
    } else a.end = round(Math.max(a.start + 0.25, b.start));
  }
  return kept.filter((o) => o.end > o.start);
}

type PicRun = NonNullable<RenderPlan["clips"][number]["pic"]>[number];

/** The picture runs over cut clip `c` (timeline order): every footage clip that overlaps it, from where it starts,
 * cropped like it. None when the picture is simply `c`'s own footage. Only clips of the same footage count (Era
 * renders one main footage; another camera's clip leaves `c`'s own picture there). */
function pictureOf(c: EtsItem, footage: EtsItem[]): PicRun[] | undefined {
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
    runs.push({ at: round(a - t0), src_in: round(sec(v.source_in) + (a - v0)), ...(crop ? { crop } : {}) });
  }
  runs.sort((x, y) => x.at - y.at);
  const own = runs.length === 1 && runs[0].at === 0 && !runs[0].crop && Math.abs(runs[0].src_in - sec(c.source_in)) < 0.02;
  return runs.length && !own ? runs : undefined;
}

/**
 * An Epoch timeline as an Era render plan: the footage clips in timeline order become the cut; captions and text
 * layers (timeline time) are mapped back to source seconds, which is what Era's plan uses. Clips of the customer's
 * b-roll (`brollAssets`: their Epoch asset ids, in the job's b-roll order) become cutaways ("B-roll <n>"), not cuts.
 */
export function planFromTimeline(tl: EtsTimeline, brollAssets: readonly string[] = []): RenderPlan {
  const tracks = (tl.tracks ?? []).filter((t) => t.enabled !== false);
  // B-roll: a clip of one of the given b-roll assets, or any clip on Epoch's own "broll" track (a revision, where the
  // asset ids aren't passed: those are numbered in the order they first appear).
  const onBrollTrack = new Set(tracks.filter((t) => t.kind === "video" && t.id === "broll").flatMap((t) => t.items ?? []));
  const isBroll = (i: EtsItem) => (Boolean(i.asset_ref) && brollAssets.includes(i.asset_ref!)) || onBrollTrack.has(i);
  const videoItems = tracks
    .filter((t) => t.kind === "video")
    .flatMap((t) => t.items ?? [])
    .filter((i) => i.type === "clip" && i.source_in && i.source_out);
  const brollOrder = [...brollAssets];
  for (const i of videoItems) if (isBroll(i) && i.asset_ref && !brollOrder.includes(i.asset_ref)) brollOrder.push(i.asset_ref);
  const clips = videoItems.filter((i) => !isBroll(i)).sort((a, b) => sec(a.timeline_start) - sec(b.timeline_start));
  // The dialogue on its own track (J/L cuts, speaker switching): the sound's cut is the plan's cut, and the picture
  // clips over each piece of it become that clip's picture runs.
  const dialog = tracks
    .filter((t) => t.kind === "voice" && t.id === "dialog")
    .flatMap((t) => t.items ?? [])
    .filter((i) => i.type === "clip" && i.source_in && i.source_out)
    .sort((a, b) => sec(a.timeline_start) - sec(b.timeline_start));
  const cut = dialog.length ? dialog : clips;
  const pieces: Piece[] = [];
  const planClips: RenderPlan["clips"] = [];
  for (const c of cut) {
    const srcIn = sec(c.source_in), srcOut = sec(c.source_out);
    if (!(srcOut > srcIn)) continue;
    const pic = pictureOf(c, clips);
    planClips.push(pic ? { in: round(srcIn), out: round(srcOut), pic } : { in: round(srcIn), out: round(srcOut) });
    if (typeof c.speed !== "object" && (c.speed ?? 1) === 1) {
      const tlStart = sec(c.timeline_start);
      pieces.push({ tlStart, tlEnd: tlStart + (srcOut - srcIn), srcIn });
    }
  }

  const captions: RenderPlan["captions"] = [];
  for (const item of tracks.filter((t) => t.kind === "captions").flatMap((t) => t.items ?? [])) {
    if (item.type !== "captions" || !item.words?.length) continue;
    const template = TEMPLATE_FOR_PRESET[item.preset ?? ""] ?? "Clean Pop";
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
  for (const item of tracks.filter((t) => t.kind === "text").flatMap((t) => t.items ?? [])) {
    if (item.type !== "text" || !item.text) continue;
    const span = toSourceSpan(pieces, sec(item.timeline_start), sec(item.timeline_start) + sec(item.duration));
    if (!span) continue;
    const [start, end] = span;
    overlays.push({ start: round(start), end: round(end), type: "text", detail: `'${item.text.slice(0, 200).replace(/'/g, "’")}'` });
  }
  // Number call-outs and counters from Epoch's graphics track are drawn as text pops too (its other graphics, the
  // shapes and lines they sit on, are Epoch's own).
  for (const item of tracks.filter((t) => t.kind === "motion_graphics").flatMap((t) => t.items ?? [])) {
    // The pro short-form moves (Epoch's pro_shortform pack): drawn full frame by Era's ProShort templates.
    const pro = typeof item.params?.pro === "string" ? item.params.pro : "";
    if (PRO_MOVES.has(pro)) {
      const words = (Array.isArray(item.params?.words) ? item.params.words : [])
        .filter((w: unknown): w is string => typeof w === "string" && w.trim().length > 0).slice(0, 6);
      const span = toSourceSpan(pieces, sec(item.timeline_start), sec(item.timeline_start) + sec(item.duration));
      if (!span || !words.length) continue;
      const [start, end] = span;
      const quoted = words.map((w: string) => `'${w.slice(0, 60).replace(/'/g, "’")}'`).join(" ");
      overlays.push({ start: round(start), end: round(end), type: "graphic", detail: `[primitive:${pro}] ${quoted}` });
      continue;
    }
    const text = item.kind === "callout" ? (typeof item.params?.text === "string" ? item.params.text.trim() : "") : item.kind === "counter" ? counterText(item.params) : "";
    if (!text) continue;
    const span = toSourceSpan(pieces, sec(item.timeline_start), sec(item.timeline_start) + sec(item.duration));
    if (!span) continue;
    const [start, end] = span;
    overlays.push({ start: round(start), end: round(end), type: "text", detail: `'${text.slice(0, 200).replace(/'/g, "’")}'` });
  }

  // The customer's b-roll: a full-frame cutaway over the cut for as long as the b-roll clip plays (one per moment).
  const cutaways = new Set<string>();
  for (const item of videoItems.filter(isBroll).sort((a, b) => sec(a.timeline_start) - sec(b.timeline_start))) {
    const t0 = sec(item.timeline_start);
    const span = toSourceSpan(pieces, t0, t0 + Math.max(0, sec(item.source_out) - sec(item.source_in)));
    const at = `${round(t0)}`;
    if (!span || cutaways.has(at)) continue;
    const [start, end] = span;
    cutaways.add(at);
    // The customer's own b-roll is fetched from Era by its number; a stock or library cutaway Epoch chose lives in
    // Epoch's storage, so the plan names it on the timeline and the render asks Epoch for a link (epochMediaRef).
    const own = Boolean(item.asset_ref) && brollAssets.includes(item.asset_ref!);
    const ref = !own && item.asset_ref ? epochMediaRef(tl.id, item.asset_ref) : null;
    if (ref) {
      overlays.push({ start: round(start), end: round(end), type: "broll", detail: "Stock cutaway", media: { kind: "video", query: ref } });
      continue;
    }
    const n = Math.max(0, brollOrder.indexOf(item.asset_ref ?? ""));
    overlays.push({ start: round(start), end: round(end), type: "broll", detail: `Cutaway to ${brollLabel(n)}`, media: { kind: "video", query: brollLabel(n) } });
  }
  overlays.sort((a, b) => a.start - b.start);
  const untangled = untangleText(overlays);

  const by = tl.metadata?.created_by === "brain" ? "Epoch's model" : "Epoch's editor";
  return {
    title: tl.title?.slice(0, 300),
    clips: planClips,
    captions: captions.sort((a, b) => a.start - b.start),
    overlays: untangled,
    notes: `Planned by ${by}.${tl.metadata?.notes ? ` ${tl.metadata.notes}` : ""}`,
  };
}
