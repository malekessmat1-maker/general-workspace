// POWER-EXPLAIN v3: the founder's own voice, real footage cut on the voice and the beat, big trending captions.
// Every frame is a pure function of the frame index. Data: v3_shots.json (shots, music), v3_captions.json (word-safe captions).
const W = 1920, H = 1080, RED = '#E31737', YEL = '#FFD400', NB = '#0B0B0D';
const PMARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
let C, S, CAP, Q, out, octx, phC, phx, moC, mox, grainC, vignC, smallC, smx;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
const eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = (u, c = 1.9) => { u = cl(u); return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const F = (w, s) => `${w} ${s}px Mont`;
const pad = k => String(k).padStart(3, '0');
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function txt(g, s, x, y, font, col, o = {}) {
  g.save(); g.font = font; g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; g.letterSpacing = (o.ls || 0) + 'px'; if (o.a != null) g.globalAlpha *= cl(o.a);
  if (o.st) { g.lineJoin = 'round'; g.lineWidth = o.st; g.strokeStyle = o.stc || NB; g.strokeText(s, x, y); }
  if (o.sh) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = o.sh; g.shadowOffsetY = 4; }
  g.fillStyle = col; g.fillText(s, x, y); const w = g.measureText(s).width; g.restore(); return w;
}
function pmark(g, x, y, s, col = RED, dot = '#F4F4F6') { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); g.fillStyle = col; g.fill(PMARK, 'evenodd'); g.fillStyle = dot; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); }
function mark3d(g, cx, cy, s, th) {
  const N = 16, depth = s * .2, sx = Math.max(.06, Math.abs(Math.cos(th))), dirx = Math.sin(th);
  for (let d = N; d >= 0; d--) {
    g.save(); g.translate(cx + dirx * depth * d / N, cy + depth * .25 * d / N); g.scale(sx, 1); g.translate(-s / 2, -s / 2); g.scale(s / 100, s / 100);
    if (d > 0) { g.fillStyle = `rgb(${130 - d * 3},8,${22 + d})`; g.fill(PMARK, 'evenodd'); }
    else { const gr = g.createLinearGradient(0, 0, 100, 100); gr.addColorStop(0, '#ff3d5a'); gr.addColorStop(.55, RED); gr.addColorStop(1, '#a50d27'); g.fillStyle = gr; g.fill(PMARK, 'evenodd');
      const hl = g.createLinearGradient(0, 0, 0, 60); hl.addColorStop(0, 'rgba(255,255,255,.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fill(PMARK, 'evenodd'); g.fillStyle = '#F4F4F6'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); }
    g.restore();
  }
}
// ---------- images: lazy, cached ----------
const CACHE = new Map();
function load(p) {
  if (CACHE.has(p)) { const v = CACHE.get(p); CACHE.delete(p); CACHE.set(p, v); return v; }
  const pr = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = p; }); CACHE.set(p, pr);
  while (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value); return pr;
}
// ---------- perspective (from PICK ONE v2): a canvas drawn into a quad by small affine triangles ----------
function homog(q, w, h) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
  const gg = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den, a = x1 - x0 + gg * x1, b_ = x3 - x0 + hh * x3, d = y1 - y0 + gg * y1, e = y3 - y0 + hh * y3;
  return (u, v) => { u /= w; v /= h; const k = gg * u + hh * v + 1; return [(a * u + b_ * v + x0) / k, (d * u + e * v + y0) / k]; };
}
function drawQuad(g, src, q, nx = 6, ny = 10) {
  const w = src.width, h = src.height, P = homog(q, w, h);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const u0 = i * w / nx, u1 = (i + 1) * w / nx, v0 = j * h / ny, v1 = (j + 1) * h / ny, p00 = P(u0, v0), p10 = P(u1, v0), p01 = P(u0, v1), p11 = P(u1, v1);
    for (const [s, d] of [[[u0, v0, u1, v0, u0, v1], [p00, p10, p01]], [[u1, v1, u0, v1, u1, v0], [p11, p01, p10]]]) {
      const [sx0, sy0, sx1, sy1, sx2, sy2] = s, [[dx0, dy0], [dx1, dy1], [dx2, dy2]] = d, det = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
      const m11 = ((dx1 - dx0) * (sy2 - sy0) - (dx2 - dx0) * (sy1 - sy0)) / det, m12 = ((dy1 - dy0) * (sy2 - sy0) - (dy2 - dy0) * (sy1 - sy0)) / det, m21 = ((dx2 - dx0) * (sx1 - sx0) - (dx1 - dx0) * (sx2 - sx0)) / det, m22 = ((dy2 - dy0) * (sx1 - sx0) - (dy1 - dy0) * (sx2 - sx0)) / det;
      const cxm = (dx0 + dx1 + dx2) / 3, cym = (dy0 + dy1 + dy2) / 3, ex = (x, y) => [x + (x - cxm) * .04 + Math.sign(x - cxm) * .8, y + (y - cym) * .04 + Math.sign(y - cym) * .8];
      g.save(); g.beginPath(); g.moveTo(...ex(dx0, dy0)); g.lineTo(...ex(dx1, dy1)); g.lineTo(...ex(dx2, dy2)); g.closePath(); g.clip();
      g.transform(m11, m12, m21, m22, dx0 - m11 * sx0 - m21 * sy0, dy0 - m12 * sx0 - m22 * sy0); g.drawImage(src, 0, 0); g.restore();
    }
  }
}
function coverDraw(g, img, x, y, w, h, fy = .5) { if (!img) return; const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s; g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * fy, sw, sh, x, y, w, h); }
// ---------- shots ----------
const shotAt = t => { let k = 0; for (let j = 0; j < S.length; j++) if (t >= S[j][0]) k = j; return k; };
const TR = ['punch', 'whip', 'punch', 'zoom', 'whip', 'flash'];
function trOf(k) { const ex = S[k][6]; if (ex.slow) return 'fade'; if (ex.big) return 'flash'; return TR[k % TR.length]; }
function needs(k, lt) {             // the images this frame needs
  const [t0, t1, clip, src, sp, kind, ex] = S[k], j = Math.floor(lt * 30 + 1e-6), P = [];
  if (kind === 'v') P.push(`shots/${k}/${pad(j)}.jpg`);
  if (kind === 'g') { P.push(`shots/${k}/${pad(j)}.png`); if (ex.ui === 'clip') P.push(`clips/${ex.clip}/${pad(Math.min(j, ex.clip === 'le' ? 95 : 41))}.jpg`); if (ex.ui === 'feed') for (const p of FEED) P.push(p); }
  if (kind === 'p') { const name = ex.snap && lt >= ex.snap - t0 ? ex.to : clip, last = { le: 95, lc: 23, il: 41 }[clip] ?? 39; P.push(`clips/${name}/${pad(Math.min(j + (clip === 'le' ? 39 : 0), last))}.jpg`); }
  if (clip === 'revisions') P.push(REV[Math.floor(j / 3) % REV.length]);
  if (clip === 'end') P.push(`shots/${k}/${pad(Math.min(j, 210))}.jpg`);
  if (ex.fx === 'calendar' || ex.fx === 'motion') for (const p of THUMBS) P.push(p);
  return P;
}
const FEED = ['clips/rr/010.jpg', 'clips/il/015.jpg', 'clips/lc/010.jpg', 'clips/le/030.jpg', 'clips/rr/030.jpg', 'clips/il/030.jpg', 'clips/re/025.jpg', 'clips/lc/020.jpg'];
const REV = ['clips/re/005.jpg', 'clips/il/020.jpg', 'clips/lc/012.jpg', 'clips/le/040.jpg', 'clips/re/030.jpg', 'clips/il/035.jpg', 'clips/lc/020.jpg', 'clips/le/070.jpg'];
const THUMBS = ['clips/re/020.jpg', 'clips/le/050.jpg', 'clips/il/025.jpg', 'clips/lc/015.jpg', 'clips/le/080.jpg'];
function camera(g, k, lt, t, amt = 1) {               // handheld + the cut's own move
  const tr = trOf(k), dur = S[k][1] - S[k][0]; let sc = 1.06 + .025 * cl(lt / dur), dx = 0;
  if (tr === 'punch') sc *= 1 + .16 * (1 - eo(lt / .2));
  if (tr === 'zoom') sc *= 1 + .3 * (1 - eo(lt / .3));
  if (tr === 'whip') dx = (k % 2 ? 1 : -1) * W * .45 * (1 - eo(lt / .17));
  const sx = amt * (7 * Math.sin(t * 1.7 + k) + 4 * Math.sin(t * 3.3 + 2 * k)), sy = amt * (5 * Math.sin(t * 1.3 + 3 * k) + 3 * Math.sin(t * 2.9 + k)), rot = amt * .004 * Math.sin(t * 1.1 + k);
  g.translate(W / 2 + sx + dx, H / 2 + sy); g.rotate(rot); g.scale(sc, sc); g.translate(-W / 2, -H / 2); return dx;
}
function grade(g, img, k, lt, dark = 0) {
  g.save(); g.filter = 'contrast(1.12) saturate(0.9) brightness(0.96)'; g.drawImage(img, 0, 0, W, H); g.filter = 'none';
  if (trOf(k) === 'whip' && lt < .17) { g.globalAlpha = .35 * (1 - lt / .17); const d = (k % 2 ? -1 : 1) * 90; g.drawImage(img, d, 0, W, H); g.drawImage(img, 2 * d, 0, W, H); g.globalAlpha = 1; }
  g.globalCompositeOperation = 'soft-light'; const gr = g.createLinearGradient(0, H, W, 0); gr.addColorStop(0, 'rgba(20,70,90,.35)'); gr.addColorStop(1, 'rgba(255,140,70,.3)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.restore(); if (dark) { g.fillStyle = `rgba(6,6,9,${dark})`; g.fillRect(-50, -50, W + 100, H + 100); }
}
// ---------- screen UIs (our own) ----------
function feedUI(lt, stopLt, I) {
  const g = phx, w = 540, h = 960, pitch = 350, target = 6 * pitch + 100 + 165 - h / 2; let s;
  if (lt < stopLt) s = target - 2600 * (stopLt - lt); else { const k = lt - stopLt; s = target + 26 * Math.exp(-k * 10) * Math.sin(k * 30); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0d11'; g.fillRect(0, 0, w, h);
  for (let k = Math.floor((s - 100) / pitch) - 1; k < Math.floor((s - 100) / pitch) + 4; k++) {
    if (k < 0) continue; const y = 100 + k * pitch - s, mine = k === 6, img = mine ? I['clips/re/025.jpg'] : I[FEED[k % FEED.length]];
    g.save(); rr(g, 20, y, w - 40, 300, 22); g.clip(); coverDraw(g, img, 20, y, w - 40, 300, .3); if (!mine) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(20, y, w - 40, 300); } g.restore();
    if (mine && lt >= stopLt) { const u = eo((lt - stopLt) / .2); g.save(); g.shadowColor = RED; g.shadowBlur = 40 * u; rr(g, 20, y, w - 40, 300, 22); g.lineWidth = 8; g.strokeStyle = `rgba(227,23,55,${u})`; g.stroke(); g.restore();
      g.save(); g.globalAlpha = u; rr(g, 36, y + 18, 212, 58, 14); g.fillStyle = RED; g.fill(); pmark(g, 70, y + 47, 36, '#fff', RED); txt(g, 'POWER', 158, y + 49, F(900, 34), '#fff'); g.restore(); }
    g.fillStyle = '#2c2c33'; rr(g, 20, y + 312, 300, 14, 7); g.fill();
  }
  g.fillStyle = '#0d0d11'; g.fillRect(0, 0, w, 80); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, 80, w, 2); g.fillStyle = '#fff'; rr(g, w / 2 - 60, 34, 120, 12, 6); g.fill();
}
function notifUI(lt) {
  const g = phx, w = 540, h = 960; g.setTransform(1, 0, 0, 1, 0, 0); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a0812'); gr.addColorStop(1, '#0b0b0d'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  pmark(g, w / 2, 250, 150, 'rgba(227,23,55,.5)', 'rgba(255,255,255,.4)');
  ['POSTED', 'SCHEDULED', 'QUEUED'].forEach((lb, j) => { const u = eo((lt - .12 - j * .28) / .25); if (u <= 0) return; const y = 420 + j * 150 - 40 * (1 - u);
    g.save(); g.globalAlpha = u; rr(g, 30, y, w - 60, 128, 26); g.fillStyle = 'rgba(255,255,255,.93)'; g.fill(); rr(g, 50, y + 24, 80, 80, 20); g.fillStyle = RED; g.fill(); pmark(g, 90, y + 64, 56, '#fff', RED);
    txt(g, lb + '  ✓', 150, y + 50, F(900, 40), j === 0 ? '#1a7f37' : NB, { al: 'left' }); g.fillStyle = 'rgba(20,20,24,.35)'; rr(g, 150, y + 84, 260, 14, 7); g.fill(); g.restore(); });
}
function uploadUI(lt) {
  const g = phx, w = 540, h = 960; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0d11'; g.fillRect(0, 0, w, h);
  pmark(g, w / 2, 220, 120); txt(g, 'SEND TO POWER', w / 2, 340, F(900, 42), '#fff', { ls: 2 });
  rr(g, 40, 420, w - 80, 170, 24); g.fillStyle = '#1b1b21'; g.fill(); rr(g, 66, 452, 100, 106, 14); g.fillStyle = '#3a3a46'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(104, 482); g.lineTo(104, 528); g.lineTo(138, 505); g.fill();
  txt(g, 'raw_footage.mov', 190, 488, F(800, 34), '#fff', { al: 'left' }); const p = eio((lt - .1) / .6); rr(g, 190, 528, 290, 16, 8); g.fillStyle = '#33333c'; g.fill(); rr(g, 190, 528, Math.max(16, 290 * p), 16, 8); g.fillStyle = p >= 1 ? YEL : RED; g.fill();
  if (p >= 1) { const u = back(cl((lt - .7) / .2), 2.5); g.save(); g.translate(w / 2, 740); g.scale(u, u); g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fillStyle = YEL; g.fill(); g.strokeStyle = NB; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-34, 2); g.lineTo(-8, 28); g.lineTo(38, -24); g.stroke(); g.restore(); }
}
function screenOn(g, q, srcC) {
  g.save(); g.fillStyle = '#000'; g.beginPath(); g.moveTo(...q[0]); for (let k = 1; k < 4; k++) g.lineTo(...q[k]); g.closePath(); g.fill(); g.restore();
  drawQuad(g, srcC, q);
  g.save(); g.beginPath(); g.moveTo(...q[0]); for (let k = 1; k < 4; k++) g.lineTo(...q[k]); g.closePath(); g.clip(); const gl = g.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]); gl.addColorStop(0, 'rgba(255,255,255,.16)'); gl.addColorStop(.35, 'rgba(255,255,255,.02)'); gl.addColorStop(1, 'rgba(0,0,0,.15)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
}
// ---------- overlays ----------
function fxMotion(g, lt, I) {
  const u = back(cl(lt / .25), 2.2), clicked = lt > .55; g.save(); g.translate(430, 300); g.scale(u, u); rr(g, -230, -52, 460, 104, 52); g.fillStyle = clicked ? '#2a2a30' : RED; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.fill(); g.shadowBlur = 0;
  txt(g, clicked ? 'SUBSCRIBED  ✓' : 'SUBSCRIBE', 0, 3, F(900, 46), '#fff', { ls: 2 }); g.restore();
  if (clicked && lt < 1.1) { const k = lt - .55; g.save(); for (let j = 0; j < 20; j++) { const an = hash(j, 5) * 6.28, d = 60 + 260 * eo(k / .5) * (.5 + hash(j, 6)); g.globalAlpha = cl(1 - k / .55); g.fillStyle = j % 2 ? YEL : RED; g.fillRect(430 + Math.cos(an) * d - 7, 300 + Math.sin(an) * d * .6 - 7, 14, 14); } g.restore(); }
  const lu = eo((lt - .2) / .3); if (lu > 0) { g.save(); g.translate(-700 * (1 - lu), 0); rr(g, 1180, 230, 620, 300, 20); g.fillStyle = 'rgba(11,11,13,.8)'; g.fill(); g.save(); rr(g, 1200, 250, 260, 146, 12); g.clip(); coverDraw(g, I['clips/re/020.jpg'], 1200, 250, 260, 146); g.restore();
    g.save(); rr(g, 1480, 250, 300, 146, 12); g.clip(); coverDraw(g, I['clips/il/025.jpg'], 1480, 250, 300, 146); g.restore(); g.fillStyle = RED; g.fillRect(1200, 420, 580 * eo((lt - .35) / .4), 10); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(1200, 452, 380, 14); g.fillRect(1200, 482, 260, 14); g.restore(); }
}
function fxCaptions(g, lt) {
  [['WOW', YEL, NB, 360, 260, -.12], ['NO WAY', '#fff', RED, 1500, 300, .1], ['EDIT', NB, '#fff', 1180, 560, -.06]].forEach(([s, bgc, fg, x, y, rot], j) => {
    const u = (lt - .08 - j * .22) / .22; if (u <= 0) return; const e = back(u, 2.6), wob = .04 * Math.sin(lt * 9 + j);
    g.save(); g.translate(x, y); g.rotate(rot + wob); g.scale(e, e); const w = (g.font = F(900, 92), g.measureText(s).width) + 60; rr(g, -w / 2, -66, w, 132, 18); g.fillStyle = bgc; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.fill(); g.shadowBlur = 0;
    txt(g, s, 0, 6, F(900, 92), fg, { st: bgc === '#fff' ? 0 : 0 }); g.restore(); });
}
function fx3d(g, lt) {
  const th = lt < .7 ? lerp(-Math.PI * 1.8, 0, back(lt / .7, 1.3)) : .4 * Math.sin((lt - .7) * 2.2), s = lerp(.4, 1, back(cl(lt / .4), 1.8)) * 400;
  const gl = g.createRadialGradient(960, 440, 20, 960, 440, 520); gl.addColorStop(0, 'rgba(227,23,55,.45)'); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); mark3d(g, 960, 420, s, th);
}
function fxCalendar(g, lt, I) {
  const u = eo(lt / .25); g.save(); g.globalAlpha = u; g.translate(60 * (1 - u), 0); rr(g, 1040, 170, 800, 430, 26); g.fillStyle = 'rgba(11,11,13,.84)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.15)'; g.stroke();
  ['MON', 'TUE', 'WED', 'THU', 'FRI'].forEach((d, j) => { const x = 1070 + j * 152, tu = back(cl((lt - .15 - j * .12) / .22), 2.2);
    txt(g, d, x + 66, 226, F(800, 44), j === 3 ? YEL : 'rgba(255,255,255,.75)'); g.save(); g.translate(x + 66, 400); g.scale(tu, tu); rr(g, -66, -130, 132, 260, 16); g.save(); g.clip(); coverDraw(g, I[THUMBS[j]], -66, -130, 132, 260); g.restore();
    g.lineWidth = 3; g.strokeStyle = j === 3 ? YEL : 'rgba(255,255,255,.3)'; g.stroke(); g.restore(); if (tu > .9) { g.save(); g.beginPath(); g.arc(x + 116, 296, 22, 0, 7); g.fillStyle = YEL; g.fill(); g.strokeStyle = NB; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 105, 296); g.lineTo(x + 113, 305); g.lineTo(x + 127, 287); g.stroke(); g.restore(); } });
  g.restore();
}
function fxClock(g, lt, dur, k) {
  const a0 = k % 2 ? .5 : 0, p = cl(a0 + .5 * lt / dur); g.save(); g.lineWidth = 18; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(960, 430, 230, 0, 7); g.stroke();
  g.strokeStyle = YEL; g.shadowColor = YEL; g.shadowBlur = 24; g.beginPath(); g.arc(960, 430, 230, -Math.PI / 2, -Math.PI / 2 + 6.283 * p); g.stroke(); g.restore();
}
// ---------- captions ----------
function capWord(g, wd, x, y, size, t, big) {
  const u = cl((t - wd.show) / .13); if (t < wd.show) return; const sc = wd.yel ? lerp(1.4, 1, back(u, 2.6)) : lerp(1.08, 1, eo(u));
  g.save(); g.translate(x, y); g.scale(sc, sc); g.font = F(900, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * (big ? .14 : .17); g.strokeStyle = NB; g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 26; g.shadowOffsetY = 6; g.strokeText(wd.w, 0, 0); g.shadowColor = 'transparent';
  g.fillStyle = wd.yel ? YEL : '#fff'; g.fillText(wd.w, 0, 0); g.restore();
}
function captions(g, t) {
  for (const c of CAP) {
    if (t < c.t0 || t >= c.t1 || c.style === 'end') continue;
    const big = c.style === 'big', size = c.style === 'hook' ? 176 : big ? 168 : 108, lines = [[], []]; c.words.forEach(w => lines[big ? w.line : 0].push(w));
    lines.forEach((L, li) => { if (!L.length) return; g.save(); g.font = F(900, size); const sp = size * .36, ws = L.map(w => g.measureText(w.w).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (L.length - 1); g.restore();
      const sc = Math.min(1, 1720 / tot), y = c.style === 'hook' ? 790 : big ? 450 + li * 200 : 880; let x = 960 - tot * sc / 2;
      g.save(); g.translate(960, y); g.scale(sc, sc); g.translate(-960, -y); x = 960 - tot / 2; L.forEach((w, j) => { capWord(g, w, x + ws[j] / 2, y, size, t, big); x += ws[j] + sp; }); g.restore(); });
  }
}
// ---------- scenes ----------
function slam(g, t0, t, x, y, s) {
  const k = t - t0, u = cl(k / .14), sc = lerp(2.6, 1, eo(u)), sh = k < .35 ? Math.sin(k * 80) * 10 * (1 - k / .35) : 0;
  g.save(); const gl = g.createRadialGradient(x, y, 10, x, y, 520); gl.addColorStop(0, `rgba(227,23,55,${.55 * cl(u * 2)})`); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  g.translate(x + sh, y); g.scale(sc, sc); g.globalAlpha = cl(u * 3); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; pmark(g, 0, 0, s); g.restore();
  if (k < .3) { g.save(); g.globalAlpha = (1 - k / .3) * .8; g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, s * .6 + k * 1400, 0, 7); g.stroke(); g.restore(); }
}
function endScene(g, t, I, k) {
  const bg = I[`shots/${k}/${pad(Math.min(Math.floor((t - S[k][0]) * 30), 210))}.jpg`]; if (bg) { const z = 1.04 + .06 * cl((t - S[k][0]) / (S[k][1] - S[k][0])); g.save(); g.translate(960 + 30 * Math.sin(t * .7), 540); g.scale(z, z); g.translate(-960, -540); g.filter = 'saturate(.7) brightness(.45)'; g.drawImage(bg, 0, 0, W, H); g.filter = 'none'; g.restore(); }
  g.fillStyle = 'rgba(11,11,13,.45)'; g.fillRect(0, 0, W, H);
  const t0 = S[k][0], u = back(cl((t - t0) / .35), 1.8); g.save(); g.translate(960, 300); g.scale(u, u); const gl = g.createRadialGradient(0, 0, 10, 0, 0, 280); gl.addColorStop(0, 'rgba(227,23,55,.5)'); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(-280, -280, 560, 560); pmark(g, 0, 0, 180); g.restore();
  txt(g, 'POWER', 960, 470, F(900, 66), '#fff', { ls: 20, a: (t - t0 - .15) / .25 });
  const c1 = CAP.find(c => c.style === 'end' && c.words.length === 1), c2 = CAP.filter(c => c.style === 'end')[1];
  const url = c1.words[0]; if (t >= url.show) { const uu = eo((t - url.show) / .25); g.save(); g.globalAlpha = uu; g.translate(960, 640 + 30 * (1 - uu)); const w = txt(g, 'powerstudios.online', 0, 0, F(800, 136), '#fff', { sh: 30 }); g.fillStyle = YEL; g.fillRect(-w / 2, 88, w * eio((t - url.show - .2) / .4), 12); g.restore(); }
  g.save(); g.font = F(700, 64); const sp = g.measureText(' ').width, ws = c2.words.map(w => g.measureText(w.w).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1); g.restore();
  let x = 960 - tot / 2; c2.words.forEach((w, j) => { if (t >= w.show) { const uu = eo((t - w.show) / .2); txt(g, w.w, x + ws[j] / 2, 815 + 16 * (1 - uu), F(700, 64), j === 3 ? YEL : '#fff', { a: uu, sh: 20 }); } x += ws[j] + sp; });
}
function revisions(g, t, lt, I) {
  const j = Math.floor(lt * 30 + 1e-6), img = I[REV[Math.floor(j / 3) % REV.length]], tall = REV[Math.floor(j / 3) % REV.length].includes('/le/');
  g.fillStyle = NB; g.fillRect(0, 0, W, H);
  if (img) { if (tall) { g.save(); g.filter = 'blur(24px) brightness(.5)'; coverDraw(g, img, -40, -40, W + 80, H + 80); g.filter = 'none'; g.restore(); coverDraw(g, img, 960 - 304, 0, 608, 1080); } else g.drawImage(img, 0, 0, W, H); }
  const v = Math.floor(j / 3) + 1, last = lt > (S[shotAt(t)][1] - S[shotAt(t)][0]) - .3;
  g.save(); g.translate(250, 220); g.rotate(-.06); const s = last ? '∞' : 'V' + v; rr(g, -150, -90, 300, 180, 26); g.fillStyle = RED; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.fill(); g.shadowBlur = 0; txt(g, s, 0, 8, F(900, last ? 170 : 120), '#fff'); g.restore();
  if (j % 3 === 0) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, W, H); }
}
function drawShot(g, t, I) {
  const k = shotAt(t), [t0, t1, clip, src, sp, kind, ex] = S[k], lt = t - t0, j = Math.floor(lt * 30 + 1e-6);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (clip === 'revisions') { g.save(); camera(g, k, lt, t, .5); revisions(g, t, lt, I); g.restore(); return k; }
  if (clip === 'mark') { g.fillStyle = NB; g.fillRect(0, 0, W, H); slam(g, t0, t, 960, 400, 300); return k; }
  if (clip === 'end') { endScene(g, t, I, k); return k; }
  g.save(); camera(g, k, lt, t, ex.slow ? .4 : 1);
  if (kind === 'v') grade(g, I[`shots/${k}/${pad(j)}.jpg`], k, lt, ex.dark || 0);
  else if (kind === 'p') {
    const name = ex.snap && lt >= ex.snap - t0 ? ex.to : clip, img = I[needs(k, lt)[0]];
    if (ex.tall) { g.save(); g.filter = 'blur(28px) brightness(.45)'; coverDraw(g, img, -60, -60, W + 120, H + 120); g.filter = 'none'; g.restore(); g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 60; rr(g, 960 - 304, 0, 608, 1080, 0); g.fillStyle = '#000'; g.fill(); g.restore(); coverDraw(g, img, 960 - 304, 0, 608, 1080); }
    else { g.drawImage(img, 0, 0, W, H); if (ex.snap) { const su = (lt - (ex.snap - t0)) / .12; if (su > 0 && su < 1) { g.fillStyle = `rgba(255,255,255,${.35 * (1 - su)})`; g.fillRect(0, 0, W, H); } if (lt < ex.snap - t0) { g.fillStyle = 'rgba(20,20,20,.25)'; g.fillRect(0, 0, W, H); } } }
  } else if (kind === 'g') {
    const q = Q[k][Math.min(j, Q[k].length - 1)], png = I[`shots/${k}/${pad(j)}.png`];
    if (ex.ui === 'feed') { feedUI(lt, ex.stop - t0, I); screenOn(g, q, phC); }
    else if (ex.ui === 'notif') { notifUI(lt); screenOn(g, q, phC); }
    else if (ex.ui === 'upload') { uploadUI(lt); screenOn(g, q, phC); }
    else if (ex.ui === 'clip') { const im = I[`clips/${ex.clip}/${pad(Math.min(j, ex.clip === 'le' ? 95 : 41))}.jpg`], C2 = ex.clip === 'le' ? phC : moC, c2 = ex.clip === 'le' ? phx : mox; c2.setTransform(1, 0, 0, 1, 0, 0); coverDraw(c2, im, 0, 0, C2.width, C2.height); screenOn(g, q, C2); }
    if (png) { g.save(); g.filter = 'contrast(1.1) saturate(0.92) brightness(0.97)'; g.drawImage(png, 0, 0, W, H); g.restore(); }
  }
  g.restore();
  if (trOf(k) === 'flash' && lt < .1) { g.fillStyle = `rgba(255,240,220,${.4 * (1 - lt / .1)})`; g.fillRect(0, 0, W, H); }
  if (trOf(k) === 'fade' && lt < .3) { g.fillStyle = `rgba(0,0,0,${1 - eo(lt / .3)})`; g.fillRect(0, 0, W, H); }
  if (ex.fx === 'motion') fxMotion(g, lt, I); if (ex.fx === 'captions') fxCaptions(g, lt); if (ex.fx === '3d') fx3d(g, lt); if (ex.fx === 'calendar') fxCalendar(g, lt, I); if (ex.fx === 'clock') fxClock(g, lt, t1 - t0, k);
  if (ex.mark) slam(g, t0, t, 960, 380, 290);
  if (ex.big) { const gl = g.createRadialGradient(960, 540, 100, 960, 540, 900); gl.addColorStop(0, 'rgba(0,0,0,.45)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); }
  return k;
}
function post(g, i) {
  g.drawImage(vignC, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .07; const gx = Math.floor(hash(i, 11) * 256), gy = Math.floor(hash(i, 12) * 256); for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) g.drawImage(grainC, x, y); g.restore();
}
window.boot = async (c) => {
  C = c; S = c.shots; CAP = c.captions; Q = c.quads; out = cv(W, H); octx = out.getContext('2d'); phC = cv(540, 960); phx = phC.getContext('2d'); moC = cv(1280, 720); mox = moC.getContext('2d');
  await document.fonts.load('900 40px Mont'); await document.fonts.load('700 40px Mont');
  grainC = cv(512, 512); const q = grainC.getContext('2d'), id = q.createImageData(512, 512); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (hash(i, 99) - .5) * 200; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } q.putImageData(id, 0, 0);
  vignC = cv(W, H); const v = vignC.getContext('2d'), gr = v.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1200); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); v.fillStyle = gr; v.fillRect(0, 0, W, H);
  return { shots: S.length, chunks: CAP.length };
};
window.frame = async (i, qv) => {
  const t0 = performance.now(), t = i / C.FPS, k = shotAt(t), lt = t - S[k][0], I = {};
  for (const p of needs(k, lt)) I[p] = await load(p);
  octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.filter = 'none';
  drawShot(octx, t, I); post(octx, i);
  if (t > 1.2 && S[k][2] !== 'end' && S[k][2] !== 'mark') { octx.save(); octx.globalAlpha = .92; octx.shadowColor = 'rgba(0,0,0,.5)'; octx.shadowBlur = 16; pmark(octx, 92, 92, 64); octx.restore(); }
  captions(octx, t);
  window.lastMs = performance.now() - t0; return out.toDataURL('image/jpeg', qv);
};
