/**
 * Co-speech gestures (Rushes 7.2, motion/gestures.js, after McNeill): points at "you / this / there", shapes on words
 * like "big / everything / together", beats on stressed words, each in phases prep -> stroke -> hold -> retract with
 * the stroke landing just before the word. Here: the plan per line, the weight of each hand at a moment, and the arm
 * pose (degrees on the VRM humanoid's normalized bones) a weight gives. Pure and seeded.
 */
import { gestureAt as gestureAtJs, planGestures as planGesturesJs } from "../rushes/motion/gestures.js";

export type GestureKind = "deictic" | "iconic" | "metaphoric" | "beat";
export type GestureEvent = { type: GestureKind; hand: "left" | "right"; prep: number; stroke: number; hold: number; retract: number; amp: number; word: string };
type Word = { word: string; t0: number; t1: number; rms?: number };

const plan = planGesturesJs as unknown as (words: Word[], o?: { gain?: number; seed?: number }) => GestureEvent[];
const at = gestureAtJs as unknown as (events: GestureEvent[], t: number) => { e: GestureEvent; k: number; phase: string } | null;

/** The gestures of a line's words (none for an empty line or a gain of 0). */
export const planGestures = (words: readonly Word[], o: { gain?: number; seed?: number } = {}): GestureEvent[] => plan([...words], o);

export type HandWeights = { left: number; right: number; kind: GestureKind | null };
export const NO_GESTURE: HandWeights = { left: 0, right: 0, kind: null };

/** How far each hand is into its gesture at t (0 at rest, about 1 at the stroke). */
export function handsAt(events: readonly GestureEvent[], t: number): HandWeights {
  const g = at([...events], t);
  if (!g) return NO_GESTURE;
  const k = Math.max(0, Math.min(1.2, g.k));
  return g.e.hand === "left" ? { left: k, right: 0, kind: g.e.type } : { left: 0, right: k, kind: g.e.type };
}

export type ArmPose = { upper: [number, number, number]; lower: [number, number, number] };

/** Arms down from the T-pose: the pose every gesture starts and ends on. */
export const ARM_REST: Record<"left" | "right", ArmPose> = {
  left: { upper: [0, 0, -70], lower: [0, -10, 0] },
  right: { upper: [0, 0, 70], lower: [0, 10, 0] },
};

/** How much each kind lifts the arm (z), brings it forward (x) and bends the elbow (y) at full weight. */
const SHAPE: Record<GestureKind, { lift: number; forward: number; bend: number }> = {
  beat: { lift: 12, forward: 30, bend: 70 },
  iconic: { lift: 20, forward: 40, bend: 80 },
  metaphoric: { lift: 18, forward: 35, bend: 75 },
  deictic: { lift: 25, forward: 55, bend: 35 },
};

/** The arm pose for a hand at weight k of a gesture kind (the rest pose at k = 0). */
export function armPose(side: "left" | "right", kind: GestureKind | null, k: number): ArmPose {
  const r = ARM_REST[side];
  if (!kind || k <= 0) return r;
  const s = SHAPE[kind], m = side === "left" ? 1 : -1;
  return {
    upper: [r.upper[0] - s.forward * k, r.upper[1], r.upper[2] + m * s.lift * k],
    lower: [r.lower[0], r.lower[1] - m * s.bend * k, r.lower[2]],
  };
}
