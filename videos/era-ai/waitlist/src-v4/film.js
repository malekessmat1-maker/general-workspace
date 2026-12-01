// ERA AI waitlist film "UNLOCKED" v4 (from v3: same concept, beats, voice, timings, music, look). Every frame is a pure function of film time t. 2D canvas; one script, two native layouts (?ar=9x16 | 16x9).
// v3: Blender hero layers (RGBA WebP sequences in frames/3d/<shot>/, composited here): the glass prompt slab that shatters (hook), the padlock
// (each unlock), the 7 tiles -> Era mark (7/7) and the mark turntable (end card). Kling 1080p clips: hero9/hero16 (jellyfish), paint, skate, podcast.
// Beat grid: 126.05 BPM, beat 0 = the SMASH at 2.0 s (the music's drop). Scene boundaries sit on beats.
// v4: one big tool-name headline per tool beat (same place, same style: headline()); a before -> after AI EDITING beat with a numbered step
// rail; a richer YOUR VOICE -> CLONE beat; captions never overlap; a bigger counter; an end card without any URL (LINK IN BIO).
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
const BLANK = document.createElement('canvas'); BLANK.width = BLANK.height = 2;
const R3 = (shot, f) => load(`frames/3d/${shot}/${String(Math.round(f)).padStart(5, '0')}.webp`).catch(() => { console.error('MISSING3D ' + shot + ' ' + f); return BLANK; });   // a Blender frame (RGBA)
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
// ---------- v4: the tool headline (one per tool beat; same place, same style, on screen >= 0.8 s) ----------
const HY = () => V ? 418 : 132, HS = () => V ? 118 : 96;
function heads() {
  const M = C.MARK; return [[T.img, T.anim, 'AI IMAGE'], [T.anim, T.edit, 'AI VIDEO'], [T.edit, T.voice, 'AI EDITING'], [T.voice, T.dub, 'VOICE CLONE'], [T.dub, T.clip, 'DUBBING'],
    [T.clip, T.rest, 'CLIPPING'], [T.rest, M.motion - .1, 'CAPTIONS'], [M.motion - .1, M.brand - .1, 'MOTION'], [M.brand - .1, M.format, 'BRAND'], [M.format, MARK0 / 30 + .3, 'EVERY FORMAT']];
}
function headline(t) {
  for (const [t0, t1, name] of heads()) {
    if (t < t0 || t >= t1) continue; const u = t - t0, out = sm((t - (t1 - .1)) / .1), S = fit(name, HS(), V ? 960 : 1000, 800, 'Brico', -.02), y = HY();
    const k = u < .16 ? lerp(1.22, 1, eo5(u / .16)) : 1, a = cl(u / .05) * (1 - out);
    g.save(); g.translate(W / 2, y - S * .35); g.scale(k, k);
    g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 40; text(name, 0, S * .35, S, { w: 800, fam: 'Brico', al: 'center', tr: -.02, a }); g.shadowBlur = 0;
    const lw = tw(name, S, 800, 'Brico', -.02) * .42 * eo((u - .06) / .3); g.globalAlpha = a; g.fillStyle = OR; rr(-lw / 2, S * .35 + S * .2, lw, Math.max(6, S * .07), S * .035); g.fill();
    g.restore();
  }
}
// ---------- persistent HUD ----------
const UNLOCK = [[b(11), 'AI IMAGE'], [b(16), 'AI VIDEO'], [b(35), 'AI EDITING'], [b(48), 'VOICE CLONE'], [b(59), 'DUBBING'], [b(70), 'CLIPPING'], [b(82), 'EVERYTHING ELSE']];   // v4: AI EDITING unlocks after the EDITED reveal
function unlocked(t) { let n = 0; for (const [s] of UNLOCK) if (t >= s) n++; return n; }
function hud(t) {
  if (t < 2.0 || t > T.end + .35) return; const n = unlocked(t), last = n ? UNLOCK[n - 1][0] : -9, p = pulse(t, last, .5), intro = eo((t - 2.0) / .35) * (1 - sm((t - T.end) / .3));
  const x = V ? W - 50 : W - 60, y = V ? 196 : 78, k = 1 + .25 * p;
  g.save(); g.globalAlpha = intro; g.translate(x, y); g.scale(k, k);
  const label = 'TOOLS UNLOCKED', ls = V ? 29 : 25, num = `${n}/7`, ns = V ? 78 : 64, nw = tw(num, ns, 800, 'Mono'), lw = tw(label, ls, 700, 'Mono', .1);   // v4: bigger
  const pw = Math.max(nw, lw) + 56, ph = V ? 182 : 160; rr(-pw, -ph * .38, pw, ph, 22); g.fillStyle = `rgba(14,12,10,${.78})`; g.fill(); g.lineWidth = 2; g.strokeStyle = p > 0 ? `rgba(255,90,31,${.4 + .6 * p})` : 'rgba(243,240,232,.16)'; g.stroke();
  if (p > 0) { g.shadowColor = OR; g.shadowBlur = 50 * p; g.stroke(); g.shadowBlur = 0; }
  text(label, -pw + 28, -ph * .38 + 44, ls, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.9)', tr: .1 });
  text(num, -pw + 26, -ph * .38 + 44 + ns * 1.0, ns, { w: 800, fam: 'Mono', col: n === 7 ? OR : CR });
  for (let i = 0; i < 7; i++) { const on = i < n, px = -pw + 28 + i * ((pw - 56) / 7), py = ph * .62 - 22, pp = on && i === n - 1 ? p : 0; g.fillStyle = on ? OR : 'rgba(243,240,232,.22)'; rr(px, py, (pw - 56) / 7 - 6, 11, 5); g.fill(); if (pp) { g.shadowColor = OR; g.shadowBlur = 20; g.fill(); g.shadowBlur = 0; } }
  g.restore();
  // the unlock: a 3D orange-chrome padlock (Blender, 30 frames; the shackle snaps open on its frame 6 = the unlock beat) with the tool name,
  // then the lock flies into the counter. Alternating angle variants (A/B), mirrored on every other unlock.
  for (let i = 0; i < 6; i++) {
    const [s, name] = UNLOCK[i], u = t - s; if (u < -.2 || u > .95) continue; const L = LOCKS[i];
    if (!L) continue;
    const fly = eio((u - .58) / .32), size = (V ? 560 : 470) * lerp(1, .16, fly) * (u < -.1 ? back((u + .2) / .1, 1.6) : 1), cx = lerp(W / 2, x - 110, fly), cy = lerp(V ? H * .43 : H * .47, y, fly), a = u > .9 ? 1 - (u - .9) / .05 : 1;
    g.save(); g.globalAlpha = cl(a);
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, size * .8); rg.addColorStop(0, `rgba(255,90,31,${.45 * (1 - fly) * (u > 0 ? 1 - .5 * cl(u / .5) : .5)})`); rg.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = rg; g.fillRect(cx - size, cy - size, size * 2, size * 2);
    g.translate(cx, cy); if (i % 2) g.scale(-1, 1); g.drawImage(L[cl(Math.floor((u + .2) * 30), 0, 29)], -size / 2, -size / 2, size, size); g.restore();
    if (u > 0 && fly < 1) { const k2 = back(u / .16, 2) * (1 - fly), ny = cy + size * .5 + (V ? 34 : 26); if (k2 > .02) { g.save(); g.globalAlpha = cl(a) * (1 - fly); g.translate(W / 2, ny); g.scale(k2, k2);
      const s2 = V ? 62 : 56, w2 = tw(name, s2, 800, 'Brico') + 150, h2 = s2 * 1.7; g.shadowColor = 'rgba(255,90,31,.8)'; g.shadowBlur = 50; rr(-w2 / 2, -h2 / 2, w2, h2, h2 / 2); g.fillStyle = OR; g.fill(); g.shadowBlur = 0;
      check(-w2 / 2 + 52, 0, 22, cl(u / .25), '#fff', 6); text(name, 22, s2 * .35, s2, { w: 800, fam: 'Brico', col: '#fff', al: 'center', tr: -.02 });
      text('UNLOCKED', 0, -h2 / 2 - 16, V ? 28 : 24, { w: 700, fam: 'Mono', col: OR, al: 'center', tr: .3 }); g.restore(); } }
  }
}
let LOCKS = [];
async function locks(t) {                                                                           // preload the padlock frames of the unlock in view
  LOCKS = []; for (let i = 0; i < 6; i++) { const u = t - UNLOCK[i][0]; if (u < -.2 || u > .95) continue; const v = i % 2 ? 'lockB' : 'lockA', f = cl(Math.floor((u + .2) * 30), 0, 29); const arr = []; arr[f] = await R3(v, f); LOCKS[i] = arr; }
}
// ---------- captions (word by word, never before the word is spoken) ----------
function captions(t) {
  // v4: the end card's own type carries the last line ("era AI" / FOUNDING SPOTS OPEN / JOIN THE WAITLIST appear at those words' caption times),
  // so no caption band there; the image grid and the edit beat use a lower band so captions never sit on the content.
  const Y = V ? ((t >= T.img && t < T.anim) || (t >= T.edit && t < T.voice) ? 1800 : H * .775) : (t >= T.img && t < T.anim ? 1042 : H * .885), size = V ? 64 : 58, maxw = W * (V ? .86 : .7);
  for (const L of C.CAPS) {
    if (L.id === 'l8') continue;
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
    font(size, 800, 'Inter'); const sp = size * .36, rows = [[]]; let rw = 0;   // v4: wider gaps + a smaller pop, so words never overlap
    for (const w of L.words) { const m = g.measureText(w.w).width; if (rw + m > maxw && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push({ ...w, m }); rw += m + sp; }
    rows.forEach((row, ri) => {
      const tot = row.reduce((s, w) => s + w.m + sp, -sp); let x = W / 2 - tot / 2; const y = Y + (ri - (rows.length - 1) / 2) * size * 1.18;
      for (const w of row) {
        if (t >= w.show) {
          const u = t - w.show, act = t < w.next, k = u < .1 ? lerp(1.1, 1, eo(u / .1)) : 1, dy = u < .1 ? 14 * (1 - eo(u / .1)) : 0;
          g.save(); g.translate(x + w.m / 2, y + dy); g.scale(k, k);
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
const HERO0 = V ? 60 : 30;                                                                          // the smash shows a later moment of the clip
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
const HOOK3D = V ? 'hook9x16' : 'hook16x9', HOOKN = 96;                                            // Blender: frames 0..95 = film 0..3.17 s
async function sHook(t) {                                                                           // 0 - 2.0: the glass slab types the prompt, Enter cracks it
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const ent = t > 1.62 ? eo((t - 1.62) / .3) : 0, ig = eo(t / .2);
  // stage light: orange bloom behind the slab that swells as the edge light ignites and again on Enter
  g.save(); const gl = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * (V ? .75 : .55)); gl.addColorStop(0, `rgba(255,90,31,${.1 + .16 * ig * (1 - .5 * cl((t - .3) / .5)) + .25 * ent})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
  // floor reflection line + faint grid for depth
  g.save(); g.globalAlpha = .5 * ig; g.strokeStyle = 'rgba(243,240,232,.05)'; g.lineWidth = 1; const s = 110; for (let x = (W / 2) % s - t * 20; x < W; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = (H / 2) % s; y < H; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.restore();
  const im = await R3(HOOK3D, Math.min(HOOKN - 1, Math.floor(t * 30))); g.drawImage(im, 0, 0, W, H);
  wordmark(W / 2 - (V ? 110 : 84), H / 2 - (V ? 320 : 200), V ? 116 : 90, sm((t - .15) / .3) * (1 - cl((t - 1.5) / .15)));   // v4: the 9:16 slab is taller and wider
  if (t < 1.55) text('ONE PROMPT. EVERY TOOL.', W / 2, H / 2 + (V ? 265 : 175), V ? 36 : 26, { w: 700, fam: 'Mono', al: 'center', col: 'rgba(243,240,232,.7)', tr: .14, a: sm((t - .25) / .2) * (1 - sm((t - 1.35) / .2)) });
  if (t > 1.62 && t < 1.98) { const kk = V ? 1.6 : 1.15; g.save(); g.translate(W / 2, H / 2 + (V ? 265 : 175)); g.scale(kk * (1 + .25 * pulse(t, 1.62, .2)), kk * (1 + .25 * pulse(t, 1.62, .2))); pill('ENTER ↵', 0, 0, 24, { bg: CR, fg: NB, a: 1 - cl((t - 1.88) / .1) }); g.restore(); }
}
async function sSmash(t) {                                                                          // 2.0 - rew: the slab shatters INTO the first generated shot
  const u = t - T.smash, f = HERO0 + u * 30, im = await seq(V ? 'hero9' : 'hero16', f), z = 1 + .3 * (1 - eo5(u / .55)) + .03 * u;
  cover(im, 0, 0, W, H, { zoom: z });
  if (u < .1) { g.fillStyle = `rgba(255,226,200,${.45 * (1 - u / .1)})`; g.fillRect(0, 0, W, H); }
  vignette(.55);
  const k = Math.floor(t * 30); if (k < HOOKN) { const sh = await R3(HOOK3D, k); g.drawImage(sh, 0, 0, W, H); }
  const words = ['ONE', 'SENTENCE', 'MADE', 'THIS.'], ts = [b(1), b(1) + .16, b(2), b(2) + .16];
  const sz = V ? 132 : 128; let y0 = V ? H * .42 : H * .44;
  for (let i = 0; i < 4; i++) { const uu = t - ts[i]; if (uu < 0) continue; const line = i < 2 ? 0 : 1, row = words.slice(line * 2, line * 2 + 2).join(' '), wx = tw(row, sz, 800, 'Brico'), pre = i % 2 ? tw(words[i - 1] + ' ', sz, 800, 'Brico') : 0, cx = W / 2 - wx / 2 + pre + tw(words[i], sz, 800, 'Brico') / 2;
    slam(words[i], cx, y0 + line * sz * 1.02, sz, uu, { col: i === 3 ? OR : CR }); }
}
async function sRewind(t) {                                                                         // rew - img: tape rewind back to the prompt
  const u = (t - T.rew) / (T.img - T.rew), f = (HERO0 + (T.rew - T.smash) * 30) * (1 - eo(u)), im = await seq(V ? 'hero9' : 'hero16', f);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const k = lerp(1, .5, eio(u)); g.save(); g.translate(W / 2, H / 2); g.scale(k, k); g.globalAlpha = 1 - cl((u - .7) / .3);
  cover(im, -W / 2, -H / 2, W, H, { zoom: 1.05 }); g.restore();
  for (let i = 0; i < 6; i++) { const y = ((hash(Math.floor(t * 30) + i * 7) * H)); g.fillStyle = `rgba(243,240,232,${.12})`; g.fillRect(0, y, W, 3 + 8 * hash(i + t)); }
  text('◀◀', W / 2, H / 2 + 50, 140, { w: 800, fam: 'Inter', al: 'center', col: 'rgba(255,255,255,.85)', a: Math.floor(t * 8) % 2 ? 1 : .55 });
}
const GRID = () => {                                                                                // tile rects for the 2x2 image grid
  if (V) { const tw_ = 420, th = 500, gx = 30, x0 = (W - 2 * tw_ - gx) / 2, y0 = 680; return [0, 1, 2, 3].map(i => [x0 + (i % 2) * (tw_ + gx), y0 + Math.floor(i / 2) * (th + gx), tw_, th]); }
  const tw_ = 600, th = 338, gx = 24, x0 = (W - 2 * tw_ - gx) / 2, y0 = 300; return [0, 1, 2, 3].map(i => [x0 + (i % 2) * (tw_ + gx), y0 + Math.floor(i / 2) * (th + gx), tw_, th]);
};
const GIMG = () => V ? ['v0', 'v1', 'v2', 'v3'] : ['h2', 'h0', 'h1', 'h3'];
function pixelate(img, x, y, w, h, px, r) {                                                          // draw img at a coarse pixel size (a "denoising" reveal)
  const c = pixelate.c || (pixelate.c = document.createElement('canvas')), cw = Math.max(2, Math.round(w / px)), ch = Math.max(2, Math.round(h / px)); c.width = cw; c.height = ch;
  const x2 = c.getContext('2d'), s = Math.max(cw / img.width, ch / img.height); x2.drawImage(img, (cw - img.width * s) / 2, (ch - img.height * s) / 2, img.width * s, img.height * s);
  g.save(); rr(x, y, w, h, r); g.clip(); g.imageSmoothingEnabled = px < 3; g.drawImage(c, x, y, w, h); g.restore();
}
async function sImage(t) {                                                                          // img - anim: prompt -> 4 images -> pick -> fill
  bg(t); const imgs = await Promise.all(GIMG().map(still)), R = GRID(), barY = V ? 562 : 205, bw = V ? 1000 : 1300;
  const typed = cl((t - T.img - .1) / .95) * PROMPT1.length, sub = t > T.snap - .2 ? 1 : 0, zoomU = eio((t - T.pick - .05) / .38);
  promptBar(t, W / 2, barY - 60 * zoomU, bw, PROMPT1, typed, { chip: 'IMAGE', btn: pulse(t, T.snap - .22, .3), glow: pulse(t, T.snap - .22, .5), a: 1 - zoomU, caret: t < T.snap });
  // generating label
  if (t > T.snap - .2 && t < T.snap + 1) text('GENERATING  4 IMAGES', W / 2, R[0][1] - (V ? 22 : 12), V ? 28 : 22, { w: 700, fam: 'Mono', al: 'center', col: OR, a: (1 - cl((t - T.snap - .7) / .3)) * (1 - zoomU), tr: .14 });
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
  if (t > T.pick + .2 && t < T.anim) pill('✦  PICKED  1 / 4', W / 2, V ? 562 : 215, V ? 26 : 22, { bg: 'rgba(14,12,10,.8)', fg: CR, a: sm((t - T.pick - .2) / .15), k: back((t - T.pick - .2) / .25) });
  // "Animate" button, pressed on the beat
  const ab = T.anim, bu = t - (ab - .65); if (bu > 0 && t < ab + .3) { const bx = W / 2, by = V ? H * .62 : H * .7; pill('▶  ANIMATE', bx, by, V ? 36 : 32, { k: back(bu / .25) * (1 + .12 * pulse(t, ab, .25)), a: 1 - cl((t - ab - .1) / .2), fam: 'Inter', w: 800, tr: .04 }); const cu2 = eio((t - (ab - .5)) / .45); cursor(lerp(W * .2, bx + 20, cu2), lerp(H * .95, by + 10, cu2), pulse(t, ab, .2), cl((t - ab + .5) / .1) * (1 - cl((t - ab - .15) / .15))); ripple(bx, by, (t - ab) / .4, '#fff', 140); }
}
function vignette(s = .5) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${s})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
async function sVideo(t) {                                                                          // anim - edit: the still comes alive
  const u = t - T.anim, sp = Math.min(1, (NFR[V ? 'hero9' : 'hero16'] - 1) / (T.edit - T.anim) / 30), f = u * 30 * sp, im = await seq(V ? 'hero9' : 'hero16', f);
  const punch = pulse(t, b(16), .3) * .06 + pulse(t, b(18), .3) * .05 + pulse(t, b(20), .3) * .06 + pulse(t, b(13), .35) * .08;
  const still0 = await still(GIMG()[0]);
  if (u < .25) cover(still0, 0, 0, W, H, { zoom: 1 + .04 * (t - T.pick - .43) });
  const RF = t < b(16) ? [1, .5, .5] : t < b(18) ? (V ? [1.75, .5, .18] : [1.8, .62, .1]) : t < b(20) ? (V ? [1.55, .35, .92] : [1.6, .2, .95]) : [1.12 + .05 * (t - b(20)), .5, .45];
  cover(im, 0, 0, W, H, { zoom: (RF[0] + .03 * (t - T.anim)) * (1 + punch), fx: RF[1], fy: RF[2], a: sm(u / .25) });
  if (u < .3) { const r = Math.max(W, H) * eo(u / .3), gr = g.createRadialGradient(W / 2, H * .45, r * .7, W / 2, H * .45, r); gr.addColorStop(0, 'rgba(255,90,31,0)'); gr.addColorStop(.85, `rgba(255,140,80,${.5 * (1 - u / .3)})`); gr.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  vignette(.45); scrim();
  // a scrubber timeline: IMAGE -> VIDEO, 0:00 -> 0:04 (v4: 9:16 moves it to the lower third, under the captions)
  const y = V ? 1668 : H - 210, x0 = V ? 90 : 300, x1 = W - x0, pr = cl(u / (T.edit - T.anim)), a = sm((u - .2) / .25) * (1 - sm((t - T.edit + .25) / .2));
  if (a > 0) { g.save(); g.globalAlpha = a; panel(x0 - 30, y - 50, x1 - x0 + 60, 100, 50, { fill: 'rgba(14,12,10,.72)' });
    text('IMAGE → VIDEO', x0 + 10, y + 9, V ? 26 : 24, { w: 700, fam: 'Mono', col: OR, tr: .08 }); const tx0 = x0 + (V ? 280 : 280), tx1 = x1 - (V ? 120 : 140);
    g.fillStyle = 'rgba(243,240,232,.2)'; rr(tx0, y - 4, tx1 - tx0, 8, 4); g.fill(); g.fillStyle = OR; rr(tx0, y - 4, (tx1 - tx0) * pr, 8, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(tx0 + (tx1 - tx0) * pr, y, 13, 0, 7); g.fill();
    for (let i = 0; i <= 8; i++) { g.fillStyle = 'rgba(243,240,232,.35)'; g.fillRect(tx0 + (tx1 - tx0) * i / 8 - 1, y + 16, 2, 10); }
    text(`0:0${Math.min(4, Math.floor(pr * 4.04))}`, x1 - 10, y + 9, V ? 26 : 24, { w: 700, fam: 'Mono', al: 'right' }); g.restore(); }
  // (v4: v3's small CAMERA / RAIN / 1 IMAGE pills are gone: the headline says what this is; the reframes on the beat carry the rhythm)
}
function scrim() { const gr = g.createLinearGradient(0, 0, 0, HY() + 160); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.7, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, HY() + 160); }
// -- AI edit (v4: one clear before -> after story) ------------------------------------------------------
// a. the raw clip drops into a big player, labelled RAW FOOTAGE; b. a numbered step rail lights one step at a time and each step visibly
// happens on the player (jump cuts, a zoom punch, captions, a colour wipe, a title); c. EDITED ✓: a RAW | EDITED split wipe onto the user's own
// Era edit. The user's 720p ERA clips are only ever drawn at or below native size (player 960x540 / 1024x576). No mini timeline, no checklist.
const EP = () => V ? [60, 500, 960, 540] : [448, 176, 1024, 576];
const STEPS = ['CUT PAUSES', 'ZOOM PUNCH', 'CAPTIONS', 'COLOUR', 'TITLES'], ES = k => b(25 + k * 1.75);   // step k lights at ES(k); ES(5) = EDITED
const RAWF = 'saturate(.5) contrast(.9) brightness(.93)', GRADEF = 'saturate(1.35) contrast(1.16) brightness(1.05)';
function stepRail(t, cur, a) {
  if (a <= 0) return; g.save(); g.globalAlpha *= a;
  for (let i = 0; i < 5; i++) {
    const inU = eo((t - (T.drop + .1 + i * .06)) / .3); if (inU <= 0) continue; const lit = i === cur, done = i < cur, lp = lit ? pulse(t, ES(i), .35) : 0;
    let x, y, w, h; if (V) { w = 960; h = 82; x = 60; y = 1090 + i * 94; } else { w = 320; h = 96; x = 128 + i * (320 + 16); y = 796; }
    g.save(); g.globalAlpha *= inU; g.translate(x + w / 2 + (V ? (1 - inU) * 80 : 0), y + h / 2 + (V ? 0 : (1 - inU) * 40)); const k = lit ? 1 + .05 * lp : 1; g.scale(k, k);
    rr(-w / 2, -h / 2, w, h, h / 2); g.fillStyle = lit ? OR : done ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.03)'; g.fill();
    if (lit) { g.shadowColor = OR; g.shadowBlur = 40; g.fill(); g.shadowBlur = 0; } else { g.lineWidth = 2; g.strokeStyle = done ? 'rgba(255,90,31,.45)' : 'rgba(243,240,232,.12)'; g.stroke(); }
    const cr = h * .36, cx = -w / 2 + h / 2 + (V ? 4 : 0); g.beginPath(); g.arc(cx, 0, cr, 0, 7); g.fillStyle = lit ? '#fff' : done ? OR : 'rgba(243,240,232,.12)'; g.fill();
    if (done) check(cx, 1, cr * .75, 1, '#fff', V ? 6 : 5); else text(String(i + 1), cx, cr * .42, cr * 1.2, { w: 800, fam: 'Inter', al: 'center', col: lit ? OR : 'rgba(243,240,232,.6)' });
    const ls = V ? (lit ? 56 : 48) : fit(STEPS[i], lit ? 34 : 32, w - h - 40, 800, 'Brico', .01); text(STEPS[i], cx + cr + (V ? 30 : 16), ls * .36, ls, { w: 800, fam: 'Brico', col: lit ? '#fff' : done ? 'rgba(243,240,232,.62)' : 'rgba(243,240,232,.42)', tr: .01 });
    g.restore();
  }
  g.restore();
}
async function sEdit(t) {
  bg(t, .3); const [px, py, pw, ph] = EP(), land = T.drop, rev = ES(5);
  let cur = -1; for (let k = 0; k < 5; k++) if (t >= ES(k)) cur = k;
  const R_ = 28, railA = 1 - sm((t - rev) / .2);
  stepRail(t, t < rev ? cur : 5, railA);
  if (t < rev) {
    // a. the drop zone, then the raw clip falls into the player
    panel(px, py, pw, ph, R_, { fill: 'rgba(20,18,16,.9)', stroke: t < land ? 'rgba(255,90,31,.6)' : 'rgba(243,240,232,.14)' });
    if (t < land) { g.save(); g.setLineDash([18, 14]); g.lineDashOffset = -t * 60; g.strokeStyle = 'rgba(255,90,31,.7)'; g.lineWidth = 3; rr(px + 24, py + 24, pw - 48, ph - 48, 20); g.stroke(); g.restore();
      text('DROP RAW FOOTAGE', px + pw / 2, py + ph / 2 + 18, V ? 56 : 56, { w: 800, fam: 'Brico', al: 'center', col: 'rgba(243,240,232,.6)' }); }
    const du = (t - (land - .45)) / .45; if (du <= 0) return; const fall = eo5(du), fy = lerp(-ph, py, fall), shake = pulse(t, land, .3) * 10;
    const jumps = [0, .28, .56].map(d => ES(0) + d), nj = jumps.filter(j => t >= j).length;
    const rf = ((t - (land - .45)) * 30 * .45 + nj * 11) % (NFR.raw - 1), im = await seq('raw', rf);
    const zm = 1 + (cur >= 1 ? .17 + .16 * pulse(t, ES(1), .4) : 0) + jumps.reduce((s, j) => s + .05 * pulse(t, j, .2), 0) + .04 * pulse(t, ES(2), .25) + .04 * pulse(t, ES(4), .25);
    const wipe = cur >= 3 ? eio((t - ES(3)) / .5) : 0, Y0 = Math.min(fy, py);
    g.save(); g.translate(0, shake * Math.sin(t * 90));
    g.save(); g.filter = RAWF; cover(im, px, Y0, pw, ph, { r: R_, zoom: zm, fx: .47, fy: .38 }); g.restore();
    if (wipe > 0) { const wx = px + pw * wipe; g.save(); rr(px, Y0, pw, ph, R_); g.clip(); g.beginPath(); g.rect(px, Y0, wx - px, ph); g.clip(); g.filter = GRADEF; cover(im, px, Y0, pw, ph, { zoom: zm, fx: .47, fy: .38 }); g.filter = 'none';
      g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,120,40,.5)'; g.fillRect(px, Y0, pw, ph); g.restore();
      if (wipe < 1) { g.save(); g.shadowColor = OR; g.shadowBlur = 30; g.fillStyle = OR; g.fillRect(wx - 3, Y0, 6, ph); g.restore(); } }
    for (const j of jumps) if (t >= j && t < j + .07) { g.fillStyle = 'rgba(255,255,255,.22)'; rr(px, Y0, pw, ph, R_); g.fill(); }
    // step 1: the pauses come out (jump cuts above) and the running time drops
    if (cur >= 0) { const cu = cl((t - ES(0)) / .7), sec = Math.round(lerp(41, 28, eio(cu))), big = cur === 0 ? 1 + .12 * pulse(t, ES(0), .4) : 1;
      g.save(); g.translate(px + pw - 30, Y0 + ph - 34); g.scale(big, big); const s1 = `0:${sec}`, fs = V ? 40 : 38; const w1 = tw(s1, fs, 800, 'Mono');
      rr(-w1 - 36, -fs * 1.05, w1 + 36 + 6, fs * 1.55, 14); g.fillStyle = 'rgba(0,0,0,.72)'; g.fill(); text(s1, -15, 0, fs, { w: 800, fam: 'Mono', al: 'right', col: cur === 0 ? OR : CR }); g.restore(); }
    // step 3: captions written onto the picture
    if (cur >= 2) { const fs = V ? 70 : 76, cy = Y0 + ph * .8; for (const [wd, d, col, dx] of [['FINDING', 0, CR, -1], ['CLIENTS', .22, OR, 1]]) { const cu = t - ES(2) - d; if (cu < 0) continue; const k = back(cu / .18, 2);
      const ww = tw(wd, fs, 800, 'Brico'), sx = px + pw / 2 + dx * (tw('FINDING CLIENTS', fs, 800, 'Brico') / 2 - ww / 2); g.save(); g.translate(sx, cy); g.scale(k, k); text(wd, 0, fs * .35, fs, { w: 800, fam: 'Brico', al: 'center', col, shadow: 24 }); g.restore(); } }
    // step 5: a title slides in
    if (cur >= 4) { const lt = eo((t - ES(4)) / .3), tw1 = V ? 360 : 380; g.save(); rr(px + 28, Y0 + 28, tw1 * lt, V ? 92 : 96, 14); g.clip(); g.fillStyle = OR; g.fillRect(px + 28, Y0 + 28, tw1, 100);
      text('EPISODE 12', px + 52, Y0 + (V ? 70 : 72), V ? 36 : 38, { w: 800, fam: 'Brico', col: '#fff' }); text('How I find clients', px + 52, Y0 + (V ? 104 : 108), V ? 24 : 26, { w: 600, col: 'rgba(255,255,255,.9)' }); g.restore(); }
    g.restore();
    // the big RAW FOOTAGE label (until the edit starts working on it)
    if (t >= land) { const la = 1 - sm((t - ES(0) - .35) / .2); if (la > 0) { g.save(); g.globalAlpha = la; const k = back((t - land) / .25, 1.6), fs = V ? 44 : 44, lab = 'RAW FOOTAGE', lw_ = tw(lab, fs, 800, 'Brico') + 70;
      g.translate(px + 28 + lw_ / 2, py + 28 + fs * .8); g.scale(k, k); rr(-lw_ / 2, -fs * .8, lw_, fs * 1.6, fs * .8); g.fillStyle = 'rgba(10,9,8,.82)'; g.fill(); g.strokeStyle = 'rgba(243,240,232,.35)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#9a958c'; g.beginPath(); g.arc(-lw_ / 2 + 30, 0, 9, 0, 7); g.fill(); text(lab, -lw_ / 2 + 50, fs * .36, fs, { w: 800, fam: 'Brico', col: CR }); g.restore(); } }
    return;
  }
  // c. EDITED: RAW | EDITED split wipe onto the user's own Era edit, then the edit plays with punches
  const ru = t - rev, div = ru < .4 ? lerp(px + pw, px + pw * .5, eio(ru / .4)) : ru < .95 ? px + pw * .5 : lerp(px + pw * .5, px, eio((ru - .95) / .35));
  const ed = ru < 1.1 ? ['askedit', 14 + ru * 30] : ['looks', 129 + (ru - 1.1) * 30], imE = await seq(ed[0], ed[1]), imR = await seq('raw', 60 + ru * 30 * .45);
  const punch = 1 + .07 * pulse(t, rev, .35) + .08 * pulse(t, rev + 1.1, .3) + .05 * pulse(t, b(37), .3);
  panel(px, py, pw, ph, R_, { glow: pulse(t, rev, .7) + .3 });
  cover(imE, px, py, pw, ph, { r: R_, zoom: punch, fx: .5, fy: .45 });
  if (div > px + 1) { g.save(); rr(px, py, pw, ph, R_); g.clip(); g.beginPath(); g.rect(px, py, div - px, ph); g.clip(); g.filter = RAWF; cover(imR, px, py, pw, ph, { zoom: 1, fx: .47, fy: .38 }); g.filter = 'none'; g.restore();
    g.save(); g.shadowColor = OR; g.shadowBlur = 30; g.fillStyle = OR; g.fillRect(div - 3, py, 6, ph); g.restore(); g.fillStyle = OR; g.beginPath(); g.arc(div, py + ph / 2, 24, 0, 7); g.fill();
    pill('RAW', px + 90, py + 52, 30, { bg: 'rgba(0,0,0,.75)', fg: CR, fam: 'Brico', w: 800, tr: .02, a: cl((div - px - 160) / 60) }); }
  pill('EDITED', px + pw - 120, py + 52, 30, { bg: OR, fg: '#fff', fam: 'Brico', w: 800, tr: .02, k: back((ru - .1) / .25) });
  // the big EDITED ✓ under the player
  const ek = back(ru / .22, 1.8) * (1 + .05 * pulse(t, b(37), .3)), ey = V ? 1420 : 890, fs = V ? 76 : 60, lab = 'EDITED', ew = tw(lab, fs, 800, 'Brico') + fs * 2.6;
  g.save(); g.translate(W / 2, ey); g.scale(ek, ek); rr(-ew / 2, -fs * .85, ew, fs * 1.7, fs * .85); g.fillStyle = OR; g.shadowColor = OR; g.shadowBlur = 50; g.fill(); g.shadowBlur = 0;
  g.beginPath(); g.arc(-ew / 2 + fs * .95, 0, fs * .52, 0, 7); g.fillStyle = '#fff'; g.fill(); check(-ew / 2 + fs * .95, 2, fs * .4, cl(ru / .3), OR, fs * .12);
  text(lab, fs * .55, fs * .36, fs, { w: 800, fam: 'Brico', al: 'center', col: '#fff' }); g.restore();
  if (V) text('cuts · zooms · captions · colour · titles', W / 2, 1540, 36, { w: 600, al: 'center', col: 'rgba(243,240,232,.75)', a: sm((ru - .25) / .25) });
}
// -- voice clone (v4: a big YOUR VOICE -> CLONE comparison instead of v3's lone waveform) ---------------------------------
// card A: the founder's real 14-second sample (its own waveform); card B: the clone, the voice you are hearing right now (live waveform from
// the voice-over). "I never recorded it" slams THIS VOICE ISN'T RECORDED over both; then the clone card turns READY.
function voiceCard(x, y, w, h, { title, sub, col, env, live = false, prog = 1, t, a = 1, k = 1, glow = 0, badge = null }) {
  if (a <= 0) return; g.save(); g.globalAlpha *= a; g.translate(x + w / 2, y + h / 2); g.scale(k, k); g.translate(-w / 2, -h / 2);
  panel(0, 0, w, h, 30, { fill: live ? 'rgba(40,18,8,.92)' : 'rgba(26,24,22,.94)', stroke: live ? 'rgba(255,90,31,.7)' : 'rgba(243,240,232,.2)', glow });
  const ts = V ? 64 : 58; text(title, 44, 40 + ts * .8, ts, { w: 800, fam: 'Brico', col, tr: -.01 });
  text(sub, 46, 40 + ts * .8 + (V ? 50 : 46), V ? 30 : 26, { w: 600, col: 'rgba(243,240,232,.7)' });
  if (badge) pill(badge, w - 44 - tw(badge, V ? 24 : 22, 700, 'Mono', .08) / 2 - (V ? 24 : 22) * .8, 40 + ts * .45, V ? 24 : 22, { bg: live ? OR : 'rgba(243,240,232,.12)', fg: live ? '#fff' : CR });
  const wy = h - (V ? 104 : 96), wh = V ? 120 : 110, bars = V ? 56 : 48, bw = (w - 88) / bars;
  for (let i = 0; i < bars; i++) { const u = i / bars; if (u > prog) break; let v;
    if (live) { const d = Math.abs(i - bars / 2) / (bars / 2), idle = C.CLONEENV[Math.floor(((u * .35 + t * .45) % 1) * C.CLONEENV.length)] || 0; v = envAt(C.VOENV, C.ENVR, t - d * .22) * (1 - .45 * d * d) + (t >= T.clone ? .7 : .3) * Math.pow(idle, .7) + .06; }
    else { const n_ = env.reduce((m, x, j) => x > .02 ? j + 1 : m, 1); env = env.slice(0, n_); const i0 = Math.floor(u * env.length), i1 = Math.max(i0 + 1, Math.floor((u + 1 / bars) * env.length)); let m = 0; for (let j = i0; j < i1; j++) m = Math.max(m, env[j] || 0); v = Math.pow(m, .6) * .9 + .08; }
    const hh = Math.max(8, wh * cl(v)); g.fillStyle = live ? (i % 2 ? OR : OR2) : 'rgba(243,240,232,.6)'; rr(44 + i * bw + bw * .18, wy - hh / 2, bw * .64, hh, bw * .3); g.fill(); }
  if (!live && prog < 1) { g.fillStyle = OR; g.fillRect(44 + (w - 88) * prog - 2, wy - wh / 2 - 8, 4, wh + 16); }
  g.restore();
}
async function sVoice(t) {
  g.fillStyle = '#050403'; g.fillRect(0, 0, W, H); const u = t - T.voice, e = envAt(C.VOENV, C.ENVR, t), nv = C.MARK.never, B_ = C.CAPS.find(c => c.id === 'l4').words[1].show;
  const gl = g.createRadialGradient(W / 2, H * .5, 0, W / 2, H * .5, W * .7); gl.addColorStop(0, `rgba(255,90,31,${.08 + .22 * e})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  const dimA = t < nv ? 1 : t < T.clone ? 1 - .82 * sm((t - nv) / .12) : .18 + .82 * sm((t - T.clone) / .2);
  const ready = t >= T.clone, cp = cl((t - T.clone) / .9);
  let A, Bc, arrow; if (V) { A = [70, 520, 940, 350]; Bc = [70, 1000, 940, 350]; arrow = [W / 2, 935, 0]; } else { A = [130, 280, 760, 440]; Bc = [1030, 280, 760, 440]; arrow = [960, 500, 1]; }
  const ka = back(u / .3, 1.3), kb = back((t - B_) / .3, 1.3) * (1 + .04 * pulse(t, T.clone, .4) + .06 * pulse(t, T.clone + .9, .35));   // READY punch
  voiceCard(...A, { title: 'YOUR VOICE', sub: 'a 14-second sample', col: CR, env: C.REFENV, prog: cl(u / 1.1), t, a: cl(u / .12) * dimA, k: ka, badge: 'REAL · 0:14' });
  if (t >= B_) {
    // the arrow between the cards
    const au = eo((t - B_) / .3), [ax, ay, hor] = arrow; g.save(); g.globalAlpha = au * dimA; g.translate(ax, ay); if (hor) g.rotate(-Math.PI / 2); g.fillStyle = OR;
    g.beginPath(); g.moveTo(-34, -30); g.lineTo(34, -30); g.lineTo(34, -30); g.lineTo(0, 30); g.closePath(); g.fill(); g.fillRect(-10, -60, 20, 34); g.restore();
    voiceCard(...Bc, { title: 'YOUR CLONE', sub: ready ? 'says any script, in any language' : 'the voice you are hearing now', col: OR, live: true, t, a: cl((t - B_) / .12) * dimA, k: kb, glow: .5 + .5 * e, badge: ready ? (cp < 1 ? `CLONING ${Math.floor(cp * 100)}%` : '✓ READY') : '▶ PLAYING' });
  }
  if (t > nv && t < T.clone + .15) { const uu = t - nv, sz = V ? 108 : 120, cy = V ? H * .49 : H * .5, a = 1 - sm((t - T.clone) / .15);
    slam('THIS VOICE', W / 2, cy - sz * .62, sz, uu, { a }); slam("ISN'T RECORDED.", W / 2, cy + sz * .5, sz, uu - .12, { col: OR, a }); }
}
// -- dubbing -------------------------------------------------------------------------------------------
// v3: a phone plays a talking clip; the language chip on the phone flips EN -> AR -> ES with a scan wipe, the waveform plays the voice.
async function phoneFrame(cx, cy, w, h, draw, a = 1, k = 1) {
  g.save(); g.globalAlpha *= a; g.translate(cx, cy); g.scale(k, k); const r = w * .12;
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 60; g.shadowOffsetY = 24; rr(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28, r + 12); g.fillStyle = '#1b1916'; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 3; g.strokeStyle = 'rgba(243,240,232,.22)'; g.stroke(); g.save(); rr(-w / 2, -h / 2, w, h, r); g.clip(); await draw(-w / 2, -h / 2, w, h); g.restore();
  g.fillStyle = '#000'; rr(-w * .14, -h / 2 + 12, w * .28, 26, 13); g.fill(); g.restore();
}
async function sDub(t) {
  g.fillStyle = '#060504'; g.fillRect(0, 0, W, H); const u = t - T.dub, LS = (C.MARK.ar + C.MARK.es) / 2 - .05, zp = 1 + .06 * pulse(t, LS, .4);   // lip-sync beat: a whole-scene zoom punch
  g.save(); g.translate(W / 2, H / 2); g.scale(zp, zp); g.translate(-W / 2, -H / 2); bg(t, .6 + .8 * pulse(t, LS, .5));
  const L = [['ENGLISH', 'Brico', T.dub - 9, 'EN'], ['العربية', 'Kufi', C.MARK.ar, 'AR'], ['ESPAÑOL', 'Brico', C.MARK.es, 'ES']];
  let cur = 0; for (let i = 0; i < 3; i++) if (t >= L[i][2] - .18) cur = i;
  const flip = cur > 0 ? t - (L[cur][2] - .18) : 9, sw = cur > 0 ? eio(flip / .25) : 1;
  const pw = V ? 400 : 372, ph = pw * 16 / 9, pcx = V ? W / 2 : 560, pcy = V ? 1032 : H / 2 + 20, k = back(u / .3, 1.3) * (1 + .03 * pulse(t, L[cur][2] - .18, .3));
  await phoneFrame(pcx, pcy, pw, ph, async (x, y, w, h) => {
    const ls = (C.MARK.ar + C.MARK.es) / 2 - .05, f = 20 + ((u * 30 * .8 + (t > ls ? 37 : 0)) % (NFR.raw - 40)), im = await seq('raw', f); cover(im, x, y, w, h, { zoom: t > ls ? 1.18 : 1.0, fx: .52, fy: t > ls ? .3 : .5 });
    if (cur === 1) { g.fillStyle = 'rgba(255,90,31,.10)'; g.fillRect(x, y, w, h); } else if (cur === 2) { g.fillStyle = 'rgba(80,140,255,.08)'; g.fillRect(x, y, w, h); }
    const gr = g.createLinearGradient(0, y + h * .55, 0, y + h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = gr; g.fillRect(x, y + h * .55, w, h * .45);
    // scan wipe on each language flip
    if (flip < .45) { const sy = y + h * eio(flip / .45); g.fillStyle = 'rgba(255,90,31,.35)'; g.fillRect(x, y, w, sy - y); g.fillStyle = OR; g.fillRect(x, sy - 3, w, 6); }
    // language chip (top) + live waveform (bottom)
    if (t > ls && t < C.MARK.es - .25) pill('✓  LIP-SYNCED', x + w / 2, y + h * .55, V ? 30 : 26, { bg: OR, fg: '#fff', k: back((t - ls) / .2, 2), fam: 'Inter', w: 800, tr: .03 });
    const chip = L[cur][3]; pill(`●  ${chip}  ·  DUBBED`, x + w / 2, y + 90, V ? 26 : 22, { bg: 'rgba(14,12,10,.8)', fg: CR, k: 1 + .3 * pulse(t, L[cur][2] - .18, .3) });
    const bars = 26, bw_ = (w - 80) / bars; for (let i = 0; i < bars; i++) { const d = Math.abs(i - bars / 2) / (bars / 2), v = envAt(C.VOENV, C.ENVR, t - d * .18) * (1 - .5 * d * d) + .04, hh = Math.max(5, (V ? 120 : 100) * v); g.fillStyle = OR; rr(x + 40 + i * bw_ + 2, y + h - 90 - hh / 2, bw_ - 4, hh, 3); g.fill(); }
    const pr = (u / 4.8) % 1; g.fillStyle = 'rgba(243,240,232,.25)'; g.fillRect(x + 30, y + h - 30, w - 60, 4); g.fillStyle = OR; g.fillRect(x + 30, y + h - 30, (w - 60) * pr, 4);
  }, sm(u / .2), k);
  // the language word + chips beside (16:9) / above (9:16) the phone
  const lx = V ? W / 2 : 1340, ly = V ? 528 : 440, sz = V ? 84 : 140;
  g.save(); g.beginPath(); g.rect(V ? 0 : 880, ly - sz * 1.0, V ? W : W - 880, sz * 1.38); g.clip();
  for (let i = 0; i < 3; i++) { const off = (i - cur + (1 - sw)) * sz * 1.25; if (Math.abs(off) > sz * 1.6) continue; const s2 = fit(L[i][0], sz, V ? W * .8 : 900, 800, L[i][1]); text(L[i][0], lx, ly + off + s2 * .3, s2, { w: L[i][1] === 'Kufi' ? 700 : 800, fam: L[i][1], al: 'center', col: CR, a: 1 - cl(Math.abs(off) / (sz * 1.1)) }); }
  g.restore();
  const chips = ['EN', 'AR', 'ES', 'FR', 'HI', 'PT'], cwid = V ? 130 : 130, cx0 = lx - (chips.length - 1) * cwid / 2, chy = V ? 616 : 610;
  for (let i = 0; i < chips.length; i++) { const on = i === cur, p = on ? pulse(t, L[cur][2] - .18, .4) : 0; pill(chips[i], cx0 + i * cwid, chy, V ? 28 : 28, { bg: on ? OR : 'rgba(243,240,232,.08)', fg: on ? '#fff' : 'rgba(243,240,232,.6)', k: 1 + .25 * p }); }
  { const ls = (C.MARK.ar + C.MARK.es) / 2 - .05; if (!V && t > ls && t < C.MARK.es - .2) pill('✓  LIP-SYNCED', lx, 700, 30, { bg: OR, fg: '#fff', k: back((t - ls) / .2, 2), fam: 'Inter', w: 800, tr: .03 }); }
  if (!V) { const bars = 40, ww = 800, wy = 790; for (let i = 0; i < bars; i++) { const d = Math.abs(i - bars / 2) / (bars / 2), v = envAt(C.VOENV, C.ENVR, t - d * .2) * (1 - .5 * d * d) + .03, h = Math.max(6, 150 * v); g.fillStyle = OR; rr(lx - ww / 2 + i * ww / bars + 3, wy - h / 2, ww / bars - 6, h, 4); g.fill(); } }
  g.restore();
}
// -- clipping ------------------------------------------------------------------------------------------
// v3: the long video is established first (Kling podcast studio in a player), then the scan, the scores, and 5 vertical clips fly out
// (Kling paint + skater, the user's TikTok edit, the surfer, a podcast crop): no jellyfish here.
const HI = [[.12, 98], [.31, 94], [.47, 91], [.66, 89], [.84, 87]];
const CLIPSRC = [['paint', 0, 1, .5], ['skate', 0, 1, .5], ['tiktok', 0, 1, .5], ['surf', 0, 1, .5], ['podcast', 20, 1, .62]];
async function sClip(t) {
  bg(t, .3); const u = t - T.clip, flyU = eio((t - T.fly) / .55), tlA = 1 - flyU * .7;
  // the player: one long video
  const vw = V ? 960 : 800, vh = vw * 9 / 16, vx = (W - vw) / 2, vy = V ? 490 : 186, pk = back(u / .3, 1.2);   // v4: under the headline
  g.save(); g.globalAlpha = tlA; g.translate(W / 2, vy + vh / 2); g.scale(pk, pk); g.translate(-W / 2, -(vy + vh / 2));
  let hk = -1; for (let i = 0; i < HI.length; i++) if (t >= T.hi + i * BEAT * .5) hk = i;                      // the player jumps to each highlight as Era finds it
  const scanJ = Math.floor(u / .55), pf = hk >= 0 ? 15 + hk * 27 + (t - T.hi - hk * BEAT * .5) * 30 : (scanJ * 37 + (u % .55) * 30), pz = hk >= 0 ? [1.25, 1.05, 1.35, 1.12, 1.3][hk] : [1.02, 1.18, 1.06, 1.22][scanJ % 4];
  panel(vx, vy, vw, vh, 24, { fill: '#000', glow: hk >= 0 ? pulse(t, T.hi + hk * BEAT * .5, .3) : 0 }); const pim = await seq('podcast', pf % NFR.podcast); cover(pim, vx, vy, vw, vh, { r: 24, zoom: pz, fx: hk % 2 ? .35 : .6 });
  if (hk >= 0) pill(`HIGHLIGHT ${hk + 1}  ·  SCORE ${HI[hk][1]}`, vx + vw / 2, vy + vh - 50, V ? 32 : 26, { bg: OR, fg: '#fff', k: back((t - T.hi - hk * BEAT * .5) / .18, 2), fam: 'Mono' });
  pill('1 HOUR PODCAST', vx + (V ? 170 : 150), vy + 48, V ? 30 : 24, { bg: 'rgba(0,0,0,.7)', fg: CR, fam: 'Brico', w: 800, tr: .02 });   // v4: one clear label
  g.restore();
  const tx0 = V ? 60 : 160, tx1 = W - tx0, ty = V ? 1130 : vy + vh + 64, th = V ? 120 : 84;
  // thumbnail strip of the long video + long waveform
  const n = V ? 8 : 14, cw = (tx1 - tx0) / n;
  g.save(); g.globalAlpha = tlA; rr(tx0, ty, tx1 - tx0, th, 14); g.clip();
  for (let i = 0; i < n; i++) { const im = await seq('podcast', (i * 9) % NFR.podcast); cover(im, tx0 + i * cw, ty, cw - 2, th, {}); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(tx0, ty, tx1 - tx0, th); g.restore();
  const wy = ty + th + (V ? 70 : 46); wave(tx0, wy, tx1 - tx0, V ? 90 : 52, C.PODENV, { col: `rgba(243,240,232,${.35 * tlA})`, bars: V ? 110 : 190 });
  const scan = cl(u / (T.hi - T.clip + .9)), phx = lerp(tx0, tx1, eio(scan));
  if (scan < 1) { g.fillStyle = OR; g.fillRect(phx - 2, ty - 16, 4, th + (V ? 150 : 110)); }   // v4: the playhead scans; no small SCANNING readout
  for (let i = 0; i < HI.length; i++) { const s0 = T.hi + i * BEAT * .5, uu = t - s0; if (uu < 0) continue; const [p, sc] = HI[i], hx = tx0 + (tx1 - tx0) * p, hw = (tx1 - tx0) * .07;
    g.save(); g.globalAlpha = tlA; g.fillStyle = 'rgba(255,90,31,.35)'; g.fillRect(hx, ty, hw, th); g.strokeStyle = OR; g.lineWidth = 4; g.strokeRect(hx, ty, hw, th); g.restore();
    if (flyU < 1) pill(String(sc), hx + hw / 2, ty - (V ? 40 : 32), V ? 28 : 24, { k: back(uu / .2), a: 1 - flyU, fam: 'Mono' }); }
  if (false) text('VIRALITY SCORE', tx0, ty - (V ? 96 : 76), V ? 24 : 20, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.55)', tr: .16, a: sm((t - T.hi) / .2) * (1 - flyU) });
  // five vertical clips fly out of the highlights
  if (t >= T.fly - .05) {
    const cwid = 300, chh = cwid * 16 / 9, gap = V ? 20 : 34;
    for (let i = 0; i < 5; i++) {
      const s0 = T.fly + i * .09, uu = eio((t - s0) / .5); if (t < s0) continue; const [p] = HI[i], sx = tx0 + (tx1 - tx0) * (p + .035), sy = ty + th / 2;
      let ex, ey, rot; if (V) { const row = i < 3 ? 0 : 1, k = i < 3 ? i : i - 3, cnt = row ? 2 : 3; ex = W / 2 + (k - (cnt - 1) / 2) * (cwid * .82 + gap); ey = row ? 1440 : 1000; rot = (k - (cnt - 1) / 2) * .05; }
      else { ex = W / 2 + (i - 2) * (cwid + gap); ey = H / 2 + 20; rot = (i - 2) * .035; }
      const x = lerp(sx, ex, uu), y = lerp(sy, ey, uu), sc = lerp(.15, V ? .8 : 1, uu) * (1 + .08 * pulse(t, s0 + .5, .25));
      const [src, f0, spd] = CLIPSRC[i], im = await seq(src, (f0 + (t - s0) * 30 * spd) % NFR[src]);
      g.save(); g.translate(x, y); g.rotate(rot * uu); g.scale(sc, sc); panel(-cwid / 2, -chh / 2, cwid, chh, 26, { fill: '#000' }); cover(im, -cwid / 2, -chh / 2, cwid, chh, { r: 26, fx: CLIPSRC[i][3] });
      text(`${HI[i][1]}`, -cwid / 2 + 22, -chh / 2 + 52, 34, { w: 800, fam: 'Mono', col: OR, shadow: 12 }); text('9:16', cwid / 2 - 22, -chh / 2 + 50, 24, { w: 700, fam: 'Mono', al: 'right', col: CR, shadow: 12 }); g.restore();
    }
    const xu = t - (T.fly + .65); if (xu > 0) pill('+5 MORE  ·  10 CLIPS', W / 2, V ? 1750 : 1000, V ? 34 : 30, { k: back(xu / .25), fam: 'Inter', w: 800, tr: .03, a: 1 - cl((t - T.rest + .2) / .15) });
  }
}
// -- everything else: rapid fire --------------------------------------------------------------------------
const PAL = [['EMBER', ['#FF5A1F', '#B8340A', '#F3F0E8']], ['SIGNAL', ['#4F7BFF', '#0E1B3D', '#E8EEFF']], ['PASTEL POP', ['#FF9EC7', '#9ED8FF', '#FFF3A6']], ['NIGHT DRIVE', ['#7B2CFF', '#FF2E88', '#0A0420']]];
const RAIL = [['BOLD POP', 'CLEAN MONO', 'NEON', 'KINETIC', 'HIGHLIGHT'], ['CHARTS', 'LOWER 3RD', 'ORBIT', 'COUNTERS', 'MAPS'], ['EMBER', 'SIGNAL', 'PASTEL', 'NIGHT', '+ YOURS'], ['9:16', '16:9', '1:1', '4:5', 'THUMB']];
const RAILSRC = [['looks', 'mono', 'neon', 'askedit', 'looks'], ['graded', 'graded', 'graded', 'graded', 'graded'], ['graded', 'graded', 'graded', 'graded', 'graded'], ['skate', 'podcast', 'paint', 'skate', 'paint']];
async function rail(t, cat, k, y) {                                                                 // 9:16 lower third: the options of the current tool, the active one lit
  const n = 5, tw0 = 178, gap = 18, x0 = (W - (n * tw0 + (n - 1) * gap)) / 2, th = 178;
  for (let i = 0; i < n; i++) {
    const on = i === k % n, x = x0 + i * (tw0 + gap), kk = on ? 1.06 : 1, src = RAILSRC[cat][i], im = await seq(src, (i * 17 + t * 30) % NFR[src]);
    g.save(); g.translate(x + tw0 / 2, y + th / 2); g.scale(kk, kk); g.translate(-tw0 / 2, -th / 2);
    panel(0, 0, tw0, th, 18, { fill: '#000', stroke: on ? OR : 'rgba(243,240,232,.16)', glow: on ? .6 : 0 }); cover(im, 0, 0, tw0, th, { r: 18, a: on ? 1 : .45 });
    if (cat === 2) { const cols = PAL[i % 4][1]; g.save(); rr(0, 0, tw0, th, 18); g.clip(); g.globalCompositeOperation = 'color'; g.fillStyle = cols[0]; g.globalAlpha = .5; g.fillRect(0, 0, tw0, th); g.restore(); }
    if (cat === 3) { const asp = [[9, 16], [16, 9], [1, 1], [4, 5], [16, 9]][i], bw = asp[0] > asp[1] ? 120 : 120 * asp[0] / asp[1], bh = asp[0] > asp[1] ? 120 * asp[1] / asp[0] : 120; g.strokeStyle = on ? OR : CR; g.lineWidth = 4; g.strokeRect(tw0 / 2 - bw / 2, th / 2 - bh / 2 - 8, bw, bh); }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, th - 44, tw0, 44); text(RAIL[cat][i], tw0 / 2, th - 13, fit(RAIL[cat][i], 24, tw0 - 16, 800, 'Inter'), { w: 800, al: 'center', col: on ? OR : CR }); g.restore();
  }
}
// the Blender mark layer (7 tiles -> Era mark -> turntable): film frames 1212..1530
const MARK0 = 1212, MARK1 = 1530;
const MC = document.createElement('canvas');
async function markLayer(t, cx, cy, size, a = 1) {                                                   // v4: multiplied by brand cream so the bars read cream, not white/grey
  const f = Math.floor(t * 30); if (f < MARK0 || a <= 0) return; const im = await R3('mark', Math.min(MARK1, f)); if (im === BLANK) return;
  MC.width = im.width; MC.height = im.height; const x = MC.getContext('2d'); x.clearRect(0, 0, MC.width, MC.height); x.drawImage(im, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = '#F3EBDC'; x.fillRect(0, 0, MC.width, MC.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-over';
  g.save(); g.globalAlpha *= a; g.drawImage(MC, cx - size / 2, cy - size / 2, size, size); g.restore();
}
const M7 = () => V ? [W / 2, 860, 1240] : [W / 2, 470, 1080];          // where the mark sits for 7/7 (cx, cy, size)
async function sRest(t) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H); bg(t, .4);
  const M = C.MARK, cat = t < M.motion ? 0 : t < M.brand ? 1 : t < M.format ? 2 : 3, starts = [T.rest, M.motion, M.brand, M.format], k = Math.floor((t - starts[cat]) / (BEAT * .5)), cu = t - (starts[cat] + k * BEAT * .5);
  const label = ['CAPTIONS', 'MOTION', 'BRAND', 'EVERY FORMAT'][cat];
  const fw = V ? 960 : 1100, fh = fw * 9 / 16, fx = (W - fw) / 2, fy = V ? 560 : 196;
  const kick = 1 + .06 * (1 - eo(cu / .2));
  if (cat === 0) { const s = ['looks', 'mono', 'neon', 'askedit', 'looks'][k % 5], f0 = [70, 30, 40, 140, 130][k % 5], im = await seq(s, f0 + cu * 30);
    g.save(); g.translate(W / 2, fy + fh / 2); g.scale(kick, kick); panel(-fw / 2, -fh / 2, fw, fh, 26); cover(im, -fw / 2, -fh / 2, fw, fh, { r: 26 }); g.restore();
    if (!V) pill(RAIL[0][k % 5], W / 2, fy + fh + 44, 26, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back(cu / .2) }); }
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
    if (!V) { const swy = fy + fh + 50, swx = W / 2 - 260; for (let i = 0; i < 3; i++) { const sx = swx + i * 90; g.fillStyle = cols[i]; g.beginPath(); g.arc(sx, swy, 28 * back(cl(cu / .2 - i * .1)), 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; g.stroke(); }
      text(nm, W / 2 + 20, swy + 10, 28, { w: 700, fam: 'Mono', col: CR, tr: .14 }); } }
  if (cat === 3) { const asp = [[9, 16], [16, 9], [1, 1], [4, 5]][k % 4], pa = [[9, 16], [16, 9], [1, 1], [4, 5]][(k + 3) % 4], mu = eio(cu / .25), ar = lerp(pa[0] / pa[1], asp[0] / asp[1], mu);
    const maxh = V ? 760 : 640, maxw = V ? 960 : 1180; let fh2 = maxh, fw2 = fh2 * ar; if (fw2 > maxw) { fw2 = maxw; fh2 = fw2 / ar; }
    const cy = V ? 950 : 515, src = ar < .9 ? 'skate' : ar > 1.2 ? 'podcast' : 'paint', im = await seq(src, ((t - M.format) * 30 + 20) % NFR[src]);
    panel(W / 2 - fw2 / 2, cy - fh2 / 2, fw2, fh2, 26, { glow: .5 }); cover(im, W / 2 - fw2 / 2, cy - fh2 / 2, fw2, fh2, { r: 26 });
    pill(`${asp[0]}:${asp[1]}`, W / 2, cy - fh2 / 2 + 60, V ? 34 : 32, { k: back(cu / .2) });
  }
  if (V) await rail(t, cat, k, 1610);
  // (v4: the tool name is the shared headline(), drawn after the scene)
  // 7/7: seven tiles fly in (Blender) and slam into the Era mark on the beat
  const [mx, my, ms] = M7(), tf = Math.floor(t * 30);
  if (tf >= MARK0) { const dim = .75 * sm((t - MARK0 / 30) / .5); g.fillStyle = `rgba(6,5,4,${dim})`; g.fillRect(0, 0, W, H); }
  const au = t - T.all;
  if (au > 0) { g.fillStyle = NB; g.fillRect(0, 0, W, H); const rg = g.createRadialGradient(mx, my, 0, mx, my, Math.max(W, H) * (.35 + .5 * eo(au / .6))); rg.addColorStop(0, `rgba(255,90,31,${.55 * (1 - .5 * eo(au / .9))})`); rg.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2; i++) ripple(mx, my, (au - i * .12) / .7, OR, Math.max(W, H) * .6); }
  if (tf >= MARK0) await markLayer(t, mx, my, ms * (1 + .04 * eo(cl(au / .9))));
  if (au > 0) { g.fillStyle = `rgba(255,236,220,${.55 * (1 - cl(au / .09))})`; g.fillRect(0, 0, W, H); const sz = V ? 118 : 120;
    if (V) { slam('ALL TOOLS', W / 2, 400, sz, au, { col: '#fff' }); slam('UNLOCKED', W / 2, 1420, sz, au - .1, { col: OR }); }
    else { slam('ALL TOOLS UNLOCKED', W / 2, 935, sz * .82, au, { col: '#fff' }); } }
}
// -- end card (v4: no URL anywhere; the link is in the user's bio) ------------------------------------------------------------
// Hierarchy: the 3D Era mark (hero turntable) -> "era AI" -> "One prompt. Every tool." -> the 7 unlocked tools as an aligned chip grid,
// popping in on the half-beat -> FOUNDING SPOTS OPEN -> JOIN THE WAITLIST -> a big LINK IN BIO ↑ button (the arrow bounces up) -> the
// offer line. One accent colour. The last spoken line is carried by this type: "era AI", FOUNDING SPOTS OPEN and JOIN THE WAITLIST appear at
// those words' caption times (never before they are spoken). While it holds: 3D light sweeps + a beat punch of the whole card every ~1.2 s.
const END_HITS = [43.48, 44.45, 46.05, 47.15, 48.15, 49.15, 50.15];                                                     // whole-card punches between the light sweeps
const ETOOLS = ['AI IMAGE', 'AI VIDEO', 'AI EDITING', 'VOICE CLONE', 'DUBBING', 'CLIPPING', 'CAPTIONS · MOTION · BRAND · EVERY FORMAT'];
const SWEEPS = [42.7, 44.6, 46.5, 48.4, 50.2];
function endLayout() {
  if (V) return { mark: [W / 2, 470, 800], wm: [W / 2, 900, 132], tag: [W / 2, 984, 46], grid: [70, 1036, 940, 74, 16, 2], eyebrow: [W / 2, 1478], cta: [W / 2, 1578, 104, 940], btn: [W / 2, 1696, 660, 120], offer: [W / 2, 1812, 34] };
  return { mark: [520, 420, 860], wm: [520, 860, 124], tag: [520, 942, 42], grid: [1020, 150, 800, 76, 16, 2], eyebrow: [1420, 602], cta: [1420, 716, 104, 800], btn: [1420, 852, 640, 124], offer: [1420, 968, 32] };
}
async function sEnd(t) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H); bg(t, 1); const u = t - T.end, M = C.MARK, L = endLayout(), w8 = C.CAPS.find(c => c.id === 'l8').words;
  const hit = END_HITS.reduce((s, h) => s + pulse(t, h, .4), 0) + .6 * pulse(t, M.join, .4), P = 1 + .034 * hit;
  g.save(); g.translate(W / 2, H / 2); g.scale(P, P); g.translate(-W / 2, -H / 2);
  // the mark: from its 7/7 place to the hero spot, then the turntable
  const mv = eio(u / .7), [ax, ay, as] = M7(), [bx_, by_, bs] = L.mark, mx = lerp(ax, bx_, mv), my = lerp(ay, by_, mv), ms = lerp(as, bs, mv);
  const sw = SWEEPS.reduce((s, x) => s + Math.max(0, Math.sin(Math.PI * cl((t - x) / .7))), 0);
  const gl = g.createRadialGradient(mx, my, 0, mx, my, ms * .62); gl.addColorStop(0, `rgba(255,90,31,${.2 + .1 * sw + .04 * Math.sin(t * 2)})`); gl.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  await markLayer(t, mx - ms * .021, my, ms);
  // era AI + the promise
  const [wx, wy, ws] = L.wm, wa = sm((t - w8[0].show) / .25), wk = back((t - w8[0].show) / .3, 1.4), wwid = tw('era', ws, 800, 'Brico', -.03) + ws * .5;
  if (wa > 0) { g.save(); g.translate(wx, wy); g.scale(wk, wk); wordmark(-wwid / 2, 0, ws, wa); g.restore(); }
  const [tx, ty, ts] = L.tag, ta = sm((t - 42.72) / .3); if (ta > 0) text('One prompt. Every tool.', tx, ty + 18 * (1 - ta), ts, { w: 600, al: 'center', col: 'rgba(243,240,232,.86)', a: ta });
  // the 7 unlocked tools: an aligned 2-column grid + one full-width row, popping in on the half-beat
  const [gx, gy, gw, chH, gap] = L.grid, cw = (gw - gap) / 2;
  for (let i = 0; i < 7; i++) {
    const s0 = 43.0 + i * BEAT * .5, cu = t - s0; if (cu < 0) continue; const full = i === 6, x = full ? gx : gx + (i % 2) * (cw + gap), y = gy + Math.floor(i / 2) * (chH + gap), w = full ? gw : cw;
    const k = back(cu / .22, 1.8), shine = ((t - s0 - .3) % 2.4) / .6;
    g.save(); g.translate(x + w / 2, y + chH / 2); g.scale(k, k); g.globalAlpha = cl(cu / .08);
    rr(-w / 2, -chH / 2, w, chH, chH / 2); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill(); g.lineWidth = 2; g.strokeStyle = `rgba(255,90,31,${.5 + .5 * pulse(t, s0, .5)})`; g.stroke();
    if (shine > 0 && shine < 1) { g.save(); rr(-w / 2, -chH / 2, w, chH, chH / 2); g.clip(); const sx = lerp(-w / 2 - 100, w / 2 + 100, shine), lg = g.createLinearGradient(sx - 80, 0, sx + 80, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,200,170,.16)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(-w / 2, -chH / 2, w, chH); g.restore(); }
    const cr = chH * .3, ccx = -w / 2 + chH * .5; g.beginPath(); g.arc(ccx, 0, cr, 0, 7); g.fillStyle = OR; g.fill(); check(ccx, 1, cr * .72, cl(cu / .25), '#fff', V ? 5 : 4);
    const fs = fit(ETOOLS[i], V ? 36 : 32, w - chH * 1.3, 800, 'Inter', .02); text(ETOOLS[i], ccx + cr + (V ? 22 : 16), fs * .36, fs, { w: 800, col: CR, tr: .02 });
    g.restore();
  }
  // FOUNDING SPOTS OPEN (at "Founding") -> JOIN THE WAITLIST (at "Join") -> LINK IN BIO ↑ -> the offer
  const [ex, ey] = L.eyebrow, ea = sm((t - M.spots) / .2);
  if (ea > 0) { const fs = V ? 32 : 26, lab = 'FOUNDING SPOTS OPEN', lw_ = tw(lab, fs, 700, 'Mono', .14), live = .5 + .5 * Math.sin(t * 6);
    g.save(); g.globalAlpha = ea; g.fillStyle = OR; g.globalAlpha = ea * (.45 + .55 * live); g.beginPath(); g.arc(ex - lw_ / 2 - 26, ey - fs * .36, fs * .3, 0, 7); g.fill(); g.restore();
    text(lab, ex + 10, ey, fs, { w: 700, fam: 'Mono', al: 'center', col: OR, tr: .14, a: ea }); }
  const [cx, cy, cs, cmw] = L.cta, ju = t - M.join; if (ju > 0) { const s2 = fit('JOIN THE WAITLIST', cs, cmw, 800, 'Brico', -.02); slam('JOIN THE WAITLIST', cx, cy - s2 * .35, s2, ju); }
  const [bx, by, bw, bh] = L.btn, bu = t - (M.join + .3);
  if (bu > 0) {
    const k = back(bu / .3, 1.6) * (1 + .04 * hit), lab = 'LINK IN BIO', fs = V ? 60 : 60, aw = fs * .62, gapA = fs * .45, lw_ = tw(lab, fs, 800, 'Brico', .01), tot = lw_ + gapA + aw;
    g.save(); g.translate(bx, by); g.scale(k, k); rr(-bw / 2, -bh / 2, bw, bh, bh / 2); g.fillStyle = OR; g.shadowColor = OR; g.shadowBlur = 40 + 30 * hit + 15 * Math.sin(t * 4); g.fill(); g.shadowBlur = 0;
    const sh = ((t - M.join) % 1.9) / 1.9; g.save(); rr(-bw / 2, -bh / 2, bw, bh, bh / 2); g.clip(); const sx = lerp(-bw / 2 - 200, bw / 2 + 200, sh), lg = g.createLinearGradient(sx - 120, 0, sx + 120, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.28)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.restore();
    text(lab, -tot / 2, fs * .36, fs, { w: 800, fam: 'Brico', col: '#fff', tr: .01 });
    // the arrow points up and bounces on the beat
    const bounce = Math.abs(Math.sin(Math.PI * ((t - M.join) / (BEAT * 2)))) * fs * .22, axx = -tot / 2 + lw_ + gapA + aw / 2, ayy = -bounce;
    g.strokeStyle = '#fff'; g.lineWidth = fs * .13; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(axx, ayy + fs * .42); g.lineTo(axx, ayy - fs * .4); g.moveTo(axx - aw * .45, ayy - fs * .05); g.lineTo(axx, ayy - fs * .44); g.lineTo(axx + aw * .45, ayy - fs * .05); g.stroke();
    g.restore();
  }
  const [ox, oy, os] = L.offer, oa = sm((t - (M.join + .75)) / .3); if (oa > 0) text('Early access + 20% off at launch', ox, oy + 12 * (1 - oa), os, { w: 500, al: 'center', col: 'rgba(243,240,232,.72)', a: oa });
  g.restore();
  text('Demo of Era AI tools. Early access, not yet launched.', W / 2, H - (V ? 18 : 16), V ? 24 : 18, { w: 500, al: 'center', col: 'rgba(243,240,232,.45)', a: sm((t - M.spots) / .4) });
}
// ---------- frame ----------
async function render(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (t < T.smash) await sHook(t); else if (t < T.rew) await sSmash(t); else if (t < T.img) await sRewind(t); else if (t < T.anim) await sImage(t); else if (t < T.edit) await sVideo(t);
  else if (t < T.voice) await sEdit(t); else if (t < T.dub) await sVoice(t); else if (t < T.clip) await sDub(t); else if (t < T.rest) await sClip(t); else if (t < T.end) await sRest(t); else await sEnd(t);
  if (t > .1) wordmark(V ? 56 : 64, V ? 240 : 96, V ? 46 : 40, (t < T.smash ? 0 : .85) * (t > T.end - .1 ? 0 : 1));
  headline(t); await locks(t); hud(t); captions(t);
  // grain
  g.save(); g.globalAlpha = .045; g.globalCompositeOperation = 'overlay'; const gi = grain[Math.floor(t * 30) % 3], ox = Math.floor(hash(t * 7) * 512), oy = Math.floor(hash(t * 13) * 512);
  g.fillStyle = g.createPattern(gi, 'repeat'); g.translate(-ox, -oy); g.fillRect(ox, oy, W, H); g.restore();
  if (t > C.D - .5) { g.fillStyle = `rgba(0,0,0,${0})`; }
}
window.boot = boot;
window.frame = async (t, q = .92) => { await render(t); return cv.toDataURL('image/jpeg', q); };
