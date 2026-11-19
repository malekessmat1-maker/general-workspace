// ATTENTION PRO: a deadpan keynote for a finished video. Every value is a pure function of film time t; frame(t) draws one 1920x1080 frame.
// Voice-over word times come from cues.json (cues.py); every on-screen statement is keyed to its spoken word with on(wordIndex) and never precedes it.
import { T, glc, scene, cam, makeSlab, pane, project, render, paintBg, FLOOR, pool } from './stage3d.js';
const W = 1920, H = 1080, cv = document.getElementById('c'), ctx = cv.getContext('2d');
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pc = mk(W, H), px = pc.getContext('2d'), half = mk(960, 540), hx = half.getContext('2d'), scr = mk(1440, 810), sx = scr.getContext('2d');
const RED = '#E31737', INK = '#0B0B0D', GR = ['#E31737', '#FF4B4B', '#FF9A5C'];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, p) => a + (b - a) * p, seg = (t, a, b) => cl((t - a) / (b - a));
const oC = p => 1 - Math.pow(1 - p, 3), oE = p => p >= 1 ? 1 : 1 - Math.pow(2, -10 * p), ioC = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, oB = p => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }, iC = p => p * p * p;
let C, WD, mark, STM = [];
const wt = i => WD[i].t;
function on(i, label, dt = 0) { const t = WD[i].t + dt; if (label && !STM.find(s => s.s === label)) STM.push({ s: label, t: +t.toFixed(3), word: WD[i].w, spoken: WD[i].t }); return t; }
window.statements = () => STM;

// ---------- images (footage reels on the RAM disk)
const cache = new Map();
function img(reel, i) { const k = `frames/${reel}/${String(i).padStart(4, '0')}.jpg`; if (!cache.has(k)) { if (cache.size > 90) cache.delete(cache.keys().next().value); cache.set(k, new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('missing ' + k)); im.src = k; })); } return cache.get(k); }
const NW = 137, NR = 56, NT = 270;
const pp = (f, n) => { f = Math.floor(f) % (2 * n - 2); return f < n ? f : 2 * n - 2 - f; };       // ping-pong
const one = mk(1, 1), ox = one.getContext('2d', { willReadFrequently: true });
function avg(im) { ox.drawImage(im, 0, 0, 1, 1); const d = ox.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255]; }

