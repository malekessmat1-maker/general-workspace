// [VIEWER THINKING]: a cinema frame (2.39:1 picture, black bars) whose subtitle track transcribes the viewer's mind instead of the speaker.
// Part 1: POWER's raw clip, flat and uncut, while the captions drift away. Part 2: the same footage as edited by POWER, captions landing on the cuts.
// Every frame is a pure function of film time t (seconds). 2D canvas only.
const W = 1920, H = 1080, PY = 84, PH_ = 804, SUBY = 986;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const YEL = '#FFD84A', WHT = '#F3F1EA';
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let C, out, g, pic, pg, grain, B, cache = new Map();
const img = (seq, i) => { const k = seq + i; let p = cache.get(k); if (!p) { p = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = `frames/${seq}/${String(i).padStart(4, '0')}.jpg`; }); cache.set(k, p); if (cache.size > 80) cache.delete(cache.keys().next().value); } return p; };
async function boot() {
  C = await (await fetch('cues.json')).json(); for (const w of [500, 600, 700]) await document.fonts.load(`${w} 40px Mont`); await document.fonts.load('italic 600 40px Mont');
  out = document.getElementById('c'); g = out.getContext('2d'); pic = cv(W, PH_); pg = pic.getContext('2d'); B = k => C.T2 + k * C.BEAT;
  grain = cv(512, 512); const gg = grain.getContext('2d'), id = gg.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + (hash(i * .37) - .5) * 150; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } gg.putImageData(id, 0, 0);
}
// ---------- the subtitle track ----------
function sub(s, y, size, col, a = 1, pop = 0, weight = 600) {
  g.save(); g.translate(W / 2, y); const k = 1 + .05 * pop; g.scale(k, k); g.globalAlpha = a; g.font = `${weight} ${size}px Mont`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = size * .18; g.shadowOffsetY = size * .05; g.strokeStyle = '#000'; g.lineWidth = size * .16; g.strokeText(s, 0, 0); g.shadowColor = 'transparent'; g.fillStyle = col; g.fillText(s, 0, 0); g.restore();
}
function caption(t) {                                      // -> {s, age, col}
  if (t < C.TT) { let c = null; for (const [a, s] of C.P1) if (t >= a) c = { s, age: t - a, col: WHT }; return c; }
  if (t < C.T2) { const s = '[same footage. now edited by POWER.]', q = t - C.TT - .12, n = Math.floor(cl(q / 1.0) * s.length); return n > 0 ? { s: s.slice(0, n) + (n < s.length ? '' : ''), full: s, typed: n, age: 9, col: WHT } : null; }
  if (t < C.TC) { let c = null; for (const [k, s] of C.P2) if (t >= B(k)) c = { s, age: t - B(k), col: YEL }; return c; }
  return null;
}
// ---------- the picture ----------
function shotAt(t) {                                       // part 2: which shot, which frame, how long into it
  const k = (t - C.T2) / C.BEAT; if (k >= 13 && k < 14) { const u = 13 - (k - 13) * 3, dk = u - 10, f = Math.round(dk * C.BEAT * 30 * .52); return { seq: 'D', i: cl(f, 0, C.N.D - 1), since: 1, rew: k - 13 }; }
  let c = C.CUTS[0]; for (const x of C.CUTS) if (k >= x[0]) c = x;
  return { seq: c[1], i: cl(Math.floor((k - c[0]) * C.BEAT * 30 * c[2]), 0, C.N[c[1]] - 1), since: (k - c[0]) * C.BEAT, k0: c[0] };
}
async function picture(t) {                                // draws the 2.39:1 picture into `pic`; returns vertical offset (the swipe)
  pg.setTransform(1, 0, 0, 1, 0, 0); pg.filter = 'none'; pg.globalAlpha = 1; pg.globalCompositeOperation = 'source-over'; pg.fillStyle = '#0d0d0e'; pg.fillRect(0, 0, W, PH_);
  if (t < C.SWIPE + .34) {
    const im = await img('raw', cl(Math.round(t * 30), 0, C.N.raw - 1)), u = cl((t - C.SWIPE) / .3), off = -(PH_ + 40) * u * u * (3 - 2 * u) * (.4 + .6 * u);
    pg.filter = 'saturate(.78) contrast(.93) brightness(.96)'; const n = u > 0 ? 5 : 1;
    for (let j = 0; j < n; j++) { pg.globalAlpha = 1 / (j + 1); const uu = cl(u - j * .03), o2 = -(PH_ + 40) * uu * uu * (3 - 2 * uu) * (.4 + .6 * uu); pg.drawImage(im, 0, o2); } pg.globalAlpha = 1; pg.filter = 'none';
    if (t < .5) { pg.fillStyle = `rgba(0,0,0,${1 - t / .5})`; pg.fillRect(0, 0, W, PH_); }
  } else if (t < C.TT + 1.15) { /* the empty frame */ }
  else if (t < C.T2) {                                     // slate: film leader with the mark
    const q = t - (C.TT + 1.15), a = cl(q / .08); pg.fillStyle = '#131314'; pg.fillRect(0, 0, W, PH_); pg.save(); pg.globalAlpha = a; pg.translate(W / 2, PH_ / 2);
    pg.strokeStyle = 'rgba(243,241,234,.5)'; pg.lineWidth = 3; pg.beginPath(); pg.arc(0, 0, 300, 0, 7); pg.stroke(); pg.beginPath(); pg.arc(0, 0, 262, 0, 7); pg.stroke(); pg.beginPath(); pg.moveTo(-W, 0); pg.lineTo(W, 0); pg.moveTo(0, -PH_); pg.lineTo(0, PH_); pg.stroke();
    const sw = cl(q / (C.T2 - C.TT - 1.2)); pg.fillStyle = 'rgba(243,241,234,.13)'; pg.beginPath(); pg.moveTo(0, 0); pg.arc(0, 0, 300, -Math.PI / 2, -Math.PI / 2 + sw * 2 * Math.PI); pg.fill();
    const s = 250 * (1 + .12 * Math.exp(-q * 12)); pg.save(); pg.translate(-s / 2, -s / 2); pg.scale(s / 100, s / 100); pg.fillStyle = '#F3F1EA'; pg.fill(PM, 'evenodd'); pg.fillStyle = '#E31737'; pg.beginPath(); pg.arc(82, 82, 9, 0, 7); pg.fill(); pg.restore();
    pg.font = '600 44px Mont'; pg.fillStyle = 'rgba(243,241,234,.8)'; pg.textBaseline = 'middle'; pg.textAlign = 'left'; pg.letterSpacing = '8px'; pg.fillText('TAKE 2', -820, -300); pg.textAlign = 'right'; pg.fillText('EDIT: POWER', 820, -300); pg.letterSpacing = '0px'; pg.restore();
    if (q < .07) { pg.fillStyle = 'rgba(255,240,215,.55)'; pg.fillRect(0, 0, W, PH_); }
  } else if (t < C.TC) {
    const s = shotAt(t), im = await img(s.seq, s.i), k = (t - C.T2) / C.BEAT;
    let z = 1.035 + .07 * Math.exp(-s.since * 9) + .012 * s.since; if (s.seq === 'C') z = 1.02 + .13 * sm(s.since / 1.6); if (s.rew != null) z = 1.06;
    const bp = ((k % 1) + 1) % 1; z += .008 * Math.exp(-bp * 7);
    pg.save(); pg.translate(W / 2, PH_ / 2); pg.scale(z, z); pg.filter = 'contrast(1.1) saturate(1.22) brightness(1.03)'; pg.drawImage(im, -W / 2, -PH_ / 2); pg.filter = 'none'; pg.restore();
    if (s.rew != null) {                                   // rewind: tearing bands and a transport mark
      for (let j = 0; j < 7; j++) { const y = ((hash(j * 3.3) + s.rew * (1.5 + hash(j))) % 1) * PH_, h = 8 + 40 * hash(j + 9), dx = (hash(j + Math.floor(t * 30) * .7) - .5) * 160; pg.drawImage(pic, 0, y, W, h, dx, y, W, h); pg.fillStyle = 'rgba(255,255,255,.07)'; pg.fillRect(0, y, W, 2); }
      pg.fillStyle = 'rgba(243,241,234,.92)'; for (let j = 0; j < 2; j++) { pg.beginPath(); const x = W - 230 + j * 64; pg.moveTo(x + 56, 70); pg.lineTo(x, 110); pg.lineTo(x + 56, 150); pg.fill(); }
    } else if (s.since < .07 && k > .5) { pg.globalCompositeOperation = 'lighter'; pg.fillStyle = `rgba(255,190,120,${.34 * (1 - s.since / .07)})`; pg.fillRect(0, 0, W, PH_); pg.globalCompositeOperation = 'source-over'; }
    if (t - C.T2 < .1) { pg.globalCompositeOperation = 'lighter'; pg.fillStyle = `rgba(255,236,210,${.5 * (1 - (t - C.T2) / .1)})`; pg.fillRect(0, 0, W, PH_); pg.globalCompositeOperation = 'source-over'; }
  } else { pg.fillStyle = '#000'; pg.fillRect(0, 0, W, PH_); }
  // projector vignette inside the gate
  const vg = pg.createRadialGradient(W / 2, PH_ / 2, PH_ * .55, W / 2, PH_ / 2, W * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)'); pg.fillStyle = vg; pg.fillRect(0, 0, W, PH_);
}
function ccLabel(t) {
  let att = t < 2 ? 1 : t < C.SWIPE ? 1 - sm((t - 2) / (C.SWIPE - 2.4)) : t < C.T2 ? 0 : 1; const k = (t - C.T2) / C.BEAT, pulse = t >= C.T2 ? Math.exp(-(((k % 1) + 1) % 1) * 5) : 0;
  g.font = '600 44px Mont'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = 'rgba(243,241,234,.86)'; g.letterSpacing = '3px'; g.fillText('CC: VIEWER', 56, 44); const w = g.measureText('CC: VIEWER').width; g.letterSpacing = '0px';
  const x = 56 + w + 34, y = 43, r = 12 + 2.5 * pulse; g.save(); if (att > .5) { g.shadowColor = 'rgba(70,230,120,.9)'; g.shadowBlur = 14 + 18 * pulse; }
  g.fillStyle = `rgb(${lerp(88, 60, att)},${lerp(88, 226, att)},${lerp(92, 116, att)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
}
async function frame(t, q) {
  const n = Math.round(t * 30); await picture(t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const close = t >= C.TC, wx = close ? 0 : 1.3 * Math.sin(t * 2.3) + .9 * (hash(n) - .5), wy = close ? 0 : 1.1 * Math.sin(t * 1.7 + 1) + .9 * (hash(n + .4) - .5);       // gate weave
  if (!close) { g.save(); g.beginPath(); g.roundRect(wx, PY + wy, W, PH_, 10); g.clip(); g.drawImage(pic, wx, PY + wy); g.restore(); }
  // subtitles
  const c = caption(t);
  if (c) { const a = cl(c.age / .06), pop = c.col === YEL ? Math.exp(-c.age * 16) : 0; if (c.full) { g.font = '600 56px Mont'; const fw = g.measureText(c.full).width, pw = g.measureText(c.s).width; g.save(); g.translate(-(fw - pw) / 2, 0); sub(c.s, SUBY, 56, c.col); g.restore(); if (c.typed < c.full.length || Math.floor(t * 3) % 2) { g.fillStyle = WHT; g.fillRect(W / 2 - fw / 2 + pw + 6, SUBY - 28, 4, 56); } } else sub(c.s, SUBY, 56, c.col, a, pop); }
  if (close) {
    const k = (t - C.TC) / C.BEAT;
    if (k < 3) sub('[it was us]', 540, 78, WHT, cl((t - C.TC - .1) / .08) * (1 - cl((k - 2.8) / .2)));
    if (k >= 3) { const q = t - (C.TC + 3 * C.BEAT), s = 170 * (1 + .18 * Math.exp(-q * 11)); g.save(); g.globalAlpha = cl(q / .06); g.translate(W / 2 - s / 2, 330 - s / 2); g.scale(s / 100, s / 100); g.fillStyle = '#F3F1EA'; g.fill(PM, 'evenodd'); g.fillStyle = '#E31737'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); }
    if (k >= 4) { const q = t - (C.TC + 4 * C.BEAT); sub('[powerstudios.online]', 560, 118, WHT, cl(q / .06), Math.exp(-q * 14), 700); }
    if (k >= 6) { const q = t - (C.TC + 6 * C.BEAT); sub('[first edit in 24 hours]', 690, 52, 'rgba(243,241,234,.86)', cl(q / .08), 0, 500); }
    if (k >= 9) { const q = t - (C.TC + 9 * C.BEAT); sub('[viewer is still here]', SUBY, 56, YEL, cl(q / .06), Math.exp(-q * 14)); }
  }
  ccLabel(t);
  // projector: flicker, grain, the odd speck
  const fl = .035 * (hash(n * 1.3) - .5) + .02 * Math.sin(t * 37); g.fillStyle = fl > 0 ? `rgba(255,250,240,${fl * .6})` : `rgba(0,0,0,${-fl * 1.6})`; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = close ? .10 : .2; const gx = Math.floor(hash(n) * 512), gy = Math.floor(hash(n + .5) * 512); for (let x = -gx; x < W; x += 512) for (let y = -gy; y < H; y += 512) g.drawImage(grain, x, y); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (!close && hash(n * 2.1) > .8) { g.fillStyle = 'rgba(240,235,220,.5)'; g.beginPath(); g.arc(hash(n * 5.1) * W, PY + hash(n * 6.3) * PH_, 1 + 2.2 * hash(n * 7.7), 0, 7); g.fill(); }
  if (!close && hash(n * 3.7) > .93) { g.fillStyle = 'rgba(240,235,220,.16)'; g.fillRect(hash(n * 9.1) * W, PY, 1.5, PH_); }
  if (t > C.D - .35) { g.fillStyle = `rgba(0,0,0,${cl((t - (C.D - .35)) / .3)})`; g.fillRect(0, 0, W, H); }
  return out.toDataURL('image/jpeg', q || .93);
}
window.boot = boot; window.frame = frame;
