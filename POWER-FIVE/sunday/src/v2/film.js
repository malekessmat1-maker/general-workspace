// POWER-FIVE / sunday v2 "TAKE YOUR SUNDAY BACK": real footage, cut on a 60 BPM guitar. Every frame is a pure function of film time. 2D canvas, 1920x1080, 30 fps.
// The picture is footage (prepared and graded by prep.py); this file cuts it, lays the filmstrip and the calendar out, and adds the few overlays: labels, the message bubble, the export bar, the delivered card, subtitles, the end card.
const W = 1920, H = 1080, RED = '#E31737', IV = '#F6EFE2';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = u => { u = cl(u); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let C, out, g, grain = [], cache = new Map(), NFR;
const im = (seq, i) => { i = cl(Math.floor(i), 0, NFR[seq] - 1); const k = seq + i; let p = cache.get(k); if (!p) { p = new Promise((res, rej) => { const m = new Image(); m.onload = () => res(m); m.onerror = rej; m.src = `frames/${seq}/${String(i).padStart(4, '0')}.jpg`; }); cache.set(k, p); if (cache.size > 70) cache.delete(cache.keys().next().value); } return p; };
async function boot() {
  C = await (await fetch('cues.json')).json(); NFR = C.NFR;
  for (const w of [400, 500, 600, 700, 800]) await document.fonts.load(`${w} 30px Mont`);
  out = document.getElementById('c'); g = out.getContext('2d');
  for (let k = 0; k < 4; k++) { const c = cv(512, 512), x = c.getContext('2d'), id = x.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + ((hash(i * .37 + k * 91.7) + hash(i * 1.13 + k * 17.3) + hash(i * 2.71 + k * 5.1)) / 3 - .5) * 360; id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0); grain.push(c); }
}
function txt(s, x, y, size, { w = 600, col = '#fff', a = 1, al = 'left', tr = 0, sh = 0 } = {}) { if (a <= 0) return 0; g.save(); g.globalAlpha *= cl(a); g.font = `${w} ${size}px Mont`; g.letterSpacing = `${size * tr}px`; g.textAlign = al; g.textBaseline = 'alphabetic'; if (sh) { g.shadowColor = `rgba(0,0,0,${sh})`; g.shadowBlur = size * .45; g.shadowOffsetY = size * .05; } g.fillStyle = col; g.fillText(s, x + (al === 'center' ? size * tr / 2 : 0), y); const m = g.measureText(s).width; g.restore(); return m; }
function tw(s, size, w = 600, tr = 0) { g.save(); g.font = `${w} ${size}px Mont`; g.letterSpacing = `${size * tr}px`; const m = g.measureText(s).width; g.restore(); return m; }
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function pmark(x, y, s, col = '#fff', a = 1) { if (a <= 0) return; g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = col; g.fill(PM, 'evenodd'); g.fillStyle = RED; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); }
async function shot(seq, i, { x = 0, y = 0, w = W, h = H, fx = .5, fy = .5, z = 1, a = 1, r = 0, filter = '' } = {}) {       // footage, cover-fitted into a rectangle
  const m = await im(seq, i), s = Math.max(w / m.width, h / m.height) * z, sw = w / s, sh = h / s, sx = cl(m.width * fx - sw / 2, 0, m.width - sw), sy = cl(m.height * fy - sh / 2, 0, m.height - sh);
  g.save(); g.globalAlpha *= a; if (r) { rr(x, y, w, h, r); g.clip(); } if (filter) g.filter = filter; g.imageSmoothingQuality = 'high'; g.drawImage(m, sx, sy, sw, sh, x, y, w, h); g.restore();
}
const LAB = ['breakfast', 'a walk', 'friends', 'a nap', 'sunset'], WARM = ['a1', 'a2', 'a3', 'a4', 'a5'], COLD = ['e1', 'e2', 'e3', 'e4', 'e5'], WFX = [.5, .52, .58, .46, .47], CFX = [.5, .3, .5, .5, .55];
const T = { STRIP: 5, TC: i => 6.6 + i, FACE: 12.6, ONE: 14, GRID: 16, EYE: 19, HAND: 20.5, MAKE: 22, SEND: 25, LID: 26.2, BACK: 27, R: [27, 28.3, 29.55, 30.8], CARD: 28.5, END: 32 };
function scrim(y0, a) { const q = g.createLinearGradient(0, y0, 0, H); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = q; g.fillRect(0, y0, W, H - y0); }
async function sWarm(t) {                                             // "This is your Sunday."
  const i = Math.min(4, Math.floor(t)), u = t - i; await shot(WARM[i], u * 30, { z: 1.0 + .035 * u });
  const q = g.createLinearGradient(0, 0, 0, 330); q.addColorStop(0, 'rgba(0,0,0,.42)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 330);
  const a = sm(u / .2), yy = 150 + (1 - eo(u / .35)) * 14; g.fillStyle = '#FFD27A'; g.globalAlpha = a; g.fillRect(96, yy - 62, 6, 70); g.globalAlpha = 1; txt(LAB[i], 124, yy, 72, { w: 600, a, sh: .5 });
}
const SX = i => 40 + i * 372, SY = 110, SW = 352, SH = 700;
async function sStrip(t) {                                            // the same five, and what editing does to them
  const cold = sm((t - 6.4) / 5); g.fillStyle = `rgb(${lerp(26, 9, cold) | 0},${lerp(19, 12, cold) | 0},${lerp(15, 20, cold) | 0})`; g.fillRect(0, 0, W, H);
  const gl = g.createRadialGradient(960, 460, 0, 960, 460, 1100); gl.addColorStop(0, `rgba(${lerp(120, 40, cold) | 0},${lerp(80, 60, cold) | 0},${lerp(40, 110, cold) | 0},.28)`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) {
    const b = cl((t - T.STRIP - i * .09) / .45), tc = T.TC(i), p = eio((t - tc) / .32), x = SX(i), y = SY + (1 - eo(b)) * 46, pre = sm((t - tc + .45) / .45); if (b <= 0) continue;
    g.save(); g.globalAlpha = sm(b * 1.5); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.shadowOffsetY = 18; rr(x, y, SW, SH, 22); g.fillStyle = '#000'; g.fill(); g.restore();
    g.save(); g.globalAlpha = sm(b * 1.5); rr(x, y, SW, SH, 22); g.clip();
    if (p < 1) await shot(WARM[i], (t - T.STRIP + 1) * 30, { x, y, w: SW, h: SH, fx: WFX[i], filter: pre > 0 ? `saturate(${1 - .8 * pre}) brightness(${1 - .25 * pre})` : '' });
    if (p > 0) { g.save(); g.beginPath(); g.rect(x, y, SW, SH * p); g.clip(); await shot(COLD[i], Math.max(0, t - tc) * 30, { x, y, w: SW, h: SH, fx: CFX[i], z: 1 + .03 * (t - tc) }); g.restore(); if (p < 1) { g.fillStyle = 'rgba(190,220,255,.95)'; g.fillRect(x, y + SH * p - 2, SW, 4); } }
    g.restore();
    g.save(); g.globalAlpha = sm(b * 1.5); rr(x + .75, y + .75, SW - 1.5, SH - 1.5, 22); g.strokeStyle = p > .5 ? 'rgba(170,200,255,.35)' : 'rgba(255,230,190,.3)'; g.lineWidth = 1.5; g.stroke(); g.restore();
    const wl = 1 - sm((p - .4) / .2); txt(LAB[i], x + SW / 2, 884, 48, { w: 600, col: IV, a: sm(b * 1.5) * wl, al: 'center' }); txt('editing', x + SW / 2, 884, 48, { w: 600, col: '#A9C4F2', a: 1 - wl, al: 'center' });
  }
  const bu = t - (T.TC(2) + .3); if (bu > 0) { const a = sm(bu / .15) * (1 - sm((bu - 2.1) / .4)), k = back(cl(bu / .35)), s = 'can’t, editing', w = tw(s, 50, 600) + 76, cx = SX(2) + SW / 2, cy = 232 - eo(bu / 2.6) * 26; g.save(); g.globalAlpha = a; g.translate(cx, cy); g.scale(k, k); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.shadowOffsetY = 10; rr(-w / 2, -50, w, 96, 48); g.fillStyle = '#3468E8'; g.fill(); g.shadowColor = 'transparent'; g.beginPath(); g.moveTo(w / 2 - 70, 40); g.lineTo(w / 2 - 40, 78); g.lineTo(w / 2 - 28, 36); g.fill(); txt(s, 0, 16, 50, { w: 600, al: 'center' }); g.restore(); }
  const xu = t - 11.15; if (xu > 0) { const a = sm(xu / .25), pct = Math.min(99, Math.floor(58 + xu * 62)), x = 560, y = 700; g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; rr(x, y, 800, 132, 26); g.fillStyle = 'rgba(12,16,26,.94)'; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(140,180,255,.6)'; g.lineWidth = 2; g.stroke(); txt('Exporting... ' + pct + '%', x + 44, y + 68, 50, { w: 600, col: '#EAF1FF' }); rr(x + 44, y + 92, 712, 12, 6); g.fillStyle = '#26324C'; g.fill(); rr(x + 44, y + 92, 712 * pct / 100, 12, 6); g.fillStyle = '#7FB2F5'; g.fill(); g.restore(); }
}
async function sFace(t) { const u = t - T.FACE; await shot('e5', (t - T.TC(4)) * 30, { z: 1.02 + .075 * u, fy: .44 }); }
async function sOne(t) {                                              // "For one video.": POWER's edit, small and alone in the dark
  const u = t - T.ONE; g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H); const k = lerp(1.1, 1, eo(u / 2)), w = 560 * k, h = 315 * k, x = 960 - w / 2, y = 470 - h / 2, a = sm(u / .25);
  const gl = g.createRadialGradient(960, 470, 0, 960, 470, 700); gl.addColorStop(0, `rgba(120,150,220,${.22 * a})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(140,170,255,.5)'; g.shadowBlur = 60; rr(x, y, w, h, 14); g.fillStyle = '#000'; g.fill(); g.restore();
  if (u < 1.25) await shot('lcF', 14 + u * 30, { x, y, w, h, r: 14, a }); else await shot('lcP', (u - 1.25) * 30, { x, y, w, h, r: 14, a });
  g.fillStyle = `rgba(255,255,255,${.25 * a})`; g.fillRect(x, y + h + 18, w, 4); g.fillStyle = RED; g.globalAlpha = a; g.fillRect(x, y + h + 18, w * cl(u / 2), 4); g.globalAlpha = 1;
}
async function sGrid(t) {                                             // "And next week, you do it again."
  const u = t - T.GRID; g.fillStyle = '#070a12'; g.fillRect(0, 0, W, H); const cw = 296, ch = 166, gp = 16, x0 = 32, y0 = 128;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const k = r * 6 + c, b = cl((u - k * .045) / .35); if (b <= 0) continue; const s = .8 + .2 * back(b), x = x0 + c * (cw + gp), y = y0 + r * (ch + gp + 22);
    g.save(); g.globalAlpha = sm(b * 2); g.translate(x + cw / 2, y + ch / 2); g.scale(s, s); g.translate(-cw / 2, -ch / 2); await shot('g', (u * 30 + k * 37) % 268, { x: 0, y: 0, w: cw, h: ch, r: 10, fy: .42 }); rr(.5, .5, cw - 1, ch - 1, 10); g.strokeStyle = 'rgba(160,190,255,.3)'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = 'rgba(8,12,22,.75)'; rr(8, 8, 96, 30, 15); g.fill(); txt('SUNDAY', 56, 30, 18, { w: 700, col: '#C9D8F5', al: 'center', tr: .12 }); g.restore(); }
}
async function sCut(t) {                                              // the timeline, then the things you started for
  if (t < T.HAND) await shot('x1', (t - T.EYE) * 30, { z: 1.03 + .03 * (t - T.EYE) }); else if (t < T.MAKE) await shot('x2', (t - T.HAND) * 30, { z: 1.03 });
  else { const i = Math.min(2, Math.floor(t - T.MAKE)), u = t - T.MAKE - i; await shot(['m1', 'm2', 'm3'][i], u * 30, { z: 1.0 + .04 * u, fy: i === 2 ? .4 : .5 }); }
}
function sendCard(u) {                                                 // our upload page, as a card over the real hands at the real laptop
  const p = back(cl(u / .4)), a = cl(u * 5), x = 1090, y = 150, w = 700, h = 430; g.save(); g.translate(x + w / 2, y + h / 2); g.scale(p, p); g.translate(-w / 2, -h / 2); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 60; g.shadowOffsetY = 20; rr(0, 0, w, h, 30); g.fillStyle = '#F7F3EB'; g.fill(); g.shadowColor = 'transparent';
  g.save(); rr(0, 0, w, h, 30); g.clip(); g.fillStyle = '#0B0B0D'; g.fillRect(0, 0, w, 96); g.restore(); pmark(36, 22, 52, '#fff'); txt('POWER', 108, 66, 40, { w: 800, tr: .16 });
  rr(40, 128, 120, 76, 12); g.fillStyle = '#1E1E24'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(88, 148); g.lineTo(88, 184); g.lineTo(118, 166); g.fill(); txt('Sunday_shoot_raw.mp4', 184, 180, 44, { w: 700, col: '#0B0B0D' });
  const pr = cl((u - .5) / .35); rr(40, 236, w - 80, 14, 7); g.fillStyle = '#E4E0D8'; g.fill(); if (pr > 0) { rr(40, 236, (w - 80) * pr, 14, 7); g.fillStyle = RED; g.fill(); }
  const sent = u > .88, press = u > .44 && u < .54; g.save(); g.translate(w / 2, 344); const k = press ? .96 : 1; g.scale(k, k); rr(-230, -56, 460, 112, 56); g.fillStyle = sent ? '#16965A' : press ? '#B40E28' : RED; g.fill(); txt(sent ? 'Sent' : 'Send it raw', 0, 20, 56, { w: 800, al: 'center' }); g.restore(); g.restore();
}
async function sSend(t) { if (t < T.LID) { await shot('s1', (t - T.SEND) * 30, { z: 1.02 + .03 * (t - T.SEND), fx: .3 }); sendCard(t - T.SEND); } else await shot('s2', (t - T.LID) * 30, { z: 1.04 }); }
async function sBack(t) {                                             // "And take your Sunday back."
  let i = 0; while (i < 3 && t >= T.R[i + 1]) i++; const u = t - T.R[i]; await shot(['r1', 'r2', 'r3', 'r4'][i], u * 30, { z: 1.0 + .03 * u });
  if (t < T.BACK + .5) { g.fillStyle = `rgba(255,236,200,${.35 * (1 - sm((t - T.BACK) / .5))})`; g.fillRect(0, 0, W, H); }
  const cu = t - T.CARD; if (cu > 0 && t < T.END) { const p = back(cl(cu / .5)), a = cl(cu * 4) * (1 - sm((t - T.END + .3) / .3)), m = cu < 1.6 ? ['lcF', 12 + cu * 30] : ['lcP', (cu - 1.6) * 30]; g.save(); g.translate(1640, 840); g.scale(p, p); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 44; g.shadowOffsetY = 14; rr(-200, -150, 400, 300, 26); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent';
    await shot(m[0], m[1], { x: -184, y: -134, w: 368, h: 207, r: 14 }); g.fillStyle = RED; g.beginPath(); g.arc(-156, 112, 22, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-166, 112); g.lineTo(-158, 121); g.lineTo(-145, 104); g.stroke(); txt('Delivered', -122, 129, 48, { w: 700, col: '#0B0B0D' }); g.restore(); }
}
async function sEnd(t) {
  const u = t - T.END; await shot('end', u * 30, { z: 1.04 + .012 * u, fx: .62, fy: .6 }); const q = g.createLinearGradient(0, 0, 1500, 0); q.addColorStop(0, 'rgba(20,8,4,.74)'); q.addColorStop(.6, 'rgba(20,8,4,.38)'); q.addColorStop(1, 'rgba(20,8,4,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); scrim(700, .35);
  pmark(96, 84, 92, '#fff', eo((u - .1) / .5)); txt('POWER', 212, 152, 56, { w: 800, a: eo((u - .15) / .5), tr: .2, sh: .4 });
  const l1 = eo((u - .25) / .6); txt('Take your Sunday back.', 96, 420 + (1 - l1) * 20, 110, { w: 700, a: l1, tr: -.01, sh: .45 });
  const us = t - C.CAPS[C.CAPS.length - 1][0], l2 = eo(us / .45); if (us > 0) { const s = 'powerstudios.online', wd = tw(s, 122, 700, -.01); txt(s, 96, 592 + (1 - l2) * 16, 122, { w: 700, a: l2, tr: -.01, sh: .45 }); g.fillStyle = RED; rr(96, 622, wd * eo((us - .15) / .7), 9, 4); g.fill(); }
  const l3 = eo((us - .9) / .5); txt('First edit in 24 hours. Unlimited revisions.', 98, 718 + (1 - l3) * 10, 48, { w: 600, a: l3, sh: .5 });
}
function subs(t) { for (const [s, x, e] of C.CAPS) { if (t < s || t >= e || x === 'powerstudios.online') continue; const u = t - s, a = sm(u / .12) * sm((e - t) / .12), wd = tw(x, 54, 600);
  g.save(); g.globalAlpha = a * .5; g.filter = 'blur(26px)'; g.fillStyle = '#000'; rr(960 - wd / 2 - 50, 958, wd + 100, 84, 42); g.fill(); g.restore(); txt(x, 960, 1020 + (1 - eo(u / .25)) * 8, 54, { w: 600, a, al: 'center', sh: .85 }); } }
function post(n, t) {
  const v = g.createRadialGradient(960, 540, 680, 960, 540, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const gt = grain[n % 4], ox = Math.floor(hash(n * 1.7) * 512), oy = Math.floor(hash(n * 2.9 + 4) * 512); g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .07; for (let y = -oy; y < H; y += 512) for (let x = -ox; x < W; x += 512) g.drawImage(gt, x, y); g.restore();
  const f = Math.min(sm(t / .5), sm((C.D - t) / .45)); if (f < 1) { g.fillStyle = `rgba(6,4,4,${1 - f})`; g.fillRect(0, 0, W, H); }
}
async function scene(t) { if (t < T.STRIP) await sWarm(t); else if (t < T.FACE) await sStrip(t); else if (t < T.ONE) await sFace(t); else if (t < T.GRID) await sOne(t); else if (t < T.EYE) await sGrid(t); else if (t < T.SEND) await sCut(t); else if (t < T.BACK) await sSend(t); else if (t < T.END) await sBack(t); else await sEnd(t); }
let keep, kx;
async function frame(t, q = .93) {
  const n = Math.round(t * 30); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.shadowColor = 'transparent';
  if (t >= T.END && t < T.END + .5) { if (!keep) { keep = cv(W, H); kx = keep.getContext('2d'); } await scene(T.END - 1 / 30); kx.drawImage(out, 0, 0); await scene(t); g.save(); g.globalAlpha = 1 - eio((t - T.END) / .5); g.drawImage(keep, 0, 0); g.restore(); } else await scene(t);
  subs(t); post(n, t); return out.toDataURL('image/jpeg', q);
}
window.boot = boot; window.frame = frame;
