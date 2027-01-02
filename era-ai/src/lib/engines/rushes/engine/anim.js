// Animation maths. Everything here is a pure function of its inputs, so a frame
// always renders the same way no matter which frames were rendered before it.
import { parseColor, mixColors, rgbaString } from './color.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

function bezier(x1, y1, x2, y2) {
  // Cubic bezier easing: solve x(t) = x for t, return y(t).
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-6) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 24; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

function bounceOut(t) {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) { t -= 1.5 / 2.75; return 7.5625 * t * t + 0.75; }
  if (t < 2.5 / 2.75) { t -= 2.25 / 2.75; return 7.5625 * t * t + 0.9375; }
  t -= 2.625 / 2.75;
  return 7.5625 * t * t + 0.984375;
}

export const Easing = {
  linear: (t) => t,
  ease: bezier(0.42, 0, 1, 1),
  quad: (t) => t * t,
  cubic: (t) => t * t * t,
  poly: (n) => (t) => Math.pow(t, n),
  sin: (t) => 1 - Math.cos((t * Math.PI) / 2),
  circle: (t) => 1 - Math.sqrt(1 - t * t),
  exp: (t) => (t === 0 ? 0 : Math.pow(2, 10 * (t - 1))),
  elastic: (bounciness = 1) => {
    const p = bounciness * Math.PI;
    return (t) => 1 - Math.pow(Math.cos((t * Math.PI) / 2), 3) * Math.cos(t * p);
  },
  back: (s = 1.70158) => (t) => t * t * ((s + 1) * t - s),
  bounce: bounceOut,
  bezier,
  in: (e) => e,
  out: (e) => (t) => 1 - e(1 - t),
  inOut: (e) => (t) => (t < 0.5 ? e(t * 2) / 2 : 1 - e((1 - t) * 2) / 2),
};
// Friendly presets that models reach for by name.
Easing.easeIn = Easing.cubic;
Easing.easeOut = Easing.out(Easing.cubic);
Easing.easeInOut = Easing.inOut(Easing.cubic);

function checkRanges(name, inputRange, outputRange) {
  if (!Array.isArray(inputRange) || !Array.isArray(outputRange)) {
    throw new Error(`${name}: inputRange and outputRange must be arrays`);
  }
  if (inputRange.length < 2) throw new Error(`${name}: inputRange needs at least 2 values`);
  if (inputRange.length !== outputRange.length) {
    throw new Error(`${name}: inputRange (${inputRange.length} values) and outputRange (${outputRange.length} values) must be the same length`);
  }
  for (let i = 0; i < inputRange.length; i++) {
    if (typeof inputRange[i] !== 'number' || !isFinite(inputRange[i])) {
      throw new Error(`${name}: inputRange must contain finite numbers, got ${String(inputRange[i])}`);
    }
    if (i > 0 && inputRange[i] <= inputRange[i - 1]) {
      throw new Error(`${name}: inputRange must be strictly increasing, got [${inputRange.join(', ')}]`);
    }
  }
}

function segment(input, inputRange) {
  let i = 1;
  while (i < inputRange.length - 1 && input > inputRange[i]) i++;
  return i - 1;
}

/**
 * Map a value from one range to another. Unlike most libraries this CLAMPS by
 * default, because an unclamped fade is the most common way a render goes wrong.
 * Pass {extrapolateLeft/Right: 'extend'} to opt out.
 */
export function interpolate(input, inputRange, outputRange, options) {
  checkRanges('interpolate', inputRange, outputRange);
  if (typeof input !== 'number' || isNaN(input)) {
    throw new Error(`interpolate: the input must be a number, got ${String(input)}`);
  }
  for (const v of outputRange) {
    if (typeof v !== 'number' || !isFinite(v)) {
      throw new Error(`interpolate: outputRange must contain finite numbers, got ${String(v)}. For colours use interpolateColors().`);
    }
  }
  const o = options || {};
  const both = o.extrapolate;
  const left = o.extrapolateLeft || both || 'clamp';
  const right = o.extrapolateRight || both || 'clamp';
  const i = segment(input, inputRange);
  const inMin = inputRange[i], inMax = inputRange[i + 1];
  const outMin = outputRange[i], outMax = outputRange[i + 1];
  let v = input;
  if (v < inMin) {
    if (left === 'clamp') v = inMin;
    else if (left === 'identity') return input;
  }
  if (v > inMax) {
    if (right === 'clamp') v = inMax;
    else if (right === 'identity') return input;
  }
  let t = (v - inMin) / (inMax - inMin);
  if (o.easing) {
    // Easing only makes sense inside the segment; extended values stay linear.
    if (t >= 0 && t <= 1) t = o.easing(t);
  }
  return outMin + (outMax - outMin) * t;
}

