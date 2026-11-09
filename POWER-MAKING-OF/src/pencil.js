/* Graphite stroke engine: every drawing in the film is a list of strokes rendered on canvas as
   pressure-varying segments (taper, weight, restated lines, hatching, smudge, eraser) with a slow
   hand wobble. Everything is a pure function of (stroke list, progress, variant) — seek-safe. */
(function () {
  const PX = {};
  function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(n) { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function n1(x, seed) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i + seed * 57.3) * (1 - u) + hash(i + 1 + seed * 57.3) * u) * 2 - 1; }
  PX.rng = rng; PX.n1 = n1;

  // ---- shape -> dense polyline (sketch units) ----
  function resample(pts, step) {
    const out = [pts[0]]; let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
      let d = step - carry;
      while (d <= L) { out.push([a[0] + dx * d / L, a[1] + dy * d / L]); d += step; }
      carry = L - (d - step);
    }
    const l = pts[pts.length - 1], q = out[out.length - 1]; if (Math.hypot(l[0] - q[0], l[1] - q[1]) > 0.5) out.push(l);
    return out;
  }
  function catmull(P, closed) {
    const out = [], n = P.length, get = i => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      for (let k = 0; k < 14; k++) {
        const t = k / 14, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                  0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(closed ? out[0].slice() : P[n - 1]);
    if (closed) { for (let k = 1; k < 5; k++) out.push(out[k].slice()); }      // artists close a loop by overlapping the start
    return out;
  }
  function shapePts(sh, R, over) {
    const k = sh[0];
    if (k === 'l') {
      let [, x1, y1, x2, y2] = sh; const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      const o1 = over * (0.4 + R()), o2 = over * (0.4 + R());
      x1 -= ux * o1; y1 -= uy * o1; x2 += ux * o2; y2 += uy * o2;
      const bow = (R() - 0.5) * L * 0.022, mx = (x1 + x2) / 2 - uy * bow, my = (y1 + y2) / 2 + ux * bow;
      const out = []; for (let i = 0; i <= 10; i++) { const t = i / 10, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; out.push([a * x1 + b * mx + c * x2, a * y1 + b * my + c * y2]); }
      return out;
    }
    if (k === 'c') return catmull(sh[1], false);
    if (k === 'cc') return catmull(sh[1], true);
    if (k === 'e') {
      const [, cx, cy, rx, ry, rot = 0, a0 = 0, a1 = 360] = sh; const full = Math.abs(a1 - a0) >= 359;
      const s0 = (a0 + (full ? R() * 360 : 0)) * Math.PI / 180, sweep = ((a1 - a0) + (full ? 22 + R() * 26 : 0)) * Math.PI / 180;
      const n = Math.max(12, Math.ceil(Math.abs(sweep) * Math.max(rx, ry) / 4)), cr = Math.cos(rot * Math.PI / 180), sr = Math.sin(rot * Math.PI / 180), out = [];
      const drift = full ? 1 + (R() - 0.5) * 0.05 : 1;                           // the second lap never lands exactly on the first
      for (let i = 0; i <= n; i++) { const t = i / n, a = s0 + sweep * t, g = 1 + (drift - 1) * t, x = Math.cos(a) * rx * g, y = Math.sin(a) * ry * g; out.push([cx + x * cr - y * sr, cy + x * sr + y * cr]); }
      return out;
    }
    if (k === 'p') return sh[1].map(p => p.slice());
    throw new Error('shape ' + k);
  }
  function polyHatch(poly, ang, gap, R, jit) {       // scan-line hatch of an arbitrary polygon, pen zig-zags
    const ca = Math.cos(-ang * Math.PI / 180), sa = Math.sin(-ang * Math.PI / 180);
    const rp = poly.map(p => [p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca]);
    let y0 = Infinity, y1 = -Infinity; rp.forEach(p => { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    const lines = []; let flip = false;
    for (let y = y0 + gap * 0.6; y < y1; y += gap * (0.8 + R() * 0.45)) {
      const xs = [];
      for (let i = 0; i < rp.length; i++) { const a = rp[i], b = rp[(i + 1) % rp.length]; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        let xa = xs[i] - jit * R() * 1.6 + jit * 0.3, xb = xs[i + 1] + jit * R() * 1.6 - jit * 0.3; if (xb - xa < 2) continue;
        const ya = y + (R() - 0.5) * jit * 0.5, yb = y + (R() - 0.5) * jit * 0.5;
        let A = [xa * ca + ya * sa, -xa * sa + ya * ca], B = [xb * ca + yb * sa, -xb * sa + yb * ca];
        lines.push(flip ? [B, A] : [A, B]); flip = !flip;
      }
    }
    return lines;
  }
  /* A sketch is built with a tiny DSL; kinds: con(struction) · ln (line) · hv (accent) · ht (hatch) · sm (smudge) · er (eraser) */
  PX.Sketch = function (seed) {
    const R = rng(seed), S = { strokes: [], seed };
    const K = { con: { w: 1.05, a: 0.34, over: 9, wob: 1.5, step: 4 }, ln: { w: 2.15, a: 0.86, over: 2.2, wob: 0.9, step: 3 }, hv: { w: 3.0, a: 0.96, over: 1.2, wob: 0.8, step: 3 },
                ht: { w: 1.35, a: 0.5, over: 0, wob: 0.6, step: 5 }, sm: { w: 18, a: 0.085, over: 0, wob: 2.5, step: 8 }, er: { w: 13, a: 0.8, over: 0, wob: 1.5, step: 6 } };
    function add(kind, sh, o) {
      o = o || {}; const k = K[kind], pts = resample(shapePts(sh, R, o.over != null ? o.over : k.over), k.step);
      let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const st = { kind, pts, len, w: (o.w || 1) * k.w, a: (o.a || 1) * k.a, wob: k.wob, g: o.g || 0, seed: Math.floor(R() * 1e6), re: 0, tin: o.tin != null ? o.tin : 0.14, tout: o.tout != null ? o.tout : 0.2, stage: o.stage || 0 };
      S.strokes.push(st);
      if ((kind === 'ln' && R() < 0.34 && len > 26 && !o.clean) || o.re) {         // restated line: a lighter second pass, slightly off
        S.strokes.push(Object.assign({}, st, { seed: st.seed + 77, a: st.a * 0.42, w: st.w * 0.8, re: 1, wob: st.wob * 2.2 }));
      }
      return S;
    }
    S.con = (sh, o) => add('con', sh, o); S.ln = (sh, o) => add('ln', sh, o); S.hv = (sh, o) => add('hv', sh, o);
    S.sm = (sh, o) => add('sm', sh, o); S.er = (sh, o) => add('er', sh, o);
    S.box = (kind, x, y, w, h, o) => { add(kind, ['l', x, y, x + w, y], o); add(kind, ['l', x + w, y, x + w, y + h], o); add(kind, ['l', x + w, y + h, x, y + h], o); add(kind, ['l', x, y + h, x, y], o); return S; };
    S.poly = (kind, P, o, closed) => { for (let i = 0; i + 1 < P.length; i++) add(kind, ['l', P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]], o); if (closed) add(kind, ['l', P[P.length - 1][0], P[P.length - 1][1], P[0][0], P[0][1]], o); return S; };
    S.ht = (poly, ang, gap, o) => { o = o || {}; polyHatch(poly, ang, gap, R, o.jit != null ? o.jit : 3).forEach(l => add('ht', ['p', l], Object.assign({ tin: 0.05, tout: 0.45 }, o))); return S; };
    S.done = function (budget) {     // schedule: pen-down time ~ length, plus a short hop between strokes -> t0/t1 in 0..1
      let t = 0, prev = null;
      S.strokes.forEach(s => {
        const hop = prev ? Math.hypot(s.pts[0][0] - prev[0], s.pts[0][1] - prev[1]) : 0;
        t += s.re ? 0 : 0.35 + Math.min(hop, 200) * 0.012; s.t0 = t;
        t += (s.kind === 'ht' ? 0.45 : s.kind === 'sm' || s.kind === 'er' ? 1.1 : 1) * (1.6 + Math.pow(s.len, 0.72) * 0.34); s.t1 = t; prev = s.pts[s.pts.length - 1];
      });
      S.strokes.forEach(s => { s.t0 /= t; s.t1 /= t; }); return S;
    };
    return S;
  };
  // point of a stroke after group transform + wobble (variant v re-seeds the wobble: the "boil")
  function pt(s, i, v, xf, out) {
    let x = s.pts[i][0], y = s.pts[i][1];
    const n = s.pts.length, j = Math.min(n - 1, i + 1), h = Math.max(0, i - 1);
    let tx = s.pts[j][0] - s.pts[h][0], ty = s.pts[j][1] - s.pts[h][1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
    const sd = s.seed * 0.001 + v * 13.7, u = i * (s.kind === 'ht' ? 0.5 : 0.21);
    const w = n1(u * 0.5, sd) * s.wob + n1(u * 1.9, sd + 5) * s.wob * 0.35 + (v ? n1(0.5, sd + 9) * 0.7 : 0);
    x += -ty * w; y += tx * w;
    if (xf) { const m = xf[s.g]; if (m) { const X = m[0] * x + m[2] * y + m[4]; y = m[1] * x + m[3] * y + m[5]; x = X; } }
    out[0] = x; out[1] = y;
  }
  PX.pt = pt;
  /* render strokes up to progress p (0..1) onto ctx. k = px per sketch unit. Returns the pen head {x,y,down}. */
  PX.render = function (ctx, S, k, p, v, xf, col, only) {
    const a = [0, 0], b = [0, 0]; let head = null; col = col || '42,42,45';
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    for (let si = 0; si < S.strokes.length; si++) {
      const s = S.strokes[si]; if (only && !only(s)) continue; if (p <= s.t0) { if (!head && !s.re) { pt(s, 0, v, xf, a); head = { x: a[0], y: a[1], down: 0, next: 1 }; } continue; }
      const f = Math.min(1, (p - s.t0) / (s.t1 - s.t0)), n = s.pts.length - 1, upto = f * n;
      if (s.kind === 'sm' || s.kind === 'er') {
        ctx.save(); ctx.lineCap = 'round';
        if (s.kind === 'er') ctx.globalCompositeOperation = 'destination-out'; else ctx.filter = 'blur(' + (s.w * 0.3 * k).toFixed(1) + 'px)';
        const passes = s.kind === 'er' ? [[1, 0.55], [0.6, 0.7]] : [[1, 0.9]];
        passes.forEach(ps => { ctx.beginPath(); pt(s, 0, v, xf, a); ctx.moveTo(a[0] * k, a[1] * k); for (let i = 1; i <= upto; i++) { pt(s, i, v, xf, a); ctx.lineTo(a[0] * k, a[1] * k); } ctx.lineWidth = s.w * ps[0] * k; ctx.strokeStyle = 'rgba(' + col + ',' + (s.a * ps[1]) + ')'; ctx.stroke(); });
        ctx.restore();
      } else {
        pt(s, 0, v, xf, a);
        for (let i = 1; i <= Math.ceil(upto) && i <= n; i++) {
          pt(s, i, v, xf, b);
          let fr = i <= upto ? 1 : upto - (i - 1);
          const t = (i - 0.5) / n, tap = Math.min(1, t / s.tin, (1 - t) / s.tout);
          const pr = (0.30 + 0.70 * Math.pow(Math.max(0, tap), 0.7)) * (0.86 + 0.2 * n1(i * 0.33, s.seed * 0.01 + v));
          const ex = (b[0] - a[0]) * fr, ey = (b[1] - a[1]) * fr, L = Math.hypot(ex, ey) || 1, ov = 0.45 / k;
          ctx.beginPath(); ctx.moveTo((a[0] - ex / L * ov) * k, (a[1] - ey / L * ov) * k); ctx.lineTo((a[0] + ex + ex / L * ov) * k, (a[1] + ey + ey / L * ov) * k);
          ctx.lineWidth = Math.max(0.6, s.w * (0.5 + 0.72 * pr) * k); ctx.strokeStyle = 'rgba(' + col + ',' + Math.min(1, s.a * (0.42 + 0.66 * pr)) + ')'; ctx.stroke();
          if (fr < 1) { a[0] += ex; a[1] += ey; break; }
          a[0] = b[0]; a[1] = b[1];
        }
      }
      if (f < 1 && !s.re) { const i = Math.min(n, Math.floor(upto)); pt(s, i, v, xf, a); head = { x: a[0], y: a[1], down: 1, kind: s.kind }; }
    }
    return head;
  };
  // paper tooth: knock graphite out of the valleys of the paper (pattern is anchored to the paper)
  PX.tooth = function (ctx, img, w, h, scale) {
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; const pat = ctx.createPattern(img, 'repeat');
    ctx.scale(scale, scale); ctx.fillStyle = pat; ctx.fillRect(0, 0, w / scale, h / scale); ctx.restore();
  };
  // 2D affine helpers for animatic parts
  PX.rot = function (deg, cx, cy, sx, sy, dx, dy) { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); sx = sx == null ? 1 : sx; sy = sy == null ? sx : sy; return [c * sx, s * sx, -s * sy, c * sy, cx - (c * sx * cx - s * sy * cy) + (dx || 0), cy - (s * sx * cx + c * sy * cy) + (dy || 0)]; };
  window.PX = PX;
})();
