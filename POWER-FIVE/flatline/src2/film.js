// FLATLINE v2: the attention monitor now lives in a hospital bay (Three.js). The monitor UI and the phone video are canvases used as textures.
// Every frame is a pure function of film time t (seconds).
import * as THREE from 'three';
const W = 1920, H = 1080, G = '#3dff8a', AM = '#ffb020', RD = '#ff2a44', BR = '#E31737', YL = '#FFD400', RADN = Math.PI / 180;
const COL = { g: G, a: AM, r: RD };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); };
const eo = u => 1 - Math.pow(1 - cl(u), 3), g = (x, s) => Math.exp(-x * x / (2 * s * s));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), mixv = (a, b, u) => a.clone().lerp(b, u);
function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
let cocRT, cocBuf, cocC, cocX;
let C, out, ox, U, ux, TL, tx, HL, hx, SCR, sx, PH, px, CARD, kx, GLc, renderer, scene, camera, cocMat, SH, shx, MK, mkx, BL, blx, NZ, nx, SCAN, MARK = null;
let T = {}, L = {}, O = {};
// ================= the attention signal =================
function beatShape(b, d) {
  const w = b.w, a = b.a;
  if (b.k === 'shock') { if (d < -0.02) return 0; return a * g(d, .014) - .75 * a * g(d - .06, .022) + (d > .08 ? .55 * a * Math.exp(-(d - .08) * 9) * Math.sin((d - .08) * 60) : 0); }
  if (b.k === 'cut') return d < -.006 || d > .2 ? 0 : (d < 0 ? a * (1 + d / .006) : a * Math.max(-.22, 1 - d / .045) * (d < .07 ? 1 : Math.max(0, 1 - (d - .07) / .05)));       // razor: straight up, hard cut down
  if (b.k === 'cap') return a * .8 * (sm((d + .07) / .018) - sm((d - .11) / .018));                                                                                  // caption block: flat top
  if (b.k === 'sd') return a * Math.exp(-Math.pow(d / .1, 2)) * Math.cos(d * 2 * Math.PI * 17);                                                                       // a burst of waveform
  let v = .13 * a * g(d + .17 * w, .032 * w) - .13 * a * g(d + .032 * w, .011 * w) + a * g(d, .013 * Math.max(.75, w)) - .24 * a * g(d - .034 * w, .013 * w) + .27 * a * g(d - .21 * w, .05 * w);
  if (b.k === 'hook') v += -.3 * a * g(d - .05, .02);
  if (b.k === 'double') v += .85 * a * g(d - .11, .013) - .2 * a * g(d - .145, .012);
  if (b.k === 'story') v += .62 * a * sm((d - .02) / .03) * (1 - sm((d - .26) / .1));
  return v;
}
function sig(tt) {
  let v = 0; for (const b of C.B) { const d = tt - b.t; if (d > -.4 && d < .7) v += beatShape(b, d); }
  const live = tt < 9.1 ? 1 : tt < C.SHOCK ? 0 : 1;
  return v + live * (.018 * Math.sin(tt * 2.1) + .012 * (hash(Math.floor(tt * 240)) - .5)) + (1 - live) * .004 * (hash(Math.floor(tt * 240)) - .5);
}
const TX0 = 60, TX1 = 1220, TB = 420, UNIT = 86;
function passOf(tt) { let k = 0; for (let i = 0; i < C.PASS.length; i++) if (tt >= C.PASS[i]) k = i; return k; }
function passDur(k) { return k + 1 < C.PASS.length ? C.PASS[k + 1] - C.PASS[k] : 4.25; }
function tracePos(tt) { const k = passOf(tt), u = (tt - C.PASS[k]) / passDur(k); return [lerp(TX0, TX1, u), TB - sig(tt) * UNIT]; }
function drawTrace(c, t, col, bright) {
  const k = passOf(t), head = tracePos(t), GAP = 46;
  const seg = (ta, tb, kk) => { const dt = passDur(kk) / (TX1 - TX0) * 1.5;
    for (let s = ta; s < tb; s += .12) { const e = Math.min(tb, s + .12 + dt); c.globalAlpha = cl(bright * (.34 + .66 * Math.exp(-(t - s) / 1.6)));
      c.beginPath(); for (let q = s; q <= e + 1e-6; q += dt) { const p = tracePos(Math.min(q, e)); if (q === s) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } c.stroke(); } };
  c.strokeStyle = col; c.lineWidth = 5.2; c.lineJoin = 'round'; c.lineCap = 'round';
  seg(Math.max(0, C.PASS[k]), t, k);
  if (k > 0) { const uh = (head[0] + GAP - TX0) / (TX1 - TX0); if (uh < 1) { const kk = k - 1; seg(Math.max(0, C.PASS[kk] + Math.max(0, uh) * passDur(kk)), C.PASS[kk] + passDur(kk), kk); } }
  c.globalAlpha = 1; return head;
}
function beatPulse(t) { let v = 0; for (const b of C.B) { const d = t - b.t; if (d >= 0 && d < .25) v = Math.max(v, (1 - d / .25) * Math.min(1, b.a)); }
  if (t >= C.CLOSE) { const d = (t - C.CLOSE) % 1; if (t > C.LOGO && d < .25) v = Math.max(v, 1 - d / .25); } return v; }
