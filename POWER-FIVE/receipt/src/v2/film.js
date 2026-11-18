// THE RECEIPT v2: every frame is a pure function of the frame index. Three.js hero printer + coiling paper, depth-driven DOF in the 2D post, 2D full-colour flashes, pinned end card.
import * as THREE from './three.module.min.js';
const W = 1920, H = 1080, TW = 1536, K = 1536;            // K: texture px per world unit (paper is 1 unit wide)
const INK = '#0c0b10', PAPER = '#f3efe6', RED = '#E31737', YEL = '#FFD400', NB = '#0B0B0D';
const PMARK = 'M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z';
const BX = 30;                                              // x of the end-card set (a dark steel board), far from the printer set
let endTex, endCtx, mFend, C, B, out, octx, gl, renderer, scene, cam, geo, tex, base, texCtx, ROW = {}, TH, KF = [], L = {}, ledMat, grainC, cA, cB, cM, cocMat, P3 = {}, dirty = false, STAMP, SPLAT;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, ss = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const imgs = {}; function img(p) { return imgs[p] || (imgs[p] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + p)); i.src = p; })); }

// ---------- receipt texture ----------
function dither(ctx, x0, y0, size) {                      // the P mark as a Bayer-dithered thermal logo
  const n = 100, c = cv(n, n), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, n, n); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#6a6a6a');
  g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = gr; g.fill(new Path2D(PMARK), 'evenodd'); g.fillStyle = '#000'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill();
  const d = g.getImageData(0, 0, n, n).data, M = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], px = size / n; ctx.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = d[(y * n + x) * 4] / 255; if (v < (M[(y & 3) * 4 + (x & 3)] + .5) / 16 * .98 + .02 || v < .08) ctx.fillRect(x0 + x * px, y0 + y * px, px + .3, px + .3); }
}
const LM = 150;                                             // left/right print margin
function buildReceipt() {
  const r = rng(7), rows = []; let y = 60;
  const add = (name, h, fn) => { rows.push({ y, fn, wob: (r() - .5) * 7, dark: .88 + r() * .12 }); y += h; ROW[name] = y; };
  const txt = (s, size, opt = {}) => (g, yy) => { g.font = `${opt.font || ''} ${size}px ${opt.fam || 'VT'}`; g.textBaseline = 'top'; g.textAlign = opt.align || 'center'; g.save(); g.translate(opt.align == 'left' ? LM : opt.align == 'right' ? TW - LM : TW / 2, yy); g.scale(opt.sx || 1, opt.sy || 1); g.fillText(s, 0, 0); g.restore(); };
  const two = (a, b, size) => (g, yy) => { txt(a, size, { align: 'left' })(g, yy); txt(b, size, { align: 'right' })(g, yy); };
  const rule = (g, yy) => { for (let x = LM; x < TW - LM; x += 26) g.fillRect(x, yy + 18, 13, 7); };
  const item = (a, q) => { const n = 31 - a.length - q.length - 2; return txt(a + ' ' + '.'.repeat(n) + ' ' + q, 100, { align: 'left' }); };
  add('logo', 330, (g, yy) => dither(g, TW / 2 - 150, yy, 300));
  add('power', 230, txt('POWER', 250, { fam: 'Plex', font: '700', sx: 1.1 }));
  add('studio', 110, txt('CONTENT PRODUCTION STUDIO', 100));
  add('rule0', 64, rule);
  add('cash1', 96, two('CASHIER: POWER', 'ITEMS: 9', 86));
  add('cash2', 112, two('TABLE: YOUR CHANNEL', 'TODAY, 02:47 AM', 86));
  add('order1', 100, txt('ORDER: ONE VIDEO THAT', 100));
  add('order2', 110, txt('STOPS THE SCROLL', 100));
  add('rule', 70, rule);
  const IT = [['HOOK, REWRITTEN', 'x30'], ['DEAD AIR, REMOVED', 'ALL OF IT'], ['COLOUR, GRADED', 'EVERY FRAME'], ['CAPTIONS, TIMED', 'WORD BY WORD'], ['SOUND, DESIGNED', 'EVERY CUT'], ['MOTION + 3D', 'BUILT'], ['STRATEGY', 'PLANNED'], ['POSTING', 'HANDLED'], ['REVISIONS', 'UNLIMITED']];
  IT.forEach((it, i) => add('item' + i, 150, item(it[0], it[1])));
  add('rule2', 80, rule);
  add('total1', 200, txt('TOTAL:', 150, { sy: 1.7, sx: 1.25 }));
  add('total', 290, txt('THEIR ATTENTION', 150, { sy: 1.7, sx: 1.25 }));
  add('saved', 130, item('YOU SAVED', 'YOUR WEEKEND'));
  add('first', 130, item('FIRST EDIT IN', '24 HOURS'));
  add('tip', 170, item('TIP', 'SEND IT RAW'));
  add('gag1', 124, item('ATTENTION', 'NON-REFUNDABLE'));
  add('gag2', 190, txt("(THEY WON'T WANT IT BACK)", 100));
  ROW.endTop = y;
  add('rule3', 100, rule);
  add('mark', 250, (g, yy) => dither(g, 170, yy + 10, 210));
  add('thanks', 120, txt('THANK YOU. COME AGAIN.', 100)); ROW.thanksY = y - 120;
  add('send', 150, txt('', 118)); ROW.sendY = y - 150;
  add('url', 196, txt('powerstudios.online', 172));
  add('firstedit', 130, txt('First edit in 24 hours.', 100));
  add('rule4', 70, rule);
  add('next', 112, txt('NEXT VIDEO: SAME AGAIN?', 100));
  add('boxes', 150, (g, yy) => { g.font = '100px VT'; g.textBaseline = 'top'; g.textAlign = 'left'; g.lineWidth = 8; g.strokeStyle = '#000'; for (const x of [430, 880]) { g.strokeRect(x, yy + 12, 72, 72); g.fillText('YES', x + 100, yy); } }); ROW.boxY = y - 150;
  add('barcode', 236, (g, yy) => { const q = rng(99); let x = 190; while (x < TW - 200) { const w = [5, 5, 9, 14, 20][q() * 5 | 0]; g.fillRect(x, yy + 10, w, 160); x += w + [6, 8, 12, 18][q() * 4 | 0]; } g.font = '60px VT'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('0 000000 000000 0', TW / 2, yy + 172); });
  add('copy', 120, txt('* CUSTOMER COPY *', 100));
  ROW.end = y + 34; TH = y + 64;
  const ink = cv(TW, TH), g = ink.getContext('2d'); g.fillStyle = INK;                       // ink layer, degraded like a tired thermal head
  for (const R of rows) { g.save(); g.globalAlpha = R.dark; g.translate(R.wob, 0); R.fn(g, R.y); g.restore(); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 30000; i++) { g.globalAlpha = .25 + r() * .6; g.fillRect(r() * TW, r() * TH, 1 + r() * 3, 1 + r() * 2); }               // dropout specks
  for (let i = 0; i < 9; i++) { g.globalAlpha = .10 + r() * .25; g.fillRect(140 + r() * (TW - 280), 0, 2 + r() * 3, TH); }                     // dead-dot streaks
  for (let yy = 0; yy < TH; yy += 9 + r() * 30) { g.globalAlpha = .05 + r() * .14; g.fillRect(0, yy, TW, 2 + r() * 5); }                         // print-head banding
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  base = cv(TW, TH); const p = base.getContext('2d'); p.fillStyle = PAPER; p.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 500; i++) { const x = r() * TW, yy = r() * TH, rad = 60 + r() * 260, gr = p.createRadialGradient(x, yy, 0, x, yy, rad); const d = r() < .5; gr.addColorStop(0, d ? 'rgba(120,105,80,.05)' : 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); p.fillStyle = gr; p.fillRect(x - rad, yy - rad, rad * 2, rad * 2); }
  p.lineWidth = 1; for (let i = 0; i < 20000; i++) { const x = r() * TW, yy = r() * TH, a = r() * 6.3, l = 6 + r() * 22; p.strokeStyle = r() < .5 ? 'rgba(90,80,60,.07)' : 'rgba(255,255,255,.22)'; p.beginPath(); p.moveTo(x, yy); p.quadraticCurveTo(x + Math.cos(a) * l * .5 + (r() - .5) * 6, yy + Math.sin(a) * l * .5 + (r() - .5) * 6, x + Math.cos(a) * l, yy + Math.sin(a) * l); p.stroke(); }
  p.filter = 'blur(2.2px)'; p.globalAlpha = .45; p.drawImage(ink, 0, 0); p.filter = 'none'; p.globalAlpha = .93; p.drawImage(ink, 0, 0); p.globalAlpha = 1;
  // edges: clear top rows (leading edge); torn bottom: serrations from the bar, each tooth a little different, with stray fibres
  p.clearRect(0, 0, TW, 6); p.globalCompositeOperation = 'destination-out'; p.beginPath(); p.moveTo(0, TH);
  for (let x = 0; x <= TW; x += 30) { p.lineTo(x + (r() - .5) * 6, ROW.end + 2 + r() * 5); p.lineTo(x + 15 + (r() - .5) * 8, ROW.end - 14 - r() * 14); } p.lineTo(TW, TH); p.closePath(); p.fill(); p.globalCompositeOperation = 'source-over';
  p.strokeStyle = 'rgba(243,239,230,.9)'; p.lineWidth = 1.6; for (let i = 0; i < 260; i++) { const x = r() * TW, yy = ROW.end - 14 + r() * 10; p.beginPath(); p.moveTo(x, yy); p.lineTo(x + (r() - .5) * 14, yy + 6 + r() * 16); p.stroke(); }
  const t = cv(TW, TH); texCtx = t.getContext('2d'); texCtx.drawImage(base, 0, 0); return t;
}
function stampArt() {
  const c = cv(760, 300), g = c.getContext('2d'), r = rng(5); g.strokeStyle = g.fillStyle = '#d3122f'; g.lineWidth = 14; g.strokeRect(14, 14, 732, 272); g.lineWidth = 5; g.strokeRect(34, 34, 692, 232);
  g.font = '900 128px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DONE FOR YOU', 380, 158, 640);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.globalAlpha = r() * .9; g.fillRect(r() * 760, r() * 300, 1 + r() * 5, 1 + r() * 3); }
  for (let i = 0; i < 14; i++) { g.globalAlpha = .5; g.beginPath(); g.ellipse(r() * 760, r() * 300, 8 + r() * 40, 3 + r() * 10, r() * 3, 0, 7); g.fill(); } return c;
}
function splatArt() {                                       // ink thrown out by the stamp
  const c = cv(1300, 760), g = c.getContext('2d'), r = rng(21); g.fillStyle = '#d3122f';
  for (let i = 0; i < 170; i++) { const a = r() * 6.283, d = 1 + Math.pow(r(), 1.6) * 1.1, x = 650 + Math.cos(a) * 400 * d * .95, y = 380 + Math.sin(a) * 170 * d, s = 2 + Math.pow(r(), 3) * 15; g.globalAlpha = .55 + r() * .4; g.beginPath(); g.ellipse(x, y, s * (1 + r() * 1.6), s, a, 0, 7); g.fill(); if (r() < .3) { g.beginPath(); g.ellipse(x + Math.cos(a) * s * 3, y + Math.sin(a) * s * 3, s * .4, s * .3, a, 0, 7); g.fill(); } } return c;
}
function endCardTexture(bt) {                               // marker strike, the reprinted line, the ticked boxes, the stamp and its splatter, drawn into the paper texture
  const y0 = ROW.endTop, g = endCtx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, TW, TH - y0); g.drawImage(base, 0, y0, TW, TH - y0, 0, 0, TW, TH - y0); endTex.needsUpdate = true; g.translate(0, -y0); if (bt < C.strikeA) return;
  const su = eo((bt - C.strikeA) / (C.strikeB - C.strikeA)), yy = ROW.thanksY + 52;
  g.strokeStyle = 'rgba(211,18,47,.9)'; g.lineCap = 'round'; g.lineWidth = 17; g.beginPath(); g.moveTo(300, yy + 8); g.quadraticCurveTo(700, yy - 16, 1250, yy - 4); g.setLineDash([lerp(0, 980, su), 2000]); g.stroke(); g.setLineDash([]);
  const n = Math.floor(cl((bt - C.sendA) / (C.sendB - C.sendA)) * 21 + 1e-6), s = 'SEND US YOUR FOOTAGE.'.slice(0, bt >= C.sendA ? n : 0);
  if (s) { g.fillStyle = INK; g.font = '118px VT'; g.textAlign = 'left'; g.textBaseline = 'top'; g.globalAlpha = .95; g.fillText(s, TW / 2 - 21 * 47.2 / 2, ROW.sendY + 6); g.globalAlpha = 1; }
  [[C.tick1, 430], [C.tick2, 880]].forEach(([tb, x]) => { if (bt < tb) return; const u = eo((bt - tb) / .35), y = ROW.boxY + 48; g.lineWidth = 15; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x + 30, y + 30); g.lineTo(x + 100, y - 58); g.setLineDash([u * 150, 400]); g.stroke(); g.setLineDash([]); });
  if (bt >= C.stamp) { const f = (bt - C.stamp) * B * 30, k = 1 + 1.3 * Math.pow(1 - cl(f / 3), 2), sx = 960, sy = ROW.endTop + 222; g.save(); g.translate(sx, sy); g.rotate(-.11); g.globalCompositeOperation = 'multiply';
    if (f >= 2) { const e = .55 + .45 * eo((f - 2) / 5); g.globalAlpha = .9; g.drawImage(SPLAT, -650 * e, -380 * e, 1300 * e, 760 * e); }
    g.scale(k, k); g.globalAlpha = cl(.35 + f / 3) * .94; g.drawImage(STAMP, -380, -150); g.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- paper ----------
const NX = 16, NY = 300, SMAX = 3.8, FLAT = .88, RIN = .055, DTURN = .013;
function shapePaper(p, mode, t, jerk) {                     // mode 0: out of the printer (rises leaning back, the leading end rolls forward into a growing coil). mode 1: pinned flat on the board, bottom edge lifting
  const pos = geo.attributes.position, uv = geo.attributes.uv, send = p / K; let y = mode ? 0 : -.02, z = 0, sp = 0, phi = mode ? 0 : .33 + Math.sin(t * 1.7) * .012 + jerk * .02; const N = 3;
  for (let j = 0; j <= NY; j++) {
    const sj = Math.min(SMAX * j / NY, send);
    for (let k = 0; k < N; k++) {
      const ds = (sj - sp) / N, a = sp + ds * (k + .5);
      if (mode) phi = .75 * Math.exp(-a / .07);
      else { phi += (.10 + jerk * .03) * ds; if (a > FLAT) { const w = Math.max(0, send - a); phi -= ss(FLAT, FLAT + .14, a) * ds / Math.sqrt(RIN * RIN + w * DTURN / Math.PI); } }
      y += Math.cos(phi) * ds; z -= Math.sin(phi) * ds;
    }
    sp = sj; const v = mode ? 1 - (p - sj * K - ROW.endTop) / (TH - ROW.endTop) : 1 - (p - sj * K) / TH, flatK = mode ? 0 : 1 - ss(FLAT - .1, FLAT + .08, sj);
    for (let i = 0; i <= NX; i++) { const u = i / NX, x = u - .5, bow = .012 * (1 - 4 * x * x) * (1 + Math.min(sj, 1) * 1.5) * Math.min(1, sj / .03) * flatK; pos.setXYZ(j * (NX + 1) + i, x, y, z + bow); uv.setXY(j * (NX + 1) + i, u, v); }
  }
  pos.needsUpdate = uv.needsUpdate = true; geo.computeVertexNormals(); return z;
}
// ---------- set ----------
function rrect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function slab(w, d, h, r, bev, mat, x, yTop, z, hole) {     // rounded slab lying in x-z, top face at yTop
  const s = rrect(w - 2 * bev, d - 2 * bev, Math.max(.001, r - bev)); if (hole) s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 10 }); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.set(x, yTop - h + bev, z); m.castShadow = m.receiveShadow = true; return m;
}
function noiseTex(n, a, rep) { const c = cv(n, n), g = c.getContext('2d'), r = rng(n + 3), id = g.createImageData(n, n); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - .5) * 255 * a; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; }
function build3D() {
  const glc = cv(W, H); renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; gl = glc;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x030304); cam = new THREE.PerspectiveCamera(20, W / H, .1, 60);
  // studio environment for reflections: soft boxes painted on an equirect canvas
  const ec = cv(1024, 512), eg = ec.getContext('2d'); eg.fillStyle = '#050506'; eg.fillRect(0, 0, 1024, 512); const box = (x, y, w, h, c) => { const gr = eg.createRadialGradient(x, y, 0, x, y, Math.max(w, h)); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); eg.fillStyle = gr; eg.save(); eg.translate(x, y); eg.scale(w / Math.max(w, h), h / Math.max(w, h)); eg.translate(-x, -y); eg.fillRect(x - 600, y - 600, 1200, 1200); eg.restore(); };
  box(330, 110, 190, 70, 'rgba(255,244,225,1)'); box(700, 150, 60, 150, 'rgba(255,40,70,.9)'); box(120, 200, 50, 120, 'rgba(150,180,255,.5)'); box(560, 60, 260, 40, 'rgba(255,255,255,.75)'); box(900, 230, 70, 30, 'rgba(255,190,120,.8)');
  const et = new THREE.CanvasTexture(ec); et.mapping = THREE.EquirectangularReflectionMapping; et.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(renderer); const ENV = pm.fromEquirectangular(et).texture; P3.env = ENV;   // set per material (not scene.environment): the paper fills most frames and does not need it
  // paper
  tex = new THREE.CanvasTexture(buildReceipt()); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(2, renderer.capabilities.getMaxAnisotropy()); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const fib = cv(256, 256), bg = fib.getContext('2d'), r = rng(3); bg.fillStyle = '#808080'; bg.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { bg.strokeStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},.10)`; const x = r() * 256, y = r() * 256, a = r() * 6.3; bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); bg.stroke(); }
  const bump = new THREE.CanvasTexture(fib); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  geo = new THREE.PlaneGeometry(1, 1, NX, NY); { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = a; } }
  const mF = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: .6, metalness: 0, bumpMap: bump, bumpScale: 1.2, side: THREE.FrontSide, envMapIntensity: .25 }), mB = new THREE.MeshStandardMaterial({ color: 0xe9e5db, roughness: .75, side: THREE.BackSide, envMapIntensity: .25 });
  { const ec2 = cv(TW, TH - ROW.endTop); endCtx = ec2.getContext('2d'); endTex = new THREE.CanvasTexture(ec2); endTex.colorSpace = THREE.SRGBColorSpace; endTex.anisotropy = 4; endTex.wrapS = endTex.wrapT = THREE.ClampToEdgeWrapping; mFend = mF.clone(); mFend.map = endTex; P3.mF = mF; }
  const mk = () => { const G = new THREE.Group(), a = new THREE.Mesh(geo, mF), b = new THREE.Mesh(geo, mB); a.frustumCulled = b.frustumCulled = false; G.add(a, b); return G; };
  P3.paper = mk(); P3.paper.children.forEach(m => { m.castShadow = true; m.receiveShadow = true; }); scene.add(P3.paper);
  // ----- the printer: compact matte black, bevelled slot, chrome tear bar, debossed mark, LED, cable -----
  const pr = new THREE.Group(), matte = new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: .58, metalness: .15, envMapIntensity: .9 }), satin = new THREE.MeshStandardMaterial({ color: 0x2c2c32, roughness: .3, metalness: .85 }), chrome = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: .3, metalness: .9, envMapIntensity: 2.2 }), black = new THREE.MeshStandardMaterial({ color: 0x010101, roughness: .95 }), gloss = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: .16, metalness: .3, envMapIntensity: 1.3 });
  const DY = -.44;                                          // counter height
  pr.add(slab(1.52, 1.22, .40, .13, .035, matte, 0, -.02, -.17));                          // body
  pr.add(slab(1.40, .62, .035, .09, .012, matte, 0, .006, -.46));                           // lid panel
  pr.add(slab(1.44, 1.14, .03, .10, .01, gloss, 0, DY + .028, -.17));                        // gloss foot band
  const hole = new THREE.Path(); hole.moveTo(-.545, -.045); hole.lineTo(.545, -.045); hole.lineTo(.545, .045); hole.lineTo(-.545, .045); hole.closePath();
  pr.add(slab(1.22, .20, .03, .05, .011, satin, 0, .008, 0, hole));                          // bevelled slot bezel
  const cav = new THREE.Mesh(new THREE.BoxGeometry(1.09, .02, .09), black); cav.position.set(0, -.022, 0); pr.add(cav);
  const sh = new THREE.Shape(); sh.moveTo(-.54, -.03); for (let i = 0; i < 54; i++) { sh.lineTo(-.54 + i * .02, .014); sh.lineTo(-.54 + i * .02 + .01, .036); } sh.lineTo(.54, .014); sh.lineTo(.54, -.03); sh.closePath();
  const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .006, bevelEnabled: false }), chrome); bar.position.set(0, 0, .034); bar.rotation.x = -.33; bar.castShadow = true; pr.add(bar);
  const mc = cv(256, 256), mg = mc.getContext('2d'); mg.scale(2.56, 2.56); mg.fillStyle = '#fff'; mg.fill(new Path2D(PMARK), 'evenodd'); mg.beginPath(); mg.arc(82, 82, 9, 0, 7); mg.fill();
  const mt = new THREE.CanvasTexture(mc), deb = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .14, metalness: .5, alphaMap: mt, transparent: true, envMapIntensity: 1.8 })); deb.rotation.x = -Math.PI / 2; deb.position.set(-.5, -.0195, .27); pr.add(deb);   // POWER mark debossed (gloss in matte) on the deck
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .014, 28), satin); btn.position.set(.42, -.016, .27); pr.add(btn);
  ledMat = new THREE.MeshBasicMaterial({ color: 0x33ff88 }); const led = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .006, 18), ledMat); led.position.set(.58, -.018, .27); pr.add(led); P3.led = led;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.1, .008, .004), chrome); strip.position.set(0, -.2, .441); pr.add(strip);
  const cab = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.45, -.3, -.78), new THREE.Vector3(.5, DY + .02, -1.05), new THREE.Vector3(.95, DY + .02, -1.25), new THREE.Vector3(1.6, DY + .02, -.9), new THREE.Vector3(2.5, DY + .02, -1.5), new THREE.Vector3(4.5, DY + .02, -1.3)]), 80, .022, 10), new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: .5 })); cab.castShadow = true; pr.add(cab);
  scene.add(pr); P3.printer = pr;
  // mirror twins under a slightly transparent counter = real-looking reflections
  const mir = new THREE.Group(); const prm = pr.clone(); prm.traverse(o => { o.castShadow = false; }); const pm2 = mk(); mir.add(prm, pm2); mir.scale.y = -1; mir.position.y = 2 * DY; scene.add(mir); P3.mirPaper = pm2; P3.mir = mir;
  const wc = cv(1024, 1024), wg = wc.getContext('2d'), q = rng(11); wg.fillStyle = '#24160d'; wg.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) { const d = q() < .5; wg.strokeStyle = d ? `rgba(8,4,2,${.05 + q() * .22})` : `rgba(150,96,52,${.03 + q() * .12})`; wg.lineWidth = .6 + q() * 3.2; const y = q() * 1024, k = (q() - .5) * 26; wg.beginPath(); wg.moveTo(0, y); wg.bezierCurveTo(340, y + k, 680, y - k, 1024, y + (q() - .5) * 8); wg.stroke(); }
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(4, 4); wt.anisotropy = 2;
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshStandardMaterial({ map: wt, roughness: .4, metalness: .05, transparent: true, opacity: .84, envMapIntensity: .7 })); counter.rotation.x = -Math.PI / 2; counter.position.set(0, DY, 0); counter.receiveShadow = true; scene.add(counter);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ color: 0x000000 })); under.rotation.x = -Math.PI / 2; under.position.set(0, DY - 3, 0); scene.add(under);
  const br = rng(77); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.05 + br() * .09, 14, 10), new THREE.MeshBasicMaterial({ color: [0xffb060, 0xff2244, 0xffe2b0][i % 3] })); m.material.color.multiplyScalar(.5 + br() * .5); m.position.set(-5 + br() * 10, .2 + br() * 2.4, -6.5 - br() * 3); scene.add(m); }   // practicals, far out of focus
  // ----- end-card set: dark brushed-steel board, magnet -----
  const sc = cv(1024, 1024), sg = sc.getContext('2d'); sg.fillStyle = '#17181b'; sg.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 5000; i++) { sg.strokeStyle = q() < .5 ? `rgba(0,0,0,${q() * .35})` : `rgba(190,200,215,${q() * .09})`; sg.lineWidth = .5 + q() * 1.5; const y = q() * 1024, x = q() * 1024, l = 80 + q() * 500; sg.beginPath(); sg.moveTo(x, y); sg.lineTo(x + l, y + (q() - .5) * 3); sg.stroke(); }
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(5, 5);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ map: st, roughness: .42, metalness: .75, envMapIntensity: .55 })); board.position.set(BX, .5, 0); board.receiveShadow = true; scene.add(board);
  const mag = new THREE.Group(), mb = new THREE.Mesh(new THREE.CylinderGeometry(.062, .066, .034, 40), new THREE.MeshStandardMaterial({ color: 0xd3122f, roughness: .22, metalness: .1, envMapIntensity: 1.3 })); mb.rotation.x = Math.PI / 2; mb.castShadow = true; mag.add(mb);
  const mtop = new THREE.Mesh(new THREE.CircleGeometry(.036, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3, alphaMap: mt, transparent: true })); mtop.position.z = .0175; mag.add(mtop); scene.add(mag); P3.mag = mag;
  // lights
  scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial && !o.material.map?.isCanvasTexture || (o.material && o.material.isMeshStandardMaterial && o.geometry !== geo)) { o.material.envMap = ENV; } });
  L.hemi = new THREE.HemisphereLight(0xbfd0ff, 0x1a0e08, .5); scene.add(L.hemi);
  const key = L.key = new THREE.SpotLight(0xfff0dc, 30, 14, .5, .75, 1.6); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -.0005; key.shadow.radius = 5; key.shadow.camera.near = 1; key.shadow.camera.far = 10; scene.add(key, key.target);
  L.rim = new THREE.PointLight(0xff2244, 10, 7, 1.8); scene.add(L.rim);
  L.back = new THREE.SpotLight(0xcfe0ff, 26, 12, .6, .8, 1.6); scene.add(L.back, L.back.target);
  cocMat = new THREE.ShaderMaterial({ uniforms: { focus: { value: 2.6 }, nearR: { value: .6 }, farR: { value: .8 }, safe: { value: .1 } }, side: THREE.DoubleSide, blending: THREE.NoBlending,
    vertexShader: 'varying float vz; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vz = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float focus, nearR, farR, safe; varying float vz; void main(){ float d = vz - focus; float c = d > 0.0 ? clamp((d - safe) / farR, 0.0, 1.0) : clamp((-d - safe) / nearR, 0.0, 1.0); gl_FragColor = vec4(0.0, 0.0, 0.0, c); }' });
}
function buildKF() {
  const h = C.header, M = 112, k = (b, name) => KF.push([b, ROW[name] + M]);
  KF.push([h.start, 0]); k(h.logo, 'logo'); k(h.power, 'power'); k(h.studio, 'studio'); k(h.rule0, 'rule0'); k(h.cash1, 'cash1'); k(h.cash2, 'cash2'); k(h.order1, 'order1'); k(h.order2, 'order2'); k(h.rule, 'rule'); KF.push([8, ROW.rule + M]);
  for (let i = 0; i < 6; i++) k(C.flashes[i].a, 'item' + i); C.triple.forEach((b, i) => k(b, 'item' + (6 + i))); KF.push([31, ROW.item8 + M]);
  k(C.rule2, 'rule2'); k(C.total1, 'total1'); KF.push([C.total1 + .5, ROW.total1 + M]); k(C.total, 'total'); KF.push([C.total + 1, ROW.total + M]); k(C.saved, 'saved'); k(C.first, 'first'); k(C.tip, 'tip');
  KF.push([C.gag1a, ROW.tip + M]); k(C.gag1, 'gag1'); KF.push([C.gag2a, ROW.gag1 + M]); k(C.gag2, 'gag2'); KF.push([C.endFeedA, ROW.gag2 + M]); KF.push([C.endFeedB, ROW.end]);
}
function feed(bt) {                                         // paper fed out (texture px), stepping on sixteenths (eighths for the total); returns [p, jerk]
  if (bt <= KF[0][0]) return [0, 0]; const Lk = KF[KF.length - 1]; if (bt >= Lk[0]) return [Lk[1], 0];
  let i = 0; while (KF[i + 1][0] <= bt) i++; const a = KF[i], b = KF[i + 1], u = (bt - a[0]) / (b[0] - a[0]); if (a[1] == b[1]) return [a[1], 0];
  if (a[0] == C.endFeedA) return [lerp(a[1], b[1], eio(u)), Math.sin(u * 40) * .3];
  const slow = a[0] >= C.rule2 && b[0] <= C.total, n = Math.max(1, Math.round((b[0] - a[0]) * (slow ? 2 : 4))), x = u * n, fr = x - Math.floor(x), st = eo(fr / .5); return [lerp(a[1], b[1], (Math.floor(x) + st) / n), fr < .5 ? Math.sin(fr / .5 * Math.PI) * (slow ? 1.6 : 1) : 0];
}
const hh = (t, s) => Math.sin(t * 1.13 + s) * .5 + Math.sin(t * 2.31 + s * 2.7) * .3 + Math.sin(t * 4.7 + s * 5.1) * .12;
// camera poses: [beat, tx, ty, tz, dist, elevation, azimuth]
const POSES = () => [[0, 0, -.06, -.1, 6.4, .30, -.62], [2.2, 0, -.02, -.1, 5.6, .31, -.50], [6.2, .02, .25, -.1, 2.66, .44, -.10], [31, .02, .25, -.1, 2.44, .44, .06], [33.6, 0, .40, -.1, 3.45, .41, .16], [35.6, 0, .38, -.1, 3.3, .41, .13], [37.2, .01, .27, -.1, 2.5, .44, .05],
  [40.6, .01, .25, -.1, 2.5, .44, -.05], [43.6, .01, .25, -.1, 2.36, .44, -.09], [44.9, .01, .25, -.1, 2.36, .44, -.09], [46.6, 0, .34, -.05, 3.2, .42, -.20], [47.1, 0, .12, .0, 2.25, .50, -.30], [48, 0, .14, .0, 2.1, .50, -.34]];
function camAt(t, bt) {
  const Pz = POSES(); let i = 0; while (i < Pz.length - 2 && Pz[i + 1][0] <= bt) i++; const a = Pz[i], b = Pz[i + 1], u = eio((bt - a[0]) / (b[0] - a[0])), v = a.map((x, k) => lerp(x, b[k], u));
  let push = 0; for (const f of C.flashes) if (bt >= f.b) push += .13 * Math.exp(-(bt - f.b) * 1.2); if (bt >= C.total) push += .30 * (1 - Math.exp(-(bt - C.total) * 2.2)) * (1 - ss(36.6, 37.4, bt));
  const d = v[4] - push, el = v[5], az = v[6] + Math.sin(t * .23) * .03, tg = new THREE.Vector3(v[1] + hh(t, 1) * .010, v[2] + hh(t, 2) * .008, v[3]);
  cam.position.set(tg.x + Math.sin(az) * Math.cos(el) * d + hh(t, 3) * .008, tg.y + Math.sin(el) * d + hh(t, 4) * .008, tg.z + Math.cos(az) * Math.cos(el) * d); cam.up.set(Math.sin(hh(t, 5) * .010), 1, 0); cam.lookAt(tg); return tg;
}
function render3D(i, t, bt) {
  const board = i >= C.cutF, [p, jerk] = feed(bt); if (board) endCardTexture(bt); P3.paper.children[0].material = board ? mFend : P3.mF;
  const G = P3.paper, key = L.key; G.position.set(0, 0, 0); G.quaternion.identity(); let focusPt, fibres = null, coc;
  if (!board) {
    shapePaper(Math.max(p, 1), 0, t, jerk); const tg = camAt(t, bt);
    const u = cl((bt - C.tearA) / (C.tearB - C.tearA)); if (bt >= C.tearA) {                       // progressive rip: the sheet pivots about the point still held by the bar, the torn side lifting away
      const xf = lerp(.52, -.52, eio(u)), th = .30 * eio(u), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.10 * u, 0, th)), pv = new THREE.Vector3(xf, 0, 0); G.quaternion.copy(q); G.position.copy(pv).sub(pv.clone().applyQuaternion(q)); G.position.z += .03 * u; fibres = { xf, u };
    }
    P3.mirPaper.position.copy(G.position); P3.mirPaper.quaternion.copy(G.quaternion); P3.mir.visible = true;
    const lit = ss(0, .45, bt); key.position.set(-1.9, 2.7, 2.5); key.target.position.set(0, .2, 0); key.intensity = 32 * lit * (1 + .03 * hh(t * 3, 9)); L.hemi.intensity = .55 * lit; L.rim.position.set(2.3, .5, -.7); L.rim.intensity = 11 * lit;
    L.back.position.set(1.2, 2.2, -3.2); L.back.target.position.set(0, 0, 0); L.back.intensity = 30 * lit; key.position.x += Math.sin(t * .7) * .5;   // the key drifts a little: a moving sheen on the paper
    const blink = bt < 2 ? (Math.floor(bt * 2) % 2 == 0 ? 1 : .1) : (jerk > .2 ? .5 : 1); ledMat.color.setRGB(.2 * blink, 1 * blink, .5 * blink); 
    P3.mag.visible = false; focusPt = new THREE.Vector3(0, lerp(.02, .30, ss(1.5, 6, bt)) * (bt >= 46.6 ? lerp(1, .1, ss(46.6, 47.2, bt)) : 1), lerp(.2, -.1, ss(1.5, 6, bt)));
    coc = { nearR: lerp(1.6, .55, ss(2, 6, bt)), farR: lerp(2.2, .9, ss(2, 6, bt)), safe: lerp(.5, .16, ss(2, 6, bt)) };
  } else {
    const tau = (i - C.cutF) / 30, zf = shapePaper(ROW.end, 1, t, 0), cardH = (ROW.end - ROW.endTop) / K, swing = tau < .13 ? -1.0 * Math.pow(1 - tau / .13, 2) : -.05 * Math.exp(-(tau - .13) * 12) * Math.abs(Math.sin((tau - .13) * 34));
    const piv = new THREE.Vector3(0, cardH + .25, 0), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(swing, 0, -.022)); G.quaternion.copy(q); G.position.copy(new THREE.Vector3(BX, 0, .004 - zf)).add(piv).sub(piv.clone().applyQuaternion(q));
    P3.mir.visible = false; P3.mag.visible = tau >= .10; const mk = 1 + 1.4 * Math.pow(1 - cl((tau - .10) / .10), 2); P3.mag.position.set(BX + .0, cardH - .035, .024 + (mk - 1) * .5); P3.mag.scale.setScalar(1); P3.mag.rotation.z = -.2;
    const sf = (bt - C.stamp) * B * 30, jolt = sf >= 0 && sf < 12 ? Math.exp(-sf * .35) : 0, slapJ = tau < .4 ? Math.exp(-tau * 9) * (tau > .12 ? 1 : 0) : 0, push = ss(48, 60, bt);
    const tg = new THREE.Vector3(BX + .01 + hh(t, 1) * .006, cardH * .5 + .035 + hh(t, 2) * .006 + Math.sin(sf * 2.1) * .022 * jolt + Math.sin(tau * 50) * .012 * slapJ, 0), d = 3.6 - .16 * push - .05 * jolt, az = .16 - .06 * push, el = .05;
    cam.position.set(tg.x + Math.sin(az) * d, tg.y + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.up.set(Math.sin(-.018 + hh(t, 5) * .006 + Math.sin(sf * 2.7) * .012 * jolt), 1, 0); cam.lookAt(tg);
    key.position.set(BX - 2.2, 2.6, 3.4); key.target.position.set(BX, .5, 0); key.intensity = 34; L.hemi.intensity = .5; L.rim.position.set(BX + 2.0, .2, 1.0); L.rim.intensity = 7; L.back.position.set(BX + 1.5, 3, 2.5); L.back.target.position.set(BX, .5, 0); L.back.intensity = 8;
    key.position.x += Math.sin(t * .7) * .5; focusPt = new THREE.Vector3(BX, cardH * .5, 0); coc = { nearR: .5, farR: .6, safe: .22 };
  }
  key.target.updateMatrixWorld(); L.back.target.updateMatrixWorld(); cam.updateMatrixWorld(true);
  renderer.setViewport(0, 0, W, H); renderer.setClearColor(0x000000, 1); scene.overrideMaterial = null; renderer.render(scene, cam);
  octx.filter = 'none'; octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.drawImage(gl, 0, 0);
  // depth pass -> circle of confusion in alpha (quarter-size viewport), then two blur levels masked by it
  cocMat.uniforms.focus.value = -focusPt.clone().applyMatrix4(cam.matrixWorldInverse).z; cocMat.uniforms.nearR.value = coc.nearR; cocMat.uniforms.farR.value = coc.farR; cocMat.uniforms.safe.value = coc.safe;
  const qw = W / 4, qh = H / 4; renderer.setViewport(0, 0, qw, qh); renderer.setScissor(0, 0, qw, qh); renderer.setScissorTest(true); renderer.setClearColor(0x000000, 1); const bgk = scene.background; scene.background = null; scene.overrideMaterial = cocMat; P3.mir.visible = false; renderer.render(scene, cam); scene.overrideMaterial = null; scene.background = bgk; renderer.setScissorTest(false);
  const m = cM.getContext('2d'); m.globalCompositeOperation = 'copy'; m.filter = 'blur(1.5px)'; m.drawImage(gl, 0, H - qh, qw, qh, 0, 0, qw, qh); m.filter = 'none';
  const a = cA.getContext('2d'); a.globalCompositeOperation = 'copy'; a.filter = 'blur(2.2px)'; a.drawImage(out, 0, 0, W / 2, H / 2); a.filter = 'none'; a.globalCompositeOperation = 'destination-in'; a.drawImage(cM, 0, 0, W / 2, H / 2); a.globalCompositeOperation = 'destination-atop';
  const a2 = cB.getContext('2d'); a2.globalCompositeOperation = 'copy'; a2.filter = 'blur(3.2px)'; a2.drawImage(out, 0, 0, qw, qh); a2.filter = 'none'; a2.globalCompositeOperation = 'destination-in'; a2.drawImage(cM, 0, 0); a2.drawImage(cM, 0, 0); a2.drawImage(cM, 0, 0);
  octx.drawImage(cA, 0, 0, W, H); octx.drawImage(cA, 0, 0, W, H); octx.drawImage(cB, 0, 0, W, H);
  if (!board) {
    const blinkA = bt < 2 ? (Math.floor(bt * 2) % 2 == 0 ? 1 : .1) : 1, v = P3.led.position.clone().project(cam), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, R = 150, gr = octx.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, `rgba(80,255,150,${.55 * blinkA})`); gr.addColorStop(.12, `rgba(60,255,140,${.2 * blinkA})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); octx.globalCompositeOperation = 'lighter'; octx.fillStyle = gr; octx.fillRect(x - R, y - R, R * 2, R * 2); octx.globalCompositeOperation = 'source-over';
    if (fibres) { const r = rng(5), dur = (C.tearB - C.tearA) * B; octx.lineCap = 'round'; for (let k = 0; k < 90; k++) { const x0 = .52 - 1.04 * r(), uk = (.52 - x0) / 1.04, age = (eio(fibres.u) - uk) * dur * 1.6, vx = (r() - .5) * .5, vy = .25 + r() * .6, vz = .1 + r() * .5, ln = .008 + r() * .02, an = r() * 6.3; if (age <= 0 || age > .5) continue;
        const pt = new THREE.Vector3(x0 + vx * age, .03 + vy * age - 1.6 * age * age, .03 + vz * age), p1 = pt.clone().project(cam), p2 = pt.clone().add(new THREE.Vector3(Math.cos(an + age * 9) * ln, Math.sin(an + age * 9) * ln, 0)).project(cam); octx.strokeStyle = `rgba(245,240,228,${.9 * (1 - age / .5)})`; octx.lineWidth = 1.4 + r() * 1.6; octx.beginPath(); octx.moveTo((p1.x + 1) / 2 * W, (1 - p1.y) / 2 * H); octx.lineTo((p2.x + 1) / 2 * W, (1 - p2.y) / 2 * H); octx.stroke(); } }
  }
  const vg = octx.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, H * 1.1); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); octx.fillStyle = vg; octx.fillRect(0, 0, W, H);
  if (bt < .3) { octx.fillStyle = `rgba(0,0,0,${1 - bt / .3})`; octx.fillRect(0, 0, W, H); }
  grain(t, .06);
}
function grain(t, a) { const f = Math.round(t * 30), r = rng(f * 7919 + 13); octx.globalAlpha = a; octx.globalCompositeOperation = 'overlay'; octx.drawImage(grainC, -(r() * 512 | 0), -(r() * 512 | 0)); octx.globalCompositeOperation = 'source-over'; octx.globalAlpha = 1; }

