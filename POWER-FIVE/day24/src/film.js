// POWER-FIVE / day24 "24 HOURS". Every frame is a pure function of film time. 2D canvas, 1920x1080, 30 fps.
// Left: the client's day (a time-lapse of one room). Right: POWER's workbench, on POWER's own clips. Bottom: the 24-hour dial and the subtitles.
const W = 1920, H = 1080, BEAT = .48, b = n => n * BEAT;
const IV = '#F2ECE0', RED = '#E31737', CH = '#111013', PAN = '#19181D';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = u => { u = cl(u); const c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const LP = { x: 56, y: 56, w: 560, h: 794 }, RP = { x: 656, y: 56, w: 1208, h: 794 };
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let C, out, g, grain = [], cache = new Map(), NFR;
const im = (seq, i) => { i = cl(Math.floor(i), 0, NFR[seq] - 1); const k = seq + i; let p = cache.get(k); if (!p) { p = new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = rej; m.src = `frames/${seq}/${String(i).padStart(4, '0')}.jpg`; }); cache.set(k, p); if (cache.size > 80) cache.delete(cache.keys().next().value); } return p; };
async function boot() {
  C = await (await fetch('cues.json')).json(); NFR = C.NFR;
  for (const w of [200, 300, 400, 500, 600, 700]) await document.fonts.load(`${w} 30px Mont`);
  out = document.getElementById('c'); g = out.getContext('2d');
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
  const hv = hourAt(t), again = t >= NEXT, h2 = again ? (t - NEXT) * .62 : hv, cx = 146, cy = 966, r = 74, sn = t - lastSnap(t), pop = sn < .4 ? 1 - eo(sn / .4) : 0, rs = again ? 1 - eo((t - NEXT) / .4) : 0;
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
  txt('HOUR', 262, 916, 30, { w: 600, a: .6, tr: .34 });
  const n = String(Math.min(24, Math.floor(h2 + 1e-6))).padStart(2, '0'), k = 1 + .09 * pop; g.save(); g.translate(256, 1042); g.scale(k, k); txt(n, 0, 0, 150, { w: 200, col: pop > 0 ? mix(IV, '#ffffff', pop) : IV, tr: -.01 }); g.restore();
  // the day as a line, under the workbench
  const x0 = 700, x1 = 1820, y = 892, X = h => lerp(x0, x1, h / 24); g.save(); g.strokeStyle = 'rgba(242,236,224,.16)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  for (let i = 0; i <= 24; i++) { g.fillStyle = `rgba(242,236,224,${i % 6 === 0 ? .5 : .22})`; g.fillRect(X(i) - 1, y - (i % 6 === 0 ? 9 : 5), 2, i % 6 === 0 ? 18 : 10); }
  g.strokeStyle = RED; g.lineWidth = 4; g.lineCap = 'round'; g.shadowColor = 'rgba(227,23,55,.7)'; g.shadowBlur = 12; if (h2 > .01) { g.beginPath(); g.moveTo(x0, y); g.lineTo(X(Math.min(24, h2)), y); g.stroke(); } g.shadowBlur = 0;
  for (const [s, h] of C.HOURS) { const on = t >= s && !again, p = on ? eo((t - s) / .3) : 0; g.fillStyle = on ? RED : '#3a373d'; g.beginPath(); g.arc(X(h), y, 6 + 3 * p * (1 - p) * 4, 0, 7); g.fill(); if (on) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(h), y, 2.5, 0, 7); g.fill(); } }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(X(Math.min(24, h2)), y, 5, 0, 7); g.fill(); g.restore();
}
function subs(t) { for (const [s, x, e] of C.CAPS) { if (t < s || t >= e || x === 'powerstudios.online') continue; const u = t - s, a = sm(u / .12) * sm((e - t) / .12); txt(x, 1260, 992 + (1 - eo(u / .25)) * 8, 50, { w: 500, a, al: 'center' }); } }
// ---------- the client's room ----------
const SKY = [[0, '#060918', '#121834'], [5, '#0a0f26', '#1c2448'], [6.3, '#27376c', '#f0a070'], [7.4, '#5fa6e6', '#f6dcb8'], [10, '#4f9fe6', '#cbe7f7'], [13, '#3f93df', '#bfe2f7'], [16.5, '#5a94d8', '#f4dcae'], [18.6, '#5a5aa0', '#f6a25e'], [19.6, '#33306c', '#ea6a48'], [20.6, '#141a3d', '#4a3566'], [22, '#0a0f26', '#1c2448'], [24, '#060918', '#121834']];
function skyAt(c) { for (let i = 0; i < SKY.length - 1; i++) if (c <= SKY[i + 1][0]) { const u = (c - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]); return [mixh(SKY[i][1], SKY[i + 1][1], u), mixh(SKY[i][2], SKY[i + 1][2], u)]; } return [SKY[0][1], SKY[0][2]]; }
function room(t, st) {
  const h = st.h, clock = (7 + h) % 24, p = (clock - 6.5) / 13, up = p > -.08 && p < 1.08, el = up ? Math.sin(Math.PI * p) : -.3, D = sm((el + .12) / .45), warm = up ? Math.exp(-Math.pow((el - .1) / .3, 2)) : 0;
  const q = ((clock - 19.5 + 24) % 24) / 11.5, [st1, sb1] = skyAt(clock), lamp = st.lamp;
  const sh = hex => { const [r, gg, bb] = rgb(hex), amb = lerp(.27, 1, D) + lamp * .12 * (1 - D); return `rgb(${Math.min(255, r * amb * (1 + .12 * warm)) | 0},${Math.min(255, gg * amb * (1 + .02 * warm)) | 0},${Math.min(255, bb * (amb * (1 - .14 * warm)) + (1 - D) * 16) | 0})`; };
  g.save(); g.translate(LP.x, LP.y); rr(0, 0, LP.w, LP.h, 28); g.clip();
  // wall and floor
  const wg = g.createLinearGradient(0, 0, 0, 650); wg.addColorStop(0, sh('#e2d5c2')); wg.addColorStop(1, sh('#d3c3ad')); g.fillStyle = wg; g.fillRect(0, 0, 560, 660);
  const fg = g.createLinearGradient(0, 650, 0, 794); fg.addColorStop(0, sh('#a87650')); fg.addColorStop(1, sh('#8a5c3c')); g.fillStyle = fg; g.fillRect(0, 650, 560, 150); g.fillStyle = sh('#f1e8da'); g.fillRect(0, 640, 560, 12);
  // window: sky, sun, moon, stars, clouds, hills
  const WX = 70, WY = 112, WW = 420, WH = 300; g.save(); g.beginPath(); g.rect(WX, WY, WW, WH); g.clip();
  const sg = g.createLinearGradient(0, WY, 0, WY + WH); sg.addColorStop(0, st1); sg.addColorStop(1, sb1); g.fillStyle = sg; g.fillRect(WX, WY, WW, WH);
  const na = 1 - sm((el + .25) / .3); if (na > 0) for (let i = 0; i < 46; i++) { const x = WX + hash(i * 3.1) * WW, y = WY + hash(i * 7.7) * WH * .8, tw_ = .5 + .5 * Math.sin(t * (2 + hash(i) * 4) + i); g.fillStyle = `rgba(255,250,235,${na * (.35 + .65 * tw_) * (.5 + .5 * hash(i * 1.9))})`; g.beginPath(); g.arc(x, y, .8 + hash(i * 5.3) * 1.4, 0, 7); g.fill(); }
  if (up) { const sx = lerp(WX + 10, WX + WW - 10, p), sy = WY + WH + 30 - Math.sin(Math.PI * cl(p)) * 290, gl = g.createRadialGradient(sx, sy, 0, sx, sy, 190); gl.addColorStop(0, `rgba(255,${200 + 40 * D | 0},${130 + 90 * D | 0},.95)`); gl.addColorStop(.16, `rgba(255,${190 + 40 * D | 0},${120 + 80 * D | 0},.55)`); gl.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = gl; g.fillRect(WX, WY, WW, WH); g.fillStyle = mix('#ffb070', '#fffbe8', D); g.beginPath(); g.arc(sx, sy, 26, 0, 7); g.fill(); }
  if (q > -.05 && q < 1.05) { const mx = lerp(WX + 30, WX + WW - 30, q), my = WY + WH + 20 - Math.sin(Math.PI * cl(q)) * 250; const gl = g.createRadialGradient(mx, my, 0, mx, my, 110); gl.addColorStop(0, 'rgba(200,215,255,.35)'); gl.addColorStop(1, 'rgba(200,215,255,0)'); g.fillStyle = gl; g.fillRect(WX, WY, WW, WH); g.fillStyle = '#f4f1e4'; g.beginPath(); g.arc(mx, my, 20, 0, 7); g.fill(); g.fillStyle = st1; g.beginPath(); g.arc(mx + 9, my - 5, 17, 0, 7); g.fill(); }
  for (let i = 0; i < 5; i++) { const sp = 46 + i * 17, x = WX - 140 + ((h * sp + t * 9 + i * 173) % (WW + 280)), y = WY + 40 + i * 37 + 8 * Math.sin(i * 2.1), s = .7 + .35 * hash(i * 9.1); g.fillStyle = `rgba(${lerp(70, 255, D) | 0},${lerp(80, 250 - 40 * warm, D) | 0},${lerp(120, 245 - 80 * warm, D) | 0},${lerp(.3, .85, D)})`; for (const [dx, dy, r] of [[0, 0, 22], [26, -9, 28], [56, 0, 24], [28, 8, 26], [-22, 6, 16], [80, 6, 15]]) { g.beginPath(); g.ellipse(x + dx * s, y + dy * s, r * s * 1.25, r * s * .72, 0, 0, 7); g.fill(); } }
  const hill = (y0, amp, seed, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(WX, WY + WH); for (let x = 0; x <= WW; x += 10) g.lineTo(WX + x, WY + y0 + Math.sin(x * .012 + seed) * amp + Math.sin(x * .031 + seed * 2) * amp * .4); g.lineTo(WX + WW, WY + WH); g.fill(); };
  hill(232, 16, 1.3, mix(sb1, '#27324a', .55)); hill(258, 12, 4.1, mix(sb1, '#18202e', .78));
  for (let i = 0; i < 9; i++) { const bx = WX + 12 + i * 46 + hash(i * 3) * 10, bh = 26 + hash(i * 5.5) * 44, bw = 26 + hash(i * 2.2) * 14; g.fillStyle = mix(sb1, '#11161f', .88); g.fillRect(bx, WY + WH - bh, bw, bh); if (na > .2) for (let k = 0; k < 6; k++) if (hash(i * 13 + k * 7 + Math.floor(h * 1.5 + hash(i + k) * 3)) > .5) { g.fillStyle = `rgba(255,214,130,${na * .9})`; g.fillRect(bx + 5 + (k % 2) * 11, WY + WH - bh + 7 + Math.floor(k / 2) * 12, 6, 6); } }
  g.restore();
  // frame, sill, plant
  g.strokeStyle = sh('#fbf6ec'); g.lineWidth = 14; g.strokeRect(WX, WY, WW, WH); g.lineWidth = 7; g.beginPath(); g.moveTo(WX + WW / 2, WY); g.lineTo(WX + WW / 2, WY + WH); g.moveTo(WX, WY + WH * .42); g.lineTo(WX + WW, WY + WH * .42); g.stroke();
  g.fillStyle = sh('#fbf6ec'); rr(WX - 22, WY + WH + 4, WW + 44, 18, 5); g.fill(); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(WX - 16, WY + WH + 22, WW + 32, 6);
  const px = WX + 62, py = WY + WH + 4; for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * .36 + Math.sin(t * 1.3 + i * 1.7) * .035, L = 58 + 22 * hash(i * 4.4); g.save(); g.translate(px, py - 30); g.rotate(a + Math.PI / 2); g.fillStyle = sh(i % 2 ? '#4f8a5b' : '#3d7550'); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(15, -L * .5, 0, -L); g.quadraticCurveTo(-15, -L * .5, 0, 0); g.fill(); g.restore(); }
  g.fillStyle = sh('#c9684a'); g.beginPath(); g.moveTo(px - 26, py - 36); g.lineTo(px + 26, py - 36); g.lineTo(px + 19, py); g.lineTo(px - 19, py); g.fill(); g.fillStyle = sh('#b55a3f'); g.fillRect(px - 29, py - 40, 58, 9);
  // sunlight sweeping the wall and floor
  const sha = up ? D * (.16 + .2 * warm) : (q > 0 && q < 1 ? .05 : 0), shf = up ? lerp(300, -300, p) : lerp(200, -200, q);
  if (sha > 0) { g.save(); g.globalCompositeOperation = 'screen'; const lc = up ? `255,${214 - 30 * warm | 0},${150 - 50 * warm | 0}` : '150,170,255'; for (const [a0, a1] of [[0, .485], [.515, 1]]) { const xa = WX + WW * a0, xb = WX + WW * a1, lg = g.createLinearGradient(0, WY + WH, 0, 794); lg.addColorStop(0, `rgba(${lc},${sha * .5})`); lg.addColorStop(1, `rgba(${lc},${sha})`); g.fillStyle = lg; g.beginPath(); g.moveTo(xa, WY + WH + 28); g.lineTo(xb, WY + WH + 28); g.lineTo(xb + shf, 800); g.lineTo(xa + shf, 800); g.fill(); } g.restore(); }
  // bed (foreground, left)
  g.fillStyle = sh('#7c4f35'); rr(-20, 566, 62, 240, 14); g.fill(); g.fillStyle = sh('#efe7da'); rr(-10, 676, 356, 130, 16); g.fill();
  const asleep = st.sleep, br = Math.sin(t * 2.1) * 2.5 * asleep;
  g.fillStyle = sh('#fdf8ee'); g.save(); g.translate(96, 664); g.rotate(-.06); rr(-58, -24, 122, 46, 20); g.fill(); g.restore();
  if (asleep > 0) { g.save(); g.globalAlpha = asleep; g.fillStyle = sh('#3a2a22'); g.beginPath(); g.ellipse(100, 648, 27, 22, -.1, 0, 7); g.fill(); g.fillStyle = sh('#e3b08c'); g.beginPath(); g.ellipse(108, 652, 19, 17, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = sh('#c55340'); g.beginPath(); g.moveTo(128, 690); g.bezierCurveTo(150, 650 - 26 * asleep - br, 230, 640 - 34 * asleep - br, 290, 664 - 12 * asleep); g.bezierCurveTo(330, 672, 352, 690, 352, 716); g.lineTo(352, 810); g.lineTo(118, 810); g.closePath(); g.fill();
  g.fillStyle = sh('#d86a52'); g.beginPath(); g.moveTo(128, 690); g.bezierCurveTo(140, 672, 160, 668, 168, 690); g.lineTo(168, 810); g.lineTo(118, 810); g.closePath(); g.fill();
  if (asleep > .5) for (let i = 0; i < 3; i++) { const u = ((t * .45 + i / 3) % 1), s = 20 + u * 22; txt('z', 150 + u * 46 + Math.sin(u * 6 + i) * 6, 620 - u * 80, s, { w: 700, col: '#dfe6ff', a: Math.sin(Math.PI * u) * .85 * asleep }); }
  if (st.book > 0) { g.save(); g.globalAlpha = st.book; g.translate(236, 668); g.rotate(.12); g.fillStyle = sh('#2f5d86'); rr(-30, -8, 60, 14, 3); g.fill(); g.fillStyle = sh('#f6f0e2'); g.fillRect(-27, -4, 54, 6); g.restore(); }
  // desk (right)
  g.fillStyle = sh('#6e4a33'); g.fillRect(292, 556, 12, 100); g.fillRect(536, 556, 12, 100); g.fillStyle = sh('#9a6a48'); rr(258, 540, 320, 18, 5); g.fill();
  // lamp
  g.strokeStyle = sh('#2c2a30'); g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(528, 538); g.lineTo(528, 470); g.lineTo(496, 440); g.stroke(); g.fillStyle = sh('#2c2a30'); rr(508, 532, 40, 9, 4); g.fill();
  g.save(); g.translate(492, 438); g.rotate(-.5); g.fillStyle = lamp > .5 ? '#3a3238' : sh('#34313a'); g.beginPath(); g.moveTo(-10, -12); g.lineTo(12, -12); g.lineTo(26, 20); g.lineTo(-26, 20); g.closePath(); g.fill(); if (lamp > 0) { g.fillStyle = `rgba(255,236,190,${lamp})`; g.beginPath(); g.ellipse(0, 21, 24, 6, 0, 0, 7); g.fill(); } g.restore();
  // cup with steam
  if (st.cup > 0) { g.save(); g.translate(300, 540); g.scale(st.cup, st.cup); g.fillStyle = sh('#f7f1e6'); rr(-15, -30, 30, 30, 6); g.fill(); g.strokeStyle = sh('#f7f1e6'); g.lineWidth = 5; g.beginPath(); g.arc(17, -16, 8, -1.3, 1.3); g.stroke(); g.fillStyle = sh('#6b4028'); g.fillRect(-12, -30, 24, 4);
    g.strokeStyle = `rgba(255,255,255,${.5 * st.steam})`; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); for (let k = 0; k <= 10; k++) { const yy = -36 - k * 4.5, xx = (i - 1) * 9 + Math.sin(k * .7 + t * 3 + i * 2) * 4 * (k / 10); k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } g.restore(); }
  // laptop
  const lid = st.lid; g.fillStyle = sh('#bdbbb8'); rr(340, 531, 122, 9, 4); g.fill();
  g.save(); g.translate(401, 531); g.scale(1, Math.max(.05, lid)); g.fillStyle = sh('#8f8d8b'); rr(-54, -78, 108, 78, 6); g.fill(); if (lid > .3) { const sgl = g.createLinearGradient(0, -74, 0, -6); sgl.addColorStop(0, '#dfeaff'); sgl.addColorStop(1, '#9fc0ff'); g.fillStyle = sgl; g.globalAlpha = cl((lid - .3) / .4); g.fillRect(-48, -72, 96, 64); g.fillStyle = 'rgba(20,30,60,.5)'; g.fillRect(-40, -62, 46, 6); g.fillRect(-40, -50, 70, 4); g.fillRect(-40, -42, 58, 4); g.fillStyle = RED; g.fillRect(-40, -28, 30, 10); } g.restore();
  // phone, face down
  g.fillStyle = st.phone > 0 ? '#1b1a20' : sh('#1b1a20'); rr(468, 533, 46, 7, 3); g.fill();
  // glows (lamp, laptop, phone)
  g.save(); g.globalCompositeOperation = 'screen';
  if (lamp > 0) { const lg = g.createRadialGradient(470, 500, 10, 470, 500, 300); lg.addColorStop(0, `rgba(255,205,130,${.62 * lamp})`); lg.addColorStop(.4, `rgba(255,180,100,${.22 * lamp})`); lg.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = lg; g.fillRect(0, 0, 560, 794); }
  if (lid > .5) { const lg = g.createRadialGradient(401, 490, 10, 401, 490, 170); lg.addColorStop(0, `rgba(150,190,255,${.3 * (lid - .5) * 2})`); lg.addColorStop(1, 'rgba(150,190,255,0)'); g.fillStyle = lg; g.fillRect(0, 0, 560, 794); }
  if (st.phone > 0) { const pu = .75 + .25 * Math.sin(t * 7); const lg = g.createRadialGradient(491, 530, 2, 491, 530, 130); lg.addColorStop(0, `rgba(255,250,240,${.85 * st.phone * pu})`); lg.addColorStop(.3, `rgba(255,120,130,${.3 * st.phone})`); lg.addColorStop(1, 'rgba(255,100,120,0)'); g.fillStyle = lg; g.fillRect(0, 0, 560, 794); g.fillStyle = `rgba(255,255,255,${st.phone})`; g.fillRect(470, 531, 42, 2.5); }
  g.restore();
  // label
  g.save(); g.globalAlpha = .92; rr(20, 20, 128, 62, 31); g.fillStyle = 'rgba(17,16,19,.82)'; g.fill(); g.restore(); txt('YOU', 84, 66, 40, { w: 700, al: 'center', tr: .16 });
  // the notification, large enough to read
  if (st.toast > 0) { const k = back(st.toast), a = cl(st.toast * 2) * st.toastOut; g.save(); g.translate(lerp(491, 280, eo(st.toast)), lerp(530, 448, eo(st.toast))); g.scale(k, k); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 12; rr(-250, -84, 500, 168, 34); g.fillStyle = '#FBF8F1'; g.fill(); g.shadowColor = 'transparent';
    rr(-222, -56, 112, 112, 26); g.fillStyle = '#0B0B0D'; g.fill(); pmark(-204, -38, 76, '#fff', 1);
    txt('Your video', -88, -8, 48, { w: 700, col: '#0B0B0D' }); txt('is ready.', -88, 50, 48, { w: 700, col: '#0B0B0D' }); g.fillStyle = RED; g.beginPath(); g.arc(214, -50, 12, 0, 7); g.fill(); g.restore(); }
  g.restore();
  g.save(); rr(LP.x + .5, LP.y + .5, LP.w - 1, LP.h - 1, 28); g.strokeStyle = 'rgba(242,236,224,.14)'; g.lineWidth = 1.5; g.stroke(); g.restore();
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
const LAP = { x: LP.x + 401, y: LP.y + 490 };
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
  const fu = (t - b(63) - .1) / .7; if (fu > 0 && fu < 1) { const tx = LP.x + 491, ty = LP.y + 530; for (let i = 0; i < 14; i++) { const uu = fu - i * .018; if (uu <= 0) continue; const e = eio(uu), x = lerp(1260, tx, e), y = lerp(716, ty, e) - Math.sin(Math.PI * e) * 190; g.fillStyle = i ? `rgba(227,23,55,${.5 * (1 - i / 14)})` : '#fff'; g.beginPath(); g.arc(x, y, i ? 12 * (1 - i / 14) : 10, 0, 7); g.fill(); } }
}
// ---------- end card ----------
function endCard(t) {
  const t0 = b(73), u = t - t0, a = eio(u / .5); if (a <= 0) return; g.save(); g.globalAlpha = a; g.fillStyle = CH; g.fillRect(0, 0, W, H);
  const [c1, c2] = skyAt((6.2 + u * .28) % 24), gl = g.createLinearGradient(0, 560, 0, H); gl.addColorStop(0, 'rgba(17,16,19,0)'); gl.addColorStop(1, c2); g.globalAlpha = a * .5; g.fillStyle = gl; g.fillRect(0, 560, W, 520);
  const sx = 960, sy = 1150 - u * 14, rg = g.createRadialGradient(sx, sy, 0, sx, sy, 760); rg.addColorStop(0, 'rgba(255,190,120,.55)'); rg.addColorStop(.35, 'rgba(227,23,55,.16)'); rg.addColorStop(1, 'rgba(227,23,55,0)'); g.globalAlpha = a; g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const cx = 960, cy = 232, r = 104, pa = eo((u - .15) / .5); g.save(); g.globalAlpha = a * pa; g.strokeStyle = 'rgba(242,236,224,.14)'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.strokeStyle = RED; g.lineCap = 'round'; g.shadowColor = 'rgba(227,23,55,.8)'; g.shadowBlur = 18; const fr = cl((u - .2) / 3.6); g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.pow(1 - fr, 2.2))); g.stroke(); g.restore();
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
    const hv = hourAt(t), h = t < C.HOURS[0][0] ? (t - C.HOURS[0][0]) * .12 + 24 : hv >= 24 ? 24 + (t - C.HOURS[6][0]) * .14 : hv, hh = h % 24;
    const st = { h: h, lamp: Math.max(1 - sm((t - b(10.3)) / .18), sm((hh - 12.15) / .12) * (1 - sm((hh - 14.5) / .12))), lid: t < b(40) ? 1 - eio((t - b(9)) / .5) : eio((t - b(68)) / .45), phone: sm((t - b(63) - .7) / .2), toast: cl((t - b(63) - .75) / .45), toastOut: 1 - sm((t - b(68) + .3) / .3),
      sleep: sm((hh - 14.6) / .5) * (1 - sm((hh - 23.2) / .4)), book: sm((hh - 12.3) / .3) * (1 - sm((hh - 14.4) / .3)), cup: Math.max(sm((1.6 - hh) / .4) * sm(t / .4), sm((hh - 6.2) / .3) * (1 - sm((hh - 8.5) / .4)), sm((h - 23.9) / .12)), steam: 1 };
    room(t, st); panel();
    for (let i = 0; i < STG.length; i++) { const s = STG[i][0], e = i + 1 < STG.length ? STG[i + 1][0] : 99, a = Math.min(i ? sm((t - s + .02) / .22) : 1, 1 - sm((t - e + .2) / .2)); if (a > 0 && t >= s - .02) await STG[i][1](t, a); }
    dial(t); subs(t);
  }
  endCard(t); post(n, t); return out.toDataURL('image/jpeg', q);
}
window.boot = boot; window.frame = frame;
