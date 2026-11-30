// ERA AI waitlist film "UNLOCKED". Every frame is a pure function of film time t. 2D canvas; one script, two native layouts (?ar=9x16 | 16x9).
// Beat grid: 126.05 BPM, beat 0 = the SMASH at 2.0 s (the music's drop). Scene boundaries sit on beats.
'use strict';
const Q = new URLSearchParams(location.search), AR = Q.get('ar') || '16x9', V = AR === '9x16';
const W = V ? 1080 : 1920, H = V ? 1920 : 1080, BEAT = 60 / 126.05, b = n => 2.0 + n * BEAT;
const OR = '#FF5A1F', OR2 = '#ff7a45', DEEP = '#B8340A', CH = '#12110F', NB = '#090807', CR = '#F3F0E8', G1 = '#5E5A52', G2 = '#3A3731';
const cl = (x, a = 0, c = 1) => Math.max(a, Math.min(c, x)), lerp = (a, c, u) => a + (c - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); };
const eo = u => 1 - Math.pow(1 - cl(u), 3), eo5 = u => 1 - Math.pow(1 - cl(u), 5), ei = u => Math.pow(cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = (u, c = 1.7) => { u = cl(u); return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pulse = (t, at, d = .35) => (t >= at && t < at + d) ? 1 - eo((t - at) / d) : 0;          // 1 -> 0 decay after an event
let C, cv, g, NFR, grain = [], cache = new Map();
{ const P = CanvasRenderingContext2D.prototype, A = P.arc, R = P.roundRect;                              // eased overshoots can hit -1e-15: clamp radii
  P.arc = function (x, y, r, a, b, c) { return A.call(this, x, y, Math.max(0, r), a, b, c); };
  P.roundRect = function (x, y, w, h, r) { return R.call(this, x, y, w, h, typeof r === 'number' ? Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)) : r); }; }
