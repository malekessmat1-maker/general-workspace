import type {
  CaptionStyle,
  CutTransitionKind,
  RenderCaption,
  RenderCue,
  RenderCutTransition,
  RenderScene,
  RenderSegment,
  RenderSpec,
  RenderZoom,
} from "../../../sandbox/render/src/types.ts";

/**
 * The manual editor's timeline operations, on Era's render spec itself (so what the editor shows is what the
 * renderer draws, and an export is the edited spec). Pure: every operation returns a new spec.
 *
 * The footage track is magnetic, like a phone editor's main track: its pieces sit back to back from 0. Everything
 * else (captions, overlays, sound effects, punch-ins, transitions) lives at output times. Items are "linked" to the
 * footage piece their middle falls in, so they move with it when pieces are reordered, retimed or ripple-deleted.
 *
 * Runs in Node tests (type stripping): erasable types and explicit .ts imports only.
 */

export const MIN_SEG_FRAMES = 3;
export const MIN_ITEM = 0.1;
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const;

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
const clone = <T,>(x: T): T => structuredClone(x);
const speedOf = (s: RenderSegment) => (s.speed && s.speed > 0 ? s.speed : 1);

/** A footage piece's start and end on the output timeline (seconds). */
export function segSpan(spec: RenderSpec, i: number): { start: number; end: number } {
  const s = spec.segments[i];
  return { start: s.startFrame / spec.fps, end: (s.startFrame + s.frames) / spec.fps };
}

/** The piece playing at `t` (the last one at or past the end), or -1 without footage. */
export function segmentAt(spec: RenderSpec, t: number): number {
  if (!spec.segments.length) return -1;
  const f = Math.round(t * spec.fps);
  for (let i = 0; i < spec.segments.length; i++) {
    const s = spec.segments[i];
    if (f >= s.startFrame && f < s.startFrame + s.frames) return i;
  }
  return f < 0 ? 0 : spec.segments.length - 1;
}

/**
 * Puts the footage pieces back to back from frame 0, sets each piece's source out point from its length and speed,
 * sets the video's length, and drops (or clips) anything left past the end. Every operation ends here.
 */
export function normalize(spec: RenderSpec): RenderSpec {
  const out = clone(spec);
  if (out.hasFootage && out.segments.length) {
    let at = 0;
    for (const s of out.segments) {
      s.frames = Math.max(1, Math.round(s.frames));
      s.startFrame = at;
      s.srcIn = r6(Math.max(0, s.srcIn));
      s.srcOut = r6(s.srcIn + (s.frames / out.fps) * speedOf(s));
      at += s.frames;
    }
    out.durationInFrames = Math.max(1, at);
  }
  out.durationInFrames = Math.max(1, Math.round(out.durationInFrames));
  out.duration = r6(out.durationInFrames / out.fps);
  const end = out.duration;
  const clip = <T extends { start: number; end: number }>(xs: T[]) =>
    xs
      .filter((x) => x.start < end - 1e-6 && x.end > x.start)
      .map((x) => ({ ...x, start: r6(Math.max(0, x.start)), end: r6(Math.min(end, x.end)) }))
      .filter((x) => x.end - x.start >= 1 / out.fps)
      .sort((a, b) => a.start - b.start);
  out.captions = clip(out.captions).map((c) => ({
    ...c,
    words: c.words.filter((w) => w.start < c.end && w.end > c.start).map((w) => ({ ...w, start: r6(Math.max(c.start, w.start)), end: r6(Math.min(c.end, w.end)) })),
  }));
  out.scenes = clip(out.scenes);
  out.zooms = clip(out.zooms ?? []);
  if (out.sfx) out.sfx = out.sfx.filter((c) => c.at >= 0 && c.at < end).sort((a, b) => a.at - b.at);
  if (out.transitions) out.transitions = out.transitions.filter((t) => t.at > 0 && t.at < end).sort((a, b) => a.at - b.at);
  return out;
}

// ── Linked items ────────────────────────────────────────────────────────────

type Timed = { start: number; end: number };
type Linked = {
  captions: RenderCaption[];
  scenes: RenderScene[];
  zooms: RenderZoom[];
  sfx: RenderCue[];
  transitions: RenderCutTransition[];
};