/** Interpolate between CSS colours. Always clamps. Returns an rgba() string. */
export function interpolateColors(input, inputRange, outputRange) {
  checkRanges('interpolateColors', inputRange, outputRange);
  const cols = outputRange.map((c) => {
    const p = parseColor(c);
    if (!p) throw new Error(`interpolateColors: "${String(c)}" is not a colour`);
    return p;
  });
  const i = segment(input, inputRange);
  const t = clamp((input - inputRange[i]) / (inputRange[i + 1] - inputRange[i]), 0, 1);
  return rgbaString(mixColors(cols[i], cols[i + 1], t));
}

const SPRING_DEFAULTS = { damping: 10, mass: 1, stiffness: 100, overshootClamping: false };

function springAt(t, cfg, from, to) {
  // Closed-form damped harmonic oscillator starting at rest at `from`, pulled to `to`.
  if (t <= 0) return from;
  const { damping: c, mass: m, stiffness: k } = cfg;
  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  const x0 = from - to;
  let x;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    x = Math.exp(-zeta * w0 * t) * (x0 * Math.cos(wd * t) + ((zeta * w0 * x0) / wd) * Math.sin(wd * t));
  } else if (zeta === 1) {
    x = Math.exp(-w0 * t) * (x0 + w0 * x0 * t);
  } else {
    const s = Math.sqrt(zeta * zeta - 1);
    const r1 = -w0 * (zeta - s), r2 = -w0 * (zeta + s);
    const A = (-r2 * x0) / (r1 - r2);
    const B = x0 - A;
    x = A * Math.exp(r1 * t) + B * Math.exp(r2 * t);
  }
  let v = to + x;
  if (cfg.overshootClamping) v = to >= from ? Math.min(v, to) : Math.max(v, to);
  return v;
}

/** How many frames a spring takes to settle within `threshold` of its target. */
export function measureSpring({ fps, config, threshold = 0.005 } = {}) {
  if (!(fps > 0)) throw new Error('measureSpring: fps is required');
  const cfg = { ...SPRING_DEFAULTS, ...(config || {}) };
  const maxFrames = Math.ceil(fps * 20);
  let last = 0;
  for (let f = 0; f <= maxFrames; f++) {
    if (Math.abs(springAt(f / fps, cfg, 0, 1) - 1) > threshold) last = f;
  }
  return last + 1;
}

/**
 * A physical spring from `from` to `to`, evaluated at `frame`. Deterministic:
 * the value depends only on the arguments, never on earlier frames.
 */
export function spring(opts) {
  const o = opts || {};
  const { frame, fps } = o;
  if (typeof frame !== 'number' || isNaN(frame)) throw new Error(`spring: "frame" must be a number, got ${String(frame)}`);
  if (!(fps > 0)) throw new Error('spring: "fps" is required (get it from useVideoConfig())');
  const cfg = { ...SPRING_DEFAULTS, ...(o.config || {}) };
  if (!(cfg.mass > 0) || !(cfg.stiffness > 0) || !(cfg.damping > 0)) {
    throw new Error('spring: mass, stiffness and damping must be positive');
  }
  const from = o.from ?? 0, to = o.to ?? 1;
  let f = frame - (o.delay || 0);
  if (o.durationInFrames > 0) {
    const natural = measureSpring({ fps, config: cfg });
    f = (f * natural) / o.durationInFrames;
  }
  if (o.reverse) {
    const natural = o.durationInFrames > 0 ? measureSpring({ fps, config: cfg }) : measureSpring({ fps, config: cfg });
    f = natural - f;
  }
  return springAt(f / fps, cfg, from, to);
}

function hashString(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

function mulberry(a) {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Deterministic random number in [0, 1) for a seed (string or number). Same seed, same value, every frame. */
export function random(seed) {
  if (seed === null || seed === undefined) {
    throw new Error('random(seed): pass a seed (a string or number) so the value is the same on every frame');
  }
  return mulberry(hashString(String(seed)));
}

/** A seeded generator for the engine's own use (it replaces Math.random inside compositions). */
export function seededSequence(seed) {
  let a = hashString(String(seed));
  return () => {
    a = (a + 0x9e3779b9) | 0;
    return mulberry(a);
  };
}
