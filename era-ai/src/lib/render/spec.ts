import { z } from "zod";
import { engineOn } from "../engines/flags.ts";
import { safeZoneFractions } from "../engines/safezones.ts";
import { oneCaptionLayer } from "../engines/captions.ts";
import { calmZooms } from "../engines/camera.ts";
import { cleanTemplate } from "../engines/kit.ts";
import type {
  CameraMove, CaptionStyle, ColorLook, CutTransitionKind, PicturePart, MotionPrimitive, RenderAspect, RenderCaption, RenderCue, RenderCutTransition, RenderKind, RenderScene, RenderSegment, RenderSpec, RenderWord, RenderZoom, SceneIcon, SceneMediaRequest, TransitionKind, VfxLook,
} from "../../../sandbox/render/src/types.ts";
import { splitBySource, type ClipSpan } from "../claude/clips.ts";
import { EPOCH_MEDIA_PREFIX } from "../epoch/media-ref.ts";
import { launchDuration, parseLaunch } from "./launch.ts";
import { launchMoves } from "../../../sandbox/render/launch-moves.mjs";
import { askedCategories, fallbackSound, isPack, PACKS, SfxPicker, sfxUrl, type Moment } from "./sfx.ts";

/** The customer's own b-roll, by the name the plan gives it ("B-roll 1" … "B-roll 10"). */
const CHOSEN_BROLL = /^B-roll ([1-9]|10)$/;

/**
 * Plan → render spec. Pure and deterministic: the same plan, footage length and transcript always
 * give the same spec, so a render can be repeated exactly.
 *
 * VIVI's plan times are seconds in the SOURCE footage (clips in/out, captions, overlays). The cut is
 * the plan's clips in the plan's order (a hook may open on a later line and repeat it). Everything
 * else is mapped onto the output timeline through the cut: a caption over footage that appears twice
 * shows twice, a caption over a removed pause closes up with it, and anything entirely inside a
 * removed stretch is dropped. Times are snapped to whole frames so the video and audio of every
 * piece have exactly the same length (no drift across dozens of cuts).
 */

export const FPS = 30;
/**
 * Longest output rendered. A render must finish inside one sandbox session (44 minutes, under Hobby's
 * 45-minute cap); at roughly 5–6 minutes of sandbox time per output minute on 4 vCPUs, 8 minutes fits
 * with room to spare. The footage itself may be up to 30 minutes long; it's the cut that is capped.
 */
export const MAX_RENDER_SECONDS = 8 * 60;
const MAX_PLAN_SECONDS = 30 * 60;
/** Pieces shorter than this are merged into a neighbour (they would only flash). */
export const MIN_FRAMES = 2;
const ZOOM_DEFAULT = 1.15;
const ZOOM_MIN = 1.05;
const ZOOM_MAX = 1.5;

export const DIMENSIONS: Record<RenderAspect, { width: number; height: number }> = {
  "9:16": { width: 1080, height: 1920 },
  "16:9": { width: 1920, height: 1080 },
  "1:1": { width: 1080, height: 1080 },
  "4:5": { width: 1080, height: 1350 },
};

/** Caption-safe margins. Vertical follows the style skills: never in the top 12% or bottom 18%. */
export const SAFE_AREAS: Record<RenderAspect, RenderSpec["safe"]> = {
  "9:16": { top: 0.12, bottom: 0.18, left: 0.06, right: 0.06 },
  "16:9": { top: 0.08, bottom: 0.1, left: 0.06, right: 0.06 },
  "1:1": { top: 0.08, bottom: 0.12, left: 0.07, right: 0.07 },
  "4:5": { top: 0.08, bottom: 0.13, left: 0.07, right: 0.07 },
};

/** Vertical output for a named platform keeps clear of that app's own buttons and text (the same insets as Epoch's
 * PLATFORM_SAFE_AREAS): TikTok's action column on the right and description at the bottom, Reels' and Shorts' too. */
export const PLATFORM_SAFE_AREAS: Record<"tiktok" | "reels" | "shorts", RenderSpec["safe"]> = {
  tiktok: { top: 0.12, bottom: 0.2, left: 0.06, right: 0.14 },
  reels: { top: 0.12, bottom: 0.18, left: 0.06, right: 0.1 },
  shorts: { top: 0.12, bottom: 0.18, left: 0.06, right: 0.1 },
};

/** The safe area for an output: per platform for vertical video (TikTok unless the request names Reels or Shorts). */
export function safeAreaFor(aspect: RenderAspect, prompt?: string | null): RenderSpec["safe"] {
  if (aspect !== "9:16") return SAFE_AREAS[aspect];
  const p = prompt ?? "";
  if (/\b(reels?|instagram)\b/i.test(p)) return PLATFORM_SAFE_AREAS.reels;
  if (/\b(youtube\s+shorts?|shorts)\b/i.test(p)) return PLATFORM_SAFE_AREAS.shorts;
  return PLATFORM_SAFE_AREAS.tiktok;
}

export class RenderSpecError extends Error {}

// ── The plan ────────────────────────────────────────────────────────────────