function shiftTimed<T extends Timed>(x: T, d: number, scale = 1, origin = 0): T {
  const map = (t: number) => origin + (t - origin) * scale + d;
  const y = { ...x, start: r6(map(x.start)), end: r6(map(x.end)) } as T;
  if ("words" in y && Array.isArray((y as unknown as RenderCaption).words)) {
    (y as unknown as RenderCaption).words = (y as unknown as RenderCaption).words.map((w) => ({ ...w, start: r6(map(w.start)), end: r6(map(w.end)) }));
  }
  return y;
}

/** Splits every non-footage item by the footage piece it belongs to (its middle; a transition: the piece it opens). */
function linkByPiece(spec: RenderSpec): { per: Linked[]; free: Linked } {
  const per: Linked[] = spec.segments.map(() => ({ captions: [], scenes: [], zooms: [], sfx: [], transitions: [] }));
  const free: Linked = { captions: [], scenes: [], zooms: [], sfx: [], transitions: [] };
  const home = (t: number): Linked => {
    if (!spec.segments.length) return free;
    const i = segmentAt(spec, t);
    return i >= 0 ? per[i] : free;
  };
  for (const c of spec.captions) home((c.start + c.end) / 2).captions.push(c);
  for (const s of spec.scenes) home((s.start + s.end) / 2).scenes.push(s);
  for (const z of spec.zooms ?? []) home((z.start + z.end) / 2).zooms.push(z);
  for (const c of spec.sfx ?? []) home(c.at + 0.05).sfx.push(c);
  for (const t of spec.transitions ?? []) home(t.at + 0.5 / spec.fps).transitions.push(t);
  return { per, free };
}

function moveLinked(l: Linked, d: number, scale = 1, origin = 0): Linked {
  const mapT = (t: number) => r6(origin + (t - origin) * scale + d);
  return {
    captions: l.captions.map((c) => shiftTimed(c, d, scale, origin)),
    scenes: l.scenes.map((s) => shiftTimed(s, d, scale, origin)),
    zooms: l.zooms.map((z) => shiftTimed(z, d, scale, origin)),
    sfx: l.sfx.map((c) => ({ ...c, at: mapT(c.at) })),
    transitions: l.transitions.map((t) => ({ ...t, at: mapT(t.at) })),
  };
}

function assemble(spec: RenderSpec, segments: RenderSegment[], groups: Linked[]): RenderSpec {
  const all = groups.reduce<Linked>(
    (a, g) => ({ captions: [...a.captions, ...g.captions], scenes: [...a.scenes, ...g.scenes], zooms: [...a.zooms, ...g.zooms], sfx: [...a.sfx, ...g.sfx], transitions: [...a.transitions, ...g.transitions] }),
    { captions: [], scenes: [], zooms: [], sfx: [], transitions: [] },
  );
  return normalize({ ...spec, segments, captions: all.captions, scenes: all.scenes, zooms: all.zooms, sfx: spec.sfx ? all.sfx : spec.sfx, transitions: all.transitions.length || spec.transitions ? all.transitions : undefined });
}

/**
 * Rebuilds the footage track from a new list of pieces (each with the old index it came from, or null for a new one),
 * moving each old piece's linked items with it (scaled when its length changed, e.g. a new speed).
 */
function relay(spec: RenderSpec, next: { seg: RenderSegment; from: number | null; keepItems?: boolean }[], extra: Linked[] = []): RenderSpec {
  const { per, free } = linkByPiece(spec);
  let at = 0;
  const groups: Linked[] = [free, ...extra];
  const segments: RenderSegment[] = [];
  for (const n of next) {
    const seg = { ...n.seg, startFrame: at };
    segments.push(seg);
    if (n.from !== null && n.keepItems !== false) {
      const old = spec.segments[n.from];
      const oldStart = old.startFrame / spec.fps;
      const scale = old.frames > 0 ? seg.frames / old.frames : 1;
      groups.push(moveLinked(per[n.from], at / spec.fps - oldStart, scale, oldStart));
    }
    at += seg.frames;
  }
  return assemble(spec, segments, groups);
}

// ── Footage track ───────────────────────────────────────────────────────────

