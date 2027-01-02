/**
 * Rushes 7.3's Style Cloner over Era DNA: a creator's own reference videos, measured in their browser with no AI
 * (how fast they cut, how they are graded, their colours, where their captions sit, how busy their sound is), and
 * what those measures set in the DNA profile: pacing, zooms, transitions, the caption highlight and the first
 * graphics palette. Several references are read together. Nothing is sent anywhere; the creator can change every
 * field afterwards. Pure: the browser measuring is in components/creators/measureReference.ts.
 */
import * as refstyle from "./rushes/edit/refstyle.js";
import type { Dna } from "../dna.ts";

export type FrameStats = { luma: number; lo: number; hi: number; sat: number; warm: number; samples: number[][]; rows: Float32Array };
export type SoundStats = { loud: number; range: number; hits: number; energy: number[]; level: "calm" | "lively" | "loud" };
export type Measures = { name: string; seconds: number; cuts: number[]; frames: FrameStats[]; sound?: SoundStats };
export type Preset = {
  name: string; seconds: number; style: string;
  rhythm: { shots: number; avgShot: number; medianShot: number; perMinute: number };
  grade: { name: string; contrast: number; saturation: number; warmth: number };
  palette: string[]; accent?: string; bg?: string;
  captions: { on: boolean; where?: string; size?: string };
  sound: { level: string; hits: number };
  lines: string[];
};

export const frameStats = refstyle.frameStats as unknown as (rgba: Uint8ClampedArray, w: number, h: number) => FrameStats;
export const soundOf = refstyle.soundOf as unknown as (mono: Float32Array, sr: number) => SoundStats;
/** One reference's style, from its measures (Rushes edit/refstyle.js styleFrom). */
export const presetOf = (m: Measures): Preset => (refstyle.styleFrom as unknown as (m: Measures) => Preset)(m);

const HEX = /^#[0-9a-f]{6}$/i;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const mostOf = <T>(xs: T[]): T | undefined => {
  const n = new Map<T, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};
const up = (hex: string) => hex.toUpperCase();

/** How bright a colour is (0-1), for picking text that reads on it. */
function luma(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/**
 * What the references set in a DNA profile. `presets`: one per reference (presetOf). Returns the changed profile
 * and the lines that say what was measured. Fields the measures cannot tell (caption look, motion types, what to
 * avoid) are left as the creator set them.
 */
export function dnaFromReferences(dna: Dna, presets: Preset[]): { dna: Dna; lines: string[] } {
  if (!presets.length) return { dna, lines: [] };
  const shot = avg(presets.map((p) => p.rhythm.avgShot).filter((x) => x > 0));
  const loud = presets.filter((p) => p.sound.level === "loud").length / presets.length;
  const pacing: Dna["style"]["pacing"] = shot > 0 && shot <= 2.2 ? "punchy" : shot >= 5 ? "calm" : "balanced";
  const zooms: Dna["style"]["zooms"] = pacing === "punchy" ? (loud >= 0.5 ? "dynamic" : "punch") : pacing === "calm" ? "subtle" : "punch";
  // Fast cutting carries itself on cuts; slow, graded pieces lean on dissolve-like moves the DNA calls zoom pushes.
  const transitions: Dna["style"]["transitions"] = pacing === "punchy" ? ["cuts", "whip"] : pacing === "calm" ? ["cuts", "match"] : ["cuts", "zoom"];
  const accent = mostOf(presets.map((p) => p.accent).filter((x): x is string => Boolean(x && HEX.test(x))));
  const bg = mostOf(presets.map((p) => p.bg).filter((x): x is string => Boolean(x && HEX.test(x))));
  const colours = [...new Set(presets.flatMap((p) => p.palette).filter((x) => HEX.test(x)).map(up))];
  const next: Dna = structuredClone(dna);
  next.style = { ...next.style, pacing, zooms, transitions };
  if (accent) next.captions = { ...next.captions, highlight: up(accent) };
  const base = bg ? up(bg) : colours.find((c) => luma(c) < 0.3);
  if (base && accent) {
    const light = colours.find((c) => luma(c) > 0.7) ?? "#FFFFFF";
    const extra = colours.find((c) => c !== base && c !== up(accent) && c !== light) ?? up(accent);
    next.graphics = { ...next.graphics, palettes: { ...next.graphics.palettes, type1: [base, up(accent), light, extra] } };
  }
  const where = mostOf(presets.filter((p) => p.captions.on).map((p) => p.captions.where ?? ""));
  const lines = [
    `Measured from ${presets.length} reference${presets.length === 1 ? "" : "s"}: shots ${shot.toFixed(1)} s on average, so ${pacing} pacing with ${zooms} zooms.`,
    accent ? `Their accent colour ${up(accent)} is the caption highlight${base ? ", and the first graphics palette is built from their colours" : ""}.` : "No strong accent colour stood out.",
    where ? `Their captions sit near the ${where === "center" ? "middle" : where}.` : "",
  ].filter(Boolean);
  const note = `Matched to references: ${lines.join(" ")}`;
  next.notes = (next.notes ? `${next.notes.replace(/\n?Matched to references:[^\n]*/g, "").trim()}\n${note}` : note).trim().slice(0, 1200);
  return { dna: next, lines };
}
