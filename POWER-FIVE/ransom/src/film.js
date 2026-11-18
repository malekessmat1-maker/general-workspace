// WE HAVE YOUR FOOTAGE: a ransom note as a paper collage, animated on twos (12 fps poses inside 30 fps). Every frame is a pure function of the frame index.
const W = 1920, H = 1080, M = 18;
const RED = '#E31737', YEL = '#FFD400', NB = '#0B0B0D';
const PMARK = 'M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z';
let C, B, T, out, octx, P = [], MK = [], clips = {}, matPat, noiseC, dotPat, lightC, grainC, STAMP, capR = {};
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
const eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const loadImg = p => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + p)); i.src = p; });

const FONTS = [['Anton', 400], ['Abril Fatface', 400], ['Alfa Slab One', 400], ['Archivo Black', 400], ['Bebas Neue', 400], ['Black Ops One', 400], ['Bungee', 400], ['DM Serif Display', 400], ['Oswald', 700], ['Playfair Display', 900],
  ['Roboto Slab', 900], ['Rubik Mono One', 400], ['Rye', 400], ['Stardos Stencil', 700], ['Ultra', 400], ['Bangers', 400], ['Special Elite', 400], ['Courier Prime', 700], ['Lobster', 400], ['Permanent Marker', 400]];
const PAPERS = [{ col: '#f6f3ea', ink: '#111', kind: 'card' }, { col: '#e8e1cd', ink: '#141414', kind: 'news' }, { col: YEL, ink: '#111', kind: 'card' }, { col: RED, ink: '#fff', kind: 'gloss' }, { col: '#131316', ink: '#fff', kind: 'gloss' },
  { col: '#131316', ink: YEL, kind: 'card' }, { col: '#c39a62', ink: '#141210', kind: 'kraft' }, { col: '#12807f', ink: '#fff', kind: 'mag' }, { col: '#f4a9bb', ink: '#111', kind: 'mag' }, { col: '#1c4fae', ink: '#fff', kind: 'mag' },
  { col: '#f28c28', ink: '#111', kind: 'mag' }, { col: '#c4e6cb', ink: '#111', kind: 'card' }, { col: '#f6ecd2', ink: '#c8102e', kind: 'news' }, { col: '#fdfdfb', ink: '#111', kind: 'gloss' }, { col: '#e8e1cd', ink: '#141414', kind: 'news' }, { col: '#f6f3ea', ink: RED, kind: 'card' }];

