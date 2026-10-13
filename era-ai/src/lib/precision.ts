/**
 * Precision editing: turn a chat request like “keep everything the same, but replace the
 * animation at 00:34 with a cleaner graph” into a locked-range change — exactly one section to
 * change, everything else frozen — and the instruction text that carries it. Pure functions.
 */

export type Scope = { start: number; end: number; from: "message" | "playhead" | "selection" };

/** Seconds of context either side of a single timestamp (“at 00:34” → 00:32–00:36). */
export const POINT_WINDOW = 2;

const round = (t: number) => Math.round(t * 100) / 100;

/** “1:02:03”, “00:34”, “0:34.5”, “34s”, “34 sec”, “34 seconds” → seconds. */
function toSeconds(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  const clock = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/.exec(s);
  if (clock) {
    const [, h, m, sec, frac] = clock;
    if (Number(sec) > 59) return null;
    return (h ? Number(h) * 3600 : 0) + Number(m) * 60 + Number(sec) + (frac ? Number(`0.${frac}`) : 0);
  }
  const secs = /^(\d{1,4}(?:[.,]\d{1,3})?)\s*(?:s|sec|secs|second|seconds)$/.exec(s);
  if (secs) return Number(secs[1].replace(",", "."));
  return null;
}

const STAMP = String.raw`(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?|\d{1,4}(?:[.,]\d{1,3})?\s*(?:s|secs?|seconds?)\b`;
const RANGE = new RegExp(String.raw`(?:from\s+|between\s+)?(${STAMP})\s*(?:-|–|—|to|until|till|and|through)\s*(${STAMP})`, "i");
const POINT = new RegExp(`(${STAMP})`, "gi");

/** Every timestamp the message mentions, in order. */
export function findTimes(message: string): number[] {
  const out: number[] = [];
  for (const m of message.matchAll(POINT)) {
    const t = toSeconds(m[1]);
    if (t !== null) out.push(t);
  }
  return out;
}

/**
 * The section the message is about, clamped to the video. A range (“00:30 to 00:40”) is used as
 * written; a single time becomes a short window around it. Null when the message names no time.
 */
export function scopeFromMessage(message: string, total: number): Scope | null {
  const range = RANGE.exec(message);
  if (range) {
    const a = toSeconds(range[1]);
    const b = toSeconds(range[2]);
    if (a !== null && b !== null && b > a) return clampScope({ start: a, end: b, from: "message" }, total);
  }
  const times = findTimes(message);
  if (!times.length) return null;
  if (times.length >= 2 && times[1] > times[0] && /\b(to|until|till|through|between)\b|[-–—]/.test(message)) {
    return clampScope({ start: times[0], end: times[1], from: "message" }, total);
  }
  return pointScope(times[0], total, "message");
}

export function pointScope(t: number, total: number, from: Scope["from"]): Scope | null {
  return clampScope({ start: t - POINT_WINDOW, end: t + POINT_WINDOW, from }, total);
}

export function clampScope(s: Scope, total: number): Scope | null {
  if (!(total > 0)) return null;
  const start = Math.max(0, Math.min(s.start, total));
  const end = Math.max(0, Math.min(s.end, total));
  if (end - start < 0.2) {
    // A time at (or past) the very end: take the last couple of seconds instead.
    if (s.start >= total - 0.2) return { start: round(Math.max(0, total - POINT_WINDOW * 2)), end: round(total), from: s.from };
    return null;
  }
  return { start: round(start), end: round(end), from: s.from };
}

/** “00:34.5” style label (hours only when needed). */
export function stamp(t: number): string {
  const whole = Math.floor(t + 1e-6);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  const tenth = Math.round((t - whole) * 10);
  const base = `${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return tenth > 0 && tenth < 10 ? `${base}.${tenth}` : base;
}

/** Strip the timestamps out of a request so the scope line and the wording don’t disagree. */
export function requestText(message: string): string {
  return message.replace(/\s+/g, " ").trim();
}

/**
 * The instruction a precision edit sends: one section to change, the rest locked. `source` maps
 * the range to the original file's times when the creator has cut the video in the timeline.
 */
export function precisionInstruction({ request, scope, total, source }: { request: string; scope: Scope; total: number; source?: { start: number; end: number } | null }): string {
  const where = `${stamp(scope.start)}–${stamp(scope.end)}`;
  const original = source && (Math.abs(source.start - scope.start) > 0.05 || Math.abs(source.end - scope.end) > 0.05) ? ` (${stamp(source.start)}–${stamp(source.end)} in the original file)` : "";
  const before = scope.start > 0.05 ? `00:00–${stamp(scope.start)}` : null;
  const after = scope.end < total - 0.05 ? `${stamp(scope.end)}–${stamp(total)}` : null;
  const locked = [before, after].filter(Boolean).join(" and ");
  return [
    `PRECISION EDIT — change only ${where}${original}.`,
    `Request: ${requestText(request)}`,
    locked
      ? `LOCKED: ${locked}. Keep these exactly as they are — same cuts, timing, captions, graphics, colours, music and sound. Do not regenerate, restyle or re-time anything outside ${where}.`
      : "This covers the whole video, so the full edit may change.",
    "Match the surrounding style so the changed section blends in, and keep the total length the same unless the request says otherwise.",
  ].join("\n");
}