// ================= UI helpers =================
function last(list, t) { let r = null; for (const e of list) if (t >= e[0]) r = e; return r; }
function flick(t, t0) { const d = t - t0; if (d < 0) return 0; if (d > .3) return 1; return [0.9, 0.15, 1, 0.3, 0.8, 1, 0.5, 1, 1][Math.floor(d * 30) % 9]; }
function txt(c, s, x, y, px, col, o = {}) { c.font = `${o.w || 700} ${px}px ${o.f || 'Mono'}`; c.textAlign = o.al || 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = col; c.letterSpacing = (o.ls || 0) + 'px'; c.fillText(s, x, y); }
function tick(c, x, y, s, col) { c.strokeStyle = col; c.lineWidth = s * .16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y - s * .32); c.lineTo(x + s * .3, y); c.lineTo(x + s * .85, y - s * .72); c.stroke(); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .35); c.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .45, y - s * 1.0, x, y - s * .38); c.bezierCurveTo(x + s * .45, y - s * 1.0, x + s * 1.1, y - s * .35, x, y + s * .35); c.fill(); }
const bmpCache = new Map();
async function bmp(u) { if (bmpCache.has(u)) return bmpCache.get(u); const r = await fetch(u); if (!r.ok) throw new Error('img ' + u); const b = await createImageBitmap(await r.blob()); bmpCache.set(u, b); if (bmpCache.size > 40) { const k = bmpCache.keys().next().value; bmpCache.get(k).close(); bmpCache.delete(k); } return b; }
const fr = (name, i, n) => bmp(`frames/${name}/${String(Math.max(0, Math.min(n - 1, i)) + 1).padStart(4, '0')}.jpg`);
// ================= the phone's video (also mirrored in the monitor's NOW WATCHING inset) =================
async function drawPhone(t) {
  const c = px, w = 960, h = 540; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#07080a'; c.fillRect(0, 0, w, h);
  const cover = (im, z = 1, ox2 = 0, oy = 0) => c.drawImage(im, w / 2 - w * z / 2 + ox2, h / 2 - h * z / 2 + oy, w * z, h * z);
  if (t < C.SHOCK) {
    const sw = eo((t - C.FLAT - .28) / .3);                                                    // the swipe: the video is scrolled away, a feed of nothing follows
    if (sw < 1) { const im = await fr('raw', Math.round(Math.min(t, C.FLAT) * 30), 309); c.save(); c.translate(0, -h * 1.08 * sw); cover(im); c.fillStyle = 'rgba(120,128,130,.10)'; c.fillRect(0, 0, w, h); c.restore(); }
    if (t > C.FLAT) { const sc = -h * 1.08 * sw - (t - C.FLAT - .58 > 0 ? (t - C.FLAT - .58) * 560 : 0);
      for (let k = 1; k < 12; k++) { const y = h * 1.08 * k + sc; if (y > h || y < -h) continue; c.fillStyle = '#23262c'; rr(c, 24, y + 14, w - 48, h - 28, 26); c.fill(); c.fillStyle = '#3a3e46'; rr(c, 60, y + 60, 360, 36, 12); c.fill(); rr(c, 60, y + 120, 620, 26, 10); c.fill(); rr(c, 60, y + 166, 520, 26, 10); c.fill(); c.beginPath(); c.arc(w - 120, y + h - 110, 44, 0, 7); c.fill(); } }
    const td = t - C.FLAT - .12; if (td > 0 && td < .5) { const yy = lerp(h * .78, h * .12, eo(td / .4)); c.fillStyle = `rgba(255,255,255,${.5 * (1 - td / .5)})`; c.beginPath(); c.arc(w * .62, yy, 46, 0, 7); c.fill(); c.strokeStyle = `rgba(255,255,255,${.35 * (1 - td / .5)})`; c.lineWidth = 30; c.lineCap = 'round'; c.beginPath(); c.moveTo(w * .62, h * .78); c.lineTo(w * .62, yy); c.stroke(); }
    return;
  }
  const b = (t - C.SHOCK) % .5, bp = Math.exp(-b * 9), tr = last(C.TREAT.map(([s, t0]) => [t0, s]), t), k = tr ? tr[1] : '', d = tr ? t - tr[0] : 0;
  if (t < 15.5) { cover(await fr('ir', Math.round((t - 15) * 30), 69), 1.06); }
  else if (t >= C.CLOSE) { cover(await fr('re', Math.round((t - C.CLOSE + 4) * 30) % 360, 360)); }
  else if (k === 'HOOK') { cover(await fr('ir', 15 + Math.round(d * 30), 69), 1.22 - .04 * d, 0, 26);
    if (d < 1.25) { const s = 1 + 1.6 * (1 - eo(d / .13)); c.save(); c.translate(w / 2, h * .56); c.rotate(-.05); c.scale(s, s); c.font = '900 122px Mont'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 20; c.strokeStyle = '#0B0B0D'; c.strokeText('WATCH THIS.', 0, 0); c.fillStyle = YL; c.fillText('WATCH THIS.', 0, 0); c.restore(); } }
  else if (k === 'CUTS') { const n = Math.floor(d / .25), q = d - n * .25, S = [['re', 90], ['lcC', 2], ['il', 8], ['re', 180], ['lcB', 12], ['ir', 20], ['re', 270], ['lcC', 14]][n % 8]; cover(await fr(S[0], S[1] + Math.round(q * 30), S[0] === 're' ? 360 : 29), n % 2 ? 1.22 : 1.0);
    if (q < .034) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, 0, w, h); } }
  else if (k === 'CAPTIONS') { cover(await fr('re', 15 + Math.round(d * 30), 360)); }
  else if (k === 'SOUND DESIGN') { cover(await fr('il', Math.round(d * 28), 57), 1 + .035 * bp);
    for (let i = 0; i < 28; i++) { const hh = (18 + 150 * hash(i * 3.7 + Math.floor(t * 12)) * (.35 + .65 * bp)) * (.55 + .45 * Math.sin(i / 27 * Math.PI)); c.fillStyle = i % 5 === 2 ? BR : 'rgba(255,255,255,.92)'; rr(c, 60 + i * 30.5, h - 36 - hh, 18, hh, 6); c.fill(); } }
  else if (k === 'MOTION') { cover(await fr('lcA', Math.round(d * 30), 60)); }
  else { cover(await fr('lcB', Math.round(d * 28), 57)); }
  if (t - C.SHOCK < .25) { c.fillStyle = `rgba(255,255,255,${.85 * (1 - (t - C.SHOCK) / .25)})`; c.fillRect(0, 0, w, h); }
}
// ================= the monitor screen (1920 x 1080) =================
function pPath(u) {                                           // the beam writes a letter P: up the stem, round the bowl, back to the stem, down again
  const Hh = 430, Wd = 96, r = Hh * .27, Ls = [Hh, Wd, Math.PI * r, Wd, Hh * .46]; const tot = Ls.reduce((a, b) => a + b, 0); let s = u * tot;
  if (s < Ls[0]) return [0, -s]; s -= Ls[0];
  if (s < Ls[1]) return [s, -Hh]; s -= Ls[1];
  if (s < Ls[2]) { const a = -Math.PI / 2 + s / r; return [Wd + Math.cos(a) * r, -(Hh - r) + Math.sin(a) * r]; } s -= Ls[2];
  if (s < Ls[3]) return [Wd - s, -(Hh - 2 * r)]; s -= Ls[3];
  return [0, -(Hh - 2 * r) + s];
}
async function drawUI(t) {
  const c = ux; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.fillStyle = '#020504'; c.fillRect(0, 0, W, H);
  const fl = t >= C.FLAT && t < C.SHOCK, alive = t >= C.SHOCK && t < C.CLOSE, closing = sm((t - C.CLOSE) / .22), ui = (1 - closing) * (t < .4 ? flick(t, .0) : 1), bp = beatPulse(t);
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, W, H); tx.globalAlpha = 1; MARK = null;
  if (ui > 0.01) {
    c.globalAlpha = ui;
    c.fillStyle = '#04100b'; rr(c, 40, 112, 1200, 468, 14); c.fill();
    c.save(); rr(c, 40, 112, 1200, 468, 14); c.clip(); c.lineWidth = 1;
    for (let x = 40; x <= 1240; x += 20) { c.strokeStyle = (Math.round((x - 40) / 20) % 5 === 0) ? 'rgba(61,255,138,.13)' : 'rgba(61,255,138,.045)'; c.beginPath(); c.moveTo(x + .5, 112); c.lineTo(x + .5, 580); c.stroke(); }
    for (let y = 120; y <= 580; y += 20) { c.strokeStyle = (Math.round((y - 120) / 20) % 5 === 0) ? 'rgba(61,255,138,.13)' : 'rgba(61,255,138,.045)'; c.beginPath(); c.moveTo(40, y + .5); c.lineTo(1240, y + .5); c.stroke(); }
    c.restore();
    c.strokeStyle = fl ? `rgba(255,42,68,${.5 + .5 * (Math.floor(t * 4) % 2)})` : 'rgba(61,255,138,.35)'; c.lineWidth = 3; rr(c, 40, 112, 1200, 468, 14); c.stroke();
    txt(c, 'PATIENT: YOUR VIEWER', 56, 84, 62, G);
    const lc = fl ? RD : G; txt(c, 'ATTENTION', 136, 186, 56, lc);
    c.fillStyle = lc; c.globalAlpha = ui * (fl ? .25 : .3 + .7 * bp); heart(c, 92, 170, 28 * (1 + .25 * bp)); c.globalAlpha = ui;
    const rd = last(C.READ, t); if (rd) { c.globalAlpha = ui * flick(t, rd[0]) * (fl ? .5 + .5 * (Math.floor(t * 4) % 2) : 1); txt(c, rd[1], 1218, 196, 84, COL[rd[2]], { al: 'right' }); c.globalAlpha = ui; }
    // tiles: words where a monitor would have numbers
    [['INTEREST', C.T1], ['THUMB', C.T2], ['STATUS', C.T3]].forEach(([lab, Lst], i) => { const x = 40 + i * 406, e = last(Lst, t), col = e ? COL[e[2]] : G;
      c.fillStyle = '#050b09'; rr(c, x, 606, 388, 178, 12); c.fill(); c.strokeStyle = col; c.globalAlpha = ui * .5; c.lineWidth = 2.5; rr(c, x, 606, 388, 178, 12); c.stroke(); c.globalAlpha = ui;
      txt(c, lab + ':', x + 20, 660, 44, 'rgba(200,255,225,.75)', { w: 500 });
      if (e) { const f = flick(t, e[0]); c.globalAlpha = ui * f * (e[2] === 'r' ? .55 + .45 * (Math.floor(t * 4) % 2) : 1); if (t - e[0] < .12 && t > .6) { c.fillStyle = col; rr(c, x + 12, 678, 364, 92, 8); c.fill(); txt(c, e[1], x + 20, 752, 72, '#020504'); } else txt(c, e[1], x + 20, 752, 72, col); c.globalAlpha = ui; } });
    // right column: NOW WATCHING = what the phone on the bed is playing
    txt(c, 'NOW WATCHING', 1272, 154, 46, alive ? G : 'rgba(200,255,225,.85)');
    if (!fl) { c.fillStyle = RD; c.globalAlpha = ui * (.4 + .6 * (Math.floor(t * 2) % 2)); c.beginPath(); c.arc(1862, 138, 11, 0, 7); c.fill(); c.globalAlpha = ui; }
    c.save(); rr(c, 1270, 172, 610, 343, 10); c.clip(); c.drawImage(PH, 1270, 172, 610, 343);
    if (fl && t > C.FLAT + .35) { c.fillStyle = 'rgba(4,6,8,.72)'; c.fillRect(1270, 172, 610, 343); c.globalAlpha = ui * flick(t, C.FLAT + .35) * (.55 + .45 * (Math.floor(t * 2) % 2)); txt(c, 'VIEWER GONE', 1575, 364, 62, RD, { al: 'center' }); c.globalAlpha = ui; }
    c.restore(); c.strokeStyle = alive ? G : (fl ? RD : 'rgba(61,255,138,.55)'); c.lineWidth = 3; rr(c, 1270, 172, 610, 343, 10); c.stroke();
    if (!alive) { C.TAGS.forEach(([s, t0], i) => { if (t < t0) return; const y = 598 + i * 70, d = t - t0; c.globalAlpha = ui * flick(t, t0) * (fl ? .32 : 1); const col = 'rgba(214,228,223,.95)';
        if (d < .1) { c.fillStyle = col; rr(c, 1262, y - 54, 618, 66, 6); c.fill(); txt(c, s, 1272, y, 58, '#020504', { w: 500 }); } else { txt(c, s, 1272, y, 58, col, { w: 500 }); tick(c, 1272 + s.length * 34.8 + 16, y - 2, 46, col); } c.globalAlpha = ui; });
      if (t >= C.TOS) { c.globalAlpha = ui * flick(t, C.TOS); txt(c, 'TIME OF SCROLL:', 1272, 1010, 50, RD); txt(c, '0:03', 1272 + 16 * 30, 1010, 50, '#fff'); c.globalAlpha = ui; } }
    else C.TREAT.forEach(([s, t0], i) => { if (t < t0) return; const y = 598 + i * 70, d = t - t0; c.globalAlpha = ui * flick(t, t0);
      if (d < .14) { c.fillStyle = G; rr(c, 1262, y - 54, 618, 66, 6); c.fill(); txt(c, '+ ' + s, 1272, y, 58, '#020504'); } else { txt(c, '+ ' + s, 1272, y, 58, G); tick(c, 1272 + (s.length + 2) * 34.8 + 16, y - 2, 46, G); } c.globalAlpha = ui; });
    // bottom band
    const by = 812, bh = 228;
    if (t < C.WARN) { c.strokeStyle = 'rgba(61,255,138,.28)'; c.lineWidth = 2; rr(c, 40, by, 1200, bh, 12); c.stroke(); c.globalAlpha = ui * .75; txt(c, 'ALARMS: NONE', 70, by + 136, 62, G, { w: 500 }); c.globalAlpha = ui; }
    else if (t < C.FLAT) { const b = Math.floor((t - C.WARN) * 3.3) % 2 === 0; c.globalAlpha = ui * flick(t, C.WARN); c.fillStyle = b ? AM : '#2a1c00'; rr(c, 40, by, 1200, bh, 12); c.fill(); txt(c, 'VIEWER LEAVING', 640, by + 152, 116, b ? '#120b00' : AM, { al: 'center', ls: 6 }); c.globalAlpha = ui; }
    else if (fl && t < C.CHARGE) { const b = Math.floor((t - C.FLAT) * 4) % 2 === 0 || t > C.CAUSE; c.fillStyle = b ? RD : '#2b0308'; rr(c, 40, by, 1200, bh, 12); c.fill(); txt(c, 'ATTENTION LOST', 640, by + 154, 122, b ? '#fff' : RD, { al: 'center', ls: 6 }); }
    else if (fl) { const u = cl((t - C.CHARGE) / (C.CLEAR - C.CHARGE)), full = t >= C.CLEAR; c.globalAlpha = ui * flick(t, C.CHARGE);
      c.fillStyle = '#0a0a06'; rr(c, 40, by, 1200, bh, 12); c.fill(); c.strokeStyle = YL; c.lineWidth = 4; rr(c, 40, by, 1200, bh, 12); c.stroke();
      for (const dx of [0, 150]) { c.save(); c.translate(74 + dx, by + 70); c.fillStyle = full ? YL : '#39424a'; rr(c, 42, -40, 34, 48, 8); c.fill(); c.scale(1.18, 1.18); c.fillStyle = '#e9edf0'; c.fill(PM, 'evenodd'); c.fillStyle = BR; c.beginPath(); c.arc(82, 82, 9, 0, 7); c.fill(); c.restore(); }
      txt(c, full ? 'CHARGED' : 'CHARGING' + '.'.repeat(1 + Math.floor((t - C.CHARGE) * 6) % 3), 384, by + 92, 66, YL);
      txt(c, 'POWER', 1212, by + 92, 66, '#fff', { al: 'right', f: 'Mont', w: 800, ls: 4 });
      c.fillStyle = '#1b1a08'; c.fillRect(384, by + 124, 828, 62); const n = 23, kq = Math.floor(u * n + .001); for (let i = 0; i < kq; i++) { c.fillStyle = i > n * .8 ? BR : YL; c.fillRect(384 + i * 36 + 3, by + 129, 30, 52); } c.globalAlpha = ui; }
    else if (alive) { const e = last(C.TREAT.map(([s, t0]) => [t0, s]), t); c.fillStyle = '#04100b'; rr(c, 40, by, 1200, bh, 12); c.fill(); c.strokeStyle = 'rgba(61,255,138,.55)'; c.lineWidth = 3; rr(c, 40, by, 1200, bh, 12); c.stroke();
      txt(c, 'TREATMENT:', 66, by + 62, 46, 'rgba(200,255,225,.85)', { w: 500 });
      if (e) { const d = t - e[0], f = flick(t, e[0]); c.globalAlpha = ui * f; const s = 1 + .14 * (1 - eo(d / .25)); c.save(); c.translate(62, by + 196); c.scale(s, s); c.font = '800 148px Mont'; c.letterSpacing = '2px'; const tw = c.measureText(e[1]).width, k = Math.min(1, 1150 / tw); c.scale(k, 1); txt(c, e[1], 0, 0, 148, d < .1 ? '#fff' : G, { f: 'Mont', w: 800, ls: 2 }); c.restore(); c.globalAlpha = ui; }
      else { c.globalAlpha = ui * flick(t, C.SHOCK); txt(c, 'SHOCK DELIVERED', 62, by + 180, 104, '#fff'); c.globalAlpha = ui; } }
    c.globalAlpha = 1;
    // trace on its own layer (so it can glow)
    const col = fl && t > C.FLAT + .1 ? '#7dffb0' : (alive ? '#63ffa0' : G);
    tx.save(); tx.beginPath(); tx.rect(43, 115, 1194, 462); tx.clip(); const head = drawTrace(tx, Math.min(t, C.CLOSE + .2), col, ui);
    if (head && ui > .5) { tx.fillStyle = '#eafff2'; tx.beginPath(); tx.arc(head[0], head[1], 8, 0, 7); tx.fill(); } tx.restore();
  }
  // ---- close: the beam writes a P, holds it, and the P becomes the mark ----
  if (t >= C.CLOSE + .12) {
    const BY = 690, X0 = 120, X1 = 1800, PX = 960 - 105, tA = C.CLOSE + .12, toLogo = sm((t - C.LOGO) / .4), up = sm((t - C.LOGO - .25) / .5);
    const pos = q => { if (q < C.P0) return [lerp(X0, PX, (q - tA) / (C.P0 - tA)), BY]; if (q <= C.P1) { const p = pPath((q - C.P0) / (C.P1 - C.P0)); return [PX + p[0], BY + p[1]]; } return [lerp(PX, X1, cl((q - C.P1) / .2)), BY]; };
    const hold = t > C.P1 ? .75 + .25 * Math.sin((t - C.P1) * 9) : 1;
    tx.strokeStyle = '#7dffb0'; tx.lineWidth = 9 + 5 * (t > C.P1 ? hold : 0); tx.lineJoin = 'round'; tx.lineCap = 'round'; tx.globalAlpha = (1 - toLogo); tx.beginPath(); const te = Math.min(t, C.P1 + .2);
    for (let q = tA; q <= te; q += .004) { const p = pos(q); if (q === tA) tx.moveTo(p[0], p[1]); else tx.lineTo(p[0], p[1]); } tx.stroke();
    if (t < C.P1 + .2) { const p = pos(t); tx.fillStyle = '#fff'; tx.beginPath(); tx.arc(p[0], p[1], 12, 0, 7); tx.fill(); }
    if (t > C.P1 - .05) { tx.fillStyle = BR; tx.globalAlpha = flick(t, C.P1 - .05) * (1 - toLogo); tx.beginPath(); tx.arc(PX + 250, BY - 44, 30, 0, 7); tx.fill(); }
    tx.globalAlpha = 1;
    if (toLogo > 0) { const pulse = beatPulse(t), s0 = 5.2, s1 = 2.5; MARK = [toLogo, lerp(s0, s1, up) * (1 + .03 * pulse), lerp(BY - 215, 300, up), pulse];
      tx.strokeStyle = G; tx.lineWidth = 5; tx.globalAlpha = .9 * up; tx.beginPath(); const LY = 300; let st = false;
      for (let x = 150; x <= 1770; x += 3) { if (Math.abs(x - 960) < 150) { st = false; continue; } const q = Math.abs(x - 960) / 600, v = .13 * pulse * g(q - (.3 + .85 * (1 - pulse)), .02); if (!st) { tx.moveTo(x, LY - v * 95); st = true; } else tx.lineTo(x, LY - v * 95); } tx.stroke(); tx.globalAlpha = 1; }
  }
  hx.globalCompositeOperation = 'copy'; hx.filter = 'blur(8px)'; hx.drawImage(TL, 0, 0, W / 2, H / 2); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .9; c.drawImage(HL, 0, 0, W, H); hx.filter = 'blur(2px)'; hx.drawImage(TL, 0, 0, W / 2, H / 2); hx.filter = 'none'; c.globalAlpha = .8; c.drawImage(HL, 0, 0, W, H); c.globalAlpha = 1; c.drawImage(TL, 0, 0); c.globalCompositeOperation = 'source-over';
  if (MARK) { const [a, s, LY, pulse] = MARK; c.save(); c.translate(960, LY); c.scale(s, s); c.translate(-50, -50); c.globalAlpha = a; c.shadowColor = G; c.shadowBlur = 40 + 50 * pulse; c.fillStyle = '#eafff1'; c.fill(PM, 'evenodd'); c.shadowBlur = 0; c.fillStyle = BR; c.beginPath(); c.arc(82, 82, 9, 0, 7); c.fill(); c.restore(); c.globalAlpha = 1; }
  if (t >= C.CAUSE && t < C.CLEAR) { const s = 'Cause: nothing to feel.'; const n = Math.min(s.length, Math.floor((t - C.CAUSE) / .045)); const cur = Math.floor(t * 3) % 2 ? '_' : ' ';
    c.fillStyle = 'rgba(2,5,4,.86)'; c.fillRect(48, 214, 1184, 150); txt(c, s.slice(0, n) + (n < s.length || t < C.CHARGE ? cur : ''), 62, 318, 80, '#f2fff6'); }
  if (alive) for (const [lab, Lst] of [['INTEREST', C.T1], ['THUMB', C.T2], ['STATUS', C.T3]]) { const e = Lst[Lst.length - 1], d = t - e[0]; if (d >= 0 && d < 1.0) { c.globalAlpha = flick(t, e[0]) * (1 - sm((d - .8) / .2)); c.fillStyle = G; rr(c, 40, 606, 1200, 178, 12); c.fill(); txt(c, lab + ': ' + e[1], 640, 732, 104, '#020504', { al: 'center' }); c.globalAlpha = 1; } }
  if (t >= C.CLEAR && t < C.SHOCK) { const d = t - C.CLEAR; c.globalAlpha = flick(t, C.CLEAR); const s = 1 + .5 * (1 - eo(d / .18)); c.save(); c.translate(640, 400); c.scale(s, s); c.fillStyle = 'rgba(2,5,4,.8)'; c.fillRect(-520, -210, 1040, 270); txt(c, 'CLEAR.', 0, 0, 250, '#fff', { al: 'center', f: 'Mont', w: 800, ls: 10 }); c.restore(); c.globalAlpha = 1; }
  if (t >= C.L1) { const line = (s, t0, y, pxs, col, o) => { if (t < t0) return; const d = t - t0; c.globalAlpha = flick(t, t0); txt(c, s, 960, y + 18 * (1 - eo(d / .3)), pxs, col, Object.assign({ al: 'center', f: 'Mont' }, o)); c.globalAlpha = 1; };
    line("We don't make videos prettier.", C.L1, 690, 84, 'rgba(225,245,233,.94)', { w: 500 });
    if (t >= C.L2) { const d = t - C.L2; c.globalAlpha = flick(t, C.L2); c.font = '800 136px Mont'; c.letterSpacing = '0px'; const a = 'We keep them ', b2 = 'alive.', wa = c.measureText(a).width, wb = c.measureText(b2).width, x0 = 960 - (wa + wb) / 2, y = 880 + 18 * (1 - eo(d / .3));
      txt(c, a, x0, y, 136, '#fff', { f: 'Mont', w: 800 }); c.shadowColor = G; c.shadowBlur = 30; txt(c, b2, x0 + wa, y, 136, G, { f: 'Mont', w: 800 }); c.shadowBlur = 0; c.globalAlpha = 1; } }
  // CRT finish baked into the screen texture: bloom, scan lines, noise, a rolling band
  const s = sx, fi = Math.round(t * 30); s.setTransform(1, 0, 0, 1, 0, 0); s.globalAlpha = 1; s.globalCompositeOperation = 'source-over'; s.drawImage(U, 0, 0);
  hx.globalCompositeOperation = 'copy'; hx.filter = 'blur(9px)'; hx.drawImage(U, 0, 0, W / 2, H / 2); hx.filter = 'none'; s.globalCompositeOperation = 'lighter'; s.globalAlpha = .4; s.drawImage(HL, 0, 0, W, H);
  const id = nx.createImageData(480, 270), dd = id.data; let sd = (fi * 9301 + 49297) % 233280; for (let i = 0; i < dd.length; i += 4) { sd = (sd * 9301 + 49297) % 233280; const v = sd / 233280 * 255; dd[i] = v * .8; dd[i + 1] = v; dd[i + 2] = v * .85; dd[i + 3] = 255; } nx.putImageData(id, 0, 0);
  s.globalAlpha = .05 + (fl ? .02 : 0); s.drawImage(NZ, 0, 0, W, H); s.globalAlpha = 1;
  const byy = ((t * 170) % (H + 400)) - 200, gr = s.createLinearGradient(0, byy - 120, 0, byy + 120); gr.addColorStop(0, 'rgba(120,255,190,0)'); gr.addColorStop(.5, 'rgba(120,255,190,.04)'); gr.addColorStop(1, 'rgba(120,255,190,0)'); s.fillStyle = gr; s.fillRect(0, byy - 120, W, 240);
  s.globalCompositeOperation = 'source-over'; s.fillStyle = s.createPattern(SCAN, 'repeat'); s.globalAlpha = .42; s.fillRect(0, 0, W, H); s.globalAlpha = 1;
  const ds = t - C.SHOCK; if (ds >= 0 && ds < .4) { s.fillStyle = `rgba(215,255,232,${ds < .04 ? .7 : .5 * Math.exp(-ds * 12)})`; s.fillRect(0, 0, W, H); }
}
// ================= the discharge card =================
function drawCard(t) {
  const c = kx, w = 2048, h = 1365; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#f3f1ea'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(40,60,90,.16)'; c.lineWidth = 3; for (const y of [470, 700, 930]) { c.beginPath(); c.moveTo(110, y); c.lineTo(w - 110, y); c.stroke(); }
  c.fillStyle = '#0B0B0D'; c.fillRect(0, 0, w, 250);
  const on = t0 => t >= t0, typed = (s, t0, cps = 44) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps)));
  if (on(C.CH)) { txt(c, typed('DISCHARGE NOTES', C.CH, 60), 110, 172, 136, '#fff', { ls: 4 }); c.save(); c.translate(w - 270, 45); c.scale(1.6, 1.6); c.fillStyle = '#fff'; c.fill(PM, 'evenodd'); c.fillStyle = BR; c.beginPath(); c.arc(82, 82, 9, 0, 7); c.fill(); c.restore(); }
  if (on(C.C1)) { c.strokeStyle = '#0B0B0D'; c.lineWidth = 9; c.strokeRect(116, 340, 96, 96); if (t > C.C1 + .25) tick(c, 126, 420, 110, BR); txt(c, typed('Patient is watching.', C.C1), 260, 428, 124, '#111', { f: 'Mont', w: 700 }); }
  if (on(C.C2)) { txt(c, 'Prescription:', 116, 642, 84, '#566', { w: 500 }); const s = typed('POWER, every upload.', C.C2 + .15); txt(c, s, 790, 646, 98, '#111', { f: 'Mont', w: 800 }); }
  if (on(C.CURL)) { const d = t - C.CURL, s = 1 + .35 * (1 - eo(d / .16)); c.save(); c.translate(w / 2, 1010); c.scale(s, s); c.fillStyle = BR; rr(c, -940, -150, 1880, 216, 30); c.fill(); txt(c, 'powerstudios.online', 0, 16, 170, '#fff', { al: 'center', f: 'Mont', w: 800 }); c.restore(); }
  if (on(C.CSM)) { c.globalAlpha = flick(t, C.CSM); txt(c, 'First edit in 24 hours.', w / 2, 1262, 96, '#333', { al: 'center', w: 500 }); c.globalAlpha = 1; }
}
// ================= the room =================
const MC = V3(-.22, 1.02, -.52), MYAW = 24 * RADN, MPIT = 9 * RADN, MN = V3(Math.sin(MYAW) * Math.cos(MPIT), Math.sin(MPIT), Math.cos(MYAW) * Math.cos(MPIT)), PHN = V3(.2, .693, -.34), CLIP = V3(1.075, .98, 0);
function std(color, rough = .8, metal = 0) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); }
function box(w, h, d, m, x, y, z, parent = scene) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; }
function cyl(r, h, m, x, y, z, parent = scene, r2) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, 20), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; }
function ctex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function build() {
  renderer = new THREE.WebGLRenderer({ canvas: GLc, antialias: true, preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: true }); renderer.setSize(W, H, false); renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, W / H, .05, 40);
  const wall = std(0x66757f, .95), floorM = std(0x2c3238, .45), white = std(0xd9dfe1, .7), steel = std(0xaab3b8, .35, .7), dark = std(0x1a1d20, .6), teal = std(0x4f7688, .9);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), floorM); f.rotation.x = -Math.PI / 2; f.position.set(.4, 0, .8); f.receiveShadow = true; scene.add(f);
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), wall); bw.position.set(.4, 1.5, -1.5); bw.receiveShadow = true; scene.add(bw);
  const cei = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), std(0x55666a, 1)); cei.rotation.x = Math.PI / 2; cei.position.set(.4, 2.6, .8); scene.add(cei);
  // left wall with a window (two wall pieces, a sill, blinds); dawn comes through it
  const WZ = .25, WY = 1.55, WW = 1.5, WH = 1.2;
  for (const [z0, z1, y0, y1] of [[-1.5, WZ - WW / 2, 0, 2.6], [WZ + WW / 2, 5.3, 0, 2.6], [WZ - WW / 2, WZ + WW / 2, 0, WY - WH / 2], [WZ - WW / 2, WZ + WW / 2, WY + WH / 2, 2.6]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), wall); p.rotation.y = Math.PI / 2; p.position.set(-1.6, (y0 + y1) / 2, (z0 + z1) / 2); p.receiveShadow = true; p.castShadow = true; scene.add(p); }
  T.sky = ctex(cv(8, 64)); O.sky = new THREE.Mesh(new THREE.PlaneGeometry(WW + .6, WH + .6), new THREE.MeshBasicMaterial({ map: T.sky, toneMapped: false })); O.sky.rotation.y = Math.PI / 2; O.sky.position.set(-1.9, WY, WZ); scene.add(O.sky);
  for (let i = 0; i < 13; i++) { const s = box(.012, .07, WW + .04, white, -1.63, WY - WH / 2 + .05 + i * (WH - .1) / 12, WZ); s.rotation.z = .5; }
  box(.1, .04, WW + .1, white, -1.57, WY - WH / 2 - .02, WZ);
  // bed: frame, mattress, blanket, pillow, headboard, footboard, far-side rail
  box(2.1, .1, 1.0, steel, 0, .38, 0); for (const [x, z] of [[-.95, -.42], [-.95, .42], [.95, -.42], [.95, .42]]) cyl(.025, .36, steel, x, .18, z);
  box(2.0, .2, .94, white, 0, .53, 0); const bl = box(1.5, .075, 1.0, teal, .27, .65, 0); bl.geometry = new THREE.BoxGeometry(1.5, .075, 1.0, 30, 1, 20); { const p = bl.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + .012 * Math.sin(p.getX(i) * 9 + 1) * Math.cos(p.getZ(i) * 7) + .006 * Math.sin(p.getZ(i) * 23 + p.getX(i) * 5)); bl.geometry.computeVertexNormals(); }
  const pil = new THREE.Mesh(new THREE.SphereGeometry(.5, 28, 18), std(0xf1f4f5, .9)); pil.scale.set(.42, .12, .62); pil.position.set(-.72, .68, 0); pil.castShadow = true; pil.receiveShadow = true; scene.add(pil);
  box(.05, .75, 1.0, white, -1.03, .78, 0);
  for (const z of [-.47, .47]) cyl(.018, .78, steel, 1.04, .81, z); for (const y of [1.19, .62]) { const r = cyl(.018, .98, steel, 1.04, y, 0); r.rotation.x = Math.PI / 2; }
  // the phone, lying on the blanket, screen up
  O.phone = new THREE.Group(); O.phone.position.copy(PHN); O.phone.rotation.y = .18; scene.add(O.phone);
  const pb = new THREE.Mesh(new THREE.BoxGeometry(.262, .012, .13), std(0x0c0d0f, .35, .4)); pb.castShadow = true; O.phone.add(pb);
  T.ph = ctex(PH); const ps = new THREE.Mesh(new THREE.PlaneGeometry(.214, .1204), new THREE.MeshBasicMaterial({ map: T.ph, toneMapped: false })); ps.rotation.x = -Math.PI / 2; ps.position.y = .0066; O.phone.add(ps); O.phScreen = ps;
  L.ph = new THREE.PointLight(0xbfd4ff, 0, 1.6, 2); L.ph.position.set(PHN.x, PHN.y + .16, PHN.z); scene.add(L.ph);
  // the monitor on an arm from the back wall
  O.mon = new THREE.Group(); O.mon.position.copy(MC); O.mon.rotation.order = 'YXZ'; O.mon.rotation.y = MYAW; O.mon.rotation.x = -MPIT; scene.add(O.mon);
  box(.72, .455, .07, dark, 0, 0, -.04, O.mon); box(.2, .03, .05, dark, 0, .245, -.04, O.mon); T.scr = ctex(SCR);
  const ms = new THREE.Mesh(new THREE.PlaneGeometry(.64, .36), new THREE.MeshBasicMaterial({ map: T.scr, toneMapped: false })); ms.position.z = -.0045; O.mon.add(ms);
  { const rod = (a, b) => { const m = cyl(.02, a.distanceTo(b), steel, 0, 0, 0); m.position.copy(a.clone().add(b).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); };
    const back = MC.clone().add(MN.clone().multiplyScalar(-.08)), el = V3(-.62, 1.3, -1.0), wl = V3(-.62, 1.3, -1.48); rod(back, el); rod(el, wl); box(.12, .3, .04, steel, -.62, 1.3, -1.48); const j = new THREE.Mesh(new THREE.SphereGeometry(.035, 16, 12), steel); j.position.copy(el); scene.add(j); }
  L.mon = new THREE.PointLight(0x3dff8a, 1, 3.2, 2); L.mon.position.copy(MC.clone().add(MN.clone().multiplyScalar(.3))); scene.add(L.mon);
  // IV stand
  { const x = .95, z = -.95; cyl(.016, 1.95, steel, x, .975, z); for (let i = 0; i < 5; i++) { const l = cyl(.012, .5, steel, x, .03, z); l.rotation.z = Math.PI / 2; l.rotation.y = i * Math.PI * 2 / 5; l.position.x += Math.cos(i * Math.PI * 2 / 5) * .2; l.position.z -= Math.sin(i * Math.PI * 2 / 5) * .2; }
    const h = cyl(.008, .3, steel, x, 1.93, z); h.rotation.z = Math.PI / 2; const bag = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .17, 6, 16), new THREE.MeshStandardMaterial({ color: 0xcfe9ee, roughness: .25, transparent: true, opacity: .55 })); bag.scale.z = .45; bag.position.set(x + .12, 1.72, z); bag.castShadow = true; scene.add(bag);
    const pts = [V3(x + .12, 1.58, z), V3(x + .13, 1.2, z + .05), V3(x - .1, .95, z + .25), V3(.55, .78, -.4), V3(.5, .7, -.25)]; const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .005, 6), new THREE.MeshStandardMaterial({ color: 0xdfeff2, roughness: .3, transparent: true, opacity: .7 })); scene.add(tube); }
  // curtain on a ceiling rail, behind the bed on the right
  O.curG = new THREE.PlaneGeometry(2.3, 2.15, 90, 10); O.cur0 = O.curG.attributes.position.array.slice(); const cur = new THREE.Mesh(O.curG, new THREE.MeshStandardMaterial({ color: 0x5b9c93, roughness: .95, side: THREE.DoubleSide })); cur.position.set(1.55, 1.3, -1.22); cur.castShadow = true; cur.receiveShadow = true; scene.add(cur);
  { const r = cyl(.012, 2.6, steel, 1.5, 2.4, -1.22); r.rotation.z = Math.PI / 2; }
  // ceiling light panel (off at night; flickers on the shock)
  O.panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .5), new THREE.MeshBasicMaterial({ color: 0x1b2224, toneMapped: false })); O.panel.rotation.x = Math.PI / 2; O.panel.position.set(.2, 2.59, .3); scene.add(O.panel);
  L.panel = new THREE.PointLight(0xe6f4ff, 0, 9, 1.4); L.panel.position.set(.2, 2.4, .3); scene.add(L.panel);
  // clipboard on the footboard, facing the foot of the bed
  O.clip = new THREE.Group(); O.clip.position.copy(CLIP); O.clip.rotation.y = Math.PI / 2; O.clip.rotation.z = 0; scene.add(O.clip);
  box(.57, .4, .012, std(0x5a4632, .7), 0, 0, 0, O.clip); T.card = ctex(CARD); const pp = new THREE.Mesh(new THREE.PlaneGeometry(.54, .36), new THREE.MeshBasicMaterial({ map: T.card, toneMapped: false })); pp.position.z = .0075; O.clip.add(pp); O.paper = pp; box(.16, .05, .02, steel, 0, .19, .014, O.clip);
  // lights
  L.hemi = new THREE.HemisphereLight(0x4a6fa8, 0x0a1018, .6); scene.add(L.hemi);
  L.sun = new THREE.DirectionalLight(0x9ab8ff, .25); L.sun.position.set(-5.2, 3.3, .9); L.sun.target.position.set(.2, .6, 0); L.sun.castShadow = true; L.sun.shadow.mapSize.set(2048, 2048); const sc = L.sun.shadow.camera; sc.left = -3; sc.right = 3; sc.top = 3; sc.bottom = -3; sc.near = .5; sc.far = 12; L.sun.shadow.bias = -.0006; L.sun.shadow.radius = 5; scene.add(L.sun); scene.add(L.sun.target);
  // depth-of-field pass: circle of confusion written to alpha
  cocRT = new THREE.WebGLRenderTarget(W / 2, H / 2); cocBuf = new Uint8Array(W / 2 * H / 2 * 4); cocC = cv(W / 2, H / 2); cocX = cocC.getContext('2d');
  cocMat = new THREE.ShaderMaterial({ uniforms: { focus: { value: 1 }, range: { value: 1 } }, blending: THREE.NoBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vZ; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float focus; uniform float range; varying float vZ; void main(){ float a = clamp((abs(vZ - focus) - 0.06 * focus) / range, 0.0, 1.0); gl_FragColor = vec4(a, a, a, a); }' });
}
// ---------- camera ----------
const P_WIDE0 = V3(1.75, 1.6, 3.7), P_WIDE1 = V3(1.45, 1.5, 3.15), T_WIDE = V3(-.05, 1.0, -.3), P_TWO = V3(.42, 1.27, .36), T_TWO = V3(-.02, .9, -.42), P_TWO2 = V3(.48, 1.33, .5), T_TWO2 = V3(-.02, .9, -.42);
const P_TIGHT = MC.clone().add(MN.clone().multiplyScalar(.7)), P_TIGHT2 = MC.clone().add(MN.clone().multiplyScalar(.635));
function cam(t) {
  let p, q, focus, range, roll = 0, fov = 32; const fi = Math.round(t * 30);
  if (t < 3.0) { p = mixv(P_WIDE0, P_WIDE1, t / 3); q = T_WIDE.clone(); focus = p.distanceTo(MC); range = 2.2; }
  else if (t < C.INS0) { const a = sm((t - 3.0) / 1.25), b = sm((t - 4.25) / (C.INS0 - 4.25)); p = mixv(mixv(P_WIDE1, P_TWO, a), P_TIGHT, b); q = mixv(mixv(T_WIDE, T_TWO, a), MC, sm((t - 4.25) / 3.6)); focus = p.distanceTo(MC); range = lerp(1.6, .6, b); fov = lerp(lerp(32, 42, a), 32, b); }
  else if (t < C.INS1) { const u = (t - C.INS0) / (C.INS1 - C.INS0); p = PHN.clone().add(V3(.05, .5 - .04 * u, .2)); q = PHN.clone().add(V3(0, 0, -.01)); focus = p.distanceTo(PHN); range = .25; }
  else if (t < C.SHOCK) { const u = sm((t - C.INS1) / (C.SHOCK - C.INS1)), pre = sm((t - C.CHARGE) / 1.5); p = mixv(P_TIGHT, P_TIGHT2, u); p.x += .0025 * pre * (hash(fi) - .5); p.y += .0025 * pre * (hash(fi + 7) - .5); q = MC.clone(); focus = p.distanceTo(MC); range = .5; }
  else if (t < C.CLOSE) { const u = (t - C.SHOCK) / (C.CLOSE - C.SHOCK), ds = t - C.SHOCK, j = Math.exp(-ds * 5); p = mixv(P_TWO, P_TWO2, sm(u)); q = mixv(T_TWO, T_TWO2, sm(u));
    p.add(V3(.06 * j * Math.sin(ds * 55), .05 * j * Math.cos(ds * 43), .09 * j * Math.cos(ds * 31))); q.add(V3(.05 * j * Math.sin(ds * 47), .06 * j * Math.cos(ds * 39), 0)); roll = .07 * j * Math.cos(ds * 24);
    const bp = beatPulse(t); p.add(MN.clone().multiplyScalar(-.006 * bp)); focus = p.distanceTo(MC) * .92; range = 2.6; fov = 42; }
  else if (t < C.CARD) { const u = eo((t - C.CLOSE) / .75), v = sm((t - C.CLOSE - .75) / (C.CARD - C.CLOSE - .75)); p = mixv(mixv(P_TWO2, P_TIGHT, u), P_TIGHT2, v); q = mixv(T_TWO2, MC, eo((t - C.CLOSE) / .5)); focus = p.distanceTo(MC); range = .6; fov = lerp(42, 32, u); }
  else { const u = (t - C.CARD) / (C.D - C.CARD); p = CLIP.clone().add(V3(.9 - .06 * sm(u), .03, .05 - .04 * u)); q = CLIP.clone().add(V3(0, -.004, 0)); focus = p.distanceTo(CLIP); range = .22; }
  return { p, q, focus, range, roll, fov };
}
function morning(t) { let m = 0; for (const [, t0] of C.TREAT) m += sm((t - t0) / .45) / 6; return t >= C.CLOSE ? m + .25 * sm((t - C.CLOSE) / 6) : m; }
function animate(t) {
  const m = morning(t), bp = beatPulse(t), fl = t >= C.FLAT && t < C.SHOCK, ds = t - C.SHOCK, fi = Math.round(t * 30);
  // sky behind the blinds: night to dawn
  const g2 = T.sky.image.getContext('2d'), gr = g2.createLinearGradient(0, 0, 0, 64), mixc = (a, b) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], Math.min(1, m)))).join(',')})`;
  gr.addColorStop(0, mixc([10, 18, 40], [120, 160, 220])); gr.addColorStop(.6, mixc([16, 26, 52], [255, 196, 150])); gr.addColorStop(1, mixc([24, 34, 60], [255, 228, 180])); g2.fillStyle = gr; g2.fillRect(0, 0, 8, 64); T.sky.needsUpdate = true;
  L.sun.color.setRGB(lerp(.5, 1.0, m), lerp(.62, .8, m), lerp(1.0, .58, m)); L.sun.intensity = .3 + 6 * m; L.hemi.intensity = .6 + 2.3 * m; L.hemi.color.setRGB(lerp(.26, .9, m), lerp(.4, .82, m), lerp(.66, .76, m)); O.paper.material.color.setScalar(t >= C.CARD ? 1 : .16 + .5 * m);
  // monitor glow: pulses with each beat, steady red-ish alarm during the flatline, a burst on the shock
  const red = fl && Math.floor(t * 4) % 2 === 0 && t < C.CHARGE; L.mon.color.set(red ? 0xff3a4e : (t >= C.CHARGE && fl ? 0xffe070 : 0x3dff8a));
  L.mon.intensity = (t < .1 ? 0 : 1) * (fl ? .45 : .22 + .6 * bp) * (1 - .7 * Math.min(1, m)) + (ds >= 0 ? 2.2 * Math.exp(-ds * 9) : 0);
  L.ph.intensity = (t < C.FLAT + .3 ? .32 : fl ? .06 : .5) * (1 - .4 * m);
  // room lights flicker on the shock
  let pf = 0; if (ds >= 0 && ds < .9) pf = [1, .1, .9, 0, .7, 1, 0, 0, .5, 0, .8, 0, 0, .3, 0, 0, .15, 0, 0, 0, .1, 0, 0, 0, 0, 0, 0][Math.min(26, Math.floor(ds * 30))];
  L.panel.intensity = 5 * pf; O.panel.material.color.setRGB(.1 + 2.2 * pf + .5 * m, .13 + 2.3 * pf + .5 * m, .14 + 2.4 * pf + .5 * m);
  // curtain: slow sway, a gust on the shock
  const pos = O.curG.attributes.position, a0 = O.cur0, A = ds >= 0 ? .16 * Math.exp(-ds * 1.3) : 0;
  for (let i = 0; i < pos.count; i++) { const x = a0[i * 3], y = a0[i * 3 + 1], hang = (1.075 - y) / 2.15; pos.setZ(i, .055 * Math.sin(x * 21 + .9 * Math.sin(y * 1.4)) + .012 * hang * Math.sin(t * .9 + x * 3) + A * hang * Math.sin(x * 5 - ds * 9) ); pos.setX(i, x + A * .25 * hang * Math.sin(ds * 6 + y * 2)); }
  pos.needsUpdate = true; O.curG.computeVertexNormals();
  T.scr.needsUpdate = true; T.ph.needsUpdate = true;
}
// ================= boot + one frame =================
async function boot() {
  C = await (await fetch('cues.json')).json();
  await Promise.all(['500 20px Mono', '700 20px Mono', '500 20px Mont', '700 20px Mont', '800 20px Mont', '900 20px Mont'].map(f => document.fonts.load(f)));
  out = document.getElementById('c'); ox = out.getContext('2d'); U = cv(W, H); ux = U.getContext('2d'); TL = cv(W, H); tx = TL.getContext('2d'); HL = cv(W / 2, H / 2); hx = HL.getContext('2d'); SCR = cv(W, H); sx = SCR.getContext('2d');
  PH = cv(960, 540); px = PH.getContext('2d'); CARD = cv(2048, 1365); kx = CARD.getContext('2d'); GLc = cv(W, H); SH = cv(W, H); shx = SH.getContext('2d'); MK = cv(W / 2, H / 2); mkx = MK.getContext('2d'); BL = cv(W / 2, H / 2); blx = BL.getContext('2d');
  NZ = cv(480, 270); nx = NZ.getContext('2d'); SCAN = cv(4, 4); const s = SCAN.getContext('2d'); s.fillStyle = 'rgba(0,0,0,0.33)'; s.fillRect(0, 2, 4, 2);
  build(); return 1;
}
async function frame(t, q) {
  await drawPhone(t); await drawUI(t); if (t >= C.CARD - .1 || !O.cardDone) { drawCard(t); T.card.needsUpdate = true; O.cardDone = 1; } animate(t);
  const k = cam(t); camera.position.copy(k.p); camera.fov = k.fov; camera.updateProjectionMatrix(); camera.up.set(Math.sin(k.roll), Math.cos(k.roll), 0); camera.lookAt(k.q); camera.updateMatrixWorld();
  const gl = renderer.getContext();
  scene.overrideMaterial = null; renderer.setClearColor(0x05080a, 1); renderer.render(scene, camera); gl.finish(); shx.globalCompositeOperation = 'copy'; shx.drawImage(GLc, 0, 0);
  cocMat.uniforms.focus.value = k.focus; cocMat.uniforms.range.value = k.range; scene.overrideMaterial = cocMat; renderer.setClearColor(0xffffff, 1); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(cocRT); renderer.render(scene, camera); renderer.readRenderTargetPixels(cocRT, 0, 0, W / 2, H / 2, cocBuf); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true; scene.overrideMaterial = null;
  // depth of field: blurred copy shown through the circle-of-confusion mask
  cocX.putImageData(new ImageData(new Uint8ClampedArray(cocBuf.buffer), W / 2, H / 2), 0, 0); mkx.globalCompositeOperation = 'copy'; mkx.filter = 'blur(3px)'; mkx.setTransform(1, 0, 0, -1, 0, H / 2); mkx.drawImage(cocC, 0, 0); mkx.setTransform(1, 0, 0, 1, 0, 0); mkx.filter = 'none';
  blx.globalCompositeOperation = 'copy'; blx.filter = 'blur(7px)'; blx.drawImage(SH, 0, 0, W / 2, H / 2); blx.filter = 'none'; blx.globalCompositeOperation = 'destination-in'; blx.drawImage(MK, 0, 0);
  const c = ox, fi = Math.round(t * 30); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.drawImage(SH, 0, 0); c.drawImage(BL, 0, 0, W, H);
  // bloom (the screens spill into the dark room), flash, grain, vignette
  const ds = t - C.SHOCK, jolt = ds >= 0 ? Math.exp(-ds * 6) : 0;
  hx.globalCompositeOperation = 'copy'; hx.filter = 'blur(12px) brightness(1.15)'; hx.drawImage(out, 0, 0, W / 2, H / 2); hx.filter = 'none'; c.globalCompositeOperation = 'screen'; c.globalAlpha = .3 + .4 * jolt; c.drawImage(HL, 0, 0, W, H); c.globalAlpha = 1;
  if (ds >= 0 && ds < .4) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(200,235,225,${ds < .04 ? .3 : .2 * Math.exp(-ds * 11)})`; c.fillRect(0, 0, W, H); }
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = .07; c.drawImage(NZ, 0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const vg = c.createRadialGradient(960, 540, 560, 960, 540, 1220); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  const fade = t < .35 ? 1 - sm(t / .35) : t > C.D - .3 ? sm((t - (C.D - .3)) / .27) : 0; if (fade > 0) { c.fillStyle = `rgba(0,0,0,${fade})`; c.fillRect(0, 0, W, H); }
  return out.toDataURL('image/jpeg', q || .93);
}
window.boot = boot; window.frame = frame;