/** Splits the piece under `t` at `t` (no-op within MIN_SEG_FRAMES of an edge). Linked items stay where they are. */
export function splitAt(spec: RenderSpec, t: number): RenderSpec {
  const i = segmentAt(spec, t);
  if (i < 0) return spec;
  const s = spec.segments[i];
  const left = Math.round(t * spec.fps) - s.startFrame;
  if (left < MIN_SEG_FRAMES || s.frames - left < MIN_SEG_FRAMES) return spec;
  // A piece's picture runs (J/L cuts, speaker switching) don't survive a hand edit: it shows its own footage again.
  const a: RenderSegment = { ...s, pic: undefined, frames: left };
  const b: RenderSegment = { ...s, pic: undefined, srcIn: r6(s.srcIn + (left / spec.fps) * speedOf(s)), frames: s.frames - left, startFrame: s.startFrame + left };
  const segments = [...spec.segments.slice(0, i), a, b, ...spec.segments.slice(i + 1)];
  return normalize({ ...spec, segments });
}

/**
 * Trims a piece's in or out point by `delta` seconds of output time (positive: the in point later / the out point
 * later). The track closes up behind it (ripple); items linked to later pieces move with them. `maxSrc` caps the out
 * point at the source's length when known.
 */
export function trimSegment(spec: RenderSpec, i: number, edge: "in" | "out", delta: number, maxSrc?: number): RenderSpec {
  const s = spec.segments[i];
  if (!s) return spec;
  const sp = speedOf(s);
  let d = Math.round(delta * spec.fps);
  if (edge === "in") {
    d = Math.max(-Math.floor(s.srcIn * spec.fps / sp), Math.min(d, s.frames - MIN_SEG_FRAMES));
    if (!d) return spec;
    const seg: RenderSegment = { ...s, pic: undefined, srcIn: r6(s.srcIn + (d / spec.fps) * sp), frames: s.frames - d };
    // The piece's own items keep their footage moment: they move back by the trim (those cut off are dropped).
    const { per } = linkByPiece(spec);
    const mine = moveLinked(per[i], -d / spec.fps);
    const next = spec.segments.map((x, j) => (j === i ? { seg, from: null as number | null } : { seg: x, from: j }));
    const shifted = relay(spec, next, [clipLinked(mine, s.startFrame / spec.fps, (s.startFrame + s.frames - d) / spec.fps)]);
    return shifted;
  }
  // Only a real source length caps the out point (a clip whose length isn't known yet, or can't be read, doesn't).
  if (maxSrc !== undefined && Number.isFinite(maxSrc) && maxSrc > 0) d = Math.min(d, Math.floor(((maxSrc - s.srcOut) * spec.fps) / sp));
  d = Math.max(d, MIN_SEG_FRAMES - s.frames);
  if (!d) return spec;
  const seg: RenderSegment = { ...s, pic: undefined, frames: s.frames + d };
  const { per } = linkByPiece(spec);
  const mine = clipLinked(per[i], s.startFrame / spec.fps, (s.startFrame + seg.frames) / spec.fps);
  const next = spec.segments.map((x, j) => (j === i ? { seg, from: null as number | null } : { seg: x, from: j }));
  return relay(spec, next, [mine]);
}

/** Keeps a piece's linked items inside [a, b) (clipping the ones that straddle an edge). */
function clipLinked(l: Linked, a: number, b: number): Linked {
  const inside = <T extends Timed>(x: T) => x.end > a && x.start < b;
  const clamp = <T extends Timed>(x: T): T => ({ ...x, start: Math.max(a, x.start), end: Math.min(b, x.end) });
  return {
    captions: l.captions.filter(inside).map(clamp),
    scenes: l.scenes.filter(inside).map(clamp),
    zooms: l.zooms.filter(inside).map(clamp),
    sfx: l.sfx.filter((c) => c.at >= a - 1 && c.at < b),
    transitions: l.transitions.filter((t) => t.at >= a && t.at < b),
  };
}

/**
 * Deletes a footage piece. `ripple`: its linked items go with it and everything after moves up (the default on a
 * magnetic track). Without ripple the pieces still close up, but every other item keeps its time on the timeline.
 */
export function deleteSegment(spec: RenderSpec, i: number, ripple = true): RenderSpec {
  if (!spec.segments[i] || spec.segments.length <= 1) return spec;
  if (ripple) return relay(spec, spec.segments.flatMap((seg, j) => (j === i ? [] : [{ seg, from: j }])));
  const segments = spec.segments.filter((_, j) => j !== i);
  return normalize({ ...spec, segments });
}

