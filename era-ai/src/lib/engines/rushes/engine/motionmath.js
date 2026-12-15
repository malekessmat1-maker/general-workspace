// 6.0: how things move (spec section 3; schema 1.0.0 motionTokens). One place for every curve the engine uses.
//   - Linear (0, 0, 1, 1) is banned for anything a viewer reads as a move (text, cards, the camera). It is allowed
//     only for a progress bar and a steady Ken Burns slide.
//   - The asymmetry rule: things arrive on an ease-out curve and leave on an ease-in curve in half the time.
//   - The 60/30/10 budget: 60% of motion is quiet (decelerating entrances), 30% is secondary (smooth in-outs and
//     settles), 10% at most is accent (overshoot, a bouncy spring). The strong overshoot is capped at 10% of events.
//   - Synthetic motion blur with a 180 degree shutter on slides, whips and pushes; none (0 degrees) on small text
//     (under 60 px), counters, glitches and anything posterized.
export const LINEAR = [0, 0, 1, 1];

/** The nine curves: control points, and their duration in ms (with frames at 30 and 60 fps). */
export const BEZIERS = {
  emphasizedDecelerate: { points: [0.05, 0.7, 0.1, 1.0], ms: [250, 400], role: 'enter', budget: 'primary', label: 'MD3 Emphasized Decelerate' },
  emphasizedAccelerate: { points: [0.3, 0.0, 0.8, 0.15], ms: [150, 200], role: 'exit', budget: 'primary', label: 'MD3 Emphasized Accelerate' },
  easeOutExpo: { points: [0.16, 1.0, 0.3, 1.0], ms: [200, 350], role: 'enter', budget: 'primary', label: 'Snappy ease-out' },
  easeOutCubic: { points: [0.33, 1.0, 0.68, 1.0], ms: [200, 300], role: 'enter', budget: 'primary', label: 'Workhorse UI' },
  easeInOutCubic: { points: [0.65, 0.0, 0.35, 1.0], ms: [400, 800], role: 'move', budget: 'secondary', label: 'Documentary smooth' },
  easeInOutExpo: { points: [0.87, 0.0, 0.13, 1.0], ms: [333, 500], role: 'move', budget: 'secondary', label: 'Whip / crash camera' },
  easeOutBack: { points: [0.175, 0.885, 0.32, 1.275], ms: [200, 300], role: 'enter', budget: 'accent', label: 'Subtle overshoot' },
  easeOutBackStrong: { points: [0.34, 1.56, 0.64, 1.0], ms: [167, 250], role: 'enter', budget: 'accent', cap: 0.1, label: 'Punchy overshoot' },
  easeInBack: { points: [0.36, 0.0, 0.66, -0.56], ms: [200, 250], role: 'exit', budget: 'accent', label: 'Anticipation exit' },
};

/** The five springs (m x'' + c x' + k x = 0, m = 1). */
export const SPRINGS = {
  criticalUI: { k: 250, c: 31.62, m: 1, label: 'Critically damped UI' },
  crispSettle: { k: 200, c: 22.0, m: 1, label: 'Crisp UI settle' },
  captionPop: { k: 300, c: 18.0, m: 1, label: 'Hormozi caption pop' },
  bouncy: { k: 100, c: 10.0, m: 1, label: 'Default bouncy' },
  docDrift: { k: 80, c: 22.0, m: 1, label: 'Documentary overdamped drift' },
};

/** Damping ratio, natural frequency (rad/s) and overshoot (0 to 1) of a spring. */
export function springFacts({ k, c, m = 1 }) {
  const wn = Math.sqrt(k / m), zeta = c / (2 * Math.sqrt(k * m));
  const overshoot = zeta < 1 ? Math.exp((-zeta * Math.PI) / Math.sqrt(1 - zeta * zeta)) : 0;
  return { zeta, wn, overshoot };
}

/** A spring's step response from 0 to 1 at time t (seconds), closed form: x(0) = 0, x'(0) = 0. */
export function springAt(t, { k, c, m = 1 }) {
  if (t <= 0) return 0;
  const { zeta, wn } = springFacts({ k, c, m });
  if (zeta < 1 - 1e-9) {
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * wn * t) * (Math.cos(wd * t) + (zeta * wn / wd) * Math.sin(wd * t));
  }
  if (zeta <= 1 + 1e-9) return 1 - Math.exp(-wn * t) * (1 + wn * t);
  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -wn * (zeta - s), r2 = -wn * (zeta + s);
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}
/** The spring as the engine's spring() takes it: { stiffness, damping, mass }. */
export const springConfig = (name) => { const s = SPRINGS[name] || SPRINGS.crispSettle; return { stiffness: s.k, damping: s.c, mass: s.m }; };