// ---------- paper sprites ----------
function polyPath(w, h, torn, r, jit) {
  const c = [[M + (r() - .5) * jit, M + (r() - .5) * jit], [M + w + (r() - .5) * jit, M + (r() - .5) * jit], [M + w + (r() - .5) * jit, M + h + (r() - .5) * jit], [M + (r() - .5) * jit, M + h + (r() - .5) * jit]];
  const p = new Path2D(); let first = true;
  for (let e = 0; e < 4; e++) {
    const a = c[e], b = c[(e + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const isTorn = torn === true || (Array.isArray(torn) && torn[e]); const n = isTorn ? Math.ceil(L / 5) : (r() < .5 ? 2 : 1); let d = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n; if (isTorn) { d = d * .8 + (r() - .5) * 3.2; if (r() < .04) d += (r() - .5) * 7; } else d = i ? (r() - .5) * 2.5 : 0;
      const k = Math.sin(Math.PI * u), x = a[0] + dx * u + nx * d * (i ? 1 : 0) * (isTorn ? 1 : k), y = a[1] + dy * u + ny * d * (i ? 1 : 0) * (isTorn ? 1 : k);
      first ? p.moveTo(x, y) : p.lineTo(x, y); first = false;
    }
  }
  p.closePath(); return p;
}
function shadowOf(c, blur) { const pad = blur * 3, s = cv(c.width + pad * 2, c.height + pad * 2), g = s.getContext('2d'); g.filter = `blur(${blur}px) brightness(0)`; g.drawImage(c, pad, pad); return { c: s, pad }; }
function mk(w, h, o, draw) {                    // a cut or torn piece of paper, lit from the top left
  const r = rng(o.seed || 1), c = cv(w + 2 * M, h + 2 * M), g = c.getContext('2d'), path = polyPath(w, h, o.torn, r, o.jit === undefined ? Math.min(w, h) * .09 : o.jit);
  if (o.torn) { g.save(); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#f3eee2'; g.stroke(path); g.fillStyle = '#f3eee2'; g.fill(path); g.restore(); }
  g.save(); g.clip(path); g.fillStyle = o.col; g.fillRect(0, 0, c.width, c.height);
  if (o.kind == 'mag') { const gr = g.createLinearGradient(0, 0, c.width, c.height); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); g.save(); g.rotate(.26); g.globalAlpha = .2; g.fillStyle = dotPat; g.fillRect(-c.width, -c.height, c.width * 3, c.height * 3); g.restore(); }
  if (o.kind == 'news') { g.fillStyle = 'rgba(40,36,30,.13)'; for (let y = 6 + r() * 8; y < c.height; y += 11) for (let x = -r() * 30; x < c.width;) { const l = 8 + r() * 34; g.fillRect(x, y, l, 3.2); x += l + 5; } }
  if (o.kind == 'kraft') { g.strokeStyle = 'rgba(70,45,20,.22)'; g.lineWidth = .8; for (let i = 0; i < w * h / 500; i++) { const x = r() * c.width, y = r() * c.height, a = r() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); } }
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = o.kind == 'gloss' ? .12 : .3; g.fillStyle = g.createPattern(noiseC, 'repeat'); g.save(); g.translate(r() * 200, r() * 200); g.fillRect(-200, -200, c.width + 400, c.height + 400); g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (draw) draw(g, w, h, r);
  if (o.kind == 'gloss') { const gr = g.createLinearGradient(0, 0, c.width * .7, c.height); gr.addColorStop(.2, 'rgba(255,255,255,0)'); gr.addColorStop(.42, 'rgba(255,255,255,.22)'); gr.addColorStop(.55, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); }
  const a = r() * 6.3, gr = g.createLinearGradient(c.width / 2 - Math.cos(a) * w / 2, c.height / 2 - Math.sin(a) * h / 2, c.width / 2 + Math.cos(a) * w / 2, c.height / 2 + Math.sin(a) * h / 2); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.16)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);   // curl
  g.lineWidth = 3; g.save(); g.translate(1.4, 1.4); g.strokeStyle = 'rgba(255,255,255,.45)'; g.stroke(path); g.restore(); g.save(); g.translate(-1.4, -1.4); g.strokeStyle = 'rgba(0,0,0,.28)'; g.stroke(path); g.restore();
  g.restore();
  return { c, w: c.width, h: c.height, s1: shadowOf(c, 3), s2: shadowOf(c, 13) };
}
const fontStr = (f, px) => `${f[1]} ${px}px "${f[0]}"`;
function capRatio(f) { const k = f[0] + f[1]; if (!capR[k]) { const g = cv(4, 4).getContext('2d'); g.font = fontStr(f, 200); capR[k] = g.measureText('H').actualBoundingBoxAscent / 200; } return capR[k]; }
function textPiece(text, o) {                   // text on a scrap; capH is the cap height in px
  const f = o.font, fs = o.capH / capRatio(f), m = cv(4, 4).getContext('2d'); m.font = fontStr(f, fs); if (o.ls) m.letterSpacing = o.ls + 'px';
  const tw = m.measureText(text).width, px = o.padX === undefined ? o.capH * .2 : o.padX, py = o.padY === undefined ? o.capH * .24 : o.padY, w = Math.max(tw + 2 * px, o.minW || 0), h = o.capH + 2 * py;
  return mk(w, h, o, (g, w, h, r) => {
    g.font = fontStr(f, fs); if (o.ls) g.letterSpacing = o.ls + 'px'; g.textBaseline = 'alphabetic'; const x = M + (w - tw) / 2, y = M + py + o.capH;
    if (o.kind == 'mag') { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,174,239,.75)'; g.fillText(text, x - 2.5, y + .5); g.fillStyle = 'rgba(236,0,140,.75)'; g.fillText(text, x + 2.5, y - .5); }
    g.fillStyle = o.ink; g.fillText(text, x, y);
  });
}
function dymo(text, col = '#16161a', capH = 46) {
  const f = ['Archivo Black', 400], fs = capH / capRatio(f), m = cv(4, 4).getContext('2d'); m.font = fontStr(f, fs); m.letterSpacing = '7px'; const tw = m.measureText(text).width, w = tw + 56, h = capH * 1.9;
  return mk(w, h, { col, kind: 'gloss', jit: 2, seed: text.length * 7 + 3 }, (g, w, h) => {
    const gr = g.createLinearGradient(0, M, 0, M + h); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(.25, 'rgba(255,255,255,.04)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w + 2 * M, h + 2 * M);
    g.font = fontStr(f, fs); g.letterSpacing = '7px'; const x = M + 30, y = M + h / 2 + capH / 2; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(text, x + 2, y + 2.5); g.shadowColor = 'rgba(255,255,255,.55)'; g.shadowBlur = 5; g.fillStyle = '#f4f4f2'; g.fillText(text, x, y); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.9)'; g.fillText(text, x - .8, y - .8);
  });
}
function tape(w = 150, h = 46, seed = 1) { const s = mk(w, h, { col: 'rgba(232,220,180,.78)', kind: 'gloss', jit: 3, torn: [0, 1, 0, 1], seed }, null); s.tape = 1; return s; }