/** Moves piece `from` to position `to` (in the list without it), with its linked items. */
export function moveSegment(spec: RenderSpec, from: number, to: number): RenderSpec {
  const n = spec.segments.length;
  if (from < 0 || from >= n || to < 0 || to >= n || from === to) return spec;
  const order = spec.segments.map((seg, j) => ({ seg, from: j as number | null }));
  const [m] = order.splice(from, 1);
  order.splice(to, 0, m);
  return relay(spec, order);
}

/** Puts a copy of a piece right after piece `after` (its linked items copied too). */
export function insertSegmentCopy(spec: RenderSpec, seg: RenderSegment, after: number, items?: Partial<Linked>): RenderSpec {
  const next = spec.segments.map((s, j) => ({ seg: s, from: j as number | null }));
  next.splice(Math.max(0, Math.min(next.length, after + 1)), 0, { seg: { ...seg }, from: null });
  const start = next.slice(0, after + 1).reduce((a, x) => a + x.seg.frames, 0) / spec.fps;
  const extra: Linked = { captions: [], scenes: [], zooms: [], sfx: [], transitions: [], ...items };
  const placed = moveLinked(extra, start);
  return relay(spec, next, [placed]);
}

/** The items linked to a piece, relative to its start (for copy). */
export function linkedItems(spec: RenderSpec, i: number): Linked {
  const { per } = linkByPiece(spec);
  return moveLinked(per[i] ?? { captions: [], scenes: [], zooms: [], sfx: [], transitions: [] }, -segSpan(spec, i).start);
}

/** Changes a piece's speed: its length changes, and its linked items are retimed with it. */
export function setSpeed(spec: RenderSpec, i: number, speed: number): RenderSpec {
  const s = spec.segments[i];
  if (!s) return spec;
  const sp = Math.min(4, Math.max(0.25, speed));
  const srcLen = (s.frames / spec.fps) * speedOf(s);
  const frames = Math.max(MIN_SEG_FRAMES, Math.round((srcLen / sp) * spec.fps));
  const next = spec.segments.map((x, j) => ({ seg: j === i ? { ...x, pic: undefined, speed: sp === 1 ? undefined : sp, frames } : x, from: j as number | null }));
  return relay(spec, next);
}

/** Sets a piece's punch-in, colour look or sound level. */
export function updateSegment(spec: RenderSpec, i: number, patch: Partial<Pick<RenderSegment, "zoom" | "look" | "volume">>): RenderSpec {
  if (!spec.segments[i]) return spec;
  const segments = spec.segments.map((s, j) => (j === i ? { ...s, ...patch } : s));
  if (patch.zoom !== undefined) segments[i].zoom = Math.min(2.5, Math.max(1, patch.zoom));
  if (patch.volume !== undefined) segments[i].volume = Math.min(2, Math.max(0, patch.volume));
  return normalize({ ...spec, segments });
}

/** The transition at the start of piece i (i ≥ 1), or none. */
export function transitionAtPiece(spec: RenderSpec, i: number): RenderCutTransition | null {
  if (i < 1 || !spec.segments[i]) return null;
  const at = spec.segments[i].startFrame / spec.fps;
  return (spec.transitions ?? []).find((t) => Math.abs(t.at - at) < 0.5 / spec.fps) ?? null;
}

/** Sets (or with null, removes) the transition into piece i. */
export function setTransition(spec: RenderSpec, i: number, kind: CutTransitionKind | null): RenderSpec {
  if (i < 1 || !spec.segments[i]) return spec;
  const at = r6(spec.segments[i].startFrame / spec.fps);
  const rest = (spec.transitions ?? []).filter((t) => Math.abs(t.at - at) >= 0.5 / spec.fps);
  return normalize({ ...spec, transitions: kind ? [...rest, { at, kind }] : rest });
}

/** The video's shape: changes the frame size; footage is reframed to fill it (centre crop, plus each piece's zoom). */
export function setAspect(spec: RenderSpec, aspect: RenderSpec["aspect"]): RenderSpec {
  const size: Record<RenderSpec["aspect"], [number, number]> = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080], "4:5": [1080, 1350] };
  const [width, height] = size[aspect];
  return normalize({ ...spec, aspect, width, height });
}

/** Without footage: the animation's length. */
export function setDuration(spec: RenderSpec, seconds: number): RenderSpec {
  if (spec.hasFootage && spec.segments.length) return spec;
  const frames = Math.max(spec.fps, Math.min(spec.fps * 600, Math.round(seconds * spec.fps)));
  return normalize({ ...spec, durationInFrames: frames });
}

// ── Captions ────────────────────────────────────────────────────────────────

