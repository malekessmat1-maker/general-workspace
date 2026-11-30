// ERA waitlist v2: shared drawing kit for the four POV films (16:9, 1920x1080). Every frame is a pure function of film time t.
// Ported from ../waitlist/src/film.js (v1). The tool demos here draw into any rect so each film can stage them in its own world
// (A: on the creator's monitor, B: around the Era orb, C: one lane of a split-screen race, D: on a magician's stage).
'use strict';
const W = 1920, H = 1080;
const OR = '#FF5A1F', OR2 = '#ff7a45', DEEP = '#B8340A', CH = '#12110F', NB = '#090807', CR = '#F3F0E8', G1 = '#5E5A52', G2 = '#3A3731', BLUE = '#4F7BFF';
const cl = (x, a = 0, c = 1) => Math.max(a, Math.min(c, x)), lerp = (a, c, u) => a + (c - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); };
const eo = u => 1 - Math.pow(1 - cl(u), 3), eo5 = u => 1 - Math.pow(1 - cl(u), 5), ei = u => Math.pow(cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = (u, c = 1.7) => { u = cl(u); return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pulse = (t, at, d = .35) => (t >= at && t < at + d) ? 1 - eo((t - at) / d) : 0;
let C, cv, g, NFR, grain = [], cache = new Map();
{ const P = CanvasRenderingContext2D.prototype, A = P.arc, R = P.roundRect;
  P.arc = function (x, y, r, a, b, c) { return A.call(this, x, y, Math.max(0, r), a, b, c); };
  P.roundRect = function (x, y, w, h, r) { return R.call(this, x, y, w, h, typeof r === 'number' ? Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)) : r); }; }
