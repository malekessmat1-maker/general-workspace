// SVG path parsing and flattening. Needed to measure a path's length so strokes
// can be drawn on progressively (the canvas has no "path length" of its own).

function scan(d) {
  const out = [];
  let i = 0;
  const n = d.length;
  const isSep = (c) => c === ' ' || c === ',' || c === '\n' || c === '\t' || c === '\r';
  const readNumber = () => {
    while (i < n && isSep(d[i])) i++;
    const start = i;
    if (d[i] === '+' || d[i] === '-') i++;
    let dot = false;
    while (i < n) {
      const c = d[i];
      if (c >= '0' && c <= '9') i++;
      else if (c === '.' && !dot) { dot = true; i++; }
      else if ((c === 'e' || c === 'E') && i > start) {
        i++;
        if (d[i] === '+' || d[i] === '-') i++;
      } else break;
    }
    if (i === start) return NaN;
    return parseFloat(d.slice(start, i));
  };
  const readFlag = () => {
    while (i < n && isSep(d[i])) i++;
    const c = d[i];
    if (c === '0' || c === '1') { i++; return c === '1' ? 1 : 0; }
    return NaN;
  };
  const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  let cmd = null;
  while (i < n) {
    while (i < n && isSep(d[i])) i++;
    if (i >= n) break;
    const c = d[i];
    if (/[a-zA-Z]/.test(c)) { cmd = c; i++; if (cmd === 'Z' || cmd === 'z') { out.push({ c: cmd, a: [] }); cmd = null; } continue; }
    if (!cmd) break;
    const up = cmd.toUpperCase();
    const count = ARGS[up];
    if (count === undefined) break;
    const a = [];
    for (let k = 0; k < count; k++) {
      const v = up === 'A' && (k === 3 || k === 4) ? readFlag() : readNumber();
      if (isNaN(v)) return out;
      a.push(v);
    }
    out.push({ c: cmd, a });
    // Extra coordinate pairs after M are implicit L.
    if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
  }
  return out;
}

function arcToCubics(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2) {
  // SVG arc (endpoint form) to a list of cubic beziers.
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return [[x1, y1, x2, y2, x2, y2]];
  const phi = (phiDeg * Math.PI) / 180;
  const cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den));
  if (fa === fs) co = -co;
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => {
    const dot = ux * vx + uy * vy;
    const len = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    let a = Math.acos(Math.min(1, Math.max(-1, dot / len)));
    if (ux * vy - uy * vx < 0) a = -a;
    return a;
  };
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI;
  else if (fs && dt < 0) dt += 2 * Math.PI;
  const segs = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
  const delta = dt / segs;
  const k = (4 / 3) * Math.tan(delta / 4);
  const out = [];
  let a = t1;
  for (let s = 0; s < segs; s++) {
    const a2 = a + delta;
    const c1 = Math.cos(a), s1 = Math.sin(a), c2 = Math.cos(a2), s2 = Math.sin(a2);
    const e = (ux, uy) => [cos * rx * ux - sin * ry * uy + cx, sin * rx * ux + cos * ry * uy + cy];
    const p1 = e(c1 - k * s1, s1 + k * c1);
    const p2 = e(c2 + k * s2, s2 - k * c2);
    const p3 = s === segs - 1 ? [x2, y2] : e(c2, s2);
    out.push([p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]]);
    a = a2;
  }
  return out;
}

