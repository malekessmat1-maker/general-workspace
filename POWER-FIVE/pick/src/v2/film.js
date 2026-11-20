// PICK ONE v2: the three-second game, framed by real footage (a real thumb on a real phone, real viewers, a real crowd). Every frame is a pure function of the frame index (canvas 2D).
const W = 1920, H = 1080, RED = '#E31737', YEL = '#FFD400', NB = '#0B0B0D', GOLD = '#FFC233';
const PMARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
let C, B, T, RD, out, octx, GS, gsx, UI, uix, QUADS, clips = {}, grainC, DUST = [], TILES = [], CONE = [], GLOW = {}, imgCache = {};
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
const eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = u => { u = cl(u); const c = 2.2; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const loadImg = p => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + p)); i.src = p; });
const F = (w, s) => `${w} ${s}px Mont`;
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function txt(g, s, x, y, font, col, o = {}) {
  g.save(); g.font = font; g.textAlign = o.al || 'center'; g.textBaseline = o.bl || 'middle'; g.letterSpacing = (o.ls || 0) + 'px';
  if (o.sh) { g.shadowColor = o.shc || 'rgba(0,0,0,.75)'; g.shadowBlur = o.sh; g.shadowOffsetY = o.shy ?? 4; }
  g.fillStyle = col; g.fillText(s, x, y); g.restore();
}
// a line made of [text, colour] runs, centred on x; returns width
function runs(g, parts, x, y, font, o = {}) {
  g.save(); g.font = font; g.letterSpacing = (o.ls || 0) + 'px'; let w = 0; for (const p of parts) w += g.measureText(p[0]).width;
  let sc = o.maxW && w > o.maxW ? o.maxW / w : 1; g.translate(x, y); g.scale(sc, sc); g.textAlign = 'left'; g.textBaseline = 'middle';
  if (o.sh) { g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = o.sh; g.shadowOffsetY = 5; }
  let cx = -w / 2; for (const p of parts) { g.fillStyle = p[1]; g.fillText(p[0], cx, 0); cx += g.measureText(p[0]).width; }
  g.restore(); return w * sc;
}
const bt = b => b * B;                       // beat -> seconds
// ---------- the stage ----------
function stage(g, t, heat = 0, warm = 0) {
  g.fillStyle = '#060608'; g.fillRect(0, 0, W, H);
  let gr = g.createRadialGradient(W / 2, H * 1.05, 60, W / 2, H * 1.05, 1250); gr.addColorStop(0, `rgba(227,23,55,${.42 + .2 * heat})`); gr.addColorStop(.45, 'rgba(120,10,34,.20)'); gr.addColorStop(1, 'rgba(10,6,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createRadialGradient(W / 2, -200, 50, W / 2, -200, 1100); gr.addColorStop(0, `rgba(255,190,90,${.16 + .12 * warm})`); gr.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // spotlight cones
  g.save(); g.globalCompositeOperation = 'screen';
  const cones = [[180, -.42, 'rgba(255,205,120,', .9], [1740, .42, 'rgba(255,205,120,', 1.3], [620, -.12, 'rgba(255,60,90,', 2.1], [1300, .12, 'rgba(255,60,90,', 2.9]];
  for (const [x0, a0, col, ph] of cones) {
    const a = a0 + .09 * Math.sin(t * .8 + ph) + heat * .05 * Math.sin(t * 3 + ph), spr = col.includes('205') ? CONE[0] : CONE[1];
    g.save(); g.translate(x0, -60); g.rotate(-a); g.globalAlpha = Math.min(1, .72 + .28 * heat); g.drawImage(spr, -300 * (1 + .2 * heat), -40, 600 * (1 + .2 * heat), 1580); g.restore();
  }
  g.restore();
  // glossy floor
  const fy = 948; gr = g.createLinearGradient(0, fy, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(.06, 'rgba(255,255,255,.02)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = gr; g.fillRect(0, fy, W, H - fy);
  g.fillStyle = 'rgba(255,220,160,.22)'; g.fillRect(0, fy, W, 2);
  // dust in the beams
  g.save(); g.globalCompositeOperation = 'screen';
  for (const d of DUST) { const x = (d.x + t * d.vx + 40 * Math.sin(t * d.f + d.p)) % (W + 80) - 40, y = ((d.y - t * d.vy) % (H + 80) + H + 80) % (H + 80) - 40, a = d.a * (.6 + .4 * Math.sin(t * d.f * 2 + d.p)); g.fillStyle = `rgba(255,225,170,${a})`; g.beginPath(); g.arc(x, y, d.r, 0, 7); g.fill(); }
  g.restore();
}
function finish(g, i) {
  let gr = g.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1220); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.62)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .07; const gx = Math.floor(hash(i, 11) * 256), gy = Math.floor(hash(i, 12) * 256); for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) g.drawImage(grainC, x, y); g.restore();
}
// ---------- props ----------
function badge(g, cx, cy, s, letter, sc = 1, rot = 0) {
  g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(sc, sc); const r = s * .26;
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26; g.shadowOffsetY = 12; rr(g, -s / 2, -s / 2, s, s, r); g.fillStyle = '#7a4a00'; g.fill(); g.shadowColor = 'transparent';
  let gr = g.createLinearGradient(0, -s / 2, 0, s / 2); gr.addColorStop(0, '#FFF0A8'); gr.addColorStop(.45, '#FFC83A'); gr.addColorStop(.55, '#F2A400'); gr.addColorStop(1, '#C97800');
  rr(g, -s / 2 + 3, -s / 2 + 3, s - 6, s - 9, r - 2); g.fillStyle = gr; g.fill();
  g.save(); rr(g, -s / 2 + 3, -s / 2 + 3, s - 6, s - 9, r - 2); g.clip(); gr = g.createLinearGradient(0, -s / 2, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,.08)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, -s * .52, s * .72, s * .46, 0, 0, 7); g.fill(); g.restore();
  txt(g, letter, 0, s * .03, F(900, s * .66), '#1a0f00'); txt(g, letter, 0, s * .03 - 2, F(900, s * .66), '#2b1900');
  g.restore();
}
function pmark(g, x, y, s, col = RED, dot = '#F4F4F6') { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); g.fillStyle = col; g.fill(PMARK, 'evenodd'); g.fillStyle = dot; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); }
// a video panel. o: {dim 0..1, glow 0..1, tall, t}
function panel(g, img, cx, cy, w, h, o = {}) {
  const sc = o.sc || 1; g.save(); g.translate(cx, cy); g.rotate(o.rot || 0); g.scale(sc, sc); const x = -w / 2, y = -h / 2, tall = o.tall, rad = tall ? 40 : 20, bz = tall ? 13 : 0;
  if (o.glow) {
    const p = .8 + .2 * Math.sin((o.t || 0) * 9), key = w + 'x' + h; if (!GLOW[key]) { const m = 260, c = cv((w + 2 * bz + 2 * m) / 2, (h + 2 * bz + 2 * m) / 2), q = c.getContext('2d'); q.scale(.5, .5); q.translate(m, m); q.shadowColor = 'rgba(255,190,40,.95)'; q.shadowBlur = 80; rr(q, -6, -6, w + 2 * bz + 12, h + 2 * bz + 12, rad + bz + 6); q.fillStyle = 'rgba(255,200,60,1)'; q.fill(); q.shadowColor = 'rgba(227,23,55,.8)'; q.shadowBlur = 140; q.fill(); GLOW[key] = [c, m]; }
    const [gc, m] = GLOW[key]; g.save(); g.globalAlpha = o.glow * p; g.drawImage(gc, x - bz - m, y - bz - m, gc.width * 2, gc.height * 2); g.restore();
  } else { g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 50; g.shadowOffsetY = 26; rr(g, x - bz, y - bz, w + 2 * bz, h + 2 * bz, rad + bz); g.fillStyle = '#000'; g.fill(); g.restore(); }
  if (tall) { rr(g, x - bz, y - bz, w + 2 * bz, h + 2 * bz, rad + bz); const bg = g.createLinearGradient(x, y, x + w, y + h); bg.addColorStop(0, '#34343a'); bg.addColorStop(.5, '#0e0e11'); bg.addColorStop(1, '#2a2a30'); g.fillStyle = bg; g.fill(); }
  g.save(); rr(g, x, y, w, h, rad); g.clip(); g.fillStyle = '#000'; g.fillRect(x, y, w, h);
  if (o.dim) g.filter = `saturate(${1 - .8 * o.dim}) brightness(${1 - .62 * o.dim})`;
  if (img) g.drawImage(img, x, y, w, h); g.filter = 'none';
  const gl = g.createLinearGradient(x, y, x + w * .7, y + h); gl.addColorStop(0, 'rgba(255,255,255,.10)'); gl.addColorStop(.32, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(x, y, w, h);
  if (tall) { g.fillStyle = '#050506'; rr(g, -46, y + 12, 92, 24, 12); g.fill(); }
  g.restore();
  rr(g, x, y, w, h, rad); g.lineWidth = o.glow ? 7 : 3; g.strokeStyle = o.glow ? `rgba(255,${200 + 40 * o.glow},${90 + 120 * o.glow},1)` : `rgba(255,255,255,${.22 - .14 * (o.dim || 0)})`; g.stroke();
  g.restore();
}
function ring(g, cx, cy, r, frac, label, o = {}) {
  const sc = o.sc || 1, urgent = o.urgent || 0; g.save(); g.translate(cx, cy); g.scale(sc, sc);
  g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.beginPath(); g.arc(0, 0, r + 22, 0, 7); let gr = g.createLinearGradient(0, -r, 0, r); gr.addColorStop(0, '#2c2c33'); gr.addColorStop(1, '#0c0c0f'); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,220,150,.35)'; g.stroke();
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = 16; g.strokeStyle = 'rgba(255,255,255,.10)'; g.stroke();
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a) * (r - 24), Math.sin(a) * (r - 24)); g.lineTo(Math.cos(a) * (r - 15), Math.sin(a) * (r - 15)); g.stroke(); }
  if (frac > 0) { const col = urgent ? '#FF3050' : GOLD; g.save(); g.shadowColor = col; g.shadowBlur = 26; g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); g.lineWidth = 16; g.lineCap = 'round'; g.strokeStyle = col; g.stroke(); g.restore(); }
  if (label === 'check') { g.strokeStyle = GOLD; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = GOLD; g.shadowBlur = 20; g.beginPath(); g.moveTo(-r * .38, r * .02); g.lineTo(-r * .1, r * .3); g.lineTo(r * .42, -r * .3); g.stroke(); }
  else if (label != null) txt(g, String(label), 0, r * .06, F(900, r * 1.15), urgent ? '#FF4A64' : '#fff', { sh: 12 });
  const hl = g.createLinearGradient(0, -r - 22, 0, 0); hl.addColorStop(0, 'rgba(255,255,255,.16)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.beginPath(); g.arc(0, 0, r + 21, Math.PI, 0); g.fill();
  g.restore();
}
function pill(g, x, y, w, h, o = {}) { g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24; g.shadowOffsetY = 8; rr(g, x, y, w, h, h / 2); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#2b2b32'); gr.addColorStop(1, '#101014'); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2.5; g.strokeStyle = o.stroke || 'rgba(255,214,130,.55)'; g.stroke(); g.restore(); }
// tally, top right: POWER n · RAW 0, the POWER digit flips
function tally(g, t, appearT, flips) {
  if (t < appearT) return; const u = back((t - appearT) / .35), w = 590, h = 78, x = W - 60 - w, y = 44 - (1 - u) * 160;
  pill(g, x, y, w, h); const cy = y + h / 2 + 2; pmark(g, x + 48, cy - 1, 42);
  txt(g, 'POWER', x + 82, cy, F(900, 44), '#fff', { al: 'left', ls: 1 }); txt(g, '·', x + 384, cy - 2, F(900, 44), 'rgba(255,255,255,.5)'); txt(g, 'RAW', x + 406, cy, F(800, 44), '#8d8d96', { al: 'left', ls: 1 }); txt(g, '0', x + 546, cy, F(900, 46), '#8d8d96');
  let n = 0, ft = -9; for (const f of flips) if (t >= f) { n++; ft = f; }
  const fu = cl((t - ft) / .22); g.save(); rr(g, x + 306, y + 8, 54, h - 16, 10); g.fillStyle = RED; g.fill(); g.clip();
  if (fu < 1 && n > 0) txt(g, String(n - 1), x + 333, cy + fu * 70, F(900, 48), '#fff');
  txt(g, String(n), x + 333, cy - (1 - back(fu)) * 70, F(900, 48), '#fff'); g.restore();
  if (fu < 1) { g.save(); g.globalAlpha = (1 - fu) * .8; rr(g, x - 6 - fu * 14, y - 6 - fu * 14, w + 12 + fu * 28, h + 12 + fu * 28, h); g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke(); g.restore(); }
}
function stamp(g, cx, cy, t0, t, s = 1, al = 1) {
  const k = t - t0; if (k < 0) return; const u = cl(k / .13), sc = lerp(2.6, 1, eo(u)) * s, sh = k < .3 ? Math.sin(k * 90) * 5 * (1 - k / .3) : 0;
  g.save(); g.translate(cx + sh, cy); g.rotate(-.13); g.scale(sc, sc); g.globalAlpha = cl(u * 1.6) * al; const w = 360, h = 168;
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 30; g.shadowOffsetY = 10; rr(g, -w / 2, -h / 2, w, h, 20); g.fillStyle = 'rgba(11,11,13,.9)'; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 7; g.strokeStyle = RED; g.stroke(); rr(g, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 11); g.lineWidth = 2.5; g.stroke();
  txt(g, 'EDITED BY', 0, -36, F(800, 44), '#fff', { ls: 3 }); pmark(g, -132, 30, 56); txt(g, 'POWER', 36, 32, F(900, 60), RED, { ls: 2 });
  g.restore();
  if (k < .35) { g.save(); g.globalAlpha = (1 - k / .35) * .7 * al; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.ellipse(cx, cy, 190 + k * 500, 100 + k * 300, -.13, 0, 7); g.stroke(); g.restore(); }
}
function sparks(g, cx, cy, t0, t, n = 26, seed = 1, spread = 520) {
  const k = t - t0; if (k < 0 || k > .9) return; g.save(); g.globalCompositeOperation = 'screen';
  for (let j = 0; j < n; j++) { const a = hash(seed, j) * 6.283, v = spread * (.4 + hash(seed + 5, j)), d = v * (1 - Math.pow(1 - k / .9, 2.4)), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .7 + 260 * k * k, al = 1 - k / .9; g.fillStyle = j % 3 ? `rgba(255,205,80,${al})` : `rgba(255,70,100,${al})`; g.save(); g.translate(x, y); g.rotate(a + k * 8); g.fillRect(-8, -3, 16, 6); g.restore(); }
  g.restore();
}
// ---------- the game screen (rounds), drawn into its own 1920x1080 canvas so the turn can pull back from it ----------
function clipFrame(r, which, t) {          // raw and edit are the same take, frame-aligned; both stop on zero, the edit runs on a little after the reveal
  const fr = clips[which === 'e' ? r.e : r.r], t0 = bt(r.a), tz = bt(r.zero), tv = bt(r.rev); let s = Math.min(t, tz) - t0; if (which === 'e' && t > tv) s += t - tv;
  return fr[cl(Math.round(s * 30), 0, fr.length - 1)];
}
function drawRound(g, r, t, last) {
  const b = t / B, tall = r.tall, t0 = bt(r.a), tz = bt(r.zero), tv = bt(r.rev), tr = bt(r.raw), ts = bt(r.stamp), tOut = bt(r.out), bold = r.n - 1;
  const pw = tall ? 560 : 836, ph = tall ? 797 : 470, cxA = tall ? 500 : 500, cxB = tall ? 1420 : 1420, cy = tall ? 528 : 448, rcx = 960, rcy = tall ? 470 : 448 + 235, rr_ = tall ? 110 : 92;
  const editCx = r.edit === 'A' ? cxA : cxB, rawCx = r.edit === 'A' ? cxB : cxA;
  const uin = back((t - t0) / .26), uout = 0, rv = cl((t - tv) / .25), rw = cl((t - tr) / .3);
  // camera push
  const push = 1 + (.022 + .006 * bold) * cl((t - t0) / (tOut - t0)) + (t > tz && t < tv ? .012 * eo((t - tz) / .15) : 0) + (t >= tv ? .012 : 0);
  g.save(); g.translate(W / 2, H / 2); g.scale(push, push); g.translate(-W / 2, -H / 2);
  for (const side of ['A', 'B']) {
    const isE = side === r.edit, cx = side === 'A' ? cxA : cxB, dir = side === 'A' ? -1 : 1, off = (1 - uin) * 1100 * dir + uout * 1300 * dir;
    const img = clipFrame(r, isE ? 'e' : 'r', t), frozen = t > tz && t < tv;
    const o = { tall, t, sc: isE ? 1 + .035 * back(rv) : 1 - .06 * eo(rw), dim: isE ? 0 : eo(rw), glow: isE ? rv : 0, rot: (1 - uin) * .08 * dir };
    panel(g, img, cx + off, cy - (isE ? 8 * rv : 0), pw, ph, o);
    if (frozen) { g.save(); g.globalAlpha = .55 * (1 - cl((t - tz) / .12)); g.fillStyle = '#fff'; rr(g, cx - pw / 2, cy - ph / 2, pw, ph, tall ? 40 : 20); g.fill(); g.restore(); }
    // badge on the outer top corner
    const bs = 124, bx = cx + off + dir * (pw / 2 + (tall ? 24 : -30)) * (isE ? 1 + .035 * rv : 1), by = cy - ph / 2 + (tall ? 170 : -34), pop = cl((t - t0 - .12) / .3);
    badge(g, bx, by, bs, side, back(pop) * (1 + (isE ? .14 * Math.sin(Math.PI * cl((t - tv) / .3)) : 0)) * (isE ? 1 : 1 - .12 * rw), dir * .07);
  }
  // timer ring
  const c = r.c; let label = 3, frac = 1, pulse = 0, urgent = 0;
  if (b >= c[0]) { frac = 1 - cl((b - c[0]) / (r.zero - c[0])); for (let k = 0; k < 3; k++) if (b >= c[k]) { label = 3 - k; pulse = cl(1 - (b - c[k]) / .5); } urgent = label === 1 ? 1 : 0; }
  if (t >= tz) { label = t >= tv ? 'check' : 0; frac = 0; pulse = cl(1 - (t - tz) / .25); urgent = t < tv ? 1 : 0; }
  ring(g, rcx, rcy + (1 - uin) * -400 - uout * 500, rr_, frac, label, { sc: 1 + .16 * pulse * pulse, urgent });
  // bottom zone: the question, then the verdict
  const by = tall ? 1000 : 846;
  if (t < tv) { const a = cl((t - t0) / .25) * (1 - cl((t - tz) / .15)); if (!tall) { g.save(); g.globalAlpha = a; runs(g, [['WHICH ONE WOULD YOU ', '#fff'], ['KEEP WATCHING?', YEL]], 960, by + 6, F(900, 56), { ls: 1, sh: 14 }); g.restore(); } }
  if (t >= tz && t < tv && !tall) { g.save(); g.globalAlpha = cl((t - tz) / .1); txt(g, 'LOCKED IN.', 960, by + 6, F(900, 64), '#fff', { ls: 6, sh: 14 }); g.restore(); }
  if (t >= tv) {
    const u = back((t - tv) / .3); g.save(); g.globalAlpha = cl((t - tv) / .1) * (1 - uout); g.translate(editCx, by + (tall ? 0 : 6) + (1 - u) * 50); g.scale(.7 + .3 * u, .7 + .3 * u);
    runs(g, [['YOU PICKED ', '#fff'], ['THIS ONE.', YEL]], 0, 0, F(900, tall ? 60 : 64), { sh: 16, maxW: tall ? 860 : 860 }); g.restore();
    // arrow up to the winner
    g.save(); g.globalAlpha = cl((t - tv) / .15) * (1 - uout); const ay = (tall ? 950 : 748) + 5 * Math.sin(t * 10); g.fillStyle = YEL; g.beginPath(); g.moveTo(editCx, ay - 20); g.lineTo(editCx + 26, ay + 12); g.lineTo(editCx - 26, ay + 12); g.closePath(); g.fill(); g.restore();
  }
  if (t >= tr) { const u = eo((t - tr) / .3); g.save(); g.globalAlpha = u * (1 - uout); runs(g, [['SAME FOOTAGE. ', '#b9b9c2'], ['NOT EDITED.', '#fff']], rawCx, by + (tall ? 0 : 6) + (1 - u) * 24, F(800, 46), { sh: 12, maxW: 860 }); g.restore(); }
  g.save(); g.globalAlpha = cl(1 - uout * 3); stamp(g, editCx + (tall ? pw / 2 - 90 : (r.edit === 'A' ? -pw / 2 + 215 : pw / 2 - 215)), cy + (tall ? -ph / 2 + 130 : ph / 2 - 120), ts, t, tall ? 1.05 : 1.05, cl(1 - uout * 3)); g.restore();
  sparks(g, editCx, cy, tv, t, 26 + 12 * bold, r.n * 7, 520 + 80 * bold);
  g.restore();
  // header: round pill
  const u = back((t - t0) / .3); pill(g, 60, 44 - (1 - u) * 160, 300, 78); txt(g, 'ROUND ' + r.n, 60 + 150, 44 + 41 - (1 - u) * 160, F(900, 44), '#fff', { ls: 3 });
  // reveal flash
  if (t >= tv && t < tv + .12) { g.fillStyle = `rgba(255,214,120,${.3 * (1 - (t - tv) / .12)})`; g.fillRect(0, 0, W, H); }
}
function drawGame(g, t, i) {
  const b = t / B; let r = RD[0]; for (const q of RD) if (b >= q.a) r = q;
  stage(g, t, cl((b - r.c[0]) / (r.zero - r.c[0])) * (b < r.rev ? 1 : .3) * (.6 + .2 * r.n), b >= r.rev ? 1 : 0);
  drawRound(g, r, t, r.n === 3);
  tally(g, t, bt(RD[0].stamp) - .12, RD.map(q => bt(q.stamp)));
}
// ---------- scenes ----------
function sceneTitle(g, t, i) {
  const b = t / B; stage(g, t, .3 + .3 * Math.max(0, Math.sin(b * Math.PI)) ** 8, .4);
  const out = eio((b - 6.55) / .45), z = 1 + .03 * (t / bt(7));
  g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2 - out * 900);
  const bp = 1 + .05 * Math.pow(Math.max(0, 1 - (b % 1) * 2.2), 2);
  ring(g, 960, 196, 104, b < 4 ? 1 : 1 - .0 , 3, { sc: back(cl(t / .35 + .35)) * bp });
  const u = cl(t / .3 + .25), sc = lerp(1.9, 1, eo(u));
  g.save(); g.translate(960, 500); g.scale(sc, sc); g.globalAlpha = cl(u * 1.4);
  g.save(); g.shadowColor = 'rgba(227,23,55,.9)'; g.shadowBlur = 70; runs(g, [['PICK ', '#fff'], ['ONE', YEL], ['.', RED]], 0, 0, F(900, 300), { ls: -4 }); g.restore();
  runs(g, [['PICK ', '#fff'], ['ONE', YEL], ['.', RED]], 0, 0, F(900, 300), { ls: -4, sh: 30 }); g.restore();
  if (b >= T.sub) { const v = back((b - T.sub) / .7); g.save(); g.globalAlpha = cl((b - T.sub) / .25); g.translate(960, 730 + (1 - v) * 60); pill(g, -420, -52, 840, 104, { stroke: 'rgba(255,214,130,.8)' }); runs(g, [['You have ', '#fff'], ['3 seconds.', YEL]], 0, 2, F(900, 68)); g.restore(); }
  if (b >= T.rules) { const v = eo((b - T.rules) / .7); g.save(); g.globalAlpha = v; txt(g, 'Which one would you keep watching?', 960, 882 + (1 - v) * 30, F(700, 54), '#fff', { sh: 14 }); g.restore(); }
  // A / B badges flanking
  badge(g, 380, 730, 150, 'A', back(cl((b - T.sub) / .7)), -.12 + .03 * Math.sin(t * 2)); badge(g, 1540, 730, 150, 'B', back(cl((b - T.sub - .5) / .7)), .12 + .03 * Math.sin(t * 2 + 1));
  g.restore();
}
function tileImg(k, t) { const names = ['r2r', 'r1e', 'r1r', 'r2e', 'r3r', 'r3e'], nm = names[k % 6], fr = clips[nm], n = Math.min(fr.length, nm[2] === 'e' ? (nm === 'r1e' ? 60 : 130) : 100), ph = Math.floor(hash(k, 3) * n); let j = (Math.floor(t * 30) + ph) % (2 * n - 2); if (j >= n) j = 2 * n - 2 - j; return [fr[j], nm[2] === 'e', nm[1] === '3']; }
function sceneTurn(g, t, i, bgImg) {
  const b = t / B, u = eio((b - T.pull) / 1.6), tw = 384, th = 216, gap = 26, z = lerp(1, tw / W, u), drift = Math.max(0, t - bt(T.pull + 1.6)) * 26, zz = 1 + .05 * cl((b - T.pull) / 14);
  g.fillStyle = '#050507'; g.fillRect(0, 0, W, H); if (bgImg) { g.save(); g.globalAlpha = cl(u * 1.6); const zc = 1.04 + .05 * cl((b - T.pull) / 14); g.drawImage(bgImg, W / 2 - W * zc / 2, H / 2 - H * zc / 2, W * zc, H * zc); g.restore(); }
  g.save(); g.translate(W / 2, H / 2); g.scale(zz, zz); g.rotate(-.02 * u); g.translate(-W / 2, -H / 2);
  if (u > 0) {
    const sp = 1 / z;   // grid drawn in screen space scaled so it "arrives" with the pull-back
    g.save(); g.translate(W / 2, H / 2 - drift); g.scale(z * W / tw, z * W / tw);
    for (let ry = -3; ry <= 6; ry++) for (let cx_ = -3; cx_ <= 3; cx_++) {
      if (ry === 0 && cx_ === 0) continue; const k = (ry + 7) * 9 + cx_ + 4; if (hash(k, 77) < .42) continue; const x = cx_ * (tw + gap) - tw / 2, y = ry * (th + gap) - th / 2;
      if (Math.abs(y - drift * 0) > 2000) continue; const [img, isE, tall] = tileImg(k, t), per = 3, ph = ((t + hash(k, 9) * per) % per) / per, res = ph > .72, a = cl((u - .25) / .5) * .88;
      g.save(); g.globalAlpha = a; rr(g, x, y, tw, th, 14); g.clip(); g.fillStyle = '#111'; g.fillRect(x, y, tw, th);
      if (res && !isE) g.filter = 'saturate(.1) brightness(.3)';
      if (tall) g.drawImage(img, 0, img.height * .18, img.width, img.width * th / tw, x, y, tw, th); else g.drawImage(img, x, y, tw, th); g.filter = 'none'; g.restore();
      g.save(); g.globalAlpha = a; rr(g, x, y, tw, th, 14); g.lineWidth = res && isE ? 5 : 2; g.strokeStyle = res && isE ? GOLD : 'rgba(255,255,255,.14)'; if (res && isE) { g.shadowColor = GOLD; g.shadowBlur = 24; } g.stroke(); g.shadowColor = 'transparent';
      // mini timer
      const mx = x + tw - 34, my = y + 34; g.beginPath(); g.arc(mx, my, 20, 0, 7); g.fillStyle = 'rgba(8,8,10,.8)'; g.fill();
      if (!res) { g.beginPath(); g.arc(mx, my, 14, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - ph / .72)); g.strokeStyle = ph > .48 ? '#FF3050' : GOLD; g.lineWidth = 5; g.stroke(); }
      else if (isE) { g.strokeStyle = GOLD; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx - 9, my); g.lineTo(mx - 2, my + 7); g.lineTo(mx + 10, my - 7); g.stroke(); }
      else { g.strokeStyle = '#9a9aa2'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx - 8, my - 8); g.lineTo(mx + 8, my + 8); g.moveTo(mx + 8, my - 8); g.lineTo(mx - 8, my + 8); g.stroke(); }
      g.restore();
    }
    g.restore();
  }
  // the game screen, shrinking into its tile
  g.save(); g.translate(W / 2, H / 2 - drift * u); g.scale(z, z); g.save(); rr(g, -W / 2, -H / 2, W, H, 70 * u); g.clip(); g.drawImage(GS, -W / 2, -H / 2); g.restore();
  if (u > .3) { rr(g, -W / 2, -H / 2, W, H, 70 * u); g.lineWidth = 22; g.strokeStyle = `rgba(255,194,51,${cl((u - .3) / .3)})`; g.shadowColor = GOLD; g.shadowBlur = 120; g.stroke(); }
  g.restore(); g.restore();
  // the lines
  const dk = cl((b - T.lines[0] + .4) / .6); let gr = g.createLinearGradient(0, 610, 0, 1030); gr.addColorStop(0, 'rgba(5,5,7,0)'); gr.addColorStop(.3, `rgba(5,5,7,${.82 * dk})`); gr.addColorStop(.7, `rgba(5,5,7,${.82 * dk})`); gr.addColorStop(1, 'rgba(5,5,7,0)'); g.fillStyle = `rgba(5,5,7,${.22 * dk})`; g.fillRect(0, 0, W, H); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const L = [[['It took you ', '#fff'], ['3 seconds.', YEL]], [['Your viewers decide ', '#fff'], ['just as fast.', YEL]], [['Same footage. ', '#fff'], ['Same you.', '#fff']], [['The edit ', RED], ['is the difference.', '#fff']]];
  for (let k = 0; k < 4; k++) {
    const a = T.lines[k], e = k < 3 ? T.lines[k + 1] : T.offer; if (b < a || b > e + .3) continue; const v = back((b - a) / .6), o = cl((b - (e - .12)) / .3);
    g.save(); g.globalAlpha = cl((b - a) / .2) * (1 - o); g.translate(960, 820 + (1 - v) * 70 - o * 90); const s = .86 + .14 * v + .02 * (b - a) / (e - a); g.scale(s, s);
    const w = runs(g, L[k], 0, 0, F(900, 116), { sh: 30, maxW: 1700, ls: -1 });
    if (k === 3) { g.fillStyle = YEL; g.fillRect(-w / 2, 78, w * eo((b - a - .3) / .8), 10); }
    g.restore();
  }
}
function slotBox(g, y, hot, gold) {
  const w = 1040, x = 960 - w / 2, h = 170; g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 50; g.shadowOffsetY = 20; rr(g, x, y, w, h, 34); let gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#34343c'); gr.addColorStop(.12, '#1b1b20'); gr.addColorStop(1, '#0b0b0d'); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,214,130,.5)'; g.stroke();
  const col = gold ? GOLD : '#FF2A4C'; g.shadowColor = col; g.shadowBlur = 30 + 50 * hot; rr(g, x + 70, y + 16, w - 140, 16, 8); g.fillStyle = '#050506'; g.fill(); g.lineWidth = 3; g.strokeStyle = col; g.stroke(); g.shadowColor = 'transparent';
  pmark(g, 960 - 205, y + 104, 78); txt(g, 'POWER', 960 + 52, y + 106, F(900, 80), '#fff', { ls: 4 }); g.restore();
}
function sceneOffer(g, t, i) {
  const b = t / B; stage(g, t, .5, b >= T.back ? 1 : 0); const sy = 836, uin = eo((b - T.offer) / .8);
  g.save(); g.translate(W / 2, H / 2); const z = 1 + .03 * cl((b - T.offer) / 9); g.scale(z, z); g.translate(-W / 2, -H / 2);
  const tO = bt(T.offer), fr = clips.r1r, fe = clips.r1e;
  // raw goes in
  if (b < T.back + .1) {
    const u1 = back((b - T.offer) / .9), d = Math.pow(cl((b - T.drop) / .95), 2.2), w = 640, h = 360, cy = lerp(-260, 500, u1) + d * 640;
    g.save(); g.beginPath(); g.rect(0, 0, W, sy + 24); g.clip(); panel(g, fr[cl(Math.round((t - tO) * 30), 0, 68)], 960, cy, w * (1 - .12 * d), h, { dim: .15, rot: (1 - u1) * .1 });
    if (d < .5) { g.globalAlpha = 1 - d * 2; pill(g, 960 - 90, cy - h / 2 - 34, 180, 68, { stroke: 'rgba(255,255,255,.4)' }); txt(g, 'RAW', 960, cy - h / 2 + 2, F(900, 44), '#fff', { ls: 4 }); } g.restore();
  }
  // edit comes back
  const ub = back((b - T.back) / 1.1);
  if (b >= T.back) {
    const w = 800, h = 450, cy = lerp(sy + 260, 505, ub), tb = bt(T.back);
    g.save(); g.beginPath(); g.rect(0, 0, W, sy + 24); g.clip(); const fn = Math.round((t - tb) * 30); panel(g, fe[fn < 67 ? fn : cl(96 + fn - 67, 96, 140)], 960, cy, w, h, { glow: cl((b - T.back) / .5), t, sc: .7 + .3 * cl(ub) }); g.restore();
    g.save(); g.beginPath(); g.rect(0, 0, W, sy + 24); g.clip(); stamp(g, 960 - 250, cy + 130, bt(T.back + 1.5), t, .9); g.restore();
    sparks(g, 960, sy, tb, t, 34, 91, 620);
  }
  slotBox(g, sy + (1 - uin) * 400, cl(1 - Math.abs(b - T.back) / .8), b >= T.back - .1);
  g.restore();
  const lines = [[T.offer, T.back, [[['Send it ', '#fff'], ['raw.', '#b9b9c2']]]], [T.back, T.promise, [[['Get it back ', '#fff'], ['like this.', YEL]]]], [T.promise, T.card, [[['First edit in ', '#fff'], ['24 hours.', YEL]], [['Unlimited ', '#fff'], ['revisions.', YEL]]]]];
  for (const [a, e, ls] of lines) { if (b < a || b > e + .2) continue; const v = back((b - a) / .6), o = cl((b - (e - .1)) / .25); ls.forEach((l, k) => { const two = ls.length > 1; g.save(); g.globalAlpha = cl((b - a - k * .35) / .2) * (1 - o); const vv = back((b - a - k * .35) / .6); g.translate(960, (two ? 92 + k * 108 : 130) + (1 - vv) * -50); runs(g, l, 0, 0, F(900, two ? 92 : 122), { sh: 24, ls: -1 }); g.restore(); }); }
}
function sceneEnd(g, t, i) {
  const b = t / B, tp = bt(T.press), pk = t - tp; stage(g, t, .4 + (pk > 0 ? .6 * Math.exp(-pk * 2) : 0), 1);
  const z = 1 + .035 * cl((b - T.card) / 10); g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2);
  const u0 = back((b - T.card) / .8); g.save(); g.globalAlpha = cl((b - T.card) / .2); pmark(g, 960, 150 - (1 - u0) * 80, 150); g.restore();
  const u1 = cl((b - T.card) / .5), sc = lerp(1.7, 1, eo(u1)); g.save(); g.translate(960, 388); g.scale(sc, sc); g.globalAlpha = u1; g.save(); g.shadowColor = 'rgba(227,23,55,.8)'; g.shadowBlur = 60; runs(g, [['PICK ', '#fff'], ['POWER', RED], ['.', YEL]], 0, 0, F(900, 210), { ls: -3 }); g.restore(); runs(g, [['PICK ', '#fff'], ['POWER', RED], ['.', YEL]], 0, 0, F(900, 210), { ls: -3, sh: 26 }); g.restore();
  // the button: the B badge grown wide
  if (b >= T.url) {
    const ub = back((b - T.url) / .8), press = pk >= 0 && pk < .12 ? 1 : 0, rel = pk >= .12 ? Math.exp(-(pk - .12) * 9) * Math.cos((pk - .12) * 26) : 0, bw = 1280, bh = 184, by = 690, s = ub * (1 - .045 * press + .03 * rel) * (1 + (pk < 0 ? .012 * Math.sin(b * Math.PI) ** 2 : 0));
    g.save(); g.translate(960, by + press * 8); g.scale(s, s); g.globalAlpha = cl((b - T.url) / .15);
    if (pk >= 0) { g.save(); g.shadowColor = GOLD; g.shadowBlur = 120; g.globalAlpha = .6 + .4 * Math.exp(-pk * 3); rr(g, -bw / 2, -bh / 2, bw, bh, 56); g.fillStyle = GOLD; g.fill(); g.restore(); }
    g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 40; g.shadowOffsetY = press ? 6 : 22; rr(g, -bw / 2, -bh / 2, bw, bh, 56); g.fillStyle = '#7a4a00'; g.fill(); g.shadowColor = 'transparent';
    let gr = g.createLinearGradient(0, -bh / 2, 0, bh / 2); gr.addColorStop(0, '#FFF0A8'); gr.addColorStop(.45, '#FFC83A'); gr.addColorStop(.55, '#F2A400'); gr.addColorStop(1, '#C97800'); rr(g, -bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 14 + press * 6, 52); g.fillStyle = gr; g.fill();
    g.save(); rr(g, -bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 14, 52); g.clip(); gr = g.createLinearGradient(0, -bh / 2, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,.05)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, -bh * .62, bw * .56, bh * .5, 0, 0, 7); g.fill();
    const sw = ((t * .55) % 1.6) * bw * 1.4 - bw * .9; gr = g.createLinearGradient(sw, 0, sw + 220, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.transform(1, 0, -.4, 1, 0, 0); g.fillRect(sw, -bh, 220, bh * 2); g.restore();
    txt(g, 'powerstudios.online', 0, -2, F(900, 96), '#1a0f00', { ls: -1 });
    g.restore();
    if (pk >= 0 && pk < .7) for (let k = 0; k < 2; k++) { const q = pk - k * .12; if (q < 0) continue; g.save(); g.globalAlpha = (1 - q / .6) * .8; g.strokeStyle = k ? RED : GOLD; g.lineWidth = 8; rr(g, 960 - bw / 2 - q * 260, by - bh / 2 - q * 200, bw + q * 520, bh + q * 400, 56 + q * 200); if (q < .6) g.stroke(); g.restore(); }
    sparks(g, 960, by, tp, t, 60, 33, 900);
  }
  if (b >= T.btn) { const v = eo((b - T.btn) / .7); g.save(); g.globalAlpha = v; runs(g, [['First edit in 24 hours. ', '#fff'], ['Unlimited revisions.', '#fff']], 960, 872 + (1 - v) * 20, F(700, 50), { sh: 12 }); g.restore(); }
  // the cursor that presses it
  if (b >= T.btn + .5) {
    const a = eio((b - T.btn - .5) / (T.press - T.btn - .7)), x = lerp(1700, 1330, a), y = lerp(1160, 742, a) + (pk >= 0 && pk < .12 ? 8 : 0), s = 1 - (pk >= 0 && pk < .12 ? .12 : 0); g.save(); g.translate(x, y); g.scale(3.4 * s, 3.4 * s); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.lineTo(7.5, 23); g.lineTo(13, 35); g.lineTo(18, 33); g.lineTo(12.5, 21); g.lineTo(22, 21); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 1.6; g.strokeStyle = '#0B0B0D'; g.lineJoin = 'round'; g.stroke(); g.restore();
  }
  g.restore();
  tally(g, t, -1, RD.map(q => bt(q.stamp)));
  if (pk >= 0 && pk < .1) { g.fillStyle = `rgba(255,214,120,${.28 * (1 - pk / .1)})`; g.fillRect(0, 0, W, H); }
}
// ---------- real footage scenes ----------
const loadImg2 = p => { if (!imgCache[p]) { imgCache[p] = loadImg(p); const ks = Object.keys(imgCache); if (ks.length > 10) delete imgCache[ks[0]]; } return imgCache[p]; };
const pad4 = k => String(k).padStart(4, '0');
function homog(q, w, h) {                  // maps (0..w, 0..h) onto the quad TL, TR, BR, BL
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
  const gg = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den, a = x1 - x0 + gg * x1, b_ = x3 - x0 + hh * x3, d = y1 - y0 + gg * y1, e = y3 - y0 + hh * y3;
  return (u, v) => { u /= w; v /= h; const k = gg * u + hh * v + 1; return [(a * u + b_ * v + x0) / k, (d * u + e * v + y0) / k]; };
}
function drawQuad(g, src, q) {             // perspective by small affine triangles
  const w = src.width, h = src.height, P = homog(q, w, h), nx = 6, ny = 10;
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
function cover(g, img, x, y, w, h, fy = .5) { const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s; g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * fy, sw, sh, x, y, w, h); }
function feedUI(t) {                       // what is on the phone in the opening: a feed of videos, flicked along by the thumb
  const g = uix, w = 540, h = 960; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0d11'; g.fillRect(0, 0, w, h);
  const per = .95, k0 = Math.floor(t / per), u = eio(((t / per) % 1) / .42), scroll = (k0 + u) * 452, names = ['r2r', 'r1e', 'r3r', 'r2e', 'r1r', 'r3e'];
  for (let k = Math.floor(scroll / 452) - 1; k < Math.floor(scroll / 452) + 4; k++) {
    const y = 96 + k * 452 - scroll, nm = names[((k % 6) + 6) % 6], fr = clips[nm], img = fr[(Math.floor(t * 30) + k * 17 + 600) % Math.min(90, fr.length)];
    g.save(); rr(g, 18, y, w - 36, 284, 18); g.clip(); cover(g, img, 18, y, w - 36, 284, .2); g.restore();
    g.fillStyle = '#3a3a44'; g.beginPath(); g.arc(52, y + 336, 26, 0, 7); g.fill(); rr(g, 92, y + 318, 300, 16, 8); g.fillStyle = '#4a4a55'; g.fill(); rr(g, 92, y + 346, 190, 14, 7); g.fillStyle = '#33333c'; g.fill();
    g.beginPath(); g.arc(w - 58, y + 44, 20, 0, 7); g.fillStyle = 'rgba(8,8,10,.75)'; g.fill(); const ph = ((t + hash(k + 50, 9) * 3) % 3) / 3; g.beginPath(); g.arc(w - 58, y + 44, 13, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - ph)); g.strokeStyle = ph > .66 ? '#FF3050' : GOLD; g.lineWidth = 5; g.stroke();
  }
  g.fillStyle = '#0d0d11'; g.fillRect(0, 0, w, 84); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 84, w, 2); txt(g, 'For you', w / 2, 46, F(800, 34), '#fff'); g.fillStyle = RED; g.fillRect(w / 2 - 34, 72, 68, 5);
}
function roundUI(n, t) {                   // what is on the phone between rounds
  const g = uix, w = 540, h = 960; g.setTransform(1, 0, 0, 1, 0, 0); let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a0a10'); gr.addColorStop(1, '#0b0b0d'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  gr = g.createRadialGradient(w / 2, h, 20, w / 2, h, 700); gr.addColorStop(0, 'rgba(227,23,55,.5)'); gr.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  txt(g, 'ROUND', w / 2, 250, F(900, 96), '#fff', { ls: 6 }); txt(g, String(n), w / 2, 430, F(900, 260), YEL); badge(g, 150, 700, 150, 'A', 1, -.08); badge(g, 390, 700, 150, 'B', 1, .08); txt(g, 'PICK ONE.', w / 2, 860, F(900, 54), '#fff', { ls: 2 });
}
function onPhone(g, img, quad, dim = 0) {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); drawQuad(g, UI, quad);
  // screen glow and a soft reflection so the picture sits in the glass
  g.save(); g.beginPath(); g.moveTo(...quad[0]); for (let k = 1; k < 4; k++) g.lineTo(...quad[k]); g.closePath(); g.clip(); const gl = g.createLinearGradient(quad[0][0], quad[0][1], quad[2][0], quad[2][1]); gl.addColorStop(0, 'rgba(255,255,255,.16)'); gl.addColorStop(.3, 'rgba(255,255,255,.02)'); gl.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
  g.drawImage(img, 0, 0, W, H); if (dim) { g.fillStyle = `rgba(4,4,8,${dim})`; g.fillRect(0, 0, W, H); }
}
function sceneOpen(g, t, i, img, quad) {
  const b = t / B; feedUI(t); onPhone(g, img, quad);
  let gr = g.createLinearGradient(0, 0, 760, 0); gr.addColorStop(0, 'rgba(4,4,8,.86)'); gr.addColorStop(1, 'rgba(4,4,8,0)'); g.fillStyle = gr; g.fillRect(0, 0, 760, H);
  gr = g.createLinearGradient(1920, 0, 1300, 0); gr.addColorStop(0, 'rgba(4,4,8,.86)'); gr.addColorStop(1, 'rgba(4,4,8,0)'); g.fillStyle = gr; g.fillRect(1300, 0, 620, H);
  const u = cl(t / .3 + .25), sc = lerp(1.7, 1, eo(u));
  g.save(); g.translate(318, 400); g.scale(sc, sc); g.globalAlpha = cl(u * 1.4); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 40; g.shadowOffsetY = 10; txt(g, 'PICK', 0, -96, F(900, 196), '#fff', { ls: -3 }); runs(g, [['ONE', YEL], ['.', RED]], 0, 86, F(900, 196), { ls: -3 }); g.restore();
  ring(g, 318, 730, 84, 1, 3, { sc: back(cl((b - .5) / .7)) * (1 + .05 * Math.pow(Math.max(0, 1 - (b % 1) * 2.2), 2)) });
  if (b >= T.sub) { const v = back((b - T.sub) / .7); g.save(); g.globalAlpha = cl((b - T.sub) / .25); g.translate(1640 + (1 - v) * 80, 400); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 24; txt(g, 'You have', 0, -52, F(800, 72), '#fff'); txt(g, '3 seconds.', 0, 44, F(900, 84), YEL); g.restore(); }
  if (b >= T.rules) { const v = eo((b - T.rules) / .7); g.save(); g.globalAlpha = v; g.translate(1640, 640 + (1 - v) * 30); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 20; txt(g, 'Which one', 0, -66, F(700, 56), '#fff'); txt(g, 'would you', 0, 0, F(700, 56), '#fff'); txt(g, 'keep watching?', 0, 66, F(800, 56), '#fff'); g.restore(); }
}
function sceneReact(g, r, t, img) {
  const t0 = bt(r.react[0]), k = t - t0, z = 1.03 + .05 * k; g.drawImage(img, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z);
  let gr = g.createLinearGradient(0, 700, 0, H); gr.addColorStop(0, 'rgba(4,4,8,0)'); gr.addColorStop(1, 'rgba(4,4,8,.7)'); g.fillStyle = gr; g.fillRect(0, 700, W, 380);
  ring(g, 150, 170, 74, 0, 'check', { sc: back(cl(k / .2)) });
  g.save(); g.strokeStyle = GOLD; g.lineWidth = 8; g.shadowColor = GOLD; g.shadowBlur = 24; g.globalAlpha = cl(k / .12); const m = 34, L = 90; for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { g.beginPath(); g.moveTo(x + sx * L, y); g.lineTo(x, y); g.lineTo(x, y + sy * L); g.stroke(); } g.restore();
  const u = back(cl(k / .22)); g.save(); g.globalAlpha = cl(k / .1); g.translate(110, 950); g.scale(.8 + .2 * u, .8 + .2 * u); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 24; g.font = F(900, 104); g.textAlign = 'left'; g.textBaseline = 'middle'; g.letterSpacing = '-1px'; g.fillStyle = '#fff'; g.fillText('KEPT ', 0, 0); const w1 = g.measureText('KEPT ').width; g.fillStyle = YEL; g.fillText('WATCHING.', w1, 0); g.restore();
  if (k < .1) { g.fillStyle = `rgba(255,255,255,${.5 * (1 - k / .1)})`; g.fillRect(0, 0, W, H); }
}
function sceneHover(g, r, t, img, quad) {
  roundUI(r.n + 1, t); onPhone(g, img, quad);
  let gr = g.createLinearGradient(0, 0, 760, 0); gr.addColorStop(0, 'rgba(4,4,8,.86)'); gr.addColorStop(1, 'rgba(4,4,8,0)'); g.fillStyle = gr; g.fillRect(0, 0, 760, H);
  const k = t - bt(r.hover[0]), u = back(cl(k / .2)); g.save(); g.translate(300, 500); g.scale(.8 + .2 * u, .8 + .2 * u); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 30; txt(g, 'ROUND', 0, -90, F(900, 130), '#fff', { ls: 4 }); txt(g, String(r.n + 1), 0, 90, F(900, 250), YEL); g.restore();
}
window.boot = async (c) => {
  C = c; B = c.B; T = c.T; RD = c.ROUNDS; out = cv(W, H); octx = out.getContext('2d', { willReadFrequently: true }); GS = cv(W, H); gsx = GS.getContext('2d', { willReadFrequently: true }); UI = cv(540, 960); uix = UI.getContext('2d', { willReadFrequently: true });
  await Promise.all([400, 700, 800, 900].map(w => document.fonts.load(`${w} 40px Mont`))); await document.fonts.ready;
  QUADS = await (await fetch('quads.json')).json();
  for (const k of Object.keys(c.clips)) clips[k] = await Promise.all(Array.from({ length: c.clips[k] }, (_, i) => loadImg(`clips/${k}/${String(i).padStart(3, '0')}.jpg`)));
  grainC = cv(512, 512); const gg = grainC.getContext('2d'), id = gg.createImageData(512, 512); let s = 12345; for (let i = 0; i < id.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = s >>> 24; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gg.putImageData(id, 0, 0);
  for (const col of ['rgba(255,205,120,', 'rgba(255,60,90,']) { const c = cv(300, 790), q = c.getContext('2d'); q.scale(.5, .5); q.translate(300, 40); const cg = q.createLinearGradient(0, 0, 0, 1500); cg.addColorStop(0, col + '.36)'); cg.addColorStop(.6, col + '.07)'); cg.addColorStop(1, col + '0)'); q.fillStyle = cg; q.filter = 'blur(26px)'; q.beginPath(); q.moveTo(-14, 0); q.lineTo(14, 0); q.lineTo(210, 1500); q.lineTo(-210, 1500); q.closePath(); q.fill(); CONE.push(c); }
  for (let k = 0; k < 70; k++) DUST.push({ x: hash(k, 1) * W, y: hash(k, 2) * H, vx: 6 + hash(k, 3) * 14, vy: 5 + hash(k, 4) * 18, r: 1 + hash(k, 5) * 2.6, a: .08 + hash(k, 6) * .3, f: .3 + hash(k, 7), p: hash(k, 8) * 6 });
  return { ok: 1, frames: Math.round(c.D * c.FPS) };
};
window.frame = async (i, q) => {
  const g = octx, t = i / C.FPS, b = t / B; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  const fi = (b0) => Math.max(0, Math.round((t - bt(b0)) * C.FPS)); let done = false, cuts = [RD[0].a, T.pull, T.offer, T.card], showTally = true;
  if (b < RD[0].a) { const k = Math.min(fi(0), QUADS.o.length - 1); sceneOpen(g, t, i, await loadImg2(`thumb/o/${pad4(k)}.png`), QUADS.o[k]); done = true; showTally = false; }
  for (const r of RD) {
    if (done) break; cuts.push(r.react[0], r.react[1]); if (r.hover) cuts.push(r.hover[1]);
    if (b >= r.react[0] && b < r.react[1]) { sceneReact(g, r, t, await loadImg2(`view/${r.view}/${pad4(fi(r.react[0]))}.jpg`)); done = true; }
    else if (r.hover && b >= r.hover[0] && b < r.hover[1]) { const seg = 'h' + r.n, k = Math.min(fi(r.hover[0]), QUADS[seg].length - 1); sceneHover(g, r, t, await loadImg2(`thumb/${seg}/${pad4(k)}.png`), QUADS[seg][k]); done = true; }
  }
  if (!done) {
    if (b < T.pull) { drawGame(g, t, i); showTally = false; }
    else if (b < T.offer) { gsx.setTransform(1, 0, 0, 1, 0, 0); drawGame(gsx, t, i); sceneTurn(g, t, i, await loadImg2(`crowd/${pad4(fi(T.pull))}.jpg`)); showTally = false; }
    else if (b < T.card) { sceneOffer(g, t, i); showTally = false; }
    else { sceneEnd(g, t, i); showTally = false; }
  }
  if (showTally) tally(g, t, bt(RD[0].stamp) - .12, RD.map(q => bt(q.stamp)));
  for (const jb of [T.offer, T.card]) { const d = Math.abs(t - bt(jb)); if (d < .07) { g.fillStyle = `rgba(6,6,8,${.55 * (1 - d / .07)})`; g.fillRect(0, 0, W, H); } }
  finish(g, i);
  window.lastMs = 0; return out.toDataURL('image/jpeg', q);
};
