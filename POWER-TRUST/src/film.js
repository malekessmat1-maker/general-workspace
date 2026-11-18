// POWER-TRUST "Nobody notices. Everybody feels it."  Every frame is a pure function of the frame number. 2D canvas, 1920x1080, 30 fps.
// Picture sits in a 2.39:1 window; captions live in the lower bar; annotations are gold hairlines and small caps; grain, halation and vignette go over everything.
const W = 1920, H = 1080, PY = 138, PH = 804, M = 120;
const BG = '#0A0908', IV = '#F2ECE0', GOLD = '#C8A96A', RED = '#E31737';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const NFR = { jog: 151, eye: 59, blink: 151, man: 151, manslow: 166, recog: 151, goose: 241, lc: 54, lcslow: 101, rawslow: 101 };
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let C, T, out, g, hb, hg, hb2, hg2, grain = [], cache = new Map(), SIG = null;
const im = (seq, i) => { i = cl(Math.floor(i), 0, NFR[seq] - 1); const k = seq + i; let p = cache.get(k); if (!p) { p = new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = rej; m.src = `frames/${seq}/${String(i).padStart(4, '0')}.jpg`; }); cache.set(k, p); if (cache.size > 60) cache.delete(cache.keys().next().value); } return p; };
async function boot() {
  C = await (await fetch('cues.json')).json(); T = C.T;
  for (const f of ['400 30px Mont', '500 30px Mont', '600 30px Mont', '400 30px Corm', '500 30px Corm', '600 30px Corm', 'italic 500 30px Corm']) await document.fonts.load(f);
  out = document.getElementById('c'); g = out.getContext('2d'); hb = cv(480, 270); hg = hb.getContext('2d'); hb2 = cv(480, 270); hg2 = hb2.getContext('2d');
  for (let k = 0; k < 4; k++) { const c = cv(512, 512), x = c.getContext('2d'), id = x.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + ((hash(i * .37 + k * 91.7) + hash(i * 1.13 + k * 17.3) + hash(i * 2.71 + k * 5.1)) / 3 - .5) * 330; id.data[i * 4] = v * 1.02; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v * .96; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); grain.push(c); }
}
// ---------- type and line ----------
function caps(s, x, y, size, col = GOLD, a = 1, align = 'left', track = .22, weight = 500) {
  if (a <= 0) return; g.save(); g.globalAlpha *= cl(a); g.font = `${weight} ${size}px Mont`; g.letterSpacing = `${size * track}px`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillStyle = col;
  g.fillText(s.toUpperCase(), x + (align === 'center' ? size * track / 2 : align === 'right' ? size * track : 0), y); g.restore();
}
function serif(s, x, y, size, col = IV, a = 1, align = 'center', weight = 500, style = '', track = 0) {
  if (a <= 0) return; g.save(); g.globalAlpha *= cl(a); g.font = `${style} ${weight} ${size}px Corm`; g.letterSpacing = `${track}px`; g.fontKerning = 'normal'; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(s, x + (align === 'center' ? track / 2 : 0), y); g.restore();
}
function hair(x1, y1, x2, y2, p = 1, col = GOLD, a = 1, w = 1.5) {
  if (p <= 0 || a <= 0) return; p = cl(p); g.save(); g.globalAlpha *= cl(a); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(lerp(x1, x2, p), lerp(y1, y2, p)); g.stroke(); g.restore();
}
function diamond(x, y, r, col = GOLD, a = 1, fill = false) { if (a <= 0) return; g.save(); g.globalAlpha *= cl(a); g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); if (fill) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = col; g.lineWidth = 1.25; g.stroke(); } g.restore(); }
function ring(x, y, r, col = GOLD, a = 1, p = 1) { if (a <= 0 || p <= 0) return; g.save(); g.globalAlpha *= cl(a); g.strokeStyle = col; g.lineWidth = 1.25; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cl(p)); g.stroke(); g.restore(); }
// ---------- picture ----------
const FULL = { x: 0, y: PY, w: W, h: PH };
async function pic(seq, i, { r = FULL, z = 1, cx = .5, cy = .5, a = 1, dim = 0 } = {}) {
  const m = await im(seq, i); g.save(); g.globalAlpha *= a; g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); const sw = m.width / z, sh = m.height / z; g.drawImage(m, (m.width - sw) * cx, (m.height - sh) * cy, sw, sh, r.x, r.y, r.w, r.h);
  if (dim) { g.globalAlpha = 1; g.fillStyle = `rgba(10,9,8,${dim})`; g.fillRect(r.x, r.y, r.w, r.h); } g.restore();
}
function bg(t) {
  g.fillStyle = BG; g.fillRect(0, 0, W, H); const gx = 960 + Math.sin(t * .21) * 300, gy = 520 + Math.cos(t * .17) * 100, r = g.createRadialGradient(gx, gy, 0, gx, gy, 1150);
  r.addColorStop(0, 'rgba(64,46,26,.38)'); r.addColorStop(.5, 'rgba(34,25,15,.17)'); r.addColorStop(1, 'rgba(10,9,8,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
}
function floor_(a, y0 = 610) { if (a <= 0) return; const r = g.createLinearGradient(0, y0, 0, PY + PH); r.addColorStop(0, 'rgba(10,9,8,0)'); r.addColorStop(.55, `rgba(10,9,8,${.62 * a})`); r.addColorStop(1, `rgba(10,9,8,${.86 * a})`); g.fillStyle = r; g.fillRect(0, y0, W, PY + PH - y0); }
function post(n, t) {
  hg.globalCompositeOperation = 'source-over'; hg.drawImage(out, 0, 0, 480, 270); hg.globalCompositeOperation = 'multiply'; hg.drawImage(hb, 0, 0); hg.fillStyle = '#ffb884'; hg.fillRect(0, 0, 480, 270); hg.globalCompositeOperation = 'source-over';
  hg2.filter = 'blur(5px)'; hg2.drawImage(hb, 0, 0); hg2.filter = 'none';
  g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = .42; g.imageSmoothingQuality = 'high'; g.drawImage(hb2, 0, 0, W, H); g.restore();
  const v = g.createRadialGradient(960, 540, 620, 960, 540, 1180); v.addColorStop(0, 'rgba(6,5,4,0)'); v.addColorStop(1, 'rgba(6,5,4,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const gt = grain[n % 4], ox = Math.floor(hash(n * 1.7) * 512), oy = Math.floor(hash(n * 2.9 + 4) * 512);
  for (const [op, a] of [['overlay', .085], ['source-over', .03]]) { g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; for (let y = -oy; y < H; y += 512) for (let x = -ox; x < W; x += 512) g.drawImage(gt, x, y); g.restore(); }
  const f = Math.min(sm(t / .5), sm((C.D - t) / .45)); if (f < 1) { g.fillStyle = `rgba(4,3,3,${1 - f})`; g.fillRect(0, 0, W, H); }
}
function sub(t) {
  for (const [s, txt, e] of C.CAPS) { if (t < s || t >= e || t >= T.B8) continue; const u = t - s, a = sm(u / .22) * sm((e - t) / .25); serif(txt, 960, 1024, 60, IV, a, 'center', 500, '', (1 - eo(u / .6)) * 2.2); }
}
// ---------- scenes ----------
const zA = n => 1.03 + .035 * (n - 87) / 68, zB = n => 1.02 + .03 * (n - 155) / 50;
async function picAt(nn, r) { if (nn < 155) await pic('jog', nn - 87, { r, z: zA(nn), cx: .4, cy: .5 }); else await pic('eye', nn - 155, { r, z: zB(nn) }); }
async function sOpen(t, n) {
  bg(t); const a = eio((t - T.A) / .9), y1 = lerp(540, PY, a), y2 = lerp(540, PY + PH, a);
  if (t >= T.A) { g.save(); g.beginPath(); g.rect(0, y1, W, y2 - y1); g.clip(); await picAt(n, FULL); g.restore(); }
  const p = eio((t - .2) / 2.3), la = 1 - sm((t - T.A - .55) / .7); hair(M, y1 + .5, W - M, y1 + .5, p, GOLD, la * .95); if (a > 0) hair(M, y2 - .5, W - M, y2 - .5, 1, GOLD, la * .95);
  if (p > 0 && p < 1) { const x = lerp(M, W - M, p), r = g.createRadialGradient(x, 540, 0, x, 540, 26); r.addColorStop(0, 'rgba(242,226,190,.55)'); r.addColorStop(1, 'rgba(242,226,190,0)'); g.fillStyle = r; g.fillRect(x - 26, 514, 52, 52); }
}
async function sReplay(t, n) {
  bg(t); const u = t - T.REP, e = eio(u / .5), s = lerp(1, .8, e), r = { x: (W - W * s) / 2, y: lerp(PY, 150, e), w: W * s, h: PH * s }, cut = T.CUTAB;
  const ft = u < .5 ? lerp(T.REP - 1 / 30, cut - .5, eio(u / .5)) : cut - .5 + (u - .5) * .55; await picAt(Math.floor(ft * 30 + 1e-6), r);
  const ga = 1 - sm((u - 2.25) / .25), y0 = Math.round(r.y + r.h + 34) + .5, fc = Math.round(cut * 30), f0 = fc - 18, ppf = 1536 / 39, X = f => 192 + (f - f0) * ppf, pr = eo((u - .2) / .7);
  g.save(); g.globalAlpha = ga; hair(192, y0, 1728, y0, pr, IV, .45, 1);
  for (let f = f0; f <= f0 + 39; f++) { if ((f - f0) / 39 > pr) break; const big = f % 5 === 0, x = Math.round(X(f)) + .5; hair(x, y0, x, y0 + (big ? 16 : 8), 1, IV, big ? .7 : .4, 1); if (big) serif(String(f), x, y0 + 40, 23, IV, .62, 'center', 500); }
  const xc = Math.round(X(fc)) + .5, pm = eo((u - .75) / .5); hair(xc, r.y + r.h + 6, xc, y0 + 22, pm, GOLD, 1, 1.5); hair(xc, r.y + r.h, xc, r.y, pm, GOLD, .28, 1); diamond(xc, y0, 5, GOLD, pm, true);
  if (u > .5) { const xp = 192 + (ft * 30 - f0) * ppf; hair(xp, y0 - 16, xp, y0 + 18, 1, IV, .95, 1.25); }
  const la = sm((ft - cut) / .12); caps('You just missed one.', xc, y0 + 96, 38, GOLD, la, 'center', .24);
  g.restore();
}
async function sD1(t, n) { bg(t); if (n < 330) await pic('blink', 14 + n - 280, { z: 1.03 + .03 * (n - 280) / 50, cx: .5, cy: .5 }); else await pic('man', n - 330, { z: 1.02, cx: .62, cy: .3 }); }
async function tile(seq, i, x, y, w, h, cxs) { const m = await im(seq, i), sh = 780, sw = sh * w / h; g.drawImage(m, cl(cxs * 1920 - sw / 2, 0, 1920 - sw), 12, sw, sh, x, y, w, h); }
async function sRev1(t, n) {
  bg(t); const u = t - T.REV1, N = [313, 317, 321, 325, 329, 330, 334], tw = 240, gp = 20, th = 400, y = 322, M = 60, k = 1 + .014 * u / 2.5;
  g.save(); g.globalAlpha = 1 - sm((u - 2.28) / .22); g.translate(960, 540); g.scale(k, k); g.translate(-960, -540);
  const ry = y + th + 34.5; hair(M, ry, W - M, ry, eo((u - .1) / .8), IV, .4, 1);
  for (let i = 0; i < 7; i++) {
    const a = sm((u - .07 * i) / .35), x = M + i * (tw + gp), yy = y + (1 - a) * 10; if (a <= 0) continue; g.save(); g.globalAlpha *= a;
    if (N[i] < 330) await tile('blink', 14 + N[i] - 280, x, yy, tw, th, .5); else await tile('man', N[i] - 330, x, yy, tw, th, .665);
    g.strokeStyle = 'rgba(242,236,224,.26)'; g.lineWidth = 1; g.strokeRect(x + .5, yy + .5, tw - 1, th - 1);
    const xc = Math.round(x + tw / 2) + .5; hair(xc, ry, xc, ry + 12, 1, IV, .6, 1); serif(String(N[i]), xc, ry + 42, 26, i === 4 ? GOLD : IV, i === 4 ? 1 : .62, 'center', 500); g.restore();
  }
  const x4 = M + 4 * (tw + gp), ag = sm((u - .95) / .4); g.save(); g.globalAlpha *= ag; g.strokeStyle = GOLD; g.lineWidth = 1.5; g.strokeRect(x4 - 3.25, y - 3.25, tw + 6.5, th + 6.5); g.restore();
  const xcut = Math.round(M + 5 * (tw + gp) - gp / 2) + .5; hair(xcut, y - 44, xcut, ry + 14, eo((u - .85) / .55), GOLD, 1, 1.5); diamond(xcut, y - 44, 5, GOLD, sm((u - .85) / .3), true);
  caps('Cut, frame 330', xcut, y - 70, 38, GOLD, sm((u - 1.1) / .4), 'center', .24);
  g.restore();
}
const zMan = n => 1.02 + .045 * (n - 430) / 225;
async function manPic(n) { if (n < 487) await pic('man', 25 + n - 430, { z: zMan(n), cx: .62, cy: .3 }); else await pic('manslow', (n - 487) * 165 / 168, { z: zMan(n), cx: .62, cy: .3 }); }
function wave(pk, x0, x1, yc, amp, rev, col, a, hi) {            // real peaks, compressive (square-root) height so quiet detail stays visible
  const nb = pk.length, mx = Math.max(...pk), dx = (x1 - x0) / nb; g.save(); g.globalAlpha *= a;
  for (let i = 0; i < nb; i++) { if (i / nb > rev) break; const h = Math.max(.75, Math.sqrt(pk[i] / mx) * amp), x = x0 + i * dx; g.fillStyle = hi && hi(i / nb) ? GOLD : col; g.fillRect(x, yc - h, Math.max(1.2, dx * .5), h * 2); } g.restore();
}
async function sD2(t, n) {
  bg(t); await manPic(n); const w = C.W2, aw = sm((t - 16.2) / .3) * (1 - sm((t - 18.2) / .28)); if (aw <= 0) return;
  floor_(aw); const X = s => M + (s - w.t0) / (w.t1 - w.t0) * (W - 2 * M), yc = 852; g.save(); g.globalAlpha = aw;
  hair(M, yc + .5, W - M, yc + .5, eo((t - 16.2) / .7), IV, .28, 1);
  wave(w.pk, M, W - M, yc, 46, eo((t - 16.25) / .8), 'rgba(242,236,224,.78)', 1, u => { const s = w.t0 + u * (w.t1 - w.t0); return s >= w.b0 - .02 && s <= w.b1 + .02; });
  if (t < w.t1) { const xp = X(t); hair(xp, yc - 58, xp, yc + 58, 1, IV, .9, 1.25); }
  const xa = Math.round(X(w.b0)) + .5, xb = Math.round(X(w.b1)) + .5, xm = (xa + xb) / 2, pb = eo((t - 16.7) / .5), by = 778.5;
  hair(xm, by, xa, by, pb); hair(xm, by, xb, by, pb); if (pb > .97) { hair(xa, by, xa, by + 12); hair(xb, by, xb, by + 12); } hair(xm, by, xm, by - 14, sm((t - 16.9) / .2));
  caps('Breath, kept', xm, by - 30, 38, GOLD, sm((t - 16.95) / .35), 'center', .24);
  g.restore();
}
async function sD3(t, n) {
  bg(t); await manPic(n); const a = sm((t - 19.1) / .4); if (a <= 0) return; floor_(a, 650);
  const f0 = 570, f1 = 660, X = f => M + (f - f0) / (f1 - f0) * (W - 2 * M), y0 = 864.5, pr = eo((t - 19.1) / .9); g.save(); g.globalAlpha = a;
  hair(M, y0, W - M, y0, pr, IV, .45, 1);
  for (let f = f0; f <= f1; f++) { if ((f - f0) / (f1 - f0) > pr) break; const big = f % 5 === 0, x = Math.round(X(f)) + .5, held = f >= 630 && f <= 655, lit = held && n >= f; hair(x, y0, x, y0 - (big ? 18 : 9), 1, lit ? GOLD : IV, lit ? 1 : big ? .7 : .4, lit ? 1.5 : 1); if (f % 10 === 0) serif(String(f), x, y0 + 34, 23, IV, .6, 'center', 500); }
  const xe = Math.round(X(630)) + .5, xc = Math.round(X(655)) + .5, xp = X(Math.min(n, 655));
  for (let y = y0 - 44; y < y0 + 12; y += 7) hair(xe, y, xe, y + 3.5, 1, IV, .55 * sm((t - 19.9) / .3), 1);
  caps('The easy cut', xe - 14, y0 - 30, 15, IV, .6 * sm((t - 19.9) / .3), 'right', .26);
  hair(xc, y0 - 50, xc, y0 + 14, eo((t - 20.2) / .4), GOLD, 1, 1.5); diamond(xc, y0 - 50, 5, GOLD, sm((t - 20.2) / .3), true);
  const by = y0 - 62, pb = eo((t - 20.05) / .5), xm = (xe + xc) / 2; hair(xm, by, xe, by, pb); hair(xm, by, xc, by, pb); if (pb > .97) { hair(xe, by, xe, by + 10); hair(xc, by, xc, by + 10); }
  caps('Held: one beat', xc, by - 26, 38, GOLD, sm((t - 20.25) / .35), 'right', .24);
  if (n >= 630) { hair(xe, y0, xp, y0, 1, GOLD, 1, 2.5); serif('+' + Math.min(25, n - 630 + 1), xc + 20, y0 - 18, 40, GOLD, 1, 'left', 500); }
  hair(xp, y0 - 30, xp, y0 + 16, 1, IV, .95, 1.25);
  g.restore();
}
async function sD4(t, n) {
  bg(t); await pic('lc', Math.min(n - 655, 50)); const lf = eio((t - T.LIFT) / .33), a = sm((t - 23.6) / .35) * (1 - lf); if (a <= 0) return;
  floor_(a, 640); const w = C.W4, XO = 1479.5, SC = 1000, x0 = XO - (w.onset - w.t0) * SC, X = s => x0 + (s - w.t0) * SC, tEnd = 2.08, yc = 856, ry = 786.5;
  g.save(); g.globalAlpha = a; g.translate(0, -34 * lf);
  const nb = Math.round(w.pk.length * (tEnd - w.t0) / (w.t1 - w.t0)); hair(x0, yc + .5, X(tEnd), yc + .5, eo((t - 23.65) / .6), IV, .28, 1);
  wave(w.pk.slice(0, nb), x0, X(tEnd), yc, 44, eo((t - 23.7) / .7), 'rgba(242,236,224,.78)', 1, u => { const s = w.t0 + u * (tEnd - w.t0); return s >= w.onset && s < w.onset + .012; });
  const pr = eo((t - 23.9) / .7); hair(x0, ry, X(tEnd), ry, pr, IV, .45, 1);
  for (let f = 30; f <= 62; f++) { if ((f - 30) / 32 > pr) break; const big = f % 5 === 0, x = Math.round(X(f / 30)) + .5; hair(x, ry, x, ry - (big ? 16 : 8), 1, IV, big ? .7 : .4, 1); if (big && f !== 55 && f !== 60) serif(String(f), x, ry - 24, 22, IV, .6, 'center', 500); }
  const pl = eo((t - 24.35) / .65), yt = PY + 268; hair(1269, yt + .5, 1689, yt + .5, eo((t - 24.15) / .45), GOLD, .9, 1.5);
  hair(XO, yt, XO, yc + 54, pl, GOLD, 1, 1.5); ring(XO, yt, 5, GOLD, sm((t - 24.3) / .2)); diamond(XO, yc + 54, 5, GOLD, sm((t - 24.9) / .2), true);
  const xa = Math.round(X(w.capf / 30)) + .5, xb = Math.round(X((w.capf + 1) / 30)) + .5, pc = sm((t - 24.9) / .3); hair(xa, ry, xb, ry, pc, GOLD, 1, 3); hair(xa, ry, xa, ry - 18, pc); hair(xb, ry, xb, ry - 18, pc);
  serif(String(w.capf), (xa + xb) / 2, ry - 24, 22, GOLD, pc, 'center', 600); caps('Caption in', xb + 14, ry - 26, 15, GOLD, pc * .9, 'left', .26); caps('Sound', XO - 14, yc + 60, 15, GOLD, sm((t - 24.9) / .3) * .9, 'right', .26);
  caps('Word = sound', M, yc + 14, 40, GOLD, sm((t - 24.95) / .4), 'left', .24); hair(M, yc + 40.5, M + 96, yc + 40.5, eo((t - 25.1) / .5), GOLD, .8, 1.5);
  g.restore();
}
async function sB4(t, n) { bg(t); if (n < 893) await pic('recog', 110 - (893 - n), { z: 1.03 + .05 * (n - 805) / 88, cx: .5, cy: .35 }); else await pic('goose', 186 + (n - 893), { z: 1.04 + .04 * (n - 893) / 50, cx: .6, cy: .5 }); }
const PL = { x: 16, y: 318, w: 938, h: 392 }, PR = { x: 966, y: 318, w: 938, h: 392 }, INS = { x: 240, y: 150, w: 1440, h: 603 };
const mix = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), w: lerp(a.w, b.w, u), h: lerp(a.h, b.h, u) });
async function sB5(t, n) {
  bg(t); const u = t - T.B5, a = sm(u / .6), i = n - 943, ar = 1 - sm((t - 33.5) / .8), sl = eio((t - 33.5) / .9), e = eio((t - 34.25) / 1.15), dy = (1 - eo(u / .8)) * 14;
  if (ar > 0) { const r = { ...PL, x: PL.x - 90 * sl, y: PL.y + dy }; await pic('rawslow', i, { r, a: a * ar, dim: .35 * sl }); caps('As shot', r.x + 44, r.y + r.h + 46, 24, IV, .7 * ar * sm((u - .9) / .5), 'left', .26); hair(r.x + 44, r.y + r.h + 14.5, r.x + 44 + 40 * eo((u - .8) / .5), r.y + r.h + 14.5, 1, IV, .5 * ar, 1); }
  const r = mix({ ...PR, y: PR.y + dy }, FULL, e); await pic('lcslow', i, { r, a });
  caps('As edited', PR.x + 44, PR.y + PR.h + 46, 24, GOLD, .9 * ar * sm((u - .9) / .5), 'left', .26); hair(PR.x + 44, PR.y + PR.h + 14.5, PR.x + 44 + 40 * eo((u - .8) / .5), PR.y + PR.h + 14.5, 1, GOLD, .8 * ar, 1);
}
// ---------- the signature image: one hundred marks ----------
function buildSig() {
  const m = [], G = {}, S = C.SIG; let grp = 'picture'; const add = (z, f) => { m.push({ z, f }); G[grp] = (G[grp] || 0) + 1; };           // z: where in the cascade (0..1); f(p, P) draws with progress p; P maps picture coordinates (1920x804) to the screen
  const tick = (x1, y1, x2, y2, w) => (p, P) => { const a = P(x1, y1), b = P(x2, y2); hair(a[0], a[1], b[0], b[1], p, GOLD, .95, w || 1.25); };
  const lab = (s, x, y, al = 'left', sz = 14) => (p, P) => { const a = P(x, y); caps(s, a[0], a[1], sz, GOLD, p * .9, al, .24); };
  const both = (...fs) => (p, P) => fs.forEach(f => f(p, P));
  for (const [x, y, sx, sy] of [[26, 26, 1, 1], [1894, 26, -1, 1], [26, 778, 1, -1], [1894, 778, -1, -1]]) add(.02, both(tick(x, y, x + 46 * sx, y), tick(x, y, x, y + 46 * sy)));                 // 4 frame corners
  for (const x of [640, 1280]) { add(.05, tick(x, 0, x, 20)); add(.07, tick(x, 804, x, 784)); } for (const y of [268, 536]) { add(.06, tick(0, y, 20, y)); add(.08, tick(1920, y, 1900, y)); }     // 8 thirds
  for (const [x, y, sx, sy] of [[795, 70, 1, 1], [1125, 70, -1, 1], [795, 440, 1, -1], [1125, 440, -1, -1]]) add(.12, both(tick(x, y, x + 30 * sx, y), tick(x, y, x, y + 30 * sy)));                // 4 face corners
  add(.15, both(tick(700, 232, 1150, 232, 1), lab('Punch-in', 688, 237, 'right')));
  add(.17, both(tick(948, 258, 972, 258), tick(960, 246, 960, 270)));
  for (let i = 0; i < 5; i++) { const x = 1180 + i * 132, y = 640; add(.2 + i * .03, (p, P) => { const a = P(x, y); ring(a[0], a[1], 15, GOLD, .95, p); diamond(a[0], a[1], 3, GOLD, p, true); serif('0' + (i + 1), a[0], a[1] + 40, 19, GOLD, p * .9, 'center', 600); if (!i) caps('Grade', a[0] - 30, a[1] + 5, 13, GOLD, p * .9, 'right', .22); }); if (i < 4) add(.22 + i * .03, tick(x + 22, y, x + 110, y)); }   // 5 grade nodes + 4 links, no invented values
  add(.3, tick(1179, 142, 1776, 142, 1)); add(.32, tick(1269, 258, 1689, 258, 1));
  add(.31, both(tick(1160, 40, 1160, 262), tick(1160, 40, 1172, 40), tick(1160, 262, 1172, 262))); add(.33, both(tick(1796, 40, 1796, 262), tick(1796, 40, 1784, 40), tick(1796, 262, 1784, 262)));
  add(.35, both(tick(1479, 262, 1479, 330, 1), lab('Caption in 00:01:25', 1479, 352, 'center')));                                                                                              // measured: frame 55
  for (const x of [1269, 1374, 1479, 1584, 1689]) add(.36, tick(x, 268, x, 278, 1));                                                                                                            // 5 letter-spacing ticks
  add(.4, (p, P) => { const a = P(300, 438), b = P(444, 438); ring(a[0], a[1], b[0] - a[0], GOLD, .9, p); });
  add(.42, (p, P) => { const a = P(300, 438), b = P(372, 404); hair(a[0], a[1], b[0], b[1], p, GOLD, .95, 1.25); diamond(b[0], b[1], 5, GOLD, p); });
  add(.43, both(tick(300, 596, 300, 640, 1), lab('Motion graphic', 300, 662, 'center')));
  for (const [x, y, sx, sy] of [[100, 216, 1, 1], [500, 216, -1, 1], [100, 690, 1, -1], [500, 690, -1, -1]]) add(.44, both(tick(x, y, x + 22 * sx, y), tick(x, y, x, y + 22 * sy)));               // 4 card corners
  add(.46, (p, P) => { const a = P(192, 80), b = P(1728, 724); g.save(); g.globalAlpha *= p * .5; g.strokeStyle = GOLD; g.lineWidth = 1; g.setLineDash([3, 7]); g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.restore(); });
  // timeline: x 240..1680 = the first 12 s of the edit; measured cuts, measured word timings, measured waveform and levels
  grp = 'timeline'; const X = s => 240 + s * 120, TL = (f) => (p) => f(p);
  add(.5, TL(p => { hair(240, 792.5, 1680, 792.5, p, GOLD, .9, 1); for (let s = 0; s <= 12; s++) { if (s / 12 > p) break; hair(X(s) + .5, 792.5, X(s) + .5, 800.5, 1, GOLD, .9, 1); } }));
  add(.52, TL(p => { g.save(); g.globalAlpha *= p * .9; g.strokeStyle = GOLD; g.lineWidth = 1; g.strokeRect(240.5, 808.5, 1440 * p, 24); g.restore(); }));
  add(.8, TL(p => { const x = X(62 / 30) + .5; hair(x, 934, x, 934 - 152 * p, 1, IV, .9, 1.25); }));
  grp = 'cuts'; S.cuts.forEach((c, i) => add(.54 + i * .012, TL(p => { hair(X(c) + .5, 804, X(c) + .5, 804 + 33 * p, 1, GOLD, 1, 1.5); diamond(X(c) + .5, 804, 3.5, GOLD, p, true); })));
  grp = 'captions'; const ch = []; for (let i = 0; i < S.words.length; i += 3) ch.push([S.words[i][0], S.words[Math.min(i + 2, S.words.length - 1)][1]]);
  ch.forEach(([a, b], i) => add(.6 + i * .012, TL(p => { const xa = X(a) + 2.5, xb = X(b) - 2.5, y = 850.5; hair(xa, y, lerp(xa, xb, p), y, 1, GOLD, .9, 1); hair(xa, y - 7, xa, y + 7, p); if (p > .9) hair(xb, y - 7, xb, y + 7, 1); })));
  grp = 'audio'; add(.7, TL(p => wave(S.pk, 240, 1680, 892, 16, p, GOLD, .85)));
  add(.72, TL(p => { hair(240, 908, 240 + 44 * p, 908 - 32 * p, 1, GOLD, 1, 1.25); })); add(.74, TL(p => { hair(1680, 908, 1680 - 60 * p, 908 - 32 * p, 1, GOLD, 1, 1.25); }));
  const mx = Math.max(...S.pk); for (let s = 0; s < 12; s++) { const lv = S.pk.slice(s * 40, s * 40 + 40).reduce((a, b) => a + b, 0) / 40 / mx; add(.76 + s * .008, TL(p => { const x = X(s + .5) + .5; hair(x, 934, x, 934 - (4 + 26 * lv) * p, 1, GOLD, 1, 3); })); }   // level per second
  grp = 'words'; const R = 100 - m.length; if (R < 0 || R > S.words.length) throw new Error('signature marks: ' + m.length);
  for (let i = 0; i < R; i++) { const wd = S.words[Math.floor(i * S.words.length / R)]; add(.84 + i * .008, TL(p => { const x = X(wd[0]) + .5; hair(x, 864, x, 864 + 7 * p, 1, GOLD, 1, 1.25); })); }   // caption-in tick per spoken word
  if (m.length !== 100) throw new Error('signature marks: ' + m.length); m.groups = G; return m;
}
async function sB6(t, n) {
  bg(t); const u = t - T.B6, e = eio((t - 37.4) / .65), r = mix(FULL, INS, e), z = 1 + .03 * u / 4.4; await pic('lcslow', 100, { r, z });
  const P = (px, py) => [r.x + r.w / 2 + (px - 960) * z * r.w / 1920, r.y + r.h / 2 + (py - 402) * z * r.h / 804];
  SIG = SIG || buildSig(); const ts = 38.03, fo = 1 - sm((t - 40.0) / .45); if (t < ts || fo <= 0) return;
  g.save(); g.globalAlpha = fo; g.beginPath(); g.rect(0, 0, W, 960); g.clip(); g.shadowColor = 'rgba(8,6,4,.6)'; g.shadowBlur = 3;
  ['V1', 'CC', 'A1', 'LV'].forEach((s, i) => caps(s, 222, [826, 857, 897, 931][i], 13, GOLD, .8 * sm((t - ts - .35) / .3), 'right', .2));
  for (const mk of SIG) { const p = eo((t - ts - mk.z * .78) / .3); if (p > 0) mk.f(p, P); }
  g.restore();
}
async function sB7(t, n) { bg(t); await pic('jog', 27 + n - 1217, { z: 1.06 + .03 * (n - 1217) / 88, cx: .42, cy: .55 }); }
function sB8(t, n) {
  bg(t); const cx = 960, S = 1.5, my = 258, pd = eio((t - 43.53) / .9), af = sm((t - 43.95) / 1.2), capP = C.CAPS.find(c => c[1].startsWith('We’re'))[0], capU = C.CAPS.find(c => c[1].startsWith('powerstudios'))[0];
  g.save(); g.translate(cx - 50 * S, my); g.scale(S, S);
  if (af > 0) { g.globalAlpha = af; g.fillStyle = IV; g.fill(PM, 'evenodd'); }
  g.globalAlpha = 1 - af * .85; g.strokeStyle = GOLD; g.lineWidth = 2 / S; g.setLineDash([640 * pd, 700]); g.stroke(PM); g.setLineDash([]);
  if (t > T.CHORD) { g.globalAlpha = sm((t - T.CHORD) / .3); g.fillStyle = RED; g.beginPath(); g.arc(82, 82, 9 * (0.6 + .4 * eo((t - T.CHORD) / .4)), 0, 7); g.fill(); }
  g.restore();
  const up = t - capP, aw = sm(up / .5); caps('POWER', cx, 488, 44, IV, aw, 'center', lerp(.78, .56, eo(up / 1.2)), 500);
  hair(cx - 44 * eo((t - T.CHORD - .1) / .7), 528.5, cx + 44 * eo((t - T.CHORD - .1) / .7), 528.5, t > T.CHORD + .1 ? 1 : 0, GOLD, .95, 1.5);
  serif('Content that commands attention.', cx, 604, 46, IV, .86 * sm((t - T.CHORD - .25) / .6), 'center', 500, 'italic');
  const uu = t - capU; serif('powerstudios.online', cx, 776 + (1 - eo(uu / .9)) * 10, 112, IV, sm(uu / .5), 'center', 500, '', (1 - eo(uu / 1.1)) * 3);
  caps('First edit in 24 hours.   Unlimited revisions.', cx, 880, 28, GOLD, .92 * sm((t - 47.75) / .6), 'center', .24, 500);
}
async function frame(t, q) {
  const n = Math.round(t * 30); t = n / 30; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const F = k => Math.round(T[k] * 30);
  if (n < F('CUTAB')) await sOpen(t, n);
  else if (n < F('REP')) { bg(t); await picAt(n, FULL); }
  else if (n < F('D1')) await sReplay(t, n);
  else if (n < F('REV1')) await sD1(t, n);
  else if (n < F('D2')) await sRev1(t, n);
  else if (n < F('D3')) await sD2(t, n);
  else if (n < F('D4')) await sD3(t, n);
  else if (n < F('B4')) await sD4(t, n);
  else if (n < F('B5')) await sB4(t, n);
  else if (n < F('B6')) await sB5(t, n);
  else if (n < F('B7')) await sB6(t, n);
  else if (n < F('B8')) await sB7(t, n);
  else sB8(t, n);
  sub(t); post(n, t);
  return out.toDataURL('image/jpeg', q || .93);
}
window.boot = boot; window.frame = frame; window.sigCount = () => { SIG = SIG || buildSig(); return { total: SIG.length, groups: SIG.groups }; };
