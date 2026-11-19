// A TEXT FROM YOU, NEXT MONTH: a chat story on a phone lying on a desk at night. Every frame is a pure function of the frame index (CPU canvas 2D).
const W = 1920, H = 1080, RED = '#E31737', YEL = '#FFD400';
const PMARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const SW = 760, SH = 1120, BZ = 34, PW = SW + 2 * BZ, PHH = SH + BZ;       // phone screen and body (the bottom of the phone is out of frame)
const CHAT_TOP = 196, CHAT_BOT = 936, FS = 46, LH = 58, PADX = 30, PADY = 21, MAXT = 520;
let C, T, M, out, g0, PS, ps, PHc, ph, LC, lc, BG, grainC, raw, edit, items = [];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
const eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = u => { u = cl(u); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const ctx = c => c.getContext('2d', { willReadFrequently: true });
const loadImg = p => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + p)); i.src = p; });
const F = (w, s) => `${w} ${s}px Mont`;
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function txt(g, s, x, y, font, col, al = 'left', ls = 0) { g.font = font; g.textAlign = al; g.textBaseline = 'middle'; g.letterSpacing = ls + 'px'; g.fillStyle = col; g.fillText(s, x, y); }
function pmark(g, x, y, s, col = RED, dot = '#F4F4F6') { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); g.fillStyle = col; g.fill(PMARK, 'evenodd'); g.fillStyle = dot; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); }
function wrap(g, s, font, maxW) { g.font = font; g.letterSpacing = '0px'; const out = []; let line = ''; for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); return out; }
// ---------- chat layout ----------
function layout() {
  items = M.map((m, i) => {
    const it = { m, i, U: m.who === 'U' };
    if (m.kind === 'photo') { it.w = 580; it.h = 262; }
    else if (m.kind === 'link') { it.w = 590; it.h = 212; }
    else { it.lines = wrap(ps, m.text, F(500, FS), MAXT); it.w = Math.max(...it.lines.map(l => ps.measureText(l).width)) + 2 * PADX; it.h = it.lines.length * LH + 2 * PADY; }
    it.gap = it.U ? 16 : 46; return it;
  });
}
function slotH(it, t) {                    // the height an item takes in the column at time t (typing dots first, then the bubble)
  const m = it.m, dh = 92; let h = 0;
  if (m.dots != null && t >= m.dots) h = dh * eo((t - m.dots) / .18);
  if (t >= m.t) h = lerp(m.dots != null ? dh : 0, it.h, eo((t - m.t) / .2));
  return h > 0 ? h + it.gap * cl(h / 60) : 0;
}
function dots(g, x, y, t) { rr(g, x, y, 132, 80, 40); g.fillStyle = '#2a2a31'; g.fill(); for (let k = 0; k < 3; k++) { const a = .35 + .65 * Math.max(0, Math.sin(t * 7 - k * .9)); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x + 38 + k * 28, y + 40 - 5 * Math.max(0, Math.sin(t * 7 - k * .9)), 9, 0, 7); g.fill(); } }
function bubble(g, it, x, y, t) {
  const m = it.m, age = t - m.t, s = .82 + .18 * back(age / .22), a = cl(age / .1), ox = it.U ? x : x + it.w, oy = y + it.h;
  g.save(); g.globalAlpha = a; g.translate(ox, oy); g.scale(s, s); g.translate(-ox, -oy);
  if (m.kind === 'photo') {
    rr(g, x, y, it.w, it.h, 34); g.fillStyle = '#2a2a31'; g.fill(); g.save(); rr(g, x + 10, y + 10, it.w - 20, it.h - 20, 26); g.clip(); const hw = (it.w - 20) / 2, ih = it.h - 20;
    g.drawImage(raw, 170, 0, 460, 450, x + 10, y + 10, hw - 2, ih); g.drawImage(edit, 300, 0, 460, 450, x + 10 + hw + 2, y + 10, hw - 2, ih);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x + 10, y + ih - 36, it.w - 20, 46); g.restore();
    txt(g, 'what I send', x + 10 + hw / 2, y + ih - 12, F(600, 27), '#fff', 'center'); txt(g, 'what comes back', x + 10 + hw * 1.5, y + ih - 12, F(600, 27), '#fff', 'center');
  } else if (m.kind === 'link') {
    rr(g, x, y, it.w, it.h, 34); g.fillStyle = '#2a2a31'; g.fill(); rr(g, x + 12, y + 12, it.w - 24, 112, 24); g.fillStyle = '#0e0e11'; g.fill(); pmark(g, x + 72, y + 68, 76); txt(g, 'POWER', x + 128, y + 54, F(900, 46), '#fff', 'left', 2); txt(g, 'Content that commands attention.', x + 128, y + 96, F(500, 24), '#a0a0aa');
    txt(g, 'powerstudios.online', x + 26, y + 166, F(700, 47), '#6db4ff'); const tw = g.measureText('powerstudios.online').width; g.fillStyle = '#6db4ff'; g.fillRect(x + 26, y + 192, tw, 3);
  } else {
    rr(g, x, y, it.w, it.h, Math.min(38, it.h / 2)); if (it.U) g.fillStyle = '#2a2a31'; else { const gr = g.createLinearGradient(0, y, 0, y + it.h); gr.addColorStop(0, '#F02645'); gr.addColorStop(1, '#D0102E'); g.fillStyle = gr; } g.fill();
    it.lines.forEach((l, k) => txt(g, l, x + PADX, y + PADY + LH * (k + .5) + 2, F(500, FS), '#fff'));
  }
  g.restore();
  if (!it.U && age > .45) { g.save(); g.globalAlpha = cl((age - .45) / .2) * .85; txt(g, 'Delivered', SW - 70, y + it.h + 23, F(500, 25), '#8e8e99', 'right'); g.strokeStyle = '#8e8e99'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; for (const dx of [0, 10]) { g.beginPath(); g.moveTo(SW - 60 + dx, y + it.h + 23); g.lineTo(SW - 54 + dx, y + it.h + 29); g.lineTo(SW - 43 + dx, y + it.h + 16); g.stroke(); } g.restore(); }
}
function inputState(t) {                   // what is in the input bar right now
  let s = '', active = false;
  for (const m of M) { if (m.who !== 'Y') continue;
    if (m.draft) { const d = m.draft; if (t >= d.typ[0] && t < d.dele[1]) { active = true; const n = t < d.typ[1] ? Math.ceil(d.text.length * (t - d.typ[0]) / (d.typ[1] - d.typ[0])) : t < d.dele[0] ? d.text.length : Math.floor(d.text.length * (1 - (t - d.dele[0]) / (d.dele[1] - d.dele[0]))); s = d.text.slice(0, n); } }
    if (t >= m.typ[0] && t < m.t) { active = true; s = m.text.slice(0, Math.ceil(m.text.length * cl((t - m.typ[0]) / (m.typ[1] - m.typ[0])))); }
  }
  return [s, active];
}
function drawScreen(t) {
  const g = ps, on = cl((t - T.wake) / .18); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#050507'; g.fillRect(0, 0, SW, SH); if (on <= 0) return;
  g.fillStyle = '#0c0c10'; g.fillRect(0, 0, SW, SH);
  // chat column
  let total = 0; const hs = items.map(it => { const h = slotH(it, t); total += h; return h; });
  const areaH = CHAT_BOT - CHAT_TOP - 20; let y = CHAT_TOP + 78 + Math.min(0, areaH - 78 - total);
  g.save(); g.beginPath(); g.rect(0, CHAT_TOP, SW, CHAT_BOT - CHAT_TOP); g.clip();
  txt(g, 'Today 2:47 AM', SW / 2, y - 40, F(600, 28), '#8e8e99', 'center');
  items.forEach((it, k) => {
    const m = it.m, h = hs[k]; if (h <= 0) return; const x = it.U ? 24 : SW - 24 - it.w;
    if (y + h > CHAT_TOP - 20 && y < CHAT_BOT) { if (t < m.t) { g.save(); g.globalAlpha = cl((t - m.dots) / .12); dots(g, 24, y, t); g.restore(); } else bubble(g, it, x, y, t); }
    y += h;
  });
  g.restore();
  // header
  let gr = g.createLinearGradient(0, 0, 0, CHAT_TOP); gr.addColorStop(0, '#17171c'); gr.addColorStop(1, '#131318'); g.fillStyle = gr; g.fillRect(0, 0, SW, CHAT_TOP - 4); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, CHAT_TOP - 4, SW, 2);
  txt(g, '2:47', 54, 44, F(700, 30), '#fff'); rr(g, SW - 110, 30, 58, 28, 8); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.5; g.stroke(); rr(g, SW - 106, 34, 16, 20, 4); g.fillStyle = RED; g.fill(); rr(g, SW - 49, 38, 5, 12, 2); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
  g.strokeStyle = '#6db4ff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(52, 104); g.lineTo(32, 128); g.lineTo(52, 152); g.stroke();
  const rn = cl((t - T.rename) / .5), named = t >= T.rename + .22;
  g.beginPath(); g.arc(122, 128, 42, 0, 7); g.fillStyle = named ? RED : '#3a3a44'; g.fill(); txt(g, named ? 'Y' : '?', 122, 131, F(800, 44), '#fff', 'center');
  if (rn > 0 && rn < 1) { g.save(); g.globalAlpha = Math.sin(Math.PI * rn) * .9; rr(g, 174, 84, 470, 68, 18); g.fillStyle = YEL; g.fill(); g.restore(); }
  const sc = 1 + .08 * Math.sin(Math.PI * rn); g.save(); g.translate(186, 118); g.scale(sc, sc); txt(g, named ? 'You, next month' : 'Unknown', 0, 0, F(800, 48), rn > 0 && rn < 1 ? '#0B0B0D' : '#fff'); g.restore();
  txt(g, named ? 'saved to contacts' : 'not in your contacts', 186, 166, F(500, 25), '#8e8e99');
  // input bar
  g.fillStyle = '#131318'; g.fillRect(0, CHAT_BOT, SW, SH - CHAT_BOT); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, CHAT_BOT, SW, 2);
  const [s, act] = inputState(t); rr(g, 24, CHAT_BOT + 20, SW - 140, 84, 42); g.fillStyle = '#23232a'; g.fill(); g.lineWidth = 2; g.strokeStyle = act ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.1)'; g.stroke();
  g.save(); rr(g, 24, CHAT_BOT + 20, SW - 140, 84, 42); g.clip(); if (s) { g.font = F(500, 42); const tw = g.measureText(s).width, ox = Math.min(0, SW - 200 - tw); txt(g, s, 56 + ox, CHAT_BOT + 64, F(500, 42), '#fff'); if (Math.sin(t * 9) > -.3) { g.fillStyle = '#6db4ff'; g.fillRect(60 + ox + tw, CHAT_BOT + 40, 3, 46); } } else txt(g, 'Message', 56, CHAT_BOT + 64, F(500, 40), '#6a6a74'); g.restore();
  let sp = 0; for (const m of M) if (m.who === 'Y' && t >= m.t && t < m.t + .2) sp = 1 - (t - m.t) / .2;
  g.beginPath(); g.arc(SW - 62, CHAT_BOT + 62, 42 * (1 - .12 * sp), 0, 7); g.fillStyle = s || sp ? RED : '#3a3a44'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(SW - 62, CHAT_BOT + 82); g.lineTo(SW - 62, CHAT_BOT + 44); g.moveTo(SW - 78, CHAT_BOT + 60); g.lineTo(SW - 62, CHAT_BOT + 44); g.lineTo(SW - 46, CHAT_BOT + 60); g.stroke();
  if (on < 1) { g.fillStyle = `rgba(5,5,7,${1 - on})`; g.fillRect(0, 0, SW, SH); }
}
function drawPhone(t) {
  const g = ph; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, PW, PHH);
  rr(g, 0, 0, PW, PHH + 200, 96); let gr = g.createLinearGradient(0, 0, PW, 0); gr.addColorStop(0, '#3b3b42'); gr.addColorStop(.04, '#141417'); gr.addColorStop(.96, '#141417'); gr.addColorStop(1, '#2c2c33'); g.fillStyle = gr; g.fill();
  rr(g, 5, 5, PW - 10, PHH + 200, 91); g.fillStyle = '#060608'; g.fill();
  g.save(); rr(g, BZ, BZ, SW, SH + 200, 66); g.clip(); g.drawImage(PS, BZ, BZ);
  gr = g.createLinearGradient(BZ, BZ, BZ + SW, BZ + 700); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(.35, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(BZ, BZ, SW, SH); g.restore();
  rr(g, PW / 2 - 60, BZ + 16, 120, 34, 17); g.fillStyle = '#000'; g.fill();
}
// ---------- the room ----------
function buildBG() {
  BG = cv(2120, 1200); const g = ctx(BG); let gr = g.createLinearGradient(0, 0, 0, 1200); gr.addColorStop(0, '#15100d'); gr.addColorStop(.5, '#241a15'); gr.addColorStop(1, '#2e211a'); g.fillStyle = gr; g.fillRect(0, 0, 2120, 1200);
  // wood grain: long soft streaks
  for (let k = 0; k < 900; k++) { const y = hash(k, 1) * 1200, x = hash(k, 2) * 2120 - 300, w = 200 + hash(k, 3) * 900, a = .02 + hash(k, 4) * .05; g.fillStyle = hash(k, 5) > .5 ? `rgba(255,190,140,${a})` : `rgba(0,0,0,${a * 1.6})`; g.fillRect(x, y, w, 1 + hash(k, 6) * 2.4); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 406, 2120, 3); g.fillRect(0, 842, 2120, 2);
  // a mug, far right, out of focus
  const m = cv(520, 520), q = ctx(m); q.filter = 'blur(14px)'; q.translate(260, 260); q.fillStyle = 'rgba(0,0,0,.55)'; q.beginPath(); q.ellipse(26, 40, 170, 150, 0, 0, 7); q.fill(); q.fillStyle = '#26262c'; q.beginPath(); q.ellipse(0, 0, 150, 138, 0, 0, 7); q.fill(); q.fillStyle = '#17120f'; q.beginPath(); q.ellipse(0, -6, 122, 110, 0, 0, 7); q.fill(); q.strokeStyle = '#2c2c33'; q.lineWidth = 30; q.beginPath(); q.arc(170, 10, 56, -1.2, 1.2); q.stroke(); q.strokeStyle = 'rgba(150,190,255,.35)'; q.lineWidth = 8; q.beginPath(); q.arc(0, 0, 140, 2.4, 3.9); q.stroke();
  g.drawImage(m, 1730, 60);
  // a camera lens cap, near left, very out of focus
  const l = cv(700, 700), q2 = ctx(l); q2.filter = 'blur(26px)'; q2.translate(350, 350); q2.fillStyle = 'rgba(0,0,0,.6)'; q2.beginPath(); q2.arc(20, 30, 250, 0, 7); q2.fill(); q2.fillStyle = '#101013'; q2.beginPath(); q2.arc(0, 0, 240, 0, 7); q2.fill(); q2.strokeStyle = '#2b2b33'; q2.lineWidth = 34; q2.beginPath(); q2.arc(0, 0, 196, 0, 7); q2.stroke(); q2.strokeStyle = 'rgba(227,23,55,.8)'; q2.lineWidth = 7; q2.beginPath(); q2.arc(0, 0, 226, 0, 7); q2.stroke(); q2.fillStyle = 'rgba(120,160,255,.25)'; q2.beginPath(); q2.ellipse(-60, -80, 70, 40, -.6, 0, 7); q2.fill();
  g.drawImage(l, -260, 800);
}
// the laptop, drawn at half size and blurred (it is behind the plane of focus). lid: 0 open .. 1 shut. focus 0..1 pulls it sharper.
function drawLaptop(t, lid, focus) {
  const g = lc; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, LC.width, LC.height); g.filter = `blur(${lerp(4.2, 1.1, focus)}px)`; g.scale(.5, .5);
  const hx = 110, hy = 560, sw = 700, shh = 440, open = 1 - eio(lid);
  // deck
  g.save(); g.transform(1, .05, -.42, 1, 0, 0); g.translate(hx + 250, hy - 20); rr(g, 0, 0, sw + 30, 360, 22); let gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, '#2b2c33'); gr.addColorStop(1, '#1b1b20'); g.fillStyle = gr; g.fill();
  for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) { g.fillStyle = `rgba(${150 + 60 * open},${170 + 60 * open},255,${.05 + .16 * open})`; rr(g, 30 + k * 51, 26 + r * 40, 42, 31, 6); g.fill(); }
  rr(g, 250, 236, 230, 106, 10); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill(); g.restore();
  // screen
  g.save(); g.translate(hx, hy); g.transform(1, .05, .06, 1, 0, 0); g.scale(1, Math.max(.025, open)); g.translate(0, -shh);
  rr(g, 0, 0, sw, shh, 18); g.fillStyle = '#0a0a0c'; g.fill(); const b = open;
  g.save(); rr(g, 14, 14, sw - 28, shh - 28, 8); g.clip(); g.fillStyle = `rgb(${22 * b},${24 * b},${32 * b})`; g.fillRect(0, 0, sw, shh); g.globalAlpha = b;
  // an editor: timeline tracks along the bottom
  const cols = ['#3d6bd6', '#7a4bd1', '#2f9b7c', '#c7493c'];
  for (let r = 0; r < 4; r++) { let x = 24; for (let k = 0; k < 9; k++) { const w = 30 + hash(r * 9 + k, 7) * 90; g.fillStyle = cols[(r + k) % 4]; g.globalAlpha = b * .75; rr(g, x, shh - 150 + r * 30, w, 22, 4); g.fill(); x += w + 6; if (x > sw - 60) break; } }
  g.globalAlpha = b; g.fillStyle = '#ff3b55'; g.fillRect(430, shh - 160, 3, 136);
  // the export dialog, stuck
  rr(g, 90, 44, sw - 180, 212, 16); g.fillStyle = '#2a2c36'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.stroke();
  txt(g, 'Export attempt 4', sw / 2, 84, F(700, 34), '#fff', 'center'); txt(g, 'final_FINAL_v7.mp4', sw / 2, 132, F(600, 40), '#cfd6ff', 'center');
  rr(g, 130, 172, sw - 260, 26, 13); g.fillStyle = '#14151b'; g.fill(); const pw = (sw - 260) * .86; g.save(); rr(g, 130, 172, pw, 26, 13); g.clip(); g.fillStyle = '#5b8cff'; g.fillRect(130, 172, pw, 26); const sx = 130 + ((t * .7) % 1) * (pw + 160) - 80; gr = g.createLinearGradient(sx, 0, sx + 80, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(sx, 172, 80, 26); g.restore();
  txt(g, 'Rendering' + '.'.repeat(1 + Math.floor(t * 1.5) % 3), sw / 2, 228, F(500, 26), '#9aa0b8', 'center');
  g.restore(); g.restore(); g.filter = 'none';
}
// draw a flat canvas as a receding plane: narrower and squashed toward the top (the far end)
function plane(g, src, cx, top, sTop, sBot, vTop, vBot) {
  const h = src.height, w = src.width, st = 3; let y = top;
  for (let sy = 0; sy < h; sy += st) { const u = sy / h, s = lerp(sTop, sBot, u), dy = st * lerp(vTop, vBot, u); g.drawImage(src, 0, sy, w, st, cx - w * s / 2, y, w * s, dy + .7); y += dy; }
  return y;
}
function photoCard(g, t) {
  const [a, b] = T.preview; if (t < a || t > b + .3) return; const u = back((t - a) / .45), o = eio((t - (b - .05)) / .35), k = u * (1 - o); if (k <= 0) return;
  const cw = 760, chh = 950, x0 = lerp(1120, 100, k), y0 = lerp(700, 65, k), s = lerp(.25, 1, k);
  g.save(); g.globalAlpha = cl(k * 2.5); g.translate(x0, y0); g.scale(s, s); g.rotate(-.012 * k);
  g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 60; g.shadowOffsetY = 30; rr(g, 0, 0, cw, chh, 44); g.fillStyle = '#1d1d23'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
  const iw = 700, ih = 394, ix = 30; let y = 30;
  txt(g, 'what I send', ix + 8, y + 30, F(700, 46), '#b9b9c4'); y += 66; g.save(); rr(g, ix, y, iw, ih * .82, 22); g.clip(); g.filter = 'saturate(.8) brightness(.9)'; g.drawImage(raw, 0, 40, 800, 369, ix, y, iw, ih * .82); g.filter = 'none'; g.restore(); y += ih * .82 + 22;
  txt(g, 'what comes back', ix + 8, y + 30, F(800, 46), '#fff'); g.fillStyle = RED; g.beginPath(); g.arc(ix + 448, y + 32, 9, 0, 7); g.fill(); y += 66;
  const z = 1 + .04 * cl((t - a) / (b - a)); g.save(); rr(g, ix, y, iw, ih, 22); g.clip(); g.drawImage(edit, 400 - 400 / z, 225 - 225 / z, 800 / z, 450 / z, ix, y, iw, ih); g.restore(); rr(g, ix, y, iw, ih, 22); g.lineWidth = 5; g.strokeStyle = RED; g.stroke();
  g.restore();
}
function endCard(g, t) {
  const u = eio((t - T.card) / .75); if (u <= 0) return; const x = lerp(900, 0, u), y = lerp(640, 0, u), w = lerp(600, W, u), h = lerp(210, H, u), r = lerp(40, 0, u);
  g.save(); rr(g, x, y, w, h, r); g.clip(); let gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#24242b'); gr.addColorStop(1, '#101014'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  gr = g.createRadialGradient(x + w / 2, y + h * 1.1, 20, x + w / 2, y + h * 1.1, w * .7); gr.addColorStop(0, `rgba(227,23,55,${.34 * u})`); gr.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  const s = w / W, tt = t - T.card; g.translate(x, y); g.scale(s, s);
  // the link preview, full frame
  const mk = back((tt - .3) / .5); pmark(g, 960 - 190, 232, 150 * (.6 + .4 * mk)); txt(g, 'POWER', 960 - 86, 236, F(900, 124), '#fff', 'left', 4);
  txt(g, 'Content that commands attention.', 960, 352, F(500, 40), '#a0a0aa', 'center');
  const uu = eo((tt - .45) / .5); g.globalAlpha = uu; txt(g, 'powerstudios.online', 960, 520 + (1 - uu) * 30, F(800, 142), '#fff', 'center', -2); g.font = F(800, 142); g.letterSpacing = '-2px'; const tw = g.measureText('powerstudios.online').width; g.fillStyle = RED; g.fillRect(960 - tw / 2, 612, tw * eo((tt - .7) / .6), 10);
  const u3 = eo((tt - .9) / .5); g.globalAlpha = u3; g.font = F(700, 56); g.letterSpacing = '0px'; const p1 = 'First edit in 24 hours. ', p2 = 'Unlimited revisions.', w1 = g.measureText(p1).width, w2 = g.measureText(p2).width; txt(g, p1, 960 - (w1 + w2) / 2, 716, F(700, 56), '#fff'); txt(g, p2, 960 - (w1 + w2) / 2 + w1, 716, F(700, 56), YEL);
  g.globalAlpha = 1;
  // one last text
  if (t >= T.sleepDots && t < T.sleep) dots(g, 180, 868, t);
  if (t >= T.sleep) { const a = t - T.sleep, sc = .8 + .2 * back(a / .22); g.save(); g.globalAlpha = cl(a / .1); g.translate(180, 958); g.scale(sc, sc); rr(g, 0, -100, 232, 100, 44); g.fillStyle = '#2f2f37'; g.fill(); txt(g, 'sleep.', 36, -48, F(500, 54), '#fff'); g.restore(); }
  g.restore();
}
window.boot = async (c) => {
  C = c; T = c.T; M = c.M; out = cv(W, H); g0 = ctx(out); PS = cv(SW, SH); ps = ctx(PS); PHc = cv(PW, PHH); ph = ctx(PHc); LC = cv(520, 520); lc = ctx(LC);
  await Promise.all([500, 600, 700, 800, 900].map(w => document.fonts.load(`${w} 40px Mont`))); await document.fonts.ready;
  raw = await loadImg('raw.jpg'); edit = await loadImg('edit.jpg'); layout(); buildBG();
  grainC = cv(512, 512); const gg = ctx(grainC), id = gg.createImageData(512, 512); let s = 777; for (let i = 0; i < id.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = s >>> 24; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gg.putImageData(id, 0, 0);
  return { ok: 1, frames: Math.round(c.D * c.FPS), lines: items.map(i => i.lines ? i.lines.length : 0).join('') };
};
window.frame = (i, q) => {
  const g = g0, t = i / C.FPS; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  const lid = cl((t - T.lid[0]) / (T.lid[1] - T.lid[0])), lapOn = 1 - eio(lid), focus = eio((t - T.focus[0]) / .5) * (1 - eio((t - T.focus[1]) / .6)), on = cl((t - T.wake) / .18);
  // vibration: every incoming text shakes the phone on the desk
  let vib = 0; for (const m of M) if (m.who === 'U' && t >= m.t && t < m.t + .32) vib = Math.max(vib, (1 - (t - m.t) / .32) * (m.t < 1 ? 1.6 : .8)); if (t >= T.wake && t < T.wake + .3) vib = Math.max(vib, 1.5 * (1 - (t - T.wake) / .3));
  const vx = Math.sin(t * 2 * Math.PI * 21) * 3.2 * vib, vr = Math.sin(t * 2 * Math.PI * 21 + 1) * .0035 * vib;
  // camera: one slow push toward the phone, a breath of handheld
  const z = 1.0 + .055 * eio(t / 34) + .035 * eio((t - 34.8) / 1.6), camx = 1180, camy = 600, hx = Math.sin(t * .55) * 5 + Math.sin(t * 1.3) * 2, hy = Math.cos(t * .47) * 4;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(camx + hx, camy + hy); g.scale(z, z); g.translate(-camx, -camy);
  g.drawImage(BG, -100, -60);
  // light from the laptop and from the phone, falling on the desk
  g.save(); g.globalCompositeOperation = 'screen';
  let gr = g.createRadialGradient(470, 520, 40, 470, 520, 900); const fl = .92 + .08 * Math.sin(t * 13) * Math.sin(t * 3.1); gr.addColorStop(0, `rgba(110,140,255,${.5 * lapOn * fl})`); gr.addColorStop(.5, `rgba(70,90,200,${.17 * lapOn})`); gr.addColorStop(1, 'rgba(60,80,200,0)'); g.fillStyle = gr; g.fillRect(-200, -200, 2400, 1500);
  gr = g.createRadialGradient(2050, -80, 60, 2050, -80, 1300); gr.addColorStop(0, 'rgba(255,170,90,.42)'); gr.addColorStop(.5, 'rgba(255,150,70,.12)'); gr.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = gr; g.fillRect(-200, -200, 2400, 1500);
  gr = g.createRadialGradient(1235, 560, 200, 1235, 560, 880); gr.addColorStop(0, `rgba(190,205,255,${.30 * on})`); gr.addColorStop(.55, `rgba(150,160,230,${.09 * on})`); gr.addColorStop(1, 'rgba(120,130,220,0)'); g.fillStyle = gr; g.fillRect(-200, -200, 2400, 1500);
  g.restore();
  drawLaptop(t, lid, focus); g.drawImage(LC, 20, 30, 1040, 1040);
  // the phone
  drawScreen(t); drawPhone(t);
  g.save(); g.translate(1235 + vx, 560); g.rotate(-.045 + vr); g.translate(-1235, -560);
  g.save(); g.filter = 'blur(22px)'; g.fillStyle = 'rgba(0,0,0,.75)'; g.beginPath(); g.moveTo(1235 - 372 + 26, 60); g.lineTo(1235 + 372 + 40, 60); g.lineTo(1235 + 414 + 50, 1200); g.lineTo(1235 - 414 + 30, 1200); g.closePath(); g.fill(); g.restore();
  plane(g, PHc, 1235, 26, .885, 1.0, .86, 1.0);
  g.restore();
  photoCard(g, t);
  g.restore();
  // the room: darker once the lid is shut
  const dark = .3 * eio(lid); if (dark > 0) { g.fillStyle = `rgba(0,0,4,${dark})`; g.fillRect(0, 0, W, H); }
  gr = g.createRadialGradient(1180, 560, 420, 1100, 560, 1250); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${.62 + .2 * eio(lid)})`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  endCard(g, t);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .08; const gx = Math.floor(hash(i, 11) * 256), gy = Math.floor(hash(i, 12) * 256); for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) g.drawImage(grainC, x, y); g.restore();
  if (t < .5) { g.fillStyle = `rgba(0,0,0,${.6 * (1 - t / .5)})`; g.fillRect(0, 0, W, H); }
  window.lastMs = 0; return out.toDataURL('image/jpeg', q);
};