const time = z.number().finite().min(-60).max(MAX_PLAN_SECONDS + 600);
const span = { start: time, end: time };
export const planSchema = z.object({
  title: z.string().max(300).optional(),
  duration: z.number().finite().optional(),
  clips: z.array(z.object({
    in: time,
    out: time,
    // The picture inside this clip when it isn't the clip's own footage (J/L cuts, speaker switching): from `at`
    // seconds into the clip the picture plays from `src_in` (source seconds), cropped by `crop` (fractions cut off
    // the left, top, right and bottom). The sound always stays the clip's own.
    pic: z.array(z.object({
      at: z.number().finite().min(0),
      src_in: z.number().finite().min(0),
      crop: z.tuple([z.number().min(0).max(0.95), z.number().min(0).max(0.95), z.number().min(0).max(0.95), z.number().min(0).max(0.95)]).optional(),
    })).max(200).optional().catch(undefined),
    // Playback speed of this clip (0.25–4; absent: 1): its source plays in (out − in) ÷ speed seconds of output.
    speed: z.number().finite().min(0.25).max(4).optional().catch(undefined),
    // Accents drawn over the cut (the renderer's cut transitions): `at` seconds of source after `in` (0 = the cut into
    // this clip), so they stay on the clip's frames whatever is trimmed around them.
    fx: z.array(z.object({
      at: z.number().finite().min(0),
      kind: z.enum(["flash", "dip_black", "glitch", "film_burn", "whip", "zoom_blur"]),
    })).max(50).optional().catch(undefined),
  })).max(5_000).default([]),
  captions: z.array(z.object({ ...span, text: z.string().max(1_000), template: z.string().max(80).optional() })).max(10_000).default([]),
  overlays: z.array(z.object({
    ...span,
    type: z.string().max(40).default("graphic"),
    detail: z.string().max(4_000).default(""),
    transition: z.enum(["film_burn", "glitch", "whip_pan", "flash", "zoom_punch", "dissolve"]).optional().catch(undefined),
    primitive: z.enum(["chart", "timeline", "ui_card", "terminal", "kinetic_slam", "standard", "word_cards", "node_map", "big_number", "cutout", "stat_pop", "key_phrase"]).optional().catch(undefined),
    cameraMove: z.enum(["crash_zoom", "dolly_in", "dutch_tilt", "handheld", "parallax_3d", "speed_ramp"]).optional().catch(undefined),
    vfx: z.enum(["halation", "chromatic", "anamorphic", "crt_vhs"]).optional().catch(undefined),
    sfx: z.string().trim().max(80).optional().catch(undefined),
    // Real media for a cutaway or graphic. A malformed request is dropped rather than failing the plan.
    media: z.object({ kind: z.enum(["video", "photo", "logo"]), query: z.string().trim().min(1).max(120) }).optional().catch(undefined),
    // One of the 76 motion templates (engines flag "kit"); checked against the catalog when the spec is built.
    template: z.object({ id: z.string().max(60), props: z.record(z.string(), z.unknown()).optional() }).optional().catch(undefined),
  })).max(5_000).default([]),
  // The colour of the key words in kinetic captions (#RRGGBB).
  captionAccent: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().catch(undefined),
  notes: z.string().optional(),
  // The background music's mood ("upbeat electronic"); none, or a malformed one, means no music.
  // (Or a track Era's engine chose for the edit, by its "epoch:<timeline>/<asset>" name: lib/render/epoch-media.ts.)
  music: z.string().trim().min(1).max(120).optional().catch(undefined),
  // A colour look over the whole cut (the renderer's LUT looks); none, or an unknown one, keeps the light grade.
  grade: z.enum(["teal_orange", "moody_documentary", "clean_high_contrast", "vintage_film"]).optional().catch(undefined),
  // The creator's brand colours (their Era DNA): the default palette of the edit's graphics. A malformed one is dropped.
  brand: z
    .object({ bg: z.string().regex(/^#[0-9A-Fa-f]{6}$/), fg: z.string().regex(/^#[0-9A-Fa-f]{6}$/), accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/) })
    .optional()
    .catch(undefined),
  voiceover: z.object({
    text: z.string().trim().min(1).max(5_000),
    voice: z.string().trim().max(60).optional(),
    url: z.string().trim().max(20_000).optional(),
  }).optional().catch(undefined),
  // A launch film (src/lib/render/launch.ts): drawn by the launch templates instead of footage and overlays.
  launch: z.unknown().optional(),
});
export type RenderPlan = z.infer<typeof planSchema>;

/** The plan stored on a job, if it is one that can be rendered. */
export function parsePlan(output: string | null | undefined): { ok: true; plan: RenderPlan } | { ok: false; reason: string } {
  if (!output) return { ok: false, reason: "This message has no plan to render." };
  let raw: unknown;
  try {
    raw = JSON.parse(output);
  } catch {
    return { ok: false, reason: "This plan isn't in a format the renderer can read." };
  }
  if (raw && typeof raw === "object" && "error" in raw) return { ok: false, reason: "VIVI couldn't plan this edit, so there is nothing to render." };
  const parsed = planSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "This plan isn't in a format the renderer can read." };
  return { ok: true, plan: parsed.data };
}

/** The shape chosen for the export: the "Format: 9:16" line the chat and API add to the prompt. */
export function aspectFromPrompt(prompt: string | null | undefined): RenderAspect {
  const all = [...(prompt ?? "").matchAll(/Format:\s*(9:16|16:9|1:1|4:5)\b/g)];
  return (all.at(-1)?.[1] as RenderAspect | undefined) ?? "9:16";
}

export function captionStyle(template: string | undefined, kind: RenderKind): CaptionStyle {
  const key = (template ?? "").toLowerCase().replace(/[^a-z]/g, "");
  const map: Record<string, CaptionStyle> = {
    vublue: "vu_blue", vuyellow: "vu_yellow", vuglow: "vu_glow", cleanpop: "clean_pop", karaoke: "karaoke", minimal: "minimal",
    kinetic: "kinetic", wordpill: "word_pill", cleanblock: "clean_block", highlighter: "highlighter",
    // Words behind the speaker only with the "depth" engine on (the renderer mattes the person out of the cut).
    ...(engineOn("depth") ? { depth: "depth" as const, behindthespeaker: "depth" as const } : {}),
  };
  return map[key] ?? (kind === "caption_only" ? "vu_blue" : "clean_pop");
}

/** "120%" → 1.2; a punch-in without a number gets a gentle 1.15. Clamped to 1.05–1.5. */
export function zoomScale(detail: string): number {
  const m = /(\d{2,3}(?:\.\d+)?)\s*%/.exec(detail);
  const v = m ? Number(m[1]) / 100 : ZOOM_DEFAULT;
  if (!(v > 1)) return ZOOM_DEFAULT;
  return Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v)) * 100) / 100;
}

// ── Frames ──────────────────────────────────────────────────────────────────

const toFrame = (s: number, fps: number) => Math.round(s * fps);

type Piece = { srcInF: number; srcOutF: number; startF: number; zoom: number; speed?: number; k?: number };
/** Output frames a piece fills. */
const pieceFrames = (p: Piece) => outFrames(p.srcOutF - p.srcInF, p.speed);

/** The plan's clips as whole-frame source ranges, in order. Empty or reversed clips are dropped. */
/** A plan clip's picture runs in frames: from `atF` frames into the clip, the picture plays from source frame `srcF`. */
type PicRun = { atF: number; srcF: number; crop?: [number, number, number, number] };

/** A clip in frames: `k` is its index in the plan's clips (set when it has accents), `speed` its playback speed (absent: 1). */
export type ClipFrames = { inF: number; outF: number; pic?: PicRun[]; speed?: number; k?: number };