// ---------- placing ----------
let SEED = 11, lastF = -1, lastP = -1; const R0 = rng(2024);
function style(o = {}) { let fi, pi; do fi = Math.floor(R0() * (o.letters ? 18 : 18)); while (fi == lastF); do pi = Math.floor(R0() * PAPERS.length); while (pi == lastP); lastF = fi; lastP = pi; return { font: FONTS[fi], ...PAPERS[pi] }; }
function add(s, x, y, rot, b, o = {}) { const p = { s, x, y, rot: rot * Math.PI / 180, b, from: o.from || [(R0() - .5) * 260, -180 - R0() * 120], id: P.length, ...o }; P.push(p); return p; }
function line(str, cx, cy, capH, b, o = {}) {      // mode L: every letter its own scrap; W: every word its own scrap
  const mode = o.mode || 'L', maxW = o.maxW || 1700;
  for (let pass = 0; pass < 6; pass++) {
    const save = [lastF, lastP]; const items = []; let x = 0; const words = str.split(' ');
    words.forEach((wd, wi) => {
      const units = mode == 'L' ? [...wd] : [wd];
      units.forEach(u => { const punct = /^[.,:']$/.test(u); const st = style(); if (punct) st.font = FONTS[3]; const s = textPiece(u, { ...st, capH: capH * (0.9 + R0() * .22), torn: R0() < .45, seed: ++SEED, padX: mode == 'L' ? capH * (punct ? .12 : .17) : capH * .26 }); items.push({ s, x: x + (s.w - 2 * M) / 2, wi }); x += (s.w - 2 * M) + (mode == 'L' ? -capH * .02 : capH * .16); });
      x += mode == 'L' ? capH * .42 : capH * .1;
    });
    const tot = x - (mode == 'L' ? capH * .42 : capH * .26);
    if (pass < 5 && tot > maxW) { capH *= Math.max(.8, maxW / tot * .98); lastF = save[0]; lastP = save[1]; continue; }
    const x0 = o.left !== undefined ? o.left : cx - tot / 2; const res = [];
    items.forEach((it, i) => { const bb = Array.isArray(b) ? b[Math.min(it.wi, b.length - 1)] : b; res.push(add(it.s, x0 + it.x, cy + (R0() - .5) * capH * .12, (o.rot || 0) + (R0() - .5) * (mode == 'L' ? 11 : 5), bb, { dp: mode == 'L' ? Math.floor((Array.isArray(b) ? i % 4 : i) * .5) : it.wi, ...(o.extra || {}) })); });
    return { tot, capH, res };
  }
}
function polaroid(clip, cx, cy, pw, ph, rot, b, o = {}) {
  const bw = pw * .045, bot = pw * (o.bot || .16), s = mk(pw + 2 * bw, ph + bw + bot, { col: '#f3f0e8', kind: 'card', jit: 3, seed: ++SEED }, (g) => { g.fillStyle = '#0c0c0e'; g.fillRect(M + bw, M + bw, pw, ph); });
  return add(s, cx, cy, rot, b, { photo: { clip, x: -pw / 2, y: -(ph + bw + bot) / 2 + bw, w: pw, h: ph }, from: o.from || [500, -260], ...o });
}
function arrow(x0, y0, x1, y1, bend, b, w = 9) {
  const r = rng(Math.round(x0 + y1)), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), mx = (x0 + x1) / 2 - dy / L * bend, my = (y0 + y1) / 2 + dx / L * bend, pts = [];
  for (let i = 0; i <= 26; i++) { const u = i / 26, a = (1 - u) * (1 - u), c = 2 * u * (1 - u), d = u * u; pts.push([a * x0 + c * mx + d * x1 + (r() - .5) * 3, a * y0 + c * my + d * y1 + (r() - .5) * 3]); }
  const ang = Math.atan2(y1 - my, x1 - mx), hl = 40; MK.push({ pts, b, dur: .7, w });
  for (const s of [-1, 1]) MK.push({ pts: [[x1, y1], [x1 - Math.cos(ang + s * .5) * hl, y1 - Math.sin(ang + s * .5) * hl]], b: b + .6 + (s > 0 ? .2 : 0), dur: .2, w });
}

// ---------- props ----------
function props() {
  const flat = (c) => ({ c, w: c.width, h: c.height });
  { const c = cv(330, 330), g = c.getContext('2d'), r = rng(5); for (let i = 0; i < 90; i++) { const a0 = r() * 6.3; g.beginPath(); g.arc(165 + (r() - .5) * 3, 165 + (r() - .5) * 3, 128 + (r() - .5) * 7, a0, a0 + .4 + r() * 1.6); g.strokeStyle = `rgba(${150 + r() * 40},${105 + r() * 30},${60 + r() * 20},${.05 + r() * .12})`; g.lineWidth = 2 + r() * 7; g.stroke(); } PROP.ring = flat(c); }
  { const c = cv(600, 90), g = c.getContext('2d'); const body = g.createLinearGradient(0, 10, 0, 80); body.addColorStop(0, '#ff5b6e'); body.addColorStop(.3, '#e31737'); body.addColorStop(1, '#7c0a1c'); g.fillStyle = body; g.beginPath(); g.roundRect(70, 14, 400, 62, 14); g.fill(); g.fillStyle = '#f4f1ea'; g.fillRect(190, 14, 150, 62); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(190, 54, 150, 22); g.fillStyle = '#16161a'; g.font = '900 30px Mont'; g.fillText('RED', 232, 56);
    const cap = g.createLinearGradient(0, 8, 0, 84); cap.addColorStop(0, '#ff8794'); cap.addColorStop(.3, '#c8102e'); cap.addColorStop(1, '#5e0714'); g.fillStyle = cap; g.beginPath(); g.roundRect(455, 8, 135, 74, 12); g.fill(); g.fillStyle = '#22222a'; g.beginPath(); g.moveTo(70, 26); g.lineTo(28, 36); g.lineTo(6, 45); g.lineTo(28, 54); g.lineTo(70, 64); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(80, 22, 370, 5); PROP.marker = { c, w: 600, h: 90, s1: shadowOf(c, 4), s2: shadowOf(c, 16) }; }
  { const c = cv(760, 420), g = c.getContext('2d'); const blade = (flip) => { g.save(); g.translate(430, 210); g.rotate(flip * .2); const gr = g.createLinearGradient(0, -30, 0, 30); gr.addColorStop(0, '#e9edf0'); gr.addColorStop(.5, '#9aa3ab'); gr.addColorStop(1, '#5c646c'); g.fillStyle = gr; g.beginPath(); g.moveTo(-420, flip * 4); g.lineTo(-40, -24); g.lineTo(60, -18); g.lineTo(60, 22); g.lineTo(-60, 26); g.closePath(); g.fill(); g.strokeStyle = '#16161a'; g.lineWidth = 30; g.beginPath(); g.ellipse(190, flip * 62, 105, 62, flip * .32, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 5; g.beginPath(); g.ellipse(190, flip * 62 - 6, 105, 62, flip * .32, 3.4, 5.2); g.stroke(); g.restore(); };
    blade(-1); blade(1); g.fillStyle = '#3a4047'; g.beginPath(); g.arc(430, 210, 13, 0, 7); g.fill(); g.fillStyle = '#c9d0d6'; g.beginPath(); g.arc(428, 208, 5, 0, 7); g.fill(); PROP.scissors = { c, w: 760, h: 420, s1: shadowOf(c, 4), s2: shadowOf(c, 16) }; }
  { const fw = 190, n = 6, c = cv(n * fw + 20, 170), g = c.getContext('2d'); g.fillStyle = '#17110d'; g.fillRect(0, 0, c.width, 170); for (let i = 0; i < n; i++) { const im = clips[['imanraw', 'robraw', 'imanraw', 'robraw', 'imanraw', 'robraw'][i]][(i * 7) % 20]; g.globalAlpha = .82; g.drawImage(im, 14 + i * fw, 32, fw - 12, 106); g.globalAlpha = 1; }
    g.fillStyle = '#e9e4d6'; for (let x = 8; x < c.width; x += 27) { g.beginPath(); g.roundRect(x, 8, 15, 15, 3); g.fill(); g.beginPath(); g.roundRect(x, 147, 15, 15, 3); g.fill(); } g.globalCompositeOperation = 'destination-out'; for (let x = 8; x < c.width; x += 27) { g.beginPath(); g.roundRect(x + 1, 9, 13, 13, 3); g.fill(); g.beginPath(); g.roundRect(x + 1, 148, 13, 13, 3); g.fill(); } g.globalCompositeOperation = 'source-over';
    const gr = g.createLinearGradient(0, 0, c.width, 170); gr.addColorStop(.3, 'rgba(255,255,255,0)'); gr.addColorStop(.45, 'rgba(255,255,255,.16)'); gr.addColorStop(.6, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, c.width, 170); PROP.film = { c, w: c.width, h: 170, s1: shadowOf(c, 3), s2: shadowOf(c, 12) }; }
}
const PROP = {};
function makeStamp() {
  const c = cv(520, 300), g = c.getContext('2d'), r = rng(9), ink = '#cf1030'; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 10; g.beginPath(); g.roundRect(12, 12, 496, 276, 26); g.stroke(); g.lineWidth = 3; g.beginPath(); g.roundRect(28, 28, 464, 244, 16); g.stroke();
  g.save(); g.translate(52, 78); g.scale(1.44, 1.44); g.fill(new Path2D(PMARK), 'evenodd'); g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore();
  g.font = '900 70px Mont'; g.textBaseline = 'alphabetic'; g.fillText('POWER', 214, 146); g.fillRect(216, 172, 254, 6); g.font = '800 30px Mont'; g.letterSpacing = '5px'; g.fillText('WAS HERE', 218, 222);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { g.globalAlpha = .3 + r() * .7; g.beginPath(); g.arc(r() * 520, r() * 300, .4 + r() * r() * 3.2, 0, 7); g.fill(); } for (let i = 0; i < 12; i++) { g.globalAlpha = .35; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * 520, y = r() * 300; g.moveTo(x, y); g.lineTo(x + 40 + r() * 80, y + (r() - .5) * 14); g.stroke(); }
  return c;
}

// ---------- build the whole collage ----------
function build() {
  const t = T;
  // props (already on the mat)
  add(PROP.film, 1700, 1020, -9, -99, { lift: 3 }); add(PROP.ring, 240, 900, 0, -99, { flat: 1 }); add(PROP.scissors, 1760, 60, 158, -99, { lift: 7 });
  // Z1
  line('WE HAVE', 600, 205, 150, t.we, { maxW: 1000 });
  line('YOUR FOOTAGE.', 960, 520, 138, [t.your, t.footage], { maxW: 1720 });
  const p0 = polaroid('imanraw', 1490, 232, 500, 281, 5, t.pol0, { from: [620, -120], flatPhoto: 1 });
  add(dymo('TAKE 27', '#16161a', 44), 1490, 232 + 172, 3, t.take, { from: [80, 200] });
  add(tape(150, 44, 3), 1262, 92, -38, t.pol0 + .5, { from: [-60, -160] });
  line('IT IS SAFE.', 960, 850, 118, t.safe, { mode: 'W', maxW: 1300 });
  // Z2
  let ox = 2020, oy = 160;
  line('OUR DEMANDS:', ox + 800, oy + 150, 132, t.demands, { maxW: 1400 });
  add(PROP.marker, ox + 1640, oy + 250, -52, -99, { lift: 8 }); add(PROP.ring, ox + 1640, oy + 860, 0, -99, { flat: 1 });
  line('1. SEND US MORE.', 0, oy + 385, 80, t.d1, { mode: 'W', left: ox + 190, rot: -1.2, maxW: 1300 });
  line('2. DO NOT EDIT IT YOURSELF.', 0, oy + 560, 80, t.d2, { mode: 'W', left: ox + 240, rot: 1, maxW: 1520 });
  line('3. GO TO SLEEP.', 0, oy + 735, 80, t.d3, { mode: 'W', left: ox + 190, rot: -.8, maxW: 1300 });
  line('4. NO, REALLY. SLEEP.', 0, oy + 910, 80, [t.d4, t.d4, t.d4, t.d4b], { mode: 'W', left: ox + 240, rot: 1.2, maxW: 1500 });
  // Z3
  ox = 4040; oy = 0;
  line('PROOF OF LIFE:', ox + 960, 125, 112, t.proof, { maxW: 1500 });
  const pair = (X, ca, cb, ba, bb, bla, blb, portrait) => {
    if (!portrait) {
      polaroid(ca, X + 520, 525, 700, 394, -3, ba, { from: [-500, -300] }); polaroid(cb, X + 1385, 540, 700, 394, 2.5, bb, { from: [500, -300] });
      add(tape(170, 46, X), X + 952, 330, 6, bb + .5, { from: [0, -200] });
      add(dymo('BEFORE', '#16161a'), X + 520 - 150, 525 + 228, -4, bla, { from: [-100, 220] }); add(dymo('AFTER 24 HOURS', '#c8102e'), X + 1385 + 40, 540 + 228, 3, blb, { from: [100, 220] });
    } else {
      polaroid(ca, X + 420, 545, 340, 604, -3.5, ba, { from: [-500, -300], bot: .2 }); polaroid(cb, X + 900, 555, 340, 604, 2.5, bb, { from: [500, -300], bot: .2 });
      add(tape(150, 44, X), X + 660, 235, -5, bb + .5, { from: [0, -200] });
      add(dymo('BEFORE', '#16161a'), X + 330, 545 + 338, -4, bla, { from: [-100, 220] }); add(dymo('AFTER 24 HOURS', '#c8102e'), X + 990, 555 + 345, 3, blb, { from: [100, 220] });
    }
  };
  pair(ox, 'imanraw', 'imanlux', t.s1a, t.s1b, t.s1la, t.s1lb);
  line('CUT.', ox + 800, 952, 84, t.cut, { mode: 'W' }); arrow(ox + 905, 915, ox + 1085, 690, -40, t.cut + .3);
  line('GRADED.', ox + 1560, 960, 84, t.graded, { mode: 'W' }); arrow(ox + 1700, 900, ox + 1660, 700, 50, t.graded + .3);
  let X = ox + 1900; add(PROP.film, X + 960, 70, 4, -99, { lift: 3 });
  pair(X, 'robraw', 'robedit', t.s2a, t.s2b, t.s2la, t.s2lb);
  line('CAPTIONED.', X + 1080, 955, 90, t.captioned, { mode: 'W' }); arrow(X + 1370, 925, X + 1560, 500, 90, t.captioned + .3);
  X = ox + 3800; add(PROP.scissors, X + 1700, 1010, 20, -99, { lift: 7 });
  pair(X, 'lukeraw', 'lukeedit', t.s3a, t.s3b, t.s3la, t.s3lb, true);
  line('SCORED.', X + 1530, 290, 96, t.scored, { mode: 'W' }); arrow(X + 1235, 380, X + 1105, 450, -30, t.scored + .3);
  { const s = mk(560, 270, { col: '#c9a26b', kind: 'kraft', jit: 6, seed: 77 }, (g, w, h) => { g.fillStyle = '#17120e'; g.font = '400 62px "Special Elite"'; g.textAlign = 'center'; g.fillText('WE EVEN FIXED', M + w / 2 + 16, M + 118); g.fillText('THE AUDIO.', M + w / 2 + 16, M + 204); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(M + 40, M + h / 2, 14, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(60,40,20,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(M + 40, M + h / 2, 21, 0, 7); g.stroke(); });
    add(s, X + 1500, 690, -5, t.tag, { from: [400, 200] }); MK.push({ pts: [[X + 1245, 712], [X + 1190, 690], [X + 1150, 720], [X + 1120, 780]].map(p => p), b: t.tag + .2, dur: .3, w: 4, col: '#d8cfc0' }); }
  // Z4
  ox = 10000;
  line('WHAT WE WANT', ox + 960, 125, 112, t.want, { maxW: 1500 }); line('IN RETURN:', ox + 960, 310, 112, t.ret, { maxW: 1300 });
  add(mk(1380, 200, { col: '#f4f1e8', kind: 'card', torn: true, jit: 10, seed: 91 }, null), ox + 960, 545, -1.2, t.blank, { from: [0, -400] });
  line('YOUR NEXT VIDEO.', ox + 960, 545, 66, t.next, { maxW: 1200, rot: -1.2, extra: { slow: 1 } });
  add(PROP.marker, ox + 1730, 300, 62, -99, { lift: 8 });
  const sv = ['SCRIPTS', 'LONG-FORM', 'SHORT-FORM', 'MOTION + 3D', 'STRATEGY', 'POSTING'], cc = [['#f6f3ea', '#111'], [YEL, '#111'], [RED, '#fff'], ['#131316', '#fff'], ['#f6f3ea', RED], ['#12807f', '#fff']], cf = [FONTS[0], FONTS[2], FONTS[8], FONTS[4], FONTS[10], FONTS[3]];
  sv.forEach((sname, i) => { const col = i % 3 - 1, row = Math.floor(i / 3); const s = textPiece(sname, { font: cf[i], capH: 60, col: cc[i][0], ink: cc[i][1], kind: i == 2 || i == 3 ? 'gloss' : 'card', jit: 6, seed: 200 + i, minW: 380, padY: 44 }); add(s, ox + 960 + col * 590 + (row ? 50 : -30), 800 + row * 165 + Math.abs(col) * 14, col * 5 + (row ? -3 : 3) + (i % 2 ? 2 : -2), t.cards[i], { from: [col * 300, 460] }); });
  line('DO NOT CALL THE POLICE.', ox + 960, 1215, 80, t.police, { mode: 'W', maxW: 1500, rot: -.8 });
  { const r = rng(4), pts = []; for (let i = 0; i <= 30; i++) pts.push([ox + 190 + i * 51, 1232 - i * .7 + Math.sin(i * .9) * 6 + (r() - .5) * 5]); MK.push({ pts, b: t.strike, dur: .7, w: 12 }); }
  line('CALL YOUR FRIENDS.', ox + 960, 1410, 96, t.friends, { mode: 'W', maxW: 1500, rot: 1 });
  line("THEY'LL WANT IN.", ox + 960, 1585, 96, t.theyll, { mode: 'W', maxW: 1400, rot: -1 });
  // Z5
  ox = 12000; oy = 300;
  line('LEAVE THE FOOTAGE AT:', ox + 960, oy + 120, 104, t.leave, { maxW: 1720 });
  { const text = 'powerstudios.online', s = mk(1600, 230, { col: '#fdfdfb', kind: 'card', jit: 5, seed: 300 }, (g, w, h) => { g.font = '800 132px Mont'; let tw = g.measureText(text).width; const fs = 132 * Math.min(1, 1440 / tw); g.font = `800 ${fs}px Mont`; g.textAlign = 'center'; g.fillStyle = NB; g.fillText(text, M + w / 2, M + h / 2 + fs * .34); g.fillStyle = RED; g.fillRect(M + w / 2 - 720, M + h - 34, 1440, 8); });
    add(s, ox + 960, oy + 385, -1, t.url, { from: [0, -520], big: 1 }); add(tape(170, 48, 31), ox + 180, oy + 300, -40, t.url + .5, { from: [-200, -100] }); add(tape(170, 48, 32), ox + 1745, oy + 470, -35, t.url + .75, { from: [200, 100] }); }
  line('WE WILL RETURN IT IN 24 HOURS.', 0, oy + 640, 70, t.hours, { mode: 'W', left: ox + 110, maxW: 1260, rot: -.7 });
  line('UNLIMITED REVISIONS.', 0, oy + 800, 84, t.unlimited, { mode: 'W', left: ox + 150, maxW: 1150, rot: .8 });
  add(mk(470, 360, { col: '#efe6cf', kind: 'news', torn: [1, 0, 0, 0], jit: 8, seed: 301 }, (g, w, h) => { g.fillStyle = '#efe6cf'; g.fillRect(M + 20, M + 20, w - 40, h - 40); g.fillStyle = '#1a1612'; g.font = '400 46px "Special Elite"'; g.fillText('SIGNED,', M + 34, M + 70); }), ox + 1610, oy + 790, 4, t.card, { from: [400, 100] });
  STAMP = { c: makeStamp(), x: ox + 1612, y: oy + 825, rot: -9 * Math.PI / 180, b: t.stamp };
  { const s = textPiece('P.S. YOU CAN STOP REFRESHING YOUR EMAIL.', { font: FONTS[16], capH: 40, col: '#f3ead2', ink: '#17120e', kind: 'card', torn: [0, 1, 0, 1], jit: 4, seed: 302, padX: 30, padY: 22 }); add(s, ox + 760, oy + 968, -.6, t.ps, { from: [-500, 160] }); }
  add(PROP.ring, ox + 1330, oy + 760, 0, -99, { flat: 1 });
  P.sort((a, b) => (a.b + (a.dp || 0) * .01) - (b.b + (b.dp || 0) * .01) || a.id - b.id);
}

// ---------- boot ----------
window.boot = async (c) => {
  C = c; B = C.B; T = C.T; out = cv(W, H); octx = out.getContext('2d'); document.body.appendChild(out);
  await Promise.all([...FONTS.map(f => document.fonts.load(fontStr(f, 40))), document.fonts.load('800 40px Mont'), document.fonts.load('900 40px Mont')]); await document.fonts.ready;
  for (const k of Object.keys(C.clips)) clips[k] = await Promise.all(Array.from({ length: C.clips[k] }, (_, i) => loadImg(`clips/${k}/${String(i).padStart(3, '0')}.jpg`)));
  const r = rng(3);
  noiseC = cv(256, 256); { const g = noiseC.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = 150 + r() * 105; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }
  { const c = cv(7, 7), g = c.getContext('2d'); g.fillStyle = '#000'; g.beginPath(); g.arc(3.5, 3.5, 2.1, 0, 7); g.fill(); dotPat = octx.createPattern(c, 'repeat'); }
  { const c = cv(480, 480), g = c.getContext('2d'); g.fillStyle = '#1d2a29'; g.fillRect(0, 0, 480, 480); const d = g.getImageData(0, 0, 480, 480); for (let i = 0; i < 480 * 480; i++) { const v = (r() - .5) * 13; d.data[i * 4] += v; d.data[i * 4 + 1] += v; d.data[i * 4 + 2] += v; } g.putImageData(d, 0, 0);
    for (let i = 0; i <= 480; i += 48) { g.fillStyle = i % 240 == 0 ? 'rgba(235,245,240,.20)' : 'rgba(235,245,240,.085)'; g.fillRect(i - 1, 0, 2, 480); g.fillRect(0, i - 1, 480, 2); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let i = 0; i < 9; i++) { const x = r() * 480, y = r() * 480, a = r() * 6.3, l = 30 + r() * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x + 1, y + 1); g.lineTo(x + 1 + Math.cos(a) * l, y + 1 + Math.sin(a) * l); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.35)'; }
    g.fillStyle = 'rgba(240,235,220,.5)'; for (let i = 0; i < 26; i++) g.fillRect(r() * 480, r() * 480, 1 + r() * 1.6, 1 + r() * 1.6); matPat = octx.createPattern(c, 'repeat'); }
  lightC = cv(W, H); { const g = lightC.getContext('2d'); const gr = g.createRadialGradient(620, 330, 80, 760, 480, 1500); gr.addColorStop(0, '#fff7e6'); gr.addColorStop(.4, '#e9dcc2'); gr.addColorStop(.75, '#9a8c78'); gr.addColorStop(1, '#3d362e'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  grainC = cv(512, 512); { const g = grainC.getContext('2d'), d = g.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = r() * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }
  props(); build();
  return { pieces: P.length, marks: MK.length };
};

// ---------- camera ----------
function cam(p) {                               // p: pose index (12 per second)
  const b = p / 12 / B, K = C.CAM; let k = 0; while (k + 1 < K.length && b >= K[k + 1][0]) k++;
  let cx = K[k][2], cy = K[k][3], rot = K[k][4], z = 1 + .035 * cl((b - K[k][1]) / ((K[k + 1] ? K[k + 1][0] : C.END) - K[k][1]));
  if (k + 1 < K.length && false) { }
  if (k > 0 && b < K[k][1]) { const u = eio((b - K[k][0]) / (K[k][1] - K[k][0])); cx = lerp(K[k - 1][2], cx, u); cy = lerp(K[k - 1][3], cy, u); rot = lerp(K[k - 1][4], rot, u); z = lerp(1.035, 1, u) - .05 * Math.sin(Math.PI * u); }
  if (b > T.blank + .5 && b < T.next) { const u = cl((b - T.blank - .5) / (T.next - T.blank - .5)); z *= 1 + .16 * u; cy = lerp(cy, 545, u * .5); }       // the comic pause: creep in on the blank strip
  let ky = 0; for (const hb of HITS) { const d = p - Math.round(hb * B * 12); if (d >= 0 && d < 3) ky += [7, -3, 1][d] * (hb == T.url || hb == T.stamp || hb == T.blank ? 1.8 : 1); }
  cx += (hash(p, 1) - .5) * 1.6; cy += (hash(p, 2) - .5) * 1.6 + ky; rot += (hash(p, 3) - .5) * .08 + Math.sin(p * .11) * .12;
  return { cx, cy, z, rot: rot * Math.PI / 180 };
}
let HITS = [];

// ---------- frame ----------
function drawPiece(g, pc, p, view) {
  const p0 = Math.round(pc.b * B * 12) + (pc.dp || 0) * (pc.slow ? 2 : 1), k = p - p0; if (k < -2) return;
  if (Math.abs(pc.x - view.cx) > view.rx + pc.s.w || Math.abs(pc.y - view.cy) > view.ry + pc.s.h) return;
  let ox = 0, oy = 0, lift = pc.lift || 0, rot = pc.rot, sc = 1;
  if (k == -2) { ox = pc.from[0]; oy = pc.from[1]; lift = 46; rot += .22 * (pc.id % 2 ? 1 : -1); sc = 1.1; } else if (k == -1) { ox = pc.from[0] * .28; oy = pc.from[1] * .28; lift = 20; rot += .08 * (pc.id % 2 ? 1 : -1); sc = 1.04; } else if (k == 0) { sc = .985; rot -= .025 * (pc.id % 2 ? 1 : -1); } else if (k == 1) { rot += .012 * (pc.id % 2 ? 1 : -1); }
  const bo = Math.floor((p + pc.id * 3) / 3); if (k > 1 && !pc.flat) { rot += (hash(pc.id, bo) - .5) * (pc.big ? .003 : .011); ox += (hash(pc.id + 999, bo) - .5) * 1.5; oy += (hash(pc.id + 1999, bo) - .5) * 1.5; }
  const s = pc.s; g.save(); g.translate(pc.x + ox, pc.y + oy);
  if (!pc.flat) {
    g.save(); g.translate(5 + lift * 1.0, 7 + lift * 1.35); g.rotate(rot); g.scale(sc * (1 + lift * .004), sc * (1 + lift * .004)); g.globalAlpha = (s.tape ? .22 : .42) * (1 - lift / 110); g.drawImage(s.s2.c, -s.w / 2 - s.s2.pad, -s.h / 2 - s.s2.pad); g.restore();
    if (lift < 12) { g.save(); g.translate(1.6 + lift * .5, 2.6 + lift * .7); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = (s.tape ? .3 : .55) * (1 - lift / 14); g.drawImage(s.s1.c, -s.w / 2 - s.s1.pad, -s.h / 2 - s.s1.pad); g.restore(); }
  }
  g.rotate(rot); g.scale(sc, sc); g.drawImage(s.c, -s.w / 2, -s.h / 2);
  if (pc.photo) {
    const ph = pc.photo, fr = clips[ph.clip], age = Math.max(0, k) / 12, dev = pc.flatPhoto ? cl(age / .5) : cl((age - .15) / (1.3 * B)), i = Math.max(0, k - 2) % fr.length;
    g.drawImage(fr[i], ph.x, ph.y, ph.w, ph.h);
    if (dev < 1) { const e = 1 - dev * dev * (3 - 2 * dev); g.fillStyle = `rgba(226,222,204,${e * .96})`; g.fillRect(ph.x, ph.y, ph.w, ph.h); g.fillStyle = `rgba(120,96,60,${Math.sin(Math.PI * dev) * .25})`; g.fillRect(ph.x, ph.y, ph.w, ph.h); }
    const gr = g.createLinearGradient(ph.x, ph.y, ph.x + ph.w, ph.y + ph.h); gr.addColorStop(.25, 'rgba(255,255,255,0)'); gr.addColorStop(.4, 'rgba(255,255,255,.13)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(ph.x, ph.y, ph.w, ph.h);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(ph.x + 1, ph.y + 1, ph.w - 2, ph.h - 2);
  }
  g.restore();
}
function drawMark(g, m, p) {
  const p0 = Math.round(m.b * B * 12), n = Math.max(1, Math.round(m.dur * B * 12)), k = p - p0; if (k < 0) return; const fr = cl((k + 1) / n), N = Math.max(2, Math.ceil(m.pts.length * fr));
  for (let pass = 0; pass < 6; pass++) { g.beginPath(); g.moveTo(m.pts[0][0] + pass * 2, m.pts[0][1] + pass * 1.5); for (let i = 1; i < N; i++) g.lineTo(m.pts[i][0] + pass * 2, m.pts[i][1] + pass * 1.5); g.strokeStyle = m.col || (pass ? 'rgba(255,60,90,.55)' : '#de1535'); g.lineWidth = m.w * (pass ? .55 : 1); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
}
window.frame = (i, q) => {
  const t0 = performance.now(), g = octx, p = Math.floor(i / 30 * 12 + 1e-6), b = p / 12 / B, c = cam(p);
  if (!HITS.length) HITS = [T.we, T.your, T.footage, T.pol0, T.safe, T.demands, T.d1, T.d2, T.d3, T.d4, T.d4b, T.proof, T.s1a, T.s1b, T.s2a, T.s2b, T.s3a, T.s3b, T.want, T.ret, T.blank, T.next, T.police, T.friends, T.theyll, T.leave, T.url, T.hours, T.unlimited, T.stamp];
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(c.rot); g.scale(c.z, c.z); g.translate(-c.cx, -c.cy);
  const view = { cx: c.cx, cy: c.cy, rx: 1050 / c.z, ry: 640 / c.z };
  g.fillStyle = matPat; g.fillRect(c.cx - 1300, c.cy - 900, 2600, 1800);
  let stampDone = false; const sp0 = Math.round(STAMP.b * B * 12);
  const marks = MK.slice();
  for (const pc of P) {
    while (marks.length && marks[0].b <= pc.b - 1e-6 && false) { }
    drawPiece(g, pc, p, view);
  }
  for (const m of MK) if (Math.abs(m.pts[0][0] - c.cx) < 1400) drawMark(g, m, p);
  if (p >= sp0 && Math.abs(STAMP.x - c.cx) < 1400) { const k = p - sp0; g.save(); g.translate(STAMP.x, STAMP.y); g.rotate(STAMP.rot); const s = k == 0 ? 1.05 : 1; g.scale(s * .8, s * .8); g.globalCompositeOperation = 'multiply'; g.globalAlpha = k == 0 ? .8 : .93; g.drawImage(STAMP.c, -260, -150); g.restore(); }
  // the lamp: one warm pool from the top left, falling off into the room
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.drawImage(lightC, (hash(p, 7) - .5) * 3, (hash(p, 8) - .5) * 3, W + 4, H + 4);
  g.globalCompositeOperation = 'screen'; let gr = g.createRadialGradient(260, -120, 40, 260, -120, 900); gr.addColorStop(0, 'rgba(255,214,150,.30)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = .085; const gx = Math.floor(hash(p, 11) * 512), gy = Math.floor(hash(p, 12) * 512); for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) g.drawImage(grainC, x, y);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; gr = g.createRadialGradient(W / 2, H / 2, 620, W / 2, H / 2, 1250); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const lp = p - Math.round(T.lamp * B * 12), L = lp < 0 ? 0 : [1, .25, .08, .8, .55, 1][Math.min(lp, 5)]; if (L < 1) { g.fillStyle = `rgba(4,3,2,${1 - L})`; g.fillRect(0, 0, W, H); }
  window.lastMs = performance.now() - t0; return out.toDataURL('image/jpeg', q);
};
