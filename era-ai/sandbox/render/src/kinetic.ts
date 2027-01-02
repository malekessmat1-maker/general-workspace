import type { RenderCaption, RenderSpec, RenderWord } from "./types";

/**
 * Kinetic type: captions drawn as placed, moving words instead of a line at the bottom. A huge word behind the
 * speaker, words curving round the head, stacked and boxed words, a line riding a swoosh. This file decides what each
 * beat looks like and where it goes; Kinetic.tsx draws it. Pure arithmetic (no DOM, no fonts), so the renderer can
 * also run it in Node (render.mjs: which beats need the person's matte, which frames look the same).
 * Fractions of the frame unless a name ends in Px. Erasable types only.
 */

export type KineticKind = "behind" | "arc" | "stack" | "swoosh" | "box" | "ladder";
export type Head = { cx: number; cy: number; w: number; h: number };

/** Frames a word takes to arrive, and a beat takes to leave. */
export const IN_FRAMES = 7;
export const OUT_FRAMES = 4;

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/;
const STOP = new Set(("a an the and or but so if of to in on at by for from with as is are was were be been am i i'm im me my we we're our us you you're your he she it it's its they them their this that these those " +
  "do does did done have has had having can could will would should may might must not no just like kind sort of really very much more most what who when where why how which there here then than because about into out up down over " +
  "get got going gonna go let let's okay ok yeah yes well also actually basically one some any all").split(" "));

export const bare = (w: string) => w.replace(/^[^\p{L}\p{N}$€£%]+|[^\p{L}\p{N}%]+$/gu, "");

/** The word a beat is about: numbers first, then the longest word that says something; ties go to the later one. */
export function heroIndex(words: readonly { text: string }[]): number {
  let best = words.length - 1, score = -1;
  words.forEach((w, i) => {
    const t = bare(w.text);
    const s = !t ? -1 : /\d/.test(t) ? 30 + t.length : STOP.has(t.toLowerCase()) ? t.length * 0.1 : Math.min(12, t.length) + (/^\p{Lu}/u.test(t) && i > 0 ? 2 : 0);
    if (s >= score) { score = s; best = i; }
  });
  return best;
}

/** The one head to design around while a beat shows (the median of the biggest face), or null: none, or a group.
 * `top`: the highest that face gets meanwhile (a punch-in lifts it). */
export function headFor(spec: Pick<RenderSpec, "faces">, from: number, to: number): { head: Head | null; count: number; top: number } {
  const t = spec.faces;
  if (!t || !(t.fps > 0) || !t.boxes?.length) return { head: null, count: 0, top: 0 };
  const looks: [number, number, number, number][] = [];
  const counts: number[] = [];
  for (let i = Math.max(0, Math.floor(from * t.fps)); i <= Math.min(t.boxes.length - 1, Math.ceil(to * t.fps)); i++) {
    const seen = t.boxes[i] ?? [];
    counts.push(seen.length);
    const big = [...seen].sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0];
    if (big) looks.push(big);
  }
  if (!looks.length) return { head: null, count: 0, top: 0 };
  const med = (k: (b: [number, number, number, number]) => number) => { const v = looks.map(k).sort((a, b) => a - b); return v[v.length >> 1]; };
  counts.sort((a, b) => a - b);
  return { head: { cx: med((b) => (b[0] + b[2]) / 2), cy: med((b) => (b[1] + b[3]) / 2), w: med((b) => b[2] - b[0]), h: med((b) => b[3] - b[1]) }, count: counts[counts.length >> 1], top: Math.min(...looks.map((b) => b[1])) };
}

/** True when something covers the whole footage during the beat (a cutaway, a full graphic): nobody to stand behind. */
export function covered(spec: Pick<RenderSpec, "scenes" | "hasFootage">, from: number, to: number): boolean {
  return !spec.hasFootage || spec.scenes.some((s) => (s.fullFrame || s.media || s.template) && s.start < to && s.end > from);
}

/** The arc round a head, in pixels: its radius, and whether the whole of it is inside the frame. */
export function arcRound(head: Head, w: number, h: number): { r: number; inside: boolean } {
  const r = Math.max(head.w * w, head.h * h) * 0.86 + Math.min(w, h) * 0.015;
  return { r, inside: head.cx * w - r * 1.08 > w * 0.02 && head.cx * w + r * 1.08 < w * 0.98 };
}

const CYCLE: readonly KineticKind[] = ["behind", "arc", "stack", "box", "ladder", "behind", "swoosh", "stack"];

