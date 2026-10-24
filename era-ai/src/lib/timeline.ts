/**
 * Edit decision list for the in-browser timeline. One source video is cut into clips that play
 * back to back (a magnetic timeline: no gaps), plus text overlays on their own track in timeline
 * time. Everything here is pure, so the editor can keep an undo history of plain values.
 */

export type Clip = { id: string; in: number; out: number };
export type TextPosition = "top" | "middle" | "bottom";
export type TextItem = { id: string; text: string; start: number; end: number; position: TextPosition };
export type Edit = { clips: Clip[]; texts: TextItem[] };

/** Shortest clip / text the editor allows, in seconds. */
export const MIN_CLIP = 0.2;
export const MIN_TEXT = 0.3;
export const DEFAULT_TEXT_LENGTH = 2;

let seq = 0;
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

const round = (t: number) => Math.round(t * 1000) / 1000;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function initialEdit(sourceDuration: number): Edit {
  return { clips: [{ id: newId("c"), in: 0, out: round(sourceDuration) }], texts: [] };
}

export const clipLength = (c: Clip) => c.out - c.in;
export const totalDuration = (e: Pick<Edit, "clips">) => round(e.clips.reduce((n, c) => n + clipLength(c), 0));

/** Timeline start of every clip. */
export function clipStarts(clips: readonly Clip[]): number[] {
  const starts: number[] = [];
  let t = 0;
  for (const c of clips) {
    starts.push(round(t));
    t += clipLength(c);
  }
  return starts;
}

/** The clip under timeline time `t` and the matching source time. At the very end, the last frame. */
export function locate(clips: readonly Clip[], t: number): { index: number; source: number } | null {
  if (!clips.length) return null;
  const starts = clipStarts(clips);
  const total = totalDuration({ clips: [...clips] });
  const time = clamp(t, 0, total);
  for (let i = 0; i < clips.length; i++) {
    const end = starts[i] + clipLength(clips[i]);
    if (time < end || i === clips.length - 1) return { index: i, source: round(clamp(clips[i].in + (time - starts[i]), clips[i].in, clips[i].out)) };
  }
  return null;
}

/** Split the clip under `t` in two. No-op when either half would be shorter than MIN_CLIP. */
export function splitAt(edit: Edit, t: number): Edit {
  const hit = locate(edit.clips, t);
  if (!hit) return edit;
  const c = edit.clips[hit.index];
  if (hit.source - c.in < MIN_CLIP || c.out - hit.source < MIN_CLIP) return edit;
  const clips = [...edit.clips];
  clips.splice(hit.index, 1, { id: c.id, in: c.in, out: hit.source }, { id: newId("c"), in: hit.source, out: c.out });
  return { ...edit, clips };
}

/** Keep text overlays inside the (possibly shorter) timeline; drop any left with no room. */
function fitTexts(texts: readonly TextItem[], total: number): TextItem[] {
  return texts
    .filter((x) => x.start <= total - MIN_TEXT)
    .map((x) => ({ ...x, end: round(Math.min(x.end, total)) }));
}

/** Ripple delete: later clips close the gap. The last clip can't be removed. */
export function removeClip(edit: Edit, id: string): Edit {
  if (edit.clips.length <= 1) return edit;
  const clips = edit.clips.filter((c) => c.id !== id);
  if (clips.length === edit.clips.length) return edit;
  return { clips, texts: fitTexts(edit.texts, totalDuration({ clips })) };
}

export function moveClip(edit: Edit, id: string, toIndex: number): Edit {
  const from = edit.clips.findIndex((c) => c.id === id);
  if (from < 0) return edit;
  const to = clamp(Math.round(toIndex), 0, edit.clips.length - 1);
  if (to === from) return edit;
  const clips = [...edit.clips];
  const [c] = clips.splice(from, 1);
  clips.splice(to, 0, c);
  return { ...edit, clips };
}

/** Move a clip's in or out point to `source` seconds of the original video. */
export function trimClip(edit: Edit, id: string, edge: "in" | "out", source: number, sourceDuration: number): Edit {
  const clips = edit.clips.map((c) => {
    if (c.id !== id) return c;
    return edge === "in"
      ? { ...c, in: round(clamp(source, 0, c.out - MIN_CLIP)) }
      : { ...c, out: round(clamp(source, c.in + MIN_CLIP, sourceDuration)) };
  });
  return { clips, texts: fitTexts(edit.texts, totalDuration({ clips })) };
}

export function addText(edit: Edit, at: number, text = "Your text"): { edit: Edit; id: string } {
  const total = totalDuration(edit);
  const length = Math.min(DEFAULT_TEXT_LENGTH, total);
  const start = round(clamp(at, 0, Math.max(0, total - length)));
  const id = newId("t");
  return { edit: { ...edit, texts: [...edit.texts, { id, text, start, end: round(start + length), position: "bottom" }] }, id };
}