// ---------- flashes (2D, full colour): each a clear before -> after with one big label ----------
function cover(g, im, z = 1, ox = 0, oy = 0, x = 0, y = 0, w = W, h = H) { const s = Math.max(w / im.width, h / im.height) * z, dw = im.width * s, dh = im.height * s; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(im, x + (w - dw) / 2 + ox, y + (h - dh) / 2 + oy, dw, dh); g.restore(); }
const F = n => String(Math.max(0, Math.round(n))).padStart(3, '0'), mont = (g, px, wt = 900) => { g.font = `${wt} ${px}px Mont`; };
function chip(g, s, x, y, bg = RED, fg = '#fff', px = 46, right = false) { mont(g, px, 800); g.textBaseline = 'middle'; g.textAlign = 'left'; const w = g.measureText(s).width + px * 1.1; if (right) x -= w; g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, w, px * 1.7, px * .28); g.fill(); g.fillStyle = fg; g.fillText(s, x + px * .55, y + px * .9); return w; }
function label(g, n, s, f) { const k = eo((f + 1) / 3); g.save(); g.translate(-40 * (1 - k), 0); g.globalAlpha = k; const w = chip(g, String(n).padStart(2, '0'), 70, 60, RED, '#fff', 70); chip(g, s, 70 + w + 14, 60, '#fff', NB, 70); g.restore(); }
const shade = (g, a) => { g.fillStyle = `rgba(8,6,10,${a})`; g.fillRect(0, 0, W, H); };
const FL = {
  async hook(g, f, n) {
    cover(g, await img(`clips/lux30/${F(f * .8)}.jpg`), 1.05 + f * .002); shade(g, .5); label(g, 1, 'HOOK, REWRITTEN', f);
    const A = 'So, um, today I wanted to', Bt = 'NOBODY TELLS YOU THIS.'; let s, good = false;
    if (f < 6) s = A; else if (f < 11) s = A.slice(0, Math.max(0, 25 - (f - 5) * 6)); else { s = Bt.slice(0, (f - 10) * 4); good = true; } const done = good && s.length >= Bt.length;
    mont(g, 118); g.textAlign = 'left'; g.textBaseline = 'middle'; const x0 = 190, y = 640, w = g.measureText(s).width;
    if (done) { const k = 1 + .08 * Math.pow(1 - cl((f - 16) / 3), 2); g.save(); g.translate(x0 + w / 2, y); g.scale(k, k); g.fillStyle = YEL; g.fillRect(-w / 2 - 26, -86, w + 52, 168); g.fillStyle = NB; g.fillText(s, -w / 2, 0); g.restore(); }
    else { g.fillStyle = good ? '#fff' : 'rgba(255,255,255,.72)'; g.fillText(s, x0, y); if (!good && f < 6) { g.fillStyle = RED; g.fillRect(x0, y + 6, w * cl((f + 1) / 4), 10); } g.fillStyle = RED; g.fillRect(x0 + w + 10, y - 66, 16, 132); }
    chip(g, done ? 'VERSION 30' : good ? 'VERSION 30' : 'VERSION 1', 190, 440, done || good ? RED : '#3a3a40', '#fff', 52);
  },
  async deadair(g, f, n) {
    const closeAt = [7, 11, 15, 19], k = closeAt.filter(c => f >= c).length, jump = [0, 14, 27, 41, 55][k]; cover(g, await img(`clips/raw30/${F(Math.min(59, jump + (f - (k ? closeAt[k - 1] : 0)) * .6))}.jpg`), [1.02, 1.2, 1.05, 1.26, 1.1][k], [0, -40, 30, -20, 0][k], [0, 40, 10, 50, 20][k]);
    if (closeAt.includes(f)) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, W, H); } label(g, 2, 'DEAD AIR, REMOVED', f);
    const seg = 230, gap0 = 120, y = 850, total = 5 * seg + 4 * gap0 + 8 * 10; let x = (W - total) / 2; g.fillStyle = 'rgba(11,11,13,.86)'; g.beginPath(); g.roundRect(x - 40, y - 46, total + 80, 172, 22); g.fill();
    let w = 0; const gaps = closeAt.map(c => gap0 * (1 - eo((f - c + 1) / 3))); const tot = 5 * seg + gaps.reduce((a, b) => a + b + (b > 1 ? 20 : 6), 0); x = (W - tot) / 2;
    for (let i = 0; i < 5; i++) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, seg, 80, 10); g.fill(); x += seg; if (i < 4) { const gp = gaps[i]; if (gp > 1) { x += 10; g.fillStyle = RED; g.beginPath(); g.roundRect(x, y, gp, 80, 8); g.fill(); if (gp > 100) { g.fillStyle = '#fff'; mont(g, 30, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('UM...', x + gp / 2, y + 42); } x += gp + 10; } else x += 6; } }
    chip(g, k < 4 ? `DEAD AIR: ${4 - k}` : 'DEAD AIR: 0', W - 70, 60, k < 4 ? '#3a3a40' : YEL, k < 4 ? '#fff' : NB, 70, true);
  },
  async colour(g, f, n) {
    const raw = await img(`clips/raw30/${F(f * .7)}.jpg`), lux = await img(`clips/lux30/${F(f * .7)}.jpg`), wx = lerp(-.02, 1.02, eio((f - 5) / 15)) * W;
    g.filter = 'saturate(.5) contrast(.86) brightness(1.08)'; cover(g, raw, 1.04); g.filter = 'saturate(1.3) contrast(1.1)'; g.save(); g.beginPath(); g.rect(0, 0, wx, H); g.clip(); cover(g, lux, 1.04); g.restore(); g.filter = 'none';
    if (wx > 0 && wx < W) { g.fillStyle = '#fff'; g.fillRect(wx - 5, 0, 10, H); g.beginPath(); g.arc(wx, H / 2, 40, 0, 7); g.fill(); }
    label(g, 3, 'COLOUR, GRADED', f); chip(g, wx > W * .5 ? 'GRADED' : 'RAW', W - 70, 60, wx > W * .5 ? RED : '#3a3a40', '#fff', 70, true);
  },
  async captions(g, f, n) {
    g.filter = 'saturate(1.2) contrast(1.05)'; cover(g, await img(`clips/luke30/${F(f * 1.5)}.jpg`), 1.04 + f * .002); g.filter = 'none'; const gr = g.createLinearGradient(0, 480, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.78)'); g.fillStyle = gr; g.fillRect(0, 480, W, 600); label(g, 4, 'CAPTIONS, TIMED', f);
    const WD = ['AWARE', 'OF', 'MY', 'HABITS'], at = [3, 9, 14, 19]; mont(g, 150); g.textBaseline = 'middle'; g.textAlign = 'center'; const sp = 60, ws = WD.map(w => g.measureText(w).width); let x = (W - ws.reduce((a, b) => a + b, 0) - sp * 3) / 2;
    WD.forEach((w, i) => { if (f >= at[i]) { const k = 1 + .22 * Math.pow(1 - cl((f - at[i]) / 3), 2), cur = i == 3 || f < at[i + 1]; g.save(); g.translate(x + ws[i] / 2, 860); g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = NB; g.lineWidth = 20; g.strokeText(w, 0, 0); g.fillStyle = cur ? YEL : '#fff'; g.fillText(w, 0, 0); g.restore(); } x += ws[i] + sp; });
  },
  async sound(g, f, n) {
    cover(g, await img(`clips/lux30/${F(f * .7)}.jpg`), 1.08); shade(g, .74); label(g, 5, 'SOUND, DESIGNED', f);
    const r = rng(42), N = 96, bw = 1680 / N, ph = cl((f + 1) / (n - 3)), cuts = [.16, .38, .60, .82], hit = cuts.findIndex(c => ph >= c && ph - c < 1.2 / (n - 3));
    for (let i = 0; i < N; i++) { const u = i / N, dc = Math.min(...cuts.map(c => u >= c ? u - c : 9)), env = .14 + .86 * Math.exp(-dc * 22), hgt = (36 + r() * 300) * env + 22, x = 120 + i * bw, on = u <= ph; g.fillStyle = on ? (dc < .012 ? YEL : RED) : 'rgba(255,255,255,.26)'; g.beginPath(); g.roundRect(x, 620 - hgt * (on ? 1.1 : 1), bw - 5, hgt * (on ? 2.2 : 2), 4); g.fill(); }
    cuts.forEach((c, i) => { const x = 120 + c * 1680, on = c <= ph; g.fillStyle = on ? YEL : 'rgba(255,255,255,.5)'; g.fillRect(x - 3, 280, 6, 700); mont(g, on ? 50 : 40, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(on ? 'HIT' : 'CUT', x, 245); });
    g.fillStyle = '#fff'; g.fillRect(120 + ph * 1680 - 4, 300, 8, 660); if (hit >= 0) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, H); }
  },
  async motion(g, f, n) {
    const a = f < 13, ff = a ? f : f - 13; g.filter = 'saturate(1.35) contrast(1.12)'; cover(g, await img(a ? `clips/lc30/${F(Math.min(8, ff * .7))}.jpg` : `clips/sb30/${F(ff * 2)}.jpg`), 1.02 + ff * .01); g.filter = 'none';
    const ang = f * .13 + .5, cx = a ? 1380 : 560, cy = 600, S = 240, P = []; for (let i = 0; i < 8; i++) { let x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1; const c = Math.cos(ang), s = Math.sin(ang);[x, z] = [x * c - z * s, x * s + z * c];[y, z] = [y * Math.cos(.5) - z * Math.sin(.5), y * Math.sin(.5) + z * Math.cos(.5)]; const pz = 3.6 / (3.6 + z); P.push([cx + x * S * pz, cy + y * S * pz]); }
    g.strokeStyle = a ? YEL : '#fff'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) { g.moveTo(...P[i]); g.lineTo(...P[i | b]); } g.stroke(); g.fillStyle = RED; for (const p of P) { g.save(); g.translate(...p); g.rotate(.785); g.fillRect(-13, -13, 26, 26); g.restore(); }
    label(g, 6, 'MOTION + 3D', f); chip(g, a ? '3D' : 'MOTION', W - 70, 60, a ? YEL : RED, a ? NB : '#fff', 70, true);
  },
  async strategy(g, f, n) {
    g.fillStyle = YEL; g.fillRect(0, 0, W, H); label(g, 7, 'STRATEGY, PLANNED', f);
    const D = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], T = ['HOOKS', 'SCRIPT', 'SHOOT', 'EDIT', 'SHORTS', 'POST', 'POST'], cw = 232, x0 = 110;
    D.forEach((d, i) => { const x = x0 + i * (cw + 12); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, 250, cw, 740, 16); g.fill(); g.fillStyle = NB; mont(g, 50, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d, x + cw / 2, 305);
      const u = cl((f - i * 1.4) / 2.5); if (u > 0) { const k = eo(u), hh2 = (i % 2 ? 400 : 540) * k; g.fillStyle = i % 3 == 2 ? NB : RED; g.beginPath(); g.roundRect(x + 16, 360 + (i % 2 ? 120 : 0), cw - 32, hh2, 12); g.fill(); if (k > .6) { g.fillStyle = '#fff'; mont(g, 46, 800); g.fillText(T[i], x + cw / 2, 420 + (i % 2 ? 120 : 0)); } } });
  },
  async posting(g, f, n) {
    g.fillStyle = RED; g.fillRect(0, 0, W, H); label(g, 8, 'POSTING, HANDLED', f); const th = [4, 22, 48];
    for (let i = 0; i < 3; i++) { const y = 220 + i * 275, at = 3 + i * 4, done = f >= at + 1, fl = cl((f - at) / 2.5), sy = f < at ? 1 : Math.max(.1, Math.abs(1 - 2 * fl)); g.fillStyle = 'rgba(11,11,13,.94)'; g.beginPath(); g.roundRect(210, y, 1500, 240, 26); g.fill(); cover(g, await img(`clips/raw30/${F(th[i])}.jpg`), 1.25, 0, 20, 240, y + 28, 327, 184);
      g.fillStyle = '#fff'; mont(g, 62, 800); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(['SHORT 01', 'SHORT 02', 'LONG FORM'][i], 620, y + 120);
      g.save(); g.translate(1420, y + 120); g.scale(1, sy); g.fillStyle = done ? '#fff' : YEL; g.beginPath(); g.roundRect(-250, -62, 500, 124, 62); g.fill(); g.fillStyle = done ? RED : NB; mont(g, 54, 900); g.textAlign = 'center'; g.fillText(done ? 'POSTED' : 'SCHEDULED', 0, 4); g.restore(); }
  },
  async revisions(g, f, n) {
    cover(g, await img(`clips/lux30/${F(4)}.jpg`), 1.08); shade(g, .55); label(g, 9, 'REVISIONS, UNLIMITED', f);
    [['v2', 470, 560, -.16], ['v3', 960, 720, .09], ['v4', 1450, 540, -.07]].forEach(([s, x, y, a], i) => { const ff = f - i * 5; if (ff < 0) return; const k = 1 + 1.2 * Math.pow(1 - cl(ff / 2.5), 2), last = i == 2; g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.lineWidth = 20; g.strokeStyle = last ? YEL : RED; g.fillStyle = last ? YEL : RED; g.beginPath(); g.roundRect(-250, -170, 500, 340, 28); if (last) { g.fill(); g.fillStyle = NB; } else g.stroke(); mont(g, 250); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 14); g.restore(); });
  },
};