/** Output frames a run of `srcFrames` source frames fills at `speed`. */
const outFrames = (srcFrames: number, speed = 1) => (speed === 1 ? srcFrames : Math.max(1, Math.round(srcFrames / speed)));

export function clipFrames(clips: RenderPlan["clips"], fps: number, sourceDuration: number | null): ClipFrames[] {
  const maxF = sourceDuration && sourceDuration > 0 ? toFrame(sourceDuration, fps) : Infinity;
  const out: ClipFrames[] = [];
  for (const [k, c] of clips.entries()) {
    const inF = Math.max(0, toFrame(c.in, fps));
    const outF = Math.min(maxF, toFrame(c.out, fps));
    if (outF - inF < MIN_FRAMES) continue;
    const pic = (c.pic ?? [])
      .map((p) => ({ atF: toFrame(p.at, fps), srcF: Math.max(0, Math.min(maxF - 1, toFrame(p.src_in, fps))), crop: p.crop }))
      .filter((p) => p.atF < outF - inF)
      .sort((a, b) => a.atF - b.atF);
    const speed = c.speed && c.speed !== 1 ? c.speed : undefined;
    // (picture runs are for speed 1 only: a sped-up clip plays its own frames)
    // (`k`, the plan clip, only where accents need finding: clipAccents)
    out.push({ inF, outF, ...(c.fx?.length ? { k } : {}), ...(pic.length && !speed ? { pic } : {}), ...(speed ? { speed } : {}) });
  }
  return out;
}

/**
 * The picture runs (`RenderSegment.pic`) of each final piece, from its plan clip's `pic`: `clips` are the cut's
 * clips in output order (their frames partition the output), `segments` the final pieces (after any split by
 * source). With several main clips (`spans`) a run's joined-timeline source frame becomes its clip and local time.
 */
export function pictureParts<T extends RenderSegment>(segments: T[], clips: { inF: number; outF: number; pic?: PicRun[]; speed?: number }[], fps: number, spans: readonly ClipSpan[] | null): T[] {
  if (!clips.some((c) => c.pic?.length)) return segments;
  const starts: number[] = [];
  let at = 0;
  for (const c of clips) { starts.push(at); at += outFrames(c.outF - c.inF, c.speed); }
  const bounds = spans && spans.length >= 2 ? spans.map((s) => Math.round(s.start * fps)) : null;
  const locate = (joinedF: number): { src?: number; srcIn: number; endF: number } => {
    if (!bounds || !spans) return { srcIn: joinedF / fps, endF: Infinity };
    let k = 0;
    for (let i = 1; i < bounds.length; i++) if (joinedF >= bounds[i]) k = i;
    return { src: k, srcIn: Math.max(0, joinedF / fps - spans[k].start), endF: k + 1 < bounds.length ? bounds[k + 1] : Infinity };
  };
  return segments.map((seg) => {
    if ((seg.speed ?? 1) !== 1) return seg;
    let k = 0;
    for (let i = 0; i < starts.length; i++) if (seg.startFrame >= starts[i]) k = i;
    const clip = clips[k];
    if (!clip?.pic?.length) return seg;
    const off0 = seg.startFrame - starts[k];
    const runs = [{ atF: 0, srcF: clip.inF, crop: undefined as PicRun["crop"] }, ...clip.pic].sort((a, b) => a.atF - b.atF);
    const parts: PicturePart[] = [];
    for (let i = 0; i < runs.length; i++) {
      const r = runs[i];
      const rEnd = i + 1 < runs.length ? runs[i + 1].atF : Infinity;
      const a = Math.max(r.atF, off0), b = Math.min(rEnd, off0 + seg.frames);
      let f = a;
      while (f < b) {  // a run that crosses into another main clip is split there
        const where = locate(r.srcF + (f - r.atF));
        const n = Math.min(b - f, where.endF - (r.srcF + (f - r.atF)));
        parts.push({ srcIn: where.srcIn, frames: n, ...(where.src !== undefined ? { src: where.src } : {}), ...(r.crop ? { crop: r.crop } : {}) });
        f += n;
      }
    }
    // the plain case (one run, the piece's own frames, no crop) needs no pic
    const own = parts.length === 1 && !parts[0].crop && Math.abs(parts[0].srcIn - seg.srcIn) < 0.5 / fps && (parts[0].src ?? seg.src) === seg.src;
    return own ? seg : { ...seg, pic: parts };
  });
}

/** A pause longer than this inside talking is dead air; trimming keeps PAUSE_PAD of it on each side. */
export const DEAD_AIR = 0.8;
export const PAUSE_PAD = 0.15;
/** Only clips that are mostly speech are tightened: a quiet demo or a visual moment keeps its pauses. */
export const TALKING = 0.5;

/**
 * Trims dead air from clips that are mostly talking: each pause between words (and before the first or
 * after the last) longer than DEAD_AIR shrinks to PAUSE_PAD either side, splitting the clip. A clip whose
 * words cover less than TALKING of it is left exactly as the plan cut it.
 */
export function tightenClips<C extends { inF: number; outF: number }>(
  clips: C[],
  words: { start: number; end: number }[],
  fps: number,
  /** Seconds: the longest pause kept, and the room kept before and after speech (default DEAD_AIR, PAUSE_PAD both sides). */
  o: { gap?: number; before?: number; after?: number } = {},
): C[] {
  const out: C[] = [];
  const padIn = Math.max(1, toFrame(o.before ?? PAUSE_PAD, fps));
  const padOut = Math.max(1, toFrame(o.after ?? PAUSE_PAD, fps));
  const gap = toFrame(o.gap ?? DEAD_AIR, fps);
  for (const c of clips) {
    const inside = words
      .map((w) => ({ a: Math.max(c.inF, toFrame(w.start, fps)), b: Math.min(c.outF, toFrame(w.end, fps)) }))
      .filter((w) => w.b > w.a)
      .sort((x, y) => x.a - y.a);
    const spoken = inside.reduce((n, w) => n + (w.b - w.a), 0);
    if (!inside.length || spoken < TALKING * (c.outF - c.inF)) {
      out.push(c);
      continue;
    }
    // Spans of speech, with pauses under DEAD_AIR kept inside them.
    const spans: { a: number; b: number }[] = [];
    for (const w of inside) {
      const last = spans[spans.length - 1];
      if (last && w.a - last.b <= gap) last.b = Math.max(last.b, w.b);
      else spans.push({ ...w });
    }
    spans[0].a = spans[0].a - c.inF <= gap ? c.inF : spans[0].a;
    const tail = spans[spans.length - 1];
    tail.b = c.outF - tail.b <= gap ? c.outF : tail.b;
    for (const sp of spans) {
      const inF = Math.max(c.inF, sp.a === c.inF ? sp.a : sp.a - padIn);
      const outF = Math.min(c.outF, sp.b === c.outF ? sp.b : sp.b + padOut);
      if (outF - inF >= MIN_FRAMES) out.push({ ...c, inF, outF });
    }
  }
  return out;
}