export function updateText(edit: Edit, id: string, patch: Partial<Pick<TextItem, "text" | "position">>): Edit {
  return { ...edit, texts: edit.texts.map((x) => (x.id === id ? { ...x, ...patch, text: (patch.text ?? x.text).slice(0, 120) } : x)) };
}

/** Slide a text overlay to start at `start`, keeping its length. */
export function moveText(edit: Edit, id: string, start: number): Edit {
  const total = totalDuration(edit);
  return {
    ...edit,
    texts: edit.texts.map((x) => {
      if (x.id !== id) return x;
      const len = x.end - x.start;
      const s = round(clamp(start, 0, Math.max(0, total - len)));
      return { ...x, start: s, end: round(s + len) };
    }),
  };
}

export function resizeText(edit: Edit, id: string, edge: "start" | "end", t: number): Edit {
  const total = totalDuration(edit);
  return {
    ...edit,
    texts: edit.texts.map((x) => {
      if (x.id !== id) return x;
      return edge === "start" ? { ...x, start: round(clamp(t, 0, x.end - MIN_TEXT)) } : { ...x, end: round(clamp(t, x.start + MIN_TEXT, total)) };
    }),
  };
}

export const removeText = (edit: Edit, id: string): Edit => ({ ...edit, texts: edit.texts.filter((x) => x.id !== id) });

/** Text overlays visible at timeline time `t`. */
export const textsAt = (texts: readonly TextItem[], t: number) => texts.filter((x) => t >= x.start && t < x.end);

/** True when the edit is still the untouched original. */
export function isUntouched(edit: Edit, sourceDuration: number): boolean {
  return edit.texts.length === 0 && edit.clips.length === 1 && edit.clips[0].in <= 0.001 && Math.abs(edit.clips[0].out - sourceDuration) <= 0.001;
}

/** 0:03.2 */
export function formatTime(t: number): string {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest < 10 ? "0" : ""}${rest.toFixed(1)}`;
}

/** Plain-language cut list, for asking VIVI (or an editor) to apply the edit to the source. */
export function toInstructions(edit: Edit, sourceDuration: number, limit = 2000): string {
  const lines = [
    `Re-cut this video exactly to the following edit list (times refer to the current ${formatTime(sourceDuration)} version). Keep only these parts, in this order, and remove everything else:`,
    ...edit.clips.map((c, i) => `${i + 1}. ${formatTime(c.in)} – ${formatTime(c.out)}`),
  ];
  if (edit.texts.length) {
    lines.push("Then add this on-screen text (times refer to the new edit):");
    for (const x of [...edit.texts].sort((a, b) => a.start - b.start)) lines.push(`• “${x.text}” from ${formatTime(x.start)} to ${formatTime(x.end)}, ${x.position} of frame`);
  }
  lines.push("Keep the look, captions, music and sound of the current version.");
  let out = lines.join("\n");
  if (out.length > limit) out = `${out.slice(0, limit - 1)}…`;
  return out;
}

type PlanLike = { clips?: unknown; captions?: unknown };
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * VIVI's plan as an editable cut: its clips (source times) become timeline clips, and its captions
 * (also source times) become text items at the matching timeline time. Null when the plan has no
 * usable clips for this source.
 */
export function editFromPlan(plan: PlanLike | null | undefined, sourceDuration: number): Edit | null {
  if (!plan || !Array.isArray(plan.clips)) return null;
  const clips: Clip[] = [];
  for (const raw of plan.clips as { in?: unknown; out?: unknown }[]) {
    if (!num(raw?.in) || !num(raw?.out)) continue;
    const a = round(clamp(raw.in, 0, sourceDuration));
    const b = round(clamp(raw.out, 0, sourceDuration));
    if (b - a >= MIN_CLIP) clips.push({ id: newId("c"), in: a, out: b });
  }
  if (!clips.length) return null;
  const starts = clipStarts(clips);
  const toTimeline = (s: number) => {
    const i = clips.findIndex((c) => s >= c.in && s < c.out);
    return i < 0 ? null : round(starts[i] + (s - clips[i].in));
  };
  const total = totalDuration({ clips });
  const texts: TextItem[] = [];
  for (const raw of Array.isArray(plan.captions) ? (plan.captions as { start?: unknown; end?: unknown; text?: unknown }[]) : []) {
    if (!num(raw?.start) || !num(raw?.end) || typeof raw.text !== "string" || !raw.text.trim()) continue;
    const start = toTimeline(raw.start);
    if (start === null) continue;
    const end = round(Math.min(total, start + Math.max(MIN_TEXT, raw.end - raw.start)));
    if (end - start >= MIN_TEXT) texts.push({ id: newId("t"), text: raw.text.trim().slice(0, 120), start, end, position: "bottom" });
  }
  return { clips, texts };
}