/** Parse a path's `d` into absolute M / L / C / Z commands. */
export function parsePath(d) {
  const raw = scan(String(d || ''));
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0;
  let pcx = null, pcy = null, pqx = null, pqy = null; // previous control points for S / T
  for (const { c, a } of raw) {
    const rel = c === c.toLowerCase();
    const up = c.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    let keepC = false, keepQ = false;
    if (up === 'M') { x = a[0] + ox; y = a[1] + oy; sx = x; sy = y; out.push({ c: 'M', x, y }); }
    else if (up === 'L') { x = a[0] + ox; y = a[1] + oy; out.push({ c: 'L', x, y }); }
    else if (up === 'H') { x = a[0] + ox; out.push({ c: 'L', x, y }); }
    else if (up === 'V') { y = a[0] + oy; out.push({ c: 'L', x, y }); }
    else if (up === 'C') {
      out.push({ c: 'C', x1: a[0] + ox, y1: a[1] + oy, x2: a[2] + ox, y2: a[3] + oy, x: a[4] + ox, y: a[5] + oy });
      pcx = a[2] + ox; pcy = a[3] + oy; x = a[4] + ox; y = a[5] + oy; keepC = true;
    } else if (up === 'S') {
      const x1 = pcx === null ? x : 2 * x - pcx, y1 = pcy === null ? y : 2 * y - pcy;
      out.push({ c: 'C', x1, y1, x2: a[0] + ox, y2: a[1] + oy, x: a[2] + ox, y: a[3] + oy });
      pcx = a[0] + ox; pcy = a[1] + oy; x = a[2] + ox; y = a[3] + oy; keepC = true;
    } else if (up === 'Q' || up === 'T') {
      let qx, qy, ex, ey;
      if (up === 'Q') { qx = a[0] + ox; qy = a[1] + oy; ex = a[2] + ox; ey = a[3] + oy; }
      else { qx = pqx === null ? x : 2 * x - pqx; qy = pqy === null ? y : 2 * y - pqy; ex = a[0] + ox; ey = a[1] + oy; }
      out.push({ c: 'C', x1: x + (2 / 3) * (qx - x), y1: y + (2 / 3) * (qy - y), x2: ex + (2 / 3) * (qx - ex), y2: ey + (2 / 3) * (qy - ey), x: ex, y: ey });
      pqx = qx; pqy = qy; x = ex; y = ey; keepQ = true;
    } else if (up === 'A') {
      const ex = a[5] + ox, ey = a[6] + oy;
      for (const s of arcToCubics(x, y, a[0], a[1], a[2], a[3], a[4], ex, ey)) {
        out.push({ c: 'C', x1: s[0], y1: s[1], x2: s[2], y2: s[3], x: s[4], y: s[5] });
      }
      x = ex; y = ey;
    } else if (up === 'Z') { out.push({ c: 'Z' }); x = sx; y = sy; }
    if (!keepC) { pcx = null; pcy = null; }
    if (!keepQ) { pqx = null; pqy = null; }
  }
  return out;
}

/** Flatten parsed commands into polylines: [{ pts: [x,y,...], closed }]. */
export function flattenPath(cmds, segments = 24) {
  const subs = [];
  let cur = null;
  let x = 0, y = 0;
  for (const k of cmds) {
    if (k.c === 'M') { cur = { pts: [k.x, k.y], closed: false }; subs.push(cur); x = k.x; y = k.y; }
    else if (!cur) continue;
    else if (k.c === 'L') { cur.pts.push(k.x, k.y); x = k.x; y = k.y; }
    else if (k.c === 'C') {
      for (let i = 1; i <= segments; i++) {
        const t = i / segments, u = 1 - t;
        const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
        cur.pts.push(a * x + b * k.x1 + c * k.x2 + d * k.x, a * y + b * k.y1 + c * k.y2 + d * k.y);
      }
      x = k.x; y = k.y;
    } else if (k.c === 'Z') {
      cur.pts.push(cur.pts[0], cur.pts[1]);
      cur.closed = true;
      x = cur.pts[0]; y = cur.pts[1];
      cur = { pts: [x, y], closed: false };
      subs.push(cur);
    }
  }
  return subs.filter((s) => s.pts.length >= 4);
}

export function polylineLength(subs) {
  let total = 0;
  for (const s of subs) {
    const p = s.pts;
    for (let i = 2; i < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  }
  return total;
}

/** Trace the part of the polylines between two lengths onto a path-like target (ctx or Path2D). */
export function tracePartial(target, subs, from, to) {
  let walked = 0;
  for (const s of subs) {
    const p = s.pts;
    let started = false;
    for (let i = 2; i < p.length; i += 2) {
      const x0 = p[i - 2], y0 = p[i - 1], x1 = p[i], y1 = p[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      const a = walked, b = walked + len;
      walked = b;
      if (b <= from || a >= to || len === 0) { if (a >= to) return; continue; }
      const t0 = Math.max(0, (from - a) / len), t1 = Math.min(1, (to - a) / len);
      if (!started) { target.moveTo(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0); started = true; }
      target.lineTo(x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1);
    }
  }
}

const lengthCache = new Map();
/** Flattened form of a path string, cached. */
export function flattened(d) {
  let v = lengthCache.get(d);
  if (!v) {
    const subs = flattenPath(parsePath(d));
    v = { subs, length: polylineLength(subs) };
    if (lengthCache.size > 500) lengthCache.clear();
    lengthCache.set(d, v);
  }
  return v;
}

/** Total length of a path string, for compositions that want to animate along it. */
export function getPathLength(d) {
  return flattened(String(d)).length;
}

/** Point at a fraction (0-1) along a path string: { x, y, angle }. */
export function getPointAtLength(d, fraction) {
  const { subs, length } = flattened(String(d));
  const target = Math.min(1, Math.max(0, fraction)) * length;
  let walked = 0;
  let last = { x: 0, y: 0, angle: 0 };
  for (const s of subs) {
    const p = s.pts;
    for (let i = 2; i < p.length; i += 2) {
      const x0 = p[i - 2], y0 = p[i - 1], x1 = p[i], y1 = p[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len === 0) continue;
      const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
      if (walked + len >= target) {
        const t = (target - walked) / len;
        return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, angle };
      }
      walked += len;
      last = { x: x1, y: y1, angle };
    }
  }
  return last;
}
