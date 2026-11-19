// POWER-FIVE / sunday "TAKE YOUR SUNDAY BACK". Every frame is a pure function of film time. 2D canvas, 1920x1080, 30 fps. All illustration is drawn here: flat shapes, soft light, grain.
const W = 1920, H = 1080;
const INK = '#2B2A4C', CREAM = '#F6EBDA', CORAL = '#E8674A', MUST = '#F2B441', SAGE = '#8DB48E', TEAL = '#3F8E8C', PLUM = '#5A3E6B', RED = '#E31737';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = u => { u = cl(u); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let C, out, g, grain = [], cache = new Map(), NFR, VA, VB, va, vb;
const im = (seq, i) => { i = cl(Math.floor(i), 0, NFR[seq] - 1); const k = seq + i; let p = cache.get(k); if (!p) { p = new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = rej; m.src = `frames/${seq}/${String(i).padStart(4, '0')}.jpg`; }); cache.set(k, p); if (cache.size > 80) cache.delete(cache.keys().next().value); } return p; };
const VW = 340, VH = 440, GAP = 24, X0 = 62, Y0 = 300, SS = 1.5;
async function boot() {
  C = await (await fetch('cues.json')).json(); NFR = C.NFR;
  for (const w of [300, 400, 500, 600, 700, 800]) await document.fonts.load(`${w} 30px Mont`);
  out = document.getElementById('c'); g = out.getContext('2d'); VA = cv(VW * SS, VH * SS); va = VA.getContext('2d'); VB = cv(VW * SS, VH * SS); vb = VB.getContext('2d');
  for (let k = 0; k < 4; k++) { const c = cv(512, 512), x = c.getContext('2d'), id = x.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + ((hash(i * .37 + k * 91.7) + hash(i * 1.13 + k * 17.3) + hash(i * 2.71 + k * 5.1)) / 3 - .5) * 420; id.data[i * 4] = v * 1.02; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v * .96; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); grain.push(c); }
}
// ---------- drawing kit (any context) ----------
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, c, u) => { const A = rgb(a), B = rgb(c); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], cl(u))).toString(16).padStart(2, '0')).join(''); };
const rgba = (h, a) => { const A = rgb(h); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; };
const R = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
const E = (c, x, y, rx, ry, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fillStyle = f; c.fill(); };
const LG = (c, x0, y0, x1, y1, ...s) => { const q = c.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
const RG = (c, x, y, r, ...s) => { const q = c.createRadialGradient(x, y, 0, x, y, r); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
const LN = (c, pts, col, lw) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
function txt(s, x, y, size, { w = 500, col = INK, a = 1, al = 'left', tr = 0, c = g } = {}) { if (a <= 0) return 0; c.save(); c.globalAlpha *= cl(a); c.font = `${w} ${size}px Mont`; c.letterSpacing = `${size * tr}px`; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillStyle = col; c.fillText(s, x + (al === 'center' ? size * tr / 2 : 0), y); const m = c.measureText(s).width; c.restore(); return m; }
function tw(s, size, w = 500, tr = 0) { g.save(); g.font = `${w} ${size}px Mont`; g.letterSpacing = `${size * tr}px`; const m = g.measureText(s).width; g.restore(); return m; }
function pmark(c, x, y, s, col = '#fff', a = 1) { if (a <= 0) return; c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(s / 100, s / 100); c.fillStyle = col; c.fill(PM, 'evenodd'); c.fillStyle = RED; c.beginPath(); c.arc(82, 82, 9, 0, 7); c.fill(); c.restore(); }
function person(c, x, y, s, top, skin = '#E9B38E', hair = '#3A2A3A', o = {}) {     // a faceless friend, seen from the front
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(o.lean || 0);
  c.beginPath(); c.moveTo(-27, 62); c.quadraticCurveTo(-30, 8, 0, 6); c.quadraticCurveTo(30, 8, 27, 62); c.closePath(); c.fillStyle = top; c.fill();
  R(c, -5, -4, 10, 14, 4, skin); c.save(); c.rotate(o.tilt || 0); E(c, 0, -14, 14, 15, skin); c.beginPath(); c.arc(0, -17, 15, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(10, -14, 0, -20); c.quadraticCurveTo(-10, -14, -15, -16); c.fillStyle = hair; c.fill(); if (o.bun) E(c, 0, -33, 7, 6, hair); c.restore(); c.restore();
}
function cloud(c, x, y, s, col) { for (const [dx, dy, r] of [[0, 0, 16], [18, -8, 20], [40, 0, 17], [20, 6, 18], [-14, 5, 11], [56, 5, 11]]) E(c, x + dx * s, y + dy * s, r * s * 1.2, r * s * .75, col); }
function steam(c, x, y, t, col = 'rgba(255,255,255,.85)') { for (let i = 0; i < 2; i++) { c.beginPath(); for (let k = 0; k <= 10; k++) { const yy = y - k * 4.4, xx = x + i * 9 - 4 + Math.sin(k * .8 + t * 3 + i * 2) * 4 * (k / 10); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round'; c.stroke(); } }
function tree(c, x, y, h, t, a = '#4F9A77', b2 = '#6DB58A') { const sw = Math.sin(t * 1.4 + x) * 3; R(c, x - 5, y - h, 10, h, 4, '#8A5A3C'); E(c, x + sw, y - h - 10, 30, 34, a); E(c, x - 16 + sw * .7, y - h + 8, 20, 22, b2); E(c, x + 18 + sw * 1.2, y - h + 4, 18, 20, b2); }
// ---------- the five vignettes of a good Sunday (340 x 440 each) ----------
function v0(c, t) {                                                     // slow breakfast
  c.fillStyle = LG(c, 0, 0, 0, VH, '#FDE9C4', '#F7CB93'); c.fillRect(0, 0, VW, VH);
  c.save(); c.beginPath(); c.roundRect(186, 44, 124, 170, [62, 62, 8, 8]); c.fillStyle = LG(c, 0, 44, 0, 214, '#FFF6DC', '#FFE1A6'); c.fill(); c.clip(); c.save(); c.translate(248, 150); c.rotate(t * .25); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillStyle = 'rgba(249,182,74,.35)'; c.beginPath(); c.moveTo(-9, -40); c.lineTo(9, -40); c.lineTo(3, -130 - 10 * Math.sin(t * 2 + i)); c.lineTo(-3, -130 - 10 * Math.sin(t * 2 + i)); c.fill(); } c.restore(); E(c, 248, 150, 34, 34, '#F9B64A'); c.restore();
  c.beginPath(); c.roundRect(186, 44, 124, 170, [62, 62, 8, 8]); c.strokeStyle = '#E3A363'; c.lineWidth = 7; c.stroke(); LN(c, [[248, 44], [248, 214]], '#E3A363', 5); R(c, 174, 212, 148, 12, 5, '#E3A363');
  c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = 'rgba(255,225,150,.3)'; c.beginPath(); c.moveTo(186, 214); c.lineTo(310, 214); c.lineTo(230, 440); c.lineTo(30, 440); c.fill(); c.restore();
  LN(c, [[82, 0], [82, 62]], INK, 3); c.beginPath(); c.moveTo(56, 92); c.quadraticCurveTo(82, 40, 108, 92); c.closePath(); c.fillStyle = CORAL; c.fill(); E(c, 82, 93, 14, 5, '#FFE6A8');
  const sip = Math.pow(Math.max(0, Math.sin(t * 1.3)), 6);
  person(c, 96, 248, 1.55, TEAL, '#E9B38E', '#3A2A3A', { tilt: -.05 - sip * .12 });
  E(c, 176, 372, 182, 50, '#B9653F'); E(c, 176, 362, 182, 50, '#D58B5E'); E(c, 176, 362, 150, 36, '#E19A6C');
  E(c, 196, 360, 46, 13, '#FFF8EA'); c.beginPath(); c.arc(196, 362, 15, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = '#E0A04A'; c.lineWidth = 11; c.lineCap = 'round'; c.stroke();
  const my = 318 - sip * 44, mx = 134 - sip * 14; LN(c, [[118, 300], [mx - 6, my + 12]], TEAL, 17); R(c, mx - 13, my - 6, 26, 26, 6, '#FFF8EA'); c.beginPath(); c.arc(mx + 14, my + 7, 7, -1.3, 1.3); c.strokeStyle = '#FFF8EA'; c.lineWidth = 4; c.stroke(); if (sip < .2) steam(c, mx, my - 10, t);
  R(c, 262, 330, 22, 30, 6, '#7FB5B5'); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * .4 + Math.sin(t * 1.6 + i) * .06; LN(c, [[273, 332], [273 + Math.cos(a) * 44, 332 + Math.sin(a) * 44]], '#5A9A6E', 3); E(c, 273 + Math.cos(a) * 48, 332 + Math.sin(a) * 48, 8, 8, i === 1 ? MUST : CORAL); }
}
function v1(c, t) {                                                     // a walk
  c.fillStyle = LG(c, 0, 0, 0, VH, '#B9E1E8', '#EAF5DC'); c.fillRect(0, 0, VW, VH); E(c, 276, 74, 60, 60, 'rgba(255,240,180,.5)'); E(c, 276, 74, 26, 26, '#FBD26A');
  cloud(c, ((t * 9 + 40) % 460) - 80, 96, 1.1, '#fff'); cloud(c, ((t * 6 + 260) % 460) - 80, 150, .8, 'rgba(255,255,255,.85)');
  for (let i = 0; i < 3; i++) { const bx = ((t * 26 + i * 130) % 420) - 40, by = 60 + i * 26 + Math.sin(t * 2 + i) * 6, f = Math.sin(t * 9 + i * 2) * 5; LN(c, [[bx - 9, by - f], [bx, by + 2], [bx + 9, by - f]], INK, 2.5); }
  const hill = (y0, amp, sd, col) => { c.beginPath(); c.moveTo(0, VH); for (let x = 0; x <= VW; x += 10) c.lineTo(x, y0 + Math.sin(x * .012 + sd) * amp + Math.sin(x * .03 + sd * 2) * amp * .3); c.lineTo(VW, VH); c.fillStyle = col; c.fill(); };
  hill(250, 26, 1.0, '#A9D3A2'); tree(c, 60, 262, 60, t); tree(c, 268, 250, 78, t + 2); hill(318, 18, 3.2, '#84B98C');
  c.beginPath(); c.moveTo(120, 440); c.bezierCurveTo(150, 390, 250, 380, 216, 340); c.bezierCurveTo(200, 322, 240, 312, 262, 306); c.lineTo(276, 310); c.bezierCurveTo(250, 322, 240, 330, 262, 350); c.bezierCurveTo(310, 392, 240, 400, 230, 440); c.fillStyle = '#F8EBCB'; c.fill();
  for (let i = 0; i < 9; i++) { const fx = 14 + hash(i * 3.3) * 312, fy = 350 + hash(i * 7.1) * 80; if (fx > 110 && fx < 300) continue; LN(c, [[fx, fy], [fx, fy - 10]], '#5A9A6E', 2); E(c, fx + Math.sin(t * 2 + i) * 1.5, fy - 12, 4.5, 4.5, [CORAL, MUST, '#fff'][i % 3]); }
  const px = 168, py = 352 + Math.abs(Math.sin(t * 6)) * -3, sw = Math.sin(t * 6);
  LN(c, [[px - 4, py], [px - 4 + sw * 13, py + 40]], INK, 8); LN(c, [[px + 4, py], [px + 4 - sw * 13, py + 40]], INK, 8);
  R(c, px - 15, py - 48, 30, 54, 13, CORAL); LN(c, [[px - 10, py - 38], [px - 12 - sw * 12, py - 8]], '#D2573C', 8); E(c, px, py - 62, 13, 14, '#E9B38E'); c.beginPath(); c.arc(px, py - 65, 14, Math.PI, 0); c.fillStyle = '#7A4A2A'; c.fill(); R(c, px - 18, py - 68, 36, 5, 2, MUST); E(c, px, py - 74, 12, 8, MUST);
  const dx = 226, dy = 392 + Math.sin(t * 12) * 1.5; LN(c, [[px + 12, py - 30], [dx - 8, dy - 12]], INK, 1.8); E(c, dx, dy, 19, 11, '#FFF8EA'); E(c, dx + 19, dy - 9, 9, 8, '#FFF8EA'); E(c, dx + 16, dy - 17, 4, 7, '#C9774F', .3); for (const k of [-10, -3, 6, 12]) LN(c, [[dx + k, dy + 6], [dx + k + Math.sin(t * 12 + k) * 4, dy + 18]], '#FFF8EA', 4.5); LN(c, [[dx - 18, dy - 3], [dx - 27, dy - 14 + Math.sin(t * 14) * 5]], '#FFF8EA', 4.5); E(c, dx - 4, dy - 3, 7, 5, '#C9774F');
}
function v2(c, t) {                                                     // lunch with friends
  c.fillStyle = LG(c, 0, 0, 0, VH, '#FBDDBD', '#F2A77F'); c.fillRect(0, 0, VW, VH);
  const sag = x => 34 + 34 * Math.sin(Math.PI * x / VW) + Math.sin(t * 1.3 + x * .02) * 2; c.beginPath(); for (let x = 0; x <= VW; x += 10) x ? c.lineTo(x, sag(x)) : c.moveTo(x, sag(x)); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
  for (let i = 0; i < 9; i++) { const x = 16 + i * 38.5, y = sag(x), r = Math.sin(t * 2 + i) * .12; c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); c.lineTo(0, 28); c.fillStyle = [CORAL, '#FFF8EA', TEAL, MUST][i % 4]; c.fill(); c.restore(); }
  E(c, 170, 150, 150, 110, 'rgba(255,240,200,.35)');
  const ph = k => Math.pow(Math.max(0, Math.sin(t * 2.2 + k * 2.1)), 2), F = [[170, 196, 1.42, TEAL, '#B97A56', '#22203A', 1, { bun: 1 }], [66, 246, 1.5, MUST, '#F3CFAE', '#7A4A2A', 0, {}], [274, 246, 1.5, PLUM, '#E9B38E', '#3A2A3A', 2, {}]];
  for (const [x, y, s, top, sk, hr, k, o] of F) { const l = ph(k); person(c, x, y - l * 5, s, top, sk, hr, { ...o, tilt: (k - 1) * -.1 * l + Math.sin(t * 9 + k) * .03 * l, lean: (k === 0 ? -.2 : k === 2 ? .12 : 0) * l * .3 }); if (l > .25) { c.save(); c.translate(x, y - 50 * s * .62 - l * 5); for (const a of [-2.2, -1.57, -.94]) LN(c, [[Math.cos(a) * 24, Math.sin(a) * 24], [Math.cos(a) * (30 + 8 * l), Math.sin(a) * (30 + 8 * l)]], '#fff', 3.5); c.restore(); } }
  E(c, 170, 366, 172, 60, '#E9DCC4'); E(c, 170, 352, 172, 60, '#FFF8EA'); c.save(); c.beginPath(); c.ellipse(170, 352, 172, 60, 0, 0, 7); c.clip(); for (let i = -4; i < 14; i++) { c.fillStyle = 'rgba(232,103,74,.16)'; c.fillRect(i * 30, 290, 14, 130); } c.restore();
  E(c, 170, 348, 44, 15, '#7FB5B5'); E(c, 170, 344, 36, 10, '#8DB48E'); for (let i = 0; i < 5; i++) E(c, 148 + i * 11, 342 + (i % 2) * 3, 4, 3, i % 2 ? CORAL : MUST);
  for (const [x, y] of [[88, 356], [252, 356], [170, 386]]) { E(c, x, y, 28, 9, '#F2E6D0'); E(c, x, y - 1, 16, 5, [CORAL, MUST, SAGE][(x + y) % 3]); }
  R(c, 212, 300, 13, 42, 5, '#4F9A77'); R(c, 215, 288, 7, 16, 3, '#4F9A77');
  const ck = Math.pow(Math.max(0, Math.sin(t * 2.2 + .8)), 8); for (const [x, d] of [[120, 1], [232, -1]]) { c.save(); c.translate(x + d * ck * 14, 332 - ck * 26); c.rotate(d * ck * .3); c.beginPath(); c.moveTo(-8, -14); c.lineTo(8, -14); c.lineTo(5, 4); c.lineTo(-5, 4); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); R(c, -5, -6, 10, 9, 2, 'rgba(242,180,65,.9)'); c.restore(); }
}
function v3(c, t) {                                                     // a nap in the sun
  c.fillStyle = LG(c, 0, 0, 0, VH, '#FCE3A2', '#F5B862'); c.fillRect(0, 0, VW, VH); c.fillStyle = RG(c, 236, 92, 190, 'rgba(255,250,220,.95)', 'rgba(255,236,170,.5)', 'rgba(255,230,150,0)'); c.fillRect(0, 0, VW, VH); E(c, 236, 92, 44, 44, '#FFF3C4');
  c.fillStyle = LG(c, 0, 350, 0, 440, '#9CC08B', '#7FAE7C'); c.beginPath(); c.moveTo(0, 372); c.quadraticCurveTo(170, 340, 340, 368); c.lineTo(340, 440); c.lineTo(0, 440); c.fill();
  R(c, 22, 120, 16, 270, 6, '#8A5A3C'); R(c, 302, 100, 16, 290, 6, '#8A5A3C'); const sw = Math.sin(t * 1.4) * 3; E(c, 30 + sw, 96, 62, 54, '#5FA07A'); E(c, 8 + sw, 132, 36, 30, '#77B58B'); E(c, 316 - sw, 70, 58, 56, '#5FA07A'); E(c, 334 - sw, 116, 34, 30, '#77B58B');
  const s = Math.sin(t * 1.15) * 9, A = [36, 214], B = [304, 204], M = [170 + s, 318]; c.beginPath(); c.moveTo(...A); c.quadraticCurveTo(M[0], M[1] + 40, ...B); c.quadraticCurveTo(M[0], M[1] - 34, ...A); c.fillStyle = CORAL; c.fill();
  c.save(); c.clip(); for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,248,234,.5)'; c.fillRect(46 + i * 30 + s * .6, 190, 10, 160); } c.restore();
  const hx = 104 + s * .7, hy = 258; E(c, hx + 78, hy + 10, 64, 20, TEAL, .1); E(c, hx + 150, hy + 4, 14, 8, '#E9B38E', -.3); LN(c, [[hx + 40, hy + 14], [hx + 46, hy + 56 + Math.sin(t * 1.15) * 3]], '#E9B38E', 8); E(c, hx, hy, 16, 16, '#E9B38E'); E(c, hx + 2, hy - 8, 26, 9, MUST, -.2); E(c, hx + 2, hy - 13, 14, 9, MUST, -.2);
  for (let i = 0; i < 3; i++) { const u = (t * .4 + i / 3) % 1; txt('z', hx + 10 + u * 40 + Math.sin(u * 6 + i) * 6, hy - 30 - u * 80, 20 + u * 22, { w: 700, col: '#fff', a: Math.sin(Math.PI * u) * .9, c }); }
  c.save(); c.translate(250, 400); E(c, 0, 0, 30, 15, '#3A2A3A'); E(c, 22, -8, 11, 10, '#3A2A3A'); c.beginPath(); c.moveTo(16, -16); c.lineTo(20, -24); c.lineTo(25, -16); c.moveTo(26, -15); c.lineTo(31, -22); c.lineTo(33, -13); c.fillStyle = '#3A2A3A'; c.fill(); c.beginPath(); c.moveTo(-28, 2); c.quadraticCurveTo(-52, 4, -50, -14 + Math.sin(t * 3) * 7); c.strokeStyle = '#3A2A3A'; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(); c.restore();
  c.save(); c.translate(96, 404); c.beginPath(); c.moveTo(-26, 6); c.lineTo(0, -14); c.lineTo(26, 6); c.lineTo(22, 10); c.lineTo(0, -6); c.lineTo(-22, 10); c.fillStyle = '#FFF8EA'; c.fill(); c.beginPath(); c.moveTo(-26, 6); c.lineTo(0, -14); c.lineTo(0, -8); c.lineTo(-23, 9); c.fillStyle = '#7FB5B5'; c.fill(); c.restore();
  for (let i = 0; i < 2; i++) { const bx = 150 + i * 90 + Math.sin(t * .9 + i * 3) * 30, by = 160 + i * 30 + Math.cos(t * 1.3 + i) * 18, f = Math.abs(Math.sin(t * 10 + i)); E(c, bx - 5 * f, by, 6 * f + 1, 7, '#fff'); E(c, bx + 5 * f, by, 6 * f + 1, 7, '#fff'); }
}
function v4(c, t) {                                                     // a film in the evening
  c.fillStyle = LG(c, 0, 0, 0, VH, '#54457C', '#2F2B55'); c.fillRect(0, 0, VW, VH);
  R(c, 246, 40, 70, 96, [35, 35, 6, 6], '#1F1E42'); for (let i = 0; i < 9; i++) E(c, 254 + hash(i * 3.1) * 54, 50 + hash(i * 5.7) * 70, 1.6, 1.6, `rgba(255,250,220,${.4 + .6 * Math.abs(Math.sin(t * 2 + i))})`); E(c, 284, 78, 13, 13, '#FFF3C4'); E(c, 290, 74, 11, 11, '#1F1E42'); c.beginPath(); c.roundRect(246, 40, 70, 96, [35, 35, 6, 6]); c.strokeStyle = '#7566A6'; c.lineWidth = 5; c.stroke();
  const fl = .82 + .18 * hash(Math.floor(t * 7)), sc = Math.floor(t / 1.6) % 3;
  c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = LG(c, 0, 190, 0, 420, `rgba(255,214,150,${.34 * fl})`, 'rgba(255,214,150,0)'); c.beginPath(); c.moveTo(28, 186); c.lineTo(226, 186); c.lineTo(330, 440); c.lineTo(-40, 440); c.fill(); c.restore();
  R(c, 22, 56, 210, 134, 10, '#1F1E42'); c.save(); c.beginPath(); c.roundRect(28, 62, 198, 122, 6); c.clip(); c.fillStyle = LG(c, 0, 62, 0, 184, ...[['#FFD9A0', '#F28F5B'], ['#BFE3E6', '#F6EBDA'], ['#F9C6B0', '#E8674A']][sc]); c.globalAlpha = fl; c.fillRect(28, 62, 198, 122); c.globalAlpha = 1;
  if (sc === 0) { E(c, 150, 150, 26, 26, '#FFF3C4'); c.beginPath(); c.moveTo(28, 184); c.lineTo(80, 120); c.lineTo(120, 160); c.lineTo(160, 130); c.lineTo(226, 184); c.fillStyle = '#5A3E6B'; c.fill(); } else if (sc === 1) { cloud(c, 60 + (t * 20 % 80), 100, .9, '#fff'); R(c, 28, 150, 198, 40, 0, TEAL); c.beginPath(); c.moveTo(110, 150); c.lineTo(126, 104); c.lineTo(146, 150); c.fillStyle = '#FFF8EA'; c.fill(); } else { E(c, 96, 128, 20, 22, '#3A2A3A'); E(c, 160, 132, 20, 22, '#7A4A2A'); R(c, 70, 150, 54, 40, 14, TEAL); R(c, 134, 154, 54, 40, 14, MUST); }
  c.restore();
  LN(c, [[292, 440], [292, 250]], '#1F1E42', 5); c.beginPath(); c.moveTo(270, 252); c.lineTo(314, 252); c.lineTo(304, 214); c.lineTo(280, 214); c.fillStyle = MUST; c.fill(); c.fillStyle = RG(c, 292, 262, 120, 'rgba(255,214,130,.55)', 'rgba(255,214,130,0)'); c.fillRect(160, 140, 180, 260);
  E(c, 122, 300, 18, 19, '#B97A56'); c.beginPath(); c.arc(122, 297, 19, Math.PI * .95, Math.PI * 2.05); c.fillStyle = '#22203A'; c.fill(); E(c, 122, 276, 8, 7, '#22203A');
  c.save(); c.translate(184, 304); c.rotate(-.22 + Math.sin(t * .8) * .03); E(c, 0, 0, 18, 19, '#E9B38E'); c.beginPath(); c.arc(0, -3, 19, Math.PI * .95, Math.PI * 2.05); c.fillStyle = '#7A4A2A'; c.fill(); c.restore();
  R(c, 26, 316, 258, 150, 34, '#C9523C'); R(c, 40, 306, 230, 60, 28, CORAL); R(c, 8, 340, 50, 120, 22, '#D95D44'); R(c, 252, 340, 50, 120, 22, '#D95D44');
  c.save(); c.translate(152, 330); c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.lineTo(16, 30); c.lineTo(-16, 30); c.fillStyle = '#FFF8EA'; c.fill(); for (let i = -1; i <= 1; i++) { c.fillStyle = RED; c.globalAlpha = .7; c.fillRect(i * 12 - 3, 0, 6, 30); c.globalAlpha = 1; } for (let i = 0; i < 7; i++) E(c, -18 + i * 6, -3 - (i % 2) * 5 - (i === 3 ? Math.max(0, Math.sin(t * 3)) * 14 : 0), 6, 6, '#FFF3C4'); c.restore();
}
const VS = [v0, v1, v2, v3, v4];
// ---------- the desk (1920 x 1080 scene; the small versions are a crop of it) ----------
function desk(c, t, o) {
  const { wm = 0, up = 0, sky = null, glow = [0, 0, 0], slot = 0, drag = -1, full = 1 } = o, K = (a, b2) => mix(a, b2, wm);
  c.fillStyle = LG(c, 0, 0, 0, 1080, K('#26334F', '#6B4A55'), K('#18213A', '#3B2A3F')); c.fillRect(0, 0, W, H); c.fillStyle = K('#131B30', '#2C1F33'); c.fillRect(0, 880, W, 200); c.fillStyle = K('#2A3A5C', '#7A5560'); c.fillRect(0, 872, W, 10);
  // window
  const wx = 1010, wy = 150, ww = 230, wh = 250; R(c, wx, wy, ww, wh, 14, sky ? sky[0] : '#0F1530'); if (sky) { c.fillStyle = LG(c, 0, wy, 0, wy + wh, sky[0], sky[1]); c.fillRect(wx + 4, wy + 4, ww - 8, wh - 8); if (sky[2]) E(c, wx + sky[2][0], wy + sky[2][1], 26, 26, sky[2][2]); } else { for (let i = 0; i < 12; i++) E(c, wx + 16 + hash(i * 3.1) * (ww - 32), wy + 16 + hash(i * 5.7) * (wh - 60), 2.2, 2.2, `rgba(220,230,255,${.3 + .5 * Math.abs(Math.sin(t * 2 + i))})`); E(c, wx + 160, wy + 80, 24, 24, '#DCE4F5'); E(c, wx + 171, wy + 73, 20, 20, '#0F1530'); }
  c.beginPath(); c.roundRect(wx, wy, ww, wh, 14); c.strokeStyle = K('#3B4D74', '#9A6F72'); c.lineWidth = 12; c.stroke(); LN(c, [[wx + ww / 2, wy], [wx + ww / 2, wy + wh]], K('#3B4D74', '#9A6F72'), 8);
  // the things you love making, on the shelf behind you
  if (full) { R(c, 150, 420, 520, 16, 6, K('#33456B', '#8A5F62'));
    const gl = (x, y, a) => { if (a > 0) { c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = RG(c, x, y, 190, `rgba(255,196,110,${.6 * a})`, `rgba(255,170,90,${.2 * a})`, 'rgba(255,170,90,0)'); c.fillRect(x - 200, y - 200, 400, 400); c.restore(); } };
    const pc = (cold, warm, a) => mix(mix(cold, '#26334F', .35), warm, Math.max(a, wm * .8));
    gl(240, 350, glow[0]); gl(410, 330, glow[1]); gl(570, 370, glow[2]);
    let a = glow[0], bob = Math.sin(t * 2) * 3 * a; R(c, 180, 330 - bob, 120, 86, 14, pc('#4A5E88', '#E8674A', a)); R(c, 200, 314 - bob, 44, 22, 6, pc('#4A5E88', '#C9523C', a)); E(c, 240, 374 - bob, 30, 30, pc('#2E3F63', '#2B2A4C', a)); E(c, 240, 374 - bob, 19, 19, pc('#5C74A6', '#F6EBDA', a)); E(c, 240, 374 - bob, 9, 9, pc('#2E3F63', '#2B2A4C', a)); E(c, 284, 344 - bob, 6, 6, pc('#5C74A6', '#F2B441', a));
    a = glow[1]; bob = Math.sin(t * 2 + 1) * 3 * a; LN(c, [[410, 418], [410, 340 - bob]], pc('#4A5E88', '#2B2A4C', a), 7); R(c, 380, 410, 60, 10, 5, pc('#4A5E88', '#2B2A4C', a)); R(c, 388, 250 - bob, 44, 84, 22, pc('#5C74A6', '#F2B441', a)); for (let i = 0; i < 4; i++) c.fillStyle = pc('#3B4D74', '#C98A20', a), c.fillRect(392, 266 + i * 14 - bob, 36, 4); c.beginPath(); c.arc(410, 312 - bob, 34, .15, Math.PI - .15); c.strokeStyle = pc('#4A5E88', '#2B2A4C', a); c.lineWidth = 6; c.stroke();
    a = glow[2]; bob = Math.sin(t * 2 + 2) * 3 * a; c.save(); c.translate(570, 388 - bob); c.rotate(-.08); R(c, -52, -34, 104, 66, 8, pc('#5C74A6', '#F6EBDA', a)); R(c, -52, -34, 16, 66, 4, pc('#3B4D74', '#3F8E8C', a)); for (let i = 0; i < 3; i++) LN(c, [[-22, -16 + i * 14], [34 - i * 12, -16 + i * 14]], pc('#3B4D74', '#2B2A4C', a), 3.5); if (a > .3) { E(c, 30, 12, 9, 9, MUST); LN(c, [[30, 22], [30, 26]], MUST, 4); } c.restore(); LN(c, [[610, 410], [652, 366 - bob]], pc('#4A5E88', '#E8674A', a), 7); }
  // chair
  R(c, 742, 520, 26, 300, 12, K('#1C2740', '#4A3040')); R(c, 742, 760, 220, 28, 12, K('#1C2740', '#4A3040')); LN(c, [[850, 788], [850, 880]], K('#1C2740', '#4A3040'), 12); LN(c, [[780, 880], [920, 880]], K('#1C2740', '#4A3040'), 12);
  // monitor glow
  const mc = wm > .5 ? '255,200,130' : '150,200,255', ma = .5 + .06 * Math.sin(t * 7); c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = RG(c, 1150, 560, 620, `rgba(${mc},${ma})`, `rgba(${mc},${ma * .3})`, `rgba(${mc},0)`); c.fillRect(400, 0, 1300, 1080); c.restore();
  // desk, monitor
  R(c, 900, 700, 520, 24, 8, K('#3B4D74', '#B07A5C')); R(c, 930, 724, 18, 156, 4, K('#2A3A5C', '#8A5F4A')); R(c, 1372, 724, 18, 156, 4, K('#2A3A5C', '#8A5F4A'));
  R(c, 1250, 640, 22, 62, 4, K('#1C2740', '#3B2A3F')); R(c, 1200, 692, 122, 12, 6, K('#1C2740', '#3B2A3F'));
  c.save(); c.translate(1262, 545); c.transform(1, -.06, 0, 1, 0, 0); R(c, -150, -110, 300, 210, 16, K('#141C30', '#2B2030')); const scr = LG(c, 0, -100, 0, 90, K('#BFDcFF'.toUpperCase(), '#FFE3B0'), K('#7FB2F5', '#FFC078')); R(c, -138, -98, 276, 186, 8, scr);
  if (wm < .5) { for (let L = 0; L < 4; L++) for (let k = 0; k < 5; k++) { const x = -126 + ((k * 61 + L * 23) % 250), w = 22 + hash(k * 3 + L) * 34; if (x + w > 130) continue; R(c, x, 4 + L * 20, w, 14, 3, ['#3F6FC0', '#5C8AD6', '#2E4F96', '#7FA4E6'][(k + L) % 4]); } R(c, -126, -88, 150, 80, 4, '#2E4F96'); const ph = -126 + ((t * 40) % 250); c.fillStyle = '#fff'; c.fillRect(ph, -4, 3, 90); } else { pmark(c, -44, -70, 88, '#fff'); c.fillStyle = 'rgba(43,42,76,.25)'; R(c, -70, 44, 140, 12, 6, 'rgba(255,255,255,.6)'); R(c, -70, 44, 140 * cl((wm - .5) * 2), 12, 6, RED); }
  c.restore();
  R(c, 1010, 684, 150, 14, 6, K('#22304D', '#5A3E4B')); R(c, 1326, 660, 34, 40, 8, K('#5C74A6', '#F6EBDA'));
  // figure: hunched over the timeline, then looking up
  const hip = [850, 762], sh = [lerp(930, 880, up), lerp(560, 530, up)], hd = [lerp(992, 912, up), lerp(506, 444, up)], top = K('#4A5E88', '#3F8E8C'), skin = K('#8FA3C6', '#E9B38E'), hair = K('#1B2338', '#3A2A3A');
  LN(c, [[hip[0] + 10, hip[1]], [980, 772], [966, 868]], K('#22304D', '#2B2A4C'), 40); R(c, 944, 856, 74, 26, 12, K('#141C30', '#F6EBDA'));
  c.beginPath(); c.moveTo(hip[0] - 34, hip[1] + 6); c.quadraticCurveTo(lerp(800, 812, up), lerp(600, 580, up), sh[0] - 34, sh[1] + 4); c.quadraticCurveTo(sh[0], sh[1] - 34, sh[0] + 36, sh[1] + 14); c.quadraticCurveTo(lerp(930, 916, up), 680, hip[0] + 56, hip[1] + 6); c.closePath(); c.fillStyle = top; c.fill();
  const tap = Math.sin(t * 13) * 4 * (1 - up) * (1 - wm), hand = drag >= 0 ? [lerp(1085, 1180, Math.sin(Math.PI * cl(drag)) * 1), lerp(680, 600, Math.sin(Math.PI * cl(drag)))] : [lerp(1085, 1040, up), lerp(676 + tap, 690, up)]; LN(c, [[sh[0] + 8, sh[1] + 30], [lerp(990, 960, up), 664], hand], top, 34); E(c, hand[0] + 8, hand[1], 17, 14, skin);
  LN(c, [sh, [lerp(sh[0], hd[0], .5), lerp(sh[1], hd[1], .5)]], skin, 26); c.save(); c.translate(hd[0], hd[1]); c.rotate(lerp(.5, -.32, up)); E(c, 0, 0, 44, 47, skin); c.beginPath(); c.arc(0, -8, 47, Math.PI * .96, Math.PI * 2.04); c.quadraticCurveTo(30, -4, 0, -22); c.quadraticCurveTo(-34, -6, -47, -4); c.fillStyle = hair; c.fill(); c.restore();
  // rim light from the screen on the figure
  c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = RG(c, hd[0] + 40, hd[1], 120, `rgba(${mc},.35)`, `rgba(${mc},0)`); c.fillRect(hd[0] - 100, hd[1] - 130, 260, 260); c.restore();
  // the slot
  if (slot > 0) { c.save(); c.globalAlpha = slot; const sx = 1560, sy = 400, pu = drag >= 1 ? 1 : 0; c.fillStyle = RG(c, sx + 130, sy + 140, 330, `rgba(255,190,120,${.25 + .3 * wm})`, 'rgba(255,190,120,0)'); c.fillRect(sx - 200, sy - 200, 660, 680); R(c, sx, sy, 260, 280, 30, pu ? '#F6EBDA' : 'rgba(246,235,218,.1)'); c.setLineDash([16, 12]); c.lineDashOffset = -t * 24; c.beginPath(); c.roundRect(sx, sy, 260, 280, 30); c.strokeStyle = pu ? RED : CREAM; c.lineWidth = 5; c.stroke(); c.setLineDash([]); pmark(c, sx + 75, sy + 60, 110, pu ? '#0B0B0D' : CREAM); txt(pu ? 'SENT' : 'SEND', sx + 130, sy + 240, 44, { w: 700, col: pu ? '#0B0B0D' : CREAM, al: 'center', tr: .16, c }); c.restore(); }
  if (drag >= 0 && drag < 1) { const e = eio(drag), fx = lerp(1262, 1690, e), fy = lerp(540, 500, e) - Math.sin(Math.PI * e) * 110; c.save(); c.translate(fx, fy); c.rotate(Math.sin(Math.PI * e) * .12); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 24; R(c, -52, -38, 104, 76, 10, '#F6EBDA'); c.shadowBlur = 0; c.beginPath(); c.moveTo(-12, -16); c.lineTo(18, 0); c.lineTo(-12, 16); c.fillStyle = CORAL; c.fill(); c.restore(); }
}
const SKY5 = [['#C9B48C', '#D9C7A6', [60, 150, '#E8DCC0']], ['#9FB3C4', '#C3CFD6', [120, 70, '#E6E6DC']], ['#A7B6C6', '#CBD2D6', [170, 50, '#E6E6DC']], ['#B9A98E', '#C9B79C', [60, 170, '#DCCFB4']], null];
function deskV(c, t, i) { c.save(); c.scale(VW / 700, VW / 700); c.translate(-690, -70); desk(c, t + i * 1.7, { sky: SKY5[i], full: 0 }); c.restore(); }
// ---------- the ribbon ----------
function vignette(t, i, x, y, k, cold, warmBack, sat = 1) {            // one card: warm scene, the desk painted over it from the left, colour returning from the left
  va.setTransform(SS, 0, 0, SS, 0, 0); va.clearRect(0, 0, VW, VH); const useWarm = cold < 1 || warmBack > 0, useCold = cold > 0 && warmBack < 1;
  if (useWarm) VS[i](va, t + i * .7); if (useCold) { vb.setTransform(SS, 0, 0, SS, 0, 0); deskV(vb, t, i); }
  g.save(); g.translate(x + VW / 2, y + VH / 2); g.scale(k, k); g.translate(-VW / 2, -VH / 2); g.shadowColor = 'rgba(43,42,76,.28)'; g.shadowBlur = 36; g.shadowOffsetY = 16; g.beginPath(); g.roundRect(0, 0, VW, VH, 30); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent'; g.clip();
  if (useWarm) { if (sat < 1) g.filter = `saturate(${sat}) brightness(${lerp(.8, 1, sat)})`; g.drawImage(VA, 0, 0, VW, VH); g.filter = 'none'; }
  if (useCold) { const x0 = warmBack > 0 ? warmBack * VW : 0, x1 = warmBack > 0 ? VW : cold * VW; g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, VH); g.clip(); g.drawImage(VB, 0, 0, VW, VH); g.restore(); const ex = warmBack > 0 ? x0 : x1; if (ex > 1 && ex < VW - 1) { g.fillStyle = warmBack > 0 ? 'rgba(255,240,200,.95)' : 'rgba(170,210,255,.95)'; g.fillRect(ex - 2, 0, 4, VH); g.fillStyle = LG(g, ex - 60, 0, ex + 60, 0, 'rgba(255,255,255,0)', warmBack > 0 ? 'rgba(255,230,170,.35)' : 'rgba(150,200,255,.3)', 'rgba(255,255,255,0)'); g.fillRect(ex - 60, 0, 120, VH); } }
  g.restore();
}
const VX = i => X0 + i * (VW + GAP);
function sunArc(t, p, warm, a) {
  if (a <= 0) return; g.save(); g.globalAlpha = a; const X = u => lerp(150, 1770, u), Y = u => 262 - Math.sin(Math.PI * u) * 170; g.setLineDash([3, 16]); g.lineCap = 'round'; g.strokeStyle = mix('#7F93B8', '#E3B27A', warm); g.lineWidth = 4; g.beginPath(); for (let u = 0; u <= 1.001; u += .02) u ? g.lineTo(X(u), Y(u)) : g.moveTo(X(u), Y(u)); g.stroke(); g.setLineDash([]);
  const sx = X(p), sy = Y(p), col = mix('#C5D2EA', mix('#F9B64A', '#F2854A', Math.pow(Math.abs(p - .5) * 2, 2)), warm); g.fillStyle = RG(g, sx, sy, 150, rgba(warm > .5 ? '#FFD27A' : '#C5D2EA', .5 * (.4 + .6 * warm)), rgba('#FFD27A', 0)); g.fillRect(sx - 150, sy - 150, 300, 300);
  g.save(); g.translate(sx, sy); g.rotate(t * .3); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); R(g, -3, -62 - 5 * Math.sin(t * 3 + i), 6, 16, 3, col); } g.restore(); E(g, sx, sy, 34, 34, col); g.restore();
}
function editTimeline(t, px, a) {                                       // the cold editing timeline that creeps in under the day
  if (a <= 0) return; g.save(); g.globalAlpha = a; const y = 840; R(g, 40, y, 1840, 126, 18, 'rgba(20,28,48,.9)'); g.save(); g.beginPath(); g.rect(40, y, Math.max(0, px - 40), 126); g.clip();
  for (let L = 0; L < 3; L++) { let x = 56; for (let k = 0; x < 1870; k++) { const w = 60 + hash(k * 7.3 + L * 3.1) * 150; R(g, x, y + 12 + L * 36, w - 6, 30, 6, ['#3F6FC0', '#2E4F96', '#5C8AD6'][(k + L) % 3]); g.fillStyle = 'rgba(255,255,255,.28)'; for (let q = 6; q < w - 12; q += 6) g.fillRect(x + q, y + 27 + L * 36 - hash(q + k) * 9, 2.5, hash(q + k) * 18 + 2); x += w; } } g.restore();
  g.fillStyle = '#fff'; g.fillRect(px - 2, y - 8, 4, 142); g.beginPath(); g.moveTo(px - 12, y - 16); g.lineTo(px + 12, y - 16); g.lineTo(px, y + 2); g.fill(); g.restore();
}
function bubble(s, x, y, a, k = 1) { if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(k, k); const w = tw(s, 46, 600) + 64; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24; g.shadowOffsetY = 8; R(g, -w / 2, -44, w, 84, 42, '#EAF1FF'); g.shadowColor = 'transparent'; g.beginPath(); g.moveTo(-30, 36); g.lineTo(-52, 66); g.lineTo(-4, 38); g.fillStyle = '#EAF1FF'; g.fill(); txt(s, 0, 14, 46, { w: 600, col: '#1E2A44', al: 'center' }); g.restore(); }
function subs(t, dark) { for (const [s, x, e] of C.CAPS) { if (t < s || t >= e || x === 'powerstudios.online') continue; const u = t - s, a = sm(u / .12) * sm((e - t) / .12); txt(x, 960, 1032 + (1 - eo(u / .25)) * 8, 52, { w: 600, a, al: 'center', col: dark ? CREAM : INK }); } }
function paper(cold) { g.fillStyle = LG(g, 0, 0, 0, H, mix('#FAF0DE', '#1F2940', cold), mix('#F3E2C8', '#141B2E', cold)); g.fillRect(0, 0, W, H); g.fillStyle = RG(g, 960, 300, 1100, mix('#FFF8E8', '#2C3A5C', cold), rgba('#FFF8E8', 0)); g.globalAlpha = .7; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
const T = { TAKE: 6.4, TAKE_D: 5.2, PULL: 12.6, VID: 14.0, WEEK: 16.0, DESK: 19.0, UP: 20.4, GLOW: 22.0, SLOT: 24.6, DRAG: 25.15, SENT: 26.05, BACK: 27.0, FLOOD: 27.25, CARD: 29.4, END: 32.0 };
async function ribbon(t) {
  const flood = t >= T.BACK, px = lerp(-240, 1900, cl((t - T.TAKE + .6) / (T.TAKE_D + .6))), fx = lerp(30, 1900, eio((t - T.FLOOD) / 3.2)), coldG = flood ? 1 - sm((fx - 30) / 1870) : sm((px - 30) / 1870), LAB = ['breakfast', 'a walk', 'friends', 'a nap', 'a film'];
  paper(coldG * .92); sunArc(t, flood ? cl((t - T.FLOOD) / 4.6) * .82 : cl(t / 5.8) * (t < T.TAKE ? 1 : 1) * .98, 1 - coldG, sm(t / .5));
  for (let i = 0; i < 5; i++) { const x = VX(i), born = cl((t - (.35 + i * .9)) / .6); if (born <= 0) continue; const cold = flood ? 1 : cl((px - x) / VW), wb = flood ? cl((fx - x) / VW) : 0, near = flood ? 1 : 1 - .75 * sm((px - x + 260) / 260), bl = flood ? sm(wb) : 0, k = back(born) * (1 + .045 * bl + .012 * Math.sin(t * 2 + i) * bl);
    const wl = flood ? sm((wb - .45) / .12) : 1 - sm((cold - .45) / .12); txt(LAB[i], x + VW / 2, 808, 44, { w: 600, col: coldG > .5 ? CREAM : INK, a: eo(born) * wl, al: 'center' }); txt('editing', x + VW / 2, 808, 44, { w: 600, col: coldG > .45 ? '#C5D4EE' : '#3B4D74', a: 1 - wl, al: 'center' });
    vignette(t, i, x, Y0 + (1 - eo(born)) * 40 - bl * 14 + Math.sin(t * 1.1 + i * 1.3) * 4 * (1 - cold + bl), k, cold, wb, near); }
  if (!flood) { editTimeline(t, px, sm((t - T.TAKE + .3) / .5)); if (t > T.TAKE && px < 1890) { g.fillStyle = 'rgba(170,210,255,.5)'; g.fillRect(px - 1.5, 250, 3, 590); }
    const bu = t - 8.75; bubble('can’t, editing', VX(2) + 190 + Math.sin(bu * 2) * 10, 250 - eo(bu / 2.2) * 70, sm(bu / .2) * (1 - sm((bu - 1.7) / .5)), back(cl(bu / .35)));
    const xu = t - 11.2; if (xu > 0) { const a = sm(xu / .25); g.save(); g.globalAlpha = a; R(g, 1240, 855, 620, 96, 20, '#101827'); g.strokeStyle = '#5C8AD6'; g.lineWidth = 2; g.beginPath(); g.roundRect(1240, 855, 620, 96, 20); g.stroke(); const pct = Math.min(99, Math.floor(60 + xu * 80)); txt('Exporting... ' + pct + '%', 1270, 907, 44, { w: 600, col: '#EAF1FF' }); R(g, 1270, 923, 560, 10, 5, '#2A3A5C'); R(g, 1270, 923, 560 * pct / 100, 10, 5, '#7FB2F5'); g.restore(); } }
  else { const cu = t - T.CARD; if (cu > 0) { const p = back(cl(cu / .5)), a = cl(cu * 4), m = await (cu < 1.5 ? im('lcF', 12 + cu * 30) : im('lcP', (cu - 1.5) * 30)); g.save(); g.translate(1702, 936); g.scale(p * .88, p * .88); g.globalAlpha = a; g.shadowColor = 'rgba(43,42,76,.35)'; g.shadowBlur = 40; g.shadowOffsetY = 14; R(g, -180, -134, 360, 268, 24, '#fff'); g.shadowColor = 'transparent'; g.save(); g.beginPath(); g.roundRect(-166, -120, 332, 187, 14); g.clip(); g.drawImage(m, -166, -120, 332, 187); g.restore(); E(g, -138, 100, 20, 20, RED); LN(g, [[-147, 100], [-140, 108], [-128, 93]], '#fff', 4.5); txt('Delivered', -106, 116, 44, { w: 700, col: '#0B0B0D' }); g.restore(); } }
}
function calendar(t) {
  const m = eio((t - T.PULL) / .8), wk = t - T.WEEK, up = eio(wk / .6); paper(.92);
  if (m < 1) { g.save(); g.globalAlpha = 1 - sm((m - .5) / .5); for (let i = 0; i < 5; i++) { const x = lerp(VX(i), 430 + i * 212, m), y = lerp(Y0, 470, m), sx = lerp(1, 212 / VW, m), sy = lerp(1, 96 / VH, m); g.save(); g.translate(x, y); g.scale(sx, sy); g.translate(-VX(i), -Y0); vignette(t, i, VX(i), Y0, 1, 1, 0, 1); g.restore(); } g.restore(); }
  const row = (y, a, vid, k) => { if (a <= 0) return; g.save(); g.globalAlpha = a; txt('SUNDAY', 396, y + 64, 46, { w: 700, col: '#A9BEDD', al: 'right', tr: .14 }); g.save(); g.beginPath(); g.roundRect(430, y, 1060, 96, 18); g.fillStyle = '#33456B'; g.fill(); g.clip(); for (let L = 0; L < 2; L++) { let x = 438; for (let q = 0; x < 1490; q++) { const w = 40 + hash(q * 7.3 + L * 3.1 + k) * 120; R(g, x, y + 12 + L * 40, w - 5, 32, 5, ['#4A6396', '#3D5384', '#5A76AE'][(q + L) % 3]); x += w; } } const ph = 430 + ((t * 90 + k * 200) % 1060); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(ph, y, 3, 96); g.restore();
    if (vid > 0) { const s = back(vid); g.save(); g.translate(1596, y + 48); g.scale(s, s); g.fillStyle = RG(g, 0, 0, 130, 'rgba(255,200,120,.5)', 'rgba(255,200,120,0)'); g.fillRect(-130, -130, 260, 260); R(g, -72, -41, 144, 82, 12, CREAM); g.beginPath(); g.moveTo(-12, -18); g.lineTo(20, 0); g.lineTo(-12, 18); g.fillStyle = CORAL; g.fill(); g.restore(); LN(g, [[1496, y + 48], [1516, y + 48]], '#A9BEDD', 4); } g.restore(); };
  const y0 = lerp(470, 150, up); row(y0, sm((m - .5) / .5), cl((t - T.VID) / .45), 0); for (let k = 1; k < 5; k++) { const a = cl((wk - .25 - k * .3) / .4); row(150 + k * 150 - (1 - eo(a)) * 60, a, cl((wk - .5 - k * .3) / .4), k); }
}
function deskScene(t) {
  const u = t - T.DESK, z = lerp(1.07, 1, eo(u / 8)); g.save(); g.translate(960, 540); g.scale(z, z); g.translate(-960, -540);
  desk(g, t, { up: eio((t - T.UP) / .8), glow: [0, 1, 2].map(k => sm((t - T.GLOW - k * .5) / .6)), slot: sm((t - T.SLOT) / .4), drag: t >= T.DRAG ? (t - T.DRAG) / .9 : -1, wm: sm((t - T.SENT) / .7), full: 1 }); g.restore();
}
function endCard(t) {
  const u = t - T.END; g.shadowColor = 'transparent'; g.fillStyle = LG(g, 0, 0, 0, 900, '#2A2450', '#463369', '#7E4572', '#D2655F', '#F7A85E', '#FCD896'); g.fillRect(0, 0, W, H);
  const sx = 1440, sy = 800 + u * 5; g.fillStyle = RG(g, sx, sy, 900, 'rgba(255,236,170,.85)', 'rgba(255,190,110,.35)', 'rgba(255,170,90,0)'); g.fillRect(0, 0, W, H); E(g, sx, sy, 130, 130, '#FFF1C2');
  cloud(g, 300 + u * 8, 610, 3.2, 'rgba(255,214,170,.55)'); cloud(g, 1050 + u * 5, 680, 2.4, 'rgba(255,224,180,.5)');
  for (let i = 0; i < 4; i++) { const bx = 1020 + i * 70 + u * 22, by = 800 - i * 16 + Math.sin(t * 2 + i) * 6, f = Math.sin(t * 9 + i * 2) * 8; LN(g, [[bx - 14, by - f], [bx, by + 3], [bx + 14, by - f]], '#3A3163', 4); }
  const hill = (y0, amp, sd, col) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 20) g.lineTo(x, y0 + Math.sin(x * .0026 + sd) * amp + Math.sin(x * .007 + sd * 2) * amp * .3); g.lineTo(W, H); g.fillStyle = col; g.fill(); };
  hill(850, 40, 1.0, '#C9685E'); hill(905, 50, 3.4, '#8A4A68'); hill(985, 46, 5.2, '#3D2F5A');
  const gy = x => 985 + Math.sin(x * .0026 + 5.2) * 46 + Math.sin(x * .007 + 10.4) * 13.8; let x = 1560, y = gy(1560); R(g, x - 8, y - 150, 16, 160, 6, '#2A2144'); const sw = Math.sin(t * 1.2) * 4; E(g, x + sw, y - 180, 74, 66, '#2A2144'); E(g, x - 50 + sw, y - 140, 44, 40, '#2A2144'); E(g, x + 52 + sw, y - 146, 40, 36, '#2A2144');
  x = 1330; y = gy(1330) + 4; E(g, x, y - 26, 26, 30, '#2A2144'); E(g, x + 2, y - 70, 17, 18, '#2A2144'); LN(g, [[x + 10, y - 8], [x + 52, y - 4]], '#2A2144', 16); x = 1414; y = gy(1414) + 2; E(g, x, y - 12, 24, 13, '#2A2144'); E(g, x + 22, y - 26, 11, 10, '#2A2144'); LN(g, [[x - 22, y - 14], [x - 34, y - 30 + Math.sin(t * 6) * 6]], '#2A2144', 6);
  g.save(); g.shadowColor = 'rgba(30,20,50,.45)'; g.shadowBlur = 26; g.shadowOffsetY = 4;
  pmark(g, 96, 84, 92, '#fff', eo((u - .1) / .5)); txt('POWER', 212, 152, 56, { w: 800, col: '#fff', a: eo((u - .15) / .5), tr: .2 });
  const l1 = eo((u - .25) / .6); txt('Take your Sunday back.', 96, 400 + (1 - l1) * 20, 108, { w: 700, col: '#fff', a: l1, tr: -.01 });
  const us = t - C.CAPS[C.CAPS.length - 1][0], l2 = eo(us / .45); if (us > 0) { const s = 'powerstudios.online', wd = tw(s, 118, 700, -.01); txt(s, 96, 566 + (1 - l2) * 16, 118, { w: 700, col: '#fff', a: l2, tr: -.01 }); R(g, 96, 594, wd * eo((us - .15) / .7), 8, 4, RED); }
  const l3 = eo((us - .9) / .5); txt('First edit in 24 hours. Unlimited revisions.', 98, 684 + (1 - l3) * 10, 46, { w: 600, col: '#fff', a: l3 });
  g.restore();
}
function post(n, t) {
  const v = g.createRadialGradient(960, 540, 700, 960, 540, 1250); v.addColorStop(0, 'rgba(30,20,40,0)'); v.addColorStop(1, 'rgba(30,20,40,.3)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const gt = grain[n % 4], ox = Math.floor(hash(n * 1.7) * 512), oy = Math.floor(hash(n * 2.9 + 4) * 512); for (const [op, a] of [['overlay', .13], ['multiply', .05]]) { g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; for (let y = -oy; y < H; y += 512) for (let x = -ox; x < W; x += 512) g.drawImage(gt, x, y); g.restore(); }
  const f = Math.min(sm(t / .4), sm((C.D - t) / .4)); if (f < 1) { g.fillStyle = `rgba(20,14,26,${1 - f})`; g.fillRect(0, 0, W, H); }
}
let X2, x2;
async function scene(t) { if (t < T.PULL) await ribbon(t); else if (t < T.DESK) calendar(t); else if (t < T.BACK) deskScene(t); else if (t < T.END) await ribbon(t); else endCard(t); }
async function frame(t, q = .93) {
  const n = Math.round(t * 30); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; await scene(t);
  for (const [tc, d] of [[T.DESK, .45], [T.BACK, .4], [T.END, .6]]) if (t >= tc && t < tc + d) {         // dissolves: the previous scene, held at its last frame, fades out over the new one
    if (!X2) { X2 = cv(W, H); x2 = X2.getContext('2d'); } x2.drawImage(out, 0, 0); const main = g; g = x2; await scene(tc - 1 / 30); g = main; g.drawImage(out, 0, 0);                       // (swap so `scene` draws into the scratch canvas)
    const keep = cv(W, H); keep.getContext('2d').drawImage(X2, 0, 0); await scene(t); g.save(); g.globalAlpha = 1 - eio((t - tc) / d); g.drawImage(keep, 0, 0); g.restore(); }
  subs(t, !(t < 8.6 || (t >= T.FLOOD + 1.6 && t < T.END))); post(n, t); return out.toDataURL('image/jpeg', q);
}
window.boot = boot; window.frame = frame;
