import { Easing, interpolate } from 'remotion';

// ── Brand (from https://power-studio.vercel.app CSS variables, Nov 2026) ──
export const BRAND = {
  ink: '#0b0b0d',
  ink2: '#17171b',
  crimson: '#e31737',
  crimsonSoft: '#ff4d63',
  burgundy: '#690e22',
  stone: '#8b8a87',
  warm: '#a8a49d',
  mist: '#efeff0',
  paper: '#f7f7f7',
};
export const FONT = {
  serif: '"Instrument Serif", Georgia, serif', // editorial serif (OFL)
  type: '"Courier Prime", "Courier New", monospace', // typewriter (OFL)
  sans: '"Geist Sans", "GeistSans", Inter, sans-serif', // brand sans (OFL, used by the site)
  mono: '"Geist Mono", monospace',
};
// POWER mark (rounded square + P) — exact path from the live site's SVG.
export const LOGO_PATH =
  'M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z';

// ── Easing: "glide, then hit" ──
export const silk = Easing.bezier(0.16, 1, 0.3, 1); // long slow-out
export const slowIn = Easing.bezier(0.7, 0, 0.84, 0); // accelerate into a hit
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const lerp = (f: number, a: number[], b: number[], ease = silk) =>
  interpolate(f, a, b, { ...clamp, easing: ease });

// ── Deterministic randomness ──
export function rand(seed: number) {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const noise1 = (x: number, seed = 0) => {
  const i = Math.floor(x), fr = x - i;
  const a = rand(i * 7919 + seed), b = rand((i + 1) * 7919 + seed);
  const s = fr * fr * (3 - 2 * fr);
  return a + (b - a) * s; // 0..1 smooth value noise
};
