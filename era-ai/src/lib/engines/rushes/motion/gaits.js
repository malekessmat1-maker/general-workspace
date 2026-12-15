// 7.2: world-space walking. A gait is a table of numbers (stride, cycle, base of support, bob, posture, swings); a walk
// is a deterministic list of footprints along a path (seeded variability for the drunk and the old), and at any time
// each foot is either planted on its print (stance: locked, zero sliding) or swinging between two prints along an arc
// (Contact → Down → Passing → Up), with the pelvis riding between them. All of it is a pure function of t.

export const GAITS = {
  normal: { stride: 1.41, cycle: 1.05, bos: 0.11, bob: 0.045, pelvicDrop: 3, thorax: 5, armSwing: 0.32, stance: 0.6, clearance: 0.05, lean: 2 },
  elderly: { stride: 1.1, cycle: 2.2, bos: 0.2, bob: 0.02, pelvicDrop: 1, thorax: 6, armSwing: 0.12, stance: 0.68, clearance: 0.03, lean: 14, kneeFlex: 0.05, var: { stride: 0.2, cycle: 0.5, bos: 0.1 }, cane: true },
  drunk_ataxic: { stride: 1.0, cycle: 1.55, bos: 0.28, bob: 0.03, pelvicDrop: 4, thorax: 4, armSwing: 0.18, stance: 0.62, clearance: 0.035, lean: 4, var: { stride: 0.55, cycle: 0.5, bos: 0.2 }, sway: { hz: [0.35, 0.65], amp: [0.12, 0.18], roll: 10 }, flat: true, balanceArm: true },
  swagger: { stride: 1.48, cycle: 1.15, bos: 0.16, bob: 0.04, pelvicDrop: 4, thorax: 9, armSwing: 0.4, stance: 0.6, clearance: 0.05, lean: -3, shoulderRoll: 9, chestLift: 0.08 },
  run: { stride: 2.35, cycle: 0.62, bos: 0.06, bob: 0.09, pelvicDrop: 5, thorax: 10, armSwing: 0.7, stance: 0.36, clearance: 0.14, lean: 15, elbow: 90, flight: true },
  combat: { stride: 0.7, cycle: 1.0, bos: 0.45, bob: 0.02, pelvicDrop: 2, thorax: 6, armSwing: 0.05, stance: 0.65, clearance: 0.04, lean: 8, pelvisDrop: 0.15, guard: true },
  seated: { stride: 0, cycle: 6, bos: 0.3, bob: 0, pelvicDrop: 0, thorax: 2, armSwing: 0, stance: 1, clearance: 0, lean: 6, seated: true },
  hover: { stride: 0.9, cycle: 1.8, bos: 0.14, bob: 0.03, pelvicDrop: 0, thorax: 2, armSwing: 0.08, stance: 0.02, clearance: 0, lean: 0, hover: 0.18 },
};

function rngOf(seed) { let s = 0; for (const c of String(seed)) s = (Math.imul(s ^ c.charCodeAt(0), 2654435761) >>> 0); return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A path: polyline in the floor plane (x, z); returns { length, at(s) -> { p:[x,z], dir:[dx,dz] } }. */
export function pathOf(points) {
  const segs = []; let L = 0;
  for (let i = 0; i < points.length - 1; i++) { const a = points[i], b = points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, s0: L }); L += l; }
  return {
    length: L,
    at(s) {
      const c = Math.max(0, Math.min(L, s));
      const g = segs.find((q) => c <= q.s0 + q.l + 1e-9) || segs[segs.length - 1];
      const k = g.l > 0 ? (c - g.s0) / g.l : 0;
      const dir = g.l > 0 ? [(g.b[0] - g.a[0]) / g.l, (g.b[1] - g.a[1]) / g.l] : [0, 1];
      return { p: [g.a[0] + (g.b[0] - g.a[0]) * k, g.a[1] + (g.b[1] - g.a[1]) * k], dir };
    },
  };
}

/**
 * A walk: footprints and timing for a gait along a path, starting at t0. Returns { prints, footAt(side, t),
 * pelvisAt(t), phaseAt(t), duration, gait }. side: 'left' | 'right'. Positions in metres (x, y, z), y up.
 */