window.boot = async (cues) => {
  C = cues; B = C.B; await Promise.all(['118px VT', '700 250px Plex', '900 100px Mont', '800 50px Mont'].map(f => document.fonts.load(f))); await document.fonts.ready;
  out = cv(W, H); octx = out.getContext('2d'); document.body.appendChild(out); cA = cv(W / 2, H / 2); cB = cv(W / 4, H / 4); cM = cv(W / 4, H / 4); STAMP = stampArt(); SPLAT = splatArt();
  grainC = cv(W + 512, H + 512); const gg = grainC.getContext('2d'), id = gg.createImageData(grainC.width, grainC.height), r = rng(1); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - .5) * 200; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gg.putImageData(id, 0, 0);
  build3D(); buildKF(); window.dumpTex = () => { const c = cv(768, Math.round((TH - ROW.endTop) / 2)); c.getContext('2d').drawImage(texCtx.canvas, 0, ROW.endTop, TW, TH - ROW.endTop, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }; return { TH, KF: KF.length };
};
window.frame = async (i, q) => {
  const T0 = performance.now(), t = i / C.FPS, bt = t / B, fl = C.flashes.find(f => i >= f.fa && i < f.fb);
  if (fl) { octx.filter = 'none'; octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H); octx.save(); await FL[fl.name](octx, i - fl.fa, fl.fb - fl.fa); octx.restore(); octx.filter = 'none'; grain(t, .04); }
  else render3D(i, t, bt);
  const d = out.toDataURL('image/jpeg', q); window.lastMs = performance.now() - T0; return d;
};
