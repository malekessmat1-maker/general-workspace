// A TEXT FROM YOU, NEXT MONTH v2: the conversation as large overlays on real footage of one person at his desk at night. Every frame is a pure function of the frame index (CPU canvas 2D).
const W = 1920, H = 1080, RED = '#E31737', YEL = '#FFD400';
const PMARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const CX = 1110, SW = 780, CHAT_TOP = 168, CHAT_BOT = 912, FS = 52, LH = 66, PADX = 32, PADY = 22, MAXT = 600, LINKPOS = [1270, 60];
let C, T, M, SHOTS, out, g0, ps, grainC, raw, edit, items = [], imgCache = {};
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
    if (m.kind === 'photo') { it.w = 610; it.h = 276; }
    else if (m.kind === 'link') { it.w = 610; it.h = 226; }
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
function dots(g, x, y, t) { rr(g, x, y, 132, 80, 40); g.fillStyle = 'rgba(38,38,46,.94)'; g.fill(); for (let k = 0; k < 3; k++) { const a = .35 + .65 * Math.max(0, Math.sin(t * 7 - k * .9)); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x + 38 + k * 28, y + 40 - 5 * Math.max(0, Math.sin(t * 7 - k * .9)), 9, 0, 7); g.fill(); } }
function bubble(g, it, x, y, t) {
  const m = it.m, age = t - m.t, s = .82 + .18 * back(age / .22), a = cl(age / .1), ox = it.U ? x : x + it.w, oy = y + it.h;
  g.save(); g.globalAlpha *= a; g.translate(ox, oy); g.scale(s, s); g.translate(-ox, -oy);
  if (m.kind === 'photo') {
    rr(g, x, y, it.w, it.h, 34); g.fillStyle = '#2a2a31'; g.fill(); g.save(); rr(g, x + 10, y + 10, it.w - 20, it.h - 20, 26); g.clip(); const hw = (it.w - 20) / 2, ih = it.h - 20;
    g.drawImage(raw, 170, 0, 460, 450, x + 10, y + 10, hw - 2, ih); g.drawImage(edit, 300, 0, 460, 450, x + 10 + hw + 2, y + 10, hw - 2, ih);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x + 10, y + ih - 36, it.w - 20, 46); g.restore();
    txt(g, 'what I send', x + 10 + hw / 2, y + ih - 12, F(600, 27), '#fff', 'center'); txt(g, 'what comes back', x + 10 + hw * 1.5, y + ih - 12, F(600, 27), '#fff', 'center');
  } else if (m.kind === 'link') {
    rr(g, x, y, it.w, it.h, 34); g.fillStyle = '#2a2a31'; g.fill(); rr(g, x + 12, y + 12, it.w - 24, 112, 24); g.fillStyle = '#0e0e11'; g.fill(); pmark(g, x + 72, y + 68, 76); txt(g, 'POWER', x + 128, y + 54, F(900, 46), '#fff', 'left', 2); txt(g, 'Content that commands attention.', x + 128, y + 96, F(500, 24), '#a0a0aa');
    txt(g, 'powerstudios.online', x + 26, y + 174, F(700, 50), '#6db4ff'); const tw = g.measureText('powerstudios.online').width; g.fillStyle = '#6db4ff'; g.fillRect(x + 26, y + 202, tw, 3);
  } else {
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10; rr(g, x, y, it.w, it.h, Math.min(40, it.h / 2)); g.fillStyle = it.U ? 'rgba(38,38,46,.96)' : '#E31737'; g.fill(); g.restore(); rr(g, x, y, it.w, it.h, Math.min(40, it.h / 2)); if (it.U) g.fillStyle = 'rgba(38,38,46,.96)'; else { const gr = g.createLinearGradient(0, y, 0, y + it.h); gr.addColorStop(0, '#F02645'); gr.addColorStop(1, '#D0102E'); g.fillStyle = gr; } g.fill();
    it.lines.forEach((l, k) => txt(g, l, x + PADX, y + PADY + LH * (k + .5) + 2, F(500, FS), '#fff'));
  }
  g.restore();
  if (!it.U && age > .45) { g.save(); g.globalAlpha *= cl((age - .45) / .2) * .85; txt(g, 'Delivered', SW - 70, y + it.h + 23, F(600, 26), '#c9c9d2', 'right'); g.strokeStyle = '#c9c9d2'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; for (const dx of [0, 10]) { g.beginPath(); g.moveTo(SW - 60 + dx, y + it.h + 23); g.lineTo(SW - 54 + dx, y + it.h + 29); g.lineTo(SW - 43 + dx, y + it.h + 16); g.stroke(); } g.restore(); }
}
function inputState(t) {                   // what is in the input bar right now
  let s = '', active = false;
  for (const m of M) { if (m.who !== 'Y') continue;
    if (m.draft) { const d = m.draft; if (t >= d.typ[0] && t < d.dele[1]) { active = true; const n = t < d.typ[1] ? Math.ceil(d.text.length * (t - d.typ[0]) / (d.typ[1] - d.typ[0])) : t < d.dele[0] ? d.text.length : Math.floor(d.text.length * (1 - (t - d.dele[0]) / (d.dele[1] - d.dele[0]))); s = d.text.slice(0, n); } }
    if (t >= m.typ[0] && t < m.t) { active = true; s = m.text.slice(0, Math.ceil(m.text.length * cl((t - m.typ[0]) / (m.typ[1] - m.typ[0])))); }
  }
  return [s, active];
}