function load(src) { let p = cache.get(src); if (!p) { p = new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = () => rej(new Error('img ' + src)); m.src = src; }); cache.set(src, p); if (cache.size > 300) cache.delete(cache.keys().next().value); } return p; }
const seq = (name, i) => load(`frames/${name}/${String(cl(Math.floor(i), 0, NFR[name] - 1)).padStart(4, '0')}.jpg`);
const loopseq = (name, f) => seq(name, ((Math.floor(f) % NFR[name]) + NFR[name]) % NFR[name]);
const still = n => load(`frames/img/${n}.jpg`);
async function boot() {
  C = await (await fetch('cues.json')).json(); NFR = C.NFR;
  cv = document.getElementById('c'); cv.width = W; cv.height = H; g = cv.getContext('2d');
  for (const f of ['400 30px Inter', '500 30px Inter', '600 30px Inter', '800 30px Inter', '900 30px Inter', '700 30px Brico', '800 30px Brico', '500 30px Mono', '700 30px Mono', 'italic 400 30px Serif']) await document.fonts.load(f, 'abcéñ¿¡ç');
  for (let k = 0; k < 3; k++) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), id = x.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + (hash(i * .37 + k * 91.7) - .5) * 120; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); grain.push(c); }
  await Promise.all(['h0', 'h1', 'h2', 'h3', 'v0', 'v1', 'v2', 'v3', 'surf'].map(still));
  if (window.filmBoot) await window.filmBoot();
}
const Lon = id => C.L[id].on, Lend = id => C.L[id].end;
// ---------- drawing helpers ----------
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function font(size, w = 600, fam = 'Inter') { g.font = fam === 'Serif' ? `italic 400 ${size}px Serif` : `${w} ${size}px ${fam}`; }
function text(s, x, y, size, o = {}) {
  const { w = 600, fam = 'Inter', col = CR, a = 1, al = 'left', tr = 0, base = 'alphabetic', shadow = 0 } = o; if (a <= 0) return 0;
  g.save(); g.globalAlpha *= cl(a); font(size, w, fam); g.letterSpacing = `${size * tr}px`; g.textAlign = al; g.textBaseline = base; g.fillStyle = col;
  if (shadow) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = shadow; }
  g.fillText(s, x, y); const m = g.measureText(s).width; g.restore(); return m;
}
function tw(s, size, w = 600, fam = 'Inter', tr = 0) { g.save(); font(size, w, fam); g.letterSpacing = `${size * tr}px`; const m = g.measureText(s).width; g.restore(); return m; }
function fit(s, size, maxw, w = 800, fam = 'Brico', tr = 0) { const m = tw(s, size, w, fam, tr); return m > maxw ? size * maxw / m : size; }
function cover(img, x, y, w, h, { zoom = 1, fx = .5, fy = .5, a = 1, r = 0 } = {}) {
  if (a <= 0 || !img) return; const s = Math.max(w / img.width, h / img.height) * zoom, iw = img.width * s, ih = img.height * s;
  const ox = x + (w - iw) * fx, oy = y + (h - ih) * fy; g.save(); g.globalAlpha *= a; if (r) { rr(x, y, w, h, r); g.clip(); } else { g.beginPath(); g.rect(x, y, w, h); g.clip(); }
  g.drawImage(img, ox, oy, iw, ih); g.restore();
}
function panel(x, y, w, h, r = 28, { fill = 'rgba(24,22,20,.92)', stroke = 'rgba(243,240,232,.14)', glow = 0, a = 1, shadow = 1 } = {}) {
  if (a <= 0) return; g.save(); g.globalAlpha *= a; if (shadow) { g.shadowColor = glow ? `rgba(255,90,31,${.45 * glow})` : 'rgba(0,0,0,.55)'; g.shadowBlur = glow ? 60 : 50; g.shadowOffsetY = glow ? 0 : 18; }
  rr(x, y, w, h, r); g.fillStyle = fill; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = stroke; g.stroke(); g.restore();
}
function pill(s, cx, cy, size, { bg = OR, fg = '#fff', a = 1, k = 1, fam = 'Mono', w = 700, tr = .08, icon = null, stroke = null } = {}) {
  if (a <= 0 || k <= 0) return 0; const t = tw(s, size, w, fam, tr), iw = icon ? size * 1.3 : 0, pw = t + size * 1.6 + iw, ph = size * 2;
  g.save(); g.globalAlpha *= cl(a); g.translate(cx, cy); g.scale(k, k); rr(-pw / 2, -ph / 2, pw, ph, ph / 2); g.fillStyle = bg; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
  if (icon === 'check') check(-pw / 2 + size * .8 + size * .45, 0, size * .55, 1, fg, size * .16);
  if (icon === 'dot') { g.fillStyle = fg; g.beginPath(); g.arc(-pw / 2 + size * 1.15, 0, size * .28, 0, 7); g.fill(); }
  text(s, -pw / 2 + size * .8 + iw, size * .36, size, { w, fam, col: fg, tr }); g.restore(); return pw;
}
function check(x, y, r, p, col = '#fff', lw = 5) { if (p <= 0) return; g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); const P = [[-.45, .02], [-.12, .35], [.5, -.32]], u1 = cl(p * 2), u2 = cl(p * 2 - 1); g.moveTo(x + P[0][0] * r, y + P[0][1] * r); g.lineTo(x + lerp(P[0][0], P[1][0], u1) * r, y + lerp(P[0][1], P[1][1], u1) * r); if (u2 > 0) g.lineTo(x + lerp(P[1][0], P[2][0], u2) * r, y + lerp(P[1][1], P[2][1], u2) * r); g.stroke(); g.restore(); }
function cursor(x, y, press = 0, a = 1, k0 = 1.1) {
  if (a <= 0) return; g.save(); g.globalAlpha *= a; g.translate(x, y); const k = k0 * (1 - .12 * press); g.scale(k, k);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 44); g.lineTo(11, 33); g.lineTo(19, 52); g.lineTo(27, 48); g.lineTo(19, 30); g.lineTo(34, 30); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#111'; g.lineWidth = 2.5; g.stroke(); g.restore();
}
function ripple(x, y, u, col = OR, R = 90) { if (u <= 0 || u >= 1) return; g.save(); g.globalAlpha = (1 - u) * .9; g.strokeStyle = col; g.lineWidth = 6 * (1 - u) + 1; g.beginPath(); g.arc(x, y, R * eo(u), 0, 7); g.stroke(); g.restore(); }
function vignette(s = .5) { const gr = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${s})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
function stage(t, tint = 0, grid = true) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H);
  const gr = g.createRadialGradient(W * .5, H * .45, 0, W * .5, H * .45, W * .75); gr.addColorStop(0, '#1d1a16'); gr.addColorStop(1, NB); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (grid) { g.save(); g.strokeStyle = 'rgba(243,240,232,.035)'; g.lineWidth = 1; const s = 90, off = (t * 12) % s; g.beginPath(); for (let x = -off; x < W; x += s) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = -off; y < H; y += s) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.restore(); }
  const sx = W * (.82 + .05 * Math.sin(t * .7)), lg = g.createRadialGradient(sx, H * .2, 0, sx, H * .2, H * .7); lg.addColorStop(0, `rgba(255,90,31,${.14 + .1 * tint})`); lg.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
}
function wordmark(x, y, s, a = 1, col = CR) { if (a <= 0) return 0; const w = text('era', x, y, s, { w: 800, fam: 'Brico', a, tr: -.03, col }); text('AI', x + w + s * .06, y - s * .42, s * .38, { w: 800, fam: 'Brico', col: OR, a }); return w + s * .5; }
function envAt(env, rate, t) { const i = t * rate; if (i < 0 || i >= env.length - 1) return 0; const k = Math.floor(i), u = i - k; return lerp(env[k], env[k + 1], u); }
const voe = t => envAt(C.VOENV, C.ENVR, t);
function bars(x, y, w, h, t, { n = 48, col = OR, a = 1, lag = .22, fake = 0, seed = 0 } = {}) {     // symmetric live waveform of the voice
  if (a <= 0) return; g.save(); g.globalAlpha *= a; const bw = w / n;
  for (let i = 0; i < n; i++) { const d = Math.abs(i - n / 2) / (n / 2), v = (fake ? fake * (.35 + .65 * hash(i * 3.1 + Math.floor(t * 12) + seed)) : voe(t - d * lag)) * (1 - .55 * d * d) + .03, hh = Math.max(4, h * v); g.fillStyle = col; rr(x + i * bw + bw * .2, y - hh / 2, bw * .6, hh, bw * .3); g.fill(); }
  g.restore();
}
function slam(s, cx, cy, size, u, o = {}) {
  if (u <= 0) return; const k = u < .12 ? lerp(o.from ?? 1.6, 1, eo(u / .12)) : 1, a = u < .05 ? u / .05 : 1; g.save(); g.translate(cx, cy); g.scale(k, k);
  text(s, 0, size * .35, size, { w: o.w || 800, fam: o.fam || 'Brico', al: 'center', tr: o.tr ?? -.02, a: a * (o.a ?? 1), col: o.col || CR, shadow: o.shadow ?? 30 }); g.restore();
}
function pixelate(img, x, y, w, h, px, r) {
  const c = pixelate.c || (pixelate.c = document.createElement('canvas')), cw = Math.max(2, Math.round(w / px)), ch = Math.max(2, Math.round(h / px)); c.width = cw; c.height = ch;
  const x2 = c.getContext('2d'), s = Math.max(cw / img.width, ch / img.height); x2.drawImage(img, (cw - img.width * s) / 2, (ch - img.height * s) / 2, img.width * s, img.height * s);
  g.save(); rr(x, y, w, h, r); g.clip(); g.imageSmoothingEnabled = px < 3; g.drawImage(c, x, y, w, h); g.restore();
}
function promptBar(t, cx, cy, w, str, typed, { chip = null, a = 1, k = 1, caret = true, btn = 0, glow = 0, h = 104, fs = 36 } = {}) {
  if (a <= 0) return; g.save(); g.globalAlpha *= a; g.translate(cx, cy); g.scale(k, k);
  panel(-w / 2, -h / 2, w, h, h / 2, { fill: 'rgba(22,20,18,.96)', stroke: glow ? `rgba(255,90,31,${.5 + .5 * cl(glow)})` : 'rgba(243,240,232,.22)', glow: cl(glow) });
  let x = -w / 2 + h * .42;
  if (chip) { const cs = fs * .58, cw = pill(chip, x + tw(chip, cs, 700, 'Mono', .1) / 2 + cs * .8, 0, cs, { bg: 'rgba(255,90,31,.16)', fg: OR }); x += cw + fs * .5; }
  const s = str.slice(0, Math.floor(typed)), maxw = w / 2 - x - h * 1.1; let fsz = fs; const m = tw(str, fs, 500); if (m > maxw) fsz = fs * maxw / m;
  const mw = text(s, x, fsz * .36, fsz, { w: 500, col: CR });
  if (caret && Math.floor(t * 2.2) % 2 === 0) { g.fillStyle = OR; g.fillRect(x + mw + 4, -fsz * .62, 4, fsz * 1.2); }
  const bx = w / 2 - h * .62, br = h * .34; g.fillStyle = btn ? OR : 'rgba(255,90,31,.85)'; g.beginPath(); g.arc(bx, 0, br * (1 + .15 * btn), 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, h * .045); g.lineCap = 'round'; g.beginPath(); g.moveTo(bx - br * .4, 0); g.lineTo(bx + br * .4, 0); g.moveTo(bx + br * .08, -br * .34); g.lineTo(bx + br * .42, 0); g.lineTo(bx + br * .08, br * .34); g.stroke();
  g.restore();
}
function clipR(x, y, w, h, r = 0) { g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.clip(); }
// ---------- captions: word by word, the active word in ERA orange, never before the word is spoken ----------
function captions(t, o = {}) {
  const { y = H * .885, size = 58, maxw = W * .7, fam = 'Inter', w: fw = 800, act: actCol = OR, col = CR, upper = false, box = false, x0 = W / 2, only = null, skip = [] } = o;
  for (const L of C.CAPS) {
    if (t < L.show || t >= L.end) continue; if (only && !only.includes(L.id)) continue; if (skip.includes(L.id)) continue;
    const fade = sm((L.end - t) / .12);
    if (L.lang !== 'en') {
      const u = t - L.show, k = u < .1 ? lerp(1.25, 1, eo(u / .1)) : 1, s0 = fit(L.text, size * 1.1, maxw, 700, 'Brico');
      g.save(); g.translate(x0, y - size * .3); g.scale(k, k); text(L.text, 0, 0, s0, { w: 700, fam: 'Brico', al: 'center', col: actCol, a: fade, shadow: 24 }); g.restore();
      if (L.en) text(L.en, x0, y + size * .85, size * .55, { w: 600, al: 'center', col, a: fade * sm(u / .15), shadow: 20 });
      continue;
    }
    if (!L.words.some(w => t >= w.show)) continue;
    font(size, fw, fam); const sp = size * .3, rows = [[]]; let rw = 0;
    for (const w of L.words) { const s = upper ? w.w.toUpperCase() : w.w, m = g.measureText(s).width; if (rw + m > maxw && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push({ ...w, s, m }); rw += m + sp; }
    if (box) { const bw = Math.max(...rows.map(r => r.reduce((s, w) => s + w.m + sp, -sp))) + size, bh = rows.length * size * 1.18 + size * .6; g.save(); g.globalAlpha = .78 * fade; rr(x0 - bw / 2, y - bh / 2 - size * .32, bw, bh, 14); g.fillStyle = box === true ? 'rgba(9,8,7,.82)' : box; g.fill(); g.restore(); }
    rows.forEach((row, ri) => {
      const tot = row.reduce((s, w) => s + w.m + sp, -sp); let x = x0 - tot / 2; const yy = y + (ri - (rows.length - 1) / 2) * size * 1.18;
      for (const w of row) {
        if (t >= w.show) { const u = t - w.show, act = t < w.next, k = u < .1 ? lerp(1.3, 1, eo(u / .1)) : 1;
          g.save(); g.translate(x + w.m / 2, yy); g.scale(k, k); text(w.s, 0, 0, size, { w: fw, fam, al: 'center', col: act ? actCol : col, a: fade, shadow: 26 }); g.restore(); }
        x += w.m + sp;
      }
    });
  }
}
// ---------- tool demos (each draws into a rect; u = time since the demo started) ----------
// AI IMAGE: a prompt types itself, 4 variations denoise in, one is picked and fills the rect
function demoImage(t, t0, R, imgs, prompt, { pick = 1.7, typeDur = .8, fill = true, r = 18, chip = 'IMAGE' } = {}) {
  const [X, Y, Wd, Ht] = R, s = Wd / 1500, u = t - t0, snap = typeDur + .25, zoomU = fill ? eio((u - pick - .1) / .35) : 0;
  const bw = Wd * .86, barY = Y + 70 * s; promptBar(t, X + Wd / 2, barY - 40 * s * zoomU, bw, prompt, cl(u / typeDur) * prompt.length, { chip, h: 92 * s, fs: 32 * s, btn: pulse(u, snap - .15, .3), glow: pulse(u, snap - .15, .5), a: 1 - zoomU, caret: u < snap });
  const gx = 18 * s, ty = barY + 70 * s, th = (Y + Ht - ty - gx) / 2, tw_ = Math.min((Wd - gx) / 2 - 20 * s, th * 16 / 9), x0 = X + (Wd - 2 * tw_ - gx) / 2;
  const T4 = [0, 1, 2, 3].map(i => [x0 + (i % 2) * (tw_ + gx), ty + Math.floor(i / 2) * (th + gx), tw_, th]);
  for (let i = 3; i >= 0; i--) {
    const uu = u - snap - i * .09; let [x, y, w, h] = T4[i];
    if (uu < 0) { if (u > snap - .2) panel(x, y, w, h, r, { fill: 'rgba(30,27,24,.9)', a: 1 - zoomU, shadow: 0 }); continue; }
    if (i === 0 && zoomU > 0) { x = lerp(x, X, zoomU); y = lerp(y, Y, zoomU); w = lerp(w, Wd, zoomU); h = lerp(h, Ht, zoomU); }
    const px = Math.max(1, 60 * s * Math.pow(1 - cl(uu / .6), 2)), pop = back(uu / .2, 1.4);
    g.save(); const cx = x + w / 2, cy = y + h / 2, k = i === 0 && zoomU > 0 ? 1 : pop; g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); g.globalAlpha = i === 0 ? 1 : 1 - zoomU;
    const rr_ = r * (1 - zoomU); if (px > 1.5) pixelate(imgs[i], x, y, w, h, px, rr_); else cover(imgs[i], x, y, w, h, { r: rr_, zoom: 1 + .02 * (t - t0) });
    if (uu < .6) { g.fillStyle = 'rgba(255,90,31,.55)'; g.fillRect(x, y + h * cl(uu / .6), w, 3 * s + 1); }
    if (i === 0 && u > pick - .1 && zoomU < 1) { g.lineWidth = 6 * s; g.strokeStyle = OR; rr(x, y, w, h, rr_); g.stroke(); }
    g.restore();
  }
  if (u > snap - .2 && u < snap + .8 && zoomU < .5) text('4 VARIATIONS', X + Wd / 2, ty - 14 * s, 20 * s, { w: 700, fam: 'Mono', al: 'center', col: OR, tr: .14, a: 1 - cl((u - snap - .5) / .3) });
  const [a0, b0, c0, d0] = T4[0]; if (u > pick - .6 && u < pick + .3) { const cu = eio((u - pick + .6) / .5); cursor(lerp(X + Wd * .9, a0 + c0 * .55, cu), lerp(Y + Ht, b0 + d0 * .5, cu), pulse(u, pick, .2), 1, 1.1 * Math.max(.7, s)); ripple(a0 + c0 * .55, b0 + d0 * .5, (u - pick) / .4, OR, 80 * s); }
  return zoomU;
}
// AI VIDEO: the picked still comes alive in the rect; a scrubber IMAGE -> VIDEO runs along the bottom
async function demoVideo(t, t0, R, clip, stillImg, { dur = 3, r = 0, label = 'IMAGE → VIDEO', zoom = 1.04 } = {}) {
  const [X, Y, Wd, Ht] = R, s = Wd / 1920, u = t - t0, f = u * 30 * (NFR[clip] - 1) / (dur * 30), im = await seq(clip, f);
  if (u < .2 && stillImg) cover(stillImg, X, Y, Wd, Ht, { r });
  cover(im, X, Y, Wd, Ht, { r, zoom: (zoom + .03 * u) * (1 + .05 * pulse(u, 0, .35)), a: sm(u / .2) });
  if (u < .3) { g.save(); clipR(X, Y, Wd, Ht, r); const rad = Math.max(Wd, Ht) * eo(u / .3), gr = g.createRadialGradient(X + Wd / 2, Y + Ht * .45, rad * .7, X + Wd / 2, Y + Ht * .45, rad); gr.addColorStop(0, 'rgba(255,90,31,0)'); gr.addColorStop(.85, `rgba(255,140,80,${.5 * (1 - u / .3)})`); gr.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gr; g.fillRect(X, Y, Wd, Ht); g.restore(); }
  const y = Y + Ht - 70 * s, x0 = X + 60 * s, x1 = X + Wd - 60 * s, pr = cl(u / dur), a = sm((u - .15) / .25);
  if (a > 0) { g.save(); g.globalAlpha = a; panel(x0 - 20 * s, y - 38 * s, x1 - x0 + 40 * s, 76 * s, 38 * s, { fill: 'rgba(14,12,10,.72)', shadow: 0 });
    text(label, x0 + 10 * s, y + 8 * s, 22 * s, { w: 700, fam: 'Mono', col: OR, tr: .08 }); const tx0 = x0 + 260 * s, tx1 = x1 - 110 * s;
    g.fillStyle = 'rgba(243,240,232,.2)'; rr(tx0, y - 3 * s, tx1 - tx0, 6 * s, 3 * s); g.fill(); g.fillStyle = OR; rr(tx0, y - 3 * s, (tx1 - tx0) * pr, 6 * s, 3 * s); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(tx0 + (tx1 - tx0) * pr, y, 10 * s, 0, 7); g.fill();
    text(`0:0${Math.min(4, Math.floor(pr * 4.04))}`, x1 - 10 * s, y + 8 * s, 22 * s, { w: 700, fam: 'Mono', al: 'right' }); g.restore(); }
}
// AI EDIT: raw clip -> one tap -> the ERA edit wipes across (split RAW | ERA), then plays with zoom punches
async function demoEdit(t, t0, R, { wipeAt = .9, r = 18, label = true, dur = 3.2 } = {}) {
  const [X, Y, Wd, Ht] = R, s = Wd / 1500, u = t - t0;
  const imR = await seq('raw', 20 + u * 30 * .55), ed = u < wipeAt + 1.3 ? ['looks', 40 + (u - wipeAt) * 30] : ['askedit', 60 + (u - wipeAt - 1.3) * 30], imE = await seq(ed[0], Math.max(0, ed[1]));
  const wu = eio((u - wipeAt) / .5), div = lerp(X + Wd, X, wu), punch = 1 + .08 * pulse(u, wipeAt + .55, .3) + .1 * pulse(u, wipeAt + 1.3, .3) + .07 * pulse(u, wipeAt + 2.0, .3);
  if (u >= wipeAt) cover(imE, X, Y, Wd, Ht, { r, zoom: punch, fy: .45 });
  if (div > X + 1) { g.save(); clipR(X, Y, div - X, Ht); cover(imR, X, Y, Wd, Ht, { r, zoom: 1.02 + .05 * u }); g.fillStyle = 'rgba(60,60,60,.22)'; g.fillRect(X, Y, Wd, Ht); g.restore();
    if (u >= wipeAt) { g.save(); g.shadowColor = OR; g.shadowBlur = 30; g.fillStyle = OR; g.fillRect(div - 3, Y, 6, Ht); g.restore(); }
    if (label) pill('RAW · UNEDITED', X + 150 * s, Y + 44 * s, 20 * s, { bg: 'rgba(0,0,0,.7)', fg: CR, icon: 'dot', a: cl((div - X - 300 * s) / 60) }); }
  if (label && u >= wipeAt) pill('ERA EDIT', X + Wd - 110 * s, Y + 44 * s, 20 * s, { k: back((u - wipeAt - .1) / .25) });
  if (label && u < wipeAt) { const items = ['CUTS', 'ZOOMS', 'CAPTIONS', 'COLOUR', 'MOTION']; items.forEach((it, i) => { const uu = u - .15 - i * .12; if (uu < 0) return; pill(it, X + Wd / 2 + (i - 2) * 170 * s, Y + Ht - 50 * s, 20 * s, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back(uu / .2), icon: 'check' }); }); }
  g.save(); g.lineWidth = 2; g.strokeStyle = 'rgba(243,240,232,.18)'; rr(X, Y, Wd, Ht, r); g.stroke(); g.restore();
}
// VOICEOVER: a script types, a voice waveform renders out of it
function demoVoiceover(t, t0, R, script, { voice = 'NARRATOR', live = true } = {}) {
  const [X, Y, Wd, Ht] = R, s = Wd / 1300, u = t - t0; panel(X, Y, Wd, Ht, 26 * s, { fill: 'rgba(20,18,16,.95)' });
  text('VOICEOVER', X + 40 * s, Y + 58 * s, 22 * s, { w: 700, fam: 'Mono', col: OR, tr: .16 }); text(`voice · ${voice}`, X + Wd - 40 * s, Y + 58 * s, 22 * s, { w: 600, fam: 'Mono', al: 'right', col: 'rgba(243,240,232,.6)' });
  const n = Math.floor(cl(u / .7) * script.length); text(script.slice(0, n), X + 40 * s, Y + 130 * s, 40 * s, { w: 600, col: CR });
  if (u < .75 && Math.floor(t * 4) % 2 === 0) { const mw = tw(script.slice(0, n), 40 * s, 600); g.fillStyle = OR; g.fillRect(X + 44 * s + mw, Y + 98 * s, 4 * s, 42 * s); }
  const by = Y + Ht * .66, prog = cl((u - .7) / .5); if (prog > 0) { g.save(); clipR(X, by - Ht * .3, 40 * s + (Wd - 80 * s) * prog, Ht * .6); bars(X + 40 * s, by, Wd - 80 * s, Ht * .42, t, { n: 72, fake: live ? 0 : .8, col: OR }); g.restore(); }
  if (u > 1.25) pill('▶  GENERATED', X + Wd / 2, Y + Ht - 44 * s, 22 * s, { k: back((u - 1.25) / .25), fam: 'Inter', w: 800, tr: .03 });
}
// VOICE CLONE (UI demo only; no real person's cloned voice is played): 10 s reference -> clone -> "sounds like you"
function demoClone(t, t0, R, { ref = 'your_voice.wav · 0:10', who = 'YOU' } = {}) {
  const [X, Y, Wd, Ht] = R, s = Wd / 1300, u = t - t0; panel(X, Y, Wd, Ht, 30 * s, { fill: 'rgba(20,18,16,.95)', glow: pulse(u, 1.3, .8) });
  text('VOICE CLONE', X + 44 * s, Y + 66 * s, 26 * s, { w: 700, fam: 'Mono', col: OR, tr: .16 });
  const rh = (Ht - 210 * s) / 2, r1 = Y + 100 * s, r2 = r1 + rh + 40 * s;
  panel(X + 36 * s, r1, Wd - 72 * s, rh, 18 * s, { fill: 'rgba(255,255,255,.03)', shadow: 0 });
  text('REFERENCE', X + 66 * s, r1 + 44 * s, 22 * s, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.6)', tr: .12 }); text(ref, X + Wd - 66 * s, r1 + 44 * s, 22 * s, { w: 600, fam: 'Mono', al: 'right', col: 'rgba(243,240,232,.6)' });
  g.save(); clipR(X + 66 * s, r1, (Wd - 132 * s) * cl(u / .5), rh); bars(X + 66 * s, r1 + rh * .64, Wd - 132 * s, rh * .5, 7.7, { n: 90, fake: .9, col: 'rgba(243,240,232,.55)', seed: 3 }); g.restore();
  const pr = cl((u - .35) / .95); g.strokeStyle = OR; g.lineWidth = 4; g.beginPath(); g.moveTo(X + Wd / 2, r1 + rh + 4); g.lineTo(X + Wd / 2, r2 - 4); g.stroke();
  panel(X + 36 * s, r2, Wd - 72 * s, rh, 18 * s, { fill: 'rgba(255,90,31,.07)', stroke: 'rgba(255,90,31,.5)', shadow: 0 });
  text(`CLONE · ${who}`, X + 66 * s, r2 + 44 * s, 22 * s, { w: 700, fam: 'Mono', col: OR, tr: .12 }); text(pr < 1 ? `cloning ${Math.floor(pr * 100)}%` : 'ready · any script · any language', X + Wd - 66 * s, r2 + 44 * s, 22 * s, { w: 600, fam: 'Mono', al: 'right', col: OR });
  g.save(); clipR(X + 66 * s, r2, (Wd - 132 * s) * pr, rh); bars(X + 66 * s, r2 + rh * .64, Wd - 132 * s, rh * .5, t, { n: 90, fake: .9, col: OR, seed: 9 }); g.restore();
  if (pr >= 1) pill('✓  SOUNDS LIKE ' + who, X + Wd / 2, Y + Ht - 4 * s, 26 * s, { k: back((u - 1.3) / .25), fam: 'Inter', w: 800, tr: .03 });
}
// DUBBING: language chips; the active one lights up on each spoken dub line; the live waveform under it
async function demoDub(t, R, langs, { title = 'SAME VOICE · EVERY LANGUAGE', video = 'askedit', f0 = 40 } = {}) {   // langs: [[label, start, subtitle], ...]
  const [X, Y, Wd, Ht] = R, s = Wd / 1600; let cur = 0; for (let i = 0; i < langs.length; i++) if (t >= langs[i][1] - .12) cur = i;
  const sw = pulse(t, langs[cur][1] - .12, .35);
  text(title, X, Y + 24 * s, 24 * s, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.7)', tr: .16 });
  // the video being dubbed, its subtitle switching language
  const vw = Wd * .6, vh = vw * 9 / 16, vx = X, vy = Y + 56 * s, im = await loopseq(video, f0 + (t - langs[0][1]) * 30);
  g.save(); g.translate(vx + vw / 2, vy + vh / 2); g.scale(1 + .03 * sw, 1 + .03 * sw); g.translate(-(vx + vw / 2), -(vy + vh / 2));
  panel(vx, vy, vw, vh, 18 * s); cover(im, vx, vy, vw, vh, { r: 18 * s, zoom: 1.04 });
  const sub = langs[cur][2] || '', ss = fit(sub, 40 * s, vw * .86, 800, 'Inter'); g.save(); g.globalAlpha = sm((t - langs[cur][1] + .12) / .15); const sbw = tw(sub, ss, 800, 'Inter') + 40 * s;
  rr(vx + vw / 2 - sbw / 2, vy + vh - 96 * s, sbw, ss * 1.7, 10 * s); g.fillStyle = 'rgba(0,0,0,.72)'; g.fill(); text(sub, vx + vw / 2, vy + vh - 96 * s + ss * 1.18, ss, { w: 800, al: 'center', col: '#fff' }); g.restore();
  pill(['EN', 'ES', 'FR', 'JA'][['ENGLISH', 'ESPAÑOL', 'FRANÇAIS', '日本語'].indexOf(langs[cur][0])] || 'EN', vx + 60 * s, vy + 44 * s, 22 * s, { k: 1 + .3 * sw }); g.restore();
  bars(vx, vy + vh + 90 * s, vw, 120 * s, t, { n: 64 });
  // the language list: the active one lights up as each line is spoken
  const L4 = [...langs.map(l => l[0]), '日本語', 'ITALIANO', 'हिन्दी'].slice(0, 6), lx = X + Wd * .66, ly = vy + 20 * s, rh = (Ht - 80 * s) / L4.length;
  L4.forEach((nm, i) => { const on = i === cur, done = i < cur && i < langs.length, y = ly + i * rh, k = on ? 1 + .15 * sw : 1;
    g.save(); g.translate(lx, y + rh / 2); g.scale(k, k); if (on) { rr(-20 * s, -rh * .42, Wd * .34, rh * .84, 16 * s); g.fillStyle = 'rgba(255,90,31,.16)'; g.fill(); g.fillStyle = OR; g.fillRect(-20 * s, -rh * .42, 5 * s, rh * .84); }
    text(nm, 10 * s, 18 * s, fit(nm, 54 * s, Wd * .26, 800, 'Brico'), { w: 800, fam: 'Brico', col: on ? CR : done ? 'rgba(243,240,232,.6)' : 'rgba(243,240,232,.22)' });
    if (done) check(Wd * .3, 0, 20 * s, 1, OR, 5 * s); if (on) text('● LIVE', Wd * .3, 10 * s, 18 * s, { w: 700, fam: 'Mono', al: 'right', col: OR }); g.restore(); });
}
// CLIPPING: a 1 h podcast timeline is scanned, moments light up with scores, vertical clips fly out
const HI = [[.12, 98], [.31, 94], [.47, 91], [.66, 89], [.84, 87]];
const CLIPSRC = [['tiktok', 0, 1], ['hero9', 0, 1], ['surf', 0, 1], ['podcast', 40, .8], ['overtime', 30, .8]];
async function demoClips(t, t0, R, { scan = 1.0, fly = 1.9, file = 'podcast_ep12.mp4 · 1:04:12', clipsrc = CLIPSRC, n = 5 } = {}) {
  const [X, Y, Wd, Ht] = R, s = Wd / 1640, u = t - t0, flyU = eio((u - fly) / .5), tlA = 1 - flyU * .7;
  const tx0 = X, tx1 = X + Wd, ty = Y + 70 * s, th = 120 * s;
  text(file, tx0, ty - 22 * s, 26 * s, { w: 700, fam: 'Mono', a: tlA, col: 'rgba(243,240,232,.75)' });
  g.save(); g.globalAlpha = tlA; rr(tx0, ty, tx1 - tx0, th, 12 * s); g.clip(); const nn = 12, cw = (tx1 - tx0) / nn;
  for (let i = 0; i < nn; i++) { const im = await seq('podcast', (i * 19) % NFR.podcast); cover(im, tx0 + i * cw, ty, cw - 2, th); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(tx0, ty, tx1 - tx0, th); g.restore();
  const sc = cl(u / scan), phx = lerp(tx0, tx1, eio(sc)); if (sc < 1) { g.fillStyle = OR; g.fillRect(phx - 2, ty - 10 * s, 4, th + 20 * s); }
  for (let i = 0; i < HI.length; i++) { const uu = u - scan * HI[i][0] - .05; if (uu < 0) continue; const hx = tx0 + (tx1 - tx0) * HI[i][0], hw = (tx1 - tx0) * .06;
    g.save(); g.globalAlpha = tlA; g.fillStyle = 'rgba(255,90,31,.35)'; g.fillRect(hx, ty, hw, th); g.strokeStyle = OR; g.lineWidth = 4; g.strokeRect(hx, ty, hw, th); g.restore();
    if (flyU < 1) pill(String(HI[i][1]), hx + hw / 2, ty + th + 36 * s, 24 * s, { k: back(uu / .2), a: 1 - flyU }); }
  if (u >= fly - .05) {
    const cwid = Math.min(260 * s, (Ht - 220 * s) * 9 / 16), chh = cwid * 16 / 9, gap = 30 * s;
    for (let i = 0; i < n; i++) { const s0 = fly + i * .08, uu = eio((t - t0 - s0) / .45); if (u < s0) continue; const sx = tx0 + (tx1 - tx0) * (HI[i][0] + .03), sy = ty + th / 2;
      const ex = X + Wd / 2 + (i - (n - 1) / 2) * (cwid + gap), ey = Y + Ht - chh / 2, rot = (i - (n - 1) / 2) * .03, x = lerp(sx, ex, uu), y = lerp(sy, ey, uu), k = lerp(.15, 1, uu) * (1 + .08 * pulse(u, s0 + .45, .25));
      const [src, f0, spd] = clipsrc[i % clipsrc.length], im = await loopseq(src, f0 + (u - s0) * 30 * spd);
      g.save(); g.translate(x, y); g.rotate(rot * uu); g.scale(k, k); panel(-cwid / 2, -chh / 2, cwid, chh, 20 * s, { fill: '#000' }); cover(im, -cwid / 2, -chh / 2, cwid, chh, { r: 20 * s });
      text(`${HI[i][1]}`, -cwid / 2 + 18 * s, -chh / 2 + 44 * s, 30 * s, { w: 800, fam: 'Mono', col: OR, shadow: 12 }); text('9:16', cwid / 2 - 18 * s, -chh / 2 + 42 * s, 20 * s, { w: 700, fam: 'Mono', al: 'right', col: CR, shadow: 12 }); g.restore(); }
  }
}
// EVERYTHING ELSE: captions styles / motion graphics / brand kit / every format, one per kind
const PAL = [['EMBER', ['#FF5A1F', '#B8340A', '#F3F0E8']], ['SIGNAL', ['#4F7BFF', '#0E1B3D', '#E8EEFF']], ['PASTEL POP', ['#FF9EC7', '#9ED8FF', '#FFF3A6']], ['NIGHT DRIVE', ['#7B2CFF', '#FF2E88', '#0A0420']]];
async function demoRest(t, kind, t0, R, { step = .45 } = {}) {   // kind: 'captions' | 'motion' | 'brand' | 'format'
  const [X, Y, Wd, Ht] = R, s = Wd / 1180, u = t - t0, k = Math.max(0, Math.floor(u / step)), cu = u - k * step, kick = 1 + .05 * (1 - eo(cu / .2));
  g.save(); g.translate(X + Wd / 2, Y + Ht / 2); g.scale(kick, kick); g.translate(-(X + Wd / 2), -(Y + Ht / 2));
  if (kind === 'captions') { const src = ['looks', 'mono', 'neon', 'askedit'][k % 4], f0 = [70, 30, 40, 140][k % 4], im = await loopseq(src, f0 + cu * 30);
    panel(X, Y, Wd, Ht, 22 * s); cover(im, X, Y, Wd, Ht, { r: 22 * s }); g.restore(); pill(['BOLD POP', 'CLEAN MONO', 'NEON', 'KINETIC'][k % 4], X + Wd / 2, Y + Ht + 40 * s, 22 * s, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back(cu / .2) }); return; }
  if (kind === 'motion') { const im = await loopseq('graded', t * 30); panel(X, Y, Wd, Ht, 22 * s); cover(im, X, Y, Wd, Ht, { r: 22 * s }); clipR(X, Y, Wd, Ht, 22 * s);
    if (k % 2 === 0) { for (let i = 0; i < 5; i++) { const hh = Ht * .5 * eo(cl(cu / .25 - i * .12)) * (.4 + .6 * hash(i + 3 + k)), bw = Wd * .06; g.fillStyle = i === 2 ? OR : 'rgba(243,240,232,.92)'; rr(X + Wd * .08 + i * bw * 1.35, Y + Ht * .86 - hh, bw, hh, 6); g.fill(); } }
    else { const lt = eo(cu / .22); g.fillStyle = OR; rr(X + 36 * s, Y + Ht - 150 * s, Wd * .5 * lt, 96 * s, 14); g.fill(); text('Lower third · auto', X + 66 * s, Y + Ht - 88 * s, 40 * s, { w: 800, a: lt }); }
    for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1, rad = (55 + 28 * i) * s; g.strokeStyle = 'rgba(255,90,31,.85)'; g.lineWidth = 6 * s; g.beginPath(); g.arc(X + Wd * .78, Y + Ht * .3, rad, a, a + 2.2); g.stroke(); }
    g.restore(); return; }
  if (kind === 'brand') { const [nm, cols] = PAL[k % PAL.length], im = await loopseq('graded', 10 + t * 30);
    panel(X, Y, Wd, Ht, 22 * s); cover(im, X, Y, Wd, Ht, { r: 22 * s }); clipR(X, Y, Wd, Ht, 22 * s); g.globalCompositeOperation = 'color'; g.fillStyle = cols[0]; g.globalAlpha = .45; g.fillRect(X, Y, Wd, Ht); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = cols[0]; rr(X + 36 * s, Y + Ht - 140 * s, Wd * .5, 86 * s, 14); g.fill(); text('YOUR BRAND', X + 66 * s, Y + Ht - 82 * s, 44 * s, { w: 800, fam: 'Brico', col: cols[2] }); g.restore();
    for (let i = 0; i < 3; i++) { g.fillStyle = cols[i]; g.beginPath(); g.arc(X + Wd / 2 - 90 * s + i * 90 * s, Y + Ht + 44 * s, 26 * s * back(cl(cu / .2 - i * .1)), 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; g.stroke(); }
    text(nm, X + Wd / 2 + 150 * s, Y + Ht + 54 * s, 26 * s, { w: 700, fam: 'Mono', col: CR, tr: .14 }); return; }
  if (kind === 'format') { g.restore(); const F4 = [[9, 16], [16, 9], [1, 1], [4, 5]], asp = F4[k % 4], pa = F4[(k + 3) % 4], mu = eio(cu / .22), ar = lerp(pa[0] / pa[1], asp[0] / asp[1], mu);
    let fh = Ht, fw = fh * ar; if (fw > Wd) { fw = Wd; fh = fw / ar; } const cx = X + Wd / 2, cy = Y + Ht / 2, im = await loopseq('surf', u * 30), im2 = await loopseq('hero16', 30 + u * 30);
    panel(cx - fw / 2, cy - fh / 2, fw, fh, 22 * s, { glow: .5 }); cover(ar < 1 ? im : im2, cx - fw / 2, cy - fh / 2, fw, fh, { r: 22 * s }); pill(`${asp[0]}:${asp[1]}`, cx, cy - fh / 2 + 52 * s, 30 * s, { k: back(cu / .2) }); }
}
// ---------- the waitlist CTA (same offer in every film) ----------
const URL_ = 'era-waitlist.eraai.workers.dev';
function ctaCard(t, ts, { cx = W / 2, cy = 560, k = 1, a = 1, join = null } = {}) {   // ts = when the card lands
  const u = t - ts; if (u < 0 || a <= 0) return; const cardIn = eio(u / .45), cw = 1180, ch = 560;
  g.save(); g.globalAlpha *= a; g.translate(cx, cy + (1 - cardIn) * 500); g.scale(k * (1 + .01 * Math.max(0, u)), k * (1 + .01 * Math.max(0, u))); g.translate(-cw / 2, -ch / 2);
  panel(0, 0, cw, ch, 34, { fill: 'rgba(22,20,18,.97)', glow: .4 + .2 * Math.sin(t * 2.5) });
  const live = .5 + .5 * Math.sin(t * 6); g.fillStyle = OR; g.globalAlpha *= .4 + .6 * live; g.beginPath(); g.arc(60, 70, 10, 0, 7); g.fill(); g.globalAlpha = a;
  text('FOUNDING SPOTS OPEN', 86, 80, 28, { w: 700, fam: 'Mono', col: OR, tr: .14 });
  text('Join the waitlist', 56, 168, 84, { w: 800, fam: 'Brico', tr: -.02 });
  text('Early access + 20% off at launch.', 58, 236, 38, { w: 500, col: 'rgba(243,240,232,.78)' });
  const fy = 290, fw = cw - 112 - 380, fh = 92; rr(56, fy, fw, fh, 46); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill(); g.strokeStyle = 'rgba(243,240,232,.2)'; g.lineWidth = 2; g.stroke();
  const em = 'you@yourstudio.com', ty = cl((u - .5) / .9) * em.length, mw = text(em.slice(0, Math.floor(ty)), 100, fy + 58, 36, { w: 500, col: CR }); if (Math.floor(t * 2.2) % 2) { g.fillStyle = OR; g.fillRect(104 + mw, fy + 24, 3, 44); }
  const bx = 56 + fw + 24, bwid = 356, jp = join ? pulse(t, join, .4) : 0;
  g.save(); g.translate(bx + bwid / 2, fy + fh / 2); g.scale(1 + .05 * jp, 1 + .05 * jp); rr(-bwid / 2, -fh / 2, bwid, fh, 46); g.fillStyle = OR; g.shadowColor = OR; g.shadowBlur = 30 + 40 * jp; g.fill(); g.shadowBlur = 0; text('Join the waitlist  →', 0, 12, 33, { w: 800, al: 'center', col: '#fff' }); g.restore();
  const us = fit(URL_, 58, cw - 112, 700, 'Mono'), uw = tw(URL_, us, 700, 'Mono'), ul = sm((u - .3) / .6); text(URL_, cw / 2, ch - 72, us, { w: 700, fam: 'Mono', al: 'center', col: CR });
  g.fillStyle = OR; g.fillRect(cw / 2 - uw / 2 * ul, ch - 54, uw * ul, 5);
  if (join && t > join - .6) { const cu = eio((t - (join - .6)) / .55); cursor(lerp(cw * .95, bx + bwid * .62, cu), lerp(ch + 200, fy + fh * .55, cu), pulse(t, join, .2)); ripple(bx + bwid * .62, fy + fh * .55, (t - join) / .45, '#fff', 110); }
  const sh = (u % 1.7) / 1.7; g.save(); rr(0, 0, cw, ch, 34); g.clip(); const sx = lerp(-400, cw + 400, sh), lg = g.createLinearGradient(sx - 260, 0, sx + 260, ch * .3); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,180,140,.10)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch); g.restore();
  g.restore();
}
function footer(t, ts) { text('Demo of Era AI tools. Early access, not yet launched.', W / 2, H - 16, 17, { w: 500, al: 'center', col: 'rgba(243,240,232,.45)', a: sm((t - ts) / .4) }); }
function toolTicker(t, ts, y = 1000, list = null) {
  const TOOLS = list || ['AI IMAGE', 'AI VIDEO', 'AI EDIT', 'VOICEOVER', 'VOICE CLONE', 'DUBBING', 'CLIPPING', 'CAPTIONS', 'MOTION', 'BRAND KITS', '9:16 · 16:9 · 1:1'], ms = 21;
  const ML = TOOLS.reduce((s, x) => s + tw(x, ms, 700, 'Mono', .1) + ms * 1.6 + 18, 0); let mx = -(((t - ts) * 150) % ML); const ma = sm((t - ts - .2) / .4);
  for (let rep = 0; rep < 3; rep++) for (const s of TOOLS) { const pw = tw(s, ms, 700, 'Mono', .1) + ms * 1.6; if (mx + pw > 0 && mx < W) { g.save(); g.globalAlpha = ma; rr(mx, y - ms * 1.05, pw, ms * 2.1, ms * 1.05); g.strokeStyle = 'rgba(255,90,31,.6)'; g.lineWidth = 2; g.stroke(); text(s, mx + ms * .8, y + ms * .36, ms, { w: 700, fam: 'Mono', col: CR, tr: .1 }); g.restore(); } mx += pw + 18; }
}
function grainPass(t, amt = .045) { g.save(); g.globalAlpha = amt; g.globalCompositeOperation = 'overlay'; const gi = grain[Math.floor(t * 30) % 3], ox = Math.floor(hash(t * 7) * 512), oy = Math.floor(hash(t * 13) * 512); g.fillStyle = g.createPattern(gi, 'repeat'); g.translate(-ox, -oy); g.fillRect(ox, oy, W, H); g.restore(); }
function resetCtx() { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.letterSpacing = '0px'; }
window.boot = boot;
window.frame = async (t, q = .92) => { resetCtx(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); await window.render(t); grainPass(t, window.GRAIN ?? .045); return cv.toDataURL('image/jpeg', q); };