/** A cubic Bézier easing function from its control points (x1, y1, x2, y2), solved for x by Newton then bisection. */
export function cubicBezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = (a) => 3 * a;
  const at = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  if (x1 === y1 && x2 === y2) return (x) => x;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const d = slope(t, x1, x2); if (Math.abs(d) < 1e-6) break; const e = at(t, x1, x2) - x; if (Math.abs(e) < 1e-7) return at(t, y1, y2); t -= e / d; }
    let lo = 0, hi = 1; t = x;
    for (let i = 0; i < 40; i++) { const v = at(t, x1, x2); if (Math.abs(v - x) < 1e-7) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return at(t, y1, y2);
  };
}
const fnMemo = new Map();
/** An easing function by preset name, or from four control points. Linear only when asked for by name. */
export function easing(nameOrPoints) {
  const key = Array.isArray(nameOrPoints) ? nameOrPoints.join(',') : String(nameOrPoints || 'easeOutCubic');
  if (fnMemo.has(key)) return fnMemo.get(key);
  const pts = Array.isArray(nameOrPoints) ? nameOrPoints : key === 'linear' ? LINEAR : (BEZIERS[key] || BEZIERS.easeOutCubic).points;
  const f = cubicBezier(...pts);
  fnMemo.set(key, f);
  return f;
}
export const isLinear = (pts) => Array.isArray(pts) && pts.length === 4 && Math.abs(pts[0] - pts[1]) < 1e-6 && Math.abs(pts[2] - pts[3]) < 1e-6;

/** Minimum-jerk trajectory: x(τ) = x0 + (xf - x0)(10τ³ - 15τ⁴ + 6τ⁵), τ = t / T. */
export function minJerk(x0, xf, t, T) {
  const tau = Math.min(1, Math.max(0, T > 0 ? t / T : 1));
  return x0 + (xf - x0) * (10 * tau ** 3 - 15 * tau ** 4 + 6 * tau ** 5);
}

/**
 * After Effects' Speed and Influence to Bézier control points, for a move from value v1 at t1 to v2 at t2:
 *   v_avg = |v2 - v1| / (t2 - t1), x1 = I_out / 100, y1 = x1 * (S_out / v_avg), x2 = 1 - I_in / 100,
 *   y2 = 1 - (1 - x2) * (S_in / v_avg)
 */
export function aeToBezier({ v1, v2, t1, t2, speedOut = 0, influenceOut = 33.33, speedIn = 0, influenceIn = 33.33 }) {
  const vAvg = Math.abs(v2 - v1) / Math.max(1e-9, t2 - t1);
  const x1 = influenceOut / 100, x2 = 1 - influenceIn / 100;
  const y1 = vAvg > 0 ? x1 * (speedOut / vAvg) : 0, y2 = vAvg > 0 ? 1 - (1 - x2) * (speedIn / vAvg) : 1;
  return [x1, y1, x2, y2].map((v) => Math.round(v * 1e6) / 1e6);
}

/** The asymmetry rule: an exit takes half the entrance's frames, on the accelerating curve. */
export function exitFor(enterFrames, { curve = 'emphasizedAccelerate', ratio = 0.5 } = {}) {
  return { frames: Math.max(2, Math.round(enterFrames * ratio)), curve };
}

/** Frames of a curve at a frame rate: the middle of its range (30 fps gives the spec's frame counts). */
export function framesOf(name, fps = 30) {
  const b = BEZIERS[name];
  if (!b) return Math.round(0.25 * fps);
  return Math.max(1, Math.round(((b.ms[0] + b.ms[1]) / 2 / 1000) * fps));
}

/** The 60/30/10 budget over a list of motion events ({ budget: 'primary'|'secondary'|'accent', curve? }). */
export function motionBudget(events) {
  const n = events.length || 1;
  const by = { primary: 0, secondary: 0, accent: 0 };
  for (const e of events) by[e.budget || (BEZIERS[e.curve] && BEZIERS[e.curve].budget) || 'primary']++;
  const strong = events.filter((e) => e.curve === 'easeOutBackStrong').length;
  return { share: { primary: by.primary / n, secondary: by.secondary / n, accent: by.accent / n }, strongShare: strong / n, ok: by.accent / n <= 0.1 + 1e-9 && strong / n <= 0.1 + 1e-9 };
}