// ---------- asset loading ----------
function load(src) { let p = cache.get(src); if (!p) { p = new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = () => rej(new Error('img ' + src)); m.src = src; }); cache.set(src, p); if (cache.size > 260) cache.delete(cache.keys().next().value); } return p; }
const seq = (name, i) => load(`frames/${name}/${String(cl(Math.floor(i), 0, NFR[name] - 1)).padStart(4, '0')}.jpg`);
const still = n => load(`frames/img/${n}.jpg`);
async function boot() {
  C = await (await fetch('cues.json')).json(); NFR = C.NFR;
  cv = document.getElementById('c'); cv.width = W; cv.height = H; g = cv.getContext('2d');
  for (const f of ['400 30px Inter', '600 30px Inter', '800 30px Inter', '700 30px Brico', '800 30px Brico', '500 30px Mono', '700 30px Mono', '700 30px Kufi']) await document.fonts.load(f, 'abcé');
  await document.fonts.load('700 30px Kufi', 'نفس');
  for (let k = 0; k < 3; k++) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), id = x.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + (hash(i * .37 + k * 91.7) - .5) * 120; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); grain.push(c); }
  const pre = []; for (const n of ['v0', 'v1', 'v2', 'v3', 'h0', 'h1', 'h2', 'h3', 'surf']) pre.push(still(n)); await Promise.all(pre);
}
// ---------- drawing helpers ----------
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function font(size, w = 600, fam = 'Inter') { g.font = `${w} ${size}px ${fam}`; }
function text(s, x, y, size, o = {}) {
  const { w = 600, fam = 'Inter', col = CR, a = 1, al = 'left', tr = 0, base = 'alphabetic', shadow = 0 } = o; if (a <= 0) return 0;
  g.save(); g.globalAlpha *= cl(a); font(size, w, fam); g.letterSpacing = `${size * tr}px`; g.textAlign = al; g.textBaseline = base; g.fillStyle = col;
  if (shadow) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = shadow; }
  g.fillText(s, x, y); const m = g.measureText(s).width; g.restore(); return m;
}
function tw(s, size, w = 600, fam = 'Inter', tr = 0) { g.save(); font(size, w, fam); g.letterSpacing = `${size * tr}px`; const m = g.measureText(s).width; g.restore(); return m; }
function cover(img, x, y, w, h, { zoom = 1, fx = .5, fy = .5, a = 1, r = 0 } = {}) {         // draw img covering the rect
  if (a <= 0) return; const s = Math.max(w / img.width, h / img.height) * zoom, iw = img.width * s, ih = img.height * s;
  const ox = x + (w - iw) * fx, oy = y + (h - ih) * fy; g.save(); g.globalAlpha *= a; if (r) { rr(x, y, w, h, r); g.clip(); } else { g.beginPath(); g.rect(x, y, w, h); g.clip(); }
  g.drawImage(img, ox, oy, iw, ih); g.restore();
}
function panel(x, y, w, h, r = 28, { fill = 'rgba(24,22,20,.92)', stroke = 'rgba(243,240,232,.14)', glow = 0, a = 1 } = {}) {
  g.save(); g.globalAlpha *= a; g.shadowColor = glow ? `rgba(255,90,31,${.45 * glow})` : 'rgba(0,0,0,.55)'; g.shadowBlur = glow ? 60 : 50; g.shadowOffsetY = glow ? 0 : 18;
  rr(x, y, w, h, r); g.fillStyle = fill; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = stroke; g.stroke(); g.restore();
}
function pill(s, cx, cy, size, { bg = OR, fg = '#fff', a = 1, k = 1, fam = 'Mono', w = 700, tr = .08, icon = null } = {}) {
  if (a <= 0 || k <= 0) return; const t = tw(s, size, w, fam, tr), iw = icon ? size * 1.3 : 0, pw = t + size * 1.6 + iw, ph = size * 2;
  g.save(); g.globalAlpha *= cl(a); g.translate(cx, cy); g.scale(k, k); rr(-pw / 2, -ph / 2, pw, ph, ph / 2); g.fillStyle = bg; g.fill();
  if (icon === 'check') check(-pw / 2 + size * .8 + size * .45, 0, size * .55, 1, fg, size * .16);
  if (icon === 'dot') { g.fillStyle = fg; g.beginPath(); g.arc(-pw / 2 + size * 1.15, 0, size * .28, 0, 7); g.fill(); }
  text(s, -pw / 2 + size * .8 + iw, size * .36, size, { w, fam, col: fg, tr }); g.restore(); return pw;
}
function check(x, y, r, p, col = '#fff', lw = 5) { if (p <= 0) return; g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); const P = [[-.45, .02], [-.12, .35], [.5, -.32]], u1 = cl(p * 2), u2 = cl(p * 2 - 1); g.moveTo(x + P[0][0] * r, y + P[0][1] * r); g.lineTo(x + lerp(P[0][0], P[1][0], u1) * r, y + lerp(P[0][1], P[1][1], u1) * r); if (u2 > 0) g.lineTo(x + lerp(P[1][0], P[2][0], u2) * r, y + lerp(P[1][1], P[2][1], u2) * r); g.stroke(); g.restore(); }
function cursor(x, y, press = 0, a = 1) {                                                         // a pointer arrow
  if (a <= 0) return; g.save(); g.globalAlpha *= a; g.translate(x, y); const k = (V ? 1.25 : 1.1) * (1 - .12 * press); g.scale(k, k);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 44); g.lineTo(11, 33); g.lineTo(19, 52); g.lineTo(27, 48); g.lineTo(19, 30); g.lineTo(34, 30); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#111'; g.lineWidth = 2.5; g.stroke(); g.restore();
}
function ripple(x, y, u, col = OR, R = 90) { if (u <= 0 || u >= 1) return; g.save(); g.globalAlpha = (1 - u) * .9; g.strokeStyle = col; g.lineWidth = 6 * (1 - u) + 1; g.beginPath(); g.arc(x, y, R * eo(u), 0, 7); g.stroke(); g.restore(); }
function bg(t, tint = 0) {                                                                         // charcoal stage: faint grid, orange light streak
  g.fillStyle = NB; g.fillRect(0, 0, W, H);
  const gr = g.createRadialGradient(W * .5, H * .45, 0, W * .5, H * .45, Math.max(W, H) * .75); gr.addColorStop(0, '#1d1a16'); gr.addColorStop(1, NB); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.strokeStyle = 'rgba(243,240,232,.035)'; g.lineWidth = 1; const s = 90, off = (t * 12) % s; g.beginPath(); for (let x = -off; x < W; x += s) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = -off; y < H; y += s) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.restore();
  const sx = W * (.82 + .05 * Math.sin(t * .7)), lg = g.createRadialGradient(sx, H * .2, 0, sx, H * .2, H * .7); lg.addColorStop(0, `rgba(255,90,31,${.16 + .1 * tint})`); lg.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
}
function wordmark(x, y, s, a = 1) { if (a <= 0) return; const w = text('era', x, y, s, { w: 800, fam: 'Brico', a, tr: -.03 }); text('AI', x + w + s * .06, y - s * .42, s * .38, { w: 800, fam: 'Brico', col: OR, a }); return w + s * .5; }
function wave(x, y, w, h, env, { col = OR, bars = 64, a = 1, prog = 1, phase = 0, lw = null } = {}) {   // bar waveform from an envelope array
  if (a <= 0) return; g.save(); g.globalAlpha *= a; const bw = w / bars;
  for (let i = 0; i < bars; i++) { const u = i / bars; if (u > prog) break; const e = env[Math.floor(cl(u + phase, 0, .9999) * env.length)] || 0, hh = Math.max(h * .04, h * e); g.fillStyle = col; rr(x + i * bw + bw * .18, y - hh / 2, bw * .64, hh, Math.min(bw * .32, 6)); g.fill(); }
  g.restore();
}
function envAt(env, rate, t) { const i = t * rate; if (i < 0 || i >= env.length - 1) return 0; const k = Math.floor(i), u = i - k; return lerp(env[k], env[k + 1], u); }
function fit(s, size, maxw, w = 800, fam = 'Brico', tr = 0) { const m = tw(s, size, w, fam, tr); return m > maxw ? size * maxw / m : size; }
function slam(s, cx, cy, size, u, o = {}) {                                                         // text that hits the screen
  if (u <= 0) return; const k = u < .12 ? lerp(1.6, 1, eo(u / .12)) : 1, a = u < .05 ? u / .05 : 1; g.save(); g.translate(cx, cy); g.scale(k, k);
  text(s, 0, size * .35, size, { w: 800, fam: 'Brico', al: 'center', tr: -.02, a: a * (o.a ?? 1), col: o.col || CR, shadow: 30 }); g.restore();
}
// ---------- persistent HUD ----------
const UNLOCK = [[b(11), 'AI IMAGE'], [b(16), 'AI VIDEO'], [b(30), 'AI EDIT'], [b(48), 'VOICE CLONE'], [b(59), 'VOICEOVER + DUBBING'], [b(70), 'CLIPPING'], [b(82), 'EVERYTHING ELSE']];
function unlocked(t) { let n = 0; for (const [s] of UNLOCK) if (t >= s) n++; return n; }
function hud(t) {
  if (t < 2.0) return; const n = unlocked(t), last = n ? UNLOCK[n - 1][0] : -9, p = pulse(t, last, .5), intro = eo((t - 2.0) / .35);
  const x = V ? W - 56 : W - 64, y = V ? 196 : 74, k = 1 + .25 * p;
  g.save(); g.globalAlpha = intro; g.translate(x, y); g.scale(k, k);
  const label = 'TOOLS UNLOCKED', ls = V ? 24 : 22, num = `${n}/7`, ns = V ? 60 : 54, nw = tw(num, ns, 800, 'Mono'), lw = tw(label, ls, 700, 'Mono', .12);
  const pw = Math.max(nw, lw) + 56, ph = V ? 150 : 138; rr(-pw, -ph * .38, pw, ph, 22); g.fillStyle = `rgba(14,12,10,${.78})`; g.fill(); g.lineWidth = 2; g.strokeStyle = p > 0 ? `rgba(255,90,31,${.4 + .6 * p})` : 'rgba(243,240,232,.16)'; g.stroke();
  if (p > 0) { g.shadowColor = OR; g.shadowBlur = 50 * p; g.stroke(); g.shadowBlur = 0; }
  text(label, -pw + 28, -ph * .38 + 40, ls, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.72)', tr: .12 });
  text(num, -pw + 26, -ph * .38 + 40 + ns * 1.02, ns, { w: 800, fam: 'Mono', col: n === 7 ? OR : CR });
  for (let i = 0; i < 7; i++) { const on = i < n, px = -pw + 28 + i * ((pw - 56) / 7), py = ph * .62 - 18, pp = on && i === n - 1 ? p : 0; g.fillStyle = on ? OR : 'rgba(243,240,232,.18)'; rr(px, py, (pw - 56) / 7 - 6, 8, 4); g.fill(); if (pp) { g.shadowColor = OR; g.shadowBlur = 20; g.fill(); g.shadowBlur = 0; } }
  g.restore();
  // the unlock badge: slams in the middle, then flies into the counter
  for (const [s, name] of UNLOCK) {
    const u = t - s; if (u < -.02 || u > .95) continue; if (name === 'EVERYTHING ELSE') continue;
    const fly = eio((u - .62) / .3), cx = lerp(W / 2, x - 120, fly), cy = lerp(V ? H * .44 : H * .5, y, fly), k2 = u < .14 ? back(u / .14, 2.2) : lerp(1, .25, fly), a = u > .9 ? 1 - (u - .9) / .05 : 1;
    g.save(); g.globalAlpha = cl(a); g.translate(cx, cy); g.scale(k2, k2);
    const s1 = V ? 34 : 30, s2 = V ? 74 : 70, w2 = Math.max(tw(name, s2, 800, 'Brico'), tw('UNLOCKED', s1, 700, 'Mono', .2)) + 120, h2 = s2 * 2.5;
    g.shadowColor = 'rgba(255,90,31,.8)'; g.shadowBlur = 80; rr(-w2 / 2, -h2 / 2, w2, h2, 30); g.fillStyle = OR; g.fill(); g.shadowBlur = 0;
    check(-w2 / 2 + 58, -h2 / 2 + 46, 26, cl(u / .3), '#fff', 7);
    text('UNLOCKED', -w2 / 2 + 92, -h2 / 2 + 58, s1, { w: 700, fam: 'Mono', col: '#fff', tr: .2 }); text(name, 0, h2 / 2 - 34, s2, { w: 800, fam: 'Brico', col: '#fff', al: 'center', tr: -.02 });
    g.restore();
  }
}
// ---------- captions (word by word, never before the word is spoken) ----------
function captions(t) {
  const endc = t >= T.end, Y = endc ? (V ? 1715 : 952) : (V && t >= T.edit && t < T.voice) ? 1790 : (V ? H * .775 : H * .885), size = endc ? (V ? 56 : 46) : (V ? 64 : 58), maxw = W * (V ? .86 : .7);
  for (const L of C.CAPS) {
    if (t < L.show || t >= L.end) continue; const fade = sm((L.end - t) / .12);
    if (L.lang !== 'en') {                                             // dubbed line: shown whole at its first spoken word, with the English under it
      const u = t - L.show, k = u < .1 ? lerp(1.25, 1, eo(u / .1)) : 1, s0 = fit(L.text, V ? 74 : 66, maxw, 700, L.lang === 'ar' ? 'Kufi' : 'Brico');
      g.save(); g.translate(W / 2, Y - (V ? 30 : 20)); g.scale(k, k); g.direction = L.lang === 'ar' ? 'rtl' : 'ltr';
      text(L.text, 0, 0, s0, { w: 700, fam: L.lang === 'ar' ? 'Kufi' : 'Brico', al: 'center', col: OR, a: fade, shadow: 24 }); g.restore();
      text(L.en, W / 2, Y + (V ? 70 : 52), V ? 40 : 34, { w: 600, al: 'center', col: CR, a: fade * sm(u / .15), shadow: 20 });
      continue;
    }
    const ws = L.words.filter(w => t >= w.show); if (!ws.length) continue;
    // lay out the visible words (wrap if needed)
    font(size, 800, 'Inter'); const sp = size * .3, rows = [[]]; let rw = 0;
    for (const w of L.words) { const m = g.measureText(w.w).width; if (rw + m > maxw && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push({ ...w, m }); rw += m + sp; }
    rows.forEach((row, ri) => {
      const tot = row.reduce((s, w) => s + w.m + sp, -sp); let x = W / 2 - tot / 2; const y = Y + (ri - (rows.length - 1) / 2) * size * 1.18;
      for (const w of row) {
        if (t >= w.show) {
          const u = t - w.show, act = t < w.next, k = u < .1 ? lerp(1.3, 1, eo(u / .1)) : 1;
          g.save(); g.translate(x + w.m / 2, y); g.scale(k, k);
          if (act) { g.fillStyle = 'rgba(255,90,31,.0)'; }
          text(w.w, 0, 0, size, { w: 800, al: 'center', col: act ? OR : CR, a: fade, shadow: 26 }); g.restore();
        }
        x += w.m + sp;
      }
    });
  }
}
// ---------- scenes ----------
const T = { smash: 2.0, rew: b(3), img: b(4), snap: b(7), pick: b(10), anim: b(13), edit: b(22), drop: b(23), wipe: b(28), voice: b(38), clone: b(45), dub: b(50), clip: b(60), hi: b(63.5), fly: b(67), rest: b(72), all: b(82), end: b(84) };
const PROMPT0 = "make something they can't scroll past", PROMPT1 = 'a giant glowing jellyfish over a rainy city at night';
function promptBar(t, cx, cy, w, str, typed, { chip = null, a = 1, k = 1, caret = true, btn = 0, glow = 0, big = 1 } = {}) {
  if (a <= 0) return; const h = (V ? 132 : 112) * big; g.save(); g.globalAlpha *= a; g.translate(cx, cy); g.scale(k, k);
  panel(-w / 2, -h / 2, w, h, h / 2, { fill: 'rgba(22,20,18,.96)', stroke: glow ? `rgba(255,90,31,${.5 + .5 * glow})` : 'rgba(243,240,232,.22)', glow });
  let x = -w / 2 + 44 * big; const fs = (V ? 40 : 38) * big;
  if (chip) { const cw = pill(chip, x + tw(chip, 22, 700, 'Mono', .1) / 2 + 30, 0, 22, { bg: 'rgba(255,90,31,.16)', fg: OR }); x += cw + 22; }
  const s = str.slice(0, Math.floor(typed)), maxw = w - (x + w / 2) - 150 * big; let fsz = fs; const m = tw(str, fs, 500); if (m > maxw) fsz = fs * maxw / m;
  const mw = text(s, x, fsz * .36, fsz, { w: 500, col: CR });
  if (caret && Math.floor(t * 2.2) % 2 === 0) { g.fillStyle = OR; g.fillRect(x + mw + 4, -fsz * .62, 4, fsz * 1.2); }
  const bx = w / 2 - 66 * big, br = h * .36; g.fillStyle = btn ? OR : 'rgba(255,90,31,.85)'; g.beginPath(); g.arc(bx, 0, br * (1 + .15 * btn), 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx - 14, 0); g.lineTo(bx + 14, 0); g.moveTo(bx + 3, -12); g.lineTo(bx + 15, 0); g.lineTo(bx + 3, 12); g.stroke();
  g.restore();
}
async function sHook(t) {                                                                           // 0 - 2.0: black, a prompt types itself, Enter
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const u = t / 2.0, typed = cl((t - .3) / 1.15) * PROMPT0.length, ent = t > 1.62 ? eo((t - 1.62) / .3) : 0;
  const bw = V ? 1010 : 1640, k = 1 + 2.4 * ei((t - 1.72) / .28), a = 1 - cl((t - 1.9) / .1);
  g.save(); const gl = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * .6); gl.addColorStop(0, `rgba(255,90,31,${.05 + .12 * u})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
  wordmark(W / 2 - (V ? 84 : 84), H / 2 - (V ? 180 : 170), V ? 90 : 90, cl(t / .25) * a);
  promptBar(t, W / 2, H / 2, bw, PROMPT0, typed, { a, k, btn: ent, glow: .3 + ent, big: V ? 1.35 : 1.5 });
  if (t > 1.62 && t < 1.95) { const kk = V ? 1.3 : 1.15; g.save(); g.translate(W / 2, H / 2 + (V ? 190 : 175)); g.scale(kk * (1 - .1 * pulse(t, 1.62, .2)), kk); pill('ENTER ↵', 0, 0, 24, { bg: CR, fg: NB, a: 1 - cl((t - 1.85) / .1) }); g.restore(); }
}
async function sSmash(t) {                                                                          // 2.0 - rew: the first generated shot SMASHES in
  const u = t - T.smash, f = u * 30, im = await seq(V ? 'hero9' : 'hero16', f), z = 1 + .22 * (1 - eo5(u / .45)) + .03 * u;
  cover(im, 0, 0, W, H, { zoom: z });
  if (u < .12) { g.fillStyle = `rgba(255,236,220,${.75 * (1 - u / .12)})`; g.fillRect(0, 0, W, H); }
  vignette(.55);
  const words = ['ONE', 'SENTENCE', 'MADE', 'THIS.'], ts = [b(1), b(1) + .16, b(2), b(2) + .16];
  const sz = V ? 132 : 128; let y0 = V ? H * .42 : H * .44;
  for (let i = 0; i < 4; i++) { const uu = t - ts[i]; if (uu < 0) continue; const line = i < 2 ? 0 : 1, row = words.slice(line * 2, line * 2 + 2).join(' '), wx = tw(row, sz, 800, 'Brico'), pre = i % 2 ? tw(words[i - 1] + ' ', sz, 800, 'Brico') : 0, cx = W / 2 - wx / 2 + pre + tw(words[i], sz, 800, 'Brico') / 2;
    slam(words[i], cx, y0 + line * sz * 1.02, sz, uu, { col: i === 3 ? OR : CR }); }
}
async function sRewind(t) {                                                                         // rew - img: tape rewind back to the prompt
  const u = (t - T.rew) / (T.img - T.rew), f = (T.rew - T.smash) * 30 * (1 - eo(u)), im = await seq(V ? 'hero9' : 'hero16', f);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const k = lerp(1, .5, eio(u)); g.save(); g.translate(W / 2, H / 2); g.scale(k, k); g.globalAlpha = 1 - cl((u - .7) / .3);
  cover(im, -W / 2, -H / 2, W, H, { zoom: 1.05 }); g.restore();
  for (let i = 0; i < 6; i++) { const y = ((hash(Math.floor(t * 30) + i * 7) * H)); g.fillStyle = `rgba(243,240,232,${.12})`; g.fillRect(0, y, W, 3 + 8 * hash(i + t)); }
  text('◀◀', W / 2, H / 2 + 50, 140, { w: 800, fam: 'Inter', al: 'center', col: 'rgba(255,255,255,.85)', a: Math.floor(t * 8) % 2 ? 1 : .55 });
}
const GRID = () => {                                                                                // tile rects for the 2x2 image grid
  if (V) { const tw_ = 460, th = 560, gx = 40, x0 = (W - 2 * tw_ - gx) / 2, y0 = 470; return [0, 1, 2, 3].map(i => [x0 + (i % 2) * (tw_ + gx), y0 + Math.floor(i / 2) * (th + gx), tw_, th]); }
  const tw_ = 700, th = 394, gx = 30, x0 = (W - 2 * tw_ - gx) / 2, y0 = 238; return [0, 1, 2, 3].map(i => [x0 + (i % 2) * (tw_ + gx), y0 + Math.floor(i / 2) * (th + gx), tw_, th]);
};
const GIMG = () => V ? ['v0', 'v1', 'v2', 'v3'] : ['h2', 'h0', 'h1', 'h3'];
function pixelate(img, x, y, w, h, px, r) {                                                          // draw img at a coarse pixel size (a "denoising" reveal)
  const c = pixelate.c || (pixelate.c = document.createElement('canvas')), cw = Math.max(2, Math.round(w / px)), ch = Math.max(2, Math.round(h / px)); c.width = cw; c.height = ch;
  const x2 = c.getContext('2d'), s = Math.max(cw / img.width, ch / img.height); x2.drawImage(img, (cw - img.width * s) / 2, (ch - img.height * s) / 2, img.width * s, img.height * s);
  g.save(); rr(x, y, w, h, r); g.clip(); g.imageSmoothingEnabled = px < 3; g.drawImage(c, x, y, w, h); g.restore();
}
async function sImage(t) {                                                                          // img - anim: prompt -> 4 images -> pick -> fill
  bg(t); const imgs = await Promise.all(GIMG().map(still)), R = GRID(), barY = V ? 330 : 120, bw = V ? 980 : 1500;
  const typed = cl((t - T.img - .1) / .95) * PROMPT1.length, sub = t > T.snap - .2 ? 1 : 0, zoomU = eio((t - T.pick - .05) / .38);
  promptBar(t, W / 2, barY - 60 * zoomU, bw, PROMPT1, typed, { chip: 'IMAGE', btn: pulse(t, T.snap - .22, .3), glow: pulse(t, T.snap - .22, .5), a: 1 - zoomU, caret: t < T.snap });
  // generating label
  if (t > T.snap - .2 && t < T.snap + 1) text('GENERATING  4 VARIATIONS', W / 2, R[0][1] - 26, V ? 26 : 22, { w: 700, fam: 'Mono', al: 'center', col: OR, a: (1 - cl((t - T.snap - .7) / .3)) * (1 - zoomU), tr: .14 });
  for (let i = 3; i >= 0; i--) {
    const s0 = T.snap + i * .11, u = t - s0; if (u < 0) { if (t > T.snap - .2) { const [x, y, w, h] = R[i]; panel(x, y, w, h, 22, { fill: 'rgba(30,27,24,.9)', a: (1 - zoomU) }); const sh = ((t * 1.6 + i * .3) % 1); g.save(); rr(x, y, w, h, 22); g.clip(); const lg = g.createLinearGradient(x + w * (sh * 2 - .5), 0, x + w * (sh * 2), 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.07)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(x, y, w, h); g.restore(); } continue; }
    let [x, y, w, h] = R[i]; const pop = back(u / .22, 1.4), px = Math.max(1, 70 * Math.pow(1 - cl(u / .75), 2));
    if (i === 0 && zoomU > 0) { x = lerp(x, 0, zoomU); y = lerp(y, 0, zoomU); w = lerp(w, W, zoomU); h = lerp(h, H, zoomU); }
    else if (zoomU > 0) { const dx = (x + w / 2 - W / 2), dy = (y + h / 2 - H / 2); x += dx * zoomU * 1.6; y += dy * zoomU * 1.6; }
    g.save(); const cx = x + w / 2, cy = y + h / 2, k = i === 0 && zoomU > 0 ? 1 : pop; g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); g.globalAlpha = i === 0 ? 1 : 1 - zoomU;
    const r = 22 * (1 - zoomU); if (px > 1.5) pixelate(imgs[i], x, y, w, h, px, r); else cover(imgs[i], x, y, w, h, { r, zoom: 1 + .02 * Math.sin(t + i) });
    if (u < .75) { const sy = y + h * cl(u / .75); g.fillStyle = 'rgba(255,90,31,.55)'; g.fillRect(x, sy - 2, w, 4); }
    const sel = i === 0 && t > T.pick - .1; if (sel && zoomU < 1) { g.lineWidth = 6; g.strokeStyle = OR; rr(x, y, w, h, r); g.stroke(); }
    g.restore();
  }
  if (zoomU >= 1) { const im = imgs[0], z = 1 + .04 * (t - T.pick - .43); cover(im, 0, 0, W, H, { zoom: z }); vignette(.4); }
  // cursor: in from bottom-right, picks tile 0
  const [x0, y0, w0, h0] = R[0], tx = x0 + w0 * .55, ty = y0 + h0 * .5, cu = eio((t - (T.pick - .7)) / .6);
  if (t > T.pick - .7 && t < T.pick + .45) { cursor(lerp(W * .85, tx, cu), lerp(H * .9, ty, cu), pulse(t, T.pick, .2)); ripple(tx, ty, (t - T.pick) / .4); }
  if (t > T.pick + .2 && t < T.anim) pill('✦  PICKED  1 / 4', W / 2, V ? 300 : 70, V ? 26 : 22, { bg: 'rgba(14,12,10,.8)', fg: CR, a: sm((t - T.pick - .2) / .15), k: back((t - T.pick - .2) / .25) });
  // "Animate" button, pressed on the beat
  const ab = T.anim, bu = t - (ab - .65); if (bu > 0 && t < ab + .3) { const bx = W / 2, by = V ? H * .62 : H * .7; pill('▶  ANIMATE', bx, by, V ? 36 : 32, { k: back(bu / .25) * (1 + .12 * pulse(t, ab, .25)), a: 1 - cl((t - ab - .1) / .2), fam: 'Inter', w: 800, tr: .04 }); const cu2 = eio((t - (ab - .5)) / .45); cursor(lerp(W * .2, bx + 20, cu2), lerp(H * .95, by + 10, cu2), pulse(t, ab, .2), cl((t - ab + .5) / .1) * (1 - cl((t - ab - .15) / .15))); ripple(bx, by, (t - ab) / .4, '#fff', 140); }
}
function vignette(s = .5) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${s})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
async function sVideo(t) {                                                                          // anim - edit: the still comes alive
  const u = t - T.anim, sp = (NFR[V ? 'hero9' : 'hero16'] - 1) / (T.edit - T.anim) / 30, f = u * 30 * sp, im = await seq(V ? 'hero9' : 'hero16', f);
  const punch = pulse(t, b(16), .3) * .06 + pulse(t, b(18), .3) * .05 + pulse(t, b(20), .3) * .06 + pulse(t, b(13), .35) * .08;
  const still0 = await still(GIMG()[0]);
  if (u < .25) cover(still0, 0, 0, W, H, { zoom: 1 + .04 * (t - T.pick - .43) });
  const RF = t < b(16) ? [1, .5, .5] : t < b(18) ? (V ? [1.75, .5, .18] : [1.8, .62, .1]) : t < b(20) ? (V ? [1.55, .35, .92] : [1.6, .2, .95]) : [1.12 + .05 * (t - b(20)), .5, .45];
  cover(im, 0, 0, W, H, { zoom: (RF[0] + .03 * (t - T.anim)) * (1 + punch), fx: RF[1], fy: RF[2], a: sm(u / .25) });
  if (u < .3) { const r = Math.max(W, H) * eo(u / .3), gr = g.createRadialGradient(W / 2, H * .45, r * .7, W / 2, H * .45, r); gr.addColorStop(0, 'rgba(255,90,31,0)'); gr.addColorStop(.85, `rgba(255,140,80,${.5 * (1 - u / .3)})`); gr.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  vignette(.45);
  // a scrubber timeline: IMAGE -> VIDEO, 0:00 -> 0:04
  const y = V ? 330 : H - 210, x0 = V ? 90 : 300, x1 = W - x0, pr = cl(u / (T.edit - T.anim)), a = sm((u - .2) / .25) * (1 - sm((t - T.edit + .25) / .2));
  if (a > 0) { g.save(); g.globalAlpha = a; panel(x0 - 30, y - 50, x1 - x0 + 60, 100, 50, { fill: 'rgba(14,12,10,.72)' });
    text('IMAGE → VIDEO', x0 + 10, y + 9, V ? 26 : 24, { w: 700, fam: 'Mono', col: OR, tr: .08 }); const tx0 = x0 + (V ? 280 : 280), tx1 = x1 - (V ? 120 : 140);
    g.fillStyle = 'rgba(243,240,232,.2)'; rr(tx0, y - 4, tx1 - tx0, 8, 4); g.fill(); g.fillStyle = OR; rr(tx0, y - 4, (tx1 - tx0) * pr, 8, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(tx0 + (tx1 - tx0) * pr, y, 13, 0, 7); g.fill();
    for (let i = 0; i <= 8; i++) { g.fillStyle = 'rgba(243,240,232,.35)'; g.fillRect(tx0 + (tx1 - tx0) * i / 8 - 1, y + 16, 2, 10); }
    text(`0:0${Math.min(4, Math.floor(pr * 4.04))}`, x1 - 10, y + 9, V ? 26 : 24, { w: 700, fam: 'Mono', al: 'right' }); g.restore(); }
  const ch = [[b(16.6), 'CAMERA · PUSH IN'], [b(18), 'RAIN · FOG · LIGHT'], [b(20), '1 IMAGE → 4 SEC SHOT']];
  for (const [s, lab] of ch) { const uu = t - s; if (uu < 0 || uu > .95) continue; pill(lab, W / 2, V ? H * .64 : H * .68, V ? 30 : 28, { bg: 'rgba(14,12,10,.82)', fg: CR, k: back(uu / .2), a: 1 - cl((uu - .75) / .2) }); }
}
// -- AI edit -----------------------------------------------------------------------------------------
const EP = () => V ? [100, 400, 880, 900] : [120, 150, 1220, 686];     // the editor's picture panel (x,y,w,h)
async function sEdit(t) {
  bg(t, .3); const [px, py, pw, ph] = EP(), u = t - T.edit;
  text('ERA · AI DIRECTOR', V ? 100 : 180, V ? 420 : 118, V ? 26 : 22, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.6)', tr: .16, a: sm(u / .2) });
  // phase a: the raw file drops in
  if (t < T.wipe) {
    const land = T.drop, du = (t - (land - .45)) / .45, fall = eo5(du), fy = lerp(-ph, py, fall), shake = pulse(t, land, .3) * 10;
    panel(px, py, pw, ph, 28, { fill: 'rgba(20,18,16,.9)', stroke: t < land ? 'rgba(255,90,31,.6)' : 'rgba(243,240,232,.14)' });
    if (t < land) { g.save(); g.setLineDash([18, 14]); g.lineDashOffset = -t * 60; g.strokeStyle = 'rgba(255,90,31,.7)'; g.lineWidth = 3; rr(px + 24, py + 24, pw - 48, ph - 48, 20); g.stroke(); g.restore(); text('DROP RAW FOOTAGE', px + pw / 2, py + ph / 2 + 14, V ? 46 : 44, { w: 800, fam: 'Brico', al: 'center', col: 'rgba(243,240,232,.55)' }); }
    const rf = (t - (land - .45)) * 30 * .55, im = await seq('raw', Math.max(0, rf));
    if (du > 0) { g.save(); g.translate(0, shake * Math.sin(t * 90)); cover(im, px, Math.min(fy, py), pw, ph, { r: 28, zoom: 1.0 }); g.fillStyle = 'rgba(40,40,40,.18)'; rr(px, Math.min(fy, py), pw, ph, 28); g.fill(); g.restore();
      if (t >= land) { pill('RAW · UNEDITED · 03:24', px + (V ? 250 : 240), py + 50, V ? 24 : 22, { bg: 'rgba(0,0,0,.65)', fg: CR, icon: 'dot' }); } }
    // checklist (what Era does to it)
    const items = ['Cut the pauses', 'Zoom punches', 'Captions', 'Colour grade', 'Motion graphics'], lx = V ? 120 : px + pw + 60, ly = V ? py + ph + 80 : py + 40, step = V ? 60 : 86;
    if (!V) panel(lx - 30, ly - 20, W - lx - 150, items.length * step + 60, 26, { a: sm((t - land) / .2) });
    for (let i = 0; i < items.length; i++) { const s0 = land + .45 + i * BEAT * .9, uu = t - s0; if (uu < -.3) continue; const a = sm((uu + .3) / .2), done = uu > 0, yy = ly + 30 + i * step;
      g.save(); g.globalAlpha = a; g.fillStyle = done ? OR : 'rgba(243,240,232,.15)'; g.beginPath(); g.arc(lx + 22, yy, 22, 0, 7); g.fill(); if (done) check(lx + 22, yy + 1, 17, cl(uu / .2), '#fff', 5);
      text(items[i], lx + 66, yy + 15, V ? 42 : 40, { w: 700, col: done ? CR : 'rgba(243,240,232,.5)' }); g.restore(); }
    if (t > land + .3) { const pr = cl((t - land - .3) / (T.wipe - land - .4)); g.fillStyle = 'rgba(243,240,232,.12)'; rr(px, py + ph + 24, pw, 10, 5); g.fill(); g.fillStyle = OR; rr(px, py + ph + 24, pw * pr, 10, 5); g.fill(); if (!V) text(`EDITING ${Math.floor(pr * 100)}%`, px + pw, py + ph + 70, 22, { w: 700, fam: 'Mono', al: 'right', col: OR, tr: .1 }); }
    return;
  }
  // phase b: RAW | ERA split wipe, then the edit plays with punches
  const wu = eio((t - T.wipe) / .55), div = lerp(px + pw, px + pw * .5, wu), div2 = t > b(29.5) ? lerp(px + pw * .5, px, eio((t - b(29.5)) / .35)) : div;
  const ed = t < b(32) ? ['looks', (t - T.wipe) * 30 + 30] : t < b(35) ? ['askedit', (t - b(32)) * 30 + 70] : ['looks', (t - b(35)) * 30 + 100];
  const punch = 1 + .07 * pulse(t, b(30), .35) + .1 * pulse(t, b(32), .3) + .08 * pulse(t, b(33.5), .3) + .1 * pulse(t, b(35), .3) + .06 * pulse(t, b(36.5), .3);
  const imR = await seq('raw', 40 + (t - T.wipe) * 30 * .55), imE = await seq(ed[0], ed[1]);
  const big = eio((t - b(30)) / .4), X = lerp(px, V ? 40 : 120, big), Y = lerp(py, V ? 400 : 100, big), Wd = lerp(pw, V ? 1000 : 1680, big), Ht = lerp(ph, V ? 1150 : 790, big);
  panel(X, Y, Wd, Ht, 28, { glow: pulse(t, T.wipe, .6) });
  cover(imE, X, Y, Wd, Ht, { r: 28, zoom: punch, fx: .5, fy: .45 });
  const dX = lerp(div2, X, 0) * 1; if (div2 > px + 1 && t < b(30.2)) { g.save(); rr(X, Y, Wd, Ht, 28); g.clip(); g.beginPath(); g.rect(X, Y, dX - X, Ht); g.clip(); cover(imR, X, Y, Wd, Ht, { r: 28 }); g.fillStyle = 'rgba(60,60,60,.2)'; g.fillRect(X, Y, Wd, Ht); g.restore();
    g.save(); g.shadowColor = OR; g.shadowBlur = 30; g.fillStyle = OR; g.fillRect(dX - 3, Y, 6, Ht); g.restore(); g.fillStyle = OR; g.beginPath(); g.arc(dX, Y + Ht / 2, 26, 0, 7); g.fill();
    pill('RAW', X + 90, Y + 50, 24, { bg: 'rgba(0,0,0,.7)', fg: CR, a: cl((dX - X - 140) / 60) }); }
  pill('ERA EDIT', X + Wd - 120, Y + 50, 24, { bg: OR, fg: '#fff', k: back((t - T.wipe - .2) / .25) });
  if (t > b(33)) { const tu = t - b(33); pill('✓  EXPORTED · 1080p', W / 2, V ? Y + Ht + 70 : Y + Ht + 60, V ? 30 : 26, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back(tu / .25), a: 1 - cl((t - T.voice + .25) / .2) }); }
  if (false) text('Drop it raw. Get it back finished.', W / 2, py + ph + 120, 40, { w: 700, al: 'center', col: 'rgba(243,240,232,.7)', a: 1 - big });
}
// -- voice clone --------------------------------------------------------------------------------------
async function sVoice(t) {
  g.fillStyle = '#050403'; g.fillRect(0, 0, W, H); const u = t - T.voice, e = envAt(C.VOENV, C.ENVR, t);
  const gl = g.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, W * .7); gl.addColorStop(0, `rgba(255,90,31,${.08 + .25 * e})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  if (t < T.clone) {
    // a live waveform of the voice you are hearing
    const bars = V ? 46 : 72, bw = (V ? 960 : 1500) / bars, cx = W / 2, cy = V ? H * .45 : H * .5, hh = V ? 520 : 420, dim = 1 - .75 * sm((t - C.MARK.never) / .15);
    g.save(); g.globalAlpha = dim;
    for (let i = 0; i < bars; i++) { const d = Math.abs(i - bars / 2) / (bars / 2), lag = d * .25, v = envAt(C.VOENV, C.ENVR, t - lag) * (1 - .55 * d * d) + .02, h = Math.max(8, hh * v); g.fillStyle = i % 2 ? OR : OR2; rr(cx - bars * bw / 2 + i * bw + bw * .2, cy - h / 2, bw * .6, h, bw * .3); g.fill(); }
    g.restore();
    pill('●  LIVE VOICE', W / 2, V ? 420 : 120, V ? 28 : 24, { bg: 'rgba(255,90,31,.15)', fg: OR, a: sm(u / .2) });
    const nv = C.MARK.never; if (t > nv) { const uu = t - nv, sz = V ? 104 : 112; slam('THIS VOICE', W / 2, (V ? H * .45 : H * .5) - sz * .62, sz, uu); slam("ISN'T RECORDED.", W / 2, (V ? H * .45 : H * .5) + sz * .5, sz, uu - .12, { col: OR }); }
    return;
  }
  // the clone panel: 10 s of the founder's real voice -> a clone that says anything
  const cu = t - T.clone, pw = V ? 960 : 1300, ph = V ? 820 : 640, px = (W - pw) / 2, py = V ? 470 : (H - ph) / 2 - 20, k = back(cu / .3, 1.2);
  g.save(); g.translate(W / 2, py + ph / 2); g.scale(k, k); g.translate(-W / 2, -(py + ph / 2));
  panel(px, py, pw, ph, 32, { glow: pulse(t, b(48), .8) });
  text('VOICE CLONE', px + 48, py + 74, V ? 30 : 28, { w: 700, fam: 'Mono', col: OR, tr: .16 });
  const r1 = py + 130, rh = V ? 220 : 170;
  panel(px + 40, r1, pw - 80, rh, 20, { fill: 'rgba(255,255,255,.03)' });
  text('REFERENCE', px + 72, r1 + 52, V ? 26 : 24, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.6)', tr: .12 }); text('founder_voice.wav · 0:10', px + pw - 72, r1 + 52, V ? 26 : 24, { w: 600, fam: 'Mono', al: 'right', col: 'rgba(243,240,232,.6)' });
  wave(px + 72, r1 + rh * .62, pw - 144, rh * .5, C.REFENV, { col: 'rgba(243,240,232,.55)', bars: V ? 70 : 110, prog: cl(cu / .5) });
  const r2 = r1 + rh + 50, pr = cl((cu - .3) / 1.0);
  g.save(); g.strokeStyle = OR; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, r1 + rh + 6); g.lineTo(W / 2, r2 - 8); g.stroke(); g.restore();
  panel(px + 40, r2, pw - 80, rh, 20, { fill: 'rgba(255,90,31,.06)', stroke: 'rgba(255,90,31,.5)' });
  text('CLONE', px + 72, r2 + 52, V ? 26 : 24, { w: 700, fam: 'Mono', col: OR, tr: .12 }); text(pr < 1 ? `cloning ${Math.floor(pr * 100)}%` : 'ready · any script, any language', px + pw - 72, r2 + 52, V ? 26 : 24, { w: 600, fam: 'Mono', al: 'right', col: OR });
  wave(px + 72, r2 + rh * .62, pw - 144, rh * .5, C.CLONEENV, { col: OR, bars: V ? 70 : 110, prog: pr, phase: 0 });
  if (pr >= 1) { const uu = t - (T.clone + 1.3); pill('✓  SOUNDS LIKE YOU', W / 2, r2 + rh + (V ? 110 : 80), V ? 34 : 30, { k: back(uu / .25), fam: 'Inter', w: 800, tr: .03 }); }
  g.restore();
}
// -- dubbing -------------------------------------------------------------------------------------------
async function sDub(t) {
  g.fillStyle = '#060504'; g.fillRect(0, 0, W, H); bg(t, .6); const e = envAt(C.VOENV, C.ENVR, t);
  const L = [['ENGLISH', 'Brico', T.dub - 9], ['العربية', 'Kufi', C.MARK.ar], ['ESPAÑOL', 'Brico', C.MARK.es]];
  let cur = 0; for (let i = 0; i < 3; i++) if (t >= L[i][2] - .18) cur = i;
  const sw = cur > 0 ? eio((t - (L[cur][2] - .18)) / .25) : 1, cy = V ? H * .34 : H * .34, sz = V ? 150 : 170;
  g.save(); g.beginPath(); g.rect(0, cy - sz * 1.1, W, sz * 1.6); g.clip();
  for (let i = 0; i < 3; i++) { const off = (i - cur + (1 - sw)) * sz * 1.25; if (Math.abs(off) > sz * 1.6) continue; const s = fit(L[i][0], sz, W * .86, 800, L[i][1]); text(L[i][0], W / 2, cy + off + s * .3, s, { w: L[i][1] === 'Kufi' ? 700 : 800, fam: L[i][1], al: 'center', col: CR, a: 1 - cl(Math.abs(off) / (sz * 1.1)) }); }
  g.restore();
  // chips row
  const chips = ['EN', 'AR', 'ES', 'FR', 'HI', 'PT'], cwid = V ? 130 : 140, cx0 = W / 2 - (chips.length - 1) * cwid / 2, chy = V ? H * .45 : H * .5;
  for (let i = 0; i < chips.length; i++) { const on = i === cur, p = on ? pulse(t, L[cur][2] - .18, .4) : 0; pill(chips[i], cx0 + i * cwid, chy, V ? 30 : 28, { bg: on ? OR : 'rgba(243,240,232,.08)', fg: on ? '#fff' : 'rgba(243,240,232,.6)', k: 1 + .25 * p }); }
  // the voice, as a wide waveform
  const bars = V ? 40 : 80, ww = V ? 940 : 1600, wy = V ? H * .56 : H * .68, hh = V ? 220 : 200;
  for (let i = 0; i < bars; i++) { const d = Math.abs(i - bars / 2) / (bars / 2), v = envAt(C.VOENV, C.ENVR, t - d * .2) * (1 - .5 * d * d) + .03, h = Math.max(6, hh * v); g.fillStyle = OR; rr(W / 2 - ww / 2 + i * ww / bars + 3, wy - h / 2, ww / bars - 6, h, 4); g.fill(); }
  text('SAME VOICE · EVERY LANGUAGE', W / 2, V ? 560 : 120, V ? 30 : 28, { w: 700, fam: 'Mono', al: 'center', col: 'rgba(243,240,232,.7)', tr: .16 });
}
// -- clipping ------------------------------------------------------------------------------------------
const HI = [[.12, 98], [.31, 94], [.47, 91], [.66, 89], [.84, 87]];
const CLIPSRC = [['tiktok', 0, 1], ['hero9', 0, 1], ['surf', 0, 1], ['looks', 40, .56], ['neon', 0, .56]];
async function sClip(t) {
  bg(t, .3); const u = t - T.clip;
  const tx0 = V ? 60 : 140, tx1 = W - tx0, ty = V ? 520 : 250, th = V ? 150 : 120, flyU = eio((t - T.fly) / .55), tlA = 1 - flyU * .65;
  text('podcast_ep12.mp4', tx0, ty - 40, V ? 34 : 30, { w: 700, a: tlA }); text('1:04:12', tx1, ty - 40, V ? 34 : 30, { w: 700, fam: 'Mono', al: 'right', col: OR, a: tlA });
  // thumbnail strip + long waveform
  const n = V ? 8 : 14, cw = (tx1 - tx0) / n, srcs = ['raw', 'looks', 'askedit', 'graded', 'rawwipe'];
  g.save(); g.globalAlpha = tlA; rr(tx0, ty, tx1 - tx0, th, 14); g.clip();
  for (let i = 0; i < n; i++) { const s = srcs[i % srcs.length], im = await seq(s, (i * 37) % NFR[s]); cover(im, tx0 + i * cw, ty, cw - 2, th, {}); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(tx0, ty, tx1 - tx0, th); g.restore();
  const wy = ty + th + (V ? 90 : 70); wave(tx0, wy, tx1 - tx0, V ? 120 : 90, C.PODENV, { col: `rgba(243,240,232,${.35 * tlA})`, bars: V ? 110 : 190 });
  // scanning playhead + timecode
  const scan = cl(u / (T.hi - T.clip + .9)), phx = lerp(tx0, tx1, eio(scan));
  if (scan < 1) { g.fillStyle = OR; g.fillRect(phx - 2, ty - 16, 4, th + (V ? 200 : 160)); const sec = Math.floor(scan * 3852); text(`SCANNING  ${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`, W / 2, wy + (V ? 150 : 120), V ? 30 : 26, { w: 700, fam: 'Mono', al: 'center', col: OR, tr: .12, a: tlA }); }
  // highlights with virality scores
  for (let i = 0; i < HI.length; i++) { const s0 = T.hi + i * BEAT * .5, uu = t - s0; if (uu < 0) continue; const [p, sc] = HI[i], hx = tx0 + (tx1 - tx0) * p, hw = (tx1 - tx0) * .07;
    g.save(); g.globalAlpha = tlA; g.fillStyle = 'rgba(255,90,31,.35)'; g.fillRect(hx, ty, hw, th); g.strokeStyle = OR; g.lineWidth = 4; g.strokeRect(hx, ty, hw, th); g.restore();
    if (flyU < 1) pill(String(sc), hx + hw / 2, ty - (V ? 100 : 90) - (i % 2) * (V ? 0 : 0), V ? 30 : 26, { k: back(uu / .2), a: 1 - flyU, icon: null, fam: 'Mono' }); }
  if (u > .2 && t < T.fly + .2) text('VIRALITY SCORE', tx0, ty - (V ? 150 : 140), V ? 24 : 22, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.55)', tr: .16, a: sm((t - T.hi) / .2) * (1 - flyU) });
  // five vertical clips fly out of the highlights
  if (t >= T.fly - .05) {
    const cwid = V ? 300 : 300, chh = cwid * 16 / 9, gap = V ? 20 : 34, rowY = V ? [820, 1180] : [H - chh - 90];
    for (let i = 0; i < 5; i++) {
      const s0 = T.fly + i * .09, uu = eio((t - s0) / .5); if (t < s0) continue; const [p] = HI[i], sx = tx0 + (tx1 - tx0) * (p + .035), sy = ty + th / 2;
      let ex, ey, rot; if (V) { const row = i < 3 ? 0 : 1, k = i < 3 ? i : i - 3, cnt = row ? 2 : 3; ex = W / 2 + (k - (cnt - 1) / 2) * (cwid + gap); ey = row ? 1440 : 1010; rot = (k - (cnt - 1) / 2) * .05; }
      else { ex = W / 2 + (i - 2) * (cwid + gap); ey = H - chh / 2 - 70; rot = (i - 2) * .035; }
      const x = lerp(sx, ex, uu), y = lerp(sy, ey, uu), sc = lerp(.15, V ? .62 : 1, uu) * (1 + .08 * pulse(t, s0 + .5, .25));
      const [src, f0, spd] = CLIPSRC[i], im = await seq(src, f0 + (t - s0) * 30 * spd);
      g.save(); g.translate(x, y); g.rotate(rot * uu); g.scale(sc, sc); panel(-cwid / 2, -chh / 2, cwid, chh, 26, { fill: '#000' }); cover(im, -cwid / 2, -chh / 2, cwid, chh, { r: 26 });
      text(`${HI[i][1]}`, -cwid / 2 + 22, -chh / 2 + 52, 34, { w: 800, fam: 'Mono', col: OR, shadow: 12 }); text('9:16', cwid / 2 - 22, -chh / 2 + 50, 24, { w: 700, fam: 'Mono', al: 'right', col: CR, shadow: 12 }); g.restore();
    }
    const xu = t - (T.fly + .65); if (xu > 0) pill('+5 MORE  ·  10 CLIPS', W / 2, V ? 1750 : 175, V ? 34 : 30, { k: back(xu / .25), fam: 'Inter', w: 800, tr: .03, a: 1 - cl((t - T.rest + .2) / .15) });
  }
}
// -- everything else: rapid fire --------------------------------------------------------------------------
const PAL = [['EMBER', ['#FF5A1F', '#B8340A', '#F3F0E8']], ['SIGNAL', ['#4F7BFF', '#0E1B3D', '#E8EEFF']], ['PASTEL POP', ['#FF9EC7', '#9ED8FF', '#FFF3A6']], ['NIGHT DRIVE', ['#7B2CFF', '#FF2E88', '#0A0420']]];
async function sRest(t) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H); bg(t, .4);
  const M = C.MARK, cat = t < M.motion ? 0 : t < M.brand ? 1 : t < M.format ? 2 : 3, starts = [T.rest, M.motion, M.brand, M.format], k = Math.floor((t - starts[cat]) / (BEAT * .5)), cu = t - (starts[cat] + k * BEAT * .5);
  const label = ['CAPTIONS', 'MOTION', 'BRAND', 'EVERY FORMAT'][cat], lp = pulse(t, starts[cat], .4);
  const fw = V ? 960 : 1180, fh = fw * 9 / 16, fx = (W - fw) / 2, fy = V ? 640 : 172;
  const kick = 1 + .06 * (1 - eo(cu / .2));
  if (cat === 0) { const s = ['looks', 'mono', 'neon', 'askedit', 'looks'][k % 5], f0 = [70, 30, 40, 140, 130][k % 5], im = await seq(s, f0 + cu * 30);
    g.save(); g.translate(W / 2, fy + fh / 2); g.scale(kick, kick); panel(-fw / 2, -fh / 2, fw, fh, 26); cover(im, -fw / 2, -fh / 2, fw, fh, { r: 26 }); g.restore();
    pill(['BOLD POP', 'CLEAN MONO', 'NEON', 'KINETIC', 'HIGHLIGHT'][k % 5], W / 2, fy + fh + (V ? 60 : 46), V ? 28 : 26, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back(cu / .2) }); }
  if (cat === 1) { const im = await seq('graded', (t * 30) % NFR.graded);
    g.save(); g.translate(W / 2, fy + fh / 2); g.scale(kick, kick); panel(-fw / 2, -fh / 2, fw, fh, 26); cover(im, -fw / 2, -fh / 2, fw, fh, { r: 26 });
    g.beginPath(); g.roundRect(-fw / 2, -fh / 2, fw, fh, 26); g.clip(); const mu = cl((t - M.motion) / (M.brand - M.motion));
    if (k % 2 === 0) { for (let i = 0; i < 5; i++) { const hh = fh * .55 * eo(cl(cu / .25 - i * .15)) * (.4 + .6 * hash(i + 3)), bw = fw * .07; g.fillStyle = i === 2 ? OR : 'rgba(243,240,232,.9)'; rr(fw * .1 + i * bw * 1.3, fh * .4 - hh, bw, hh, 6); g.fill(); } }
    else { const lt = eo(cu / .25); g.fillStyle = OR; rr(-fw / 2 + 40, fh / 2 - 170, (fw * .55) * lt, 110, 16); g.fill(); text('Lower third · auto', -fw / 2 + 70, fh / 2 - 100, V ? 40 : 46, { w: 800, a: lt }); }
    for (let i = 0; i < 3; i++) { const a = (t * 2 + i * 2.1), r = 60 + 30 * i; g.strokeStyle = 'rgba(255,90,31,.8)'; g.lineWidth = 6; g.beginPath(); g.arc(fw * .3, -fh * .2, r, a, a + 1.6 * mu + .6); g.stroke(); }
    g.restore(); }
  if (cat === 2) { const [nm, cols] = PAL[k % PAL.length], im = await seq('graded', 10 + (t * 30) % 25);
    g.save(); g.translate(W / 2, fy + fh / 2); g.scale(kick, kick); panel(-fw / 2, -fh / 2, fw, fh, 26); cover(im, -fw / 2, -fh / 2, fw, fh, { r: 26 });
    g.beginPath(); g.roundRect(-fw / 2, -fh / 2, fw, fh, 26); g.clip(); g.globalCompositeOperation = 'color'; g.fillStyle = cols[0]; g.globalAlpha = .45; g.fillRect(-fw / 2, -fh / 2, fw, fh); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = cols[0]; rr(-fw / 2 + 40, fh / 2 - 150, fw * .5, 90, 14); g.fill(); text('YOUR BRAND', -fw / 2 + 70, fh / 2 - 90, V ? 44 : 48, { w: 800, fam: 'Brico', col: cols[2] }); g.restore();
    const swy = fy + fh + (V ? 70 : 50), swr = V ? 40 : 28, swx = V ? W / 2 - 150 : W / 2 - 260; for (let i = 0; i < 3; i++) { const sx = swx + i * (V ? 150 : 90); g.fillStyle = cols[i]; g.beginPath(); g.arc(sx, swy, swr * back(cl(cu / .2 - i * .1)), 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; g.stroke(); }
    text(nm, V ? W / 2 : W / 2 + 20, V ? fy + fh + 160 : swy + 10, V ? 30 : 28, { w: 700, fam: 'Mono', al: V ? 'center' : 'left', col: CR, tr: .14 }); }
  if (cat === 3) { const asp = [[9, 16], [16, 9], [1, 1], [4, 5]][k % 4], pa = [[9, 16], [16, 9], [1, 1], [4, 5]][(k + 3) % 4], mu = eio(cu / .25), ar = lerp(pa[0] / pa[1], asp[0] / asp[1], mu);
    const maxh = V ? 820 : 640, maxw = V ? 960 : 1180; let fh2 = maxh, fw2 = fh2 * ar; if (fw2 > maxw) { fw2 = maxw; fh2 = fw2 / ar; }
    const cy = V ? 1000 : 505, im = await seq('surf', (t - M.format) * 30 % NFR.surf), im2 = await seq('hero16', 30 + (t - M.format) * 30);
    panel(W / 2 - fw2 / 2, cy - fh2 / 2, fw2, fh2, 26, { glow: .5 }); cover(ar < 1 ? im : im2, W / 2 - fw2 / 2, cy - fh2 / 2, fw2, fh2, { r: 26 });
    pill(`${asp[0]}:${asp[1]}`, W / 2, cy - fh2 / 2 + 60, V ? 34 : 32, { k: back(cu / .2) });
  }
  slam(label, W / 2, V ? 470 : 110, V ? 96 : 84, t - starts[cat], { col: CR });
  // 7/7: everything unlocked
  const au = t - T.all; if (au > 0) { g.fillStyle = `rgba(255,90,31,${.92 * eo(au / .15)})`; g.fillRect(0, 0, W, H); const sz = V ? 124 : 150; slam('ALL TOOLS', W / 2, H / 2 - sz * .6, sz, au, { col: '#fff' }); slam('UNLOCKED', W / 2, H / 2 + sz * .5, sz, au - .1, { col: NB }); }
}
// -- end card ------------------------------------------------------------------------------------------
async function sEnd(t) {
  bg(t, 1); const u = t - T.end, M = C.MARK;
  const col = eio(u / .45), sh = 1 - col;                                                    // the orange collapses into the prompt bar
  if (sh > 0) { g.fillStyle = `rgba(255,90,31,${.92 * sh})`; const r = Math.max(W, H) * sh; g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.fill(); }
  const cardIn = eio((t - M.spots + .15) / .5), barY = lerp(V ? H * .5 : H * .5, V ? 520 : 170, cardIn), bw = V ? 960 : 1180;
  wordmark(W / 2 - (V ? 112 : 104), barY - (V ? 150 : 135), V ? 120 : 108, sm(u / .3) * (V ? 1 : 1 - cardIn));
  promptBar(t, W / 2, barY, bw, 'one prompt, every tool.', cl((u - .1) / .6) * 23, { k: back(u / .4, 1.2), caret: t < M.spots, glow: .4 + .3 * Math.sin(t * 3) });
  if (cardIn > 0) {
    const pk = 1 + .012 * Math.max(0, t - M.spots); g.save(); g.translate(W / 2, V ? 1150 : 560); g.scale(pk, pk); g.translate(-W / 2, V ? -1150 : -560);
    const cw = V ? 960 : 1180, ch = V ? 900 : 590, cx = (W - cw) / 2, cy = lerp(H, V ? 700 : 268, cardIn);
    panel(cx, cy, cw, ch, 34, { fill: 'rgba(22,20,18,.97)', glow: .4 + .2 * Math.sin(t * 2.5) });
    const live = .5 + .5 * Math.sin(t * 6); g.fillStyle = OR; g.globalAlpha = .4 + .6 * live; g.beginPath(); g.arc(cx + 60, cy + 70, 10, 0, 7); g.fill(); g.globalAlpha = 1;
    text('FOUNDING SPOTS OPEN', cx + 86, cy + 80, V ? 30 : 28, { w: 700, fam: 'Mono', col: OR, tr: .14 });
    text('Join the waitlist', cx + 56, cy + (V ? 190 : 170), V ? 92 : 84, { w: 800, fam: 'Brico', tr: -.02 });
    text('Early access + 20% off at launch.', cx + 58, cy + (V ? 270 : 240), V ? 42 : 38, { w: 500, col: 'rgba(243,240,232,.75)' });
    // email field + button
    const fy = cy + (V ? 340 : 300), fw = V ? cw - 112 : cw - 112 - 380, fh = 96; rr(cx + 56, fy, fw, fh, 48); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill(); g.strokeStyle = 'rgba(243,240,232,.2)'; g.lineWidth = 2; g.stroke();
    const em = 'you@yourstudio.com', ty = cl((t - M.spots - .5) / .9) * em.length; const mw = text(em.slice(0, Math.floor(ty)), cx + 100, fy + 60, V ? 38 : 36, { w: 500, col: CR }); if (Math.floor(t * 2.2) % 2) { g.fillStyle = OR; g.fillRect(cx + 104 + mw, fy + 26, 3, 44); }
    const bx = V ? cx + 56 : cx + 56 + fw + 24, by = V ? fy + fh + 30 : fy, bwid = V ? cw - 112 : 356, bp = pulse(t, M.join, .4) + pulse(t, M.join + 1.6, .4);
    g.save(); g.translate(bx + bwid / 2, by + fh / 2); g.scale(1 + .05 * bp, 1 + .05 * bp); rr(-bwid / 2, -fh / 2, bwid, fh, 48); g.fillStyle = OR; g.shadowColor = OR; g.shadowBlur = 30 + 40 * bp; g.fill(); g.shadowBlur = 0;
    text('Join the waitlist  →', 0, 13, V ? 40 : 34, { w: 800, al: 'center', col: '#fff' }); g.restore();
    // the URL, big
    const uy = V ? by + fh + 150 : cy + ch - 70, us = fit('era-waitlist.eraai.workers.dev', V ? 62 : 58, cw - 112, 700, 'Mono');
    text('era-waitlist.eraai.workers.dev', W / 2, uy, us, { w: 700, fam: 'Mono', al: 'center', col: CR });
    g.fillStyle = OR; const ul = (V ? 0 : 0); g.fillRect(W / 2 - tw('era-waitlist.eraai.workers.dev', us, 700, 'Mono') / 2 * sm((t - M.spots - .3) / .6), uy + 18 + ul, tw('era-waitlist.eraai.workers.dev', us, 700, 'Mono') * sm((t - M.spots - .3) / .6), 5);
    const cu2 = eio((t - (M.join - .6)) / .55); if (t > M.join - .6) { cursor(lerp(W * .85, bx + bwid * .62, cu2), lerp(H * .98, by + fh * .55, cu2), pulse(t, M.join, .2) + pulse(t, M.join + 1.6, .2)); ripple(bx + bwid * .62, by + fh * .55, (t - M.join) / .45, '#fff', 120); }
    const sh = ((t - M.spots) % 1.7) / 1.7; g.save(); rr(cx, cy, cw, ch, 34); g.clip(); const sx = lerp(cx - 400, cx + cw + 400, sh), lg = g.createLinearGradient(sx - 260, cy, sx + 260, cy + ch * .3); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,180,140,.10)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(cx, cy, cw, ch); g.restore();
    g.restore();
    // every tool, scrolling
    const TOOLS = ['AI IMAGE', 'AI VIDEO', 'AI EDIT', 'VOICE CLONE', 'VOICEOVER', 'DUBBING', 'CLIPPING', 'CAPTIONS', 'MOTION', 'BRAND KITS', '9:16 · 16:9 · 1:1', 'THUMBNAILS'], my = V ? 1810 : 1006, ms = V ? 26 : 22;
    const ML = TOOLS.reduce((s, x) => s + tw(x, ms, 700, 'Mono', .1) + ms * 1.6 + 18, 0); let mx = -(((t - M.spots) * 160) % ML); const ma = sm((t - M.spots - .2) / .4);
    for (let rep = 0; rep < 3; rep++) for (const s of TOOLS) { const pw = tw(s, ms, 700, 'Mono', .1) + ms * 1.6; if (mx + pw > 0 && mx < W) { g.save(); g.globalAlpha = ma; rr(mx, my - ms * 1.05, pw, ms * 2.1, ms * 1.05); g.strokeStyle = 'rgba(255,90,31,.6)'; g.lineWidth = 2; g.stroke(); text(s, mx + ms * .8, my + ms * .36, ms, { w: 700, fam: 'Mono', col: CR, tr: .1 }); g.restore(); } mx += pw + 18; }
  }
  text('Demo of Era AI tools. Early access, not yet launched.', W / 2, H - (V ? 50 : 14), V ? 22 : 16, { w: 500, al: 'center', col: 'rgba(243,240,232,.4)', a: sm((t - M.spots) / .4) });
}
// ---------- frame ----------
async function render(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (t < T.smash) await sHook(t); else if (t < T.rew) await sSmash(t); else if (t < T.img) await sRewind(t); else if (t < T.anim) await sImage(t); else if (t < T.edit) await sVideo(t);
  else if (t < T.voice) await sEdit(t); else if (t < T.dub) await sVoice(t); else if (t < T.clip) await sDub(t); else if (t < T.rest) await sClip(t); else if (t < T.end) await sRest(t); else await sEnd(t);
  if (t > .1) wordmark(V ? 56 : 64, V ? 240 : 96, V ? 46 : 40, (t < T.smash ? 0 : .85) * (t > T.end - .1 ? 0 : 1));
  hud(t); captions(t);
  // grain
  g.save(); g.globalAlpha = .045; g.globalCompositeOperation = 'overlay'; const gi = grain[Math.floor(t * 30) % 3], ox = Math.floor(hash(t * 7) * 512), oy = Math.floor(hash(t * 13) * 512);
  g.fillStyle = g.createPattern(gi, 'repeat'); g.translate(-ox, -oy); g.fillRect(ox, oy, W, H); g.restore();
  if (t > C.D - .5) { g.fillStyle = `rgba(0,0,0,${0})`; }
}
window.boot = boot;
window.frame = async (t, q = .92) => { await render(t); return cv.toDataURL('image/jpeg', q); };
