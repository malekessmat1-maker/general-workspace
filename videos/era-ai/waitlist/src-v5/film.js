// ERA AI waitlist film "UNLOCKED" v5 (v3 + clean-face captions, waitlist.eraai.live end card). Every frame is a pure function of film time t. 2D canvas; one script, two native layouts (?ar=9x16 | 16x9).
// v3: Blender hero layers (RGBA WebP sequences in frames/3d/<shot>/, composited here): the glass prompt slab that shatters (hook), the padlock
// (each unlock), the 7 tiles -> Era mark (7/7) and the mark turntable (end card). Kling 1080p clips: hero9/hero16 (jellyfish), paint, skate, podcast.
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
  const endc = t >= T.end, Y = endc ? (V ? 1790 : 958) : (V && t >= T.edit && t < T.voice) ? 1790 : (V ? H * .775 : H * .885), size = endc ? (V ? 56 : 46) : (V ? 64 : 58), maxw = W * (V ? .86 : .7);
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

// ---------- v5: on-picture captions (bottom band of the frame, never over the face) ----------
const FS = [[800, 'Brico', 1, true], [700, 'Mono', .82, true], [800, 'Brico', 1, false], [900, 'Inter', 1, true], [800, 'Inter', 1, false]];   // BOLD POP, CLEAN MONO, NEON, KINETIC, HIGHLIGHT
const SUBS = [['finding', 'clients'], ["isn't", 'the', 'hardest'], ['part', 'of', 'sales']];
function capWord(s, cx, cy, size, st, act, wu, a = 1) {
  const [w_, f_] = FS[st % 5], k = wu < .12 ? lerp(st === 3 ? 1.55 : 1.3, 1, eo(wu / .12)) : 1, dy = st === 3 ? (1 - eo(wu / .15)) * size * .5 : 0;
  g.save(); g.globalAlpha *= a * cl(wu / .05); g.translate(cx, cy + dy); g.scale(k, k); if (st === 3 && act) g.rotate(-.06 * (1 - eo(wu / .3)));
  font(size, w_, f_); g.textAlign = 'center'; g.letterSpacing = f_ === 'Mono' ? `${size * .06}px` : '0px'; const m = g.measureText(s).width;
  if (st === 4 && act) { g.fillStyle = OR; rr(-m / 2 - size * .22, -size * .84, m + size * .44, size * 1.1, size * .2); g.fill(); }
  if (st === 2) { g.shadowColor = act ? OR : 'rgba(255,90,31,.7)'; g.shadowBlur = act ? 34 : 18; g.fillStyle = act ? '#FFF4EE' : '#FFB894'; g.fillText(s, 0, 0); g.fillText(s, 0, 0); }
  else { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 18; g.fillStyle = st === 4 ? '#fff' : act ? (st === 1 ? '#fff' : OR) : (st === 1 ? 'rgba(243,240,232,.72)' : CR); g.fillText(s, 0, 0); }
  g.restore();
}
function subtitle(t, t0, x, y, w, h, st = 0, a = 1, r = 28) {          // word-by-word phrase in the frame's bottom band
  const u = t - t0; if (u < 0 || a <= 0) return; const P = BEAT * 2, pi = Math.floor(u / P), pu = u - pi * P, ws = SUBS[pi % SUBS.length];
  const [fw_, ff, fs, up] = FS[st % 5], size = Math.round(h * .095 * fs), sp = size * .3, step = Math.min(.24, P * .6 / ws.length), cur = Math.min(ws.length - 1, Math.floor(pu / step));
  g.save(); rr(x, y, w, h, r); g.clip(); const gr = g.createLinearGradient(0, y + h * .62, 0, y + h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${.62 * a})`); g.fillStyle = gr; g.fillRect(x, y + h * .6, w, h * .4);
  const strs = ws.map(z => up ? z.toUpperCase() : z), ms = strs.map(z => tw(z, size, fw_, ff, ff === 'Mono' ? .06 : 0)), tot = ms.reduce((q, m) => q + m + sp, -sp); let cx = x + w / 2 - tot / 2; const cy = y + h * .885;
  strs.forEach((z, i) => { const wu = pu - i * step; if (wu >= 0) capWord(z, cx + ms[i] / 2, cy, size, st, i === cur, wu, a); cx += ms[i] + sp; });
  g.restore();
}
function brackets(x, y, w, h, k = 0, a = 1, gap = 18, len = 64) {       // orange corner brackets AROUND a frame (outside it), kicking on the beat
  const o = gap + 10 * k; g.save(); g.globalAlpha *= a; g.strokeStyle = OR; g.lineWidth = 6; g.lineCap = 'round'; g.shadowColor = OR; g.shadowBlur = 12 + 30 * k;
  for (const [cx, cy, sx, sy] of [[x - o, y - o, 1, 1], [x + w + o, y - o, -1, 1], [x - o, y + h + o, 1, -1], [x + w + o, y + h + o, -1, -1]]) { g.beginPath(); g.moveTo(cx + sx * len, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * len); g.stroke(); }
  g.restore();
}
const CAPT0 = () => T.drop + .45 + 2 * BEAT * .9;                       // the edit's "captions" tick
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
  wordmark(W / 2 - (V ? 92 : 84), H / 2 - (V ? 230 : 200), V ? 96 : 90, sm((t - .15) / .3) * (1 - cl((t - 1.5) / .15)));
  if (t < .9) text('ERA AI · ONE PROMPT, EVERY TOOL', W / 2, H / 2 + (V ? 190 : 175), V ? 26 : 22, { w: 700, fam: 'Mono', al: 'center', col: 'rgba(243,240,232,.55)', tr: .16, a: sm((t - .25) / .2) * (1 - sm((t - .7) / .2)) });
  if (t > 1.62 && t < 1.98) { const kk = V ? 1.3 : 1.15; g.save(); g.translate(W / 2, H / 2 + (V ? 190 : 175)); g.scale(kk * (1 + .25 * pulse(t, 1.62, .2)), kk * (1 + .25 * pulse(t, 1.62, .2))); pill('ENTER ↵', 0, 0, 24, { bg: CR, fg: NB, a: 1 - cl((t - 1.88) / .1) }); g.restore(); }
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
  const u = t - T.anim, sp = Math.min(1, (NFR[V ? 'hero9' : 'hero16'] - 1) / (T.edit - T.anim) / 30), f = u * 30 * sp, im = await seq(V ? 'hero9' : 'hero16', f);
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
// v3: the user's own (720p) ERA footage stays at or below native scale, inside an editor UI (player + timeline + checklist); never full-bleed.
const EP = () => V ? [60, 400, 960, 540] : [110, 110, 1120, 630];     // the editor's picture panel (x,y,w,h)
async function timelineUI(t, x, y, w, h, prog, cut, a = 1) {                                     // three tracks: video, captions, music + playhead
  if (a <= 0) return; g.save(); g.globalAlpha *= a; panel(x, y, w, h, 18, { fill: 'rgba(18,16,14,.92)' });
  const lab = V ? 120 : 110, tx = x + lab, tw_ = w - lab - 24, rh = (h - 36) / 3, ry = i => y + 18 + i * rh;
  ['VIDEO', 'CAPS', 'MUSIC'].forEach((n, i) => text(n, x + 22, ry(i) + rh * .62, V ? 20 : 17, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.5)', tr: .1 }));
  // video track: thumbnails; after the cut the pauses are gone (gaps close, segments alternate tint)
  const n = V ? 9 : 14, cw = tw_ / n;
  for (let i = 0; i < n; i++) { const drop = cut > 0 && (i % 4 === 2), sh = cut > 0 ? (drop ? 0 : 1) : 1, xx = tx + i * cw - cut * (Math.floor((i + 1) / 4)) * cw * 1 * eio(cut);
    if (drop && cut > 0) { g.save(); g.globalAlpha *= 1 - eio(cut); g.fillStyle = 'rgba(255,60,40,.35)'; rr(xx + 2, ry(0) + 4, cw - 4, rh - 8, 6); g.fill(); g.restore(); continue; }
    const im = await seq('raw', (i * 11) % NFR.raw); cover(im, xx + 2, ry(0) + 4, cw - 4, rh - 8, { r: 6 });
    if (cut > 0 && i % 2) { g.fillStyle = 'rgba(255,90,31,.18)'; rr(xx + 2, ry(0) + 4, cw - 4, rh - 8, 6); g.fill(); } }
  // caption blocks appear as Era writes them
  for (let i = 0; i < 10; i++) { const p0 = i / 10; if (p0 > prog) break; g.fillStyle = i % 3 === 1 ? OR : 'rgba(255,90,31,.55)'; rr(tx + p0 * tw_ + 3, ry(1) + rh * .22, tw_ / 10 - 8, rh * .56, 5); g.fill(); }
  wave(tx, ry(2) + rh / 2, tw_, rh * .8, C.PODENV, { col: 'rgba(243,240,232,.4)', bars: V ? 70 : 140 });
  const ph = tx + tw_ * ((t * .23) % 1); g.fillStyle = OR; g.fillRect(ph - 2, y + 8, 4, h - 16); g.beginPath(); g.arc(ph, y + 8, 8, 0, 7); g.fill();
  g.restore();
}
async function sEdit(t) {
  bg(t, .3); const [px, py, pw, ph] = EP(), u = t - T.edit;
  if (V) text('ERA · AI DIRECTOR', px + 4, py - 26, 26, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.6)', tr: .16, a: sm(u / .2) });
  const land = T.drop, done = t >= T.wipe;
  // checklist (what Era does to it)
  const items = ['Cut the pauses', 'Zoom punches', 'Captions', 'Colour grade', 'Motion graphics'], lx = V ? 110 : px + pw + 70, ly = V ? py + ph + 70 : py + 150, step = V ? 64 : 92;
  if (!V) panel(lx - 34, ly - 24, W - lx - 70, items.length * step + 70, 26, { a: sm((t - land) / .2) });
  for (let i = 0; i < items.length; i++) { const s0 = land + .45 + i * BEAT * .9, uu = t - s0; if (uu < -.3) continue; const a = sm((uu + .3) / .2), dn = uu > 0, yy = ly + 30 + i * step;
    g.save(); g.globalAlpha = a; g.fillStyle = dn ? OR : 'rgba(243,240,232,.15)'; g.beginPath(); g.arc(lx + 22, yy, 22, 0, 7); g.fill(); if (dn) check(lx + 22, yy + 1, 17, cl(uu / .2), '#fff', 5);
    text(items[i], lx + 66, yy + 15, V ? 40 : 40, { w: 700, col: dn ? CR : 'rgba(243,240,232,.5)' }); g.restore(); }
  if (V && t > land + .3) { const pr = cl((t - land - .3) / (T.wipe - land - .4)); text(done ? 'DONE' : `EDITING ${Math.floor(pr * 100)}%`, W - 110, ly + 45, 30, { w: 700, fam: 'Mono', al: 'right', col: OR, tr: .1 }); text(done ? '0:41 → 0:28' : '', W - 110, ly + 95, 26, { w: 700, fam: 'Mono', al: 'right', col: 'rgba(243,240,232,.6)' }); }
  // timeline under it
  const tY = V ? 1340 : py + ph + 30, tH = V ? 300 : 116, prog = cl((t - land - .3) / (T.wipe - land - .4));
  await timelineUI(t, px, tY, pw + (V ? 0 : W - 2 * px - pw), tH, prog, done ? cl((t - T.wipe) / .5) : 0, sm((t - land + .2) / .3));
  // phase a: the raw file drops in
  if (t < T.wipe) {
    const du = (t - (land - .45)) / .45, fall = eo5(du), fy = lerp(-ph, py, fall), shake = pulse(t, land, .3) * 10;
    panel(px, py, pw, ph, 28, { fill: 'rgba(20,18,16,.9)', stroke: t < land ? 'rgba(255,90,31,.6)' : 'rgba(243,240,232,.14)' });
    if (t < land) { g.save(); g.setLineDash([18, 14]); g.lineDashOffset = -t * 60; g.strokeStyle = 'rgba(255,90,31,.7)'; g.lineWidth = 3; rr(px + 24, py + 24, pw - 48, ph - 48, 20); g.stroke(); g.restore(); text('DROP RAW FOOTAGE', px + pw / 2, py + ph / 2 + 14, V ? 46 : 44, { w: 800, fam: 'Brico', al: 'center', col: 'rgba(243,240,232,.55)' }); }
    const tick = i => land + .45 + i * BEAT * .9, dn = i => t >= tick(i);                       // each tick does its job on the picture, live
    const rf = (t - (land - .45)) * 30 * .55 + (dn(0) ? 34 : 0), im = await seq('raw', Math.max(0, rf));
    const zm = (dn(1) ? 1.08 : 1) + .1 * pulse(t, tick(1), .3) + .06 * pulse(t, tick(0), .25) + .05 * pulse(t, tick(2), .25) + .05 * pulse(t, tick(3), .25) + .05 * pulse(t, tick(4), .25);
    if (du > 0) { g.save(); g.translate(0, shake * Math.sin(t * 90)); cover(im, px, Math.min(fy, py), pw, ph, { r: 28, zoom: zm, fy: .4 }); g.fillStyle = dn(3) ? 'rgba(0,0,0,0)' : 'rgba(40,40,40,.18)'; rr(px, Math.min(fy, py), pw, ph, 28); g.fill();
      if (dn(3)) { g.save(); rr(px, py, pw, ph, 28); g.clip(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,120,40,.55)'; g.fillRect(px, py, pw, ph); g.globalCompositeOperation = 'source-over'; g.restore(); }
      if (dn(2)) subtitle(t, tick(2), px, Math.min(fy, py), pw, ph, 0);
      if (dn(4)) { const lt = eo((t - tick(4)) / .25); g.fillStyle = OR; rr(px + 30, py + 30, 300 * lt, 64, 12); g.fill(); text('Episode 12', px + 52, py + 74, 30, { w: 800, a: lt }); }
      if (dn(0) && t < tick(0) + .12) { g.fillStyle = 'rgba(255,255,255,.12)'; rr(px, py, pw, ph, 28); g.fill(); }
      g.restore();
      if (t >= land) pill('RAW · UNEDITED · 0:41', px + (V ? 230 : 230), py + 50, V ? 24 : 22, { bg: 'rgba(0,0,0,.65)', fg: CR, icon: 'dot' }); }
    if (t > land + .3) { const pr = prog; g.fillStyle = 'rgba(243,240,232,.12)'; rr(px, py + ph + 14, pw, 8, 4); g.fill(); g.fillStyle = OR; rr(px, py + ph + 14, pw * pr, 8, 4); g.fill(); }
    return;
  }
  // phase b: RAW | ERA split wipe inside the player, then the edit plays with punches (the panel never grows past native scale)
  const wu = eio((t - T.wipe) / .55), div = lerp(px + pw, px + pw * .5, wu), div2 = t > b(29.5) ? lerp(px + pw * .5, px, eio((t - b(29.5)) / .35)) : div;
  const ed = t < b(32) ? ['raw', (t - T.wipe) * 30 * .6 + 20] : t < b(35) ? ['graded', (t - b(32)) * 30 * .6] : ['raw', (t - b(35)) * 30 * .55 + 50];
  const punch = 1 + .07 * pulse(t, b(30), .35) + .1 * pulse(t, b(32), .3) + .08 * pulse(t, b(33.5), .3) + .1 * pulse(t, b(35), .3) + .06 * pulse(t, b(36.5), .3);
  const imR = await seq('raw', 40 + (t - T.wipe) * 30 * .55), imE = await seq(ed[0], ed[1]);
  const bump = 1 + .03 * pulse(t, b(30), .4), X = px - pw * (bump - 1) / 2, Y = py - ph * (bump - 1) / 2, Wd = pw * bump, Ht = ph * bump;
  panel(X, Y, Wd, Ht, 28, { glow: pulse(t, T.wipe, .6) + .35 * pulse(t, b(32), .5) });
  cover(imE, X, Y, Wd, Ht, { r: 28, zoom: punch, fx: .5, fy: .45 });
  if (ed[0] === 'raw') { g.save(); rr(X, Y, Wd, Ht, 28); g.clip(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,120,40,.55)'; g.fillRect(X, Y, Wd, Ht); g.restore(); }
  subtitle(t, CAPT0(), X, Y, Wd, Ht, 0);
  if (t > b(32)) { const cu3 = t - b(32), n = Math.round(1000 * eo(cu3 / 1.1)); g.save(); g.translate(X + Wd * .855, Y + Ht * .4); g.scale(back(cu3 / .25), back(cu3 / .25)); rr(-118, -58, 236, 116, 22); g.fillStyle = 'rgba(14,12,10,.82)'; g.fill(); g.strokeStyle = OR; g.lineWidth = 3; g.stroke();
    text(`${n.toLocaleString('en-US')}+`, 0, 6, 50, { w: 800, fam: 'Brico', al: 'center', col: OR }); text('CLIENTS', 0, 42, 20, { w: 700, fam: 'Mono', al: 'center', col: CR, tr: .14 }); g.restore(); }
  const dX = div2; if (div2 > px + 1 && t < b(30.2)) { g.save(); rr(X, Y, Wd, Ht, 28); g.clip(); g.beginPath(); g.rect(X, Y, dX - X, Ht); g.clip(); cover(imR, X, Y, Wd, Ht, { r: 28 }); g.fillStyle = 'rgba(60,60,60,.2)'; g.fillRect(X, Y, Wd, Ht); g.restore();
    g.save(); g.shadowColor = OR; g.shadowBlur = 30; g.fillStyle = OR; g.fillRect(dX - 3, Y, 6, Ht); g.restore(); g.fillStyle = OR; g.beginPath(); g.arc(dX, Y + Ht / 2, 26, 0, 7); g.fill();
    pill('RAW', X + 90, Y + 50, 24, { bg: 'rgba(0,0,0,.7)', fg: CR, a: cl((dX - X - 140) / 60) }); }
  pill('ERA EDIT', X + Wd - 120, Y + 50, 24, { bg: OR, fg: '#fff', k: back((t - T.wipe - .2) / .25) });
  if (t > b(33)) { const tu = t - b(33); pill('✓  EXPORTED · 1080p', X + Wd / 2, Y + 50, V ? 28 : 26, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back(tu / .25), a: 1 - cl((t - T.voice + .25) / .2) }); }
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
  // the clone panel: 14 s of the founder's real voice -> a clone that says anything
  const cu = t - T.clone, pw = V ? 960 : 1300, ph = V ? 820 : 640, px = (W - pw) / 2, py = V ? 470 : (H - ph) / 2 - 20, k = back(cu / .3, 1.2);
  g.save(); g.translate(W / 2, py + ph / 2); g.scale(k, k); g.translate(-W / 2, -(py + ph / 2));
  panel(px, py, pw, ph, 32, { glow: pulse(t, b(48), .8) });
  text('VOICE CLONE', px + 48, py + 74, V ? 30 : 28, { w: 700, fam: 'Mono', col: OR, tr: .16 });
  const r1 = py + 130, rh = V ? 220 : 170;
  panel(px + 40, r1, pw - 80, rh, 20, { fill: 'rgba(255,255,255,.03)' });
  text('REFERENCE', px + 72, r1 + 52, V ? 26 : 24, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.6)', tr: .12 }); text('founder_voice.wav · 0:14', px + pw - 72, r1 + 52, V ? 26 : 24, { w: 600, fam: 'Mono', al: 'right', col: 'rgba(243,240,232,.6)' });
  wave(px + 72, r1 + rh * .62, pw - 144, rh * .5, C.REFENV, { col: 'rgba(243,240,232,.55)', bars: V ? 70 : 110, prog: cl(cu / .5) });
  const r2 = r1 + rh + 50, pr = cl((cu - .3) / 1.0);
  g.save(); g.strokeStyle = OR; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, r1 + rh + 6); g.lineTo(W / 2, r2 - 8); g.stroke(); g.restore();
  panel(px + 40, r2, pw - 80, rh, 20, { fill: 'rgba(255,90,31,.06)', stroke: 'rgba(255,90,31,.5)' });
  text('CLONE', px + 72, r2 + 52, V ? 26 : 24, { w: 700, fam: 'Mono', col: OR, tr: .12 }); text(pr < 1 ? `cloning ${Math.floor(pr * 100)}%` : 'ready · any script, any language', px + pw - 72, r2 + 52, V ? 26 : 24, { w: 600, fam: 'Mono', al: 'right', col: OR });
  wave(px + 72, r2 + rh * .62, pw - 144, rh * .5, C.CLONEENV, { col: OR, bars: V ? 70 : 110, prog: pr, phase: 0 });
  g.restore();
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
  const pw = V ? 470 : 372, ph = pw * 16 / 9, pcx = V ? W / 2 : 560, pcy = V ? 950 : H / 2 - 30, k = back(u / .3, 1.3) * (1 + .03 * pulse(t, L[cur][2] - .18, .3));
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
  const lx = V ? W / 2 : 1340, ly = V ? 345 : 420, sz = V ? 104 : 150;
  g.save(); g.beginPath(); g.rect(V ? 0 : 880, ly - sz * 1.05, V ? W : W - 880, sz * 1.5); g.clip();
  for (let i = 0; i < 3; i++) { const off = (i - cur + (1 - sw)) * sz * 1.25; if (Math.abs(off) > sz * 1.6) continue; const s2 = fit(L[i][0], sz, V ? W * .8 : 900, 800, L[i][1]); text(L[i][0], lx, ly + off + s2 * .3, s2, { w: L[i][1] === 'Kufi' ? 700 : 800, fam: L[i][1], al: 'center', col: CR, a: 1 - cl(Math.abs(off) / (sz * 1.1)) }); }
  g.restore();
  const chips = ['EN', 'AR', 'ES', 'FR', 'HI', 'PT'], cwid = V ? 120 : 130, cx0 = lx - (chips.length - 1) * cwid / 2, chy = V ? 470 : 600;
  for (let i = 0; i < chips.length; i++) { const on = i === cur, p = on ? pulse(t, L[cur][2] - .18, .4) : 0; pill(chips[i], cx0 + i * cwid, chy, V ? 28 : 28, { bg: on ? OR : 'rgba(243,240,232,.08)', fg: on ? '#fff' : 'rgba(243,240,232,.6)', k: 1 + .25 * p }); }
  text('SAME VOICE · EVERY LANGUAGE', lx, V ? 215 + 0 : 250, V ? 28 : 28, { w: 700, fam: 'Mono', al: 'center', col: 'rgba(243,240,232,.7)', tr: .16, a: V ? 0 : 1 });
  { const ls = (C.MARK.ar + C.MARK.es) / 2 - .05; if (!V && t > ls && t < C.MARK.es - .2) pill('✓  LIP-SYNCED  ·  SAME TIMING', lx, 690, 30, { bg: OR, fg: '#fff', k: back((t - ls) / .2, 2), fam: 'Inter', w: 800, tr: .03 }); }
  if (!V) { const bars = 40, ww = 800, wy = 760; for (let i = 0; i < bars; i++) { const d = Math.abs(i - bars / 2) / (bars / 2), v = envAt(C.VOENV, C.ENVR, t - d * .2) * (1 - .5 * d * d) + .03, h = Math.max(6, 150 * v); g.fillStyle = OR; rr(lx - ww / 2 + i * ww / bars + 3, wy - h / 2, ww / bars - 6, h, 4); g.fill(); } }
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
  const vw = V ? 960 : 800, vh = vw * 9 / 16, vx = (W - vw) / 2, vy = V ? 330 : 90, pk = back(u / .3, 1.2);
  g.save(); g.globalAlpha = tlA; g.translate(W / 2, vy + vh / 2); g.scale(pk, pk); g.translate(-W / 2, -(vy + vh / 2));
  let hk = -1; for (let i = 0; i < HI.length; i++) if (t >= T.hi + i * BEAT * .5) hk = i;                      // the player jumps to each highlight as Era finds it
  const scanJ = Math.floor(u / .55), pf = hk >= 0 ? 15 + hk * 27 + (t - T.hi - hk * BEAT * .5) * 30 : (scanJ * 37 + (u % .55) * 30), pz = hk >= 0 ? [1.25, 1.05, 1.35, 1.12, 1.3][hk] : [1.02, 1.18, 1.06, 1.22][scanJ % 4];
  panel(vx, vy, vw, vh, 24, { fill: '#000', glow: hk >= 0 ? pulse(t, T.hi + hk * BEAT * .5, .3) : 0 }); const pim = await seq('podcast', pf % NFR.podcast); cover(pim, vx, vy, vw, vh, { r: 24, zoom: pz, fx: hk % 2 ? .35 : .6 });
  if (hk >= 0) pill(`HIGHLIGHT ${hk + 1} · ${HI[hk][1]}`, vx + vw / 2, vy + vh - 50, V ? 28 : 24, { bg: OR, fg: '#fff', k: back((t - T.hi - hk * BEAT * .5) / .18, 2), fam: 'Mono' });
  pill('●  REC · podcast_ep12.mp4', vx + (V ? 230 : 220), vy + 44, V ? 22 : 20, { bg: 'rgba(0,0,0,.6)', fg: CR, icon: null });
  text('1:04:12', vx + vw - 30, vy + vh - 28, V ? 30 : 26, { w: 700, fam: 'Mono', al: 'right', col: CR, shadow: 10 });
  g.restore();
  const tx0 = V ? 60 : 160, tx1 = W - tx0, ty = V ? 990 : vy + vh + 56, th = V ? 130 : 90;
  // thumbnail strip of the long video + long waveform
  const n = V ? 8 : 14, cw = (tx1 - tx0) / n;
  g.save(); g.globalAlpha = tlA; rr(tx0, ty, tx1 - tx0, th, 14); g.clip();
  for (let i = 0; i < n; i++) { const im = await seq('podcast', (i * 9) % NFR.podcast); cover(im, tx0 + i * cw, ty, cw - 2, th, {}); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(tx0, ty, tx1 - tx0, th); g.restore();
  const wy = ty + th + (V ? 80 : 50); wave(tx0, wy, tx1 - tx0, V ? 110 : 60, C.PODENV, { col: `rgba(243,240,232,${.35 * tlA})`, bars: V ? 110 : 190 });
  const scan = cl(u / (T.hi - T.clip + .9)), phx = lerp(tx0, tx1, eio(scan));
  if (scan < 1) { g.fillStyle = OR; g.fillRect(phx - 2, ty - 16, 4, th + (V ? 180 : 130)); const sec = Math.floor(scan * 3852); text(`SCANNING  ${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`, W / 2, wy + (V ? 130 : 70), V ? 30 : 24, { w: 700, fam: 'Mono', al: 'center', col: OR, tr: .12, a: tlA }); }
  for (let i = 0; i < HI.length; i++) { const s0 = T.hi + i * BEAT * .5, uu = t - s0; if (uu < 0) continue; const [p, sc] = HI[i], hx = tx0 + (tx1 - tx0) * p, hw = (tx1 - tx0) * .07;
    g.save(); g.globalAlpha = tlA; g.fillStyle = 'rgba(255,90,31,.35)'; g.fillRect(hx, ty, hw, th); g.strokeStyle = OR; g.lineWidth = 4; g.strokeRect(hx, ty, hw, th); g.restore();
    if (flyU < 1) pill(String(sc), hx + hw / 2, ty - (V ? 44 : 36), V ? 28 : 24, { k: back(uu / .2), a: 1 - flyU, fam: 'Mono' }); }
  if (u > .2 && t < T.fly + .2) text('VIRALITY SCORE', tx0, ty - (V ? 96 : 76), V ? 24 : 20, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.55)', tr: .16, a: sm((t - T.hi) / .2) * (1 - flyU) });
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
const RAILSRC = [['raw', 'graded', 'raw', 'graded', 'raw'], ['graded', 'graded', 'graded', 'graded', 'graded'], ['graded', 'graded', 'graded', 'graded', 'graded'], ['skate', 'podcast', 'paint', 'skate', 'paint']];
async function rail(t, cat, k, y) {                                                                 // 9:16 lower third: the options of the current tool, the active one lit
  const n = 5, tw0 = 178, gap = 18, x0 = (W - (n * tw0 + (n - 1) * gap)) / 2, th = 178;
  text(['CAPTION STYLES', 'MOTION PRESETS', 'BRAND KITS', 'EXPORTS'][cat], x0, y - 22, 22, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.55)', tr: .16 });
  for (let i = 0; i < n; i++) {
    const on = i === k % n, x = x0 + i * (tw0 + gap), kk = on ? 1.06 : 1, src = RAILSRC[cat][i], im = await seq(src, (i * 17 + t * 30) % NFR[src]);
    g.save(); g.translate(x + tw0 / 2, y + th / 2); g.scale(kk, kk); g.translate(-tw0 / 2, -th / 2);
    panel(0, 0, tw0, th, 18, { fill: '#000', stroke: on ? OR : 'rgba(243,240,232,.16)', glow: on ? .6 : 0 }); cover(im, 0, 0, tw0, th, { r: 18, a: on ? 1 : .45 });
    if (cat === 2) { const cols = PAL[i % 4][1]; g.save(); rr(0, 0, tw0, th, 18); g.clip(); g.globalCompositeOperation = 'color'; g.fillStyle = cols[0]; g.globalAlpha = .5; g.fillRect(0, 0, tw0, th); g.restore(); }
    if (cat === 3) { const asp = [[9, 16], [16, 9], [1, 1], [4, 5], [16, 9]][i], bw = asp[0] > asp[1] ? 120 : 120 * asp[0] / asp[1], bh = asp[0] > asp[1] ? 120 * asp[1] / asp[0] : 120; g.strokeStyle = on ? OR : CR; g.lineWidth = 4; g.strokeRect(tw0 / 2 - bw / 2, th / 2 - bh / 2 - 8, bw, bh); }
    if (cat === 0) { g.save(); rr(0, 0, tw0, th, 18); g.clip(); capWord(FS[i][3] ? 'CLIENTS' : 'clients', tw0 / 2, th - 62, 30, i, true, 1, on ? 1 : .6); g.restore(); }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, th - 44, tw0, 44); text(RAIL[cat][i], tw0 / 2, th - 14, 20, { w: 700, fam: 'Mono', al: 'center', col: on ? OR : CR, tr: .06 }); g.restore();
  }
}
// the Blender mark layer (7 tiles -> Era mark -> turntable): film frames 1212..1530
const MARK0 = 1212, MARK1 = 1530;
async function markLayer(t, cx, cy, size, a = 1) { const f = Math.floor(t * 30); if (f < MARK0 || a <= 0) return; const im = await R3('mark', Math.min(MARK1, f)); g.save(); g.globalAlpha *= a; g.drawImage(im, cx - size / 2, cy - size / 2, size, size); g.restore(); }
const M7 = () => V ? [W / 2, 860, 1240] : [W / 2, 470, 1080];          // where the mark sits for 7/7 (cx, cy, size)
const MEND = () => V ? [W / 2, 410, 760] : [500, 400, 940];           // where it sits on the end card
async function sRest(t) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H); bg(t, .4);
  const M = C.MARK, cat = t < M.motion ? 0 : t < M.brand ? 1 : t < M.format ? 2 : 3, starts = [T.rest, M.motion, M.brand, M.format], k = Math.floor((t - starts[cat]) / (BEAT * .5)), cu = t - (starts[cat] + k * BEAT * .5);
  const label = ['CAPTIONS', 'MOTION', 'BRAND', 'EVERY FORMAT'][cat];
  const fw = V ? 960 : 1180, fh = fw * 9 / 16, fx = (W - fw) / 2, fy = V ? 600 : 172;
  const kick = 1 + .06 * (1 - eo(cu / .2));
  if (cat === 0) { const s = ['raw', 'graded', 'raw', 'graded', 'raw'][k % 5], f0 = [10, 0, 45, 20, 70][k % 5], im = await seq(s, f0 + cu * 30 * .6);
    g.save(); g.translate(W / 2, fy + fh / 2); g.scale(kick, kick); panel(-fw / 2, -fh / 2, fw, fh, 26); cover(im, -fw / 2, -fh / 2, fw, fh, { r: 26 });
    if (s === 'raw') { g.save(); rr(-fw / 2, -fh / 2, fw, fh, 26); g.clip(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,120,40,.5)'; g.fillRect(-fw / 2, -fh / 2, fw, fh); g.restore(); }
    subtitle(t, T.rest, -fw / 2, -fh / 2, fw, fh, k % 5, 1, 26); g.restore();
    if (!V) pill(RAIL[0][k % 5], W / 2, fy + fh + 46, 26, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back(cu / .2) }); }
  if (cat === 1) { const im = await seq('graded', (t * 30) % NFR.graded);
    g.save(); g.translate(W / 2, fy + fh / 2); g.scale(kick, kick); panel(-fw / 2, -fh / 2, fw, fh, 26); cover(im, -fw / 2, -fh / 2, fw, fh, { r: 26 });
    g.beginPath(); g.roundRect(-fw / 2, -fh / 2, fw, fh, 26); g.clip(); const mu = cl((t - M.motion) / (M.brand - M.motion));
    if (k % 2 === 0) { const bw = fw * .032; g.fillStyle = 'rgba(0,0,0,.35)'; rr(fw * .22, fh * .02, fw * .26, fh * .44, 14); g.fill();
      for (let i = 0; i < 5; i++) { const hh = fh * .34 * eo(cl(cu / .25 - i * .12)) * (.35 + .65 * hash(i + 3)); g.fillStyle = i === 3 ? OR : 'rgba(243,240,232,.92)'; rr(fw * .25 + i * bw * 1.5, fh * .42 - hh, bw, hh, 5); g.fill(); } }
    else { const lt = eo(cu / .25); g.fillStyle = OR; rr(-fw / 2 + 36, fh / 2 - 120, (fw * .5) * lt, 84, 14); g.fill(); text('Lower third · auto', -fw / 2 + 64, fh / 2 - 66, V ? 38 : 42, { w: 800, a: lt }); }
    const ox = fw * .37, oy = -fh * .29; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(ox, oy, 70, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) { const a = (t * 2.4 + i * 2.1), r = 38 + 16 * i; g.strokeStyle = i === 1 ? CR : OR; g.lineWidth = 5; g.beginPath(); g.arc(ox, oy, r, a, a + 1.6 * mu + .8); g.stroke(); }
    text(`+${Math.round(40 + 208 * mu)}%`, ox, oy + 10, 28, { w: 800, fam: 'Mono', al: 'center', col: '#fff' });
    g.restore(); }
  if (cat === 2) { const [nm, cols] = PAL[k % PAL.length], im = await seq('graded', 10 + (t * 30) % 25);
    g.save(); g.translate(W / 2, fy + fh / 2); g.scale(kick, kick); panel(-fw / 2, -fh / 2, fw, fh, 26); cover(im, -fw / 2, -fh / 2, fw, fh, { r: 26 });
    g.beginPath(); g.roundRect(-fw / 2, -fh / 2, fw, fh, 26); g.clip(); g.globalCompositeOperation = 'color'; g.fillStyle = cols[0]; g.globalAlpha = .45; g.fillRect(-fw / 2, -fh / 2, fw, fh); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = cols[0]; rr(-fw / 2 + 40, fh / 2 - 150, fw * .5, 90, 14); g.fill(); text('YOUR BRAND', -fw / 2 + 70, fh / 2 - 90, V ? 44 : 48, { w: 800, fam: 'Brico', col: cols[2] }); g.restore();
    if (!V) { const swy = fy + fh + 36, swx = W / 2 - 260; for (let i = 0; i < 3; i++) { const sx = swx + i * 90; g.fillStyle = cols[i]; g.beginPath(); g.arc(sx, swy, 28 * back(cl(cu / .2 - i * .1)), 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; g.stroke(); }
      text(nm, W / 2 + 20, swy + 10, 28, { w: 700, fam: 'Mono', col: CR, tr: .14 }); } }
  if (cat === 3) { const asp = [[9, 16], [16, 9], [1, 1], [4, 5]][k % 4], pa = [[9, 16], [16, 9], [1, 1], [4, 5]][(k + 3) % 4], mu = eio(cu / .25), ar = lerp(pa[0] / pa[1], asp[0] / asp[1], mu);
    const maxh = V ? 760 : 640, maxw = V ? 960 : 1180; let fh2 = maxh, fw2 = fh2 * ar; if (fw2 > maxw) { fw2 = maxw; fh2 = fw2 / ar; }
    const cy = V ? 980 : 505, src = ar < .9 ? 'skate' : ar > 1.2 ? 'podcast' : 'paint', im = await seq(src, ((t - M.format) * 30 + 20) % NFR[src]);
    panel(W / 2 - fw2 / 2, cy - fh2 / 2, fw2, fh2, 26, { glow: .5 }); cover(im, W / 2 - fw2 / 2, cy - fh2 / 2, fw2, fh2, { r: 26 });
    pill(`${asp[0]}:${asp[1]}`, W / 2, cy - fh2 / 2 + 60, V ? 34 : 32, { k: back(cu / .2) });
  }
  if (cat < 3) brackets(fx, fy, fw, fh, 1 - eo(cu / .2), sm((t - T.rest) / .2));
  if (V) await rail(t, cat, k, 1610);
  slam(label, W / 2, V ? 470 : 110, V ? 96 : 84, t - starts[cat], { col: CR });
  // 7/7: seven tiles fly in (Blender) and slam into the Era mark on the beat
  const [mx, my, ms] = M7(), tf = Math.floor(t * 30);
  if (tf >= MARK0) { const dim = .75 * sm((t - MARK0 / 30) / .5); g.fillStyle = `rgba(6,5,4,${dim})`; g.fillRect(0, 0, W, H); }
  const au = t - T.all;
  if (au > 0) { g.fillStyle = NB; g.fillRect(0, 0, W, H); const rg = g.createRadialGradient(mx, my, 0, mx, my, Math.max(W, H) * (.35 + .5 * eo(au / .6))); rg.addColorStop(0, `rgba(255,90,31,${.55 * (1 - .5 * eo(au / .9))})`); rg.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2; i++) ripple(mx, my, (au - i * .12) / .7, OR, Math.max(W, H) * .6); }
  if (tf >= MARK0) await markLayer(t, mx, my, ms * (1 + .04 * eo(cl(au / .9))));
  if (au > 0) { g.fillStyle = `rgba(255,236,220,${.55 * (1 - cl(au / .09))})`; g.fillRect(0, 0, W, H); const sz = V ? 118 : 120;
    if (V) { slam('ALL TOOLS', W / 2, 330, sz, au, { col: '#fff' }); slam('UNLOCKED', W / 2, 1420, sz, au - .1, { col: OR }); }
    else { slam('ALL TOOLS UNLOCKED', W / 2, 935, sz * .82, au, { col: '#fff' }); } }
}
// -- end card ------------------------------------------------------------------------------------------
const END_HITS = [44.7, 45.95, 47.3, 48.45, 49.5, 50.5];                                                       // small card/URL punches between the 3D light sweeps
async function sEnd(t) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H); bg(t, 1); const u = t - T.end, M = C.MARK;
  const mv = eio(u / .7), [ax, ay, as] = M7(), [bx_, by_, bs] = MEND(), mx = lerp(ax, bx_, mv), my = lerp(ay, by_, mv), ms = lerp(as, bs, mv);
  const gl = g.createRadialGradient(mx, my, 0, mx, my, ms * .7); gl.addColorStop(0, `rgba(255,90,31,${.22 + .06 * Math.sin(t * 2)})`); gl.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  await markLayer(t, mx, my, ms);
  const hit = END_HITS.reduce((q, h) => q + pulse(t, h, .45), 0);
  // brand block: wordmark + the promise
  const wa = sm((u - .35) / .3), tcx = V ? W / 2 : bx_;
  wordmark(tcx - (V ? 105 : 92), 820, V ? 104 : 92, wa);
  text('One prompt. Every tool.', tcx, V ? 902 : 885, V ? 44 : 38, { w: 600, al: 'center', col: 'rgba(243,240,232,.82)', a: sm((u - .5) / .3) });
  const cardIn = eio((t - M.spots + .15) / .5);
  if (cardIn > 0) {
    const cw = V ? 960 : 860, ch = V ? 480 : 480, cx = V ? 60 : 980, cyT = V ? 985 : 150, cy = lerp(H + 40, cyT, cardIn), pk = 1 + (V ? .02 : .04) * hit;
    g.save(); g.translate(cx + cw / 2, cy + ch / 2); g.scale(pk, pk); g.translate(-(cx + cw / 2), -(cy + ch / 2));
    panel(cx, cy, cw, ch, 34, { fill: 'rgba(22,20,18,.96)', glow: .3 + .15 * Math.sin(t * 2.5) + .4 * hit });
    g.fillStyle = OR; rr(cx + 56, cy - 3, 140, 6, 3); g.fill();
    const live = .5 + .5 * Math.sin(t * 6); g.fillStyle = OR; g.globalAlpha = .4 + .6 * live; g.beginPath(); g.arc(cx + 66, cy + 64, 10, 0, 7); g.fill(); g.globalAlpha = 1;
    text('FOUNDING SPOTS OPEN', cx + 90, cy + 74, V ? 30 : 26, { w: 700, fam: 'Mono', col: OR, tr: .14 });
    text('Join the waitlist', cx + 56, cy + (V ? 168 : 160), V ? 92 : 80, { w: 800, fam: 'Brico', tr: -.02 });
    text('Early access + 20% off at launch.', cx + 58, cy + (V ? 228 : 214), V ? 40 : 34, { w: 500, col: 'rgba(243,240,232,.75)' });
    g.fillStyle = 'rgba(243,240,232,.1)'; g.fillRect(cx + 56, cy + (V ? 266 : 250), cw - 112, 2);
    // the link, as the button
    const bwid = cw - 112, bh = V ? 116 : 104, bx = cx + 56, by = cy + ch - 52 - bh, bp = pulse(t, M.join, .45) + hit * .5, url = 'waitlist.eraai.live', us = fit(url, V ? 60 : 52, bwid - 190, 800, 'Mono');
    g.save(); g.translate(bx + bwid / 2, by + bh / 2); g.scale(1 + .04 * bp, 1 + .04 * bp); rr(-bwid / 2, -bh / 2, bwid, bh, bh / 2); g.fillStyle = OR; g.shadowColor = OR; g.shadowBlur = 30 + 40 * bp; g.fill(); g.shadowBlur = 0;
    text(url, -bwid / 2 + 52, us * .36, us, { w: 800, fam: 'Mono', col: '#fff' });
    const ax_ = bwid / 2 - bh / 2 - 6; g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(ax_, 0, bh * .36, 0, 7); g.fill();
    const nud = 5 * Math.sin(t * 7); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(ax_ - 16 + nud, 0); g.lineTo(ax_ + 14 + nud, 0); g.moveTo(ax_ + 2 + nud, -12); g.lineTo(ax_ + 14 + nud, 0); g.lineTo(ax_ + 2 + nud, 12); g.stroke();
    g.restore(); ripple(bx + bwid / 2, by + bh / 2, (t - M.join) / .5, '#fff', 260);
    const sh = ((t - M.spots) % 1.9) / 1.9; g.save(); rr(cx, cy, cw, ch, 34); g.clip(); const sx = lerp(cx - 400, cx + cw + 400, sh), lg = g.createLinearGradient(sx - 260, cy, sx + 260, cy + ch * .3); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,180,140,.10)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(cx, cy, cw, ch); g.restore();
    g.restore();
    // every tool, an aligned 4 x 2 grid that pops in on the half-beat, one chip lit at a time
    const TOOLS7 = ['AI IMAGE', 'AI VIDEO', 'AI EDITING', 'VOICE CLONE', 'DUBBING', 'CLIPPING', 'CAPTIONS', 'EVERY FORMAT'];
    const gx = cx, gw = cw, gy = V ? 1500 : 672, chh = V ? 72 : 64, gap = 14, cwd = (gw - gap * 3) / 4, lit = Math.floor((t - M.spots) / BEAT) % 8;
    for (let i = 0; i < 8; i++) { const ui = t - (M.spots + .45 + i * BEAT * .5); if (ui < 0) continue; const r = i >> 2, c = i % 4, x = gx + c * (cwd + gap), y = gy + r * (chh + gap), on = i === lit && t > M.spots + .45 + 8 * BEAT * .5, k = back(ui / .25);
      g.save(); g.translate(x + cwd / 2, y + chh / 2); g.scale(k, k); rr(-cwd / 2, -chh / 2, cwd, chh, chh / 2); g.fillStyle = on ? 'rgba(255,90,31,.22)' : 'rgba(255,90,31,.07)'; g.fill(); g.strokeStyle = on ? OR : 'rgba(255,90,31,.45)'; g.lineWidth = 2; g.stroke();
        const fs = Math.min(V ? 24 : 20, fit(TOOLS7[i], V ? 24 : 20, cwd - 64, 700, 'Mono', .06)), tw_ = tw(TOOLS7[i], fs, 700, 'Mono', .06), x0 = -(tw_ + 30) / 2;
        g.fillStyle = OR; g.beginPath(); g.arc(x0 + 9, 0, 11, 0, 7); g.fill(); check(x0 + 9, 1, 8, 1, '#fff', 3);
        text(TOOLS7[i], x0 + 30, fs * .36, fs, { w: 700, fam: 'Mono', col: on ? '#fff' : CR, tr: .06 }); g.restore(); }
  }
  text('Demo of Era AI tools. Early access, not yet launched.', W / 2, H - (V ? 16 : 14), V ? 22 : 16, { w: 500, al: 'center', col: 'rgba(243,240,232,.4)', a: sm((t - M.spots) / .4) });
}
// ---------- frame ----------
async function render(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (t < T.smash) await sHook(t); else if (t < T.rew) await sSmash(t); else if (t < T.img) await sRewind(t); else if (t < T.anim) await sImage(t); else if (t < T.edit) await sVideo(t);
  else if (t < T.voice) await sEdit(t); else if (t < T.dub) await sVoice(t); else if (t < T.clip) await sDub(t); else if (t < T.rest) await sClip(t); else if (t < T.end) await sRest(t); else await sEnd(t);
  if (t > .1) wordmark(V ? 56 : 64, V ? 240 : 96, V ? 46 : 40, (t < T.smash ? 0 : .85) * (t > T.end - .1 ? 0 : 1));
  await locks(t); hud(t); captions(t);
  // grain
  g.save(); g.globalAlpha = .045; g.globalCompositeOperation = 'overlay'; const gi = grain[Math.floor(t * 30) % 3], ox = Math.floor(hash(t * 7) * 512), oy = Math.floor(hash(t * 13) * 512);
  g.fillStyle = g.createPattern(gi, 'repeat'); g.translate(-ox, -oy); g.fillRect(ox, oy, W, H); g.restore();
  if (t > C.D - .5) { g.fillStyle = `rgba(0,0,0,${0})`; }
}
window.boot = boot;
window.frame = async (t, q = .92) => { await render(t); return cv.toDataURL('image/jpeg', q); };
