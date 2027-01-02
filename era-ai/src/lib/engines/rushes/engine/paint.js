// Draws a laid-out tree onto a 2D canvas. One call paints one frame.
import { parseColor, rgbaString } from './color.js';
import { drawTextNode, textContent } from './text.js';
import { flattened, tracePartial } from './svgpath.js';
import { lint } from './jsx.js';

// ---- small parsers ----------------------------------------------------------

function splitTop(str, sep = ',') {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === sep && depth === 0) { out.push(str.slice(start, i).trim()); start = i + 1; }
  }
  out.push(str.slice(start).trim());
  return out.filter((s) => s.length);
}

function angleOf(v) {
  if (typeof v === 'number') return (v * Math.PI) / 180; // bare numbers are degrees
  const s = String(v).trim();
  const n = parseFloat(s);
  if (!isFinite(n)) return 0;
  if (s.endsWith('rad')) return n;
  if (s.endsWith('turn')) return n * 2 * Math.PI;
  if (s.endsWith('grad')) return (n * Math.PI) / 200;
  return (n * Math.PI) / 180;
}

function lenPct(v, ref) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = parseFloat(v);
    if (!isFinite(n)) return 0;
    return v.trim().endsWith('%') ? (n / 100) * ref : n;
  }
  return 0;
}

const transformCache = new Map();
function parseTransformString(str) {
  let ops = transformCache.get(str);
  if (ops) return ops;
  ops = [];
  const re = /([a-zA-Z0-9]+)\(([^)]*)\)/g;
  let m;
  while ((m = re.exec(str))) ops.push([m[1], m[2].split(/[\s,]+/).filter(Boolean)]);
  if (transformCache.size > 2000) transformCache.clear();
  transformCache.set(str, ops);
  return ops;
}

function applyOp(ctx, name, a, w, h) {
  switch (name) {
    case 'translate': ctx.translate(lenPct(a[0] ?? 0, w), lenPct(a[1] ?? 0, h)); break;
    case 'translateX': ctx.translate(lenPct(a[0], w), 0); break;
    case 'translateY': ctx.translate(0, lenPct(a[0], h)); break;
    case 'scale': { const x = Number(a[0]); const y = a[1] === undefined ? x : Number(a[1]); if (isFinite(x) && isFinite(y)) ctx.scale(x, y); break; }
    case 'scaleX': if (isFinite(Number(a[0]))) ctx.scale(Number(a[0]), 1); break;
    case 'scaleY': if (isFinite(Number(a[0]))) ctx.scale(1, Number(a[0])); break;
    case 'rotate': case 'rotateZ': ctx.rotate(angleOf(a[0])); break;
    case 'skewX': ctx.transform(1, 0, Math.tan(angleOf(a[0])), 1, 0, 0); break;
    case 'skewY': ctx.transform(1, Math.tan(angleOf(a[0])), 0, 1, 0, 0); break;
    case 'skew': ctx.transform(1, Math.tan(angleOf(a[1] ?? 0)), Math.tan(angleOf(a[0])), 1, 0, 0); break;
    case 'matrix': if (a.length >= 6) ctx.transform(+a[0], +a[1], +a[2], +a[3], +a[4], +a[5]); break;
    default: break; // 3D transforms and unknown functions are ignored
  }
}

function hasTransform(s) {
  return s.transform !== undefined || s.scale !== undefined || s.rotate !== undefined || s.translate !== undefined ||
    s.translateX !== undefined || s.translateY !== undefined || s.scaleX !== undefined || s.scaleY !== undefined;
}

function applyTransform(ctx, s, w, h) {
  // Individual properties first (as in CSS), then the transform list.
  if (s.translate !== undefined) {
    const p = Array.isArray(s.translate) ? s.translate : String(s.translate).split(/[\s,]+/);
    ctx.translate(lenPct(p[0] ?? 0, w), lenPct(p[1] ?? 0, h));
  }
  if (s.translateX !== undefined || s.translateY !== undefined) ctx.translate(lenPct(s.translateX ?? 0, w), lenPct(s.translateY ?? 0, h));
  if (s.rotate !== undefined) ctx.rotate(angleOf(s.rotate));
  if (s.scale !== undefined) { const n = Number(s.scale); if (isFinite(n)) ctx.scale(n, n); }
  if (s.scaleX !== undefined || s.scaleY !== undefined) {
    const x = Number(s.scaleX ?? 1), y = Number(s.scaleY ?? 1);
    if (isFinite(x) && isFinite(y)) ctx.scale(x, y);
  }
  const t = s.transform;
  if (Array.isArray(t)) {
    for (const op of t) {
      if (!op || typeof op !== 'object') continue;
      for (const name in op) {
        const v = op[name];
        applyOp(ctx, name, Array.isArray(v) ? v : [v], w, h);
      }
    }
  } else if (typeof t === 'string' && t !== 'none') {
    for (const [name, args] of parseTransformString(t)) applyOp(ctx, name, args, w, h);
  }
}

function originOf(v, w, h) {
  if (Array.isArray(v)) return [lenPct(v[0], w), lenPct(v[1], h)];
  if (typeof v !== 'string') return [w / 2, h / 2];
  const parts = v.trim().split(/\s+/);
  let x = w / 2, y = h / 2;
  const kx = { left: 0, center: w / 2, right: w }, ky = { top: 0, center: h / 2, bottom: h };
  if (parts.length === 1) {
    const p = parts[0];
    if (p in kx) x = kx[p];
    else if (p in ky) y = ky[p];
    else x = lenPct(p, w);
  } else {
    let [a, b] = parts;
    if (a in ky && !(a in kx) || (b in kx && !(b in ky))) [a, b] = [b, a];
    x = a in kx ? kx[a] : lenPct(a, w);
    y = b in ky ? ky[b] : lenPct(b, h);
  }
  return [x, y];
}

