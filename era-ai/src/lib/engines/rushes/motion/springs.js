// 7.2: secondary motion at a fixed 120 Hz: damped springs (a head's lag, a belly's jiggle) and Verlet chains (hair,
// beards, hood strings, capes, skirts) with capsule colliders, stepped from the start of the shot so any frame is
// reproducible (a frame far away is reached by stepping, with checkpoints cached every second). Breathing is a
// 0.25 Hz chest rise.

export const SPRING_HZ = 120;

/** A damped 3D spring following a target: returns { step(target), x }. */
export function spring({ stiffness = 60, damping = 9, mass = 1, x0 = [0, 0, 0] } = {}) {
  const x = x0.slice(), v = [0, 0, 0], dt = 1 / SPRING_HZ;
  return { x, v, step(target) { for (let i = 0; i < 3; i++) { const a = (stiffness * (target[i] - x[i]) - damping * v[i]) / mass; v[i] += a * dt; x[i] += v[i] * dt; } return x; } };
}

/**
 * A Verlet chain hanging from an anchor: n points, segment length L, gravity, stiffness toward its rest shape (0..1),
 * capsule colliders [{ a, b, r }]. step(anchor, restDirs) advances one 1/120 s tick.
 */
export function verletChain(n, L, { gravity = -9.8, damping = 0.985, stiffness = 0.15, colliders = [], start = [0, 0, 0], dir = [0, -1, 0] } = {}) {
  const P = [], Q = [];
  for (let i = 0; i < n; i++) { const p = [start[0] + dir[0] * L * i, start[1] + dir[1] * L * i, start[2] + dir[2] * L * i]; P.push(p); Q.push(p.slice()); }
  const dt = 1 / SPRING_HZ;
  function collide(p) {
    for (const c of colliders) {
      const ab = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]], ap = [p[0] - c.a[0], p[1] - c.a[1], p[2] - c.a[2]];
      const l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1e-9;
      const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / l2));
      const q = [c.a[0] + ab[0] * t, c.a[1] + ab[1] * t, c.a[2] + ab[2] * t], d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], dl = Math.hypot(...d);
      if (dl < c.r && dl > 1e-9) { const k = c.r / dl; p[0] = q[0] + d[0] * k; p[1] = q[1] + d[1] * k; p[2] = q[2] + d[2] * k; }
    }
  }
  return {
    points: P,
    step(anchor, rest = null) {
      P[0][0] = anchor[0]; P[0][1] = anchor[1]; P[0][2] = anchor[2];
      for (let i = 1; i < n; i++) {
        const p = P[i], q = Q[i];
        const vx = (p[0] - q[0]) * damping, vy = (p[1] - q[1]) * damping, vz = (p[2] - q[2]) * damping;
        q[0] = p[0]; q[1] = p[1]; q[2] = p[2];
        p[0] += vx; p[1] += vy + gravity * dt * dt; p[2] += vz;
        if (rest) { const r = rest[i]; p[0] += (r[0] - p[0]) * stiffness; p[1] += (r[1] - p[1]) * stiffness; p[2] += (r[2] - p[2]) * stiffness; }
      }
      for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
        const a = P[i - 1], b = P[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dl = Math.hypot(...d) || 1e-9, k = L / dl;
        b[0] = a[0] + d[0] * k; b[1] = a[1] + d[1] * k; b[2] = a[2] + d[2] * k;
        collide(b);
      }
      return P;
    },
  };
}

/** Breathing: the chest's rise (0..1) at t, 0.25 Hz, a little faster after exertion (rate multiplier). */
export const breath = (t, rate = 1) => 0.5 - 0.5 * Math.cos(2 * Math.PI * 0.25 * rate * t);

/**
 * Deterministic stepping: a simulation advanced to tick n from its start, with checkpoints so scrubbing back and
 * forth costs at most one second of steps. make() builds a fresh state; tick(state, i) advances it one step;
 * clone(state) copies it.
 */
export function stepper(make, tick, clone) {
  const checkpoints = new Map([[0, make()]]);
  let cur = clone(checkpoints.get(0)), at = 0;
  return {
    to(n) {
      if (n < at) { const base = Math.floor(n / SPRING_HZ) * SPRING_HZ; let k = base; while (k > 0 && !checkpoints.has(k)) k -= SPRING_HZ; cur = clone(checkpoints.get(k)); at = k; }
      while (at < n) { tick(cur, at); at++; if (at % SPRING_HZ === 0 && !checkpoints.has(at)) checkpoints.set(at, clone(cur)); }
      return cur;
    },
  };
}
