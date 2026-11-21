// POWER-EXPLAIN v4 "more fire": the founder's voice, POWER's own work up front, every word and cut gets a reaction.
// Every frame is a pure function of the frame index. Data: v4_shots.json (shots, clips, hits, slams), v4_captions.json (word-safe captions), quads.json.
const W = 1920, H = 1080, RED = '#E31737', YEL = '#FFD400', NB = '#0B0B0D';
const PMARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
let C, S, CAP, Q, HITS, out, octx, phC, phx, tmpC, tmx, rC, rx, cC, cx2, grainC, vignC;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
const eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = (u, c = 1.9) => { u = cl(u); return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const F = (w, s) => `${w} ${s}px Mont`, pad = k => String(k).padStart(3, '0');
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
const CACHE = new Map();
function load(p) {
  if (CACHE.has(p)) { const v = CACHE.get(p); CACHE.delete(p); CACHE.set(p, v); return v; }
  const pr = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = p; }); CACHE.set(p, pr);
  while (CACHE.size > 48) CACHE.delete(CACHE.keys().next().value); return pr;
}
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
const shotAt = t => { let k = 0; for (let j = 0; j < S.length; j++) if (t >= S[j][0]) k = j; return k; };
const clipFrame = (name, j) => `clips/${name}/${pad(Math.max(0, Math.min(j, C.clips[name][2] - 1)))}.jpg`;
// ---------- what a frame needs ----------
function needs(t) {
  const k = shotAt(t), [t0, t1, kind, src, s0, ex] = S[k], j = Math.floor((t - t0) * 30 + 1e-6), P = [];
  if (kind === 'v') { P.push(`shots/${k}/${pad(j)}.jpg`); if (ex.matte) P.push(`shots/${k}/m${pad(j)}.png`); }
  if (kind === 'g') { P.push(`shots/${k}/${pad(j)}.png`); if (ex.ui === 'feed') for (const p of FEED) P.push(p); }
  if (kind === 'snap') { P.push(clipFrame('rr', j), clipFrame('re', j)); P.push(`clips/re/m${pad(j)}.png`); }
  if (kind === 'split') { P.push(clipFrame(src, j), clipFrame(ex.right, j), clipFrame(ex.right2, j)); }
  if (kind === 'tri') { P.push(clipFrame('le', 45 + j)); for (const [n] of ex.phones) P.push(clipFrame(n, j)); }
  if (kind === 'tall') P.push(clipFrame('le', Math.round(s0 * 30) - 6 + j));
  if (kind === 'x') { if (src === 'cards') for (const c of CARDS) P.push(clipFrame(c, 0)); if (src === '3d') P.push(clipFrame(ex.bg, 0)); if (src === 'end') P.push(`shots/${k}/${pad(Math.min(j, Math.ceil((t1 - t0) * 30) + 3))}.jpg`); }
  return P;
}
const FEED = ['clips/rr/010.jpg', 'clips/ilv/015.jpg', 'clips/lcf/010.jpg', 'clips/le/030.jpg', 'clips/btbh/030.jpg', 'clips/ilv/040.jpg', 'clips/re/025.jpg', 'clips/lcf/030.jpg'];
const CARDS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
// ---------- reactions: punch, shake, RGB split, red flash ----------
function punchAmt(t) { let s = 0; for (const h of HITS) { const d = t - h.t; if (d < 0 || d > 1) continue; const a = h.kind === 'key' ? .06 : .11; s += a * (d < .1 ? eo(d / .1) : Math.exp(-(d - .1) / .16)); } return Math.min(s, .16); }
function shakeAmt(t, i) { let a = 0; for (const h of HITS) { const d = t - h.t; if (h.kind === 'key' || d < 0 || d > .1) continue; a = Math.max(a, 22 * (1 - d / .1)); } return [a * (hash(i, 7) - .5) * 2, a * (hash(i, 8) - .5) * 2]; }
function rgbAmt(t) { let a = 0; for (const h of HITS) { const d = t - h.t; if (h.kind === 'key' || d < 0 || d > .1) continue; a = Math.max(a, 16 * (1 - d / .1)); } const k = shotAt(t); if (S[k][5].tr === 'glitch' && t - S[k][0] < .13) a = Math.max(a, 18); return a; }
function rgbSplit(g, a) {               // the frame as red and cyan copies pulled apart
  tmx.globalCompositeOperation = 'copy'; tmx.drawImage(out, 0, 0); tmx.globalCompositeOperation = 'source-over';
  for (const [c2, col] of [[rx, '#ff0000'], [cx2, '#00ffff']]) { c2.globalCompositeOperation = 'copy'; c2.drawImage(tmpC, 0, 0); c2.globalCompositeOperation = 'multiply'; c2.fillStyle = col; c2.fillRect(0, 0, W, H); c2.globalCompositeOperation = 'source-over'; }
  g.save(); g.globalCompositeOperation = 'copy'; g.drawImage(rC, a, 0); g.globalCompositeOperation = 'lighter'; g.drawImage(cC, -a, 0); g.restore();
}
// ---------- the camera on footage ----------
function camera(g, k, lt, t, i, amt = 1) {
  const ex = S[k][5], tr = ex.tr, dur = S[k][1] - S[k][0]; let sc = 1.07 + .03 * cl(lt / dur) + punchAmt(t), dx = 0, rot = 0;
  if (tr === 'zoomthru') sc *= 1 + .45 * (1 - eo(lt / .22));
  if (tr === 'spin') { rot = (k % 2 ? 1 : -1) * .3 * (1 - eo(lt / .22)); sc *= 1 + .25 * (1 - eo(lt / .22)); }
  if (tr === 'whip') dx = (k % 2 ? 1 : -1) * W * .5 * (1 - eo(lt / .16));
  const [kx, ky] = shakeAmt(t, i);
  const sx = amt * (7 * Math.sin(t * 1.7 + k) + 4 * Math.sin(t * 3.3 + 2 * k)) + kx, sy = amt * (5 * Math.sin(t * 1.3 + 3 * k) + 3 * Math.sin(t * 2.9 + k)) + ky; rot += amt * .004 * Math.sin(t * 1.1 + k);
  g.translate(W / 2 + sx + dx, H / 2 + sy); g.rotate(rot); g.scale(sc, sc); g.translate(-W / 2, -H / 2);
}
const GRADE = 'contrast(1.14) saturate(1.05) brightness(0.98)';
function foot(g, img, k, lt, o = {}) {
  if (!img) return; const tr = S[k][5].tr;
  g.save(); g.filter = o.filter || GRADE; g.drawImage(img, 0, 0, W, H); g.filter = 'none';
  if (tr === 'whip' && lt < .16) { g.globalAlpha = .4 * (1 - lt / .16); const d = (k % 2 ? -1 : 1) * 110; for (let m = 1; m <= 3; m++) g.drawImage(img, d * m, 0, W, H); g.globalAlpha = 1; }
  if (tr === 'zoomthru' && lt < .2) { g.globalAlpha = .3 * (1 - lt / .2); for (const s of [1.08, 1.18]) g.drawImage(img, W / 2 - W * s / 2, H / 2 - H * s / 2, W * s, H * s); g.globalAlpha = 1; }
  g.globalCompositeOperation = 'soft-light'; const gr = g.createLinearGradient(0, H, W, 0); gr.addColorStop(0, 'rgba(20,70,90,.32)'); gr.addColorStop(1, 'rgba(255,140,70,.3)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.restore();
}
function glitch(g, lt, i) {               // horizontal slices jump for the first frames of a glitch cut
  if (lt > .13) return; tmx.globalCompositeOperation = 'copy'; tmx.drawImage(out, 0, 0); tmx.globalCompositeOperation = 'source-over';
  for (let b = 0; b < 9; b++) { const y = Math.floor(hash(i, b) * H), h = 20 + 120 * hash(i, b + 20), dx = (hash(i, b + 40) - .5) * 160; g.drawImage(tmpC, 0, y, W, h, dx, y, W, h); }
}
function lightLeak(g, t) {                // warm/red film burns across "burn" cuts (never white)
  for (let k = 1; k < S.length; k++) {
    if (S[k][5].tr !== 'burn') continue; const d = t - S[k][0]; if (d < -.13 || d > .27) continue; const u = (d + .13) / .4, a = Math.sin(Math.PI * cl(u)) * .62;
    g.save(); g.globalCompositeOperation = 'screen';
    for (const [x0, y0, r, col] of [[-300 + 2400 * u, 300, 900, '255,120,40'], [2200 - 2200 * u, 800, 800, '227,23,55'], [900, -200 + 500 * u, 700, '255,190,90']]) {
      const gr = g.createRadialGradient(x0, y0, 0, x0, y0, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(.6, `rgba(${col},${a * .35})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    g.restore();
  }
}
function redFlash(g, t) { for (const r of C.red) { const d = t - r; if (d >= 0 && d < 2 / 30) { g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(227,23,55,.55)'; g.fillRect(0, 0, W, H); g.restore(); } } }
// ---------- our UIs on real screens (from v3) ----------
function feedUI(lt, stopLt, I) {
  const g = phx, w = 540, h = 960, pitch = 350, target = 6 * pitch + 100 + 165 - h / 2; let s;
  if (lt < stopLt) s = target - 2600 * (stopLt - lt); else { const k = lt - stopLt; s = target + 26 * Math.exp(-k * 10) * Math.sin(k * 30); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0d11'; g.fillRect(0, 0, w, h);
  for (let k = Math.floor((s - 100) / pitch) - 1; k < Math.floor((s - 100) / pitch) + 4; k++) {
    if (k < 0) continue; const y = 100 + k * pitch - s, mine = k === 6, img = I[FEED[k % FEED.length]];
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
  txt(g, 'raw_footage.mov', 190, 488, F(800, 34), '#fff', { al: 'left' }); const p = eio((lt - .1) / .5); rr(g, 190, 528, 290, 16, 8); g.fillStyle = '#33333c'; g.fill(); rr(g, 190, 528, Math.max(16, 290 * p), 16, 8); g.fillStyle = p >= 1 ? YEL : RED; g.fill();
  if (p >= 1) { const u = back(cl((lt - .6) / .2), 2.5); g.save(); g.translate(w / 2, 740); g.scale(u, u); g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fillStyle = YEL; g.fill(); g.strokeStyle = NB; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-34, 2); g.lineTo(-8, 28); g.lineTo(38, -24); g.stroke(); g.restore(); }
}
function screenOn(g, q, srcC) {
  g.save(); g.fillStyle = '#000'; g.beginPath(); g.moveTo(...q[0]); for (let k = 1; k < 4; k++) g.lineTo(...q[k]); g.closePath(); g.fill(); g.restore(); drawQuad(g, srcC, q);
  g.save(); g.beginPath(); g.moveTo(...q[0]); for (let k = 1; k < 4; k++) g.lineTo(...q[k]); g.closePath(); g.clip(); const gl = g.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]); gl.addColorStop(0, 'rgba(255,255,255,.16)'); gl.addColorStop(.35, 'rgba(255,255,255,.02)'); gl.addColorStop(1, 'rgba(0,0,0,.15)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
}
// ---------- overlays ----------
function fxCaptions(g, lt) {
  [['WOW', YEL, NB, 360, 260, -.12], ['NO WAY', '#fff', RED, 1540, 300, .1], ['EDIT', NB, '#fff', 1500, 620, -.06]].forEach(([s, bgc, fg, x, y, rot], j) => {
    const u = (lt - .08 - j * .2) / .2; if (u <= 0) return; const e = back(u, 2.6), wob = .04 * Math.sin(lt * 9 + j);
    g.save(); g.translate(x, y); g.rotate(rot + wob); g.scale(e, e); g.font = F(900, 96); const w = g.measureText(s).width + 64; rr(g, -w / 2, -70, w, 140, 18); g.fillStyle = bgc; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.fill(); g.shadowBlur = 0;
    txt(g, s, 0, 6, F(900, 96), fg); g.restore(); });
}
function fxCalendar(g, lt) {
  const u = eo(lt / .2); g.save(); g.globalAlpha = u; g.translate(80 * (1 - u), 0); rr(g, 1040, 150, 800, 450, 26); g.fillStyle = 'rgba(11,11,13,.86)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.15)'; g.stroke();
  ['MON', 'TUE', 'WED', 'THU', 'FRI'].forEach((d, j) => { const x = 1070 + j * 152, tu = back(cl((lt - .1 - j * .1) / .2), 2.2);
    txt(g, d, x + 66, 208, F(800, 44), j === 3 ? YEL : 'rgba(255,255,255,.8)'); g.save(); g.translate(x + 66, 390); g.scale(tu, tu); rr(g, -66, -140, 132, 280, 16); g.fillStyle = j === 3 ? 'rgba(255,212,0,.25)' : 'rgba(255,255,255,.08)'; g.fill();
    g.lineWidth = 3; g.strokeStyle = j === 3 ? YEL : 'rgba(255,255,255,.3)'; g.stroke(); pmark(g, 0, -50, 62, j === 3 ? RED : 'rgba(227,23,55,.6)'); g.restore();
    if (tu > .9) { g.save(); g.beginPath(); g.arc(x + 66, 470, 24, 0, 7); g.fillStyle = YEL; g.fill(); g.strokeStyle = NB; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 55, 470); g.lineTo(x + 63, 479); g.lineTo(x + 77, 461); g.stroke(); g.restore(); } });
  g.restore();
}
function shock(g, t0, t, x, y, r0 = 120, col = '255,255,255') { const k = t - t0; if (k < 0 || k > .45) return; g.save(); g.globalAlpha = (1 - k / .45) * .9; g.strokeStyle = `rgba(${col},1)`; g.lineWidth = 14 * (1 - k / .45) + 2; g.beginPath(); g.arc(x, y, r0 + 1900 * eo(k / .45), 0, 7); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(x, y, r0 + 1100 * eo(k / .45), 0, 7); g.stroke(); g.restore(); }
function slamMark(g, t0, t, x, y, s) {
  const k = t - t0, u = cl(k / .12), sc = lerp(3, 1, eo(u));
  g.save(); const gl = g.createRadialGradient(x, y, 10, x, y, 620); gl.addColorStop(0, `rgba(227,23,55,${.6 * cl(u * 2)})`); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  g.translate(x, y); g.scale(sc, sc); g.globalAlpha = cl(u * 3); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; pmark(g, 0, 0, s); g.restore(); shock(g, t0 + .05, t, x, y, s * .55);
}
// ---------- captions and slams ----------
function capWord(g, wd, x, y, size, t) {
  const u = cl((t - wd.show) / .14); if (t < wd.show) return; const sc = wd.yel ? lerp(1.28, 1, back(u, 2.8)) : lerp(1.06, 1, eo(u)), dy = wd.yel ? -18 * Math.sin(Math.PI * cl((t - wd.show) / .22)) : 0;
  g.save(); g.translate(x, y + dy); g.scale(sc, sc); g.font = F(900, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * .17; g.strokeStyle = NB; g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 26; g.shadowOffsetY = 6; g.strokeText(wd.w, 0, 0); g.shadowColor = 'transparent';
  g.fillStyle = wd.yel ? YEL : '#fff'; g.fillText(wd.w, 0, 0); g.restore();
}
function captions(g, t) {
  for (const c of CAP) {
    if (t < c.t0 || t >= c.t1 || c.style === 'end') continue;
    const si = c.words.findIndex(w => w.slam != null && t >= w.show), slamOn = si >= 0, sl = c.words.filter(w => w.slam != null), lastSlam = slamOn ? c.words.indexOf(sl[sl.length - 1]) : -1;
    const big = c.style === 'big' && !slamOn, size = c.style === 'hook' ? 176 : big ? 168 : 108, L = [[], []];
    c.words.forEach((w, wi) => { if (w.slam != null) return; if (slamOn && wi < lastSlam) return; L[big ? w.line : 0].push(w); });   // during a slam: only the words after it
    L.forEach((ws_, li) => { if (!ws_.length) return; g.save(); g.font = F(900, size); const sp = size * (c.style === 'hook' ? .55 : .36), ws = ws_.map(w => g.measureText(w.w).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (ws_.length - 1); g.restore();
      const sc = Math.min(1, 1720 / tot), y = c.style === 'hook' ? 800 : big ? 270 + li * 190 : 900; let x = 960 - tot / 2;
      g.save(); g.translate(960, y); g.scale(sc, sc); g.translate(-960, -y); ws_.forEach((w, j) => { capWord(g, w, x + ws[j] / 2, y, size, t); x += ws[j] + sp; }); g.restore(); });
  }
}
function activeSlam(t) {
  for (const c of CAP) { if (t < c.t0 || t >= c.t1) continue; const sw = c.words.filter(w => w.slam != null && t >= w.show); if (sw.length) return sw; }
  return null;
}
function drawSlam(g, sw, t) {
  const text = sw.map(w => w.w.replace(/[.,]/g, '')).join(' '), last = sw[sw.length - 1], die = text === 'DIE';
  g.save(); g.font = F(900, 400); const m = g.measureText(text).width; g.restore();
  const size = Math.min(560, 400 * 1760 / m), u = cl((t - last.show) / .13), sc = lerp(1.7, 1, back(u, 1.6)) * (1 + .035 * cl((t - sw[0].show) / 1.2)), y = 470;
  g.save(); g.translate(960, y); g.scale(sc, sc); g.font = F(900, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (u < 1) { g.globalAlpha = .3 * (1 - u); g.fillStyle = die ? RED : YEL; for (const s of [1.12, 1.25]) { g.save(); g.scale(s, s); g.fillText(text, 0, 0); g.restore(); } g.globalAlpha = 1; }
  g.globalAlpha = cl(u * 3); g.lineWidth = size * .09; g.strokeStyle = die ? '#fff' : NB; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.strokeText(text, 0, 0); g.shadowBlur = 0;
  g.fillStyle = die ? RED : YEL; g.fillText(text, 0, 0); g.restore();
}
// ---------- set pieces ----------
function split(g, t, lt, k, I, i) {
  const ex = S[k][5], j = Math.floor(lt * 30 + 1e-6), u = eo(lt / .22); g.fillStyle = NB; g.fillRect(0, 0, W, H);
  const L = I[clipFrame(S[k][3], j)], swapped = t >= ex.swap, R2 = I[clipFrame(swapped ? ex.right2 : ex.right, j)], su = swapped ? eo((t - ex.swap) / .16) : 1;
  g.save(); g.translate(-980 * (1 - u), 0); rr(g, 0, 0, 954, H, 0); g.clip(); g.filter = GRADE; coverDraw(g, L, 0, 0, 954, H); g.filter = 'none'; g.restore();
  g.save(); g.translate(980 * (1 - u) + (swapped ? 600 * (1 - su) : 0), 0); rr(g, 966, 0, 954, H, 0); g.clip(); g.filter = GRADE; coverDraw(g, R2, 966, 0, 954, H); g.filter = 'none';
  if (swapped && su < 1) { g.globalAlpha = .4 * (1 - su); for (let m = 1; m <= 3; m++) coverDraw(g, R2, 966 + 90 * m, 0, 954, H); } g.restore();
  g.fillStyle = RED; g.fillRect(954, 0, 12, H * u);
}
function tri(g, t, lt, k, I) {
  const ex = S[k][5], j = Math.floor(lt * 30 + 1e-6), bg = I[clipFrame('le', 45 + j)];
  g.save(); g.filter = 'blur(22px) brightness(.62) saturate(1.3)'; coverDraw(g, bg, -80, -80, W + 160, H + 160); g.filter = 'none'; g.restore();
  ex.phones.forEach(([n, ts], p) => {
    const u = (t - ts) / .2; if (u <= 0) return; const e = back(u, 1.7), x = 420 + p * 540, y = lerp(-700, 520, eo(u)) + 10 * Math.sin(t * 2 + p), rot = (p - 1) * .05 + (1 - eo(u)) * (p - 1 || 1) * .4;
    const ga = t >= ex.all ? 1 + .1 * Math.exp(-(t - ex.all) / .12) * (t - ex.all < .05 ? (t - ex.all) / .05 : 1) : 1;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(lerp(1.3, 1, e) * ga, lerp(1.3, 1, e) * ga); const w = 380, h = 676;
    g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 60; g.shadowOffsetY = 30; rr(g, -w / 2 - 14, -h / 2 - 14, w + 28, h + 28, 54); const bz = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); bz.addColorStop(0, '#3a3a42'); bz.addColorStop(.5, '#111114'); bz.addColorStop(1, '#2c2c33'); g.fillStyle = bz; g.fill(); g.restore();
    g.save(); rr(g, -w / 2, -h / 2, w, h, 42); g.clip(); g.filter = GRADE; coverDraw(g, I[clipFrame(n, j)], -w / 2, -h / 2, w, h); g.filter = 'none'; const gl = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(.35, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#050506'; rr(g, -54, -h / 2 + 12, 108, 26, 13); g.fill(); g.restore(); g.restore();
    shock(g, ts, t, x, 520, 200, '255,212,0'); if (p === 1) shock(g, ex.all, t, 960, 520, 300);
  });
}
function snapShot(g, t, lt, k, I, i) {
  const ex = S[k][5], j = Math.floor(lt * 30 + 1e-6), after = t >= ex.snap, img = I[clipFrame(after ? 're' : 'rr', j)];
  if (!after) foot(g, img, k, lt, { filter: 'saturate(.55) contrast(.85) brightness(1.05)' });
  else { const su = cl((t - ex.snap) / .2); foot(g, img, k, lt, { filter: `contrast(${1.14 + .25 * (1 - su)}) saturate(${1.05 + .4 * (1 - su)}) brightness(${.98 + .08 * (1 - su)})` }); }
}
function cards(g, t, lt, k, I) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H); const gl = g.createRadialGradient(960, 540, 50, 960, 540, 1000); gl.addColorStop(0, 'rgba(227,23,55,.35)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  const n = CARDS.length, per = .115, start = .1, cw = 1100, ch = 620;
  for (let c = n; c >= 0; c--) {           // c = n is the final ∞ card at the bottom of the deck
    const tf = t - (S[k][0] + start + c * per); if (c < n && tf > .2) continue;
    const depth = Math.max(0, c - Math.max(0, Math.floor((lt - start) / per))), f = c < n ? cl(tf / .2) : 0;
    g.save(); g.translate(960 + (c % 2 ? 1 : -1) * 1500 * eio(f) + depth * 6, 500 + depth * 14 - 300 * f * f); g.rotate((c % 2 ? 1 : -1) * (.03 * depth + 1.1 * eio(f))); const s = 1 - .025 * depth; g.scale(s, s);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.shadowOffsetY = 18; rr(g, -cw / 2, -ch / 2, cw, ch, 28); g.fillStyle = c === n ? RED : '#16161a'; g.fill(); g.shadowBlur = 0;
    if (c < n) { g.save(); rr(g, -cw / 2 + 16, -ch / 2 + 16, cw - 32, ch - 32, 18); g.clip(); g.filter = GRADE; coverDraw(g, I[clipFrame(CARDS[c], 0)], -cw / 2 + 16, -ch / 2 + 16, cw - 32, ch - 32); g.filter = 'none'; g.restore();
      rr(g, -cw / 2 + 40, -ch / 2 + 40, 180, 110, 18); g.fillStyle = RED; g.fill(); txt(g, 'V' + (c + 1), -cw / 2 + 130, -ch / 2 + 98, F(900, 76), '#fff'); }
    else txt(g, '∞', 0, 10, F(900, 420), '#fff');
    g.restore();
  }
}
function threeD(g, t, lt, k, I) {
  g.save(); g.filter = 'blur(18px) brightness(.35)'; coverDraw(g, I[clipFrame(S[k][5].bg, 0)], -60, -60, W + 120, H + 120); g.filter = 'none'; g.restore();
  const gl = g.createRadialGradient(960, 470, 20, 960, 470, 560); gl.addColorStop(0, 'rgba(227,23,55,.5)'); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
}
function threeDMark(g, lt) { const th = lt < .6 ? lerp(-Math.PI * 2, 0, back(lt / .6, 1.3)) : .45 * Math.sin((lt - .6) * 2.4), s = lerp(.3, 1, back(cl(lt / .35), 1.8)) * 400; mark3d(g, 960, 440, s, th); }
function endScene(g, t, I, k) {
  const t0 = S[k][0], bg = I[`shots/${k}/${pad(Math.min(Math.floor((t - t0) * 30), Math.ceil((S[k][1] - t0) * 30) + 3))}.jpg`];
  if (bg) { const z = 1.04 + .06 * cl((t - t0) / (S[k][1] - t0)); g.save(); g.translate(960 + 30 * Math.sin(t * .7), 540); g.scale(z, z); g.translate(-960, -540); g.filter = 'saturate(.7) brightness(.42)'; g.drawImage(bg, 0, 0, W, H); g.filter = 'none'; g.restore(); }
  g.fillStyle = 'rgba(11,11,13,.45)'; g.fillRect(0, 0, W, H);
  const hit = C.MUSIC.end_hit, pulse = t >= hit ? 1 + .12 * Math.exp(-(t - hit) / .15) : 1;
  const u = cl((t - t0) / .12), sc = lerp(2.6, 1, eo(u)) * pulse; g.save(); g.translate(960, 300); g.scale(sc, sc); const gl = g.createRadialGradient(0, 0, 10, 0, 0, 300); gl.addColorStop(0, 'rgba(227,23,55,.55)'); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(-300, -300, 600, 600); g.globalAlpha = cl(u * 3); pmark(g, 0, 0, 180); g.restore();
  shock(g, t0 + .04, t, 960, 300, 100); shock(g, hit, t, 960, 300, 100, '255,212,0');
  txt(g, 'POWER', 960, 470, F(900, 66), '#fff', { ls: 20, a: (t - t0 - .1) / .2 });
  const ends = CAP.filter(c => c.style === 'end'), url = ends[0].words[0], c2 = ends[1];
  if (t >= url.show) {                     // typed in, never before it is spoken
    const s = 'powerstudios.online', n = Math.min(s.length, Math.floor((t - url.show) / .03) + 1), typed = s.slice(0, n);
    g.save(); g.font = F(800, 136); const fw = g.measureText(s).width; g.restore(); const x0 = 960 - fw / 2;
    txt(g, typed, x0, 640, F(800, 136), '#fff', { al: 'left', sh: 30 }); if (n < s.length || Math.floor(t * 2.5) % 2 === 0) { g.save(); g.font = F(800, 136); const tw = g.measureText(typed).width; g.restore(); g.fillStyle = YEL; g.fillRect(x0 + tw + 8, 580, 10, 120); }
    if (n >= s.length) { g.fillStyle = YEL; g.fillRect(x0, 728, fw * eio((t - url.show - .6) / .35), 12); }
  }
  g.save(); g.font = F(700, 64); const sp = g.measureText(' ').width, ws = c2.words.map(w => g.measureText(w.w).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1); g.restore();
  let x = 960 - tot / 2; c2.words.forEach((w, j) => { if (t >= w.show) { const uu = eo((t - w.show) / .18), b = 1 + .3 * (1 - back(cl((t - w.show) / .2), 2.5)); g.save(); g.translate(x + ws[j] / 2, 820); g.scale(b, b); txt(g, w.w, 0, 0, F(700, 64), j === 3 ? YEL : '#fff', { a: uu, sh: 20 }); g.restore(); } x += ws[j] + sp; });
}
// ---------- one frame ----------
function drawFrame(g, t, i, I) {
  const k = shotAt(t), [t0, t1, kind, src, s0, ex] = S[k], lt = t - t0, j = Math.floor(lt * 30 + 1e-6), sw = activeSlam(t);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  let slamDone = false;
  if (src === 'end') { endScene(g, t, I, k); }
  else if (src === 'mark') { g.fillStyle = NB; g.fillRect(0, 0, W, H); const p = CAP.find(c => c.style === 'hook' && c.t0 > 30).words[1].show; if (t >= p) slamMark(g, p, t, 960, 400, 320); }
  else {
    g.save(); camera(g, k, lt, t, i, ex.slow ? .4 : 1);
    if (kind === 'v') foot(g, I[`shots/${k}/${pad(j)}.jpg`], k, lt);
    else if (kind === 'snap') snapShot(g, t, lt, k, I, i);
    else if (kind === 'tall') { const img = I[clipFrame('le', Math.round(s0 * 30) - 6 + j)]; g.save(); g.filter = 'blur(28px) brightness(.45)'; coverDraw(g, img, -60, -60, W + 120, H + 120); g.filter = 'none'; g.restore(); g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 60; g.fillStyle = '#000'; g.fillRect(656, 0, 608, H); g.restore(); g.filter = GRADE; coverDraw(g, img, 656, 0, 608, H); g.filter = 'none'; }
    else if (kind === 'split') split(g, t, lt, k, I, i);
    else if (kind === 'tri') tri(g, t, lt, k, I);
    else if (src === 'cards') cards(g, t, lt, k, I);
    else if (src === '3d') threeD(g, t, lt, k, I);
    else if (kind === 'g') {
      const q = Q[k][Math.min(j, Q[k].length - 1)], png = I[`shots/${k}/${pad(j)}.png`];
      if (ex.ui === 'feed') feedUI(lt, ex.stop - t0, I); else if (ex.ui === 'notif') notifUI(lt); else if (ex.ui === 'upload') uploadUI(lt);
      screenOn(g, q, phC); if (png) { g.save(); g.filter = GRADE; g.drawImage(png, 0, 0, W, H); g.restore(); }
    }
    // the slam behind the speaker (depth) when a cut-out exists for this frame
    const cut = kind === 'v' && ex.matte ? I[`shots/${k}/m${pad(j)}.png`] : kind === 'snap' && t >= ex.snap ? I[`clips/re/m${pad(j)}.png`] : null;
    if (sw && cut) { g.restore(); drawSlam(g, sw, t); g.save(); camera(g, k, lt, t, i, 1); g.filter = GRADE; g.drawImage(cut, 0, 0, W, H); g.filter = 'none'; slamDone = true; }
    if (src === '3d') { g.restore(); if (sw) { drawSlam(g, sw, t); slamDone = true; } g.save(); threeDMark(g, lt); }
    g.restore();
  }
  if (kind === 'snap' && t >= ex.snap && t - ex.snap < .17) glitch(g, t - ex.snap, i);
  if (ex.tr === 'glitch') glitch(g, lt, i);
  if (ex.fx === 'captions') fxCaptions(g, lt); if (ex.fx === 'calendar') fxCalendar(g, lt);
  if (k <= 3) { const p = CAP[0].words[1].show; if (t >= p) slamMark(g, p, t, 960, 380, 290); }
  if (ex.big) { const gl = g.createRadialGradient(960, 420, 100, 960, 420, 900); gl.addColorStop(0, 'rgba(0,0,0,.45)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); }
  if (sw && !slamDone) drawSlam(g, sw, t);
  lightLeak(g, t); redFlash(g, t);
  return k;
}
function post(g, i) {
  g.drawImage(vignC, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .05; const gx = Math.floor(hash(i, 11) * 256), gy = Math.floor(hash(i, 12) * 256); for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) g.drawImage(grainC, x, y); g.restore();
}
window.boot = async (c) => {
  C = c; S = c.shots; CAP = c.captions; Q = c.quads; HITS = c.hits; out = cv(W, H); octx = out.getContext('2d'); phC = cv(540, 960); phx = phC.getContext('2d');
  tmpC = cv(W, H); tmx = tmpC.getContext('2d'); rC = cv(W, H); rx = rC.getContext('2d'); cC = cv(W, H); cx2 = cC.getContext('2d');
  await document.fonts.load('900 40px Mont'); await document.fonts.load('700 40px Mont'); await document.fonts.load('800 40px Mont');
  grainC = cv(512, 512); const q = grainC.getContext('2d'), id = q.createImageData(512, 512); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (hash(i, 99) - .5) * 200; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } q.putImageData(id, 0, 0);
  vignC = cv(W, H); const v = vignC.getContext('2d'), gr = v.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1200); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); v.fillStyle = gr; v.fillRect(0, 0, W, H);
  return { shots: S.length, chunks: CAP.length, hits: HITS.length };
};
window.frame = async (i, qv) => {
  const t0 = performance.now(), t = i / C.FPS, I = {};
  for (const p of needs(t)) I[p] = await load(p);
  octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.filter = 'none'; octx.globalCompositeOperation = 'source-over';
  const k = drawFrame(octx, t, i, I); post(octx, i);
  const ra = rgbAmt(t); if (ra > 1) rgbSplit(octx, ra);
  if (t > 1.2 && S[k][3] !== 'end' && S[k][3] !== 'mark') { octx.save(); octx.globalAlpha = .92; octx.shadowColor = 'rgba(0,0,0,.5)'; octx.shadowBlur = 16; pmark(octx, 92, 92, 64); octx.restore(); }
  captions(octx, t);
  window.lastMs = performance.now() - t0; return out.toDataURL('image/jpeg', qv);
};