const gradientCache = new Map();
function parseStops(parts) {
  const stops = [];
  for (const part of parts) {
    const m = /^(.*?)(?:\s+(-?[\d.]+)(%|px)?)?$/.exec(part.trim());
    let colorStr = part.trim(), pos;
    if (m && m[2] !== undefined && parseColor(m[1].trim())) {
      colorStr = m[1].trim();
      pos = { v: parseFloat(m[2]), unit: m[3] || 'px' };
    }
    const color = parseColor(colorStr);
    if (!color) continue;
    stops.push({ color, pos });
  }
  return stops;
}

function parseGradient(str) {
  let g = gradientCache.get(str);
  if (g !== undefined) return g;
  g = null;
  const m = /^(repeating-)?(linear|radial|conic)-gradient\((.*)\)$/s.exec(str.trim());
  if (m) {
    const parts = splitTop(m[3]);
    const type = m[2];
    let head = null;
    if (parts.length && !parseColor(parts[0].split(/\s+(?=-?[\d.]+(%|px)?$)/)[0].trim())) head = parts.shift();
    g = { type, head: head ? head.trim() : '', stops: parseStops(parts) };
    if (g.stops.length < 1) g = null;
  }
  if (gradientCache.size > 500) gradientCache.clear();
  gradientCache.set(str, g);
  return g;
}

function stopOffsets(stops, length) {
  const n = stops.length;
  const pos = stops.map((s) => (s.pos ? (s.pos.unit === '%' ? s.pos.v / 100 : length > 0 ? s.pos.v / length : 0) : undefined));
  if (pos[0] === undefined) pos[0] = 0;
  if (pos[n - 1] === undefined) pos[n - 1] = 1;
  let i = 0;
  while (i < n) {
    if (pos[i] !== undefined) { i++; continue; }
    let j = i;
    while (pos[j] === undefined) j++;
    const a = pos[i - 1], b = pos[j];
    for (let k = i; k < j; k++) pos[k] = a + ((b - a) * (k - i + 1)) / (j - i + 1);
    i = j;
  }
  let last = 0;
  return pos.map((p) => { last = Math.min(1, Math.max(last, p)); return last; });
}

function positionOf(str, w, h) {
  const p = str.trim().split(/\s+/);
  const kx = { left: 0, center: w / 2, right: w }, ky = { top: 0, center: h / 2, bottom: h };
  let x = w / 2, y = h / 2;
  if (p.length === 1) {
    if (p[0] in kx) x = kx[p[0]];
    else if (p[0] in ky) y = ky[p[0]];
    else x = lenPct(p[0], w);
  } else if (p.length >= 2) {
    let [a, b] = p;
    if ((a in ky && !(a in kx)) || (b in kx && !(b in ky))) [a, b] = [b, a];
    x = a in kx ? kx[a] : lenPct(a, w);
    y = b in ky ? ky[b] : lenPct(b, h);
  }
  return [x, y];
}

/** Fill the current path with a CSS gradient string. Returns false if it could not be parsed. */
function fillGradient(ctx, str, w, h, path) {
  const g = parseGradient(str);
  if (!g) return false;
  const add = (grad, length) => {
    const offs = stopOffsets(g.stops, length);
    g.stops.forEach((s, i) => grad.addColorStop(offs[i], rgbaString(s.color)));
    return grad;
  };
  if (g.type === 'linear') {
    let ang = Math.PI; // default: to bottom
    const head = g.head;
    if (head.startsWith('to ')) {
      const d = head.slice(3).trim().split(/\s+/);
      const has = (k) => d.includes(k);
      const corner = Math.atan2(w, h);
      if (has('top') && has('right')) ang = corner;
      else if (has('bottom') && has('right')) ang = Math.PI - corner;
      else if (has('bottom') && has('left')) ang = Math.PI + corner;
      else if (has('top') && has('left')) ang = 2 * Math.PI - corner;
      else if (has('top')) ang = 0;
      else if (has('right')) ang = Math.PI / 2;
      else if (has('left')) ang = (3 * Math.PI) / 2;
    } else if (head) ang = angleOf(head);
    const dx = Math.sin(ang), dy = -Math.cos(ang);
    const L = Math.abs(w * dx) + Math.abs(h * dy);
    const cx = w / 2, cy = h / 2;
    ctx.fillStyle = add(ctx.createLinearGradient(cx - (dx * L) / 2, cy - (dy * L) / 2, cx + (dx * L) / 2, cy + (dy * L) / 2), L);
    ctx.fill(path);
    return true;
  }
  if (g.type === 'radial') {
    const head = g.head;
    const at = head.includes('at ') ? head.slice(head.indexOf('at ') + 3) : '';
    const [cx, cy] = at ? positionOf(at, w, h) : [w / 2, h / 2];
    const circle = /\bcircle\b/.test(head);
    const dxMax = Math.max(cx, w - cx), dyMax = Math.max(cy, h - cy);
    const dxMin = Math.min(cx, w - cx), dyMin = Math.min(cy, h - cy);
    let rx, ry;
    const explicit = /(^|\s)(-?[\d.]+)(px|%)?(\s+(-?[\d.]+)(px|%)?)?(\s|$)/.exec(head.replace(/at .*/, '').replace(/circle|ellipse/g, '').trim());
    if (/closest-side/.test(head)) { rx = dxMin; ry = dyMin; }
    else if (/farthest-side/.test(head)) { rx = dxMax; ry = dyMax; }
    else if (/closest-corner/.test(head)) { rx = dxMin * Math.SQRT2; ry = dyMin * Math.SQRT2; }
    else if (explicit && explicit[2] !== undefined) {
      rx = explicit[3] === '%' ? (parseFloat(explicit[2]) / 100) * w : parseFloat(explicit[2]);
      ry = explicit[5] !== undefined ? (explicit[6] === '%' ? (parseFloat(explicit[5]) / 100) * h : parseFloat(explicit[5])) : rx;
    } else { rx = dxMax * Math.SQRT2; ry = dyMax * Math.SQRT2; }
    if (circle) {
      const r = explicit && explicit[2] !== undefined ? rx : /side/.test(head) ? (/closest/.test(head) ? Math.min(dxMin, dyMin) : Math.max(dxMax, dyMax)) : Math.hypot(/closest/.test(head) ? dxMin : dxMax, /closest/.test(head) ? dyMin : dyMax);
      rx = r; ry = r;
    }
    rx = Math.max(rx, 0.01); ry = Math.max(ry, 0.01);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = add(ctx.createRadialGradient(cx, cy, 0, cx, cy, rx), rx);
    // The path was built in unscaled space, so undo the scale for the fill geometry.
    const inv = new Path2D();
    inv.addPath(path, new DOMMatrix([1, 0, 0, rx / ry, 0, cy - (cy * rx) / ry]));
    ctx.fill(inv);
    ctx.restore();
    return true;
  }
  if (g.type === 'conic' && ctx.createConicGradient) {
    const head = g.head;
    const from = /from\s+(-?[\d.]+(deg|rad|turn|grad)?)/.exec(head);
    const at = head.includes('at ') ? head.slice(head.indexOf('at ') + 3) : '';
    const [cx, cy] = at ? positionOf(at, w, h) : [w / 2, h / 2];
    ctx.fillStyle = add(ctx.createConicGradient((from ? angleOf(from[1]) : 0) - Math.PI / 2, cx, cy), 1);
    ctx.fill(path);
    return true;
  }
  return false;
}