/** Rushes' silence rules on word times: a pause over 0.5 s (Rushes cuts from 0.35 s on the waveform; word times are
 * coarser, so half a second), 20 ms of room before the first word, 160 ms after the last. */
export const RUSHES_CUTS = { gap: 0.5, before: 0.02, after: 0.16 } as const;

/** The first word heard within 100 ms: the first clip's head is trimmed to 20 ms before it (Rushes hook onset). */
export function hookOnset<C extends { inF: number; outF: number }>(clips: C[], words: { start: number; end: number }[], fps: number): C[] {
  if (!clips.length) return clips;
  const c = clips[0];
  const first = words.map((w) => toFrame(w.start, fps)).filter((f) => f >= c.inF && f < c.outF).sort((a, b) => a - b)[0];
  if (first == null || first - c.inF <= toFrame(0.1, fps)) return clips;
  const inF = Math.max(c.inF, first - Math.max(1, toFrame(0.02, fps)));
  if (c.outF - inF < MIN_FRAMES) return clips;
  return [{ ...c, inF }, ...clips.slice(1)];
}

/**
 * The cut list: each clip, split where a punch-in starts or ends, each piece at its zoom. Adjacent
 * pieces at the same zoom are joined; slivers under MIN_FRAMES are folded into the previous piece.
 */
export function cutList(clips: { inF: number; outF: number; speed?: number; k?: number }[], zoomsSrc: { startF: number; endF: number; scale: number }[]): Piece[] {
  const pieces: Piece[] = [];
  let startF = 0;
  for (const clip of clips) {
    const cuts = new Set<number>([clip.inF, clip.outF]);
    for (const z of zoomsSrc) {
      if (z.startF > clip.inF && z.startF < clip.outF) cuts.add(z.startF);
      if (z.endF > clip.inF && z.endF < clip.outF) cuts.add(z.endF);
    }
    const points = [...cuts].sort((a, b) => a - b);
    const local: Piece[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const mid = (a + b) / 2;
      const zoom = zoomsSrc.filter((z) => z.startF <= mid && mid < z.endF).reduce((m, z) => Math.max(m, z.scale), 1);
      const prev = local.at(-1);
      if (prev && (prev.zoom === zoom || b - a < MIN_FRAMES)) prev.srcOutF = b;
      else if (!prev && b - a < MIN_FRAMES && points.length > 2) {
        // A sliver at the start of the clip takes the zoom of what follows.
        const nb = points[i + 2];
        const nmid = (b + nb) / 2;
        const nzoom = zoomsSrc.filter((z) => z.startF <= nmid && nmid < z.endF).reduce((m, z) => Math.max(m, z.scale), 1);
        local.push({ srcInF: a, srcOutF: nb, startF: 0, zoom: nzoom });
        i++;
      } else local.push({ srcInF: a, srcOutF: b, startF: 0, zoom });
    }
    for (const p of local) {
      p.startF = startF;
      if (clip.speed && clip.speed !== 1) p.speed = clip.speed;
      if (clip.k !== undefined) p.k = clip.k;
      startF += pieceFrames(p);
      pieces.push(p);
    }
  }
  return pieces;
}

type Occurrence = { startF: number; endF: number; parts: { srcInF: number; srcOutF: number; outF: number; speed?: number }[] };

/**
 * Where a source range appears in the output: one occurrence per place the footage is used
 * (contiguous output pieces are joined, so a range over a removed pause closes up).
 */
export function mapRange(pieces: Piece[], srcStartF: number, srcEndF: number): Occurrence[] {
  const occ: Occurrence[] = [];
  for (const p of pieces) {
    const a = Math.max(srcStartF, p.srcInF);
    const b = Math.min(srcEndF, p.srcOutF);
    if (b <= a) continue;
    const sp = p.speed ?? 1;
    const outA = p.startF + (sp === 1 ? a - p.srcInF : Math.round((a - p.srcInF) / sp));
    const outB = b === p.srcOutF ? p.startF + pieceFrames(p) : p.startF + (sp === 1 ? b - p.srcInF : Math.round((b - p.srcInF) / sp));
    const part = { srcInF: a, srcOutF: b, outF: outA, ...(sp !== 1 ? { speed: sp } : {}) };
    const last = occ.at(-1);
    if (last && last.endF === outA) {
      last.endF = outB;
      last.parts.push(part);
    } else occ.push({ startF: outA, endF: outB, parts: [part] });
  }
  return occ.filter((o) => o.endF - o.startF >= MIN_FRAMES);
}

/** A source frame inside an occurrence → its output frame (a time inside a removed pause moves to what follows). */
function mapPoint(o: Occurrence, srcF: number): number {
  for (const part of o.parts) {
    if (srcF < part.srcInF) return part.outF;
    if (srcF < part.srcOutF) return part.outF + Math.round((srcF - part.srcInF) / (part.speed ?? 1));
  }
  return o.endF;
}

// ── Captions ────────────────────────────────────────────────────────────────

type TranscriptLike = {
  language?: string;
  duration?: number;
  segments?: { words?: { word: string; start: number; end: number }[] }[];
  /** Several main clips joined into one timeline (lib/claude/clips.ts): where each one sits on it. */
  clips?: ClipSpan[];
} | null | undefined;

const splitWords = (text: string) => text.trim().split(/\s+/).filter(Boolean);

/** Word timings: the transcript's own when its words line up with the caption, else spread by length. */
export function captionWords(text: string, occ: Occurrence, srcStartF: number, srcEndF: number, transcriptWords: { start: number; end: number }[], fps: number): RenderWord[] {
  const words = splitWords(text);
  if (!words.length) return [];
  const startF = occ.startF, endF = occ.endF;
  const inRange = transcriptWords.filter((w) => {
    const f = toFrame(w.start, fps);
    return f >= srcStartF && f < srcEndF;
  });
  let starts: number[];
  if (inRange.length === words.length) {
    starts = inRange.map((w) => Math.min(endF - 1, Math.max(startF, mapPoint(occ, toFrame(w.start, fps)))));
    for (let i = 1; i < starts.length; i++) starts[i] = Math.max(starts[i], starts[i - 1]);
  } else {
    const weights = words.map((w) => w.length + 2);
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    starts = weights.map((w) => {
      const s = startF + Math.floor(((endF - startF) * acc) / total);
      acc += w;
      return s;
    });
  }
  return words.map((w, i) => ({ text: w, start: starts[i] / fps, end: (i + 1 < words.length ? Math.max(starts[i + 1], starts[i] + 1) : endF) / fps }));
}