export function planWalk(gaitId, path, { t0 = 0, seed = 'walk', scale = 1, startLeft = true, finalHeading = null } = {}) {
  const g = GAITS[gaitId] || GAITS.normal;
  const rnd = rngOf(seed + ':' + gaitId);
  const v = g.var || null;
  const prints = [];
  // footprints: alternating sides, a half-stride apart, offset half the base of support
  let s = 0, t = t0, side = startLeft ? 'left' : 'right';
  const stepLen = (g.stride * scale) / 2, stepTime = g.cycle / 2;
  // first: both feet planted where the walk starts
  const p0 = path.at(0);
  const lat = (dir, w) => [dir[1] * w, -dir[0] * w]; // (to the walker's left is +x when walking +z)
  for (const sd of ['left', 'right']) { const o = lat(p0.dir, (sd === 'left' ? 1 : -1) * (g.bos / 2)); prints.push({ side: sd, x: p0.p[0] + o[0], z: p0.p[1] + o[1], t: t0 - stepTime, lift: t0 + (sd === side ? 0 : stepTime) , heading: Math.atan2(p0.dir[0], p0.dir[1]) }); }
  if (g.stride > 0 && !g.seated) {
    while (s < path.length - 1e-6) {
      const sl = stepLen * (v ? 1 + (rnd() * 2 - 1) * v.stride / (g.stride) : 1);
      const st = stepTime * (v ? 1 + (rnd() * 2 - 1) * v.cycle / g.cycle : 1);
      s = Math.min(path.length, s + sl);
      t += st;
      const q = path.at(s);
      const w = (g.bos + (v ? (rnd() * 2 - 1) * v.bos : 0)) / 2;
      const o = lat(q.dir, (side === 'left' ? 1 : -1) * Math.max(0.02, w));
      prints.push({ side, x: q.p[0] + o[0], z: q.p[1] + o[1], t, heading: Math.atan2(q.dir[0], q.dir[1]) });
      side = side === 'left' ? 'right' : 'left';
    }
    // the last step brings the trailing foot alongside
    const q = path.at(path.length);
    const o = lat(q.dir, (side === 'left' ? 1 : -1) * g.bos / 2);
    t += stepTime;
    prints.push({ side, x: q.p[0] + o[0], z: q.p[1] + o[1], t, heading: Math.atan2(q.dir[0], q.dir[1]) });
    // then a turn on the spot to face where the blocking says (two small steps, each foot re-planted)
    if (finalHeading != null) {
      const fd = [Math.sin(finalHeading), Math.cos(finalHeading)];
      let sd = side === 'left' ? 'right' : 'left';
      for (let k = 0; k < 2; k++) {
        const o2 = lat(fd, (sd === 'left' ? 1 : -1) * g.bos / 2);
        t += stepTime * 0.9;
        prints.push({ side: sd, x: q.p[0] + o2[0], z: q.p[1] + o2[1], t, heading: finalHeading });
        sd = sd === 'left' ? 'right' : 'left';
      }
    }
  }
  const bySide = { left: prints.filter((p) => p.side === 'left'), right: prints.filter((p) => p.side === 'right') };
  const end = prints.length ? Math.max(...prints.map((p) => p.t)) : t0;
  const swingTime = (stepTime * 2) * (1 - g.stance);
  /** A foot at t: { x, y, z, pitch, heading, stance } — planted prints never move. */
  function footAt(sd, tt) {
    const list = bySide[sd];
    let i = 0;
    while (i + 1 < list.length && list[i + 1].t <= tt) i++;
    const cur = list[i], next = list[i + 1];
    if (!next) return { x: cur.x, y: 0, z: cur.z, pitch: 0, heading: cur.heading, stance: true };
    const liftT = next.t - swingTime;
    if (tt <= liftT) {
      // stance: locked to the print; the heel rises before toe-off (heel-to-toe roll) unless flat-footed
      const roll = g.flat ? 0 : Math.max(0, (tt - (liftT - 0.12)) / 0.12) * 0.35;
      return { x: cur.x, y: 0, z: cur.z, pitch: roll, heading: cur.heading, stance: true };
    }
    const k = Math.min(1, (tt - liftT) / swingTime);
    const e = k * k * (3 - 2 * k);
    const arc = Math.sin(Math.PI * k) * g.clearance;
    return { x: cur.x + (next.x - cur.x) * e, y: arc, z: cur.z + (next.z - cur.z) * e, pitch: g.flat ? 0 : 0.35 * (1 - k) - 0.25 * Math.sin(Math.PI * Math.min(1, k * 1.2)) * 0.6, heading: cur.heading + (next.heading - cur.heading) * e, stance: false };
  }
  /** The gait phase at t (0 at a left heel strike, 0.5 at the right's). */
  function phaseAt(tt) {
    const L = bySide.left;
    let i = 0; while (i + 1 < L.length && L[i + 1].t <= tt) i++;
    const a = L[i], b = L[i + 1];
    if (!b) return 0;
    return Math.max(0, Math.min(1, (tt - a.t) / (b.t - a.t)));
  }
  /** The pelvis: between the feet, riding up at mid-stance and down at double support; sway, drop and rotation. */
  function pelvisAt(tt, hipHeight) {
    const fl = footAt('left', tt), fr = footAt('right', tt);
    const ph = phaseAt(tt);
    const x = (fl.x + fr.x) / 2, z = (fl.z + fr.z) / 2;
    const bob = g.bob * scale;
    let y = hipHeight - (g.kneeFlex || 0) - (g.pelvisDrop || 0) - bob + bob * (0.5 + 0.5 * Math.cos(4 * Math.PI * (ph - 0.25)));
    if (g.flight) y += bob * 0.4 * Math.max(0, Math.sin(4 * Math.PI * ph));
    if (g.hover) y += g.hover + 0.03 * Math.sin(tt * 2.1);
    let sway = 0.25 * g.bos * Math.sin(2 * Math.PI * ph);
    let roll = (g.pelvicDrop * Math.PI / 180) * Math.sin(2 * Math.PI * ph);
    if (g.sway) {
      const r = rngOf(seed + ':sway'); const hz = g.sway.hz[0] + r() * (g.sway.hz[1] - g.sway.hz[0]), amp = g.sway.amp[0] + r() * (g.sway.amp[1] - g.sway.amp[0]), ph2 = r() * 6.28;
      sway += amp * Math.sin(2 * Math.PI * hz * tt + ph2) * 0.6;
      roll += (g.sway.roll * Math.PI / 180) * Math.sin(2 * Math.PI * hz * tt + ph2 + 0.4);
    }
    const heading = Math.atan2(Math.sin(fl.heading) + Math.sin(fr.heading), Math.cos(fl.heading) + Math.cos(fr.heading));
    const yaw = heading + (g.thorax * 0.6 * Math.PI / 180) * Math.sin(2 * Math.PI * ph);
    return { x: x + Math.cos(heading) * sway, y, z: z - Math.sin(heading) * sway, yaw, heading, roll, phase: ph };
  }
  return { gait: g, gaitId, prints, footAt, pelvisAt, phaseAt, duration: end - t0, t0, end, stepTime, swingTime };
}