/** Motion blur: the shutter in degrees for a layer. 180 for moves, 0 for small text, counters, glitches, posterized layers. */
export const SHUTTER = { angle: 180, samples: 10, smallTextPx: 60 };
export function shutterFor({ kind = '', sizePx = 0, posterized = false, glitch = false } = {}) {
  if (posterized || glitch || kind === 'stat' || kind === 'counter' || kind === 'meter' || (sizePx > 0 && sizePx < SHUTTER.smallTextPx)) return 0;
  return SHUTTER.angle;
}
/** Frames held for a posterized layer at `fps` drawn inside a `master` frame rate (12 in 24: each held 2 frames). */
export function posterizeFrame(frame, fps, master) {
  if (!(fps > 0) || fps >= master) return frame;
  const hold = master / fps;
  return Math.floor(Math.floor(frame / hold) * hold + 1e-9);
}

// ---- the kit's interpolate: no linear moves unless asked for ----------------------------------------------
import { interpolate as linearInterpolate } from './anim.js';
const OUT = cubicBezier(...BEZIERS.easeOutCubic.points);
const EXIT = cubicBezier(...BEZIERS.emphasizedAccelerate.points);
const BETWEEN = cubicBezier(...BEZIERS.easeInOutCubic.points);
/**
 * interpolate() as the graphics use it. With an `easing`, that easing. With `linear: true` (a progress bar, a
 * steady Ken Burns slide), a straight line. Otherwise never linear: the first stretch of the range eases out (an
 * arrival), the last stretch of a range of several eases in on the accelerating curve (a departure), and any
 * stretch between eases in and out. `exit: true` makes a one-stretch range a departure.
 */
export function interpolate(input, inputRange, outputRange, options) {
  const o = options || {};
  if (o.easing || o.linear) return linearInterpolate(input, inputRange, outputRange, o);
  const n = inputRange.length - 1;
  let i = 0;
  while (i < n - 1 && input > inputRange[i + 1]) i++;
  const curve = n === 1 ? (o.exit ? EXIT : OUT) : i === 0 ? OUT : i === n - 1 ? EXIT : BETWEEN;
  return linearInterpolate(input, [inputRange[i], inputRange[i + 1]], [outputRange[i], outputRange[i + 1]], { ...o, easing: curve });
}

// ---- springs: only the five ---------------------------------------------------------------------------------
import { spring as rawSpring } from './anim.js';
/**
 * The one of the five springs nearest to a config ({ damping, stiffness, mass }): nearest in damping ratio first
 * (how much it overshoots), then in natural frequency (how fast). Every spring the kit draws goes through this.
 */
export function nearestSpring(cfg = {}) {
  const k = Number(cfg.stiffness) || 100, c = Number(cfg.damping) || 10, m = Number(cfg.mass) || 1;
  const z = c / (2 * Math.sqrt(k * m)), w = Math.sqrt(k / m);
  let best = 'bouncy', d = Infinity;
  for (const [name, s] of Object.entries(SPRINGS)) {
    const f = springFacts(s);
    const dist = Math.abs(Math.log(Math.max(1e-3, z) / f.zeta)) + 0.5 * Math.abs(Math.log(w / f.wn));
    if (dist < d) { d = dist; best = name; }
  }
  return best;
}
/** spring() as the kit uses it: the config is snapped to the nearest of the five named springs. */
export function spring(opts = {}) {
  const cfg = opts.config || {};
  return rawSpring({ ...opts, config: { ...springConfig(nearestSpring(cfg)), overshootClamping: !!cfg.overshootClamping } });
}

// ---- camera drift: band-limited Perlin noise ---------------------------------------------------------------
/** Drift and hand-held feel (only when asked for by name): frequency band in Hz, overscan, reach. */
export const DRIFT = {
  subtle: { hz: [1.0, 1.5], overscan: 1.03, reach: 0.006, roll: 0.15 },
  handheld: { hz: [2.0, 3.0], overscan: 1.045, reach: 0.012, roll: 0.45 },
};
const grad = (i, seed) => { let x = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453; x -= Math.floor(x); return x * 2 - 1; };
/** One octave of 1-D Perlin (gradient) noise at x, from -1 to 1 (about), smooth, with no energy far from its rate. */
export function perlin1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const g0 = grad(i, seed), g1 = grad(i + 1, seed);
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return 2 * ((1 - u) * g0 * f + u * g1 * (f - 1));
}
/**
 * The camera's drift at t seconds: { x, y (shares of the frame), rot (degrees), scale (the overscan, so no edge
 * shows) }. `mode` 'subtle' (1.0 to 1.5 Hz) or 'handheld' (2.0 to 3.0 Hz with 103 to 105 % overscan).
 */
export function driftAt(t, mode = 'subtle', seed = 0) {
  const d = DRIFT[mode] || DRIFT.subtle;
  const hz = (d.hz[0] + d.hz[1]) / 2;
  const n = (k) => perlin1(t * hz + k * 17.13, seed + k);
  return { x: d.reach * n(0), y: d.reach * 0.7 * n(1), rot: d.roll * n(2), scale: d.overscan };
}