const shadowCache = new Map();
function parseShadows(str) {
  let v = shadowCache.get(str);
  if (v) return v;
  v = [];
  for (const part of splitTop(str)) {
    if (/\binset\b/.test(part)) continue;
    const cm = /(rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-fA-F]{3,8})/.exec(part);
    let rest = cm ? part.replace(cm[0], ' ') : part;
    let color = cm ? parseColor(cm[0]) : null;
    if (!color) {
      const word = rest.split(/\s+/).find((t) => /^[a-zA-Z]+$/.test(t));
      if (word) { color = parseColor(word); rest = rest.replace(word, ' '); }
    }
    const nums = (rest.match(/-?\d*\.?\d+/g) || []).map(Number);
    v.push({ x: nums[0] || 0, y: nums[1] || 0, blur: Math.max(0, nums[2] || 0), spread: nums[3] || 0, color: color || [0, 0, 0, 0.35] });
  }
  if (shadowCache.size > 500) shadowCache.clear();
  shadowCache.set(str, v);
  return v;
}

function shadowsOf(s) {
  if (typeof s.boxShadow === 'string' && s.boxShadow !== 'none') return parseShadows(s.boxShadow);
  if (s.shadowColor || s.shadowRadius || s.shadowOpacity) {
    const c = parseColor(s.shadowColor || '#000') || [0, 0, 0, 1];
    const off = s.shadowOffset || {};
    const op = s.shadowOpacity === undefined ? 1 : Number(s.shadowOpacity);
    return [{ x: off.width || 0, y: off.height || 0, blur: (Number(s.shadowRadius) || 0) * 2, spread: 0, color: [c[0], c[1], c[2], c[3] * op] }];
  }
  return null;
}

function radiiOf(s, w, h) {
  const lim = Math.min(w, h) / 2;
  const R = (v) => {
    if (v === undefined || v === null) return undefined;
    if (typeof v === 'string' && v.trim().endsWith('%')) return (Math.min(w, h) * parseFloat(v)) / 100;
    const n = parseFloat(v);
    return isFinite(n) ? n : undefined;
  };
  const all = R(s.borderRadius) || 0;
  const tl = R(s.borderTopLeftRadius) ?? all, tr = R(s.borderTopRightRadius) ?? all;
  const br = R(s.borderBottomRightRadius) ?? all, bl = R(s.borderBottomLeftRadius) ?? all;
  if (!tl && !tr && !br && !bl) return null;
  return [tl, tr, br, bl].map((r) => Math.max(0, Math.min(r, lim)));
}

function boxPath(x, y, w, h, radii) {
  const p = new Path2D();
  if (radii && p.roundRect) p.roundRect(x, y, w, h, radii);
  else p.rect(x, y, w, h);
  return p;
}

function deviceVector(ctx, x, y) {
  const m = ctx.getTransform();
  return { x: m.a * x + m.c * y, y: m.b * x + m.d * y, scale: Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) };
}

function aabb(m, w, h) {
  const xs = [m[4], m[0] * w + m[4], m[2] * h + m[4], m[0] * w + m[2] * h + m[4]];
  const ys = [m[5], m[1] * w + m[5], m[3] * h + m[5], m[1] * w + m[3] * h + m[5]];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const BLEND = new Set(['multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity', 'lighter', 'plus-lighter']);

// ---- SVG shapes ---------------------------------------------------------------

function num(v, d = 0) {
  const n = parseFloat(v);
  return isFinite(n) ? n : d;
}

function pointsOf(v) {
  if (Array.isArray(v)) return v.flat().map(Number);
  return String(v || '').trim().split(/[\s,]+/).map(Number).filter((n) => isFinite(n));
}

function shapeToD(type, p) {
  switch (type) {
    case 'Path': return String(p.d || '');
    case 'Rect': {
      const x = num(p.x), y = num(p.y), w = num(p.width), h = num(p.height);
      let rx = p.rx !== undefined ? num(p.rx) : p.ry !== undefined ? num(p.ry) : 0;
      let ry = p.ry !== undefined ? num(p.ry) : rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!(w > 0) || !(h > 0)) return '';
      if (rx <= 0 || ry <= 0) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    case 'Circle': {
      const cx = num(p.cx), cy = num(p.cy), r = num(p.r);
      if (!(r > 0)) return '';
      return `M${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}Z`;
    }
    case 'Ellipse': {
      const cx = num(p.cx), cy = num(p.cy), rx = num(p.rx), ry = num(p.ry);
      if (!(rx > 0) || !(ry > 0)) return '';
      return `M${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}Z`;
    }
    case 'Line': return `M${num(p.x1)} ${num(p.y1)}L${num(p.x2)} ${num(p.y2)}`;
    case 'Polyline': case 'Polygon': {
      const pts = pointsOf(p.points);
      if (pts.length < 4) return '';
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i + 1 < pts.length; i += 2) d += `L${pts[i]} ${pts[i + 1]}`;
      return type === 'Polygon' ? d + 'Z' : d;
    }
    default: return '';
  }
}

