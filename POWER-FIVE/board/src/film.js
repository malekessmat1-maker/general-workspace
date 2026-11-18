// DEPARTURES: a split-flap departure board. The flap mechanics (falling top half, motion blur, landing bounce, per-cell jitter, row cascades)
// are drawn per cell into a 4.5k board texture; Three.js gives the board a housing, a hanging sign, a terminal with bokeh and a moving camera.
// Every frame is a pure function of film time t (seconds). The flap schedule is built once from the music's beat grid (cues.json).
import * as THREE from 'three';
const W = 1920, H = 1080;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
// ---------- board layout (units: one cell pitch) ----------
const U = 88, BW = 51.4, BH = 22.2, M = 1.2, Y0 = 8.35, RP = 1.85, TX = 7.4, NC = 49, NR = 7;
const YEL = '#FFD400', WHT = '#F4F1E8', RED = '#FF3A4E';
const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.-+·';
const cells = [], G = { title: [], sub: [], rows: [] };
function mk(x, y, w, h, big) { const c = { id: cells.length, x, y, w, h, big, ch: [] }; cells.push(c); return c; }
for (let i = 0; i < 10; i++) G.title.push(mk(TX + i * 2 + .08, M, 1.84, 3.0, 1));
for (let i = 0; i < 20; i++) G.sub.push(mk(TX + i + .05, M + 3.45, .9, 1.5, 0));
for (let r = 0; r < NR; r++) { G.rows.push([]); for (let c = 0; c < NC; c++) G.rows[r].push(mk(M + c + .05, Y0 + r * RP, .9, 1.5, 0)); }
const COL = [0, 7, 18, 39], CW = [6, 10, 20, 10];
// ---------- schedule ----------
let C, B, sched = false;
const P0 = .066;                                           // seconds per flap
const BLANK = { ch: ' ', col: WHT };
const same = (a, b) => a.v === b.v && a.ch === b.ch && (a.ch === ' ' || a.col === b.col);
function put(c, face, land, o = {}) { const k = c.id * 7.3 + land * 13.7, n = o.n || (o.n0 || 3) + Math.floor(hash(k) * (o.nr || 6)), p = P0 * (.86 + .3 * hash(k + 5)); c.ch.push({ land, face, n, p, force: o.force }); }
function write(group, c0, text, land, o = {}) {            // cells land left to right, the last non-blank one exactly at `land`
  const dw = o.dw ?? .028, len = o.len ?? text.length, last = Math.max(0, text.trimEnd().length - 1);
  for (let i = 0; i < len; i++) { const ch = text[i] || ' ', c = group[c0 + i]; if (!c) continue;
    const col = o.cols ? o.cols(i, ch) : (o.col || WHT); put(c, { ch, col }, land - Math.max(0, last - i) * dw - .05 * hash(c.id * 3.1 + land) * (i === last ? 0 : 1), o); }
}
const ctr = s => Math.floor((NC - s.length) / 2);
function row(r, f, T, o = {}) {                            // TIME, VIEWER, DESTINATION land half a second before the STATUS punchline at T
  write(G.rows[r], COL[0], f[0], T - .62, { len: CW[0], ...o }); write(G.rows[r], COL[1], f[1], T - .5, { len: CW[1], ...o }); write(G.rows[r], COL[2], f[2], T - .36, { len: CW[2], ...o });
  if (f[3] != null) write(G.rows[r], COL[3], f[3], T, { len: CW[3], col: YEL, ...o });
}
const status = (r, s, T, o = {}) => write(G.rows[r], COL[3], s, T, { len: CW[3], col: YEL, ...o });
const VID = [{ n: 'lk', c0: 8, c1: 13, r0: 0, r1: 5, N: 72 }, { n: 're', c0: 20, c1: 35, r0: 1, r1: 5, N: 72 }, { n: 'il', c0: 35, c1: 47, r0: 0, r1: 3, N: 66 }];
let ARR, MOS = [], LAMP, PON, T = {};
function build() {
  B = k => C.PH + k * C.BEAT;
  for (const c of cells) put(c, BLANK, -10, { n: 1 });
  write(G.title, 0, 'DEPARTURES', B(2), { col: YEL, n0: 4, nr: 7, dw: .05 });
  write(G.sub, 0, 'YOUR VIEWERS', B(5), { n0: 3, nr: 5 });
  row(0, ['0:01', 'VIEWER 001', 'NEXT VIDEO', 'DEPARTED'], B(10));
  row(1, ['0:02', 'VIEWER 002', 'THE COMMENTS', 'DEPARTED'], B(13));
  row(2, ['0:03', 'VIEWER 003', 'A CAT VIDEO', 'DEPARTED'], B(16));
  row(3, ['0:03', 'VIEWER 004', 'YOUR COMPETITOR', 'BOARDING'], B(19));
  row(4, ['0:04', 'VIEWER 005', 'ANYWHERE ELSE', null], B(21.4)); status(4, 'STAYING', B(21.4), { n0: 3, nr: 3 }); status(4, 'MAYBE', B(23), { n0: 3, nr: 3 }); status(4, 'GONE', B(24.5), { n0: 3, nr: 3, col: RED });
  row(5, ['0:05', 'YOUR MOM', 'STILL WATCHING', null], B(27.4)); status(5, 'DELAYED', B(28.5), { n0: 6, nr: 7 });
  for (let r = 0; r < 5; r++) status(r, 'DEPARTED', B(31.5 + r * .5), { force: 1, n0: 4, nr: 4 });
  status(5, 'DELAYED', B(34), { force: 1, n0: 2, nr: 2 });                                      // her cell twitches, and stays
  write(G.rows[6], ctr('REASON: NO HOOK.'), 'REASON: NO HOOK.', B(36), { cols: i => i > 7 ? YEL : WHT, dw: .04 });
  LAMP = B(38);
  write(G.title, 0, 'CANCELLED ', B(40), { col: RED, n0: 5, nr: 6, dw: .05, force: 1 });
  write(G.sub, 0, 'NEW OPERATOR: POWER ', B(43), { cols: i => i > 13 ? YEL : WHT, n0: 3, nr: 5 }); PON = B(43);
  // the refresh: two waves over every cell, then the new board row by row on the beat
  for (const c of cells) put(c, BLANK, B(44) + .25 + .75 * (c.x / BW) + .12 * hash(c.id) + (c.y / BH) * .12, { force: 1, n0: 7, nr: 7 });
  for (const c of cells) if (c.y > Y0 + 1.5 * RP) put(c, BLANK, B(46.3) + .7 * (1 - c.x / BW) + .1 * hash(c.id + 9), { force: 1, n0: 4, nr: 5 });
  write(G.title, 0, 'ARRIVALS  ', B(47), { col: YEL, n0: 4, nr: 5, dw: .05 });
  write(G.sub, 0, 'NEW OPERATOR: POWER ', B(46.6), { cols: i => i > 13 ? YEL : WHT, force: 1 });
  ARR = [['0:01', 'HOOK', 'LANDED', 'ON TIME'], ['0:03', 'VIEWER 001', 'YOUR VIDEO', 'STAYING'], ['0:30', 'VIEWER 002', 'YOUR VIDEO', 'STILL HERE'], ['END', 'VIEWER 003', 'YOUR CHANNEL', 'SUBSCRIBED'], ['NOW', 'VIEWER 004', 'BACK FROM COMPETITOR', 'WATCHING'], ['ALWAYS', 'YOUR MOM', 'STILL WATCHING', 'PROUD']];
  ARR.forEach((f, r) => row(r, f, B(48 + r), { n0: 3, nr: 4 }));
  // three blocks of flaps become screens
  const arrFace = (r, c) => { for (let k = 0; k < 4; k++) if (c >= COL[k] && c < COL[k] + CW[k]) { const ch = (ARR[r] && ARR[r][k][c - COL[k]]) || ' '; return { ch, col: k === 3 ? YEL : WHT }; } return BLANK; };
  [[55, 57.6], [59.5, 62.1], [63.5, 66.1]].forEach(([a, b], v) => { const V = VID[v], cx = (V.c0 + V.c1) / 2, cy = (V.r0 + V.r1) / 2; MOS.push({ t0: B(a) - .75, tin: B(a), tout: B(b) });
    for (let r = V.r0; r <= V.r1; r++) for (let c = V.c0; c <= V.c1; c++) { const d = Math.hypot((c - cx) / (V.c1 - V.c0 + 1), (r - cy) / (V.r1 - V.r0 + 1)) / .71, cell = G.rows[r][c];
      put(cell, { v }, B(a) - .32 * (1 - d) - .04 * hash(cell.id + v), { n0: 3, nr: 4 }); put(cell, arrFace(r, c), B(b) + .45 * d + .05 * hash(cell.id + v + 3), { n0: 3, nr: 3 }); } });
  for (const c of cells) if (c.y >= Y0) { const r = Math.round((c.y - Y0) / RP), cc = Math.round(c.x - M - .05); put(c, r < 6 ? arrFace(r, cc) : BLANK, B(67.2) + .6 * (c.x / BW) + .1 * r + .06 * hash(c.id + 4), { force: 1, n0: 3, nr: 3 }); }
  // final refresh: clear, services as gate listings, clear, the call to action
  for (const c of cells) if (c.y >= Y0) put(c, BLANK, B(72.3) + .5 * (c.x / BW) + .05 * hash(c.id + 2), { force: 1, n0: 3, nr: 4 });
  const S1 = 'LONG-FORM · SHORT-FORM · MOTION + 3D', S2 = 'SCRIPTS · STRATEGY · DISTRIBUTION', dot = (i, ch) => (ch === '·' || ch === '+') ? YEL : WHT;
  write(G.rows[2], ctr(S1), S1, B(74), { cols: dot, dw: .014, n0: 3, nr: 3 }); write(G.rows[4], ctr(S2), S2, B(75), { cols: dot, dw: .014, n0: 3, nr: 3 });
  for (const c of cells) if (c.y >= Y0) put(c, BLANK, B(79.6) + .3 * (1 - c.x / BW) + .05 * hash(c.id + 6), { force: 1, n0: 3, nr: 4 });
  const F1 = 'NOW BOARDING: YOUR NEXT VIDEO', F2 = 'GATE: POWERSTUDIOS.ONLINE', F3 = 'FIRST EDIT IN 24 HOURS';
  write(G.rows[1], ctr(F1), F1, B(82), { cols: i => i > 13 ? WHT : YEL, dw: .02, n0: 3, nr: 4 }); write(G.rows[3], ctr(F2), F2, B(83), { cols: i => i > 5 ? YEL : WHT, dw: .02, n0: 3, nr: 4 }); write(G.rows[5], ctr(F3), F3, B(84), { dw: .02, n0: 3, nr: 4 });
  // resolve: order by start, no overlaps, drop changes that would not move the flap
  for (const c of cells) {
    const L = c.ch.map(x => ({ ...x, ts: x.land - x.n * x.p })).sort((a, b) => a.land - b.land), out = []; let prev = null;
    for (const x of L) { if (prev) { if (!x.force && same(prev.face, x.face)) continue; if (x.ts < prev.land) x.ts = prev.land + .01; x.land = x.ts + x.n * x.p; } out.push(x); prev = x; }
    c.ch = out;
  }
  sched = true;
}
function inter(x, j) {                                     // j-th intermediate flap on the way to x.face: the drum runs in order and stops on the target
  const tg = x.face, i0 = (tg.v != null || tg.ch === ' ') ? Math.floor(hash(x.land * 7 + j) * 40) : DRUM.indexOf(tg.ch), L = DRUM.length;
  return { ch: DRUM[(((i0 - (x.n - j)) % L) + L) % L], col: tg.v != null ? WHT : tg.col };
}
function state(c, t) {
  let k = c.ch.length - 1; while (k > 0 && c.ch[k].ts > t) k--;
  const x = c.ch[k], u = (t - x.ts) / x.p;
  if (u >= x.n || k === 0) return { a: x.face, since: t - x.land };
  const j = Math.floor(u), prev = c.ch[k - 1].face;
  return { a: j === 0 ? prev : inter(x, j), b: j === x.n - 1 ? x.face : inter(x, j + 1), f: u - j };
}
window.clacks = () => { const o = []; for (const c of cells) for (const x of c.ch.slice(1)) for (let j = 1; j <= x.n; j++) o.push([+(x.ts + j * x.p).toFixed(4), +(c.x / BW).toFixed(3), c.big, j === x.n ? 1 : 0]); o.sort((a, b) => a[0] - b[0]); return { flips: o, LAMP, PON, MOS, beat: C.BEAT, ph: C.PH }; };
// ---------- flap faces ----------
const tiles = new Map(); let vimg = [[], [], []], vcur = [null, null, null];
function tile(face, big) {
  const key = face.ch + face.col + big; let c = tiles.get(key); if (c) return c;
  const w = Math.round((big ? 1.84 : .9) * U), h = Math.round((big ? 3.0 : 1.5) * U); c = cv(w, h); const g = c.getContext('2d'), r = w * .07;
  for (let half = 0; half < 2; half++) {
    g.save(); g.beginPath(); g.rect(0, half * h / 2, w, h / 2); g.clip();
    const gr = g.createLinearGradient(0, half * h / 2, 0, (half + 1) * h / 2);
    if (!half) { gr.addColorStop(0, '#0d0e10'); gr.addColorStop(.12, '#1b1c20'); gr.addColorStop(1, '#17181b'); } else { gr.addColorStop(0, '#24262b'); gr.addColorStop(.25, '#1c1d21'); gr.addColorStop(1, '#141518'); }
    g.fillStyle = gr; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill();
    g.fillStyle = face.col; g.font = `600 ${(h * .9).toFixed(1)}px Flap`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (face.ch !== ' ') { const m = g.measureText(face.ch), sx = Math.min(1, w * .84 / m.width); g.save(); g.translate(w / 2, h * .5 + h * .9 * .345); g.scale(sx, 1); if (face.ch === '·') { g.beginPath(); g.arc(0, -h * .9 * .345, w * .13, 0, 7); g.fill(); } else g.fillText(face.ch, 0, 0); g.restore(); }
    if (half) { const gl = g.createLinearGradient(0, h / 2, 0, h); gl.addColorStop(0, 'rgba(255,255,255,.07)'); gl.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, h / 2, w, h / 2); }
    g.restore();
  }
  g.fillStyle = '#050506'; g.fillRect(0, h / 2 - h * .009, w, h * .018); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, h / 2 + h * .009, w, 1.5);
  g.fillStyle = '#050506'; g.fillRect(0, h / 2 - h * .045, w * .05, h * .09); g.fillRect(w * .95, h / 2 - h * .045, w * .05, h * .09);
  tiles.set(key, c); return c;
}
function half(g, face, c, hf, sy, shade, alpha = 1) {      // draw one half of a face, hinged at the cell's middle, squashed to sy (the flap seen edge-on at 0)
  const x = c.x * U, w = c.w * U, hh = c.h * U / 2, mid = c.y * U + hh, dh = hh * sy; if (dh < .6) return;
  const dy = hf ? mid : mid - dh; g.globalAlpha = alpha;
  if (face.v != null) { const V = VID[face.v], im = vcur[face.v]; if (im) { const bx = M + V.c0, by = Y0 + V.r0 * RP, bw = V.c1 - V.c0 + 1, bh = (V.r1 - V.r0) * RP + 1.5, kx = im.width / bw, ky = im.height / bh;
      g.drawImage(im, (c.x - bx) * kx, (c.y - by + (hf ? c.h / 2 : 0)) * ky, c.w * kx, c.h / 2 * ky, x, dy, w, dh); g.fillStyle = 'rgba(0,0,0,.55)'; if (hf) g.fillRect(x, dy, w, 1.6); else g.fillRect(x, dy + dh - 1.6, w, 1.6); } }
  else { const tl = tile(face, c.big); g.drawImage(tl, 0, hf * tl.height / 2, tl.width, tl.height / 2, x, dy, w, dh); }
  if (shade > 0) { g.fillStyle = `rgba(0,0,0,${shade})`; g.fillRect(x, dy, w, dh); } else if (shade < 0) { g.fillStyle = `rgba(255,255,255,${-shade})`; g.fillRect(x, dy, w, dh); }
  g.globalAlpha = 1;
}
function flap(g, s, c, f, alpha) { const th = Math.PI * Math.pow(cl(f), 1.45), cs = Math.cos(th), sn = Math.sin(th); if (cs > 0) half(g, s.a, c, 0, cs, .55 * sn, alpha); else half(g, s.b, c, 1, -cs, -.16 * sn, alpha); }
function drawCell(g, c, t) {
  const s = state(c, t);
  if (s.f == null) { const q = s.since, bn = q >= 0 && q < .2 ? Math.exp(-q * 22) * Math.cos(q * 55) : 0; half(g, s.a, c, 0, 1, 0); half(g, s.a, c, 1, 1 - .07 * Math.abs(bn), -.10 * Math.max(0, bn)); return; }
  half(g, s.b, c, 0, 1, .4 * (1 - s.f)); half(g, s.a, c, 1, 1, .35 * s.f);
  flap(g, s, c, s.f - .34, .3); flap(g, s, c, s.f - .17, .5); flap(g, s, c, s.f, 1);       // trailing exposures = motion blur
}
// ---------- board texture ----------
let housing, gloss, LV, bm;
function buildHousing() {
  housing = cv(BW * U, BH * U); const g = housing.getContext('2d'), w = housing.width, h = housing.height;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#17181b'); gr.addColorStop(.5, '#111214'); gr.addColorStop(1, '#0b0b0d'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${hash(i) > .5 ? '255,255,255' : '0,0,0'},${.02 + .03 * hash(i + .5)})`; g.fillRect(hash(i * 1.7) * w, hash(i * 2.3) * h, 1 + 3 * hash(i * 3.1), 1.2); }
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2; g.strokeRect(.35 * U, .35 * U, w - .7 * U, h - .7 * U);
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(.6 * U, (Y0 - 1.75) * U, w - 1.2 * U, 3); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(.6 * U, (Y0 - 1.75) * U + 3, w - 1.2 * U, 2);
  for (const [x, y] of [[.7, .7], [BW - .7, .7], [.7, BH - .7], [BW - .7, BH - .7], [BW / 2, .7], [BW / 2, BH - .7]]) { g.fillStyle = '#060607'; g.beginPath(); g.arc(x * U, y * U, .17 * U, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(x * U - 2, y * U - 2, .09 * U, 0, 7); g.fill(); }
  g.font = `500 ${1.12 * U}px Flap`; g.fillStyle = 'rgba(226,224,216,.86)'; g.textBaseline = 'alphabetic'; g.letterSpacing = `${.1 * U}px`;
  ['TIME', 'VIEWER', 'DESTINATION', 'STATUS'].forEach((s, k) => g.fillText(s, (M + COL[k] + .08) * U, (Y0 - .42) * U));
  g.textAlign = 'right'; g.font = `500 ${.95 * U}px Flap`; g.fillStyle = 'rgba(226,224,216,.38)'; g.fillText('TERMINAL 1', (BW - M - .1) * U, (M + 1.25) * U); g.fillText('ALL GATES', (BW - M - .1) * U, (M + 2.6) * U); g.textAlign = 'left'; g.letterSpacing = '0px';
  g.fillStyle = YEL; g.globalAlpha = .5; g.fillRect((BW - M - 7.2) * U, (M + 3.3) * U, 7.1 * U, .12 * U); g.globalAlpha = 1;
  // wells for the flaps
  for (const c of cells) { const p = .05 * U; g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.roundRect(c.x * U - p, c.y * U - p + 2, c.w * U + 2 * p, c.h * U + 2 * p, 6); g.fill(); }
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const c of cells) { const p = .035 * U; g.beginPath(); g.roundRect(c.x * U - p, c.y * U - p, c.w * U + 2 * p, c.h * U + 2 * p, 5); g.fill(); } g.globalCompositeOperation = 'source-over';
  gloss = cv(BW * U / 4, BH * U / 4); const q = gloss.getContext('2d'); q.filter = 'blur(26px)';
  for (let i = 0; i < 26; i++) { const a = .5 + .5 * hash(i + 40); q.fillStyle = hash(i + 70) > .55 ? `rgba(255,214,150,${a})` : `rgba(150,190,255,${a})`; q.beginPath(); q.ellipse(hash(i + 3) * gloss.width * 1.4 - .2 * gloss.width, hash(i + 11) * gloss.height, 30 + 90 * hash(i + 23), 14 + 22 * hash(i + 31), -.2, 0, 7); q.fill(); }
}
const psC = new Map();
function pSign(g, t) {                                     // the P mark as a lightbox left of the title (pre-rendered per brightness step: canvas shadows are slow at this size)
  const q = t - PON; let L = q < 0 ? 0 : q < .5 ? [0, 1, .15, 1, .3, 1][Math.floor(q / .085) % 6] * .9 : 1;
  if (t > B(84)) L = 1 + .25 * Math.sin((t - B(84)) * 5);
  const key = Math.round(L * 16); L = key / 16; let c = psC.get(key);
  if (!c) { const s = 4.75 * U, pad = 1.2 * U; c = cv(s + 2 * pad, s + 2 * pad); const h = c.getContext('2d'); h.translate(pad, pad);
    h.fillStyle = '#060607'; h.beginPath(); h.roundRect(-.18 * U, -.18 * U, s + .36 * U, s + .36 * U, .5 * U); h.fill(); h.scale(s / 100, s / 100);
    h.fillStyle = L > 0 ? `rgb(${lerp(40, 255, cl(L))},${lerp(40, 252, cl(L))},${lerp(44, 246, cl(L))})` : '#2a2b2f'; if (L > 0) { h.shadowColor = `rgba(255,240,230,${.8 * cl(L)})`; h.shadowBlur = 40 * L; } h.fill(PM, 'evenodd'); if (L > 0) h.fill(PM, 'evenodd');
    h.shadowColor = L > 0 ? 'rgba(255,30,60,1)' : 'transparent'; h.shadowBlur = 50 * L; h.fillStyle = L > 0 ? `rgb(${lerp(70, 255, cl(L))},${lerp(18, 40, cl(L))},${lerp(24, 70, cl(L))})` : '#3a1218'; h.beginPath(); h.arc(82, 82, 9, 0, 7); h.fill(); if (L > 0) h.fill(); psC.set(key, c); }
  g.drawImage(c, 1.5 * U - 1.2 * U, (M + .1) * U - 1.2 * U);
}
function lamp(g, t) {
  const x = 29.3 * U, y = (M + 1.5) * U, r = .52 * U, q = t - LAMP, L = q < 0 || t > B(46.5) ? 0 : (q < .12 ? q / .12 : .72 + .28 * Math.cos(q * 2 * Math.PI / (2 * C.BEAT)));
  g.fillStyle = '#050506'; g.beginPath(); g.arc(x, y, r * 1.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; g.stroke();
  if (L > 0) { const gr = g.createRadialGradient(x, y, 0, x, y, r * 7); gr.addColorStop(0, `rgba(255,40,60,${.7 * L})`); gr.addColorStop(.3, `rgba(255,20,50,${.22 * L})`); gr.addColorStop(1, 'rgba(255,0,40,0)'); g.fillStyle = gr; g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14); }
  const gr = g.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r); gr.addColorStop(0, L > 0 ? `rgba(255,${200 * L + 40},${190 * L + 40},1)` : '#5a2228'); gr.addColorStop(.6, L > 0 ? '#ff2a45' : '#3a1217'); gr.addColorStop(1, L > 0 ? '#c2102c' : '#22090c'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
function drawBoard(t, cam, L) {                           // L: one of three texture sizes, picked by how close the camera is
  const g = L.g, board = L.c; g.setTransform(L.k, 0, 0, L.k, 0, 0); g.fillStyle = '#030304'; g.fillRect(0, 0, BW * U, BH * U);
  for (const c of cells) drawCell(g, c, t);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = .17; g.drawImage(gloss, (-.18 - cam.X * .012) * BW * U, 0, BW * U * 1.4, BH * U); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L.h, 0, 0); g.setTransform(L.k, 0, 0, L.k, 0, 0); pSign(g, t); lamp(g, t); L.tex.needsUpdate = true;
}
// ---------- hanging sign ----------
let sign, sg, stex;
function drawSign(t) {
  const g = sg, w = sign.width, h = sign.height, q = t - PON, neu = q > .25, L = q < 0 ? 1 : q < .6 ? [1, .1, .8, 0, .2, 1, .4][Math.floor(q / .086) % 7] : 1;
  g.fillStyle = neu ? '#0B0B0D' : '#FFD400'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
  if (!neu) { g.fillStyle = '#0B0B0D'; g.font = `700 ${h * .5}px Mont`; g.textAlign = 'left'; g.fillText('Departures', h * 1.25, h * .53); g.textAlign = 'right'; g.font = `600 ${h * .26}px Mont`; g.fillText('Gates 1 to 24', w - h * .5, h * .53);
    g.save(); g.translate(h * .62, h * .5); g.lineWidth = h * .09; g.strokeStyle = '#0B0B0D'; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, h * .25); g.lineTo(0, -h * .25); g.moveTo(-h * .17, -h * .08); g.lineTo(0, -h * .25); g.lineTo(h * .17, -h * .08); g.stroke(); g.restore(); }
  else { g.font = `700 ${h * .56}px Mont`; const s = 'powerstudios.online', tw = g.measureText(s).width, ms = h * .62, x0 = (w - tw - ms - h * .3) / 2;
    g.save(); g.translate(x0, (h - ms) / 2); g.scale(ms / 100, ms / 100); g.fillStyle = '#fff'; g.fill(PM, 'evenodd'); g.fillStyle = '#E31737'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(s, x0 + ms + h * .3, h * .54); g.fillStyle = '#E31737'; g.fillRect(0, h - h * .06, w, h * .06); }
  if (L < 1) { g.fillStyle = `rgba(0,0,0,${.92 * (1 - L)})`; g.fillRect(0, 0, w, h); }
  stex.needsUpdate = true;
}
// ---------- terminal ----------
function bokeh(seed, n, rmin, rmax, a) {
  const c = cv(2048, 1152), g = c.getContext('2d');
  for (let i = 0; i < n; i++) { const k = seed * 100 + i, x = hash(k) * c.width, y = Math.pow(hash(k + .3), 1.1) * c.height, r = rmin + (rmax - rmin) * hash(k + .6), al = a * (.35 + .65 * hash(k + .9)), hue = hash(k + 1.3);
    const col = hue < .45 ? '255,196,120' : hue < .8 ? '170,205,255' : hue < .93 ? '255,244,225' : '255,70,90';
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${al * .75})`); gr.addColorStop(.7, `rgba(${col},${al})`); gr.addColorStop(.88, `rgba(${col},${al * .6})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  return c;
}
function backdrop() {
  const c = cv(2048, 1152), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, '#05070b'); gr.addColorStop(.55, '#080c14'); gr.addColorStop(.8, '#0e1726'); gr.addColorStop(1, '#07090e'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  g.filter = 'blur(14px)'; for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(120,165,230,${.05 + .06 * hash(i)})`; g.fillRect(i * 82 + 8, 520, 66, 420); } g.fillStyle = 'rgba(3,4,6,.9)'; for (let i = 0; i < 6; i++) g.fillRect(0, 150 + i * 62, c.width, 16);
  g.fillStyle = 'rgba(255,190,120,.16)'; g.fillRect(0, 930, c.width, 30); g.filter = 'none'; return c;
}
// ---------- camera ----------
let KEYS;
function keys() { const k = (b, x, y, w, yaw, pit = 0) => ({ t: B(b), x, y, w, yaw, pit });
  KEYS = [k(-1, 14.6, 3.3, 29, -9, 2), k(6.3, 17.5, 3.7, 31, -5, 1), k(8.3, 25.7, 10.6, 53.5, 4), k(24.5, 25.7, 11.6, 52, -3), k(26.3, 30.5, 15.6, 42, -5, -1), k(30, 30.5, 16.2, 40.5, -3, -1), k(31.6, 25.7, 12.2, 52.5, 3), k(36.6, 25.7, 12.6, 51.5, 1),
    k(38, 19, 3.4, 34, -6, 2), k(40.5, 18.2, 3.6, 31, -3, 1), k(43.6, 16.5, 3.7, 33, 4, 1), k(47, 25.7, 7.2, 70, 8, -2), k(49, 25.7, 8.6, 64, 3, -1), k(53.6, 25.7, 12.4, 51, -2),
    k(55, 12.2, 13.7, 27, -7), k(57.8, 12.6, 13.7, 25.5, -4), k(59.4, 29.2, 14.6, 30, 3), k(62.2, 29.6, 14.6, 28.5, 6), k(63.4, 42.2, 12, 27, 9), k(66.2, 41.6, 12, 25.5, 6), k(68, 25.7, 10.6, 57, -3), k(72.6, 25.7, 11.2, 53, 0),
    k(74.2, 25.7, 14.3, 43, -3), k(80, 25.7, 14.3, 40, 3), k(82, 25.7, 5.6, 58, -4, 0), k(91.5, 25.7, 5.4, 54.5, 3, 0)];
}
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1], sp = b.t - a.t, u = sp > 2.2 ? cl((t - a.t) / sp) * .35 + .65 * sm((t - a.t) / sp) : sm((t - a.t) / sp), o = {};
  for (const k of ['x', 'y', 'w', 'yaw', 'pit']) o[k] = lerp(a[k], b[k], u);
  o.x += .22 * Math.sin(t * .9); o.y += .12 * Math.sin(t * .7 + 1); o.yaw += .9 * Math.sin(t * .53 + 2); o.pit += .4 * Math.sin(t * .41);
  o.w *= 1 - .012 * punch(t); return o;
}
const HITS = [10, 13, 16, 19, 24.5, 28.5, 36, 40, 43, 47, 48, 49, 50, 51, 52, 53, 55, 59.5, 63.5, 74, 75, 82, 83, 84];
function punch(t) { let p = 0; for (const h of HITS) { const q = t - B(h); if (q >= 0 && q < .3) p += Math.exp(-q * 14); } return p; }
// ---------- scene ----------
let renderer, scene, camera, out, ox, GLc, grainC, bl, blx, layers = [];
async function boot() {
  C = await (await fetch('cues.json')).json(); await document.fonts.load('600 40px Flap'); await document.fonts.load('500 40px Flap'); await document.fonts.load('700 40px Mont'); await document.fonts.load('600 40px Mont');
  build(); keys(); buildHousing();
  const ld = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  for (let v = 0; v < 3; v++) vimg[v] = await Promise.all(Array.from({ length: VID[v].N }, (_, i) => ld(`frames/${VID[v].n}/${String(i).padStart(4, '0')}.jpg`)));
  out = document.getElementById('c'); ox = out.getContext('2d');
  GLc = cv(W, H); renderer = new THREE.WebGLRenderer({ canvas: GLc, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(28, W / H, 1, 900);
  const T = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t; };
  LV = [.5, .73, 1].map(k => { const c = cv(BW * U * k, BH * U * k), h = cv(c.width, c.height); h.getContext('2d').drawImage(housing, 0, 0, c.width, c.height); return { k: c.width / (BW * U), c, g: c.getContext('2d'), h, tex: T(c) }; });
  bm = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: LV[0].tex })); scene.add(bm);
  const dark = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .7, metalness: .3 }), box = (w, h, d, x, y, z, m = dark) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); scene.add(b); return b; };
  box(BW + 1.4, BH + 1.4, 3, 0, 0, -1.6); box(BW + 1.4, .7, .9, 0, BH / 2 + .35, .1); box(BW + 1.4, .7, .9, 0, -BH / 2 - .35, .1); box(.7, BH + 1.4, .9, -BW / 2 - .35, 0, .1); box(.7, BH + 1.4, .9, BW / 2 + .35, 0, .1);
  for (const x of [-19, 19]) box(.5, 60, .5, x, BH / 2 + 30, -1.5); box(140, 1.6, 2.4, 0, BH / 2 + 17, -1.5);
  sign = cv(1800, 264); sg = sign.getContext('2d'); stex = T(sign); const SW = 30, SH = 4.4, SY = BH / 2 + 5.0;
  box(SW + .5, SH + .5, .9, 0, SY, 2.4); const sm2 = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: stex })); sm2.position.set(0, SY, 2.87); scene.add(sm2);
  for (const x of [-12, 12]) box(.22, 14, .22, x, SY + SH / 2 + 7, 2.4);
  scene.add(new THREE.HemisphereLight(0x9fb4d8, 0x1a120c, 1.6)); const dl = new THREE.DirectionalLight(0xffe2bd, 2.2); dl.position.set(-30, 50, 60); scene.add(dl);
  const pl = (c, z, s) => layers.push({ c, z, s });          // the terminal behind is composited in 2D with the camera's own parallax (far cheaper than additive planes in the software rasteriser)
  pl(backdrop(), -260, 40); pl(bokeh(1, 110, 8, 24, .16), -200, 30); pl(bokeh(2, 46, 20, 50, .10), -120, 20); pl(bokeh(3, 14, 50, 110, .05), -55, 12);
  bl = cv(W / 4, H / 4); blx = bl.getContext('2d');
  grainC = cv(512, 512); const gg = grainC.getContext('2d'), id = gg.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + (hash(i * .37) - .5) * 110; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } gg.putImageData(id, 0, 0);
}
let lastSign = -1;
async function frame(t, q) {
  const c = camAt(t), X = c.x - BW / 2, Y = BH / 2 - c.y, d = c.w / .8866, ya = c.yaw * Math.PI / 180, pi = c.pit * Math.PI / 180;
  MOS.forEach((m, v) => { vcur[v] = t > m.t0 - .2 && t < m.tout + 1.2 ? vimg[v][cl(Math.round((t - m.t0) * 30), 0, VID[v].N - 1)] : null; });
  const need = 1920 / c.w * 1.08 / U, L = LV.find(l => l.k >= need) || LV[2]; drawBoard(t, { X }, L); bm.material.map = L.tex;
  const ss = t < PON ? 0 : t < PON + .7 ? 1 + Math.floor((t - PON) * 30) : 99; if (ss !== lastSign) { drawSign(t); lastSign = ss; }
  camera.position.set(X + d * Math.sin(ya) * Math.cos(pi), Y + d * Math.sin(pi), d * Math.cos(ya) * Math.cos(pi)); camera.lookAt(X, Y, 0);
  camera.updateMatrixWorld(); renderer.render(scene, camera);
  ox.globalCompositeOperation = 'source-over'; ox.filter = 'none'; ox.globalAlpha = 1; ox.fillStyle = '#020203'; ox.fillRect(0, 0, W, H);
  layers.forEach((l, i) => { const p = new THREE.Vector3(0, 4, l.z).project(camera), p2 = new THREE.Vector3(1, 4, l.z).project(camera), k = Math.abs(p2.x - p.x) * W / 2, w = 16 * l.s * k, h = 9 * l.s * k;
    ox.globalCompositeOperation = i ? 'lighter' : 'source-over'; ox.globalAlpha = i ? .82 + .18 * Math.sin(t * (1.1 + i * .37) + i) : 1; ox.drawImage(l.c, (p.x + 1) * W / 2 - w / 2, (1 - p.y) * H / 2 - h / 2, w, h); });
  ox.globalCompositeOperation = 'source-over'; ox.globalAlpha = 1; ox.drawImage(GLc, 0, 0);
  blx.fillStyle = '#000'; blx.fillRect(0, 0, W / 4, H / 4); blx.filter = 'brightness(.82) contrast(2.1) blur(7px)'; blx.drawImage(out, 0, 0, W / 4, H / 4); blx.filter = 'none';
  ox.globalCompositeOperation = 'screen'; ox.globalAlpha = .42; ox.drawImage(bl, 0, 0, W, H); ox.globalAlpha = 1; ox.globalCompositeOperation = 'source-over';
  const vg = ox.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.08); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)'); ox.fillStyle = vg; ox.fillRect(0, 0, W, H);
  ox.globalCompositeOperation = 'overlay'; ox.globalAlpha = .12; const n = Math.round(t * 30), gx = Math.floor(hash(n) * 512), gy = Math.floor(hash(n + .5) * 512); for (let x = -gx; x < W; x += 512) for (let y = -gy; y < H; y += 512) ox.drawImage(grainC, x, y); ox.globalAlpha = 1; ox.globalCompositeOperation = 'source-over';
  if (t < .35) { ox.fillStyle = `rgba(0,0,0,${1 - t / .35})`; ox.fillRect(0, 0, W, H); }
  return out.toDataURL('image/jpeg', q || .93);
}
window.boot = boot; window.frame = frame;
window.prof = async t => { const o = {}, P = () => performance.now(); let a = P(); const c = camAt(t), X = c.x - BW / 2; const need = 1920 / c.w * 1.08 / U, L = LV.find(l => l.k >= need) || LV[2];
  drawBoard(t, { X }, L); L.g.getImageData(0, 0, 1, 1); o.board = P() - a; a = P(); renderer.render(scene, camera); renderer.getContext().finish(); o.gl = P() - a; a = P();
  ox.drawImage(GLc, 0, 0); ox.getImageData(0, 0, 1, 1); o.blit = P() - a; a = P(); blx.filter = 'brightness(.82) contrast(2.1) blur(7px)'; blx.drawImage(out, 0, 0, W / 4, H / 4); blx.filter = 'none'; blx.getImageData(0, 0, 1, 1); o.bloom = P() - a; a = P();
  out.toDataURL('image/jpeg', .93); o.jpg = P() - a; o.k = L.k; return o; };