/** Words spread evenly over [start, end] (by length, like the planner does without a transcript). */
export function spreadWords(text: string, start: number, end: number): RenderCaption["words"] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const weights = words.map((w) => Math.max(1, w.length) + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = start;
  return words.map((w, i) => {
    const d = ((end - start) * weights[i]) / total;
    const word = { text: w, start: r6(t), end: r6(i === words.length - 1 ? end : t + d) };
    t += d;
    return word;
  });
}

/** New text for caption i: the words are re-timed across it (kept where the words didn't change). */
export function setCaptionText(spec: RenderSpec, i: number, text: string): RenderSpec {
  const c = spec.captions[i];
  if (!c) return spec;
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!clean) return removeItem(spec, "captions", i);
  const same = clean.split(" ").length === c.words.length && clean.split(" ").every((w, j) => w === c.words[j].text);
  const words = same ? c.words : spreadWords(clean, c.start, c.end);
  return normalize({ ...spec, captions: spec.captions.map((x, j) => (j === i ? { ...x, text: clean, words } : x)) });
}

/** Moves one word's timing inside its caption (neighbours give way; nothing overlaps). */
export function retimeWord(spec: RenderSpec, i: number, w: number, start: number, end: number): RenderSpec {
  const c = spec.captions[i];
  if (!c || !c.words[w]) return spec;
  const min = 1 / spec.fps;
  const lo = w > 0 ? c.words[w - 1].start + min : c.start;
  const hi = w < c.words.length - 1 ? c.words[w + 1].end - min : c.end;
  const s = Math.max(lo, Math.min(start, hi - min));
  const e = Math.max(s + min, Math.min(end, hi));
  const words = c.words.map((x, j) => {
    if (j === w) return { ...x, start: r6(s), end: r6(e) };
    if (j === w - 1) return { ...x, end: r6(Math.min(x.end, s)) };
    if (j === w + 1) return { ...x, start: r6(Math.max(x.start, e)) };
    return x;
  });
  return normalize({ ...spec, captions: spec.captions.map((x, j) => (j === i ? { ...x, words } : x)) });
}

/** One caption's style, or every caption's (i = null). */
export function setCaptionStyle(spec: RenderSpec, i: number | null, style: CaptionStyle): RenderSpec {
  return normalize({ ...spec, captions: spec.captions.map((c, j) => (i === null || j === i ? { ...c, style } : c)) });
}

export function addCaption(spec: RenderSpec, at: number, text: string, style?: CaptionStyle, length = 1.5): RenderSpec {
  const start = Math.max(0, Math.min(at, spec.duration - MIN_ITEM));
  const end = Math.min(spec.duration, start + length);
  const st = style ?? spec.captions[0]?.style ?? "clean_pop";
  const cap: RenderCaption = { start: r6(start), end: r6(end), text: text.trim() || "Text", style: st, words: spreadWords(text.trim() || "Text", start, end) };
  return normalize({ ...spec, captions: [...spec.captions, cap] });
}

// ── Overlays, sounds, any timed item ────────────────────────────────────────

export type ItemKind = "captions" | "scenes" | "zooms" | "sfx" | "transitions";

export function removeItem(spec: RenderSpec, kind: ItemKind, i: number): RenderSpec {
  const next = clone(spec);
  const list = (next[kind] ?? []) as unknown[];
  list.splice(i, 1);
  (next as Record<string, unknown>)[kind] = list;
  return normalize(next);
}

/**
 * Ripple-deletes an overlay item: removes it and the stretch of the whole video under it (footage included), so
 * everything after moves up. A caption or text line said in that stretch is cut out with it.
 */
export function rippleDeleteRange(spec: RenderSpec, start: number, end: number): RenderSpec {
  if (end - start < 1 / spec.fps) return spec;
  if (!spec.hasFootage || !spec.segments.length) return spec;
  let s = splitAt(spec, end);
  s = splitAt(s, start);
  const a = Math.round(start * s.fps);
  const b = Math.round(end * s.fps);
  const keep = s.segments.map((seg, j) => ({ seg, from: j as number | null })).filter(({ seg }) => !(seg.startFrame >= a && seg.startFrame + seg.frames <= b));
  if (!keep.length || keep.length === s.segments.length) return spec;
  return relay(s, keep);
}

