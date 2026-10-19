/**
 * Geometry for the Era DNA helix: a double strand drawn as timeline clips (rounded bars, like the
 * three clips in the Era mark) on either side of a playhead. Each row is one rung; as the helix
 * turns, the bars on each side grow and shrink and swap between the front strand (white) and the
 * back strand (blue). Pure maths, shared by the live canvas and the PDF cover.
 */

export type HelixBar = {
  /** Horizontal extent relative to the centre line, in px (x0 < x1). */
  x0: number;
  x1: number;
  /** Row centre, px from the top. */
  y: number;
  /** Bar height, px. */
  h: number;
  /** 1 = front of the helix (white), -1 = back (blue). */
  depth: number;
};

export type HelixOptions = {
  rows: number;
  /** Row pitch in px. */
  pitch: number;
  /** Half-width of the helix in px. */
  radius: number;
  /** Clear space either side of the playhead, px. */
  gap: number;
  /** Bar height at the front, px. */
  bar: number;
  /** Radians of twist between rows. */
  twist?: number;
};

// Fixed per-row offsets so the inner ends stagger like clips on a timeline (not random per frame).
const STAGGER = [0.0, 0.55, 0.15, 0.8, 0.3, 0.65, 0.05, 0.9, 0.4, 0.7, 0.2, 0.95, 0.5, 0.1, 0.75, 0.35];

export function helixBars(phase: number, o: HelixOptions): HelixBar[] {
  const twist = o.twist ?? 0.42;
  const bars: HelixBar[] = [];
  for (let i = 0; i < o.rows; i++) {
    const theta = phase + i * twist;
    const s = Math.sin(theta);
    const c = Math.cos(theta);
    const extent = o.radius * Math.abs(s);
    const y = o.pitch * (i + 0.5);
    const inner = o.gap + STAGGER[i % STAGGER.length] * o.bar * 0.9;
    // The strand on the left is the one with negative x: strand A (x = R·sinθ) when sinθ < 0.
    const leftDepth = s < 0 ? c : -c;
    for (const side of [-1, 1] as const) {
      const depth = side < 0 ? leftDepth : -leftDepth;
      const h = o.bar * (0.78 + 0.22 * ((depth + 1) / 2));
      const minLen = h; // shorter than this and the bar reads as a dot
      const len = Math.max(minLen, extent - inner);
      const a = inner;
      const b = inner + len;
      bars.push({ x0: side < 0 ? -b : a, x1: side < 0 ? -a : b, y, h, depth });
    }
  }
  // Back strand first so the front strand draws over it.
  return bars.sort((p, q) => p.depth - q.depth);
}

/** Blend white (front) to Era blue (back). Returns an rgba() string. */
export function helixColor(depth: number, alpha = 1): string {
  const k = (1 - depth) / 2; // 0 front → 1 back
  const r = Math.round(255 + (59 - 255) * k);
  const g = Math.round(255 + (108 - 255) * k);
  const b = 255;
  const a = (0.55 + 0.45 * (1 - k)) * alpha;
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

/** Same blend as numbers (0–1), for PDF drawing. */
export function helixRgb(depth: number): { r: number; g: number; b: number; a: number } {
  const k = (1 - depth) / 2;
  return { r: (255 + (59 - 255) * k) / 255, g: (255 + (108 - 255) * k) / 255, b: 1, a: 0.55 + 0.45 * (1 - k) };
}
