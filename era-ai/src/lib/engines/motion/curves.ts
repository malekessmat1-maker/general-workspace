/**
 * How things move (Rushes 6.0, engine/motionmath.js): the nine named Bézier curves, the five springs and the rules
 * around them, on Era's side.
 *   - Linear is for progress bars and steady slides only, never for text, cards or the camera.
 *   - Things arrive on an ease-out and leave on an ease-in in about half the time (exitFor).
 *   - 60 % of motion is quiet, 30 % secondary, at most 10 % accent; the strong overshoot at most 10 % (motionBudget).
 * Remotion takes these as Easing.bezier(...curvePoints(name)) and spring({ config: springConfig(name) }).
 * Pure: no server-only import.
 */
import * as M from "../rushes/engine/motionmath.js";

export type CurveName =
  | "emphasizedDecelerate" | "emphasizedAccelerate" | "easeOutExpo" | "easeOutCubic" | "easeInOutCubic"
  | "easeInOutExpo" | "easeOutBack" | "easeOutBackStrong" | "easeInBack";
export type SpringName = "criticalUI" | "crispSettle" | "captionPop" | "bouncy" | "docDrift";
export type Points = [number, number, number, number];
export type Curve = { points: Points; ms: [number, number]; role: "enter" | "exit" | "move"; budget: "primary" | "secondary" | "accent"; cap?: number; label: string };
export type MotionEvent = { curve?: string; budget?: "primary" | "secondary" | "accent" };
export type Budget = { share: { primary: number; secondary: number; accent: number }; strongShare: number; ok: boolean };

const R = M as unknown as {
  LINEAR: Points;
  BEZIERS: Record<CurveName, Curve>;
  SPRINGS: Record<SpringName, { k: number; c: number; m: number; label: string }>;
  springConfig: (name: string) => { stiffness: number; damping: number; mass: number };
  springFacts: (s: { k: number; c: number; m?: number }) => { zeta: number; wn: number; overshoot: number };
  easing: (nameOrPoints: string | Points) => (t: number) => number;
  isLinear: (pts: unknown) => boolean;
  framesOf: (name: string, fps?: number) => number;
  exitFor: (enterFrames: number, o?: { curve?: string; ratio?: number }) => { frames: number; curve: string };
  motionBudget: (events: readonly MotionEvent[]) => Budget;
};

export const LINEAR: Points = R.LINEAR;
export const CURVES: Readonly<Record<CurveName, Curve>> = R.BEZIERS;
export const CURVE_NAMES = Object.keys(R.BEZIERS) as CurveName[];
export const SPRING_NAMES = Object.keys(R.SPRINGS) as SpringName[];

/** A curve's four control points; an unknown name gives the workhorse ease-out. */
export const curvePoints = (name: string): Points => (CURVES[name as CurveName] ?? CURVES.easeOutCubic).points;
/** A spring as Remotion's config; an unknown name gives the crisp settle. */
export const springConfig = (name: string): { stiffness: number; damping: number; mass: number } => R.springConfig(name);
/** Damping ratio, natural frequency and overshoot (0 to 1) of a named spring. */
export const springFacts = (name: SpringName) => R.springFacts(R.SPRINGS[name]);
/** An easing function t in [0, 1] -> progress, from a curve name or four points. */
export const easing = (nameOrPoints: string | Points): ((t: number) => number) => R.easing(nameOrPoints);
/** True for the straight line (allowed only for progress bars and steady slides). */
export const isLinear = (pts: unknown): boolean => R.isLinear(pts);
/** A curve's usual length in frames at this frame rate. */
export const framesOf = (name: string, fps = 30): number => R.framesOf(name, fps);
/** How a thing that arrived in enterFrames should leave: about half as long, on an ease-in. */
export const exitFor = (enterFrames: number, o?: { curve?: string; ratio?: number }) => R.exitFor(enterFrames, o);
/** The 60/30/10 check over a list of motion events. */
export const motionBudget = (events: readonly MotionEvent[]): Budget => R.motionBudget(events);
