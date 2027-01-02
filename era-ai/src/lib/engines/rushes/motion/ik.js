// 7.2: inverse kinematics. Limbs use the closed-form two-bone solution (law of cosines, the reach clamped to
// [|l1 − l2| + 1e-4, l1 + l2 − 1e-4], the bend in the plane of the pole vector: knees forward, elbows back); spines and
// reaches along longer chains use FABRIK (O(n) per pass, at most 10 passes, with a cone limit per joint).

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * Two-bone IK: root a, lengths l1 (a→b) and l2 (b→c), target t, pole p (the side the middle joint bends toward).
 * Returns { mid, end, reached, d, angles: { alpha, beta, theta2 } }. The end lies on the target whenever it is
 * reachable (error < 1e-9 m); otherwise as far toward it as the limb reaches.
 */
export function twoBoneIK(a, l1, l2, t, p) {
  const at = sub(t, a);
  const dRaw = len(at);
  const d = Math.min(Math.max(dRaw, Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4);
  const dir = dRaw > 1e-9 ? mul(at, 1 / dRaw) : [0, -1, 0];
  const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const cosB = Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)));
  const alpha = Math.acos(cosA), beta = Math.acos(cosB);
  // the bend plane: the pole's component perpendicular to the root→target line
  let pp = sub(p, a); pp = sub(pp, mul(dir, dot(pp, dir)));
  if (len(pp) < 1e-9) pp = Math.abs(dir[1]) < 0.9 ? cross(dir, [0, 1, 0]) : cross(dir, [1, 0, 0]);
  const up = norm(pp);
  const mid = add(a, add(mul(dir, l1 * Math.cos(alpha)), mul(up, l1 * Math.sin(alpha))));
  const end = add(a, mul(dir, d));
  return { mid, end, reached: dRaw <= l1 + l2 - 1e-4 && dRaw >= Math.abs(l1 - l2) + 1e-4, d: dRaw, angles: { alpha, beta, theta2: Math.PI - beta } };
}

/**
 * FABRIK on a chain of points (the root stays put), toward target, at most `iterations` passes, stopping within tol.
 * cone (radians, optional): the most each segment may bend from its parent's direction.
 */
export function fabrik(points, target, { iterations = 10, tol = 1e-4, cone = null } = {}) {
  const P = points.map((p) => p.slice());
  const L = P.slice(1).map((p, i) => len(sub(p, P[i])));
  const total = L.reduce((s, l) => s + l, 0);
  const root = P[0].slice();
  let it = 0;
  if (len(sub(target, root)) >= total) {
    const dir = norm(sub(target, root));
    for (let i = 1; i < P.length; i++) P[i] = add(P[i - 1], mul(dir, L[i - 1]));
    return { points: P, iterations: 0, error: len(sub(P[P.length - 1], target)) };
  }
  for (; it < iterations; it++) {
    // backward: from the target to the root
    P[P.length - 1] = target.slice();
    for (let i = P.length - 2; i >= 0; i--) { const dir = norm(sub(P[i], P[i + 1])); P[i] = add(P[i + 1], mul(dir, L[i])); }
    // forward: from the root back out, with the cone limit
    P[0] = root.slice();
    for (let i = 1; i < P.length; i++) {
      let dir = norm(sub(P[i], P[i - 1]));
      if (cone && i >= 2) {
        const prev = norm(sub(P[i - 1], P[i - 2]));
        const c = dot(prev, dir);
        if (c < Math.cos(cone)) { const perp = norm(sub(dir, mul(prev, c))); dir = norm(add(mul(prev, Math.cos(cone)), mul(perp, Math.sin(cone)))); }
      }
      P[i] = add(P[i - 1], mul(dir, L[i - 1]));
    }
    if (len(sub(P[P.length - 1], target)) < tol) { it++; break; }
  }
  return { points: P, iterations: it, error: len(sub(P[P.length - 1], target)) };
}

export const vec = { sub, add, mul, dot, len, norm, cross };