const INHERITED = ['fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'strokeDasharray', 'strokeDashoffset', 'fillOpacity', 'strokeOpacity', 'fillRule', 'color', 'strokeMiterlimit'];

function paintOf(v, inh) {
  if (v === undefined || v === null || v === 'none' || v === 'transparent') return null;
  if (v === 'currentColor') v = inh.color || '#000';
  return parseColor(v);
}

function drawShape(ctx, sh, inh) {
  const p = sh.props || {};
  const st = { ...inh };
  for (const k of INHERITED) if (p[k] !== undefined) st[k] = p[k];
  const opacity = p.opacity === undefined ? 1 : Math.min(1, Math.max(0, Number(p.opacity)));
  if (!(opacity > 0)) return;
  ctx.save();
  if (p.transform !== undefined) {
    const o = p.origin !== undefined ? pointsOf(p.origin) : p.transformOrigin !== undefined ? pointsOf(p.transformOrigin) : null;
    if (o && o.length >= 2) ctx.translate(o[0], o[1]);
    applyTransform(ctx, { transform: p.transform }, 0, 0);
    if (o && o.length >= 2) ctx.translate(-o[0], -o[1]);
  }
  if (opacity < 1) ctx.globalAlpha *= opacity;
  if (sh.type === 'G') {
    for (const c of sh.children) drawShape(ctx, c, st);
    ctx.restore();
    return;
  }
  const d = shapeToD(sh.type, p);
  if (d) {
    const path = new Path2D(d);
    const fill = sh.type === 'Line' ? null : paintOf(st.fill, st);
    if (fill) {
      const fo = st.fillOpacity === undefined ? 1 : Number(st.fillOpacity);
      ctx.fillStyle = rgbaString([fill[0], fill[1], fill[2], fill[3] * fo]);
      ctx.fill(path, st.fillRule === 'evenodd' ? 'evenodd' : 'nonzero');
    }
    const stroke = paintOf(st.stroke, st);
    const sw = num(st.strokeWidth, 1);
    if (stroke && sw > 0) {
      const so = st.strokeOpacity === undefined ? 1 : Number(st.strokeOpacity);
      ctx.strokeStyle = rgbaString([stroke[0], stroke[1], stroke[2], stroke[3] * so]);
      ctx.lineWidth = sw;
      ctx.lineCap = st.strokeLinecap || 'butt';
      ctx.lineJoin = st.strokeLinejoin || 'miter';
      if (st.strokeMiterlimit !== undefined) ctx.miterLimit = num(st.strokeMiterlimit, 4);
      let dash = st.strokeDasharray;
      let factor = 1;
      if (p.pathLength !== undefined && num(p.pathLength) > 0) factor = flattened(d).length / num(p.pathLength);
      if (dash !== undefined && dash !== 'none') {
        const arr = pointsOf(dash).map((v) => Math.max(0, v * factor));
        if (arr.length && arr.some((v) => v > 0)) {
          ctx.setLineDash(arr);
          ctx.lineDashOffset = num(st.strokeDashoffset) * factor;
        }
      }
      const prog = p.progress;
      if (prog !== undefined) {
        const t = Math.min(1, Math.max(0, Number(prog) || 0));
        if (t > 0) {
          const f = flattened(d);
          const start = Math.min(1, Math.max(0, Number(p.progressStart) || 0));
          ctx.beginPath();
          tracePartial(ctx, f.subs, f.length * start, f.length * t);
          ctx.stroke();
        }
      } else ctx.stroke(path);
    }
  }
  ctx.restore();
}

function drawSvg(ctx, node, e) {
  const p = node.props;
  const iw = node._iw, ih = node._ih;
  if (!(iw > 0) || !(ih > 0)) return;
  ctx.save();
  ctx.translate(e.bl + e.pl, e.bt + e.pt);
  let vb = typeof p.viewBox === 'string' ? p.viewBox.trim().split(/[\s,]+/).map(Number) : null;
  if (!vb || vb.length !== 4 || !(vb[2] > 0) || !(vb[3] > 0)) vb = [0, 0, iw, ih];
  const par = String(p.preserveAspectRatio || 'xMidYMid meet');
  if (par === 'none') ctx.scale(iw / vb[2], ih / vb[3]);
  else {
    const sc = par.includes('slice') ? Math.max(iw / vb[2], ih / vb[3]) : Math.min(iw / vb[2], ih / vb[3]);
    const ax = par.includes('xMin') ? 0 : par.includes('xMax') ? 1 : 0.5;
    const ay = par.includes('YMin') ? 0 : par.includes('YMax') ? 1 : 0.5;
    ctx.translate((iw - vb[2] * sc) * ax, (ih - vb[3] * sc) * ay);
    ctx.scale(sc, sc);
  }
  ctx.translate(-vb[0], -vb[1]);
  const inh = { fill: p.fill ?? '#000', stroke: p.stroke ?? 'none', strokeWidth: p.strokeWidth ?? 1, color: p.color ?? node.style.color ?? '#000' };
  for (const k of ['strokeLinecap', 'strokeLinejoin', 'fillOpacity', 'strokeOpacity', 'fillRule']) if (p[k] !== undefined) inh[k] = p[k];
  for (const c of node.children) drawShape(ctx, c, inh);
  ctx.restore();
}

// ---- boxes -------------------------------------------------------------------

function drawImageContent(ctx, node, e, env, radii) {
  const p = node.props;
  let src = p.src ?? p.source;
  if (src && typeof src === 'object') src = src.uri;
  const bm = src !== undefined ? env.assets.get(String(src)) : null;
  const x = e.bl + e.pl, y = e.bt + e.pt, w = node._iw, h = node._ih;
  if (!(w > 0) || !(h > 0)) return;
  ctx.save();
  ctx.clip(boxPath(0, 0, node.w, node.h, radii));
  if (!bm) {
    lint('missing-asset', src ? `The image "${String(src).slice(0, 60)}" is not in this project's assets.` : '<Image> needs a src.', node.line);
    ctx.fillStyle = 'rgba(128,128,128,0.25)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(128,128,128,0.7)';
    ctx.lineWidth = Math.max(2, Math.min(w, h) / 100);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.restore();
    return;
  }
  const bw = bm.width || bm.displayWidth, bh = bm.height || bm.displayHeight;
  const fit = node.style.objectFit ?? p.resizeMode ?? p.fit ?? 'cover';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fit === 'contain' || fit === 'center' || fit === 'none' || fit === 'scale-down') {
    let sc = Math.min(w / bw, h / bh);
    if (fit === 'center' || fit === 'none') sc = 1;
    if (fit === 'scale-down') sc = Math.min(1, sc);
    const dw = bw * sc, dh = bh * sc;
    ctx.drawImage(bm, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else if (fit === 'stretch' || fit === 'fill') {
    ctx.drawImage(bm, x, y, w, h);
  } else {
    const sc = Math.max(w / bw, h / bh);
    const sw = w / sc, sh = h / sc;
    ctx.drawImage(bm, (bw - sw) / 2, (bh - sh) / 2, sw, sh, x, y, w, h);
  }
  ctx.restore();
}

function drawBorders(ctx, node, e, radii) {
  const s = node.style;
  const { bt, br, bb, bl } = e;
  if (!bt && !br && !bb && !bl) return;
  const w = node.w, h = node.h;
  const col = (v) => rgbaString(parseColor(v ?? s.borderColor ?? '#000') || [0, 0, 0, 1]);
  if (bt === br && br === bb && bb === bl) {
    const half = bt / 2;
    const rr = radii ? radii.map((r) => Math.max(0, r - half)) : null;
    ctx.strokeStyle = col(s.borderColor);
    ctx.lineWidth = bt;
    if (s.borderStyle === 'dashed') ctx.setLineDash([bt * 3, bt * 2]);
    else if (s.borderStyle === 'dotted') { ctx.setLineDash([0, bt * 2]); ctx.lineCap = 'round'; }
    ctx.stroke(boxPath(half, half, w - bt, h - bt, rr));
    ctx.setLineDash([]);
    return;
  }
  if (bt) { ctx.fillStyle = col(s.borderTopColor); ctx.fillRect(0, 0, w, bt); }
  if (bb) { ctx.fillStyle = col(s.borderBottomColor); ctx.fillRect(0, h - bb, w, bb); }
  if (bl) { ctx.fillStyle = col(s.borderLeftColor); ctx.fillRect(0, 0, bl, h); }
  if (br) { ctx.fillStyle = col(s.borderRightColor); ctx.fillRect(w - br, 0, br, h); }
}

function drawShadows(ctx, shadows, w, h, radii) {
  const FAR = 20000; // device pixels: the caster is drawn off-canvas so only its shadow lands
  for (let i = shadows.length - 1; i >= 0; i--) {
    const sh = shadows[i];
    if (!(sh.color[3] > 0)) continue;
    const d = deviceVector(ctx, sh.x, sh.y);
    const sp = sh.spread;
    const rr = radii ? radii.map((r) => Math.max(0, r + sp)) : sp > 0 ? [sp, sp, sp, sp] : null;
    ctx.save();
    // Keep the shadow out from under the box itself (matters for translucent boxes).
    const hole = new Path2D();
    hole.rect(-1e5, -1e5, 2e5, 2e5);
    hole.addPath(boxPath(0, 0, w, h, radii));
    ctx.clip(hole, 'evenodd');
    const m = ctx.getTransform();
    ctx.setTransform(m.a, m.b, m.c, m.d, m.e - FAR, m.f);
    ctx.shadowColor = rgbaString(sh.color);
    ctx.shadowBlur = sh.blur * d.scale;
    ctx.shadowOffsetX = d.x + FAR;
    ctx.shadowOffsetY = d.y;
    ctx.fillStyle = '#000';
    ctx.fill(boxPath(-sp, -sp, w + sp * 2, h + sp * 2, rr));
    ctx.restore();
  }
}

function scaleFilter(filter, k) {
  return filter.replace(/(-?\d*\.?\d+)px/g, (m, n) => Number(n) * k + 'px');
}

function hasOwnBox(s) {
  return !!(s.backgroundColor || s.background || s.backgroundImage || s.borderWidth || s.borderTopWidth || s.borderBottomWidth || s.borderLeftWidth || s.borderRightWidth || s.boxShadow || s.shadowColor);
}

// `backdropFilter: 'blur(18px)'`: what is already on the frame shows through the element, blurred: frosted glass.
// It is read from the frame itself (not from a layer an element is being drawn into while it fades), so the
// glass fades with its element instead of popping in when the fade ends. Only the element's own box is blurred.
function drawBackdrop(ctx, s, w, h, radii, st) {
  const m = typeof s.backdropFilter === 'string' ? /blur\(\s*([\d.]+)px\s*\)/.exec(s.backdropFilter) : null;
  const base = st.base;
  if (!m || !base) return;
  const t = ctx.getTransform();
  const k = Math.hypot(t.a, t.b) || 1;
  const r = Math.min(80, Number(m[1]) || 0) * k;
  if (r < 0.3) return;
  const xs = [t.e, t.a * w + t.e, t.c * h + t.e, t.a * w + t.c * h + t.e];
  const ys = [t.f, t.b * w + t.f, t.d * h + t.f, t.b * w + t.d * h + t.f];
  const pad = Math.ceil(r * 2);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - pad), y0 = Math.max(0, Math.floor(Math.min(...ys)) - pad);
  const x1 = Math.min(base.width, Math.ceil(Math.max(...xs)) + pad), y1 = Math.min(base.height, Math.ceil(Math.max(...ys)) + pad);
  if (x1 - x0 < 2 || y1 - y0 < 2) return;
  ctx.save();
  ctx.clip(boxPath(0, 0, w, h, radii));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${r}px)`;
  ctx.globalAlpha = 1;
  ctx.drawImage(base, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
}

/**
 * 6.0, WCAG 2.x fallback (spec section 6): before words are drawn, the picture under them is measured. When their
 * colour would read below 4.5:1 against it, and no outline of their own carries them (a stroke of 4 % of the size
 * or more, in a colour that does reach 4.5:1), a soft scrim goes behind them: 56 % black over the picture blurred
 * by 12 px, its edges clamped (the blur is taken from a margin round it), its corners round. It hugs the words: it
 * is not a box behind the graphic. QA_VIS_02 measures the result.
 */
export const SCRIM = { alpha: 0.56, blurPx: 12, min: 4.5 };
const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
function legibleScrim(ctx, node, st, w, h) {
  const s = node.style;
  const fill = parseColor(s.color || '#000000');
  if (!fill || fill[3] < 0.5 || !st.base) return;
  const lf = lum([fill[0], fill[1], fill[2]]);
  const sw = Number(s.strokeWidth ?? s.textStrokeWidth ?? 0), sc = parseColor(s.strokeColor ?? s.textStrokeColor ?? '');
  const fs = Number(s.fontSize) || 16;
  if (sw >= fs * 0.04 && sc && sc[3] > 0.8 && ratio(lf, lum(sc)) >= SCRIM.min) return;
  const m = ctx.getTransform();
  const xs = [m.e, m.e + m.a * w, m.e + m.c * h, m.e + m.a * w + m.c * h], ys = [m.f, m.f + m.b * w, m.f + m.d * h, m.f + m.b * w + m.d * h];
  const cw = st.base.width, ch = st.base.height;
  const x0 = Math.max(0, Math.floor(Math.min(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const x1 = Math.min(cw, Math.ceil(Math.max(...xs))), y1 = Math.min(ch, Math.ceil(Math.max(...ys)));
  if (x1 - x0 < 2 || y1 - y0 < 2) return;
  let data;
  try { data = st.base.getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data; } catch { return; }
  let sum = 0, n = 0;
  for (let i = 0; i < data.length; i += 4 * 7) { sum += lum([data[i], data[i + 1], data[i + 2]]); n++; }
  if (!n || ratio(lf, sum / n) >= SCRIM.min) return;
  const pad = fs * 0.28, r = fs * 0.32;
  const sc2 = Math.hypot(m.a, m.b) || 1;
  ctx.save();
  ctx.clip(boxPath(-pad, -pad * 0.55, w + pad * 2, h + pad * 1.1, [r, r, r, r]));
  // The blurred picture, from a margin round the scrim so its edges hold their colour (edge clamped).
  const mg = SCRIM.blurPx * 2 * sc2;
  const bx = Math.max(0, x0 - mg), by = Math.max(0, y0 - mg), bw = Math.min(cw, x1 + mg) - bx, bh = Math.min(ch, y1 + mg) - by;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${Math.round(SCRIM.blurPx * sc2)}px)`;
  try { ctx.drawImage(st.base, bx, by, bw, bh, bx, by, bw, bh); } catch { /* a tainted canvas: the scrim alone */ }
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(0,0,0,${SCRIM.alpha})`;
  ctx.fillRect(bx, by, bw, bh);
  ctx.restore();
}

function drawSelf(ctx, node, st) {
  const s = node.style, e = node._e, w = node.w, h = node.h;
  const radii = radiiOf(s, w, h);
  if (w > 0 && h > 0) {
    const shadows = shadowsOf(s);
    if (shadows && shadows.length) drawShadows(ctx, shadows, w, h, radii);
    if (s.backdropFilter) drawBackdrop(ctx, s, w, h, radii, st);
    let bg = s.backgroundColor;
    let img = s.backgroundImage;
    if (typeof s.background === 'string') {
      if (/gradient\(/.test(s.background)) img = img ?? s.background;
      else bg = bg ?? s.background;
    }
    if (bg !== undefined && bg !== null && bg !== 'none') {
      const c = parseColor(bg);
      if (c) { if (c[3] > 0) { ctx.fillStyle = rgbaString(c); ctx.fill(boxPath(0, 0, w, h, radii)); } }
      else lint('bad-color', `"${String(bg).slice(0, 40)}" is not a colour.`, node.line);
    }
    if (typeof img === 'string' && img !== 'none') {
      const layers = splitTop(img);
      const path = boxPath(0, 0, w, h, radii);
      for (let i = layers.length - 1; i >= 0; i--) {
        if (!fillGradient(ctx, layers[i], w, h, path)) lint('bad-gradient', `This background could not be read: ${layers[i].slice(0, 50)}`, node.line);
      }
    }
    if (node.type === 'Image' || node.type === 'Video') drawImageContent(ctx, node, e, st.env, radii);
    drawBorders(ctx, node, e, radii);
  }
  if (node.type === 'Text') {
    if (st.env.legible && !st.textEnv.hideText && w > 0 && h > 0 && s.legible !== false) legibleScrim(ctx, node, st, w, h);
    ctx.save();
    ctx.translate(e.bl + e.pl, e.bt + e.pt);
    drawTextNode(ctx, node, st.textEnv);
    ctx.restore();
  } else if (node.type === 'Svg') {
    drawSvg(ctx, node, e);
  } else if (node.type === 'View' && node.children.length) {
    const clip = s.overflow === 'hidden' || s.overflow === 'clip';
    let prevClip = st.clip;
    if (clip) {
      ctx.save();
      const inner = radii ? radii.map((r, i) => Math.max(0, r - [e.bl, e.br, e.br, e.bl][i])) : null;
      ctx.clip(boxPath(e.bl, e.bt, w - e.bl - e.br, h - e.bt - e.bb, inner));
      if (st.collect) {
        const m = frameMatrix(ctx, st);
        const b = aabb(m, w, h);
        st.clip = prevClip ? [Math.max(b[0], prevClip[0]), Math.max(b[1], prevClip[1]), Math.min(b[2], prevClip[2]), Math.min(b[3], prevClip[3])] : b;
      }
    }
    let kids = node.children;
    if (kids.some((k) => k.style.zIndex !== undefined)) {
      kids = kids.map((k, i) => [k, i]).sort((a, b) => (Number(a[0].style.zIndex) || 0) - (Number(b[0].style.zIndex) || 0) || a[1] - b[1]).map((p) => p[0]);
    }
    for (const k of kids) paintNode(ctx, k, st);
    if (clip) { ctx.restore(); st.clip = prevClip; }
  }
}

function frameMatrix(ctx, st) {
  const m = ctx.getTransform();
  const k = 1 / st.env.scale;
  return [m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k];
}

function collectInfo(ctx, node, st, alpha) {
  const m = frameMatrix(ctx, st);
  const info = { id: node.id, type: node.type, line: node.line, w: node.w, h: node.h, m, op: alpha, clip: st.clip, owner: node.owner || '' };
  const s = node.style;
  if (node.type === 'Text') {
    const L = node._text;
    info.text = textContent(node);
    info.color = s.color ?? '#000000';
    info.fs = L ? L.baseFont.size : Number(s.fontSize) || 16;
    info.family = s.fontFamily || 'Inter';
    info.lines = L ? L.lines.length : 1;
    info.ox = L ? L.overflowX : 0;
    info.oy = L ? L.overflowY : 0;
    info.cut = L ? !!L.truncated : false;
    info.pad = [node._e.bl + node._e.pl, node._e.bt + node._e.pt, node._e.br + node._e.pr, node._e.bb + node._e.pb];
    info.tw = L ? L.width : 0;
    info.th = L ? L.height : 0;
    info.dir = L ? L.dir : 'ltr';
    info.align = s.textAlign || 'auto';
    info.helped = !!(s.strokeWidth || s.textStrokeWidth || s.textShadow || s.textShadowColor || s.backgroundColor || s.background || node.runs.some((r) => r.style && r.style.backgroundColor));
    info.clipMode = s.overflow === 'hidden' ? 'hidden' : '';
  } else {
    if (s.backgroundColor) info.bg = s.backgroundColor;
    // A page: it hides the footage under it, faces and all (kit-pages.jsx).
    if (s.covers) info.page = true;
    if (node.type === 'Image') info.src = node.props.src;
  }
  return info;
}

/**
 * Put a layer on the frame as if the element in it had been turned in depth: rx degrees about its horizontal
 * middle line, ry about its vertical one, seen from `depth` element-widths away. The layer holds the element
 * drawn flat, in the frame's own pixels; a grid of small triangles carries each piece to where it belongs.
 * `M` is the element's matrix (frame pixels from its own), taken before the frame's transform was reset.
 */
export function tiltLayer(ctx, canvas, M, w, h, rx, ry, depth) {
  const ax = (rx * Math.PI) / 180, ay = (ry * Math.PI) / 180;
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
  const d = Math.max(w, h) * Math.max(0.6, depth);
  // Room around the element for its shadow and glow, which were drawn outside its box.
  const mx = w * 0.18 + 24, my = h * 0.18 + 24;
  const warp = (x, y) => {
    // About the middle: turn about the vertical line, then the horizontal one, then see it from d away.
    const px = x - w / 2, py = y - h / 2;
    const x1 = px * cy, z1 = -px * sy;
    const y2 = py * cx - z1 * sx, z2 = py * sx + z1 * cx;
    const f = d / Math.max(d * 0.2, d - z2);
    return [w / 2 + x1 * f, h / 2 + y2 * f];
  };
  const dev = (x, y) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f];
  const N = Math.abs(ry) > 0.05 && Math.abs(rx) > 0.05 ? 10 : 12, NX = Math.abs(ry) > 0.05 ? N : 2, NY = Math.abs(rx) > 0.05 ? N : 2;
  const X = (i) => -mx + ((w + 2 * mx) * i) / NX, Y = (j) => -my + ((h + 2 * my) * j) / NY;
  const tri = (s0, s1, s2, d0, d1, d2) => {
    // The affine map that carries the source triangle onto the destination one.
    const den = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]);
    if (Math.abs(den) < 1e-6) return;
    const a = (d0[0] * (s1[1] - s2[1]) + d1[0] * (s2[1] - s0[1]) + d2[0] * (s0[1] - s1[1])) / den;
    const c = (d0[0] * (s2[0] - s1[0]) + d1[0] * (s0[0] - s2[0]) + d2[0] * (s1[0] - s0[0])) / den;
    const e = (d0[0] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[0] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[0] * (s0[0] * s1[1] - s1[0] * s0[1])) / den;
    const b = (d0[1] * (s1[1] - s2[1]) + d1[1] * (s2[1] - s0[1]) + d2[1] * (s0[1] - s1[1])) / den;
    const dd = (d0[1] * (s2[0] - s1[0]) + d1[1] * (s0[0] - s2[0]) + d2[1] * (s1[0] - s0[0])) / den;
    const f = (d0[1] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[1] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[1] * (s0[0] * s1[1] - s1[0] * s0[1])) / den;
    // Each triangle is drawn a hair larger than it is, so no line of the picture behind shows between two.
    const gx = (d0[0] + d1[0] + d2[0]) / 3, gy = (d0[1] + d1[1] + d2[1]) / 3;
    const grow = (p) => { const vx = p[0] - gx, vy = p[1] - gy, l = Math.hypot(vx, vy) || 1; return [p[0] + (vx / l) * 0.7, p[1] + (vy / l) * 0.7]; };
    const g0 = grow(d0), g1 = grow(d1), g2 = grow(d2);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.lineTo(g1[0], g1[1]); ctx.lineTo(g2[0], g2[1]); ctx.closePath(); ctx.clip();
    ctx.transform(a, b, c, dd, e, f);
    ctx.drawImage(canvas, 0, 0);
    ctx.restore();
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const q = [[X(i), Y(j)], [X(i + 1), Y(j)], [X(i + 1), Y(j + 1)], [X(i), Y(j + 1)]];
    const src = q.map((p) => dev(p[0], p[1])), dst = q.map((p) => { const wp = warp(p[0], p[1]); return dev(wp[0], wp[1]); });
    tri(src[0], src[1], src[2], dst[0], dst[1], dst[2]);
    tri(src[0], src[2], src[3], dst[0], dst[2], dst[3]);
  }
}

function paintNode(ctx, node, st) {
  if (node._hidden) return;
  const s = node.style;
  let opacity = 1;
  if (s.opacity !== undefined) {
    opacity = Number(s.opacity);
    if (isNaN(opacity)) { lint('nan-style', 'opacity is not a number (NaN). Check the maths that produces it.', node.line); opacity = 1; }
    opacity = Math.min(1, Math.max(0, opacity));
  }
  const w = node.w, h = node.h;
  if (isNaN(node.x) || isNaN(node.y) || isNaN(w) || isNaN(h)) {
    lint('nan-style', 'This element has a size or position that is not a number (NaN).', node.line);
    return;
  }
  ctx.save();
  ctx.translate(node.x, node.y);
  if (hasTransform(s)) {
    const [ox, oy] = originOf(s.transformOrigin, w, h);
    ctx.translate(ox, oy);
    applyTransform(ctx, s, w, h);
    ctx.translate(-ox, -oy);
    const t = ctx.getTransform();
    if (isNaN(t.a) || isNaN(t.e) || isNaN(t.f)) {
      lint('nan-style', 'transform contains a value that is not a number (NaN).', node.line);
      ctx.restore();
      return;
    }
  }
  const prevAlpha = st.alpha;
  const alpha = prevAlpha * opacity;
  if (st.collect) st.collect.push(collectInfo(ctx, node, st, alpha));
  if (opacity <= 0.001) { ctx.restore(); return; }

  const filter = typeof s.filter === 'string' && s.filter !== 'none' ? s.filter : null;
  const blend = s.mixBlendMode && BLEND.has(s.mixBlendMode) ? (s.mixBlendMode === 'plus-lighter' ? 'lighter' : s.mixBlendMode) : null;
  const hasKids = (node.type === 'View' && node.children.length > 0) || node.type === 'Svg';
  const composite = (node.type === 'Text' || node.type === 'Image') && hasOwnBox(s);
  // `tilt: [x, y]` (degrees) turns the element in depth, about its middle: it is drawn flat into a layer and the
  // layer is put on the frame in perspective. `tiltDepth` is how far away the eye is, in element widths.
  const tilt = Array.isArray(s.tilt) && (Math.abs(Number(s.tilt[0]) || 0) > 0.05 || Math.abs(Number(s.tilt[1]) || 0) > 0.05) ? [Number(s.tilt[0]) || 0, Number(s.tilt[1]) || 0] : null;
  const needLayer = !!filter || !!tilt || ((opacity < 0.999 || blend) && (hasKids || composite));
  st.alpha = alpha;
  if (needLayer && st.layerDepth < 8) {
    const layer = st.env.layer(st.layerDepth++);
    const lctx = layer.ctx;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
    lctx.save();
    lctx.setTransform(ctx.getTransform());
    drawSelf(lctx, node, st);
    lctx.restore();
    st.layerDepth--;
    const k = deviceVector(ctx, 1, 0).scale;
    const own = ctx.getTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha *= opacity;
    if (filter) ctx.filter = scaleFilter(filter, k);
    if (blend) ctx.globalCompositeOperation = blend;
    if (tilt && st.layerDepth < 8) {
      // The pieces overlap by a hair so nothing shows between them. They are put together on a second layer
      // where a later piece replaces what is under it (never adds to it: a see-through card would show the
      // joins as darker lines), and that layer goes onto the frame in one go.
      const flat = st.env.layer(st.layerDepth + 1);
      const fctx = flat.ctx;
      fctx.save();
      fctx.setTransform(1, 0, 0, 1, 0, 0);
      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, flat.canvas.width, flat.canvas.height);
      fctx.globalCompositeOperation = 'copy';
      tiltLayer(fctx, layer.canvas, own, w, h, tilt[0], tilt[1], Number(s.tiltDepth) || 2.4);
      fctx.restore();
      ctx.drawImage(flat.canvas, 0, 0);
    } else ctx.drawImage(layer.canvas, 0, 0);
  } else {
    if (opacity < 0.999) ctx.globalAlpha *= opacity;
    if (blend) ctx.globalCompositeOperation = blend;
    drawSelf(ctx, node, st);
  }
  st.alpha = prevAlpha;
  ctx.restore();
}

/**
 * Paint a laid-out tree. `env` supplies: scale (device px per frame px), assets
 * (Map name -> bitmap), layer(i) -> { canvas, ctx } scratch canvases, hideText,
 * and collect (an array to fill with element geometry, or null).
 */
export function paintTree(ctx, root, env) {
  const st = {
    env,
    base: ctx.canvas || null,
    alpha: 1,
    clip: null,
    layerDepth: 0,
    collect: env.collect || null,
    textEnv: { hideText: !!env.hideText, deviceVector },
  };
  ctx.save();
  ctx.scale(env.scale, env.scale);
  paintNode(ctx, root, st);
  ctx.restore();
}
