/**
 * Rushes 7.3's Visual Critic, over Era's finished renders: the moments of the video worth looking at, how they are
 * packed into a few contact sheets, and what the planner is asked. The customer starts it from a finished render
 * ("Check the video"); it goes to the planner as an ordinary revision with the sheets as frames, so it costs what a
 * revision costs and its result is a new plan on the timeline (Undo brings the old one back). Pure.
 */
import type { RenderSpec } from "../../../sandbox/render/src/types.ts";

/** At most this many frames are looked at, packed `PER_SHEET` to a sheet (the planner takes up to 24 pictures). */
export const MAX_FRAMES = 16;
export const PER_SHEET = 4;

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The moments to look at, in seconds, in order (Rushes review/plan.js ranks them the same way): the first frame,
 * just after each cut, the middle of each graphic, then evenly through what is left. Never two within half a second.
 */
export function criticTimes(spec: Pick<RenderSpec, "duration" | "fps" | "segments" | "scenes">, max = MAX_FRAMES): number[] {
  const end = Math.max(0, spec.duration - 1 / spec.fps);
  const want: { t: number; rank: number }[] = [{ t: 0.1, rank: 0 }];
  for (const s of spec.segments.slice(1)) want.push({ t: s.startFrame / spec.fps + 0.2, rank: 2 });
  for (const sc of spec.scenes) want.push({ t: (sc.start + sc.end) / 2, rank: 1 });
  const steps = Math.max(1, Math.ceil(spec.duration / 2));
  for (let i = 1; i < steps; i++) want.push({ t: (i * spec.duration) / steps, rank: 3 });
  const kept: number[] = [];
  for (const w of want.sort((a, b) => a.rank - b.rank)) {
    const t = Math.min(end, Math.max(0, w.t));
    if (kept.length >= max) break;
    if (kept.every((k) => Math.abs(k - t) >= 0.5)) kept.push(r2(t));
  }
  return kept.sort((a, b) => a - b);
}

/** mm:ss.s, as the sheets label their frames. */
export function stamp(t: number): string {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
}

/** How a sheet lays out its frames: columns and rows for `n` frames of a video of this shape. */
export function sheetGrid(n: number, width: number, height: number): { cols: number; rows: number } {
  const tall = height > width * 1.2;
  const cols = tall ? Math.min(n, 4) : Math.min(n, 2);
  return { cols, rows: Math.ceil(n / cols) };
}

const shape = (w: number, h: number) => (h > w * 1.2 ? "tall (9:16)" : w > h * 1.2 ? "wide (16:9)" : "square");

/** What the planner is asked with the sheets (Rushes review/prompt.js criticTurns, in Era's revision terms). */
export function criticPrompt(spec: Pick<RenderSpec, "duration" | "width" | "height" | "scenes" | "captions">, times: number[], sheets: number, brief = ""): string {
  return [
    `Check the finished render of this edit, as a last pair of eyes. The ${sheets === 1 ? "picture is a contact sheet" : `${sheets} pictures are contact sheets`} of ${times.length} of its frames, in order, each labelled with its time (${times.map(stamp).join(", ")}).`,
    `Video: ${shape(spec.width, spec.height)}, ${stamp(spec.duration)} long, ${spec.scenes.length} graphics or cutaways, ${spec.captions.length} captions.${brief ? ` It is about: ${brief.replace(/\s+/g, " ").slice(0, 200)}` : ""}`,
    "Look for what a viewer would notice:",
    "- B-roll or a picture that does not show what is being said, or is ugly or confusing.",
    "- A graphic or caption that is cluttered, hard to read, badly timed, or covers the speaker's face.",
    "- A face cut off by the frame; a long stretch where the picture never changes.",
    "Change only what is clearly wrong and keep everything else exactly as it is. If it all looks right, return the plan unchanged.",
    "In the plan's notes, say in one sentence what you changed and why (or that nothing needed changing).",
  ].join("\n");
}