/** What the beat is drawn as. The order is fixed (the same edit always looks the same), and a look that can't work here gives way. */
export function kineticKind(c: RenderCaption, spec: RenderSpec): KineticKind {
  const n = c.words.length;
  const beat = c.beat ?? 0;
  const kind = CYCLE[beat % CYCLE.length];
  const rtl = ARABIC.test(c.text);
  const { head, count } = headFor(spec, c.start, c.end);
  const hidden = covered(spec, c.start, c.end);
  const hero = bare(c.words[heroIndex(c.words)]?.text ?? "");
  const fits = (k: KineticKind): boolean => {
    switch (k) {
      case "behind": return !hidden && Boolean(head) && hero.length >= 3 && hero.length <= 14 && !STOP.has(hero.toLowerCase());
      // Round the head: one clear head with room above it, a short line, letters that don't join.
      case "arc": return !hidden && !rtl && head !== null && count === 1 && n >= 2 && c.text.length <= 26 && head.cy - head.h * 1.05 > 0.03 && head.h > 0.09 && arcRound(head, spec.width, spec.height).inside;
      case "swoosh": return !rtl && n >= 3 && c.text.length <= 34;
      case "box": return n >= 2 && n <= 5 && hero.length <= 12;
      case "ladder": return n >= 3;
      case "stack": return true;
    }
  };
  if (fits(kind)) return kind;
  const order: KineticKind[] = ["behind", "box", "ladder", "swoosh", "stack"];
  const at = beat % order.length;
  return [...order.slice(at), ...order.slice(0, at)].find((k) => k !== kind && fits(k)) ?? "stack";
}

/** Matte frame index for a "behind" beat now, or -1 when there is none (then the word is drawn in front). */
export function matteIndex(spec: Pick<RenderSpec, "depthMattes">, t: number): number {
  const m = spec.depthMattes;
  if (!m) return -1;
  const k = Math.floor(t * m.fps + 1e-6);
  return m.spans.some(([a, b]) => k >= a && k <= b) ? k : -1;
}

/**
 * Where words beside the speaker go: the widest free column next to the head, or under the chin when neither side has
 * room (a vertical close-up). `x0..x1` and the middle `y`.
 */
export function freeSpot(spec: RenderSpec, head: Head | null, beat: number): { x0: number; x1: number; y: number; align: "left" | "center" | "right" } {
  const l = Math.max(0.04, spec.safe.left), r = 1 - Math.max(0.04, spec.safe.right);
  if (!head) return beat % 2 ? { x0: l, x1: 0.62, y: 0.42, align: "left" } : { x0: 0.38, x1: r, y: 0.42, align: "right" };
  const half = head.w * 0.85;
  const left = head.cx - half - l, right = r - (head.cx + half);
  const need = spec.width > spec.height ? 0.24 : 0.3;
  if (Math.max(left, right) >= need) {
    return left >= right ? { x0: l, x1: head.cx - half, y: Math.min(0.6, head.cy + head.h * 0.2), align: "left" }
      : { x0: head.cx + half, x1: r, y: Math.min(0.6, head.cy + head.h * 0.2), align: "right" };
  }
  return { x0: l, x1: r, y: Math.min(1 - spec.safe.bottom - 0.12, head.cy + head.h * 1.45), align: "center" };
}

/** A key per frame: frames with the same key draw the same picture (frameKeys.ts). */
export function kineticKey(c: RenderCaption, spec: RenderSpec, frame: number, fps: number): string {
  const f0 = Math.round(c.start * fps);
  const now = f0 + frame;
  const until = f0 + Math.max(1, Math.round(c.end * fps) - f0);
  const moving = now >= until - OUT_FRAMES || c.words.some((w) => { const s = Math.round(w.start * fps); return now >= s && now <= s + IN_FRAMES + 4; });
  if (moving) return `m${now}`;
  const said = c.words.filter((w) => Math.round(w.start * fps) <= now).length;
  return `s${said}${kineticKind(c, spec) === "behind" ? `/${matteIndex(spec, now / fps)}` : ""}`;
}

// ── Colour ──

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a: string, b: string, k: number): string {
  const x = hex(a), y = hex(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}
export const DEFAULT_ACCENT = "#FFB219";
export const accentOf = (c: RenderCaption) => (/^#[0-9a-f]{6}$/i.test(c.accent ?? "") ? c.accent! : DEFAULT_ACCENT);

export type { RenderWord };