/** Moves (and optionally resizes) a timed item: captions, scenes and punch-ins by start/end, sounds and transitions by `at`. */
export function moveItem(spec: RenderSpec, kind: ItemKind, i: number, start: number, end?: number): RenderSpec {
  const next = clone(spec);
  if (kind === "sfx" || kind === "transitions") {
    const list = (kind === "sfx" ? next.sfx : next.transitions) ?? [];
    if (!list[i]) return spec;
    list[i] = { ...list[i], at: r6(Math.max(0, Math.min(start, spec.duration - 1 / spec.fps))) } as never;
    return normalize(next);
  }
  const list = (next[kind] ?? []) as Timed[];
  const x = list[i];
  if (!x) return spec;
  const len = (end ?? start + (x.end - x.start)) - start;
  const s = Math.max(0, Math.min(start, spec.duration - Math.max(MIN_ITEM, Math.min(len, spec.duration))));
  const e = Math.min(spec.duration, s + Math.max(MIN_ITEM, len));
  if (end === undefined) list[i] = shiftTimed(x, s - x.start);
  else {
    // A resize: a caption's words are squeezed or stretched to fit.
    const scale = (e - s) / Math.max(1e-6, x.end - x.start);
    list[i] = shiftTimed(x, s - x.start, scale, x.start);
  }
  return normalize(next);
}

export function updateScene(spec: RenderSpec, i: number, patch: Partial<RenderScene>): RenderSpec {
  if (!spec.scenes[i]) return spec;
  return normalize({ ...spec, scenes: spec.scenes.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
}

export function addScene(spec: RenderSpec, scene: RenderScene): RenderSpec {
  const start = Math.max(0, Math.min(scene.start, spec.duration - MIN_ITEM));
  const end = Math.min(spec.duration, Math.max(start + MIN_ITEM, scene.end));
  return normalize({ ...spec, scenes: [...spec.scenes, { ...scene, start: r6(start), end: r6(end) }] });
}

export function addSfx(spec: RenderSpec, cue: RenderCue): RenderSpec {
  return normalize({ ...spec, sfx: [...(spec.sfx ?? []), { ...cue, at: r6(Math.max(0, cue.at)) }] });
}

export function updateSfx(spec: RenderSpec, i: number, patch: Partial<RenderCue>): RenderSpec {
  if (!spec.sfx?.[i]) return spec;
  const sfx = spec.sfx.map((c, j) => (j === i ? { ...c, ...patch } : c));
  if (patch.gain !== undefined) sfx[i].gain = Math.min(12, Math.max(-24, patch.gain));
  return normalize({ ...spec, sfx });
}

export function setMusicVolume(spec: RenderSpec, volume: number): RenderSpec {
  if (!spec.music) return spec;
  return { ...spec, music: { ...spec.music, volume: Math.min(2, Math.max(0, volume)) } };
}

/** Pastes a copied overlay item at `at` (keeping its length). */
export function pasteItem(spec: RenderSpec, kind: ItemKind, item: unknown, at: number): RenderSpec {
  const next = clone(spec);
  if (kind === "sfx" || kind === "transitions") {
    const x = { ...(item as { at: number }), at: r6(at) };
    if (kind === "sfx") next.sfx = [...(next.sfx ?? []), x as RenderCue];
    else next.transitions = [...(next.transitions ?? []), x as RenderCutTransition];
    return normalize(next);
  }
  const x = item as Timed;
  const placed = shiftTimed(x, at - x.start);
  ((next as Record<string, unknown>)[kind] as Timed[]).push(placed);
  return normalize(next);
}

/** Snaps `t` to the nearest point in `points` within `tolerance` seconds, else returns it. */
export function snap(t: number, points: number[], tolerance: number): number {
  let best = t;
  let dist = tolerance;
  for (const p of points) {
    const d = Math.abs(p - t);
    if (d <= dist) {
      dist = d;
      best = p;
    }
  }
  return best;
}

/** Every edge on the timeline worth snapping to. */
export function snapPoints(spec: RenderSpec, playhead?: number): number[] {
  const pts = [0, spec.duration];
  for (const s of spec.segments) pts.push(s.startFrame / spec.fps, (s.startFrame + s.frames) / spec.fps);
  for (const c of spec.captions) pts.push(c.start, c.end);
  for (const s of spec.scenes) pts.push(s.start, s.end);
  for (const c of spec.sfx ?? []) pts.push(c.at);
  if (playhead !== undefined) pts.push(playhead);
  return pts;
}

export type { Linked };
