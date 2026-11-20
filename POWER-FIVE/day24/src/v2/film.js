// POWER-FIVE / day24 v2 "24 HOURS": a real day, a real edit. Every frame is a pure function of film time. 2D canvas, 1920x1080, 30 fps.
// Left: real footage of the client's day (a time-lapse of the sky above, one person's day below). Right: POWER's suite (a real monitor carrying each stage) intercut with the full view of the stage, on POWER's own clips. Bottom: the 24-hour dial and the subtitles.
const W = 1920, H = 1080, BEAT = .48, b = n => n * BEAT;
const IV = '#F2ECE0', RED = '#E31737', CH = '#111013', PAN = '#19181D';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = u => { u = cl(u); const c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const LP = { x: 56, y: 56, w: 560, h: 794 }, RP = { x: 656, y: 56, w: 1208, h: 794 };
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let C, out, g, grain = [], cache = new Map(), NFR, OS, osg;
const im = (seq, i) => { i = cl(Math.floor(i), 0, NFR[seq] - 1); const k = seq + i; let p = cache.get(k); if (!p) { p = new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = rej; m.src = `frames/${seq}/${String(i).padStart(4, '0')}.jpg`; }); cache.set(k, p); if (cache.size > 80) cache.delete(cache.keys().next().value); } return p; };
async function boot() {
  C = await (await fetch('cues.json')).json(); NFR = C.NFR;
  for (const w of [200, 300, 400, 500, 600, 700]) await document.fonts.load(`${w} 30px Mont`);
  out = document.getElementById('c'); g = out.getContext('2d'); OS = cv(1208, 794); osg = OS.getContext('2d');
  for (let k = 0; k < 4; k++) { const c = cv(512, 512), x = c.getContext('2d'), id = x.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + ((hash(i * .37 + k * 91.7) + hash(i * 1.13 + k * 17.3) + hash(i * 2.71 + k * 5.1)) / 3 - .5) * 330; id.data[i * 4] = v * 1.02; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v * .96; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); grain.push(c); }
}
// ---------- helpers ----------
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, c, u) => { const A = rgb(a), B = rgb(c); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], cl(u)))).join(',')})`; };
const mixh = (a, c, u) => { const A = rgb(a), B = rgb(c); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], cl(u))).toString(16).padStart(2, '0')).join(''); };
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function txt(s, x, y, size, { w = 500, col = IV, a = 1, al = 'left', tr = 0 } = {}) {
  if (a <= 0) return 0; g.save(); g.globalAlpha *= cl(a); g.font = `${w} ${size}px Mont`; g.letterSpacing = `${size * tr}px`; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillStyle = col;
  g.fillText(s, x + (al === 'center' ? size * tr / 2 : 0), y); const m = g.measureText(s).width; g.restore(); return m;
}
function tw(s, size, w = 500, tr = 0) { g.save(); g.font = `${w} ${size}px Mont`; g.letterSpacing = `${size * tr}px`; const m = g.measureText(s).width; g.restore(); return m; }
function check(x, y, r, p, col = '#fff', lw = 5) { if (p <= 0) return; g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); const pts = [[-.45, .02], [-.12, .35], [.5, -.32]]; g.moveTo(x + pts[0][0] * r, y + pts[0][1] * r); const u1 = cl(p * 2), u2 = cl(p * 2 - 1); g.lineTo(x + lerp(pts[0][0], pts[1][0], u1) * r, y + lerp(pts[0][1], pts[1][1], u1) * r); if (u2 > 0) g.lineTo(x + lerp(pts[1][0], pts[2][0], u2) * r, y + lerp(pts[1][1], pts[2][1], u2) * r); g.stroke(); g.restore(); }
function pill(s, cx, cy, size, p, { bg = RED, fg = '#fff', chk = true } = {}) {      // a tag that pops in
  if (p <= 0) return; const wt = tw(s, size, 700, .12), w = wt + size * (chk ? 2.5 : 1.4), h = size * 1.75, k = back(p); g.save(); g.translate(cx, cy); g.scale(k, k); g.globalAlpha *= cl(p * 3);
  g.shadowColor = 'rgba(227,23,55,.45)'; g.shadowBlur = 40; rr(-w / 2, -h / 2, w, h, h / 2); g.fillStyle = bg; g.fill(); g.shadowBlur = 0;
  if (chk) check(-w / 2 + size * 1.05, 0, size * .5, cl((p - .4) / .6), fg, size * .13);
  txt(s, -w / 2 + size * (chk ? 1.85 : .7), size * .36, size, { w: 700, col: fg, tr: .12 }); g.restore();
}
function pmark(x, y, s, col = IV, a = 1, dot = true) { if (a <= 0) return; g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = col; g.fill(PM, 'evenodd'); if (dot) { g.fillStyle = RED; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); } g.restore(); }
async function mon(seq, i, x, y, w, h, { r = 14, a = 1, clipx = null } = {}) {      // a picture monitor
  if (a <= 0) return; const m = await im(seq, i); g.save(); g.globalAlpha *= a;
  if (clipx === null) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.shadowOffsetY = 14; rr(x, y, w, h, r); g.fillStyle = '#000'; g.fill(); g.shadowColor = 'transparent'; }
  rr(x, y, w, h, r); g.clip(); if (clipx !== null) { g.beginPath(); g.rect(x, y, clipx - x, h); g.clip(); } g.drawImage(m, x, y, w, h); g.restore();
  if (clipx === null) { g.save(); g.globalAlpha *= a; rr(x + .5, y + .5, w - 1, h - 1, r); g.strokeStyle = 'rgba(242,236,224,.16)'; g.lineWidth = 1.5; g.stroke(); g.restore(); }
}
// ---------- the dial ----------
function hourAt(t) {                                    // continuous hours since the footage was sent; creeps, then lands on the named hour as it is spoken
  const S = C.HOURS; if (t <= S[0][0]) return 0;
  for (let i = 0; i < S.length - 1; i++) if (t < S[i + 1][0]) { const u = (t - S[i][0]) / (S[i + 1][0] - S[i][0]), e = u < .88 ? .8 * Math.pow(u / .88, 1.15) : .8 + .2 * eo((u - .88) / .12); return S[i][1] + (S[i + 1][1] - S[i][1]) * e; }
  return 24;
}
const TOM = b(68), NEXT = b(69);                        // "Tomorrow": the ring completes, then begins again
function lastSnap(t) { let s = -9; for (const [x] of C.HOURS) if (t >= x) s = x; return s; }
function dial(t) {
  const hv = hourAt(t), again = t >= NEXT, h2 = again ? (t - NEXT) * .62 : hv, cx = 150, cy = 966, r = 82, sn = t - lastSnap(t), pop = sn < .4 ? 1 - eo(sn / .4) : 0, rs = again ? 1 - eo((t - NEXT) / .4) : 0;
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI * 2, big = i % 6 === 0, r0 = r + 10, r1 = r + (big ? 22 : 16); g.strokeStyle = `rgba(242,236,224,${big ? .7 : .28})`; g.lineWidth = big ? 2.5 : 1.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke(); }
  g.strokeStyle = 'rgba(242,236,224,.14)'; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  const fr = cl(h2 / 24), a1 = -Math.PI / 2 + fr * Math.PI * 2; g.shadowColor = 'rgba(227,23,55,.8)'; g.shadowBlur = 18 + 30 * Math.max(pop, rs); g.strokeStyle = RED; g.lineWidth = 9 + 4 * pop;
  if (fr > .001) { g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, a1); g.stroke(); } g.shadowBlur = 0;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, 7 + 4 * pop, 0, 7); g.fill();
  if (rs > 0) { g.globalAlpha = rs * .8; g.strokeStyle = IV; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r + 30 * (1 - rs), 0, 7); g.stroke(); g.globalAlpha = 1; }
  // hand
  const ha = -Math.PI / 2 + (h2 % 1) * Math.PI * 2; g.strokeStyle = 'rgba(242,236,224,.55)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ha) * (r - 22), cy + Math.sin(ha) * (r - 22)); g.stroke(); g.fillStyle = IV; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
  g.restore();
  txt('HOUR', 276, 908, 44, { w: 600, a: .75, tr: .3 });
  const n = String(Math.min(24, Math.floor(h2 + 1e-6))).padStart(2, '0'), k = 1 + .09 * pop; g.save(); g.translate(268, 1058); g.scale(k, k); txt(n, 0, 0, 172, { w: 200, col: pop > 0 ? mix(IV, '#ffffff', pop) : IV, tr: -.01 }); g.restore();
  // the day as a line, under the workbench
  const x0 = 700, x1 = 1820, y = 892, X = h => lerp(x0, x1, h / 24); g.save(); g.strokeStyle = 'rgba(242,236,224,.16)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  for (let i = 0; i <= 24; i++) { g.fillStyle = `rgba(242,236,224,${i % 6 === 0 ? .5 : .22})`; g.fillRect(X(i) - 1, y - (i % 6 === 0 ? 9 : 5), 2, i % 6 === 0 ? 18 : 10); }
  g.strokeStyle = RED; g.lineWidth = 4; g.lineCap = 'round'; g.shadowColor = 'rgba(227,23,55,.7)'; g.shadowBlur = 12; if (h2 > .01) { g.beginPath(); g.moveTo(x0, y); g.lineTo(X(Math.min(24, h2)), y); g.stroke(); } g.shadowBlur = 0;
  for (const [s, h] of C.HOURS) { const on = t >= s && !again, p = on ? eo((t - s) / .3) : 0; g.fillStyle = on ? RED : '#3a373d'; g.beginPath(); g.arc(X(h), y, 6 + 3 * p * (1 - p) * 4, 0, 7); g.fill(); if (on) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(h), y, 2.5, 0, 7); g.fill(); } }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(X(Math.min(24, h2)), y, 5, 0, 7); g.fill(); g.restore();
}
function subs(t) { for (const [s, x, e] of C.CAPS) { if (t < s || t >= e || x === 'powerstudios.online') continue; const u = t - s, a = sm(u / .12) * sm((e - t) / .12); txt(x, 1260, 992 + (1 - eo(u / .25)) * 8, 50, { w: 500, a, al: 'center' }); } }
// ---------- the client's day: real footage ----------
const TLR = { x: LP.x, y: LP.y, w: 560, h: 315 }, PR = { x: LP.x, y: LP.y + 327, w: 560, h: 467 };
const LIFE = [[0, 'p0a', 'sends it'], [3.5, 'p0b', 'sends it'], [b(13), 'p2', 'asleep'], [b(21), 'p6', 'coffee'], [b(29), 'p12', 'out in the sun'], [b(41), 'p20', 'winding down'], [b(50), 'p23', 'asleep'], [b(60), 'p24a', ''], [b(60) + 1.5, 'p24b', 'wakes up to it'], [b(68), 'p25', 'sends the next one']];
function skyAt(h) {                                     // hours since 23:00 -> which time-lapse frame
  h = ((h % 24) + 24) % 24;
  if (h < 3.4) return ['tl1', lerp(0, 300, h / 3.4), 1];
  if (h < 5.8) return ['tl2', lerp(0, 244, (h - 3.4) / 2.4), 1];
  if (h < 16) return ['tl3', lerp(0, 640, (h - 5.8) / 10.2), 1];
  if (h < 20) return ['tl4', lerp(0, 524, (h - 16) / 4), 1];
  if (h < 21.6) return ['tl5', lerp(0, 520, (h - 20) / 1.6), 1];
  return ['tl1', lerp(358, 200, (h - 21.6) / 2.4), 1];
}
async function client(t, h) {
  // the sky above the day
  const [sq, fi, br] = skyAt(h), m = await im(sq, fi); g.save(); g.beginPath(); g.roundRect(TLR.x, TLR.y, TLR.w, TLR.h, [28, 28, 8, 8]); g.clip(); g.filter = br < 1 ? `brightness(${br}) saturate(${.6 + .4 * br})` : 'none'; g.drawImage(m, TLR.x, TLR.y, TLR.w, TLR.h); g.filter = 'none';
  const [s0, f0, b0] = skyAt(h - .35); if (s0 !== sq) { const m0 = await im(s0, f0), a = 1 - sm(((h % 24) - [3.4, 5.8, 16, 20, 21.6].find(v => v <= (h % 24) && (h % 24) - v < .35)) / .35); if (a > 0 && isFinite(a)) { g.globalAlpha = a; g.drawImage(m0, TLR.x, TLR.y, TLR.w, TLR.h); g.globalAlpha = 1; } }
  const sg = g.createLinearGradient(0, TLR.y + 200, 0, TLR.y + 315); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = sg; g.fillRect(TLR.x, TLR.y, TLR.w, TLR.h); g.restore();
  // one person's day
  let k = 0; while (k + 1 < LIFE.length && t >= LIFE[k + 1][0]) k++; const [t0, seq, lab0] = LIFE[k], u = t - t0, pm = await im(seq, u * 30), lab = seq === 'p0b' && t > 5.0 ? 'done' : lab0;
  g.save(); g.beginPath(); g.roundRect(PR.x, PR.y, PR.w, PR.h, [8, 8, 28, 28]); g.clip(); const z = 1.0 + .03 * Math.min(u, 4) / 4, zw = PR.w * z, zh = PR.h * z; g.imageSmoothingQuality = 'high'; g.drawImage(pm, PR.x - (zw - PR.w) / 2, PR.y - (zh - PR.h) / 2, zw, zh);
  const pg = g.createLinearGradient(0, PR.y + 300, 0, PR.y + PR.h); pg.addColorStop(0, 'rgba(0,0,0,0)'); pg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = pg; g.fillRect(PR.x, PR.y, PR.w, PR.h);
  if (seq === 'p24a') { const pu = sm((u - .25) / .2), gl = g.createRadialGradient(PR.x + 300, PR.y + 372, 4, PR.x + 300, PR.y + 372, 190); gl.addColorStop(0, `rgba(255,250,240,${.8 * pu})`); gl.addColorStop(.25, `rgba(255,120,130,${.3 * pu})`); gl.addColorStop(1, 'rgba(255,100,120,0)'); g.globalCompositeOperation = 'screen'; g.fillStyle = gl; g.fillRect(PR.x, PR.y, PR.w, PR.h); g.globalCompositeOperation = 'source-over'; }
  if (u < .12) { g.fillStyle = `rgba(255,255,255,${.12 * (1 - u / .12)})`; g.fillRect(PR.x, PR.y, PR.w, PR.h); }
  g.restore();
  g.save(); g.globalAlpha = .92; rr(PR.x + 18, PR.y + 18, 128, 62, 31); g.fillStyle = 'rgba(17,16,19,.82)'; g.fill(); g.restore(); txt('YOU', PR.x + 82, PR.y + 64, 40, { w: 700, al: 'center', tr: .16 });
  if (lab) { const la = sm(u / .25) * (seq === 'p0b' && t > 4.85 && t < 5.0 ? 0 : 1); g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 18; txt(lab, PR.x + 28, PR.y + PR.h - 30, 46, { w: 600, a: la }); g.restore(); }
  // the notification, large enough to read, over the real phone
  const to = cl((t - b(63) - .75) / .45), tout = 1 - sm((t - b(68) + .3) / .3); if (to > 0 && tout > 0) { const kk = back(to), a = cl(to * 2) * tout; g.save(); g.translate(PR.x + 280, PR.y + lerp(372, 214, eo(to))); g.scale(kk, kk); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.shadowOffsetY = 12; rr(-250, -84, 500, 168, 34); g.fillStyle = '#FBF8F1'; g.fill(); g.shadowColor = 'transparent';
    rr(-222, -56, 112, 112, 26); g.fillStyle = '#0B0B0D'; g.fill(); pmark(-204, -38, 76, '#fff', 1); txt('Your video', -88, -8, 48, { w: 700, col: '#0B0B0D' }); txt('is ready.', -88, 50, 48, { w: 700, col: '#0B0B0D' }); g.fillStyle = RED; g.beginPath(); g.arc(214, -50, 12, 0, 7); g.fill(); g.restore(); }
  for (const R_ of [TLR, PR]) { g.save(); g.beginPath(); g.roundRect(R_.x + .5, R_.y + .5, R_.w - 1, R_.h - 1, R_ === TLR ? [28, 28, 8, 8] : [8, 8, 28, 28]); g.strokeStyle = 'rgba(242,236,224,.14)'; g.lineWidth = 1.5; g.stroke(); g.restore(); }
}
// ---------- the suite: a real monitor carrying the stage ----------
function quadMap(img, sx, sy, sw, sh, q, nx = 8, ny = 5) {            // image region -> quad (TL, TR, BR, BL), as a mesh of affine triangles
  const P = (u, v) => { const ax = lerp(q[0][0], q[1][0], u), ay = lerp(q[0][1], q[1][1], u), bx = lerp(q[3][0], q[2][0], u), by = lerp(q[3][1], q[2][1], u); return [lerp(ax, bx, v), lerp(ay, by, v)]; };
  const tri = (s, d) => { const [x0, y0, x1, y1, x2, y2] = s, [u0, v0, u1, v1, u2, v2] = d, den = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1); if (Math.abs(den) < 1e-6) return;
    const a = (u0 * (y1 - y2) + u1 * (y2 - y0) + u2 * (y0 - y1)) / den, c = (u0 * (x2 - x1) + u1 * (x0 - x2) + u2 * (x1 - x0)) / den, e = (u0 * (x1 * y2 - x2 * y1) + u1 * (x2 * y0 - x0 * y2) + u2 * (x0 * y1 - x1 * y0)) / den;
    const bb = (v0 * (y1 - y2) + v1 * (y2 - y0) + v2 * (y0 - y1)) / den, d2 = (v0 * (x2 - x1) + v1 * (x0 - x2) + v2 * (x1 - x0)) / den, f = (v0 * (x1 * y2 - x2 * y1) + v1 * (x2 * y0 - x0 * y2) + v2 * (x0 * y1 - x1 * y0)) / den;
    const mx = (u0 + u1 + u2) / 3, my = (v0 + v1 + v2) / 3, ex = (x, y) => [x + (x - mx) * .03 + Math.sign(x - mx) * .6, y + (y - my) * .03 + Math.sign(y - my) * .6]; g.save(); g.beginPath(); g.moveTo(...ex(u0, v0)); g.lineTo(...ex(u1, v1)); g.lineTo(...ex(u2, v2)); g.closePath(); g.clip(); g.transform(a, bb, c, d2, e, f); g.drawImage(img, 0, 0); g.restore(); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u0 = i / nx, u1 = (i + 1) / nx, v0 = j / ny, v1 = (j + 1) / ny, A = P(u0, v0), B_ = P(u1, v0), Cc = P(u1, v1), Dd = P(u0, v1), X0 = sx + sw * u0, X1 = sx + sw * u1, Y0 = sy + sh * v0, Y1 = sy + sh * v1;
    tri([X0, Y0, X1, Y0, X1, Y1], [...A, ...B_, ...Cc]); tri([X0, Y0, X1, Y1, X0, Y1], [...A, ...Cc, ...Dd]); }
}
const SUI = { 1: ['su', 20, 'THE HOOK'], 2: ['k1', 0, 'THE PAUSES'], 3: ['su', 140, 'THE FINISH'], 4: ['k2', 0, 'MOTION'], 5: ['su', 260, 'FINAL REVIEW'] }, SUD = 1.44;
async function suite(i, t, t0) {
  const [kind, f0, name] = SUI[i], u = t - t0, fi = f0 + u * 30, m = await im(kind, fi), z = 1 + .035 * u / SUD, zx = RP.x + RP.w * .62, zy = RP.y + RP.h * .5;
  if (kind === 'su') { const main = g; g = osg; g.setTransform(1, 0, 0, 1, -RP.x, -RP.y); g.globalAlpha = 1; g.fillStyle = '#17161b'; g.fillRect(RP.x, RP.y, RP.w, RP.h); await STG[i][1](t0 + SUD + u * .6, 1); g.setTransform(1, 0, 0, 1, 0, 0); g = main; }
  g.save(); rr(RP.x, RP.y, RP.w, RP.h, 28); g.clip(); g.translate(zx, zy); g.scale(z, z); g.translate(-zx, -zy); g.drawImage(m, RP.x, RP.y, RP.w, RP.h);
  if (kind === 'su') { const tq = C.TRACK[cl(Math.floor(fi), 0, C.TRACK.length - 1)], q = [0, 1, 2, 3].map(k => [RP.x + tq[k * 2] * RP.w, RP.y + tq[k * 2 + 1] * RP.h]), cxq = (q[0][0] + q[2][0]) / 2, cyq = (q[0][1] + q[2][1]) / 2;
    g.fillStyle = '#0d0c10'; g.beginPath(); q.forEach(([x, y], k) => { const ex = x + Math.sign(x - cxq) * 9, ey = y + Math.sign(y - cyq) * 7; k ? g.lineTo(ex, ey) : g.moveTo(ex, ey); }); g.closePath(); g.fill();
    const PQ = (u, v) => { const ax = lerp(q[0][0], q[1][0], u), ay = lerp(q[0][1], q[1][1], u), bx = lerp(q[3][0], q[2][0], u), by = lerp(q[3][1], q[2][1], u); return [lerp(ax, bx, v), lerp(ay, by, v)]; }, asp = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]), fr = cl((1208 / 794) / asp, .3, 1), U0 = (1 - fr) / 2, U1 = 1 - U0;
    g.imageSmoothingQuality = 'high'; quadMap(OS, 0, 0, 1208, 794, [PQ(U0, 0), PQ(U1, 0), PQ(U1, 1), PQ(U0, 1)]); const rf = g.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]); rf.addColorStop(0, 'rgba(255,255,255,.10)'); rf.addColorStop(.45, 'rgba(255,255,255,0)'); g.fillStyle = rf; g.beginPath(); q.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
    g.globalCompositeOperation = 'screen'; const gl = g.createRadialGradient(cxq, cyq, 60, cxq, cyq, 620); gl.addColorStop(0, 'rgba(120,130,170,.20)'); gl.addColorStop(1, 'rgba(120,130,170,0)'); g.fillStyle = gl; g.fillRect(RP.x, RP.y, RP.w, RP.h); g.globalCompositeOperation = 'source-over'; }
  g.restore(); g.save(); rr(RP.x, RP.y, RP.w, RP.h, 28); g.clip(); const sc = g.createLinearGradient(0, RP.y + RP.h - 220, 0, RP.y + RP.h); sc.addColorStop(0, 'rgba(0,0,0,0)'); sc.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = sc; g.fillRect(RP.x, RP.y, RP.w, RP.h); g.restore();
  g.save(); rr(RP.x + .5, RP.y + .5, RP.w - 1, RP.h - 1, 28); g.strokeStyle = 'rgba(242,236,224,.1)'; g.lineWidth = 1.5; g.stroke(); g.restore();
  pmark(RP.x + RP.w - 92, RP.y + 28, 50, IV, .95); g.fillStyle = RED; g.beginPath(); g.arc(RP.x + 54, RP.y + RP.h - 58, 9 + 2 * Math.sin(t * 5), 0, 7); g.fill(); g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 16; txt(name, RP.x + 82 + (1 - eo(u / .35)) * 18, RP.y + RP.h - 42, 46, { w: 600, a: sm(u / .25), tr: .16 }); g.restore();
}
// ---------- the workbench ----------
function panel() {
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 50; g.shadowOffsetY = 16; rr(RP.x, RP.y, RP.w, RP.h, 28); const pg = g.createLinearGradient(0, RP.y, 0, RP.y + RP.h); pg.addColorStop(0, '#1d1b21'); pg.addColorStop(1, '#151418'); g.fillStyle = pg; g.fill(); g.restore();
  g.save(); rr(RP.x + .5, RP.y + .5, RP.w - 1, RP.h - 1, 28); g.strokeStyle = 'rgba(242,236,224,.1)'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = 'rgba(242,236,224,.07)'; g.fillRect(RP.x + 1, RP.y + 104, RP.w - 2, 1.5); g.restore();
  pmark(RP.x + RP.w - 92, RP.y + 28, 50, IV, .95);
}
function title(s, a, t0, t) { const u = t - t0; g.save(); g.globalAlpha = a; g.fillStyle = RED; g.beginPath(); g.arc(RP.x + 54, RP.y + 53, 9 + 2 * Math.sin(t * 5), 0, 7); g.fill(); g.restore(); txt(s, RP.x + 82 + (1 - eo(u / .35)) * 18, RP.y + 69, 44, { w: 600, a: a * sm(u / .25), tr: .16 }); }
function chip(s, x, on, t, t0) { const p = on ? eo((t - t0) / .3) : 0; if (on) { g.fillStyle = RED; g.beginPath(); g.arc(x - 22, RP.y + 53, 7 + 5 * (1 - p), 0, 7); g.fill(); } return txt(s, x, RP.y + 69, 44, { w: on ? 700 : 500, a: on ? 1 : .3, tr: .12 }); }
function card(cx, cy, k, m, name, a = 1, rot = 0) {      // a file: picture and name
  if (a <= 0) return; g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(k, k); g.globalAlpha *= a; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.shadowOffsetY = 14; rr(-250, -180, 500, 360, 20); g.fillStyle = '#26242b'; g.fill(); g.shadowColor = 'transparent';
  g.save(); rr(-238, -168, 476, 268, 12); g.clip(); g.drawImage(m, -238, -168, 476, 268); g.restore(); g.fillStyle = RED; rr(-232, 122, 12, 36, 4); g.fill(); txt(name, -206, 154, 38, { w: 600 }); g.restore();
}
const SLOT = { x: 950, y: 150, w: 620, h: 650 };
function slot(t, pulse, lit) {
  g.save(); g.setLineDash([18, 14]); g.lineDashOffset = -t * 30; g.strokeStyle = lit ? 'rgba(227,23,55,.9)' : `rgba(242,236,224,${.3 + .12 * pulse})`; g.lineWidth = 3; rr(SLOT.x, SLOT.y, SLOT.w, SLOT.h, 30); g.stroke(); g.setLineDash([]); g.fillStyle = lit ? 'rgba(227,23,55,.06)' : 'rgba(242,236,224,.025)'; g.fill(); g.restore();
}
function dropHint(t, a) { if (a <= 0) return; const cx = 1260, y = 400 + Math.sin(t * 4) * 10; g.save(); g.globalAlpha = a; g.strokeStyle = IV; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx, y + 60); g.lineTo(cx, y - 50); g.moveTo(cx - 44, y - 6); g.lineTo(cx, y - 50); g.lineTo(cx + 44, y - 6); g.stroke(); g.restore(); txt('DROP YOUR', cx, 560, 46, { w: 600, a: a * .8, al: 'center', tr: .16 }); txt('FOOTAGE', cx, 622, 46, { w: 600, a: a * .8, al: 'center', tr: .16 }); }
const LAP = { x: LP.x + 300, y: LP.y + 327 + 290 };
function fly(u, m, name) { const e = eio(u), x = lerp(LAP.x, 1260, e), y = lerp(LAP.y, 400, e) - Math.sin(Math.PI * e) * 150, k = lerp(.12, 1, eo(u)) * (1 + .06 * Math.sin(Math.PI * cl((u - .85) / .15))); for (let i = 5; i >= 1; i--) { const uu = u - i * .03; if (uu > 0 && u < 1) { const ee = eio(uu); g.save(); g.globalAlpha = .07; g.fillStyle = RED; rr(lerp(LAP.x, 1260, ee) - 250 * k, lerp(LAP.y, 400, ee) - Math.sin(Math.PI * ee) * 150 - 180 * k, 500 * k, 360 * k, 20 * k); g.fill(); g.restore(); } } card(x, y, k, m, name, cl(u * 6), (1 - e) * -.12); }
async function sPortal(t, a, second) {
  const t0 = second ? b(69) : b(5), u = (t - t0) / .96, land = t0 + .96, m = await im('rawS', second ? 205 : 30 + Math.max(0, t - land) * 12); g.save(); g.globalAlpha = a;
  title(second ? 'THE NEXT ONE' : 'YOUR FOOTAGE', 1, second ? b(68) : .2, t); slot(t, Math.sin(t * 4), u >= 1); dropHint(t, 1 - sm(u / .5));
  if (u >= 1) { card(1260, 400, 1, m, second ? 'Episode_05_raw.mp4' : 'Episode_04_raw.mp4'); const pr = eo((t - land) / .45); g.fillStyle = 'rgba(242,236,224,.14)'; rr(1022, 612, 476, 8, 4); g.fill(); g.fillStyle = RED; rr(1022, 612, 476 * pr, 8, 4); g.fill(); pill('RECEIVED', 1260, 706, 46, cl((t - land - .48) / .35)); }
  g.restore(); if (u > 0 && u < 1) fly(u, m, second ? 'Episode_05_raw.mp4' : 'Episode_04_raw.mp4');
}
const LINES = ['I don’t go anywhere without a watch.', 'I’m bringing a watch roll with me.', 'Watches are something I’ve been infatuated with', 'from the time I was eight years old.'];
async function sHook(t, a) {
  const t0 = b(13), u = t - t0, LOCK = b(19); g.save(); g.globalAlpha = a; title('THE HOOK', 1, t0, t);
  await mon('rawS', u * 30, 700, 186, 540, 304);
  const seq = [[.25, 1], [1.15, 3], [2.05, 0]]; let cur = 0, ts = 0; for (const [s, i] of seq) if (u >= s) { cur = i; ts = s; }
  const locked = t >= LOCK, lp = eo((t - LOCK) / .35);
  txt('TRANSCRIPT', 1290, 214, 26, { w: 600, col: RED, tr: .2 });
  LINES.forEach((s, i) => { const y = 270 + i * 62, on = i === cur && u > .25; if (on) { g.fillStyle = locked ? 'rgba(227,23,55,.2)' : 'rgba(242,236,224,.09)'; rr(1276, y - 34, 548, 50, 8); g.fill(); g.fillStyle = locked ? RED : IV; g.fillRect(1276, y - 34, 4, 50); } txt(i === 2 ? 'something I’ve been infatuated with' : s, 1296, y, 26, { w: on ? 600 : 400, a: on ? 1 : .4 }); });
  // the opening line being rewritten
  txt('OPENING LINE', 700, 580, 28, { w: 600, col: RED, tr: .2 }); g.fillStyle = 'rgba(242,236,224,.05)'; rr(700, 604, 1120, 110, 16); g.fill(); if (locked) { g.strokeStyle = `rgba(227,23,55,${lp})`; g.lineWidth = 3; rr(700, 604, 1120, 110, 16); g.stroke(); }
  if (u > .25) { const nxt = seq.find(([s]) => s > ts), s = LINES[cur], typed = Math.floor((u - ts) / .017), del = nxt && !locked ? Math.floor((u - (nxt[0] - .2)) / .2 * s.length) : 0, n = cl(Math.min(typed, s.length - Math.max(0, del)), 0, s.length), wd = txt(s.slice(0, n), 732, 678, 48, { w: 600 }); if (!locked && Math.floor(t * 5) % 2 === 0 || n < s.length) { g.fillStyle = RED; g.fillRect(736 + wd, 638, 4, 50); } }
  pill('LOCKED', 1660, 580, 34, cl((t - LOCK) / .35));
  // where it sits in the cut
  const X0 = 700, Y = 750; for (let i = 0; i < 7; i++) { const w = [190, 130, 170, 150, 120, 180, 138][i], x = X0 + [0, 196, 332, 508, 664, 790, 976][i], first = i === 0; g.fillStyle = first && locked ? RED : 'rgba(242,236,224,.13)'; rr(x, Y, w, 50, 8); g.fill(); g.fillStyle = first && locked ? 'rgba(255,255,255,.8)' : 'rgba(242,236,224,.3)'; for (let k = 6; k < w - 6; k += 6) { const hh = 4 + 28 * C.PK[(i * 37 + k) % C.PK.length]; g.fillRect(x + k, Y + 25 - hh / 2, 3, hh); } }
  const ph = X0 + ((u * 260) % 1120); g.fillStyle = IV; g.fillRect(ph, Y - 8, 2.5, 66);
  g.restore();
}
async function sPauses(t, a) {
  const t0 = b(21), u = t - t0, G0 = b(24), cw = [160, 120, 180, 110, 140, 120], gw = 58; let closed = 0; const c = []; for (let i = 0; i < 5; i++) { const ci = eio((t - (G0 + i * .24)) / .2); c.push(ci); if (ci >= .5) closed++; }
  g.save(); g.globalAlpha = a; title('THE PAUSES', 1, t0, t);
  await mon('rawS', 20 + u * 30 + closed * 11, 930, 170, 660, 371);
  const fit = eio((t - b(27)) / .45), sc = lerp(1, 1120 / 830, fit), Y = 600, HH = 150; g.fillStyle = 'rgba(242,236,224,.045)'; rr(700, Y - 16, 1120, HH + 32, 14); g.fill();
  let x = 700; for (let i = 0; i < 6; i++) { const w = cw[i] * sc; g.fillStyle = 'rgba(242,236,224,.14)'; rr(x, Y, w - 2, HH, 10); g.fill(); g.fillStyle = 'rgba(242,236,224,.78)'; for (let k = 8; k < w - 10; k += 7) { const hh = 6 + 104 * C.PK[(i * 41 + Math.floor(k / sc)) % C.PK.length]; g.fillRect(x + k, Y + HH / 2 - hh / 2, 3.5, hh); } x += w;
    if (i < 5) { const gg = gw * (1 - c[i]); if (gg > 1) { g.save(); rr(x, Y, gg - 2, HH, 6); g.clip(); g.fillStyle = 'rgba(227,23,55,.2)'; g.fillRect(x, Y, gg, HH); g.strokeStyle = 'rgba(227,23,55,.75)'; g.lineWidth = 2; for (let k = -HH; k < gg + HH; k += 14) { g.beginPath(); g.moveTo(x + k, Y + HH); g.lineTo(x + k + HH, Y); g.stroke(); } g.restore(); } else if (c[i] < 1.01 && t - (G0 + i * .24) < .5) { const fl = 1 - cl((t - (G0 + i * .24) - .2) / .3); g.fillStyle = `rgba(255,255,255,${fl})`; g.fillRect(x - 2.5, Y - 10, 5, HH + 20); } x += gg; } }
  const ph = 700 + ((u * 300) % Math.max(200, x - 700)); g.fillStyle = RED; g.fillRect(ph, Y - 22, 3, HH + 44); g.beginPath(); g.moveTo(ph - 9, Y - 30); g.lineTo(ph + 12, Y - 30); g.lineTo(ph + 1.5, Y - 14); g.fill();
  if (u > .3 && closed < 5) txt('DEAD AIR', 700, 566, 30, { w: 700, col: RED, tr: .2, a: .6 + .4 * Math.sin(t * 9) });
  pill('TIGHT', 1730, 560, 32, cl((t - b(27) - .2) / .35));
  g.restore();
}
const M3 = { x: 820, y: 150, w: 880, h: 495 };
function lanes(t, snd, ct) {
  const x0 = 700, w = 1120, Y = 672; g.fillStyle = 'rgba(242,236,224,.045)'; rr(x0, Y, w, 148, 14); g.fill(); const n = C.PK.length, on = eo((t - snd) / .5);
  for (let i = 0; i < n; i++) { const hh = 3 + (30 + 22 * on) * C.PK[i]; g.fillStyle = `rgba(242,236,224,${.3 + .6 * on})`; g.fillRect(x0 + 14 + i * (w - 28) / n, Y + 38 - hh / 2, 2.4, hh); }
  if (on > 0) { g.save(); g.globalAlpha = on; const mw = (w - 28) * eo((t - snd) / .7); const mg = g.createLinearGradient(x0, 0, x0 + w, 0); mg.addColorStop(0, 'rgba(227,23,55,.75)'); mg.addColorStop(1, 'rgba(227,23,55,.35)'); g.fillStyle = mg; rr(x0 + 14, Y + 76, mw, 26, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 6; k < mw - 4; k += 6) { const hh = 4 + 14 * Math.abs(Math.sin(k * .05) * Math.sin(k * .013 + 1)); g.fillRect(x0 + 14 + k, Y + 89 - hh / 2, 2.5, hh); } g.restore();
    [.08, .26, .47, .63, .84].forEach((f, i) => { const tp = snd + .12 + i * .24, p = eo((t - tp) / .3); if (t < tp) return; const hx = x0 + 14 + f * (w - 28), hy = Y + 124; g.fillStyle = '#FFD400'; g.save(); g.translate(hx, hy); g.rotate(Math.PI / 4); const s = 9 * back(cl((t - tp) / .3)); g.fillRect(-s, -s, 2 * s, 2 * s); g.restore(); g.strokeStyle = `rgba(255,212,0,${1 - p})`; g.lineWidth = 2.5; g.beginPath(); g.arc(hx, hy, 12 + 26 * p, 0, 7); g.stroke(); g.fillStyle = `rgba(255,212,0,${.5 * (1 - p)})`; g.fillRect(hx - 1.5, Y + 8, 3, 130); }); }
  const ph = x0 + 14 + cl(ct / 2.3) * (w - 28); g.fillStyle = IV; g.fillRect(ph, Y + 4, 2.5, 140);
}
async function sFinish(t, a) {
  const t0 = b(29), CO = b(32), CA = b(35), SO = b(38); g.save(); g.globalAlpha = a; g.fillStyle = RED;
  let x = RP.x + 84; for (const [s, tt] of [['COLOUR', CO], ['CAPTIONS', CA], ['SOUND', SO]]) { x += chip(s, x, t >= tt, t, tt) + 78; }
  const ct = t < CO ? lerp(.1, .4, (t - t0) / (CO - t0)) : t < CA ? lerp(.4, .97, (t - CO) / (CA - CO)) : t < SO ? lerp(.97, 2.02, (t - CA) / (SO - CA)) : lerp(2.02, 2.28, cl((t - SO) / 1.44)), i = ct * 60, wp = eio((t - CO) / 1.0), wx = lerp(M3.x, M3.x + M3.w, wp);
  g.filter = 'saturate(.72) contrast(.9) brightness(1.08)'; await mon('rawF', i, M3.x, M3.y, M3.w, M3.h); g.filter = 'none'; if (wp > 0) await mon('editF', i, M3.x, M3.y, M3.w, M3.h, { clipx: wx });
  if (wp > 0 && wp < 1) { g.fillStyle = '#fff'; g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 16; g.fillRect(wx - 2, M3.y, 4, M3.h); g.shadowBlur = 0; g.beginPath(); g.arc(wx, M3.y + M3.h / 2, 16, 0, 7); g.fill(); }
  if (t < CO + 1.3) { const la = t < CO ? sm((t - t0) / .3) : 1 - sm((t - CO - 1) / .3); g.save(); g.globalAlpha = a * la; rr(M3.x + M3.w - 150, M3.y + 20, 128, 54, 27); g.fillStyle = 'rgba(17,16,19,.7)'; g.fill(); txt('RAW', M3.x + M3.w - 86, M3.y + 60, 34, { w: 700, al: 'center', tr: .14 }); if (wp > .2) { rr(M3.x + 22, M3.y + 20, 196, 54, 27); g.fillStyle = RED; g.fill(); txt('GRADED', M3.x + 120, M3.y + 60, 34, { w: 700, al: 'center', tr: .14, col: '#fff' }); } g.restore(); }
  lanes(t, SO, ct); g.restore();
}
async function sMotion(t, a) {
  const t0 = b(41), MO = b(44), TD = b(47), u = t - MO; g.save(); g.globalAlpha = a; title('MOTION', 1, t0, t); g.fillStyle = RED; let x = RP.x + 82 + tw('MOTION', 44, 600, .16) + 110; x += chip('GRAPHICS', x, t >= MO, t, MO) + 78; chip('3D', x, t >= TD, t, TD);
  if (t < MO) await mon('editF', 108 + (t - t0) * 20, M3.x, M3.y, M3.w, M3.h); else if (t < TD) await mon('lcF', u * 30, M3.x, M3.y, M3.w, M3.h); else await mon('lc3', (t - TD) * 37, M3.x, M3.y, M3.w, M3.h);
  const box = (fx, fy, fw, fh, ts, lab) => { const p = eo((t - ts) / .4); if (p <= 0 || t >= TD) return; const X = M3.x + fx * M3.w, Y = M3.y + fy * M3.h, w = fw * M3.w, h = fh * M3.h; g.save(); g.strokeStyle = `rgba(255,212,0,${.9})`; g.lineWidth = 2.5; g.setLineDash([w * 2 + h * 2]); g.lineDashOffset = (w * 2 + h * 2) * (1 - p); g.strokeRect(X, Y, w, h); g.setLineDash([]); g.fillStyle = '#FFD400'; if (p > .9) for (const [cx, cy] of [[X, Y], [X + w, Y], [X, Y + h], [X + w, Y + h]]) g.fillRect(cx - 6, cy - 6, 12, 12); g.restore(); };
  if (t >= MO && t < TD) { box(.015, .19, .225, .48, MO + .05); box(.56, .1, .26, .22, MO + .75);
    g.save(); g.strokeStyle = 'rgba(255,212,0,.85)'; g.lineWidth = 2.5; g.setLineDash([10, 8]); const pp = eo((u - .2) / .8); g.beginPath(); const P0 = [M3.x + .5 * M3.w, M3.y + .86 * M3.h], P1 = [M3.x + .3 * M3.w, M3.y + .5 * M3.h], P2 = [M3.x + .13 * M3.w, M3.y + .72 * M3.h]; for (let k = 0; k <= 30 * pp; k++) { const s = k / 30, xx = (1 - s) * (1 - s) * P0[0] + 2 * s * (1 - s) * P1[0] + s * s * P2[0], yy = (1 - s) * (1 - s) * P0[1] + 2 * s * (1 - s) * P1[1] + s * s * P2[1]; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore(); }
  if (t >= TD) { const cx = M3.x + M3.w - 96, cy = M3.y + M3.h - 96, ap = eo((t - TD) / .4); g.save(); g.globalAlpha = a * ap; g.lineWidth = 3; for (const [col, k] of [['#E31737', 0], ['#FFD400', 1], ['#F2ECE0', 2]]) { g.strokeStyle = col; g.beginPath(); g.ellipse(cx, cy, 60, 60 * Math.abs(Math.cos(t * 1.6 + k * 2.1)) + 2, k * Math.PI / 3 + t * .5, 0, 7); g.stroke(); } g.restore(); }
  // keyframes being set
  const x0 = 700, w = 1120, Y = 672; g.fillStyle = 'rgba(242,236,224,.045)'; rr(x0, Y, w, 148, 14); g.fill();
  for (let L = 0; L < 3; L++) { const yy = Y + 30 + L * 44; g.fillStyle = 'rgba(242,236,224,.1)'; g.fillRect(x0 + 16, yy - 1, w - 32, 2); for (let k = 0; k < 12; k++) { const tk = t0 + .25 + (k * 3 + L) * .105, p = cl((t - tk) / .25); if (p <= 0) continue; const kx = x0 + 40 + ((k * 97 + L * 53) % 1040), s = 9 * back(p); g.save(); g.translate(kx, yy); g.rotate(Math.PI / 4); g.fillStyle = (k + L) % 4 === 0 ? RED : (k + L) % 4 === 1 ? '#FFD400' : IV; g.fillRect(-s, -s, 2 * s, 2 * s); g.restore(); } }
  const ph = x0 + 16 + (((t - t0) * 330) % (w - 32)); g.fillStyle = IV; g.fillRect(ph, Y + 4, 2.5, 140); g.restore();
}
async function sReview(t, a) {
  const t0 = b(50), u = t - t0; g.save(); g.globalAlpha = a; title('FINAL REVIEW', 1, t0, t);
  const pw = 800, phh = 400, cx = 1110, cy = 470 + Math.sin(t * 1.4) * 5, inp = eo(u / .6), rot = (1 - inp) * -.12 + Math.sin(t * .9) * .008; g.save(); g.translate(cx, cy + (1 - inp) * 60); g.rotate(rot); const k = lerp(.9, 1, inp); g.scale(k, k);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 60; g.shadowOffsetY = 24; rr(-pw / 2, -phh / 2, pw, phh, 46); g.fillStyle = '#0a0a0c'; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#3b3940'; g.lineWidth = 3; g.stroke();
  const [seq, i] = u < 1.9 ? ['lcF', 3 + u * 30] : u < 3.2 ? ['lcP', (u - 1.9) * 30] : ['lc3', (u - 3.2) * 33]; const m = await im(seq, i); g.save(); rr(-pw / 2 + 62, -phh / 2 + 14, 676, 372, 22); g.clip(); g.drawImage(m, -pw / 2 + 62, -phh / 2 + 10, 676, 380); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-pw / 2 + 62, phh / 2 - 22, 676, 5); g.fillStyle = RED; g.fillRect(-pw / 2 + 62, phh / 2 - 22, 676 * cl(u / 4.8), 5); g.restore();
  g.fillStyle = '#1c1b20'; g.beginPath(); g.arc(-pw / 2 + 32, 0, 9, 0, 7); g.fill(); const gl = g.createLinearGradient(-pw / 2, -phh / 2, pw / 2, phh / 2); gl.addColorStop(0, 'rgba(255,255,255,.10)'); gl.addColorStop(.4, 'rgba(255,255,255,0)'); g.fillStyle = gl; rr(-pw / 2, -phh / 2, pw, phh, 46); g.fill(); g.restore();
  ['Pacing', 'Colour', 'Audio', 'Captions'].forEach((s, i) => { const y = 290 + i * 104, ia = sm((u - .3 - i * .1) / .3), tk = b(54 + i), p = cl((t - tk) / .3), X = 1560; g.save(); g.globalAlpha = a * ia; g.beginPath(); g.arc(X + 26, y - 16, 26 * (p > 0 ? back(p) * .2 + .8 : 1), 0, 7); if (p > 0) { g.fillStyle = RED; g.fill(); } else { g.strokeStyle = 'rgba(242,236,224,.4)'; g.lineWidth = 3; g.stroke(); } check(X + 26, y - 16, 22, p, '#fff', 5); g.restore(); txt(s, X + 70, y, 46, { w: p > 0 ? 600 : 500, a: ia * (p > 0 ? 1 : .5) }); });
  g.restore();
}
async function sDeliver(t, a) {
  const t0 = b(60), u = t - t0; g.save(); g.globalAlpha = a; title('DELIVERED', 1, t0, t);
  const rows = [['Episode_04_final.mp4', 'lcF', 52, 0], ['Episode_04_vertical.mp4', 'editF', 8, 1]];
  for (const [name, seq, fi, k] of rows) { const p = eo((u - .25 - k * .48) / .45); if (p <= 0) continue; const y = 176 + k * 232, x = 720 + (1 - p) * 60; g.save(); g.globalAlpha = a * p; g.fillStyle = 'rgba(242,236,224,.06)'; rr(x, y, 1080, 204, 20); g.fill(); g.strokeStyle = 'rgba(242,236,224,.12)'; g.lineWidth = 1.5; g.stroke();
    const m = await im(seq, fi + u * 12); g.save(); if (k === 0) { rr(x + 20, y + 20, 292, 164, 12); g.clip(); g.drawImage(m, x + 20, y + 20, 292, 164); } else { rr(x + 120, y + 20, 92, 164, 12); g.clip(); g.drawImage(m, 330, 0, 304, 540, x + 120, y + 20, 92, 164); } g.restore();
    txt(name, x + 344, y + 96, 44, { w: 600 }); txt(k ? 'Vertical cut' : 'Full edit', x + 344, y + 146, 30, { w: 400, a: .55 });
    const cp = cl((u - .6 - k * .48) / .3); g.fillStyle = RED; g.beginPath(); g.arc(x + 1020, y + 102, 26 * back(cp), 0, 7); if (cp > 0) g.fill(); check(x + 1020, y + 102, 22, cp, '#fff', 5); g.restore(); }
  pill('SENT TO YOU', 1260, 716, 46, cl((t - b(63)) / .35)); g.restore();
  const fu = (t - b(63) - .1) / .7; if (fu > 0 && fu < 1) { const tx = LP.x + 300, ty = LP.y + 327 + 372; for (let i = 0; i < 14; i++) { const uu = fu - i * .018; if (uu <= 0) continue; const e = eio(uu), x = lerp(1260, tx, e), y = lerp(716, ty, e) - Math.sin(Math.PI * e) * 190; g.fillStyle = i ? `rgba(227,23,55,${.5 * (1 - i / 14)})` : '#fff'; g.beginPath(); g.arc(x, y, i ? 12 * (1 - i / 14) : 10, 0, 7); g.fill(); } }
}
// ---------- end card ----------
function endCard(t) {
  const t0 = b(73), u = t - t0, a = eio(u / .5); if (a <= 0) return; g.save(); g.globalAlpha = a; g.fillStyle = CH; g.fillRect(0, 0, W, H);
  const c2 = '#f0a070', gl = g.createLinearGradient(0, 560, 0, H); gl.addColorStop(0, 'rgba(17,16,19,0)'); gl.addColorStop(1, c2); g.globalAlpha = a * .5; g.fillStyle = gl; g.fillRect(0, 560, W, 520);
  const sx = 960, sy = 1170 - u * 34, rg = g.createRadialGradient(sx, sy, 0, sx, sy, 760); rg.addColorStop(0, 'rgba(255,190,120,.55)'); rg.addColorStop(.35, 'rgba(227,23,55,.16)'); rg.addColorStop(1, 'rgba(227,23,55,0)'); g.globalAlpha = a; g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const cx = 960, cy = 232, r = 104, pa = eo((u - .15) / .5); g.save(); g.globalAlpha = a * pa; g.strokeStyle = 'rgba(242,236,224,.14)'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.strokeStyle = RED; g.lineCap = 'round'; g.shadowColor = 'rgba(227,23,55,.8)'; g.shadowBlur = 18; const fr = cl((u - .2) / 4.6); g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.pow(1 - fr, 2.2))); g.stroke(); g.restore();
  const ps = 104 * (.8 + .2 * back(cl((u - .15) / .5))); pmark(cx - ps / 2, cy - ps / 2, ps, '#fff', pa);
  const l1 = eo((u - .4) / .5); txt('Send it raw. Get it back finished.', 960, 478 + (1 - l1) * 16, 62, { w: 500, a: l1, al: 'center' });
  const us = (t - C.CAPS[C.CAPS.length - 1][0]), l2 = eo(us / .45); if (us > 0) { const s = 'powerstudios.online', wd = tw(s, 122, 700, -.01); txt(s, 960, 660 + (1 - l2) * 18, 122, { w: 700, a: l2, al: 'center', col: '#fff', tr: -.01 }); g.fillStyle = RED; rr(960 - wd / 2, 692, wd * eo((us - .15) / .7), 8, 4); g.fill(); }
  const l3 = eo((us - .95) / .5); txt('First edit in 24 hours. Unlimited revisions.', 960, 800 + (1 - l3) * 12, 46, { w: 500, a: l3 * .85, al: 'center' });
  g.restore();
}
function post(n, t) {
  const v = g.createRadialGradient(960, 540, 640, 960, 540, 1200); v.addColorStop(0, 'rgba(6,5,6,0)'); v.addColorStop(1, 'rgba(6,5,6,.4)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const gt = grain[n % 4], ox = Math.floor(hash(n * 1.7) * 512), oy = Math.floor(hash(n * 2.9 + 4) * 512); g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .06; for (let y = -oy; y < H; y += 512) for (let x = -ox; x < W; x += 512) g.drawImage(gt, x, y); g.restore();
  const f = Math.min(sm(t / .4), sm((C.D - t) / .4)); if (f < 1) { g.fillStyle = `rgba(8,7,8,${1 - f})`; g.fillRect(0, 0, W, H); }
}
// ---------- the film ----------
const STG = [[0, sPortal], [b(13), sHook], [b(21), sPauses], [b(29), sFinish], [b(41), sMotion], [b(50), sReview], [b(60), sDeliver], [b(68), (t, a) => sPortal(t, a, true)]];
async function frame(t, q = .93) {
  const n = Math.round(t * 30); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = CH; g.fillRect(0, 0, W, H);
  const bgl = g.createRadialGradient(400, 300, 0, 400, 300, 1500); bgl.addColorStop(0, 'rgba(70,48,40,.35)'); bgl.addColorStop(1, 'rgba(17,16,19,0)'); g.fillStyle = bgl; g.fillRect(0, 0, W, H);
  if (t < b(73) + .55) {
    const hv = hourAt(t), h = t < C.HOURS[0][0] ? (t - C.HOURS[0][0]) * .1 : hv >= 24 ? 24 + (t - C.HOURS[6][0]) * .1 : hv;
    await client(t, h);
    for (let i = 0; i < STG.length; i++) { const s = STG[i][0], e = i + 1 < STG.length ? STG[i + 1][0] : 99; if (t < s - 1e-4 || t >= e - 1e-4) continue;
      if (SUI[i] && t < s + SUD - 1e-4) await suite(i, t, s); else { panel(); await STG[i][1](t, i && !SUI[i] ? lerp(.45, 1, sm((t - s) / .16)) : SUI[i] ? lerp(.5, 1, sm((t - s - SUD) / .14)) : 1); } }
    dial(t); subs(t);
  }
  endCard(t); post(n, t); return out.toDataURL('image/jpeg', q);
}
window.boot = boot; window.frame = frame;
