import { MAX_CLIPS } from "../epoch/editing.ts";

/**
 * Several main clips in one edit (the takes of one shoot, up to MAX_CLIPS). Pure, so it's tested without a sandbox.
 *
 * The clips are joined end to end, in the creator's order, into one "joined timeline": the transcription sandbox
 * transcribes them as one (every time in the transcript is on that timeline) and records where each clip starts and
 * ends (`transcript.clips`). The planner cuts on the joined timeline like on one video; the renderer and the chat's
 * player map each cut back to its own clip (splitBySource). The first clip is still `media` on the job, so everything
 * that only knows one video keeps working.
 */

export const MAX_MAIN_CLIPS = MAX_CLIPS;

/** Where one clip sits on the joined timeline (seconds). */
export type ClipSpan = { start: number; end: number; name?: string };

/** "mine": the clips play in the order given; "story": the planner picks the order that tells the story best. */
export type ClipOrder = "mine" | "story";

const t2 = (n: number) => n.toFixed(2);
const cleanName = (name: string | undefined) => (name ?? "").replace(/["\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/** The transcript's clip lines (only with two clips or more). clipSpansFromText reads them back. */
export function clipLines(spans: readonly ClipSpan[]): string[] {
  if (spans.length < 2) return [];
  return [
    `Footage: ${spans.length} clips joined end to end, in the order the customer gave; every time below is on this joined timeline.`,
    ...spans.map((s, i) => `Clip ${i + 1}: ${t2(s.start)}–${t2(s.end)} s${cleanName(s.name) ? ` "${cleanName(s.name)}"` : ""}`),
  ];
}

const CLIP_LINE = /^Clip (\d{1,2}): (\d+(?:\.\d+)?)–(\d+(?:\.\d+)?) s/gm;

/** The clips of a transcript's text form (transcriptText), in order; [] for footage that is one video. */
export function clipSpansFromText(text: string | null | undefined): ClipSpan[] {
  if (!text) return [];
  const head = text.slice(0, 20_000);
  const out: ClipSpan[] = [];
  for (const m of head.matchAll(CLIP_LINE)) {
    if (Number(m[1]) !== out.length + 1) break;
    const start = Number(m[2]);
    const end = Number(m[3]);
    if (!(end > start)) break;
    out.push({ start, end });
  }
  return out.length >= 2 && out.length <= MAX_MAIN_CLIPS ? out : [];
}

/** The transcript's segment lines ("[0.00–4.60] This@0.00 is@0.52 …"), with their words as plain text. */
export function segmentsFromText(text: string | null | undefined): { start: number; end: number; text: string }[] {
  if (!text) return [];
  const out: { start: number; end: number; text: string }[] = [];
  for (const m of text.matchAll(/^\[(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)\] (.*)$/gm)) {
    const start = Number(m[1]);
    const end = Number(m[2]);
    if (end > start) out.push({ start, end, text: m[3].replace(/@\d+(?:\.\d+)?/g, "").replace(/\s+/g, " ").trim() });
  }
  return out;
}

/** The instruction for the planner about the clips (an export of several clips). */
export function clipInstruction(spans: readonly ClipSpan[], order: ClipOrder | undefined, type: string): string | null {
  if (spans.length < 2) return null;
  const list = spans.map((s, i) => `clip ${i + 1} (${t2(s.start)}–${t2(s.end)} s)`).join(", ");
  if (type === "revision") {
    return `The footage is ${spans.length} clips joined into one timeline: ${list}. Keep every clip in the edit unless the request says to drop one.`;
  }
  const orderLine =
    order === "mine"
      ? "Keep the customer's order: the \"clips\" entries go clip 1 first, then clip 2, and so on (within one clip, cut as you like)."
      : "Put the clips in the order that tells the story best: open on the strongest hook, and move a clip earlier or later when that reads better.";
  return [
    `MAIN FOOTAGE: ${spans.length} clips of one shoot, joined into one timeline: ${list}.`,
    "Make ONE finished video from all of them. Every clip must appear in \"clips\" (at least its best part); never leave a clip out.",
    "Keep each \"clips\" entry inside one clip's span (a cut never runs across two clips).",
    orderLine,
  ].join(" ");
}

type PlanClip = { in: number; out: number };
type PlanCaption = { start: number; end: number; text: string; template?: string };

const overlap = (c: PlanClip, s: ClipSpan) => Math.max(0, Math.min(c.out, s.end) - Math.max(c.in, s.start));

/** The clip a cut belongs to: the one it overlaps most (its start's clip when it overlaps none). */
export function spanOf(c: PlanClip, spans: readonly ClipSpan[]): number {
  let best = -1;
  let most = 0;
  spans.forEach((s, i) => {
    const o = overlap(c, s);
    if (o > most) {
      most = o;
      best = i;
    }
  });
  if (best >= 0) return best;
  const i = spans.findIndex((s) => c.in < s.end);
  return i < 0 ? spans.length - 1 : i;
}

/** A clip counts as used when the cut keeps at least a second of it (half of it, for a clip under two seconds). */
export function usedClips(clips: readonly PlanClip[], spans: readonly ClipSpan[]): boolean[] {
  return spans.map((s) => {
    const kept = clips.reduce((n, c) => n + overlap(c, s), 0);
    return kept >= Math.min(1, (s.end - s.start) / 2) - 1e-6;
  });
}

/** Longest stretch of a missing clip that Era adds back by itself (the planner picks the real cut). */
const MAX_ADDED_SECONDS = 15;

/** What Era adds for a clip the plan left out: its first lines of speech (up to 15 s), else its first seconds. */
function fillFor(s: ClipSpan, segments: readonly { start: number; end: number; text: string }[]): { clip: PlanClip; lines: { start: number; end: number; text: string }[] } {
  const inside = segments.filter((g) => g.start >= s.start - 0.05 && g.end <= s.end + 0.05);
  if (!inside.length) return { clip: { in: s.start, out: Math.min(s.end, s.start + Math.min(MAX_ADDED_SECONDS, 6)) }, lines: [] };
  const lines: typeof inside = [];
  for (const g of inside) {
    if (lines.length && g.end - inside[0].start > MAX_ADDED_SECONDS) break;
    lines.push(g);
  }
  const a = Math.max(s.start, lines[0].start - 0.15);
  const b = Math.min(s.end, lines[lines.length - 1].end + 0.25);
  return { clip: { in: a, out: Math.max(b, Math.min(s.end, a + 1)) }, lines };
}

export type EnsureResult = { plan: Record<string, unknown>; added: number[]; reordered: boolean };

/**
 * Makes an export plan use every main clip. A clip the planner left out is added back (its first lines, with
 * captions in the plan's caption style when the plan has captions) where it belongs: in the customer's order, or,
 * in story order, just before the first later clip. With the customer's order, the cuts are also put in clip order
 * (a stable sort, so cuts within one clip keep the planner's order).
 */
export function ensureEveryClip(
  plan: Record<string, unknown>,
  spans: readonly ClipSpan[],
  order: ClipOrder | undefined,
  transcriptText?: string | null,
): EnsureResult {
  if (spans.length < 2) return { plan, added: [], reordered: false };
  const raw = Array.isArray(plan.clips) ? (plan.clips as unknown[]) : [];
  const clips: PlanClip[] = raw.filter((c): c is PlanClip => {
    const x = c as Partial<PlanClip> | null;
    return Boolean(x) && typeof x!.in === "number" && typeof x!.out === "number" && Number.isFinite(x!.in) && Number.isFinite(x!.out) && x!.out > x!.in;
  });
  const used = usedClips(clips, spans);
  const added = used.flatMap((u, i) => (u ? [] : [i]));
  const segments = segmentsFromText(transcriptText);
  const captions = Array.isArray(plan.captions) ? [...(plan.captions as PlanCaption[])] : null;
  const template = captions?.find((c) => typeof c?.template === "string")?.template;

  let next = clips.map((c) => ({ ...c }));
  let addedSeconds = 0;
  for (const k of added) {
    const { clip, lines } = fillFor(spans[k], segments);
    addedSeconds += clip.out - clip.in;
    const at = next.findIndex((c) => spanOf(c, spans) > k);
    if (at < 0) next.push(clip);
    else next.splice(at, 0, clip);
    if (captions?.length) for (const l of lines) if (l.text) captions.push({ start: l.start, end: l.end, text: l.text.slice(0, 200), ...(template ? { template } : {}) });
  }

  let reordered = false;
  if (order === "mine") {
    const sorted = next.map((c, i) => ({ c, i, k: spanOf(c, spans) })).sort((x, y) => x.k - y.k || x.i - y.i);
    reordered = sorted.some((s, i) => s.i !== i);
    next = sorted.map((s) => s.c);
  }
  if (!added.length && !reordered) return { plan, added, reordered };

  const out: Record<string, unknown> = { ...plan, clips: next };
  if (captions && added.length) out.captions = captions.sort((a, b) => a.start - b.start);
  if (typeof plan.duration === "number" && added.length) out.duration = Math.round((plan.duration + addedSeconds) * 100) / 100;
  if (added.length) {
    const which = added.map((k) => k + 1).join(", ");
    const note = `Era added clip${added.length === 1 ? "" : "s"} ${which} so every clip you uploaded is in the video.`;
    out.notes = typeof plan.notes === "string" && plan.notes.trim() ? `${plan.notes.trim()} ${note}` : note;
  }
  return { plan: out, added, reordered };
}

/** One piece of the cut on the joined timeline (the render spec's segment, before it's mapped to its clip). */
export type JoinedSegment = { srcIn: number; srcOut: number; frames: number; startFrame: number; zoom: number };

/**
 * The cut mapped back to the clips: each piece gets its clip (`src`, 0-based) and times inside that clip. A piece
 * that runs across a join is split there, so no piece ever reads past the end of its clip.
 */
export function splitBySource<T extends JoinedSegment>(segments: readonly T[], spans: readonly ClipSpan[], fps: number): (T & { src: number })[] {
  if (spans.length < 2) return segments.map((s) => ({ ...s, src: 0 }));
  const bounds = spans.map((s) => Math.round(s.start * fps));
  const clipOfFrame = (f: number) => {
    let k = 0;
    for (let i = 1; i < bounds.length; i++) if (f >= bounds[i]) k = i;
    return k;
  };
  const out: (T & { src: number })[] = [];
  for (const seg of segments) {
    // A sped-up piece (speed ≠ 1) reads more or less source than it fills: split on its source frames, each part
    // filling its share of the output (the last part takes what's left, so the frames still add up).
    const speed = (seg as { speed?: number }).speed ?? 1;
    const inF = Math.round(seg.srcIn * fps);
    const endF = inF + (speed === 1 ? seg.frames : Math.round((seg.srcOut - seg.srcIn) * fps));
    let a = inF;
    let at = seg.startFrame;
    while (a < endF) {
      const k = clipOfFrame(a);
      const b = Math.min(endF, k + 1 < bounds.length ? bounds[k + 1] : endF);
      const local = Math.max(0, a / fps - spans[k].start);
      const frames = speed === 1 ? b - a : b >= endF ? seg.startFrame + seg.frames - at : Math.max(1, Math.round((b - a) / speed));
      if (frames <= 0) break;
      out.push({ ...seg, srcIn: local, srcOut: local + (speed === 1 ? (b - a) / fps : (frames / fps) * speed), frames, startFrame: at, src: k });
      at += frames;
      a = b;
    }
  }
  return out;
}

/**
 * Which stored video a sandbox or the player asked for: `?clip=<n>` (0-based; absent is the first) of the export's
 * main clips. Only the owner's own uploads are ever served (never a reference under uploads/<id>/refs/). Null for
 * anything else.
 */
export function clipKeyFor(
  owner: { user_id: string; key: string },
  input: { media?: { key: string; name?: string }; clips?: { key: string; name?: string }[] } | null,
  param: string | null,
): { key: string; name: string; count: number } | null {
  const list = input?.clips && input.clips.length >= 2 && input.clips[0].key === owner.key ? input.clips : [{ key: owner.key, name: input?.media?.name }];
  const i = param === null || param === "" ? 0 : /^\d{1,2}$/.test(param) ? Number(param) : -1;
  if (i < 0 || i >= list.length) return null;
  const key = list[i].key;
  if (!key.startsWith(`uploads/${owner.user_id}/`) || key.startsWith(`uploads/${owner.user_id}/refs/`)) return null;
  return { key, name: (list[i].name ?? key.split("/").pop() ?? "clip").slice(0, 255), count: list.length };
}
