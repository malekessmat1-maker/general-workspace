// 7.3: camera moves as smooth Catmull–Rom paths (centripetal, like THREE.CatmullRomCurve3) for the position and the
// look-at target, eased in time (easeInOutCubic, Material 3 "emphasized", minimum-jerk, or any cubic-bezier), plus a
// rack focus between subjects in 250–450 ms. All pure functions of t.

export const EASINGS = {
  linear: (t) => t,
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  md3Emphasized: (t) => cubicBezier(0.2, 0, 0, 1)(t),
  minimumJerk: (t) => t * t * t * (10 - 15 * t + 6 * t * t),
};

/** A CSS-style cubic-bezier(x1, y1, x2, y2) easing (Newton on x, then y). */
export function cubicBezier(x1, y1, x2, y2) {
  const bx = (t) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  const dbx = (t) => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const d = dbx(t); if (Math.abs(d) < 1e-6) break; t -= (bx(t) - x) / d; t = Math.min(1, Math.max(0, t)); }
    return by(t);
  };
}
export const easingOf = (e) => (!e ? EASINGS.easeInOutCubic : typeof e === 'string' ? EASINGS[e] || EASINGS.easeInOutCubic : e.type === 'cubic-bezier' && Array.isArray(e.points) ? cubicBezier(...e.points) : EASINGS[e.type] || EASINGS.easeInOutCubic);

/** A centripetal Catmull–Rom spline through points (≥ 2): at(u) for u ∈ [0, 1]. */
export function catmullRom(points, alpha = 0.5) {
  const P = points.length >= 2 ? points : [points[0], points[0]];
  const n = P.length;
  const get = (i) => P[Math.max(0, Math.min(n - 1, i))];
  const ext = (i) => (i < 0 ? P[0].map((v, k) => 2 * v - P[1][k]) : i >= n ? P[n - 1].map((v, k) => 2 * v - P[n - 2][k]) : get(i));
  const dist = (a, b) => Math.pow(Math.max(1e-9, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])), alpha);
  return {
    at(u) {
      const x = Math.min(0.999999, Math.max(0, u)) * (n - 1), i = Math.floor(x), t = x - i;
      const p0 = ext(i - 1), p1 = get(i), p2 = get(i + 1), p3 = ext(i + 2);
      const t0 = 0, t1 = t0 + dist(p0, p1), t2 = t1 + dist(p1, p2), t3 = t2 + dist(p2, p3);
      const tt = t1 + (t2 - t1) * t;
      const lerp = (a, b, ta, tb) => a.map((v, k) => (tb - tt) / (tb - ta) * v + (tt - ta) / (tb - ta) * b[k]);
      const A1 = lerp(p0, p1, t0, t1), A2 = lerp(p1, p2, t1, t2), A3 = lerp(p2, p3, t2, t3);
      const B1 = lerp(A1, A2, t0, t2), B2 = lerp(A2, A3, t1, t3);
      return lerp(B1, B2, t1, t2);
    },
  };
}

export const MOVE_TYPES = ['static_tripod', 'slow_dolly_in', 'truck_lateral', 'arc_orbit', 'crane_establish', 'over_the_shoulder', 'tracking_follow', 'whip_pan_cut', 'subtle_handheld_drift'];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * A move's control points from the framed camera (position, target): { pos: [...], tgt: [...] } for the splines.
 * follow(t) (tracking_follow): the subject's position at shot time t (seconds into the shot).
 */
export function movePath(type, base, { follow = null, intensity = 1 } = {}) {
  const P = base.position, T = base.target, d = sub(T, P), dist = Math.hypot(...d), fwd = norm(d), right = norm([fwd[2], 0, -fwd[0]]).map((v) => -v);
  const k = intensity;
  switch (type) {
    case 'slow_dolly_in': return { pos: [P, add(P, mul(fwd, Math.min(0.12 * dist, 1.2) * k))], tgt: [T, T] };
    case 'truck_lateral': return { pos: [add(P, mul(right, -0.35 * k)), add(P, mul(right, 0.35 * k))], tgt: [add(T, mul(right, -0.3 * k)), add(T, mul(right, 0.3 * k))] };
    case 'arc_orbit': {
      const pts = [];
      for (let i = 0; i <= 4; i++) { const a = ((-12 + 6 * i) * Math.PI) / 180 * k, v = sub(P, T), c = Math.cos(a), s = Math.sin(a); pts.push([T[0] + v[0] * c + v[2] * s, P[1], T[2] - v[0] * s + v[2] * c]); }
      return { pos: pts, tgt: [T, T] };
    }
    case 'crane_establish': return { pos: [add(P, [0, 1.6 * k, -0.4 * k]), add(P, [0, 0.8 * k, -0.2 * k]), P], tgt: [add(T, [0, -0.3 * k, 0]), T] };
    case 'whip_pan_cut': return { pos: [P, P], tgt: [T, T], whip: true };
    case 'tracking_follow': return { pos: [P, P], tgt: [T, T], follow: true };
    default: return { pos: [P, P], tgt: [T, T] };
  }
}

/** The camera of a shot at u ∈ [0, 1] (eased): { position, target }. handheld adds a slow seeded drift (± 2 cm). */
export function cameraAt(path, u, { easing = 'easeInOutCubic', handheld = false, seed = 1, t = 0, followDelta = null } = {}) {
  const e = easingOf(easing)(Math.min(1, Math.max(0, u)));
  const pc = catmullRom(path.pos), tc = catmullRom(path.tgt);
  let position = pc.at(e), target = tc.at(e);
  if (path.whip && u > 0.82) { const w = (u - 0.82) / 0.18, ang = EASINGS.easeInOutCubic(w) * 1.1, v = sub(target, position), c = Math.cos(ang), s = Math.sin(ang); target = [position[0] + v[0] * c + v[2] * s, target[1], position[2] - v[0] * s + v[2] * c]; }
  if (followDelta) { position = add(position, followDelta); target = add(target, followDelta); }
  if (handheld) {
    const n = (f, ph) => Math.sin(t * f + seed * 1.7 + ph) * 0.6 + Math.sin(t * f * 2.13 + seed * 3.1 + ph) * 0.4;
    position = add(position, [n(0.7, 0) * 0.015, n(0.9, 1) * 0.012, n(0.5, 2) * 0.01]);
    target = add(target, [n(0.6, 3) * 0.02, n(0.8, 4) * 0.015, 0]);
  }
  return { position, target };
}

/** Rack focus: the focus distance at shot time t, moving from `from` to `to` over `ms` (250–450) from the cut. */
export function rackFocus(from, to, t, ms = 320) {
  const dur = Math.min(0.45, Math.max(0.25, ms / 1000));
  if (from == null || t >= dur) return to;
  return from + (to - from) * EASINGS.minimumJerk(t / dur);
}