// ---------- type
function setFont(sz, w = 700, ls = null) { ctx.font = `${w} ${sz}px Mont`; ctx.letterSpacing = `${ls == null ? -sz * .035 : ls}px`; }
function grad(x0, x1, y = 0) { const g = ctx.createLinearGradient(x0, y, x1, y); g.addColorStop(0, GR[0]); g.addColorStop(.5, GR[1]); g.addColorStop(1, GR[2]); return g; }
// one piece of text with the keynote move: soft scale + blur + rise + opacity. p = 0..1
function tx(s, x, y, o = {}) {
  const { size = 100, w = 700, fill = '#fff', align = 'center', p = 1, a = 1, ls = null, g = false, rise = 28, blur = 12, sc0 = .94, c = ctx } = o; if (p <= 0 || a <= 0) return 0;
  const e = oC(cl(p)); c.save(); c.font = `${w} ${size}px Mont`; c.letterSpacing = `${ls == null ? -size * .035 : ls}px`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const m = c.measureText(s).width, x0 = align === 'center' ? x - m / 2 : align === 'right' ? x - m : x;
  c.globalAlpha = a * e; if (e < .999 && blur) c.filter = `blur(${((1 - e) * blur).toFixed(2)}px)`;
  const k = lerp(sc0, 1, e); c.translate(x0 + m / 2, y - size * .35 + (1 - e) * rise); c.scale(k, k); c.translate(-(x0 + m / 2), -(y - size * .35));
  if (g) { const gg = c.createLinearGradient(x0, 0, x0 + m, 0); gg.addColorStop(0, GR[0]); gg.addColorStop(.55, GR[1]); gg.addColorStop(1, GR[2]); c.fillStyle = gg; } else c.fillStyle = fill;
  c.fillText(s, x0, y); c.restore(); return m;
}
// a line of words, each arriving on its own cue: words = [{s, t, g}], centred on x (or left at x)
function line(t, words, x, y, o = {}) {
  const { size = 100, w = 700, align = 'center', dur = .38, gap = null } = o; setFont(size, w, o.ls); const sp = gap == null ? size * .27 : gap;
  const ms = words.map(q => ctx.measureText(q.s).width), tot = ms.reduce((a, b) => a + b, 0) + sp * (words.length - 1); let cx = align === 'center' ? x - tot / 2 : x;
  words.forEach((q, i) => { tx(q.s, cx, y, { ...o, align: 'left', p: seg(t, q.t, q.t + dur), g: q.g, fill: q.fill || o.fill || '#fff' }); cx += ms[i] + sp; }); return tot;
}
function rrect(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function pill(x, y, h, p, label = 'PRO') {             // the "PRO" pill; (x, y) = left, vertical centre
  if (p <= 0) return; const e = oB(cl(p)), w = h * 2.12; ctx.save(); ctx.globalAlpha = cl(p * 2.5); ctx.translate(x + w / 2, y); ctx.scale(lerp(.5, 1, e), lerp(.5, 1, e));
  ctx.shadowColor = 'rgba(227,23,55,.55)'; ctx.shadowBlur = h * .5; rrect(ctx, -w / 2, -h / 2, w, h, h / 2); const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, GR[0]); g.addColorStop(.6, GR[1]); g.addColorStop(1, GR[2]); ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
  rrect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h * .5, h / 2); const hl = ctx.createLinearGradient(0, -h / 2, 0, 0); hl.addColorStop(0, 'rgba(255,255,255,.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = hl; ctx.fill();
  ctx.font = `800 ${h * .55}px Mont`; ctx.letterSpacing = `${h * .045}px`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(label, h * .02, h * .035); ctx.restore(); return w;
}
function wordmark(t, x, y, size, tA, tP, align = 'center') {   // "Attention" + PRO pill
  setFont(size, 700); const m = ctx.measureText('Attention').width, ph = size * .5, pw = ph * 2.12, tot = m + size * .16 + pw, x0 = align === 'center' ? x - tot / 2 : x;
  tx('Attention', x0, y, { size, w: 700, align: 'left', p: seg(t, tA, tA + .5) }); pill(x0 + m + size * .16, y - size * .5, ph, seg(t, tP, tP + .4)); return tot;
}
// ---------- shared looks
const noise = mk(256, 256); { const n = noise.getContext('2d'), d = n.createImageData(256, 256); let s = 1234567; for (let i = 0; i < d.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = (s >>> 24); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } n.putImageData(d, 0, 0); }
let noisePat;
function grain(t, a = .045) { const f = Math.round(t * 30); ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'overlay'; ctx.translate(-((f * 97) % 256), -((f * 57) % 256)); ctx.fillStyle = noisePat; ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore(); }
function orb(x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); }
function slideBg(t, k = 0) {                                  // near-black with the one warm gradient family, drifting slowly
  ctx.fillStyle = '#060607'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.globalCompositeOperation = 'lighter';
  orb(380 + 90 * Math.sin(t * .5 + k), 1080 + 40 * Math.cos(t * .4), 900, 'rgba(227,23,55,A)', .26); orb(1640 + 70 * Math.cos(t * .45 + k * 2), -120 + 50 * Math.sin(t * .5), 820, 'rgba(255,122,69,A)', .17); orb(960, 540, 900, 'rgba(120,130,170,A)', .045); ctx.restore();
  const v = ctx.createRadialGradient(960, 540, 500, 960, 540, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
function drawMark(c, x, y, s, a = 1) { c.save(); c.globalAlpha = a; c.drawImage(mark, x - s / 2, y - s / 2, s, s); c.restore(); }
function fadeBlack(a) { if (a > 0) { ctx.fillStyle = `rgba(0,0,0,${cl(a)})`; ctx.fillRect(0, 0, W, H); } }
function bottomBand(y0 = 760, y1 = 900, a = .92) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(3,3,4,0)'); g.addColorStop(1, `rgba(3,3,4,${a})`); ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0); }

// ---------- the product (3D)
const SW = makeSlab(3.2, 1.8, 960, 540), ST = makeSlab(1.8, 3.2, 540, 960);
const pCap = pane(3.2, 1.8, 960, 540), pMo = pane(3.2, 1.8, 960, 540); SW.g.add(pCap.mesh, pMo.mesh);
const knot = new T.Mesh(new T.TorusKnotGeometry(.36, .13, 140, 20), new T.MeshPhysicalMaterial({ color: 0xE31737, metalness: .55, roughness: .16, clearcoat: 1, envMapIntensity: 1.4 })); SW.g.add(knot);
{ const x = pCap.x; x.clearRect(0, 0, 960, 540); rrect(x, 3, 3, 954, 534, 50); x.fillStyle = 'rgba(255,255,255,.05)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.stroke();
  x.font = '800 92px Mont'; x.letterSpacing = '-3px'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 14; x.fillText('without a', 480, 330); x.fillStyle = '#FF7A45'; x.fillText('watch', 480, 425); pCap.tex.needsUpdate = true; }
function paintMo(t) { const x = pMo.x; x.clearRect(0, 0, 960, 540); x.shadowBlur = 0; rrect(x, 3, 3, 954, 534, 50); x.fillStyle = 'rgba(255,255,255,.05)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.stroke();
  x.lineCap = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.arc(210, 200, 96, -1.57, -1.57 + 6.283 * (.25 + .75 * ((t * .6) % 1))); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(210, 200, 9, 0, 7); x.fill(); x.lineWidth = 6; x.beginPath(); x.moveTo(210, 200); x.lineTo(210 + 70 * Math.cos(t * 3), 200 + 70 * Math.sin(t * 3)); x.stroke();
  x.strokeStyle = RED; x.lineWidth = 9; x.beginPath(); x.moveTo(420, 430); x.bezierCurveTo(540, 430, 560, 150, 700, 150); x.lineTo(860, 150); x.stroke(); const u = (t * .9) % 1, bx = 420 + 440 * u, by = 430 - 280 * ioC(u); x.fillStyle = '#fff'; x.beginPath(); x.arc(bx, by, 16, 0, 7); x.fill();
  for (let i = 0; i < 4; i++) { x.fillStyle = i === Math.floor(t * 4) % 4 ? '#fff' : 'rgba(255,255,255,.45)'; rrect(x, 110 + i * 62, 380, 44, 60 + 18 * Math.sin(t * 5 + i), 10); x.fill(); } pMo.tex.needsUpdate = true; }
function place(S, x, y, z, ry = 0, rx = 0, s = 1, rz = 0) { S.g.visible = true; S.g.position.set(x, y, z); S.g.rotation.set(rx, ry, rz); S.g.scale.setScalar(s); }
function camera(x, y, z, lx, ly, lz, fov = 26) { cam.fov = fov; cam.position.set(x, y, z); cam.lookAt(lx, ly, lz); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
function explode(e) { const zf = SW.zf; SW.glass.position.z = -1.5 * e; SW.back.visible = e < .02; SW.gloss.visible = false; SW.halo.visible = e < .02; SW.dot.position.z = zf + .012 - 1.5 * e;
  pCap.mesh.visible = pMo.mesh.visible = knot.visible = e > .02; pCap.mesh.position.z = zf + 1.3 * e; pMo.mesh.position.z = zf + 2.6 * e; knot.position.set(0, 0, zf + 3.9 * e); const o = cl(e * 4); pCap.mesh.material.opacity = pMo.mesh.material.opacity = o; knot.scale.setScalar(.001 + ioC(cl(e * 1.3))); }
// draw a footage frame into a slab's face canvas
function faceDraw(S, im, dim = 0) { const x = S.fx; x.globalAlpha = 1; x.filter = 'none'; x.drawImage(im, 0, 0, S.fc.width, S.fc.height); if (dim > 0) { x.fillStyle = `rgba(0,0,0,${dim})`; x.fillRect(0, 0, S.fc.width, S.fc.height); } S.tex.needsUpdate = true; S.haloPaint(); const a = avg(im); S.setGlow(a[0], a[1], a[2], .55 * (1 - dim)); }
function chip(x, s, cx, cy, red, p = 1) { if (p <= 0) return; x.save(); x.font = '800 40px Mont'; x.letterSpacing = '3px'; const m = x.measureText(s).width, w = m + 44, h = 66, e = oB(cl(p)); x.translate(cx + w / 2, cy + h / 2); x.scale(e, e); x.globalAlpha = cl(p * 3); rrect(x, -w / 2, -h / 2, w, h, 33);
  if (red) { const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, GR[0]); g.addColorStop(1, GR[2]); x.fillStyle = g; } else x.fillStyle = 'rgba(12,12,14,.72)'; x.fill(); if (!red) { x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2.5; x.stroke(); } x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 1, 3); x.restore(); }
// render the 3D scene into pc with bloom + depth-of-field (blurred copy through a mask)
function shoot(o = {}) {
  const { bloom = .09, blur = 9, dof = 'floor', env = 1, rot = 0, bg = 1, tint = 0 } = o;
  scene.environmentIntensity = env; scene.environmentRotation.set(0, rot, 0); paintBg(bg, tint); pool.material.opacity = cl(env); SW.sync(); ST.sync(); render();
  px.globalCompositeOperation = 'source-over'; px.globalAlpha = 1; px.filter = 'none'; px.drawImage(glc, 0, 0);
  hx.globalCompositeOperation = 'source-over'; hx.clearRect(0, 0, 960, 540); hx.filter = `blur(${blur}px)`; hx.drawImage(glc, 0, 0, 960, 540); hx.filter = 'none';
  if (bloom) { px.globalCompositeOperation = 'lighter'; px.globalAlpha = bloom; px.drawImage(half, 0, 0, W, H); px.globalAlpha = 1; px.globalCompositeOperation = 'source-over'; }
  if (dof) { hx.globalCompositeOperation = 'destination-in'; let g;
    if (dof === 'floor') { g = hx.createLinearGradient(0, 0, 0, 540); g.addColorStop(0, 'rgba(0,0,0,.0)'); g.addColorStop(.70, 'rgba(0,0,0,0)'); g.addColorStop(.86, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,1)'); }
    else if (dof === 'macro') { g = hx.createLinearGradient(0, 0, 960, 120); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.2, 'rgba(0,0,0,.0)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); }
    else { g = hx.createRadialGradient(480, 270, 190, 480, 270, 520); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); }
    hx.fillStyle = g; hx.fillRect(0, 0, 960, 540); px.drawImage(half, 0, 0, W, H); }
}
const hide = () => { SW.g.visible = ST.g.visible = false; explode(0); SW.bright = ST.bright = 1; SW.screen.visible = true; };

// ---------- the auditorium (2D): giant screen, stage edge, one spotlight in haze, a few heads
const HEADS = [[150, 1010, 78], [420, 1040, 92], [700, 990, 70], [935, 1055, 100], [1210, 1000, 74], [1480, 1045, 90], [1760, 1005, 80], [560, 1090, 60], [1345, 1095, 64]];
function stage(t, z, content, capA = 1) {
  const k = (z - 1) / (1 / 3); ctx.fillStyle = '#020203'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(960, 445 + 95 * k); ctx.scale(z, z); ctx.translate(-960, -445);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; orb(960, 445, 1500, 'rgba(150,160,210,A)', .10); orb(960, 470, 1000, 'rgba(227,60,80,A)', .05); ctx.restore();
  ctx.save(); rrect(ctx, 240, 40, 1440, 810, 8); ctx.clip(); content(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2; rrect(ctx, 240, 40, 1440, 810, 8); ctx.stroke();
  // stage: lit front edge, screen light on the deck
  let g = ctx.createLinearGradient(0, 866, 0, 1010); g.addColorStop(0, 'rgba(120,128,160,.16)'); g.addColorStop(.25, 'rgba(60,64,84,.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(-400, 866, 2720, 150);
  g = ctx.createLinearGradient(100, 0, 1820, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(100, 865, 1720, 2);
  // spotlight through haze
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.filter = 'blur(14px)'; const fl = .92 + .08 * Math.sin(t * 1.7);
  g = ctx.createLinearGradient(1780, -80, 1560, 880); g.addColorStop(0, `rgba(235,240,255,${.20 * fl})`); g.addColorStop(1, 'rgba(235,240,255,.03)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(1770, -90); ctx.lineTo(1830, -90); ctx.lineTo(1700, 884); ctx.lineTo(1420, 884); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1560, 884, 150, 16, 0, 0, 7); ctx.fillStyle = `rgba(240,244,255,${.34 * fl})`; ctx.fill(); ctx.restore();
  if (capA > 0) { ctx.save(); ctx.globalAlpha = capA; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(262, 906, 9, 0, 7); ctx.globalAlpha = capA * (.55 + .45 * (Math.sin(t * 5) > 0 ? 1 : .3)); ctx.fill(); ctx.globalAlpha = capA * .82; ctx.font = '600 34px Mont'; ctx.letterSpacing = '7px'; ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText('KEYNOTE · LIVE', 288, 908); ctx.restore(); }
  ctx.restore();
  // heads: closer to us, so they leave the frame faster on the push
  const zh = 1 + (z - 1) * 2.6; ctx.save(); ctx.translate(960, 1250); ctx.scale(zh, zh); ctx.translate(-960, -1250 + (z - 1) * 520);
  for (const [x, y, r] of HEADS) { ctx.fillStyle = '#010102'; ctx.beginPath(); ctx.ellipse(x, y + r * 2.25, r * 2.25, r * 1.45, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, y, r * .86, r, 0, 0, 7); ctx.fill();
    const rg = ctx.createLinearGradient(0, y - r, 0, y - r * .3); rg.addColorStop(0, 'rgba(170,180,220,.22)'); rg.addColorStop(1, 'rgba(170,180,220,0)'); ctx.strokeStyle = rg; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, r * .86 - 1, r - 1, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  ctx.restore();
}
function subtitle(t, s, t0, t1) { const a = seg(t, t0, t0 + .12) * (1 - seg(t, t1, t1 + .15)); if (a <= 0) return; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 16; tx(s, 960, 1012, { size: 46, w: 600, a, p: 1, ls: -.5 }); ctx.restore(); }

// ---------- scenes
const HOOKS = ['So today I want to talk about watches.', 'Hey guys, welcome back to the channel.', 'Watches are something I really like.', 'Let me tell you about my watch.', 'Okay so, this one is about watches.', 'Why do I own this many watches?', 'This is the one thing I always wear.', 'I have not taken this off in years.', 'Ask me what I would never leave behind.', 'Passport. Clothes. And one more thing.', 'There is one thing I pack before anything.', 'I can travel without almost everything.'];
const HOOK_FINAL = 'I never leave home without a watch.';
function wrap(s, maxW) { const ws = s.split(' '), out = []; let cur = ''; for (const w of ws) { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > maxW && cur) { out.push(cur); cur = w; } else cur = n; } out.push(cur); return out; }

async function sOpen(t) {                                     // 0 .. 10: auditorium, push into the screen, the reveal, the hero
  const tA = on(14, 'Attention'), tP = on(15, 'PRO');
  const use3d = t > 2.2;
  if (use3d) {
    hide(); const lit = oC(seg(t, tA, tA + .5)), f = Math.floor(seg(t, tA, 99) * 87 * 30) % NW; const im = await img('W', f); SW.bright = lit; faceDraw(SW, im, 0); SW.setGlow(...avg(im), .55 * lit);
    const push = ioC(seg(t, 2.3, 7.3)), settle = oC(seg(t, tA, tA + 1.6));
    place(SW, 0, -.36 + .025 * Math.sin(t * 1.3), 0, lerp(-.62, -.34, seg(t, 2.3, 10)) + .0, lerp(.02, -.02, settle), 1);
    camera(0, lerp(.1, -.05, push), lerp(12.5, 8.15, push) - .25 * settle, 0, -.9, 0);
    shoot({ env: lerp(.75, 1, lit), rot: lerp(-1.25, 1.0, ioC(seg(t, 2.6, 6.9))) * (1 - lit), bg: lerp(.3, 1, lit), tint: lit * .5, bloom: lerp(.2, .09, lit) });
  }
  const z = t < 2.3 ? lerp(1, 1.035, t / 2.3) : lerp(1.035, 4 / 3, ioC(seg(t, 2.3, 6.6)));
  if (z < 4 / 3 - 1e-4) {
    const mix = seg(t, 2.25, 2.85);
    stage(t, z, () => { ctx.fillStyle = '#08080a'; ctx.fillRect(240, 40, 1440, 810); if (mix < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; orb(960, 445, 700, 'rgba(120,128,170,A)', .16 * (1 - mix)); ctx.restore(); const br = .9 + .1 * Math.sin(t * 2.2); drawMark(ctx, 960, 445, 250 * lerp(.96, 1, oC(seg(t, 0, 1.6))), (1 - mix) * br * seg(t, .05, .7)); }
      if (mix > 0) { ctx.globalAlpha = mix; ctx.drawImage(pc, 240, 40, 1440, 810); ctx.globalAlpha = 1; } }, 1 - seg(t, 4.2, 5.0));
  } else ctx.drawImage(pc, 0, 0);
  fadeBlack(1 - seg(t, 0, .55));
  subtitle(t, 'Good morning.', wt(0), wt(1) + .75); subtitle(t, 'Today, we’re introducing something', wt(2), wt(6) - .02); subtitle(t, 'we think you’re going to love.', wt(6), wt(11) + .5);
  if (t >= tA) { bottomBand(810, 930, .9 * seg(t, tA, tA + .4)); wordmark(t, 960, 990, 140, tA, tP); }
  // a hairline flash on the reveal
  const fl = seg(t, tA, tA + .5); if (fl > 0 && fl < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${.22 * (1 - oC(fl))})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}
function sBest(t) {                                           // 10 .. 12.5
  slideBg(t, 1); const sc = lerp(1, 1.035, seg(t, 10, 12.5)); ctx.save(); ctx.translate(960, 540); ctx.scale(sc, sc); ctx.translate(-960, -540);
  const o = { size: 138, w: 700, dur: .42 };
  line(t, [{ s: 'It’s', t: on(16, 'It’s the best video') }, { s: 'the', t: wt(17) }, { s: 'best', t: wt(18) }, { s: 'video', t: wt(19) }], 960, 500, o);
  line(t, [{ s: 'you’ll', t: on(20, 'you’ll never have to edit.') }, { s: 'never', t: wt(21), g: true }, { s: 'have', t: wt(22) }, { s: 'to', t: wt(23) + .06 }, { s: 'edit.', t: wt(23) + .2 }], 960, 670, o);
  ctx.restore();
}
let SWEEP = 0;
function chipGfx(x, y, s, e, num, lockP, showH, showHook) {    // the "H30" chip; e = explode 0..1 (layers fan out)
  const L = 5; for (let i = 0; i < L; i++) { const k = i / (L - 1), ox2 = (k - 1) * 150 * e, oy = -(k - 1) * 105 * e, top = i === L - 1; ctx.save(); ctx.translate(x + ox2, y + oy); ctx.transform(1, -.0, lerp(0, -.32, e), lerp(1, .8, e), 0, 0);
    ctx.globalAlpha = top ? 1 : cl(e * 3) * (.35 + .5 * k); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20; rrect(ctx, -s / 2, -s / 2, s, s, s * .2);
    const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); if (top) { g.addColorStop(0, '#2a2a31'); g.addColorStop(.5, '#141418'); g.addColorStop(1, '#232329'); } else { g.addColorStop(0, `rgba(227,23,55,${.5 + .3 * k})`); g.addColorStop(1, `rgba(255,154,92,${.35 + .3 * k})`); } ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = top ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.stroke();
    if (top && SWEEP > 0 && SWEEP < 1) { ctx.save(); rrect(ctx, -s / 2, -s / 2, s, s, s * .2); ctx.clip(); ctx.rotate(-.5); const xx = lerp(-s, s, SWEEP), sg = ctx.createLinearGradient(xx - 130, 0, xx + 130, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,235,225,.3)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sg; ctx.fillRect(-s * 2, -s * 2, s * 4, s * 4); ctx.restore(); }
    if (top) { rrect(ctx, -s / 2 + 22, -s / 2 + 22, s - 44, s - 44, s * .14); ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.stroke();
      for (let j = 0; j < 7; j++) { const q = -s * .33 + j * s * .11; ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(q - 5, -s / 2 - 16, 10, 12); ctx.fillRect(q - 5, s / 2 + 4, 10, 12); ctx.fillRect(-s / 2 - 16, q - 5, 12, 10); ctx.fillRect(s / 2 + 4, q - 5, 12, 10); }
      if (showH > 0) { ctx.globalAlpha = cl(showH); ctx.font = `800 ${s * .36}px Mont`; ctx.letterSpacing = '-6px'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; const label = 'H' + (num > 0 ? num : ''); const m = ctx.measureText(label).width; const gg = ctx.createLinearGradient(-m / 2, 0, m / 2, 0); gg.addColorStop(0, lockP > 0 ? GR[0] : '#fff'); gg.addColorStop(1, lockP > 0 ? GR[2] : '#cfd2da'); ctx.fillStyle = gg; if (lockP > 0) { ctx.shadowColor = 'rgba(255,90,70,.7)'; ctx.shadowBlur = 40 * (1 - .5 * lockP); } ctx.fillText(label, -3, s * .08); ctx.shadowColor = 'transparent'; }
      if (showHook > 0) { ctx.globalAlpha = cl(showHook) * .9; ctx.font = `700 ${s * .12}px Mont`; ctx.letterSpacing = `${s * .035}px`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('HOOK', s * .015, s * .30); } }
    ctx.restore(); }
}
function sHook(t) {                                           // 12.5 .. 17
  slideBg(t, 2.2); const tHook = on(31, 'HOOK (chip) / All-new hook.'), tRw = on(32, 'hook line rewrites'), t30 = on(35, 'H30'), tLock = 16.0, tAll = on(29, 'All-new');
  const e = ioC(seg(t, tRw, tRw + .5)) * (1 - oE(seg(t, tLock - .02, tLock + .28))), lockP = seg(t, tLock, tLock + .5);
  const num = t < tRw ? 0 : t >= tLock - .06 ? 30 : Math.min(29, 1 + Math.floor(seg(t, tRw, t30 + .05) * 26) + Math.floor(seg(t, t30 + .05, tLock - .06) * 3));
  SWEEP = seg(t, 12.62, 13.5); const a = oE(seg(t, 12.5, 13.3)), pop = 1 + .07 * (1 - oE(lockP)) * (lockP > 0 ? 1 : 0);
  ctx.save(); ctx.translate(490, 560); ctx.scale(lerp(.7, 1, a) * pop, lerp(.7, 1, a) * pop); ctx.rotate(lerp(-.12, 0, a)); ctx.globalAlpha = a; chipGfx(0, 0, 470, e, num, lockP, seg(t, tHook, tHook + .25), seg(t, tHook + .1, tHook + .4)); ctx.restore();
  // right column
  const X = 880; tx('All-new hook.', X, 310, { size: 108, align: 'left', p: seg(t, tAll, tAll + .45) });
  if (t >= tRw) { const n = t >= tLock ? -1 : Math.floor((t - tRw) / .135) % HOOKS.length, s = n < 0 ? HOOK_FINAL : HOOKS[n], ph = n < 0 ? lockP : ((t - tRw) / .135) % 1;
    const bx = X, by = 384, bw = 920, bh = 300; ctx.save(); ctx.globalAlpha = seg(t, tRw, tRw + .2); rrect(ctx, bx, by, bw, bh, 36); ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill(); ctx.strokeStyle = n < 0 ? `rgba(255,110,90,${.4 + .5 * oC(lockP)})` : 'rgba(255,255,255,.14)'; ctx.lineWidth = n < 0 ? 3 : 2; ctx.stroke();
    ctx.font = '700 64px Mont'; ctx.letterSpacing = '-2px'; const ls = wrap(s, bw - 96); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    if (n >= 0) { ctx.globalAlpha *= .62; ctx.filter = `blur(${(1 - cl(ph * 3)) * 7}px)`; } const y0 = by + bh / 2 - (ls.length - 1) * 39 + 22 + (n >= 0 ? (1 - oC(cl(ph * 2.5))) * 26 : 0);
    ls.forEach((l, i) => { ctx.fillStyle = n < 0 ? grad(bx + 48, bx + 48 + ctx.measureText(l).width) : '#fff'; if (n < 0) ctx.fillStyle = '#fff'; ctx.fillText(l, bx + 48, y0 + i * 78); }); ctx.restore();
    if (n < 0) { ctx.save(); ctx.globalAlpha = oC(lockP); ctx.fillStyle = grad(bx + 48, bx + 48 + 300); rrect(ctx, bx + 48, by + bh - 42, 300 * oC(lockP), 8, 4); ctx.fill(); ctx.restore(); }
    line(t, [{ s: 'Rewritten', t: on(32, 'Rewritten up to 30 times.', .0) }, { s: 'up', t: wt(33) }, { s: 'to', t: wt(34) }, { s: '30', t: t30, g: true }, { s: 'times.', t: wt(36) }], X, 800, { size: 68, w: 600, align: 'left', fill: 'rgba(255,255,255,.86)' }); }
}
function sZero(t) {                                           // 17 .. 19
  slideBg(t, 3.4); const tz = on(37, '0'), td = on(38, 'dead'), ta = on(39, 'air.');
  const p0 = seg(t, tz, tz + .5); tx('0', 960, 520, { size: 520, w: 800, g: true, p: p0, sc0: .8, blur: 24, ls: 0 });
  line(t, [{ s: 'dead', t: td }, { s: 'air.', t: ta }], 960, 680, { size: 112, w: 700 });
  // waveform with three silences that close on the three words
  const gaps = [[.2, .09, tz + .02], [.47, .12, td], [.74, .08, ta]], N = 150, y = 880, tot = 1720; let shut = gaps.map(g => oE(seg(t, g[2], g[2] + .45))); const total = 1 - gaps.reduce((s, g, i) => s + g[1] * shut[i], 0); let x = 960 - tot * total / 2;
  const a = seg(t, 17, 17.25);
  for (let i = 0; i < N; i++) { const u = i / N; const gi = gaps.findIndex(g => u >= g[0] && u < g[0] + g[1]); const wd = (tot / N) * (gi >= 0 ? 1 - shut[gi] : 1); if (wd > .3) { const sil = gi >= 0; const hgt = sil ? 5 : 20 + 120 * Math.abs(Math.sin(i * 1.7) * Math.sin(i * .37 + 1) * (0.6 + .4 * Math.sin(i * .13 + t * 6))); ctx.globalAlpha = a * (sil ? .9 : 1); ctx.fillStyle = sil ? RED : 'rgba(255,255,255,.9)'; rrect(ctx, x + 1.5, y - hgt / 2, Math.max(1, wd - 3.5), hgt, 3); ctx.fill(); } x += wd; }
  ctx.globalAlpha = 1;
  gaps.forEach((g, i) => { const f = seg(t, g[2], g[2] + .3); if (f > 0 && f < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; orb(960 - tot / 2 + tot * (g[0] + g[1] / 2), y, 150, 'rgba(255,90,70,A)', .5 * (1 - f)); ctx.restore(); } });
}
async function sCaps(t) {                                     // 19 .. 21: macro on the tall slab, captions pop on every word
  hide(); const im = await img('TC', pp((t - 19) * 30, 90)); faceDraw(ST, im, 0); const x = ST.fx;
  const g = x.createLinearGradient(0, 520, 0, 960); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,.8)'); x.fillStyle = g; x.fillRect(0, 520, 540, 440);
  const ws = [['Captions', on(40, 'Captions (on the slab)'), 0, 660], ['on', on(41, 'on'), 0, 660], ['every', on(42, 'every'), 0, 768], ['word.', on(43, 'word.'), 0, 768]]; x.font = '800 74px Mont'; x.letterSpacing = '-2.5px';
  const m = ws.map(w => x.measureText(w[0]).width); for (const [i, j] of [[0, 1], [2, 3]]) { let cx = 270 - (m[i] + m[j] + 22) / 2; ws[i][2] = cx + m[i] / 2; ws[j][2] = cx + m[i] + 22 + m[j] / 2; }
  let act = -1; ws.forEach((w, i) => { if (t >= w[1]) act = i; });
  ws.forEach((w, i) => { const p = seg(t, w[1], w[1] + .22); if (p <= 0) return; const e = oB(p); x.save(); x.translate(w[2], w[3] - 26); x.scale(lerp(.6, 1, e), lerp(.6, 1, e)); x.globalAlpha = cl(p * 3);
    if (i === act) { rrect(x, -m[i] / 2 - 14, -50, m[i] + 28, 96, 20); const gg = x.createLinearGradient(-m[i] / 2, 0, m[i] / 2, 0); gg.addColorStop(0, GR[0]); gg.addColorStop(1, GR[1]); x.fillStyle = gg; x.fill(); }
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 12; x.fillText(w[0], 0, 26); x.restore(); });
  ST.tex.needsUpdate = true;
  const u = seg(t, 19, 21); place(ST, -.1, -.2, 0, lerp(-.52, -.34, u), -.03, 1); camera(lerp(1.3, 1.0, u), -.75, lerp(5.6, 5.2, u), -.12, -.62, 0, 26);
  shoot({ dof: 'macro', blur: 11, tint: .6, bloom: .1 }); ctx.drawImage(pc, 0, 0);
}
async function sM3D(t) {                                      // 21 .. 24: exploded view and back
  hide(); const tM = on(44, 'Motion (label)'), t3 = on(46, '3D (label)'), tB = on(47, 'Built in.');
  const e = ioC(seg(t, tM + .05, t3 + .25)) * (1 - ioC(seg(t, tB + .05, tB + .75)));
  const f = pp((t - 21) * 30, NR), im = await img(e > .02 ? 'R' : 'W', f); faceDraw(SW, im, 0); paintMo(t); explode(e); knot.rotation.set(t * 1.1, t * 1.7, 0);
  const u = seg(t, 21, 24); place(SW, lerp(0, 1.75, e), -.3 + .02 * Math.sin(t * 1.3), lerp(0, -1.2, e), lerp(-.4, -.98, e) + .1 * u, 0, 1);
  camera(0, lerp(.1, .45, e), lerp(8.4, 9.6, e), 0, lerp(-.72, -.4, e), 0); shoot({ dof: e > .3 ? 'vig' : 'floor', tint: .5, blur: 8 }); ctx.drawImage(pc, 0, 0);
  // labels on the layers
  if (e > .5) { const la = seg(e, .6, .95), zf = SW.zf; const L = [['Footage', 0, 1], ['Captions', 1.3, -1], ['Motion', 2.6, 1], ['3D', 3.9, -1]];
    L.forEach(([s, zz, up], i) => { const v = new T.Vector3(0, up * (i === 3 ? .62 : 1.02), zf + zz * e); SW.g.localToWorld(v); const [X, Y] = project(v); const y2 = Y - up * 70; ctx.save(); ctx.globalAlpha = la; ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X, Y - up * 8); ctx.lineTo(X, y2 + up * 6); ctx.stroke(); ctx.fillStyle = i >= 2 ? GR[1] : '#fff'; ctx.beginPath(); ctx.arc(X, Y - up * 8, 5, 0, 7); ctx.fill(); ctx.restore(); tx(s, X, y2 - up * 22 + 16, { size: 46, w: 700, a: la, p: 1 }); }); }
  bottomBand(800, 930, .9 * seg(t, tB, tB + .3));
  line(t, [{ s: 'Motion', t: tM }, { s: 'and', t: wt(45) }, { s: '3D.', t: t3 }, { s: 'Built', t: tB, g: true }, { s: 'in.', t: wt(48), g: true }], 960, 1000, { size: 84, w: 700 });
  const sn = seg(t, tB + .72, tB + 1.1); if (sn > 0 && sn < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${.12 * (1 - sn)})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}
// ---- bento grid
const BX = 70, BY = 70, BG = 22, CW = (W - 2 * BX - 3 * BG) / 4, CH = (H - 2 * BY - 2 * BG) / 3;
const tileRect = (c, r, cs = 1) => [BX + c * (CW + BG), BY + r * (CH + BG), CW * cs + BG * (cs - 1), CH];
function tileBase(x, y, w, h, kind) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; rrect(ctx, x, y, w, h, 38); let g = ctx.createLinearGradient(x, y, x + w * .4, y + h);
  if (kind === 'red') { g.addColorStop(0, '#F0203F'); g.addColorStop(.55, '#FF4B4B'); g.addColorStop(1, '#FF9A5C'); } else { g.addColorStop(0, '#1b1b20'); g.addColorStop(1, '#101013'); } ctx.fillStyle = g; ctx.fill(); ctx.restore();
  rrect(ctx, x + 1, y + 1, w - 2, h - 2, 37); g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(.3, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(255,255,255,.03)'); ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.stroke(); }
function ttl(lines, x, y, h, size = 46, col = '#fff') { ctx.font = `700 ${size}px Mont`; ctx.letterSpacing = `${-size * .035}px`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col; lines.forEach((l, i) => ctx.fillText(l, x + 34, y + h - 34 - (lines.length - 1 - i) * size * 1.12)); }
const TILES = [
  { r: [1, 1, 2], kind: 'red', d(t, x, y, w, h) { const cx = x + 92, cy = y + 88, a = (t * 2.2) % 6.283; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(cx, cy, 48, 0, 7); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, 48, -1.571, -1.571 + a); ctx.stroke(); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 30 * Math.sin(a), cy - 30 * Math.cos(a)); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.font = '800 250px Mont'; ctx.letterSpacing = '-12px'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillText('24', x + w - 26, y + h - 30); ttl(['First edit in', '24 hours'], x, y, h, 54); } },
  { r: [0, 0, 2], d(t, x, y, w, h) { ctx.font = '800 150px Mont'; ctx.letterSpacing = '-7px'; ctx.textAlign = 'left'; ctx.fillStyle = grad(x + 34, x + 230); ctx.fillText('30', x + 30, y + 150);
      const n = Math.floor(t * 6); for (let i = 0; i < 4; i++) { const act = (n % 4) === i, yy = y + 46 + i * 54, ww = [380, 300, 350, 260][(i + Math.floor(n / 4)) % 4]; rrect(ctx, x + 450, yy, ww, 34, 17); ctx.fillStyle = act ? grad(x + 450, x + 450 + ww) : 'rgba(255,255,255,.1)'; ctx.fill(); } ttl(['Up to 30 hooks'], x, y, h); } },
  { r: [3, 0, 1], d(t, x, y, w, h) { const n = Math.floor(t * 3.2) % 4; const ws2 = [86, 54, 98, 80]; let cx = x + 34; for (let i = 0; i < 4; i++) { rrect(ctx, cx, y + 54, ws2[i], 50, 14); ctx.fillStyle = i === n ? grad(cx, cx + ws2[i]) : i < n ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.14)'; ctx.fill(); cx += ws2[i] + 10; } ttl(['Captions on', 'every word'], x, y, h); } },
  { r: [2, 2, 2], d(t, x, y, w, h) { const cx = x + w - 250, cy = y + 120, a = 105, b = 54; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); for (let i = 0; i <= 80; i++) { const u = i / 80 * 6.283, d = 1 + Math.sin(u) ** 2; const X = cx + a * 1.9 * Math.cos(u) / d, Y = cy + b * 3.2 * Math.sin(u) * Math.cos(u) / d; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke();
      const u0 = t * 2.6; ctx.strokeStyle = grad(cx - 200, cx + 200); ctx.beginPath(); for (let i = 0; i <= 26; i++) { const u = u0 - i * .06, d = 1 + Math.sin(u) ** 2; const X = cx + a * 1.9 * Math.cos(u) / d, Y = cy + b * 3.2 * Math.sin(u) * Math.cos(u) / d; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); ctx.lineCap = 'butt'; ttl(['Unlimited', 'revisions'], x, y, h, 52); } },
  { r: [2, 0, 1], d(t, x, y, w, h) { ctx.font = '800 150px Mont'; ctx.letterSpacing = '0px'; ctx.textAlign = 'left'; ctx.fillStyle = grad(x + 30, x + 140); ctx.fillText('0', x + 28, y + 150); const c = (t * .8) % 1, gp = 60 * (1 - oE(cl(c * 2.2)));
      for (let i = 0; i < 12; i++) { const hh = 14 + 50 * Math.abs(Math.sin(i * 2.1 + 1)); const xx = x + 160 + i * 17 + (i >= 6 ? gp : 0) - gp / 2 + 30; rrect(ctx, xx, y + 96 - hh / 2, 9, hh, 4); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); } ttl(['0 dead air'], x, y, h); } },
  { r: [0, 1, 1], d(t, x, y, w, h) { const cx = x + 120, cy = y + 108, s = 46, a = t * 1.4, P = []; for (let i = 0; i < 8; i++) { let X = (i & 1 ? s : -s), Y = (i & 2 ? s : -s), Z = (i & 4 ? s : -s); const x1 = X * Math.cos(a) + Z * Math.sin(a), z1 = -X * Math.sin(a) + Z * Math.cos(a), y1 = Y * Math.cos(.5) - z1 * Math.sin(.5); P.push([cx + x1, cy + y1]); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath(); [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([p, q]) => { ctx.moveTo(...P[p]); ctx.lineTo(...P[q]); }); ctx.stroke();
      const u = (t * .9) % 1; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 230, y + 150); ctx.bezierCurveTo(x + 300, y + 150, x + 300, y + 60, x + 390, y + 60); ctx.stroke(); ctx.fillStyle = GR[1]; ctx.beginPath(); ctx.arc(x + 230 + 160 * u, y + 150 - 90 * ioC(u), 12, 0, 7); ctx.fill(); ttl(['Motion + 3D'], x, y, h); } },
  { r: [3, 1, 1], kind: 'col', d(t, x, y, w, h) { ctx.save(); rrect(ctx, x + 2, y + 2, w - 4, h - 4, 36); ctx.clip(); let g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#8a8f96'); g.addColorStop(1, '#5e6066'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      const sp = x + w * (.5 + .32 * Math.sin(t * 2.4)); ctx.beginPath(); ctx.rect(x, y, sp - x, h); ctx.clip(); g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#0f6f7a'); g.addColorStop(.5, '#e0563a'); g.addColorStop(1, '#ffb347'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore(); ctx.fillStyle = '#fff'; ctx.fillRect(sp - 2, y + 2, 4, h - 4); ctx.beginPath(); ctx.arc(sp, y + 92, 16, 0, 7); ctx.fill();
      const sh = ctx.createLinearGradient(0, y + h - 170, 0, y + h); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.save(); rrect(ctx, x + 2, y + 2, w - 4, h - 4, 36); ctx.clip(); ctx.fillStyle = sh; ctx.fillRect(x, y + h - 170, w, 170); ctx.restore(); ttl(['Graded:', 'every frame'], x, y, h); } },
  { r: [0, 2, 1], d(t, x, y, w, h) { const N2 = [[x + 70, y + 96], [x + 190, y + 50], [x + 190, y + 134], [x + 320, y + 92]]; ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 4; ctx.beginPath(); [[0, 1], [0, 2], [1, 3], [2, 3]].forEach(([p, q]) => { ctx.moveTo(...N2[p]); ctx.lineTo(...N2[q]); }); ctx.stroke(); const u = (t * 1.1) % 1, path = u < .5 ? [0, 1, u * 2] : [1, 3, u * 2 - 1];
      N2.forEach((n, i) => { ctx.fillStyle = i === 3 ? GR[1] : '#fff'; ctx.beginPath(); ctx.arc(n[0], n[1], i === 3 ? 20 : 14, 0, 7); ctx.fill(); }); ctx.fillStyle = GR[2]; ctx.beginPath(); ctx.arc(lerp(N2[path[0]][0], N2[path[1]][0], path[2]), lerp(N2[path[0]][1], N2[path[1]][1], path[2]), 9, 0, 7); ctx.fill(); ttl(['Strategy', 'included'], x, y, h); } },
  { r: [1, 2, 1], d(t, x, y, w, h) { const cx = x + 100, cy = y + 104, u = (t * .7) % 1, done = u > .7; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(cx, cy, 54, 0, 7); ctx.stroke(); ctx.strokeStyle = grad(cx - 54, cx + 54); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, 54, -1.571, -1.571 + 6.283 * cl(u / .7)); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.beginPath();
      if (done) { ctx.moveTo(cx - 22, cy + 2); ctx.lineTo(cx - 6, cy + 18); ctx.lineTo(cx + 24, cy - 16); } else { const dy = -8 * Math.sin(u * 9); ctx.moveTo(cx, cy + 24 + dy); ctx.lineTo(cx, cy - 22 + dy); ctx.moveTo(cx - 18, cy - 4 + dy); ctx.lineTo(cx, cy - 22 + dy); ctx.lineTo(cx + 18, cy - 4 + dy); } ctx.stroke(); ctx.lineCap = 'butt';
      for (let i = 0; i < 3; i++) { rrect(ctx, x + 190, y + 66 + i * 30, [180, 130, 160][i], 16, 8); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill(); } ttl(['Posted', 'for you'], x, y, h); } },
];
function sBento(t) {                                          // 24 .. 28
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.globalCompositeOperation = 'lighter'; orb(960, 540, 1100, 'rgba(227,23,55,A)', .10); ctx.restore();
  const out = iC(seg(t, 27.72, 28)), sc = lerp(.985, 1.02, seg(t, 24, 28)) + out * .25; ctx.save(); ctx.translate(960, 540); ctx.scale(sc, sc); ctx.translate(-960, -540); ctx.globalAlpha = 1 - out;
  TILES.forEach((tl, i) => { const t0 = 24 + i * .25, p = seg(t, t0, t0 + .42); if (p <= 0) return; const [x, y, w, h] = tileRect(...tl.r), e = oB(p); ctx.save(); ctx.globalAlpha = cl(p * 2.5) * (1 - out); if (p < 1) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(lerp(.82, 1, e), lerp(.82, 1, e)); ctx.translate(-(x + w / 2), -(y + h / 2)); ctx.filter = `blur(${(1 - cl(p * 1.6)) * 8}px)`; }
    tileBase(x, y, w, h, tl.kind); tl.d(t, x, y, w, h); ctx.restore(); });
  ctx.restore();
}
async function sSizes(t) {                                    // 28 .. 32
  hide(); const tTwo = on(53, 'Two sizes.'), tL = on(55, 'Long'), tS = on(57, 'Short');
  const [a, b] = await Promise.all([img('W', (Math.floor((t - 28) * 30) + 57) % NW), img('T', Math.floor((t - 28) * 30) % NT)]); faceDraw(SW, a); faceDraw(ST, b);
  const inn = oE(seg(t, 28, 28.9)), u = seg(t, 28, 32), s = .74;
  place(SW, -1.5 - (1 - inn) * 5, -.48 + .02 * Math.sin(t * 1.3), 0, lerp(.42, .3, u) + (1 - inn) * .5, 0, s); place(ST, 1.8 + (1 - inn) * 5, .04 + .02 * Math.sin(t * 1.3 + 1), 0, lerp(-.42, -.3, u) - (1 - inn) * .5, 0, s);
  camera(0, .05, lerp(9.2, 8.7, u), .02, -.35, 0); shoot({ tint: .5 }); ctx.drawImage(pc, 0, 0); bottomBand(840, 950, .92);
  line(t, [{ s: 'Two', t: tTwo }, { s: 'sizes.', t: wt(54) }], 600, 250, { size: 128 });
  const lab = (s2, S, tt) => { const v = new T.Vector3(S.g.position.x, FLOOR, 0); const [X] = project(v); const p = seg(t, tt, tt + .4), e = oB(cl(p)); if (p <= 0) return; ctx.save(); ctx.font = '700 60px Mont'; ctx.letterSpacing = '-2px'; const m = ctx.measureText(s2).width, w = m + 84, h = 96; ctx.translate(X, 990); ctx.scale(lerp(.7, 1, e), lerp(.7, 1, e)); ctx.globalAlpha = cl(p * 3);
    rrect(ctx, -w / 2, -h / 2, w, h, 48); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = grad(-w / 2, w / 2); ctx.lineWidth = 3.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s2, 0, 5); ctx.restore(); };
  lab('Long', SW, tL); lab('Short', ST, tS);
}
async function sHero(t) {                                     // 32 .. 35: hero with the promise
  hide(); const tA = on(58, 'Attention (hero)'), tP = on(59, 'PRO (hero)'), u = seg(t, 32, 35);
  const im = await img('W', (Math.floor((t - 32) * 30) + 101) % NW); faceDraw(SW, im);
  place(SW, 1.38, -.28 + .025 * Math.sin(t * 1.3), 0, lerp(-.78, -.56, u), lerp(.03, 0, u), .94); camera(lerp(-1.25, -1.05, u), -.75, lerp(7.9, 7.4, u), .05, -.5, 0, 26);
  shoot({ tint: .7, blur: 9 }); ctx.drawImage(pc, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 900, 0); g.addColorStop(0, 'rgba(3,3,4,.75)'); g.addColorStop(1, 'rgba(3,3,4,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 900, H);
  wordmark(t, 110, 500, 120, tA, tP, 'left');
  line(t, [{ s: 'First', t: on(60, 'First edit in 24 hours.') }, { s: 'edit', t: wt(61) }, { s: 'in', t: wt(62) }, { s: '24', t: on(63, '24'), g: true }, { s: 'hours.', t: wt(64), g: true }], 114, 640, { size: 70, w: 600, align: 'left' });
}
function sAvail(t) {                                          // 35 .. 38
  slideBg(t, 5); const sc = lerp(1, 1.03, seg(t, 35, 38)); ctx.save(); ctx.translate(960, 540); ctx.scale(sc, sc); ctx.translate(-960, -540);
  drawMark(ctx, 960, 190, 104, oC(seg(t, 35, 35.5)));
  line(t, [{ s: 'Available', t: on(65, 'Available') }, { s: 'today', t: on(66, 'today'), g: true }], 960, 480, { size: 150, w: 700 });
  line(t, [{ s: 'powerstudios', t: on(68, 'powerstudios') }, { s: '.online', t: on(69, '.online'), fill: '#FF6A55' }], 960, 720, { size: 150, w: 700, gap: 0 });
  const p = seg(t, wt(69) + .1, wt(69) + .6); if (p > 0) { ctx.fillStyle = grad(360, 1560); ctx.globalAlpha = oC(p); rrect(ctx, 960 - 600 * oC(p), 790, 1200 * oC(p), 8, 4); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
}
function sBlack(t) {                                          // 38 .. 40: the pause
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); const t1 = on(72, 'One more thing.'); const a = 1 - seg(t, 39.85, 40.05);
  line(t, [{ s: 'One', t: t1 }, { s: 'more', t: wt(73) }, { s: 'thing.', t: wt(74) }], 960, 556, { size: 50, w: 500, a, rise: 8, blur: 5, dur: .3 });
}
async function sYours(t) {                                    // 40 .. 44: it's your footage. raw, then the wipe back to the finished edit
  hide(); const tI = on(75, 'It’s'), tY = on(76, 'your (screen switches to RAW)'), tF = on(77, 'footage.'), tW = C.T_WIPE, f = pp((t - 40) * 30, NR);
  const [fin, raw] = await Promise.all([img('W', f), img('R', f)]); const x = SW.fx, wp = ioC(seg(t, tW, tW + .95));
  if (t < tY) faceDraw(SW, fin, 0); else { faceDraw(SW, raw, 0); if (wp > 0) { const wx = wp * 1010 - 25; x.save(); x.beginPath(); x.rect(0, 0, wx, 540); x.clip(); x.drawImage(fin, 0, 0, 960, 540); x.restore();
      if (wp < 1) { const g = x.createLinearGradient(wx - 70, 0, wx + 8, 0); g.addColorStop(0, 'rgba(255,90,70,0)'); g.addColorStop(.85, 'rgba(255,120,90,.55)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(wx - 70, 0, 78, 540); } const a = avg(fin); SW.setGlow(lerp(avg(raw)[0], a[0], wp), lerp(avg(raw)[1], a[1], wp), lerp(avg(raw)[2], a[2], wp), .55); }
    chip(x, 'RAW', 770, 34, false, seg(t, tY + .05, tY + .3) * (1 - seg(wp, .8, .95))); if (wp > .12) chip(x, 'PRO', 46, 34, true, seg(wp, .12, .4)); SW.tex.needsUpdate = true; }
  const u = seg(t, 40, 44), sw = t >= tY ? 1 - oE(seg(t, tY, tY + .35)) : 0;
  place(SW, 0, -.3 + .02 * Math.sin(t * 1.3), 0, lerp(-.2, .12, ioC(u)), 0, 1 + .012 * sw); camera(0, -.1, lerp(7.9, 7.2, u), 0, -.78, 0);
  shoot({ tint: wp * .7, bg: lerp(.6, 1, wp), bloom: .09 + .1 * sw }); ctx.drawImage(pc, 0, 0); bottomBand(790, 910, .92);
  line(t, [{ s: 'It’s', t: tI }, { s: 'your', t: tY, g: true }, { s: 'footage.', t: tF }], 960, 985, { size: 112, w: 700 });
  fadeBlack(1 - seg(t, 40.0, 40.5)); if (t < tI + .4) line(t, [{ s: 'It’s', t: tI }], 960, 985, { size: 112, w: 700, a: 0 });
}
function sEnd(t) {                                            // 44 .. end: back in the room, the card on the giant screen
  const u = seg(t, C.T_END, C.D), k = t - C.T_END;
  stage(t, lerp(1.0, 1.03, oC(u)), () => { const g = ctx.createLinearGradient(240, 40, 1680, 850); g.addColorStop(0, '#0d0d10'); g.addColorStop(1, '#070708'); ctx.fillStyle = g; ctx.fillRect(240, 40, 1440, 810); ctx.save(); ctx.globalCompositeOperation = 'lighter'; orb(500, 900, 800, 'rgba(227,23,55,A)', .3); orb(1500, 0, 700, 'rgba(255,122,69,A)', .18); ctx.restore();
    drawMark(ctx, 960, 170, 118 * lerp(.8, 1, oB(seg(k, 0, .45))), seg(k, 0, .25));
    line(t, [{ s: 'Send', t: C.T_END + .12 }, { s: 'it', t: C.T_END + .17 }, { s: 'raw.', t: C.T_END + .22 }, { s: 'Get', t: C.T_END + .45 }, { s: 'it', t: C.T_END + .5 }, { s: 'back', t: C.T_END + .55 }, { s: 'Pro.', t: C.T_END + .62, g: true }], 960, 400, { size: 86, w: 700 });
    tx('powerstudios.online', 960, 590, { size: 118, w: 800, p: seg(k, .75, 1.2) });
    tx('First edit in 24 hours. Unlimited revisions.', 960, 730, { size: 44, w: 500, fill: 'rgba(255,255,255,.8)', p: seg(k, 1.05, 1.5), ls: -.5 }); }, 0);
  const fl = seg(k, 0, .5); if (fl < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${.16 * (1 - oC(fl))})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  fadeBlack(seg(t, C.D - .3, C.D - .02));
}
window.boot = async () => {
  C = await (await fetch('cues.json')).json(); WD = C.words; mark = new Image(); mark.src = 'POWER-mark-white-transparent.svg'; await mark.decode();
  for (const w of [500, 600, 700, 800]) await document.fonts.load(`${w} 40px Mont`); noisePat = ctx.createPattern(noise, 'repeat'); return true;
};
window.frame = async (t, q = .93) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.letterSpacing = '0px';
  if (t < 10) await sOpen(t); else if (t < 12.5) sBest(t); else if (t < 17) sHook(t); else if (t < 19) sZero(t); else if (t < 21) await sCaps(t); else if (t < 24) await sM3D(t); else if (t < 28) sBento(t);
  else if (t < 32) await sSizes(t); else if (t < 35) await sHero(t); else if (t < C.T_BLACK) sAvail(t); else if (t < 40) sBlack(t); else if (t < C.T_END) await sYours(t); else sEnd(t);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over'; if (t < C.T_BLACK || t >= 40) grain(t);
  return cv.toDataURL('image/jpeg', q);
};