// ── Scenes ──────────────────────────────────────────────────────────────────

/** A quote right after one of these words is a timing cue ("pushes in on 'worth having'"), not on-screen text. */
const CUE = /\b(?:on|as|through|after|before|during|when|until|at|over|under)\s*$/i;

/**
 * Text the plan quotes ('Apple', “70%”) — what appears on screen. Descriptions themselves are never
 * drawn, and quotes used as timing cues ("on 'cinematic' at 15.34") are skipped.
 */
export function quotedKeywords(detail: string, maxWords: number, maxCount = 3): string[] {
  const out: string[] = [];
  const re = /(?:^|[\s(])['‘"“]([^\n]{1,60}?)['’"”](?=[\s,.;:)!?]|$)/g;
  for (const m of detail.matchAll(re)) {
    const quoteAt = m.index + m[0].indexOf(m[0].trimStart().charAt(0));
    if (CUE.test(detail.slice(0, quoteAt))) continue;
    const k = m[1].trim();
    if (!k || splitWords(k).length > maxWords || out.some((x) => x.toLowerCase() === k.toLowerCase())) continue;
    out.push(k);
    if (out.length === maxCount) break;
  }
  return out;
}

const ICONS: [RegExp, SceneIcon][] = [
  [/\b(?:phone|smartphone)\b/i, "phone"],
  [/\bmegaphone\b/i, "megaphone"],
  [/\bheart\b/i, "heart"],
  [/\b(?:price tag|tag|sale)\b/i, "tag"],
  [/\b(?:starburst|burst)/i, "burst"],
  [/\barrows?\b/i, "arrow"],
  [/\bstars?\b/i, "star"],
  [/\b(?:box|product)\b/i, "box"],
];

export function sceneIcons(detail: string): SceneIcon[] {
  return ICONS.flatMap(([re, icon]) => {
    const m = re.exec(detail);
    return m ? [{ icon, at: m.index }] : [];
  }).sort((a, b) => a.at - b.at).slice(0, 3).map((x) => x.icon);
}

const PALETTES: [RegExp, RenderScene["palette"]][] = [
  [/\b(?:clean white|white screen|white background)\b/i, { bg: "#F4F3EF", fg: "#111114", accent: "#2F5BFF" }],
  [/\bred\b/i, { bg: "#170607", fg: "#FFFFFF", accent: "#FF3B30" }],
  [/\byellow\b/i, { bg: "#14120A", fg: "#FFFFFF", accent: "#FFD60A" }],
  [/\bgold\b/i, { bg: "#0B0B0C", fg: "#FFFFFF", accent: "#D9B45A" }],
  [/\b(?:warm|glow|orb)\b/i, { bg: "#170F08", fg: "#FFF6EA", accent: "#FFB347" }],
  [/\b(?:monochrome|black and white)\b/i, { bg: "#101010", fg: "#EEEEEE", accent: "#9A9A9A" }],
  [/\bblue\b/i, { bg: "#070B18", fg: "#FFFFFF", accent: "#2F6BFF" }],
];
const DEFAULT_PALETTE: RenderScene["palette"] = { bg: "#0A0A0F", fg: "#FFFFFF", accent: "#5B7CFF" };

/** The colour the description mentions first, else the creator's brand colours (their DNA), else Era's default. */
export function scenePalette(detail: string, brand?: RenderScene["palette"]): RenderScene["palette"] {
  let best: { at: number; p: RenderScene["palette"] } | null = null;
  for (const [re, p] of PALETTES) {
    const m = re.exec(detail);
    if (m && (!best || m.index < best.at)) best = { at: m.index, p };
  }
  return best?.p ?? brand ?? DEFAULT_PALETTE;
}

// ── Sound design ────────────────────────────────────────────────────────────

/** Closest two effects may sit (seconds), and the most a render gets. */
export const CUE_GAP = 0.35;
export const MAX_CUES = 60;
/** A whoosh swells for this long before the cut it leads into (SWELL in sandbox/render/render.mjs). */
export const WHOOSH_LEAD = 0.18;

/**
 * One effect per scene entry: a whoosh into anything that covers the frame (a section change, a full-frame
 * scene, a cutaway that asked for media), starting just before the cut so it lands on it; a hit under a
 * text pop; a pop under a card. Effects too close to the one before, or past the end, are dropped.
 *
 * With `opts.base` (Epoch's API) and a known pack, each effect is a real recording from Era's SFX library
 * (src/lib/render/sfx.ts): the pack's family for the moment (money lines get a cash register, calls to action a
 * notification), varied and seeded by the edit, placed so the sound's moment lands on the cut. A scene's own `sfx`
 * ask ("record scratch", "riser"…) wins. Without a base the synthesized whoosh/hit/pop play as before.
 */
export function soundCues(
  scenes: RenderScene[],
  duration: number,
  opts: { pack?: string; base?: string; seed?: string } = {},
): RenderCue[] {
  const cues: RenderCue[] = [];
  const pack = isPack(opts.pack) ? PACKS[opts.pack] : opts.base ? PACKS.whoosh_hit : null;
  const picker = pack && opts.base ? new SfxPicker(opts.seed ?? "era", pack.energy) : null;
  let money = 0;
  for (const s of scenes) {
    const covers = s.transition || s.fullFrame || Boolean(s.want ?? s.media);
    const sound: RenderCue["sound"] = s.type === "text" ? "hit" : covers ? "whoosh" : "pop";
    const moment = s.start;
    let cue: RenderCue | null = null;
    if (picker && pack && opts.base) {
      const kind: Moment = s.type === "text" && MONEY.test(s.detail) && money < 2 ? "money"
        : CTA.test(s.detail) ? "cta" : s.type === "text" ? "text" : covers ? "cover" : "card";
      const cats = askedCategories(s.sfx) ?? (s.transitionType === "glitch" ? ["glitch"] : pack[kind]);
      const choice = picker.pick(cats, Math.round(moment * 1000));
      if (choice) {
        if (kind === "money") money++;
        cue = { at: Math.max(0, moment - choice.anchorMs / 1000), sound: fallbackSound(choice.category), url: sfxUrl(opts.base, choice), id: choice.id };
      }
    }
    if (!cue) cue = { at: Math.max(0, sound === "whoosh" ? s.start - WHOOSH_LEAD : s.start), sound };
    cue.at = Math.round(cue.at * 1000) / 1000;
    const last = cues[cues.length - 1];
    if (cue.at > duration - 0.1 || (last && cue.at - last.at < CUE_GAP)) continue;
    cues.push(cue);
    if (cues.length >= MAX_CUES) break;
  }
  return cues;
}

/**
 * A launch film's real recorded effects: one on every move of the picture (launch-moves.mjs) that the score doesn't
 * synthesise itself (typing ticks and logo shimmers stay in the score), picked from the library for the film's style.
 * Without the library (no base) the score's own synthesised sound design plays instead.
 */
export function launchCues(spec: Pick<RenderSpec, "fps" | "duration" | "launch">, base: string | undefined, seed: string): RenderCue[] {
  if (!base || !spec.launch) return [];
  const style = spec.launch.style ?? "product_launch";
  const pack = PACKS[style === "kinetic_reel" ? "whoosh_hit" : style === "keynote" || style === "making_of" ? "ui_pops" : "cinematic_risers"];
  const picker = new SfxPicker(seed, pack.energy);
  const families: Record<string, string[]> = {
    whoosh: pack.cover, impact: style === "keynote" ? ["hit", "impact"] : ["boom", "impact", "braam"], hit: pack.text, pop: pack.card,
    glitch: ["glitch"], riser: ["riser", "reverse_swell"],
  };
  const cues: RenderCue[] = [];
  for (const m of launchMoves(spec)) {
    const cats = families[m.kind];
    if (!cats) continue; // clicks and shimmers stay in the score
    const choice = picker.pick(cats, m.kind === "riser" ? 6_000 : Math.round(m.at * 1000));
    if (!choice) continue;
    const at = Math.round(Math.max(0, m.at - choice.anchorMs / 1000) * 1000) / 1000;
    const last = cues[cues.length - 1];
    if (at > spec.duration - 0.1 || (last && at - last.at < CUE_GAP * 0.6)) continue;
    cues.push({ at, sound: fallbackSound(choice.category), url: sfxUrl(base, choice), id: choice.id });
    if (cues.length >= MAX_CUES) break;
  }
  return cues;
}

/** Text scenes about money get a "ka-ching" (at most two an edit); calls to action a notification. */
const MONEY = /\$\s?\d|\b(?:money|revenue|sales|profit|paid|earn(?:ed|ing)?|income|\d+\s?(?:k|m)\b)/i;
const CTA = /\b(?:subscribe|follow|like and|link in bio|sign up|download)\b/i;

// ── The spec ────────────────────────────────────────────────────────────────

export type SpecInput = {
  plan: RenderPlan;
  kind: RenderKind;
  aspect: RenderAspect;
  hasFootage: boolean;
  /** Length of the footage in seconds when known (the transcript's duration). */
  sourceDuration?: number | null;
  transcript?: TranscriptLike;
  fps?: number;
  /** Whether stock B-roll is explicitly allowed. When false (or when prompt asks for motion graphics without B-roll), stock video/photo media is blocked. */
  brollAllowed?: boolean;
  /** Original prompt text to check for explicit B-roll / motion graphics rules. */
  prompt?: string;
  /** Selected SFX pack ("none" disables synthetic cues). */
  sfxPack?: string;
  /** Epoch's API base URL: when set, effects are real recordings from Era's SFX library (served by Epoch). */
  sfxBase?: string;
};

export function parseTransitionKind(detail: string, explicit?: TransitionKind): TransitionKind | undefined {
  if (explicit) return explicit;
  const tag = /\[transition:(film_burn|glitch|whip_pan|flash|zoom_punch|dissolve)\]/i.exec(detail);
  if (tag) return tag[1].toLowerCase() as TransitionKind;
  return undefined;
}

export function parseMotionPrimitive(detail: string, explicit?: MotionPrimitive): MotionPrimitive | undefined {
  if (explicit) return explicit;
  const tag = /\[primitive:(chart|timeline|ui_card|terminal|kinetic_slam|standard|word_cards|node_map|big_number|cutout|stat_pop|key_phrase)\]/i.exec(detail);
  if (tag) return tag[1].toLowerCase() as MotionPrimitive;
  return undefined;
}

export function parseCameraMove(detail: string, explicit?: CameraMove): CameraMove | undefined {
  if (explicit) return explicit;
  const tag = /\[camera:(crash_zoom|dolly_in|dutch_tilt|handheld|parallax_3d|speed_ramp)\]/i.exec(detail);
  if (tag) return tag[1].toLowerCase() as CameraMove;
  return undefined;
}

export function parseVfxLook(detail: string, explicit?: VfxLook): VfxLook | undefined {
  if (explicit) return explicit;
  const tag = /\[vfx:(halation|chromatic|anamorphic|crt_vhs)\]/i.exec(detail);
  if (tag) return tag[1].toLowerCase() as VfxLook;
  return undefined;
}

/**
 * The clips' accents (`clips[k].fx`) as cut transitions on the output timeline: each lands on the frame its source
 * moment plays at in the final cut (0 = the cut into the clip, i.e. the clip's first piece). One whose moment was
 * trimmed away, or that would sit on the very first or last frame, is left out; two within 4 frames are one.
 */
export function clipAccents(clips: RenderPlan["clips"], pieces: Piece[], fps: number, totalF: number): RenderCutTransition[] {
  const out: RenderCutTransition[] = [];
  for (const [k, c] of clips.entries()) {
    const mine = pieces.filter((p) => p.k === k);
    if (!mine.length) continue;
    for (const fx of c.fx ?? []) {
      let atF: number | null = null;
      if (fx.at <= 0.5 / fps) atF = mine[0].startF;
      else {
        const f = toFrame(c.in + fx.at, fps);
        const p = mine.find((x) => f >= x.srcInF && f < x.srcOutF);
        if (p) atF = p.startF + Math.round((f - p.srcInF) / (p.speed ?? 1));
      }
      if (atF === null || atF <= 0 || atF >= totalF - 1) continue;
      if (out.some((t) => Math.abs(t.at * fps - atF!) < 4)) continue;
      out.push({ at: atF / fps, kind: fx.kind as CutTransitionKind });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export function buildRenderSpec(input: SpecInput): RenderSpec {
  const fps = input.fps ?? FPS;
  const { plan, aspect } = input;
  // A launch film has no footage: it is its scenes, and as long as they are.
  const launchLen = !input.hasFootage && plan.launch ? (plan.duration ?? launchDuration(plan.launch)) : null;
  const launch = launchLen ? parseLaunch(plan.launch, launchLen) : null;
  const kind = launch || (!input.hasFootage && input.kind === "other") ? "full_motion" : input.kind;
  const sourceDuration = input.sourceDuration ?? input.transcript?.duration ?? null;
  if (!input.hasFootage && kind !== "full_motion") throw new RenderSpecError("This edit needs footage to render. Start a new chat with your video attached.");

  const forbidStockBroll =
    input.brollAllowed === false ||
    (input.brollAllowed !== true &&
      typeof input.prompt === "string" &&
      (/b-?roll:\s*no\b|no\s+b-?roll|pure\s+motion\s+graphics|simple\s+motion\s+graphics/i.test(input.prompt) ||
        (/\bmotion\s+graphics?\b/i.test(input.prompt) &&
          !/\bb-?roll:\s*yes\b|\bwith\s+b-?roll\b|\badd\s+b-?roll\b|\bstock\s+(?:video|footage)\b/i.test(input.prompt))));

  let clips = clipFrames(plan.clips, fps, input.hasFootage ? sourceDuration : null);
  if (!clips.length) {
    const len = sourceDuration ?? plan.duration ?? 0;
    if (!(len > 0)) throw new RenderSpecError("The plan has no cuts to render.");
    clips = clipFrames([{ in: 0, out: len }], fps, null);
    if (!clips.length) throw new RenderSpecError("The plan has no cuts to render.");
  }

  // Dead air goes from talking clips (needs the transcript's word timings).
  const spokenWords = (input.transcript?.segments ?? []).flatMap((s) => s.words ?? []);
  // A clip with its own picture runs comes from an editor that already cut the pauses (Epoch): tightening would move
  // the frames the runs point at.
  if (input.hasFootage && spokenWords.length && !clips.some((c) => c.pic)) {
    // Rushes 6.0 cutting (flag "cuts"): pauses over half a second go, keeping 20 ms before speech and 160 ms after it
    // (a final S, T or P is never clipped), and the first word is heard within 100 ms of the start.
    if (engineOn("cuts")) {
      clips = tightenClips(clips, spokenWords, fps, RUSHES_CUTS);
      clips = hookOnset(clips, spokenWords, fps);
    } else clips = tightenClips(clips, spokenWords, fps);
  }

  const zoomOverlays = plan.overlays.filter((o) => o.type.toLowerCase() === "zoom");
  const zoomsSrc = zoomOverlays
    .map((o) => ({ startF: toFrame(o.start, fps), endF: toFrame(o.end, fps), scale: zoomScale(o.detail) }))
    .filter((z) => z.endF - z.startF >= MIN_FRAMES);
  // Rushes' calm camera (off unless ERA_ENGINES has "calm"): fewer, gentler punch-ins.
  if (engineOn("calm")) zoomsSrc.splice(0, zoomsSrc.length, ...calmZooms(zoomsSrc, fps, clips));
  const pieces = cutList(clips, input.hasFootage ? zoomsSrc : []);
  const totalF = pieces.reduce((n, p) => n + pieceFrames(p), 0);
  if (totalF < fps / 2) throw new RenderSpecError("The cut is shorter than half a second, so there is nothing to render.");
  if (totalF > MAX_RENDER_SECONDS * fps) throw new RenderSpecError(`The cut is longer than ${MAX_RENDER_SECONDS / 60} minutes, the longest video Era renders for now. Ask VIVI for a shorter cut.`);

  // A sped-up piece reads exactly frames ÷ fps × speed of source (the renderer's rule), so its end is set from that.
  const joined: RenderSegment[] = pieces.map((p) => {
    const frames = pieceFrames(p);
    return p.speed
      ? { srcIn: p.srcInF / fps, srcOut: p.srcInF / fps + (frames / fps) * p.speed, frames, startFrame: p.startF, zoom: p.zoom, speed: p.speed }
      : { srcIn: p.srcInF / fps, srcOut: p.srcOutF / fps, frames, startFrame: p.startF, zoom: p.zoom };
  });
  // Several main clips: the plan cut the joined timeline; each piece is read from its own clip.
  const sourceClips = input.hasFootage && (input.transcript?.clips?.length ?? 0) >= 2 ? input.transcript!.clips! : null;
  const segments: RenderSegment[] = pictureParts(sourceClips ? splitBySource(joined, sourceClips, fps) : joined, clips, fps, sourceClips);

  // Captions, in output order; one never runs into the next.
  const words = (input.transcript?.segments ?? []).flatMap((s) => s.words ?? []);
  const captions: RenderCaption[] = [];
  for (const c of plan.captions) {
    const text = c.text.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const a = toFrame(c.start, fps), b = toFrame(c.end, fps);
    for (const o of mapRange(pieces, a, b)) {
      captions.push({ start: o.startF / fps, end: o.endF / fps, text, style: captionStyle(c.template, kind), words: captionWords(text, o, a, b, words, fps) });
    }
  }
  captions.sort((x, y) => x.start - y.start || x.end - y.end);
  for (let i = 0; i < captions.length - 1; i++) {
    const next = captions[i + 1];
    if (captions[i].end > next.start) {
      captions[i].end = next.start;
      captions[i].words = captions[i].words.map((w) => ({ ...w, start: Math.min(w.start, next.start), end: Math.min(w.end, next.start) }));
    }
  }
  const visibleCaptions = captions.filter((c) => Math.round((c.end - c.start) * fps) >= MIN_FRAMES);
  // Kinetic captions: each is a beat with its place in the order (which picks its look) and the key words' colour.
  const accent = plan.captionAccent ?? plan.brand?.accent;
  visibleCaptions.filter((c) => c.style === "kinetic").forEach((c, beat) => Object.assign(c, { beat, ...(accent ? { accent } : {}) }));

  // Scenes: motion graphics, text pops and cutaways. Caption-only edits keep only the text pops.
  const scenes: RenderScene[] = [];
  for (const o of launch ? [] : plan.overlays) {
    const t = o.type.toLowerCase();
    if (t === "zoom") continue;
    const rawType: RenderScene["type"] = t === "text" ? "text" : t === "broll" || t === "b-roll" ? "broll" : "graphic";
    const rawMedia: SceneMediaRequest | undefined = rawType !== "text" && o.media ? o.media : undefined;
    // Footage chosen for this edit: the customer's own b-roll ("B-roll 2"), or a cutaway Era's engine picked and
    // checked against the words ("epoch:…"). Neither is a stock search, so the stock rules below don't apply to it.
    const chosen = rawType === "broll" && rawMedia?.kind === "video" && (CHOSEN_BROLL.test(rawMedia.query) || rawMedia.query.startsWith(EPOCH_MEDIA_PREFIX));
    // Caption-only edits keep their text pops and the cutaways chosen for them; other graphics are left out.
    if (kind === "caption_only" && rawType !== "text" && !chosen) continue;
    const proMove = /\[primitive:(word_cards|node_map|big_number|cutout)\]/i.test(o.detail) || ["word_cards", "node_map", "big_number", "cutout"].includes(o.primitive ?? "");
    const keywords = quotedKeywords(o.detail, rawType === "text" || proMove ? 6 : 3, proMove ? 5 : 3);
    if (rawType === "text" && !keywords.length) continue; // a description, not on-screen text
    // Strip stock video/photo media when B-roll is not allowed (e.g. pure motion graphics requests). Brand logos are still allowed.
    const want: SceneMediaRequest | undefined =
      forbidStockBroll && rawMedia && rawMedia.kind !== "logo" && !chosen ? undefined : rawMedia;
    const type: RenderScene["type"] = forbidStockBroll && rawType === "broll" && !want ? "graphic" : rawType;
    // A scene whose media is found is drawn full frame by the renderer whatever this says (a cutaway); without it, this decides.
    const transitionType = parseTransitionKind(o.detail, o.transition);
    const primitive = parseMotionPrimitive(o.detail, o.primitive);
    // The pro short-form moves (word cards, idea map, counting figure, cut-out) always cover the frame.
    const pro = primitive === "word_cards" || primitive === "node_map" || primitive === "big_number" || primitive === "cutout";
    const fullFrame = pro || (type !== "text" && (kind === "full_motion" || !input.hasFootage));
    const cameraMove = parseCameraMove(o.detail, o.cameraMove);
    const vfx = parseVfxLook(o.detail, o.vfx);
    // A motion template the planner chose (flag kit): drawn full frame by the kit, ignoring the rest of the overlay's look.
    const template = engineOn("kit") && rawType !== "text" && o.template ? cleanTemplate(o.template) : null;
    const isTrans = Boolean(transitionType) || /section change|transition|whip|glitch|wipe|film[ _-]?burn|flash[ _-]?cut|zoom[ _-]?punch|dissolve/i.test(o.detail);
    for (const occ of mapRange(pieces, toFrame(o.start, fps), toFrame(o.end, fps))) {
      scenes.push({
        start: occ.startF / fps, end: occ.endF / fps, type: template ? "graphic" : type, keywords, icons: sceneIcons(o.detail), palette: scenePalette(o.detail, plan.brand),
        transition: isTrans, fullFrame: fullFrame || Boolean(template), detail: o.detail.slice(0, 500),
        ...(template ? { template } : {}),
        ...(transitionType ? { transitionType } : {}),
        ...(primitive ? { primitive } : {}),
        ...(cameraMove ? { cameraMove } : {}),
        ...(vfx ? { vfx } : {}),
        ...(o.sfx ? { sfx: o.sfx } : {}),
        ...(want && !template ? { want } : {}),
      });
    }
  }
  scenes.sort((x, y) => x.start - y.start || Number(x.fullFrame === false) - Number(y.fullFrame === false));
  if (engineOn("arrange")) scenes.splice(0, scenes.length, ...oneCaptionLayer(scenes, visibleCaptions).scenes);

  const zooms: RenderZoom[] = zoomsSrc.flatMap((z) => mapRange(pieces, z.startF, z.endF).map((o) => ({ start: o.startF / fps, end: o.endF / fps, scale: z.scale })));
  const transitions = launch ? [] : clipAccents(plan.clips, pieces, fps, totalF);

  const { width, height } = DIMENSIONS[aspect];
  // A launch film: real recorded effects on its moves (the score adds the rest, sandbox/render/launch-audio.mjs).
  const sfxCues = input.sfxPack === "none" ? [] : launch
    ? launchCues({ fps, duration: totalF / fps, launch }, input.sfxBase, `${plan.title ?? ""}:${totalF}`)
    : soundCues(scenes, totalF / fps, {
    pack: input.sfxPack, base: input.sfxBase, seed: `${plan.title ?? ""}:${totalF}:${scenes.length}`,
  });
  return {
    version: 1,
    title: (plan.title ?? "Era edit").slice(0, 120),
    kind,
    aspect,
    width,
    height,
    fps,
    durationInFrames: totalF,
    duration: totalF / fps,
    hasFootage: input.hasFootage,
    ...(sourceClips ? { sources: sourceClips.length } : {}),
    segments,
    captions: visibleCaptions,
    scenes,
    zooms,
    sfx: sfxCues,
    // A launch film's score is written by the renderer on the film's own beat grid (sandbox/render/launch-audio.mjs).
    ...(launch ? { music: { query: plan.music ?? "launch score", url: "launch:score", credit: "Original score by Era AI" } } : plan.music ? { music: { query: plan.music } } : {}),
    ...(plan.voiceover ? { voiceover: plan.voiceover } : {}),
    ...(transitions.length ? { transitions } : {}),
    ...(plan.grade && !launch ? { grade: { look: plan.grade as ColorLook } } : {}),
    safe: engineOn("safezones")
      ? safeZoneFractions({ aspect, width, height, prompt: input.prompt, language: input.transcript?.language ?? null, floor: safeAreaFor(aspect, input.prompt) })
      : safeAreaFor(aspect, input.prompt),
    language: input.transcript?.language ?? null,
    ...(engineOn("arrange") ? { clearCaptions: true } : {}),
    ...(engineOn("faces") && input.hasFootage ? { avoidFaces: true } : {}),
    ...(launch ? { launch: { ...launch, scenes: launch.scenes.filter((sc) => sc.start < totalF / fps) } } : {}),
  };
}