function chat(g, t) {                       // the conversation column, right side of frame
  const aIn = cl((t - T.buzz - .25) / .35), aOut = 1 - cl((t - T.chatOut) / .45), A = aIn * aOut; if (aIn <= 0) return;
  // a soft scrim so the type always reads
  let gr = g.createLinearGradient(780, 0, 1920, 0); gr.addColorStop(0, 'rgba(4,5,10,0)'); gr.addColorStop(.42, `rgba(4,5,10,${.60 * A})`); gr.addColorStop(1, `rgba(4,5,10,${.74 * A})`); g.fillStyle = gr; g.fillRect(780, 0, 1140, H);
  g.save(); g.translate(CX, 0);
  let total = 0; const hs = items.map(it => { const h = slotH(it, t); total += h; return h; });
  const areaH = CHAT_BOT - CHAT_TOP - 10; let y = CHAT_TOP + 20 + Math.min(0, areaH - 20 - total), linkY = null;
  g.save(); g.globalAlpha = A; g.beginPath(); g.rect(-40, CHAT_TOP, SW + 80, CHAT_BOT - CHAT_TOP + 40); g.clip();
  items.forEach((it, k) => {
    const m = it.m, h = hs[k]; if (h <= 0) return; const x = it.U ? 16 : SW - 16 - it.w;
    if (m.kind === 'link') linkY = y;
    if (y + h > CHAT_TOP - 20 && y < CHAT_BOT) { const fade = cl((y + h - CHAT_TOP) / 70); g.save(); g.globalAlpha = A * fade * (m.kind === 'link' && t > T.chatOut ? 0 : 1); if (t < m.t) { g.globalAlpha *= cl((t - m.dots) / .12); dots(g, 16, y, t); } else bubble(g, it, x, y, t); g.restore(); }
    y += h;
  });
  g.restore();
  // header chip: who is texting
  const rn = cl((t - T.rename) / .5), named = t >= T.rename + .22; g.font = F(800, 50); g.letterSpacing = '0px'; const nw = g.measureText(named ? 'You, next month' : 'Unknown').width, hw = Math.max(560, 136 + nw + 44);
  g.save(); g.globalAlpha = A; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 24; g.shadowOffsetY = 8; rr(g, 16, 40, hw, 112, 56); g.fillStyle = 'rgba(22,22,28,.86)'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
  g.beginPath(); g.arc(74, 96, 42, 0, 7); g.fillStyle = named ? RED : '#4a4a56'; g.fill(); txt(g, named ? 'Y' : '?', 74, 99, F(800, 44), '#fff', 'center');
  if (rn > 0 && rn < 1) { g.save(); g.globalAlpha = A * Math.sin(Math.PI * rn) * .95; rr(g, 126, 52, nw + 22, 60, 16); g.fillStyle = YEL; g.fill(); g.restore(); }
  const sc = 1 + .06 * Math.sin(Math.PI * rn); g.save(); g.translate(136, 82); g.scale(sc, sc); txt(g, named ? 'You, next month' : 'Unknown', 0, 0, F(800, 50), rn > 0 && rn < 1 ? '#0B0B0D' : '#fff'); g.restore();
  txt(g, named ? 'saved to contacts  ·  2:47 AM' : 'not in your contacts  ·  2:47 AM', 136, 126, F(500, 26), '#b4b4be');
  g.restore();
  // the draft being typed
  const [s, act] = inputState(t); let sp = 0; for (const m of M) if (m.who === 'Y' && t >= m.t && t < m.t + .2) sp = 1 - (t - m.t) / .2;
  if (act || sp > 0) {
    g.save(); g.globalAlpha = A * (act ? 1 : sp); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 22; g.shadowOffsetY = 8; rr(g, 16, 942, SW - 130, 96, 48); g.fillStyle = 'rgba(22,22,28,.9)'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 3; g.strokeStyle = 'rgba(227,23,55,.9)'; g.stroke();
    g.save(); rr(g, 16, 942, SW - 130, 96, 48); g.clip(); g.font = F(500, 48); const tw = g.measureText(s).width, ox = Math.min(0, SW - 200 - tw); txt(g, s, 52 + ox, 992, F(500, 48), '#fff'); if (act && Math.sin(t * 9) > -.3) { g.fillStyle = '#fff'; g.fillRect(56 + ox + tw, 964, 3, 54); } g.restore();
    g.beginPath(); g.arc(SW - 62, 990, 46 * (1 - .12 * sp), 0, 7); g.fillStyle = RED; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(SW - 62, 1012); g.lineTo(SW - 62, 970); g.moveTo(SW - 80, 988); g.lineTo(SW - 62, 970); g.lineTo(SW - 44, 988); g.stroke(); g.restore();
  }
  g.restore();
  // after the last text, only the link stays, parked top right, until it opens
  if (t > T.chatOut && t < T.card + .05 && linkY != null) { const u = eio((t - T.chatOut) / .6), it = items.find(i => i.m.kind === 'link'); g.save(); g.translate(lerp(CX + 16, LINKPOS[0], u), lerp(linkY, LINKPOS[1], u)); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12; rr(g, 0, 0, it.w, it.h, 34); g.fillStyle = '#26262e'; g.fill(); g.shadowColor = 'transparent'; bubble(g, it, 0, 0, t); g.restore(); }
}
function exportChip(g, t) {                 // the render that will not finish, as a lower third
  const a = Math.min(cl((t - .25) / .3), 1 - cl((t - 4.0) / .4)), b = Math.min(cl((t - 36.5) / .3), 1 - cl((t - T.lid[1]) / .18)), A = Math.max(a, b, 0); if (A <= 0) return;
  g.save(); g.globalAlpha = A; g.translate(70, 892 + (1 - A) * 20); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 24; g.shadowOffsetY = 8; rr(g, 0, 0, 640, 132, 30); g.fillStyle = 'rgba(22,22,28,.86)'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 7; g.beginPath(); g.arc(62, 54, 24, 0, 7); g.stroke(); g.strokeStyle = '#7fa8ff'; g.lineCap = 'round'; g.beginPath(); g.arc(62, 54, 24, t * 4, t * 4 + 1.6); g.stroke();
  txt(g, 'EXPORT ATTEMPT 4', 108, 30, F(700, 24), '#b4b4be', 'left', 2); txt(g, 'final_FINAL_v7.mp4', 106, 70, F(700, 44), '#fff');
  rr(g, 34, 104, 572, 12, 6); g.fillStyle = 'rgba(255,255,255,.14)'; g.fill(); const pw = 572 * .86; g.save(); rr(g, 34, 104, pw, 12, 6); g.clip(); g.fillStyle = '#7fa8ff'; g.fillRect(34, 104, pw, 12); const sx = 34 + ((t * .7) % 1) * (pw + 120) - 60, gr = g.createLinearGradient(sx, 0, sx + 60, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(sx, 104, 60, 12); g.restore();
  g.restore();
}
function photoCard(g, t) {
  const [a, b] = T.preview; if (t < a || t > b + .3) return; const u = back((t - a) / .45), o = eio((t - (b - .05)) / .35), k = u * (1 - o); if (k <= 0) return;
  const cw = 760, chh = 950, x0 = lerp(1160, 80, k), y0 = lerp(620, 65, k), s = lerp(.25, 1, k);
  g.save(); g.globalAlpha = cl(k * 2.5); g.translate(x0, y0); g.scale(s, s); g.rotate(-.012 * k);
  g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 60; g.shadowOffsetY = 30; rr(g, 0, 0, cw, chh, 44); g.fillStyle = '#1d1d23'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
  const iw = 700, ih = 394, ix = 30; let y = 30;
  txt(g, 'what I send', ix + 8, y + 30, F(700, 46), '#b9b9c4'); y += 66; g.save(); rr(g, ix, y, iw, ih * .82, 22); g.clip(); g.filter = 'saturate(.8) brightness(.9)'; g.drawImage(raw, 0, 40, 800, 369, ix, y, iw, ih * .82); g.filter = 'none'; g.restore(); y += ih * .82 + 22;
  txt(g, 'what comes back', ix + 8, y + 30, F(800, 46), '#fff'); g.fillStyle = RED; g.beginPath(); g.arc(ix + 448, y + 32, 9, 0, 7); g.fill(); y += 66;
  const z = 1 + .04 * cl((t - a) / (b - a)); g.save(); rr(g, ix, y, iw, ih, 22); g.clip(); g.drawImage(edit, 400 - 400 / z, 225 - 225 / z, 800 / z, 450 / z, ix, y, iw, ih); g.restore(); rr(g, ix, y, iw, ih, 22); g.lineWidth = 5; g.strokeStyle = RED; g.stroke();
  g.restore();
}
function endCard(g, t) {
  const u = eio((t - T.card) / .75); if (u <= 0) return; const x = lerp(LINKPOS[0], 0, u), y = lerp(LINKPOS[1], 0, u), w = lerp(610, W, u), h = lerp(226, H, u), r = lerp(40, 0, u);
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

const loadShot = (id, k) => { const key = id + k; if (!imgCache[key]) { imgCache[key] = loadImg(`shots/${id}/${String(k).padStart(4, '0')}.jpg`); const ks = Object.keys(imgCache); if (ks.length > 12) delete imgCache[ks[0]]; } return imgCache[key]; };
window.boot = async (c) => {
  C = c; T = c.T; M = c.M; SHOTS = c.SHOTS; out = cv(W, H); g0 = ctx(out); ps = g0;
  await Promise.all([500, 600, 700, 800, 900].map(w => document.fonts.load(`${w} 40px Mont`))); await document.fonts.ready;
  raw = await loadImg('raw.jpg'); edit = await loadImg('edit.jpg'); layout();
  grainC = cv(512, 512); const gg = ctx(grainC), id = gg.createImageData(512, 512); let s = 777; for (let i = 0; i < id.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = s >>> 24; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gg.putImageData(id, 0, 0);
  return { ok: 1, frames: Math.round(c.D * c.FPS), lines: items.map(i => i.lines ? i.lines.length : 0).join('') };
};
window.frame = async (i, q) => {
  const g = g0, t = i / C.FPS; let sh = SHOTS[SHOTS.length - 1]; for (const s of SHOTS) if (t >= s.t[0] - 1e-6 && t < s.t[1] - 1e-6) { sh = s; break; }
  const k = Math.min(Math.round((sh.t[1] - sh.t[0]) * C.FPS) - 1, Math.round((t - sh.t[0]) * C.FPS)), img = await loadShot(sh.id, k);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  // the phone buzzing on the desk shakes the frame a touch
  let vib = 0; if (t >= T.buzz && t < T.buzz + .5) vib = 1 - (t - T.buzz) / .5; const vx = Math.sin(t * 2 * Math.PI * 21) * 3 * vib;
  g.drawImage(img, vx - 4, -2, W + 8, H + 4);
  // the room: darker once the laptop is shut
  const dark = .42 * eio((t - T.lid[1] + .05) / .5); if (dark > 0) { g.fillStyle = `rgba(2,3,8,${dark})`; g.fillRect(0, 0, W, H); }
  let gr = g.createRadialGradient(W / 2, H / 2, 520, W / 2, H / 2, 1250); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // 2:47 AM, over the first shot
  const ca = Math.min(cl((t - .15) / .4), 1 - cl((t - 2.3) / .4)); if (ca > 0) { g.save(); g.globalAlpha = ca; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 20; txt(g, '2:47 AM', 76, 104, F(300, 96), '#fff', 'left', 2); g.restore(); }
  exportChip(g, t); chat(g, t); photoCard(g, t); endCard(g, t);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .07; const gx = Math.floor(hash(i, 11) * 256), gy = Math.floor(hash(i, 12) * 256); for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) g.drawImage(grainC, x, y); g.restore();
  if (t < .4) { g.fillStyle = `rgba(0,0,0,${.7 * (1 - t / .4)})`; g.fillRect(0, 0, W, H); }
  window.lastMs = 0; return out.toDataURL('image/jpeg', q);
};
