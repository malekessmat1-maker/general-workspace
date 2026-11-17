// FLATLINE: a patient monitor for the viewer's attention. Every frame is a pure function of film time t (seconds).
'use strict';
const W = 1920, H = 1080, G = '#3dff8a', CY = '#48e5ff', AM = '#ffb020', RD = '#ff2a44', BR = '#E31737', YL = '#FFD400';
const COL = { g: G, a: AM, r: RD, c: CY };
let MARK = null, HL, hx, C, F, fx, U, ux, TL, tx, GL, gx, NZ, nx, SCAN, imgs = new Map();
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); };
const eo = u => 1 - Math.pow(1 - cl(u), 3), g = (x, s) => Math.exp(-x * x / (2 * s * s));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
async function boot() {
  C = await (await fetch('cues.json')).json();
  F = document.getElementById('c'); fx = F.getContext('2d'); U = cv(W, H); ux = U.getContext('2d'); TL = cv(W, H); tx = TL.getContext('2d'); GL = cv(W / 2, H / 2); gx = GL.getContext('2d'); HL = cv(W / 2, H / 2); hx = HL.getContext('2d');
  NZ = cv(480, 270); nx = NZ.getContext('2d'); SCAN = cv(4, 4); const s = SCAN.getContext('2d'); s.fillStyle = 'rgba(0,0,0,0.33)'; s.fillRect(0, 2, 4, 2);
  await Promise.all(['500 20px Mono', '700 20px Mono', '500 20px Mont', '800 20px Mont'].map(f => document.fonts.load(f))); return 1;
}
function img(u) { if (!imgs.has(u)) imgs.set(u, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + u)); i.src = u; })); return imgs.get(u); }
// ---------- the attention signal ----------
function beatShape(b, d) {                                    // d = time since the R peak
  const w = b.w, a = b.a; let v = 0;
  if (b.k === 'shock') { if (d < -0.02) return 0; return a * g(d, .014) - 1.5 * a * .5 * g(d - .06, .022) + (d > .08 ? .55 * a * Math.exp(-(d - .08) * 9) * Math.sin((d - .08) * 60) : 0); }
  if (b.k === 'tick') return a * g(d, .009) - .3 * a * g(d - .022, .009);
  v += .13 * a * g(d + .17 * w, .032 * w) - .13 * a * g(d + .032 * w, .011 * w) + a * g(d, .013 * (b.k === 'cap' ? 1.5 : 1) * Math.max(.75, w)) - .24 * a * g(d - .034 * w, .013 * w) + .27 * a * g(d - .21 * w, .05 * w);
  if (b.k === 'hook') v += -.35 * a * g(d - .05, .02);
  if (b.k === 'double') v += .82 * a * g(d - .1, .012) - .2 * a * g(d - .135, .012);
  if (b.k === 'story') v += .6 * a * sm((d - .02) / .03) * (1 - sm((d - .24) / .1));
  return v;
}
function sig(tt) {
  let v = 0; for (const b of C.B) { const d = tt - b.t; if (d > -.4 && d < .7) v += beatShape(b, d); }
  const live = tt < 9.0 ? 1 : tt < C.SHOCK ? 0 : 1;
  return v + live * (.018 * Math.sin(tt * 2.1) + .012 * (hash(Math.floor(tt * 240)) - .5)) + (1 - live) * .004 * (hash(Math.floor(tt * 240)) - .5);
}
const TX0 = 60, TX1 = 1200, TB = 440, UNIT = 100;
function passOf(tt) { let k = 0; for (let i = 0; i < C.PASS.length; i++) if (tt >= C.PASS[i]) k = i; return k; }
function passDur(k) { return k + 1 < C.PASS.length ? C.PASS[k + 1] - C.PASS[k] : 4; }
function pPath(u) {                                           // the beam writes a letter P: up the stem, round the bowl, back down the stem. u 0..1 -> [dx, dy] in px (dy up = negative)
  const Hh = 200, Wd = 46, r = Hh * .27, L = [Hh, Wd, Math.PI * r, Wd, Hh * .46]; const tot = L.reduce((a, b) => a + b, 0); let s = u * tot;
  if (s < L[0]) return [0, -s]; s -= L[0];
  if (s < L[1]) return [s, -Hh]; s -= L[1];
  if (s < L[2]) { const a = -Math.PI / 2 + s / r; return [Wd + Math.cos(a) * r, -(Hh - r) + Math.sin(a) * r]; } s -= L[2];
  if (s < L[3]) return [Wd - s, -(Hh - 2 * r)]; s -= L[3];
  return [0, -(Hh - 2 * r) + s];
}
function tracePos(tt) {                                       // where the beam was at time tt
  const k = passOf(tt), u = (tt - C.PASS[k]) / passDur(k); let x = lerp(TX0, TX1, u), y = TB - sig(tt) * UNIT;
  if (tt >= C.P0 && tt <= C.P1) { const x0 = lerp(TX0, TX1, (C.P0 - C.PASS[k]) / passDur(k)), x1 = lerp(TX0, TX1, (C.P1 - C.PASS[k]) / passDur(k)); const q = (tt - C.P0) / (C.P1 - C.P0);
    if (q < .9) { const p = pPath(q / .9); x = x0 + 18 + p[0]; y = TB + p[1]; } else { x = lerp(x0 + 18, x1, (q - .9) / .1); y = TB; } }
  return [x, y];
}
function drawTrace(c, t, col, bright) {                       // phosphor trace with persistence and a moving sweep gap
  const k = passOf(t); if (t < C.PASS[0]) return null;
  const head = tracePos(t), GAP = 46;
  const seg = (ta, tb, kk) => {                               // draw the part of pass kk written between ta..tb, in chunks of equal age
    const dt = passDur(kk) / (TX1 - TX0) * 1.5; let n = 0;
    for (let s = ta; s < tb; s += .12) { const e = Math.min(tb, s + .12 + dt); const age = t - s; c.globalAlpha = cl(bright * (.34 + .66 * Math.exp(-age / 1.6)));
      c.beginPath(); for (let q = s; q <= e + 1e-6; q += dt) { const p = tracePos(Math.min(q, e)); if (q === s) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } c.stroke(); }
  };
  c.strokeStyle = col; c.lineWidth = 4.2; c.lineJoin = 'round'; c.lineCap = 'round';
  seg(C.PASS[k], t, k);
  if (k > 0 && t < C.CLOSE) { const uh = (head[0] + GAP - TX0) / (TX1 - TX0); if (uh < 1) { const kk = k - 1; seg(C.PASS[kk] + Math.max(0, uh) * passDur(kk), C.PASS[kk] + passDur(kk), kk); } }
  c.globalAlpha = 1; return head;
}
// ---------- UI helpers ----------
function last(list, t) { let r = null; for (const e of list) if (t >= e[0]) r = e; return r; }
function flick(t, t0, f) { const d = t - t0; if (d < 0) return 0; if (d > .3) return 1; return [0.9, 0.15, 1, 0.3, 0.8, 1, 0.5, 1, 1][Math.floor(d * 30) % 9]; }
function txt(c, s, x, y, px, col, o = {}) { c.font = `${o.w || 700} ${px}px ${o.f || 'Mono'}`; c.textAlign = o.al || 'left'; c.textBaseline = o.bl || 'alphabetic'; c.fillStyle = col; if (o.ls) c.letterSpacing = o.ls + 'px'; else c.letterSpacing = '0px'; c.fillText(s, x, y); }
function tick(c, x, y, s, col) { c.strokeStyle = col; c.lineWidth = s * .16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y - s * .32); c.lineTo(x + s * .3, y); c.lineTo(x + s * .85, y - s * .72); c.stroke(); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .35); c.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .45, y - s * 1.0, x, y - s * .38); c.bezierCurveTo(x + s * .45, y - s * 1.0, x + s * 1.1, y - s * .35, x, y + s * .35); c.fill(); }
function beatPulse(t) { let v = 0; for (const b of C.B) { const d = t - b.t; if (d >= 0 && d < .25 && b.k !== 'tick') v = Math.max(v, (1 - d / .25) * Math.min(1, b.a)); } return v; }
async function inset(c, t, x, y, w, h) {
  c.save(); rr(c, x, y, w, h, 10); c.clip(); c.fillStyle = '#05080a'; c.fillRect(x, y, w, h);
  let seq = null, i = 0;
  if (t >= C.SEQA.t0 && t < C.FLAT + .3) { seq = 'a'; i = Math.min(202, Math.round((Math.min(t, C.FLAT) - C.SEQA.t0) * 30)); }
  if (t >= C.SHOCK) { seq = 'b'; i = Math.min(374, Math.round((t - C.SEQB.t0) * 30)); }
  if (seq) { const im = await img(`frames/${seq}/${String(i + 1).padStart(4, '0')}.jpg`); let oy = 0;
    if (seq === 'a' && t > C.FLAT) oy = -h * 1.05 * eo((t - C.FLAT) / .28);              // the viewer scrolls it away
    c.drawImage(im, x, y + oy, w, h);
    if (seq === 'a') { c.fillStyle = 'rgba(120,128,130,0.10)'; c.fillRect(x, y + oy, w, h); } }
  if (t < C.SEQA.t0 || (t > C.FLAT + .1 && t < C.SHOCK)) {                                   // empty feed: scan noise + a word
    for (let k = 0; k < 90; k++) { const r = hash(k * 7.3 + Math.floor(t * 30) * 1.7); c.fillStyle = `rgba(90,255,170,${.05 + .1 * hash(k + Math.floor(t * 30))})`; c.fillRect(x + r * w, y + hash(k * 3.1 + Math.floor(t * 30)) * h, 30 + 60 * hash(k), 2); }
    const lab = t < C.SEQA.t0 ? 'CONNECTING' : 'VIEWER GONE'; const a = t < C.SEQA.t0 ? flick(t, .9) : flick(t, C.FLAT + .3);
    c.globalAlpha = a * (t < C.SEQA.t0 ? 1 : .55 + .45 * (Math.floor(t * 2) % 2)); txt(c, lab, x + w / 2, y + h / 2 + 16, 44, t < C.SEQA.t0 ? G : RD, { al: 'center' }); c.globalAlpha = 1; }
  if (seq === 'b') { const d = t - C.SHOCK; if (d < .2) { c.fillStyle = `rgba(255,255,255,${.8 * (1 - d / .2)})`; c.fillRect(x, y, w, h); } }
  c.restore();
  c.strokeStyle = t >= C.SHOCK ? G : (t > C.FLAT ? RD : 'rgba(61,255,138,.55)'); c.lineWidth = 3; rr(c, x, y, w, h, 10); c.stroke();
}
function paddles(c, x, y, s, lit) {                           // defibrillator paddles carrying the P mark
  for (const dx of [0, s * 1.25]) { c.save(); c.translate(x + dx, y);
    c.fillStyle = lit ? YL : '#39424a'; rr(c, s * .36, -s * .34, s * .28, s * .4, s * .08); c.fill();                       // handle
    c.fillStyle = '#e9edf0'; c.save(); c.scale(s / 100, s / 100); c.fill(PM, 'evenodd'); c.fillStyle = BR; c.beginPath(); c.arc(82, 82, 9, 0, 7); c.fill(); c.restore();
    c.restore(); }
}
// ---------- the monitor screen ----------
async function drawUI(t) {
  const c = ux; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#020504'; c.fillRect(0, 0, W, H);
  const on = t < .12 ? 0 : 1, fl = t >= C.FLAT && t < C.SHOCK, alive = t >= C.SHOCK;
  const closing = sm((t - C.CLOSE) / .7), ui = (1 - closing) * (t < .9 ? flick(t, .45) : 1);
  if (!on) return;
  if (t < .45) {                                              // CRT power-on: a line opens into the picture
    const u = eo((t - .12) / .33); c.fillStyle = '#d8ffe8'; const hh = lerp(4, H, Math.pow(u, 3)), ww = lerp(40, W, eo(u * 1.6)); c.globalAlpha = 1 - u * .97; c.fillRect(W / 2 - ww / 2, H / 2 - hh / 2, ww, hh); c.globalAlpha = 1; return;
  }
  const bp = beatPulse(t);
  if (ui > 0.01) {
    c.globalAlpha = ui;
    // trace window + grid
    c.fillStyle = '#04100b'; rr(c, 40, 130, 1180, 480, 14); c.fill();
    c.save(); rr(c, 40, 130, 1180, 480, 14); c.clip(); c.lineWidth = 1;
    for (let x = 40; x <= 1220; x += 19) { c.strokeStyle = (Math.round((x - 40) / 19) % 5 === 0) ? 'rgba(61,255,138,.13)' : 'rgba(61,255,138,.045)'; c.beginPath(); c.moveTo(x + .5, 130); c.lineTo(x + .5, 610); c.stroke(); }
    for (let y = 136; y <= 610; y += 19) { c.strokeStyle = (Math.round((y - 136) / 19) % 5 === 1) ? 'rgba(61,255,138,.13)' : 'rgba(61,255,138,.045)'; c.beginPath(); c.moveTo(40, y + .5); c.lineTo(1220, y + .5); c.stroke(); }
    c.restore();
    c.strokeStyle = fl ? `rgba(255,42,68,${.5 + .5 * (Math.floor(t * 4) % 2)})` : 'rgba(61,255,138,.35)'; c.lineWidth = 2.5; rr(c, 40, 130, 1180, 480, 14); c.stroke();
    // top bar
    txt(c, 'PATIENT: YOUR VIEWER', 60, 92, 46, G);
    const sec = Math.floor(t); txt(c, `00:${String(sec).padStart(2, '0')}`, 1860, 92, 44, 'rgba(61,255,138,.75)', { al: 'right', w: 500 });
    txt(c, 'BED 01', 1640, 92, 44, 'rgba(72,229,255,.8)', { al: 'right', w: 500 });
    // trace label + beat heart + word readout
    const lc = fl ? RD : G; txt(c, 'ATTENTION', 124, 196, 46, lc);
    c.fillStyle = lc; c.globalAlpha = ui * (fl ? .25 : .3 + .7 * bp); heart(c, 88, 182, 22 * (1 + .25 * bp)); c.globalAlpha = ui;
    const rd = last(C.READ, t); if (rd) { c.globalAlpha = ui * flick(t, rd[0]) * (fl ? .5 + .5 * (Math.floor(t * 4) % 2) : 1); txt(c, rd[1], 1196, 204, 68, COL[rd[2]], { al: 'right' }); c.globalAlpha = ui; }
    // cyan strip: watch time
    c.fillStyle = '#031014'; rr(c, 40, 630, 1180, 96, 12); c.fill(); c.strokeStyle = 'rgba(72,229,255,.3)'; c.lineWidth = 2; rr(c, 40, 630, 1180, 96, 12); c.stroke();
    txt(c, 'WATCH TIME', 60, 690, 32, 'rgba(72,229,255,.9)');
    // tiles
    const tiles = [['INTEREST', C.T1], ['THUMB', C.T2], ['STATUS', C.T3]];
    tiles.forEach(([lab, L], i) => { const x = 40 + i * 400, e = last(L, t); const col = e ? COL[e[2]] : G;
      c.fillStyle = '#050b09'; rr(c, x, 746, 380, 140, 12); c.fill(); c.strokeStyle = col; c.globalAlpha = ui * .45; c.lineWidth = 2; rr(c, x, 746, 380, 140, 12); c.stroke(); c.globalAlpha = ui;
      txt(c, lab + ':', x + 22, 792, 32, 'rgba(200,255,225,.72)', { w: 500 });
      if (e) { const f = flick(t, e[0]); c.globalAlpha = ui * f * (e[2] === 'r' ? .55 + .45 * (Math.floor(t * 4) % 2) : 1); if (t - e[0] < .12 && t > 1.2) { c.fillStyle = col; rr(c, x + 14, 806, 352, 68, 8); c.fill(); txt(c, e[1], x + 22, 862, 56, '#020504'); } else txt(c, e[1], x + 22, 862, 56, col); c.globalAlpha = ui; } });
    // right column: now watching
    txt(c, 'NOW WATCHING', 1250, 166, 36, alive ? G : 'rgba(200,255,225,.8)');
    if (t >= C.SEQA.t0 && !fl) { c.fillStyle = RD; c.globalAlpha = ui * (.4 + .6 * (Math.floor(t * 2) % 2)); c.beginPath(); c.arc(1846, 153, 9, 0, 7); c.fill(); c.globalAlpha = ui; }
    await inset(c, t, 1250, 186, 620, 349);
    // list: empty ticks, then treatments
    if (!alive) { C.TAGS.forEach(([s, t0], i) => { if (t < t0) return; const y = 606 + i * 62; c.globalAlpha = ui * flick(t, t0) * (fl ? .35 : 1); const col = 'rgba(210,225,220,.92)'; txt(c, s, 1250, y, 44, col, { w: 500 }); tick(c, 1250 + s.length * 26.4 + 18, y - 2, 36, col); c.globalAlpha = ui; });
      if (t >= C.TOS) { c.globalAlpha = ui * flick(t, C.TOS); txt(c, 'TIME OF SCROLL:', 1250, 846, 44, RD); txt(c, '0:03', 1250 + 16 * 26.4, 846, 44, '#fff'); c.globalAlpha = ui; } }
    else C.TREAT.forEach(([s, t0], i) => { if (t < t0) return; const y = 600 + i * 58, d = t - t0; c.globalAlpha = ui * flick(t, t0);
      if (d < .14) { c.fillStyle = G; rr(c, 1242, y - 44, 628, 56, 6); c.fill(); txt(c, '+ ' + s, 1250, y, 46, '#020504'); } else { txt(c, '+ ' + s, 1250, y, 46, G); tick(c, 1250 + (s.length + 2) * 27.6 + 18, y - 2, 36, G); } c.globalAlpha = ui; });
    // bottom band
    const by = 910, bh = 130;
    if (t >= C.WARN && t < C.FLAT) { const b = Math.floor((t - C.WARN) * 3.3) % 2 === 0; c.globalAlpha = ui * flick(t, C.WARN); c.fillStyle = b ? AM : '#2a1c00'; rr(c, 40, by, 1180, bh, 12); c.fill(); txt(c, 'VIEWER LEAVING', 630, by + 92, 84, b ? '#120b00' : AM, { al: 'center', ls: 6 }); c.globalAlpha = ui; }
    else if (t >= .9 && t < C.WARN) { c.strokeStyle = 'rgba(61,255,138,.28)'; c.lineWidth = 2; rr(c, 40, by, 1180, bh, 12); c.stroke(); c.globalAlpha = ui * flick(t, .9) * .75; txt(c, 'ALARMS: NONE', 64, by + 84, 46, G, { w: 500 }); c.globalAlpha = ui; }
    else if (fl && t < C.CHARGE) { const b = Math.floor((t - C.FLAT) * 4) % 2 === 0 || t > C.CAUSE; c.fillStyle = b ? RD : '#2b0308'; rr(c, 40, by, 1180, bh, 12); c.fill(); txt(c, 'ATTENTION LOST', 630, by + 94, 90, b ? '#fff' : RD, { al: 'center', ls: 8 }); }
    else if (t >= C.CHARGE && t < C.SHOCK) { const u = cl((t - C.CHARGE) / (C.CLEAR - C.CHARGE)), full = t >= C.CLEAR; c.globalAlpha = ui * flick(t, C.CHARGE);
      c.fillStyle = '#0a0a06'; rr(c, 40, by, 1180, bh, 12); c.fill(); c.strokeStyle = YL; c.lineWidth = 3; rr(c, 40, by, 1180, bh, 12); c.stroke();
      paddles(c, 70, by + 34, 84, full);
      txt(c, full ? 'CHARGED' : 'CHARGING' + '.'.repeat(1 + Math.floor((t - C.CHARGE) * 6) % 3), 300, by + 58, 46, YL);
      txt(c, 'POWER', 1196, by + 58, 46, '#fff', { al: 'right', f: 'Mont', w: 800, ls: 4 });
      c.fillStyle = '#1b1a08'; c.fillRect(300, by + 76, 896, 34); const n = 28, k = Math.floor(u * n + .001); for (let i = 0; i < k; i++) { c.fillStyle = i > n * .8 ? BR : YL; c.fillRect(300 + i * 32 + 2, by + 79, 28, 28); } c.globalAlpha = ui; }
    else if (alive) { const e = last(C.TREAT.map(([s, t0]) => [t0, s]), t); c.fillStyle = '#04100b'; rr(c, 40, by, 1180, bh, 12); c.fill(); c.strokeStyle = 'rgba(61,255,138,.5)'; c.lineWidth = 2.5; rr(c, 40, by, 1180, bh, 12); c.stroke();
      txt(c, 'TREATMENT:', 64, by + 86, 44, 'rgba(200,255,225,.8)', { w: 500 });
      if (e) { const d = t - e[0], f = flick(t, e[0]); c.globalAlpha = ui * f; const s = 1 + .12 * (1 - eo(d / .25)); c.save(); c.translate(372, by + 96); c.scale(s, s); txt(c, e[1], 0, 0, 92, d < .1 ? '#fff' : G, { f: 'Mont', w: 800, ls: 3 }); c.restore(); c.globalAlpha = ui; }
      else { c.globalAlpha = ui * flick(t, C.SHOCK); txt(c, 'SHOCK DELIVERED', 372, by + 90, 64, '#fff'); c.globalAlpha = ui; } }
    c.globalAlpha = 1;
  }
  // ---- traces (drawn on their own layer so they can glow) ----
  tx.clearRect(0, 0, W, H); tx.globalAlpha = 1; MARK = null;
  if (t < C.CLOSE + .7) {
    const b = (1 - closing) * (t < .9 ? flick(t, .45) : 1); const col = fl && t > C.FLAT + .1 ? '#7dffb0' : (alive ? '#63ffa0' : G);
    tx.save(); tx.beginPath(); tx.rect(42, 132, 1176, 476); tx.clip();
    const head = drawTrace(tx, t, col, b);
    if (t > C.P0 + .1 && t < C.CLOSE + .5) { const k = passOf(C.P0), x0 = lerp(TX0, TX1, (C.P0 - C.PASS[k]) / passDur(k)); const a = flick(t, C.P0 + .42) * b; if (t > C.P0 + .42) { tx.fillStyle = BR; tx.globalAlpha = a; tx.beginPath(); tx.arc(x0 + 18 + 104, TB - 20, 13, 0, 7); tx.fill(); tx.globalAlpha = 1; } }
    if (head && b > .5) { tx.fillStyle = '#eafff2'; tx.beginPath(); tx.arc(head[0], head[1], 6.5, 0, 7); tx.fill(); }
    tx.restore();
    // watch-time strip (cyan): a pleth-style wave whose size follows attention
    tx.save(); tx.beginPath(); tx.rect(300, 632, 918, 92); tx.clip(); tx.strokeStyle = CY; tx.lineWidth = 3.4; tx.globalAlpha = b * .95; tx.beginPath();
    const env = q => q < 3 ? 1 : q < 9.2 ? lerp(1, .08, sm((q - 3) / 6)) : q < C.SHOCK ? 0 : lerp(.5, 1.25, sm((q - C.SHOCK) / 10));
    const kq = passOf(t), dur = passDur(kq);
    for (let x = 300; x <= 1216; x += 3) { const u = (x - 300) / 916; let q = C.PASS[kq] + u * dur; if (q > t) { if (kq === 0) break; if (x < 300 + 916 * ((t - C.PASS[kq]) / dur) + 40) { tx.stroke(); tx.beginPath(); continue; } q = C.PASS[kq - 1] + u * passDur(kq - 1); }
      const ph = q < C.SHOCK ? q * 1.25 : q * 2; const fr = ph - Math.floor(ph); const wv = Math.pow(Math.sin(Math.PI * Math.min(1, fr * 1.6)), 2) * (1 - .3 * fr) + .25 * g(fr - .62, .08);
      const y = 708 - env(q) * 56 * wv; if (x === 300) tx.moveTo(x, y); else tx.lineTo(x, y); }
    tx.stroke(); tx.restore(); tx.globalAlpha = 1;
  }
  // ---- close: one heartbeat line that settles into the POWER mark ----
  if (t >= C.CLOSE + .2) {
    const LY = 262, X0 = 150, X1 = 1770, MS = 210, t0 = C.CLOSE + .2, dur = 1.2, u = cl((t - t0) / dur), xh = lerp(X0, X1, u);
    const settle = sm((t - C.CBEAT - .25) / .5);                                          // spike -> mark
    let pulse = 0; for (let q = C.L1; q < C.D; q += 1) { const d = t - q; if (d >= 0 && d < .5) pulse = Math.max(pulse, 1 - d / .5); }
    tx.strokeStyle = G; tx.lineWidth = 4.5; tx.lineJoin = 'round'; tx.beginPath();
    for (let x = X0; x <= xh; x += 2) { const q = (x - 960) / 600; if (settle > .02 && Math.abs(x - 960) < MS / 2 * settle + 14 * settle) { tx.moveTo(x + 2, LY); continue; }
      let v = (1 - settle) * (2.3 * g(q, .012) - .5 * g(q - .03, .012) + .3 * g(q - .17, .045) + .15 * g(q + .15, .03) - .14 * g(q + .03, .01));
      v += .1 * pulse * (g(Math.abs(q) - (.28 + .9 * (1 - pulse)), .02));                 // after settling: a small pulse runs outward from the mark on each beat
      const y = LY - v * 95; if (x === X0) tx.moveTo(x, y); else tx.lineTo(x, y); }
    tx.globalAlpha = .9; tx.stroke(); tx.globalAlpha = 1;
    if (u < 1) { tx.fillStyle = '#eafff2'; tx.beginPath(); tx.arc(xh, LY, 6.5, 0, 7); tx.fill(); }
    MARK = settle > 0 ? [settle, MS / 100 * (lerp(.6, 1, eo(settle)) + .035 * pulse), LY, pulse] : null;
  }
  // glow: blurred copies of the trace layer under the sharp one
  hx.globalCompositeOperation = 'copy'; hx.filter = 'blur(7px)'; hx.drawImage(TL, 0, 0, W / 2, H / 2); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .85; c.drawImage(HL, 0, 0, W, H); hx.filter = 'blur(2px)'; hx.drawImage(TL, 0, 0, W / 2, H / 2); hx.filter = 'none'; c.globalAlpha = .8; c.drawImage(HL, 0, 0, W, H); c.globalAlpha = 1; c.drawImage(TL, 0, 0); c.globalCompositeOperation = 'source-over';   // glow passes at half resolution (same look, a third of the cost)
  if (MARK) { const [a, s, LY, pulse] = MARK; c.save(); c.translate(960, LY); c.scale(s, s); c.translate(-50, -50); c.globalAlpha = a; c.shadowColor = G; c.shadowBlur = 40 + 50 * pulse; c.fillStyle = '#eafff1'; c.fill(PM, 'evenodd'); c.shadowBlur = 0; c.fillStyle = BR; c.beginPath(); c.arc(82, 82, 9, 0, 7); c.fill(); c.restore(); c.globalAlpha = 1; }
  // texts that sit on top of the trace
  if (t >= C.CAUSE && t < C.CLEAR) { const s = 'Cause: nothing to feel.'; const n = Math.min(s.length, Math.floor((t - C.CAUSE) / .05)); const cur = Math.floor(t * 3) % 2 ? '_' : ' ';
    c.fillStyle = 'rgba(2,5,4,.82)'; c.fillRect(120, 250, 1020, 110); txt(c, s.slice(0, n) + (n < s.length || t < C.CHARGE ? cur : ''), 150, 328, 68, '#f2fff6'); }
  if (t >= C.CLEAR && t < C.SHOCK) { const d = t - C.CLEAR; c.globalAlpha = flick(t, C.CLEAR); const s = 1 + .5 * (1 - eo(d / .18)); c.save(); c.translate(630, 350); c.scale(s, s); txt(c, 'CLEAR.', 0, 0, 190, '#fff', { al: 'center', f: 'Mont', w: 800, ls: 10 }); c.restore(); c.globalAlpha = 1; }
  if (t >= C.CLOSE) {
    const line = (s, t0, y, px, col, o) => { if (t < t0) return; const d = t - t0; c.globalAlpha = flick(t, t0); c.save(); c.translate(960, y + 16 * (1 - eo(d / .3))); txt(c, s, 0, 0, px, col, Object.assign({ al: 'center', f: 'Mont' }, o)); c.restore(); c.globalAlpha = 1; };
    line("We don't make videos prettier.", C.L1, 540, 62, 'rgba(225,245,233,.92)', { w: 500 });
    if (t >= C.L2) { const d = t - C.L2; c.globalAlpha = flick(t, C.L2); c.font = '800 96px Mont'; c.letterSpacing = '0px'; const a = 'We keep them ', b2 = 'alive.', wa = c.measureText(a).width, wb = c.measureText(b2).width, x0 = 960 - (wa + wb) / 2, y = 660 + 16 * (1 - eo(d / .3));
      txt(c, a, x0, y, 96, '#fff', { f: 'Mont', w: 800 }); c.shadowColor = G; c.shadowBlur = 28; txt(c, b2, x0 + wa, y, 96, G, { f: 'Mont', w: 800 }); c.shadowBlur = 0; c.globalAlpha = 1; }
    if (t >= C.URL) { const d = t - C.URL, u = eo(d / .35); c.globalAlpha = flick(t, C.URL); c.strokeStyle = G; c.lineWidth = 3; const ww = 1040 * u; rr(c, 960 - ww / 2, 772, ww, 132, 16); c.stroke(); c.fillStyle = 'rgba(61,255,138,.08)'; c.fill(); c.globalAlpha = 1; }
    line('powerstudios.online', C.URL, 868, 88, '#fff', { w: 800, ls: 1 });
    line('First edit in 24 hours.', C.SMALL, 984, 46, 'rgba(200,255,225,.85)', { f: 'Mono', w: 500 });
  }
}
// ---------- camera + CRT finish ----------
async function frame(t, q) {
  await drawUI(t);
  const c = fx, fi = Math.round(t * 30); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
  c.fillStyle = '#0a0b0d'; c.fillRect(0, 0, W, H);
  // camera: slow push-in, a tilt and a jolt on the shock, tiny pulse on every strong beat
  const ds = t - C.SHOCK, jolt = ds >= 0 ? Math.exp(-ds * 5.5) : 0, pre = sm((t - C.CHARGE) / 2) * (ds < 0 ? 1 : 0);
  let sc = t < C.FLAT ? lerp(.925, .965, t / C.FLAT) : t < C.SHOCK ? lerp(.965, .99, sm((t - C.FLAT) / 5.5)) : t < C.CLOSE ? lerp(.955, .995, (t - C.SHOCK) / 12) : lerp(.995, 1.0, sm((t - C.CLOSE) / 1));
  sc *= 1 + .05 * jolt + (t >= C.SHOCK && t < C.CLOSE ? .006 * beatPulse(t) : 0);
  const rot = (.035 * jolt * Math.cos(ds * 26) + (t < C.CLOSE ? .004 * Math.sin(t * .5) : 0)) * (1 - sm((t - C.CLOSE) / .6));
  const key = (.016 + .012 * Math.sin(t * .37) + .11 * jolt + .02 * pre) * (1 - sm((t - C.CLOSE) / .8));       // keystone = the screen tilted away from the lens
  const shx = jolt * 26 * Math.sin(ds * 61) + pre * 2.2 * (hash(fi) - .5), shy = jolt * 18 * Math.cos(ds * 47) + pre * 2.2 * (hash(fi + 9) - .5);
  const fxp = t < C.FLAT ? lerp(975, 950, t / C.FLAT) : t < C.SHOCK ? lerp(950, 960, sm((t - C.FLAT) / 5)) : 960, fyp = 540;
  c.save(); c.translate(960 + shx, 540 + shy); c.rotate(rot); c.scale(sc, sc); c.translate(-fxp, -fyp);
  // bezel
  c.fillStyle = '#15171a'; rr(c, -40, -40, W + 80, H + 80, 46); c.fill(); c.strokeStyle = '#2b2f34'; c.lineWidth = 3; rr(c, -40, -40, W + 80, H + 80, 46); c.stroke();
  c.save(); rr(c, 0, 0, W, H, 26); c.clip();
  const N = 54, sh = H / N; for (let i = 0; i < N; i++) { const y = i * sh, k = 1 - key * ((y + sh / 2) / H - .5) * 2 * -1; const ww = W * k; c.drawImage(U, 0, y, W, sh, (W - ww) / 2, y, ww, sh + .6); }
  c.restore(); c.restore();
  // bloom
  gx.globalCompositeOperation = 'copy'; gx.filter = 'blur(9px)'; gx.drawImage(F, 0, 0, W / 2, H / 2); gx.filter = 'none';
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = .42 + .5 * jolt; c.drawImage(GL, 0, 0, W, H); c.globalAlpha = 1;
  // shock flash: one hot frame, then a fast decay; the picture stays visible through it
  if (ds >= 0 && ds < .4) { const a = ds < .02 ? .8 : .55 * Math.exp(-ds * 12); c.fillStyle = `rgba(215,255,232,${a})`; c.fillRect(0, 0, W, H); }
  // scan noise
  const id = nx.createImageData(480, 270), d = id.data; let s = (fi * 9301 + 49297) % 233280; for (let i = 0; i < d.length; i += 4) { s = (s * 9301 + 49297) % 233280; const v = s / 233280 * 255; d[i] = v * .8; d[i + 1] = v; d[i + 2] = v * .85; d[i + 3] = 255; } nx.putImageData(id, 0, 0);
  c.globalAlpha = .05 + (t >= C.FLAT && t < C.SHOCK ? .02 : 0) + .1 * jolt; c.imageSmoothingEnabled = true; c.drawImage(NZ, 0, 0, W, H); c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over'; c.fillStyle = c.createPattern(SCAN, 'repeat'); c.globalAlpha = .5; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  // rolling brightness band + vignette + faint glass reflection
  const by = ((t * 170) % (H + 400)) - 200; let gr = c.createLinearGradient(0, by - 120, 0, by + 120); gr.addColorStop(0, 'rgba(120,255,190,0)'); gr.addColorStop(.5, 'rgba(120,255,190,.035)'); gr.addColorStop(1, 'rgba(120,255,190,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.fillRect(0, by - 120, W, 240);
  gr = c.createLinearGradient(0, 0, W * .6, H); gr.addColorStop(0, 'rgba(255,255,255,.035)'); gr.addColorStop(.35, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over'; gr = c.createRadialGradient(960, 540, 520, 960, 540, 1180); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.62)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  const flk = 1 - .03 * hash(fi * 3.3); if (flk < 1) { c.fillStyle = `rgba(0,0,0,${1 - flk})`; c.fillRect(0, 0, W, H); }
  if (t > C.D - .35) { c.fillStyle = `rgba(0,0,0,${cl((t - (C.D - .35)) / .3)})`; c.fillRect(0, 0, W, H); }
  return F.toDataURL('image/jpeg', q || .93);
}
