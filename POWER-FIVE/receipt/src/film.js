// THE RECEIPT: every frame is a pure function of t. Three.js paper + printer, 2D post (fake DOF, grain), 2D full-screen flashes.
import * as THREE from './three.module.min.js';
const W = 1920, H = 1080, TW = 1536, K = 1536;            // K: texture px per world unit (paper is 1 unit wide)
const INK = '#0c0b10', PAPER = '#f3efe6', RED = '#E31737', YEL = '#FFD400', NB = '#0B0B0D';
const PMARK = 'M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z';
let C, B, out, octx, gl, renderer, scene, cam, paperF, paperB, geo, tex, base, texCtx, ROW = {}, TH, KF = [], lights = {}, led, ledMat, grainC, blurA, blurB, dirty = false;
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
function buildReceipt() {
  const r = rng(7), rows = []; let y = 60;
  const add = (name, h, fn) => { rows.push({ y, fn, wob: (r() - .5) * 7, dark: .88 + r() * .12 }); y += h; ROW[name] = y; };
  const txt = (s, size, opt = {}) => (g, yy) => { g.font = `${opt.font || ''} ${size}px ${opt.fam || 'VT'}`; g.textBaseline = 'top'; g.textAlign = opt.align || 'center'; g.save(); g.translate(opt.align == 'left' ? 150 : TW / 2, yy); g.scale(opt.sx || 1, opt.sy || 1); g.fillText(s, 0, 0); g.restore(); };
  const rule = (g, yy) => { for (let x = 150; x < TW - 150; x += 26) g.fillRect(x, yy + 18, 13, 7); };
  const item = (a, q) => { const n = 31 - a.length - q.length - 2; return txt(a + ' ' + '.'.repeat(n) + ' ' + q, 100, { align: 'left' }); };
  add('logo', 330, (g, yy) => dither(g, TW / 2 - 150, yy, 300));
  add('power', 230, txt('POWER', 250, { fam: 'Plex', font: '700', sx: 1.1 }));
  add('studio', 110, txt('CONTENT PRODUCTION STUDIO', 100));
  add('gap', 40, () => { });
  add('order1', 100, txt('ORDER: ONE VIDEO THAT', 100));
  add('order2', 110, txt('STOPS THE SCROLL', 100));
  add('rule', 70, rule);
  const IT = [['HOOK, REWRITTEN', 'x30'], ['DEAD AIR, REMOVED', 'ALL OF IT'], ['COLOUR, GRADED', 'EVERY FRAME'], ['CAPTIONS, TIMED', 'WORD BY WORD'], ['SOUND, DESIGNED', 'EVERY CUT'], ['MOTION + 3D', 'BUILT'], ['STRATEGY', 'PLANNED'], ['POSTING', 'HANDLED'], ['REVISIONS', 'UNLIMITED']];
  IT.forEach((it, i) => add('item' + i, 150, item(it[0], it[1])));
  add('rule2', 80, rule);
  add('total1', 200, txt('TOTAL:', 150, { sy: 1.7, sx: 1.25, fam: 'VT' }));
  add('total', 280, txt('THEIR ATTENTION', 150, { sy: 1.7, sx: 1.25 }));
  add('small1', 130, item('YOUR TIME SPENT', 'NONE'));
  add('small2', 170, item('FIRST EDIT IN', '24 HOURS'));
  ROW.endTop = y;
  add('rule3', 90, rule);
  add('mark', 250, (g, yy) => dither(g, 170, yy + 10, 210));
  add('thanks', 120, txt('THANK YOU. COME AGAIN.', 100)); ROW.thanksY = y - 120;
  add('send', 150, txt('', 118)); ROW.sendY = y - 150;
  add('url', 210, txt('powerstudios.online', 172)); 
  add('barcode', 240, (g, yy) => { const q = rng(99); let x = 190; while (x < TW - 200) { const w = [5, 5, 9, 14, 20][q() * 5 | 0]; g.fillRect(x, yy + 10, w, 170); x += w + [6, 8, 12, 18][q() * 4 | 0]; } g.font = '60px VT'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('0 000000 000000 0', TW / 2, yy + 182); });
  ROW.end = y + 30; TH = y + 60;
  // ink layer, degraded like a tired thermal head
  const ink = cv(TW, TH), g = ink.getContext('2d'); g.fillStyle = INK;
  for (const R of rows) { g.save(); g.globalAlpha = R.dark; g.translate(R.wob, 0); R.fn(g, R.y); g.restore(); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26000; i++) { g.globalAlpha = .25 + r() * .6; g.fillRect(r() * TW, r() * TH, 1 + r() * 3, 1 + r() * 2); }               // dropout specks
  for (let i = 0; i < 9; i++) { g.globalAlpha = .12 + r() * .3; g.fillRect(140 + r() * (TW - 280), 0, 2 + r() * 3, TH); }                      // dead-dot streaks (vertical)
  for (let yy = 0; yy < TH; yy += 9 + r() * 30) { g.globalAlpha = .05 + r() * .16; g.fillRect(0, yy, TW, 2 + r() * 5); }                          // print-head banding
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // paper
  base = cv(TW, TH); const p = base.getContext('2d'); p.fillStyle = PAPER; p.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 400; i++) { const x = r() * TW, yy = r() * TH, rad = 60 + r() * 260, gr = p.createRadialGradient(x, yy, 0, x, yy, rad); const d = r() < .5; gr.addColorStop(0, d ? 'rgba(120,105,80,.05)' : 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); p.fillStyle = gr; p.fillRect(x - rad, yy - rad, rad * 2, rad * 2); }
  p.lineWidth = 1; for (let i = 0; i < 16000; i++) { const x = r() * TW, yy = r() * TH, a = r() * 6.3, l = 6 + r() * 22; p.strokeStyle = r() < .5 ? 'rgba(90,80,60,.07)' : 'rgba(255,255,255,.22)'; p.beginPath(); p.moveTo(x, yy); p.quadraticCurveTo(x + Math.cos(a) * l * .5 + (r() - .5) * 6, yy + Math.sin(a) * l * .5 + (r() - .5) * 6, x + Math.cos(a) * l, yy + Math.sin(a) * l); p.stroke(); }
  p.filter = 'blur(2.2px)'; p.globalAlpha = .45; p.drawImage(ink, 0, 0); p.filter = 'none'; p.globalAlpha = .93; p.drawImage(ink, 0, 0); p.globalAlpha = 1;   // bleed + ink
  // edges: clear top rows (leading edge) and the serrated tear at the bottom
  p.clearRect(0, 0, TW, 6); p.globalCompositeOperation = 'destination-out'; p.beginPath(); p.moveTo(0, TH);
  for (let x = 0; x <= TW; x += 32) { p.lineTo(x, ROW.end + 2); p.lineTo(x + 16, ROW.end - 20); } p.lineTo(TW, TH); p.closePath(); p.fill(); p.globalCompositeOperation = 'source-over';
  const t = cv(TW, TH); texCtx = t.getContext('2d'); texCtx.drawImage(base, 0, 0); return t;
}
function stampArt() {                                       // the rubber stamp, worn
  const c = cv(760, 300), g = c.getContext('2d'), r = rng(5); g.strokeStyle = g.fillStyle = '#d3122f'; g.lineWidth = 14; g.strokeRect(14, 14, 732, 272); g.lineWidth = 5; g.strokeRect(34, 34, 692, 232);
  g.font = '900 128px Mont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DONE FOR YOU', 380, 158, 640);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.globalAlpha = r() * .9; g.fillRect(r() * 760, r() * 300, 1 + r() * 5, 1 + r() * 3); }
  for (let i = 0; i < 14; i++) { g.globalAlpha = .5; g.beginPath(); g.ellipse(r() * 760, r() * 300, 8 + r() * 40, 3 + r() * 10, r() * 3, 0, 7); g.fill(); } return c;
}
let STAMP;
function endCardTexture(bt) {                               // dynamic end-card marks drawn into the paper texture: marker strike, the reprinted line, the stamp
  const need = bt >= C.strikeA; if (!need && !dirty) return; const y0 = ROW.endTop, g = texCtx;
  g.clearRect(0, y0, TW, TH - y0); g.drawImage(base, 0, y0, TW, TH - y0, 0, y0, TW, TH - y0); dirty = need; tex.needsUpdate = true; if (!need) return;
  const su = eo((bt - C.strikeA) / (C.strikeB - C.strikeA)), yy = ROW.thanksY + 52;                               // red marker strike
  g.strokeStyle = 'rgba(211,18,47,.9)'; g.lineCap = 'round'; g.lineWidth = 17; g.beginPath(); g.moveTo(300, yy + 8); g.quadraticCurveTo(700, yy - 16, lerp(300, 1250, su), lerp(yy + 8, yy - 4, su)); if (su < 1) { g.setLineDash([lerp(0, 980, su), 2000]); } g.stroke(); g.setLineDash([]);
  const n = Math.floor(cl((bt - C.sendA) / (C.sendB - C.sendA)) * 21 + 1e-6), s = 'SEND US YOUR FOOTAGE.'.slice(0, bt >= C.sendA ? n : 0);
  if (s) { g.fillStyle = INK; g.font = '118px VT'; g.textAlign = 'left'; g.textBaseline = 'top'; g.globalAlpha = .95; g.fillText(s, TW / 2 - 21 * 47.2 / 2, ROW.sendY + 6); g.globalAlpha = 1; }
  if (bt >= C.stamp) { const f = (bt - C.stamp) * B * 30, k = 1 + 1.1 * Math.pow(1 - cl(f / 3), 2); g.save(); g.translate(960, ROW.endTop + 215); g.rotate(-.11); g.scale(k, k); g.globalAlpha = cl(.35 + f / 3) * .92; g.globalCompositeOperation = 'multiply'; g.drawImage(STAMP, -380, -150); g.restore(); }
}

// ---------- 3D ----------
const NX = 20, NY = 170, SMAX = 3.4;
function curve(s, flat, t, jerk) {                          // paper profile: rises out of the slot leaning back, arcs over, falls behind. returns angle from vertical
  const live = Math.sin(t * 1.7) * .02 + jerk * .05;
  let phi = .34 + .22 * Math.min(s, .8) + live * s; if (s > .8) phi += Math.min((s - .8) / (.24 + .02 * Math.sin(t * .9)), 2.9);
  const f = .10 * Math.sin(s * 1.7 + t * 1.3 + .6) - .05 + (s > 1.25 ? (s - 1.25) * .5 : 0); return lerp(phi, f, flat);
}
function shapePaper(p, flat, t, jerk) {
  const pos = geo.attributes.position, uv = geo.attributes.uv, send = p / K; let y = 0, z = 0, sp = 0; const N = 4;
  for (let j = 0; j <= NY; j++) {
    const sj = Math.min(SMAX * j / NY, send);
    for (let k = 0; k < N; k++) { const a = sp + (sj - sp) * (k + .5) / N, ph = curve(a, flat, t, jerk), ds = (sj - sp) / N; y += Math.cos(ph) * ds; z -= Math.sin(ph) * ds; if (!flat && y < -.42 && a > 1) { y = -.42; } }
    sp = sj; const v = 1 - (p - sj * K) / TH;
    for (let i = 0; i <= NX; i++) { const u = i / NX, x = u - .5, bow = (flat ? .03 : .012) * (1 - 4 * x * x) * (1 + Math.min(sj, 1) * 1.5) * (sj > .02 ? 1 : sj / .02); pos.setXYZ(j * (NX + 1) + i, x, y, z + bow); uv.setXY(j * (NX + 1) + i, u, v); }
  }
  pos.needsUpdate = uv.needsUpdate = true; geo.computeVertexNormals();
}
function build3D() {
  const glc = cv(1600, 900);   // software GL is the bottleneck: 3D at 1600x900, upscaled in the 2D post
  renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true }); renderer.setSize(1600, 900, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; gl = glc;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x020203); cam = new THREE.PerspectiveCamera(20, W / H, .1, 50);
  tex = new THREE.CanvasTexture(buildReceipt()); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const bc = cv(256, 256), bg = bc.getContext('2d'), r = rng(3); bg.fillStyle = '#808080'; bg.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { bg.strokeStyle = `rgba(${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},.10)`; const x = r() * 256, y = r() * 256, a = r() * 6.3; bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); bg.stroke(); }
  const bump = new THREE.CanvasTexture(bc); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  geo = new THREE.PlaneGeometry(1, 1, NX, NY); { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = a; } }   // rows run bottom-up here, so flip the winding
  paperF = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: .62, metalness: 0, bumpMap: bump, bumpScale: 1.2, side: THREE.FrontSide }));
  const bk = cv(8, 8); bk.getContext('2d').fillStyle = '#e9e5dc'; bk.getContext('2d').fillRect(0, 0, 8, 8);
  paperB = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: .8, side: THREE.BackSide }));
  paperF.castShadow = paperB.castShadow = true; paperF.receiveShadow = true; paperF.frustumCulled = paperB.frustumCulled = false;
  const G = new THREE.Group(); G.add(paperF, paperB); scene.add(G); scene.userData.paper = G;
  // printer
  const dark = new THREE.MeshStandardMaterial({ color: 0x34343c, roughness: .38, metalness: .3 }), darker = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .9 }), steel = new THREE.MeshStandardMaterial({ color: 0xb9bcc4, roughness: .28, metalness: .95 });
  const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; scene.add(b); return b; };
  box(1.56, .40, .34, 0, -.222, .19, dark); box(1.56, .40, .9, 0, -.222, -.50, dark);        // body front + rear, slot between
  box(1.10, .30, .08, 0, -.20, -.02, darker);                                                  // slot throat
  box(1.56, .012, .05, 0, -.018, .335, new THREE.MeshStandardMaterial({ color: 0x2a2a31, roughness: .3, metalness: .6 }));   // front lip highlight
  const sh = new THREE.Shape(); sh.moveTo(-.54, -.03); for (let i = 0; i < 54; i++) { sh.lineTo(-.54 + i * .02, .012); sh.lineTo(-.54 + i * .02 + .01, .034); } sh.lineTo(.54, .012); sh.lineTo(.54, -.03); sh.closePath();
  const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .006, bevelEnabled: false }), steel); bar.position.set(0, -.012, .018); bar.rotation.x = -.34; bar.castShadow = true; scene.add(bar);
  ledMat = new THREE.MeshBasicMaterial({ color: 0x33ff88 }); led = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .008, 20), ledMat); led.position.set(.66, -.018, .24); scene.add(led);
  const dc = cv(512, 512), dg = dc.getContext('2d'), q = rng(11); dg.fillStyle = '#17120f'; dg.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { dg.strokeStyle = `rgba(${q() < .5 ? '255,220,180' : '0,0,0'},${q() * .07})`; dg.lineWidth = 1 + q() * 3; const y = q() * 512; dg.beginPath(); dg.moveTo(0, y); dg.bezierCurveTo(170, y + (q() - .5) * 30, 340, y + (q() - .5) * 30, 512, y + (q() - .5) * 20); dg.stroke(); }
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace; dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(3, 3);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: dt, roughness: .38, metalness: .1 })); desk.rotation.x = -Math.PI / 2; desk.position.y = -.422; desk.receiveShadow = true; scene.add(desk);
  lights.hemi = new THREE.HemisphereLight(0xbfd0ff, 0x1a0e08, .5); scene.add(lights.hemi);
  const key = lights.key = new THREE.SpotLight(0xfff0dc, 25, 12, .5, .7, 1.6); key.position.set(-1.9, 2.6, 2.4); key.target.position.set(0, .2, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.radius = 4; key.shadow.camera.near = 1; key.shadow.camera.far = 9; scene.add(key, key.target);
  lights.rim = new THREE.PointLight(0xff2244, 9, 6, 1.8); lights.rim.position.set(2.2, .5, -.6); scene.add(lights.rim);
  lights.sheen = new THREE.PointLight(0xffffff, 2.2, 4, 1.6); scene.add(lights.sheen);
  lights.led = new THREE.PointLight(0x33ff88, .25, 1.2, 2); lights.led.position.set(.66, .05, .3); scene.add(lights.led);
}
function buildKF() {
  const h = C.header, M = 112, k = (b, name) => KF.push([b, ROW[name] + M]);
  KF.push([h.start, 0]); k(h.logo, 'logo'); k(h.power, 'power'); k(h.studio, 'studio'); k(h.order1, 'order1'); k(h.order2, 'order2'); k(h.rule, 'rule'); KF.push([8, ROW.rule + M]);
  C.flashes.forEach((f, i) => k(f.a, 'item' + i)); k(C.rule2, 'rule2'); KF.push([C.rule2 + .5, ROW.rule2 + M]); KF.push([C.rule2 + 1.75, ROW.total1 + M]); k(C.total, 'total'); KF.push([C.totalHold, ROW.total + M]); k(C.small1, 'small1'); k(C.small2, 'small2'); KF.push([C.endFeedA, ROW.small2 + M]); KF.push([C.endFeedB, ROW.end]);
}
function feed(bt) {                                         // paper fed out (texture px), stepping on sixteenths; returns [p, jerk]
  if (bt <= KF[0][0]) return [0, 0]; const L = KF[KF.length - 1]; if (bt >= L[0]) return [L[1], 0];
  let i = 0; while (KF[i + 1][0] <= bt) i++; const a = KF[i], b = KF[i + 1], u = (bt - a[0]) / (b[0] - a[0]); if (a[1] == b[1]) return [a[1], 0];
  if (a[0] == C.endFeedA) return [lerp(a[1], b[1], eio(u)), Math.sin(u * 40) * .3];
  const n = Math.max(1, Math.round((b[0] - a[0]) * 4)), x = u * n, fr = x - Math.floor(x), st = eo(fr / .5); return [lerp(a[1], b[1], (Math.floor(x) + st) / n), fr < .5 ? Math.sin(fr / .5 * Math.PI) : 0];
}
const hh = (t, s) => Math.sin(t * 1.13 + s) * .5 + Math.sin(t * 2.31 + s * 2.7) * .3 + Math.sin(t * 4.7 + s * 5.1) * .12;   // hand-held wander
function render3D(t, bt) {
  const [p, jerk] = feed(bt), tearU = ss(C.tear, C.tear + .6, bt), lift = eio((bt - C.tear - .25) / (C.liftEnd - C.tear - .25)), flat = lift;
  endCardTexture(bt); shapePaper(Math.max(p, 1), flat, t, jerk);
  // camera: slow macro drift, a nudge in on every finished line, wide for the total, steady for the end card
  let push = 0; for (const f of C.flashes) push += .16 * Math.exp(-Math.max(0, bt - f.b) * 1.1) * (bt >= f.b ? 1 : 0) + .10 * ss(f.a - 1.2, f.a, bt) * (bt < f.a ? 1 : 0);
  const wide = ss(C.rule2 - .5, C.rule2 + 2.5, bt) * (1 - ss(C.totalHold - .6, C.totalHold + .8, bt) * .8), intro = 1 - ss(1, 7.5, bt);
  const d = 2.62 - .30 * ss(8, 35, bt) * (1 - wide) - push + wide * .5 - intro * .75 - .0 * lift, el = lerp(.44, .50, wide) + intro * .10;
  const tg = new THREE.Vector3(lerp(.03, 0, wide) + intro * .16, lerp(.25, .47, wide) - intro * .16 + lift * .08, -.10);
  tg.x += hh(t, 1) * .012; tg.y += hh(t, 2) * .010; cam.position.set(tg.x + Math.sin(t * .23) * .10 + hh(t, 3) * .01, tg.y + Math.sin(el) * d + hh(t, 4) * .01, tg.z + Math.cos(el) * d); cam.up.set(Math.sin(hh(t, 5) * .012), 1, 0); cam.lookAt(tg);
  const stampF = (bt - C.stamp) * B * 30; if (stampF >= 0 && stampF < 8) { cam.position.y += Math.sin(stampF * 2.1) * .012 * Math.exp(-stampF * .5); cam.rotateZ(Math.sin(stampF * 2.6) * .006 * Math.exp(-stampF * .5)); }
  cam.updateMatrixWorld(true);
  // paper pose: locked to the printer, then torn sideways and lifted to face the lens
  const G = scene.userData.paper; G.position.set(0, 0, 0); G.quaternion.identity();
  if (bt >= C.tear) {
    const fw = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), upv = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), rt = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const q1 = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.10 + hh(t, 7) * .02, .07 + hh(t, 8) * .03, -.025 + hh(t, 9) * .012)));
    const sc = (ROW.end - ROW.endTop) / K * .5 - .01, pc = cam.position.clone().addScaledVector(fw, 2.42).addScaledVector(upv, hh(t, 6) * .008 - .012).addScaledVector(rt, .01);
    const p1 = pc.clone().sub(new THREE.Vector3(0, sc, 0).applyQuaternion(q1));
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, .13 * tearU)), p0 = new THREE.Vector3(-.05 * tearU, .05 * tearU, .04 * tearU);
    G.quaternion.copy(q0).slerp(q1, lift); G.position.copy(p0).lerp(p1, lift); G.position.y += Math.sin(lift * Math.PI) * .10;
  }
  const lit = ss(1.2, 5.5, bt); lights.key.intensity = 25 * lit * (1 + .03 * hh(t * 3, 9)); lights.hemi.intensity = 1.1 * lit + .012; lights.rim.intensity = 9 * lit;
  lights.sheen.intensity = 2.4 * lit; lights.sheen.position.set(Math.sin(t * .7) * .9, .55 + Math.sin(t * .43) * .25, .9);
  const blink = bt < 3 ? (Math.floor(bt * 2) % 2 == 0 ? 1 : .08) : (bt < 46.5 && feed(bt)[1] > .2 ? .55 : 1); ledMat.color.setRGB(.2 * blink, 1 * blink, .5 * blink); lights.led.intensity = .3 * blink;
  renderer.render(scene, cam);
  // ----- 2D post -----
  octx.filter = 'none'; octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.imageSmoothingQuality = 'high'; octx.drawImage(gl, 0, 0, W, H); const half = blurB.getContext('2d'); half.drawImage(out, 0, 0, W / 4, H / 4);
  const fy = lerp(lerp(lerp(940, 770, ss(2, 7, bt)), 560, wide), 560, lift), near = lerp(330, 520, Math.max(wide, lift)), amt = 1 - .75 * lift;   // focus row (rack focus) and depth of field
  for (const [bl, k] of [[5, 1], [13, 2.1]]) {
    const g = blurA.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.filter = `blur(${bl * amt / 4}px)`; g.drawImage(blurB, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, 0, 0, H / 4), s0 = cl((fy - near * k) / H), s1 = cl((fy - near * k * .45) / H), s2 = cl((fy + near * k * .9) / H), s3 = cl((fy + near * k * 1.7) / H);
    gr.addColorStop(0, '#000'); gr.addColorStop(s0, '#000'); gr.addColorStop(Math.max(s1, s0), 'rgba(0,0,0,0)'); gr.addColorStop(Math.max(s2, s1, s0), 'rgba(0,0,0,0)'); gr.addColorStop(Math.max(s3, s2), '#000'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, W, H); octx.drawImage(blurA, 0, 0, W / 4, H / 4, 0, 0, W, H);
  }
  if (bt < 6) { const v = led.position.clone().project(cam), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, R = 260, gr = octx.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, `rgba(80,255,150,${.5 * blink * (1 - lit * .7)})`); gr.addColorStop(.15, `rgba(60,255,140,${.16 * blink * (1 - lit * .7)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); octx.globalCompositeOperation = 'lighter'; octx.fillStyle = gr; octx.fillRect(x - R, y - R, R * 2, R * 2); octx.globalCompositeOperation = 'source-over'; }
  const vg = octx.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.08); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)'); octx.fillStyle = vg; octx.fillRect(0, 0, W, H);
  grain(t, .07);
}
function grain(t, a) { const f = Math.round(t * 30), r = rng(f * 7919 + 13); octx.globalAlpha = a; octx.globalCompositeOperation = 'overlay'; octx.drawImage(grainC, -(r() * 512 | 0), -(r() * 512 | 0)); octx.globalCompositeOperation = 'source-over'; octx.globalAlpha = 1; }

// ---------- flashes (2D, full colour) ----------
function cover(g, im, z = 1, ox = 0, oy = 0, x = 0, y = 0, w = W, h = H) { const s = Math.max(w / im.width, h / im.height) * z, dw = im.width * s, dh = im.height * s; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(im, x + (w - dw) / 2 + ox, y + (h - dh) / 2 + oy, dw, dh); g.restore(); }
const F = n => String(n).padStart(3, '0'), mont = (g, px, wt = 900) => { g.font = `${wt} ${px}px Mont`; };
function chip(g, s, x, y, bg = RED, fg = '#fff', px = 46) { mont(g, px, 800); g.textBaseline = 'middle'; g.textAlign = 'left'; const w = g.measureText(s).width + px * 1.1; g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, w, px * 1.7, 12); g.fill(); g.fillStyle = fg; g.fillText(s, x + px * .55, y + px * .9); return w; }
const FL = {
  async hook(g, f, n) {
    cover(g, await img(`clips/lux30/${F(f)}.jpg`), 1.06 + f * .003); g.fillStyle = 'rgba(8,6,10,.45)'; g.fillRect(0, 0, W, H);
    const A = 'So, um, today I wanted to', Bt = 'NOBODY TELLS YOU THIS.'; let s, good = false;
    if (f < 5) s = A.slice(0, 9 + f * 4); else if (f < 9) s = A.slice(0, Math.max(0, 25 - (f - 4) * 7)); else { s = Bt.slice(0, (f - 8) * 4); good = true; }
    mont(g, 118); g.textAlign = 'left'; g.textBaseline = 'middle'; const x0 = 200, y = 610, w = g.measureText(s).width;
    if (good && s.length >= Bt.length) { g.fillStyle = YEL; g.fillRect(x0 - 24, y - 84, w + 48, 164); g.fillStyle = NB; } else g.fillStyle = good ? '#fff' : 'rgba(255,255,255,.8)';
    g.fillText(s, x0, y); if (!(good && s.length >= Bt.length)) { g.fillStyle = RED; g.fillRect(x0 + w + 10, y - 66, 16, 132); }
    chip(g, 'HOOK  v' + Math.min(30, 27 + Math.floor(f / 3)), 200, 410, f >= 9 ? RED : '#333', '#fff', 52);
  },
  async deadair(g, f, n) {
    const k = Math.min(5, Math.floor(f / 3)), idx = [2, 8, 13, 17, 20, 23][k]; cover(g, await img(`clips/raw10/${F(idx)}.jpg`), [1.02, 1.22, 1.06, 1.3, 1.1, 1.24][k], [0, -40, 30, -20, 0, 40][k], [0, 40, 10, 60, 20, 50][k]);
    if (f % 3 == 0) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, W, H); }
    let x = 210; const y = 900, seg = 150, gap = 90; g.fillStyle = 'rgba(11,11,13,.82)'; g.beginPath(); g.roundRect(170, y - 34, 1580, 128, 18); g.fill();
    for (let i = 0; i < 7; i++) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, seg, 60, 8); g.fill(); x += seg + 8; if (i < 6) { const gone = k > i || (k == i && f % 3 >= 1 && i < 5) ? 1 : 0; if (!gone) { g.fillStyle = RED; g.beginPath(); g.roundRect(x, y, gap, 60, 8); g.fill(); x += gap + 8; } } }
    chip(g, 'DEAD AIR  CUT ' + (k + 1), 170, 90, YEL, NB, 56);
  },
  async colour(g, f, n) {
    const raw = await img(`clips/raw30/${F(f)}.jpg`), lux = await img(`clips/lux30/${F(Math.min(29, f + 4))}.jpg`), wx = lerp(.12, .88, eio(f / (n - 1))) * W;
    g.filter = 'saturate(.55) contrast(.9) brightness(1.05)'; cover(g, raw, 1.28, -60, 30); g.filter = 'saturate(1.25) contrast(1.08)'; g.save(); g.beginPath(); g.rect(0, 0, wx, H); g.clip(); cover(g, lux, 1.02); g.restore(); g.filter = 'none';
    g.fillStyle = '#fff'; g.fillRect(wx - 4, 0, 8, H); g.beginPath(); g.arc(wx, H / 2, 34, 0, 7); g.fill(); g.fillStyle = NB; g.beginPath(); g.moveTo(wx - 16, H / 2); g.lineTo(wx - 4, H / 2 - 12); g.lineTo(wx - 4, H / 2 + 12); g.moveTo(wx + 16, H / 2); g.lineTo(wx + 4, H / 2 - 12); g.lineTo(wx + 4, H / 2 + 12); g.fill();
    if (wx > 520) chip(g, 'GRADED', 90, 90, RED, '#fff', 56); if (wx < W - 420) chip(g, 'RAW', W - 290, 90, '#222', '#fff', 56);
  },
  async captions(g, f, n) {
    g.filter = 'saturate(1.2) contrast(1.05)'; cover(g, await img(`clips/luke30/${F(f * 2)}.jpg`), 1.04 + f * .002); g.filter = 'none'; const gr = g.createLinearGradient(0, 500, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.7)'); g.fillStyle = gr; g.fillRect(0, 500, W, 580);
    const WD = ['AWARE', 'OF', 'MY', 'HABITS'], at = [0, 5, 8, 11]; mont(g, 136); g.textBaseline = 'middle'; g.textAlign = 'left'; const sp = 44, ws = WD.map(w => g.measureText(w).width); let x = (W - ws.reduce((a, b) => a + b, 0) - sp * 3) / 2;
    WD.forEach((w, i) => { if (f >= at[i]) { const k = 1 + .35 * Math.pow(1 - cl((f - at[i]) / 3), 2), cur = i == 3 || f < (at[i + 1] ?? 99); g.save(); g.translate(x + ws[i] / 2, 850); g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = NB; g.lineWidth = 18; g.strokeText(w, -ws[i] / 2, 0); g.fillStyle = cur ? YEL : '#fff'; g.fillText(w, -ws[i] / 2, 0); g.restore(); } x += ws[i] + sp; });
  },
  async sound(g, f, n) {
    cover(g, await img(`clips/lux30/${F(10 + f)}.jpg`), 1.1); g.fillStyle = 'rgba(11,11,13,.72)'; g.fillRect(0, 0, W, H);
    const r = rng(42), N = 96, bw = 1680 / N, ph = (f + 1) / n, cuts = [.14, .36, .58, .80], hitNow = cuts.findIndex(c => Math.abs(c - ph) < .5 / n + .012);
    for (let i = 0; i < N; i++) { const u = i / N, dc = Math.min(...cuts.map(c => u >= c ? u - c : 9)), env = .16 + .84 * Math.exp(-dc * 22), hgt = (40 + r() * 330) * env + 24, x = 120 + i * bw, on = u <= ph; g.fillStyle = on ? (dc < .012 ? YEL : RED) : 'rgba(255,255,255,.28)'; g.beginPath(); g.roundRect(x, 560 - hgt * (on ? 1.12 : 1), bw - 5, hgt * (on ? 2.24 : 2), 4); g.fill(); }
    cuts.forEach((c, i) => { const x = 120 + c * 1680; g.fillStyle = c <= ph ? YEL : 'rgba(255,255,255,.5)'; g.fillRect(x - 3, 110, 6, 900); mont(g, 44, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CUT', x, 80); });
    g.fillStyle = '#fff'; g.fillRect(120 + ph * 1680 - 4, 130, 8, 860); if (hitNow >= 0) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, H); }
  },
  async motion(g, f, n) {
    const a = f < 9; g.filter = 'saturate(1.35) contrast(1.12)'; cover(g, await img(a ? `clips/lc30/${F(f)}.jpg` : `clips/sb30/${F((f - 9) * 2)}.jpg`), 1.02 + (a ? f : f - 9) * .012); g.filter = 'none';
    const ang = f * .16 + .5, cx = a ? 1400 : 520, cy = 540, S = 250, P = []; for (let i = 0; i < 8; i++) { let x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1; const c = Math.cos(ang), s = Math.sin(ang); [x, z] = [x * c - z * s, x * s + z * c];[y, z] = [y * Math.cos(.5) - z * Math.sin(.5), y * Math.sin(.5) + z * Math.cos(.5)]; const pz = 3.6 / (3.6 + z); P.push([cx + x * S * pz, cy + y * S * pz]); }
    g.strokeStyle = a ? YEL : '#fff'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) { g.moveTo(...P[i]); g.lineTo(...P[i | b]); } g.stroke(); g.fillStyle = RED; for (const p of P) { g.save(); g.translate(...p); g.rotate(.785); g.fillRect(-13, -13, 26, 26); g.restore(); }
    chip(g, a ? '3D' : 'MOTION', a ? 140 : W - 520, 880, a ? YEL : RED, a ? NB : '#fff', 64);
  },
  async strategy(g, f, n) {
    g.fillStyle = YEL; g.fillRect(0, 0, W, H); g.fillStyle = NB; mont(g, 110); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('THIS WEEK', 110, 150);
    const D = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], T = ['HOOKS', 'SCRIPT', 'SHOOT', 'EDIT', 'SHORTS', 'POST', 'POST'], cw = 232, x0 = 110;
    D.forEach((d, i) => { const x = x0 + i * (cw + 12); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, 250, cw, 720, 16); g.fill(); g.fillStyle = NB; mont(g, 50, 800); g.textAlign = 'center'; g.fillText(d, x + cw / 2, 305);
      const u = cl((f - i * 1.5 + .5) / 2); if (u > 0) { const k = eo(u), hh2 = (i % 2 ? 380 : 520) * k; g.fillStyle = i % 3 == 2 ? NB : RED; g.beginPath(); g.roundRect(x + 16, 360 + (i % 2 ? 120 : 0), cw - 32, hh2, 12); g.fill(); if (k > .7) { g.fillStyle = '#fff'; mont(g, 44, 800); g.fillText(T[i], x + cw / 2, 420 + (i % 2 ? 120 : 0)); } } });
  },
  async posting(g, f, n) {
    g.fillStyle = RED; g.fillRect(0, 0, W, H); const th = [3, 40, 75];
    for (let i = 0; i < 3; i++) { const y = 120 + i * 290, done = f >= 2 + i * 3, fl = cl((f - (2 + i * 3)) / 2), sy = done ? Math.max(.12, Math.abs(1 - 2 * (1 - fl) * .5)) : 1; g.fillStyle = 'rgba(11,11,13,.92)'; g.beginPath(); g.roundRect(210, y, 1500, 250, 26); g.fill(); cover(g, await img(`clips/raw10/${F(th[i])}.jpg`), 1.5, -40, 30, 240, y + 30, 338, 190);
      g.fillStyle = '#fff'; mont(g, 62, 800); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(['SHORT 01', 'SHORT 02', 'LONG FORM'][i], 630, y + 125);
      g.save(); g.translate(1420, y + 125); g.scale(1, sy); g.fillStyle = done ? '#fff' : YEL; g.beginPath(); g.roundRect(-250, -62, 500, 124, 62); g.fill(); g.fillStyle = done ? RED : NB; mont(g, 54, 900); g.textAlign = 'center'; g.fillText(done ? 'POSTED' : 'SCHEDULED', 0, 4); g.restore(); }
  },
  async revisions(g, f, n) {
    cover(g, await img(`clips/lux30/${F(22)}.jpg`), 1.08); g.fillStyle = 'rgba(11,11,13,.5)'; g.fillRect(0, 0, W, H);
    [['v2', 470, 420, -.16], ['v3', 960, 640, .09], ['v4', 1450, 430, -.07]].forEach(([s, x, y, a], i) => { const ff = f - i * 4; if (ff < 0) return; const k = 1 + 1.2 * Math.pow(1 - cl(ff / 2.5), 2), last = i == 2; g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.lineWidth = 20; g.strokeStyle = last ? YEL : RED; g.fillStyle = last ? YEL : RED; if (last) { g.beginPath(); g.roundRect(-250, -170, 500, 340, 28); g.fill(); g.fillStyle = NB; } else { g.beginPath(); g.roundRect(-250, -170, 500, 340, 28); g.stroke(); } mont(g, 250); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 14); g.restore(); });
  },
};

window.boot = async (cues) => {
  C = cues; B = C.B; await Promise.all(['118px VT', '700 250px Plex', '900 100px Mont', '800 50px Mont'].map(f => document.fonts.load(f))); await document.fonts.ready;
  out = cv(W, H); octx = out.getContext('2d'); document.body.appendChild(out); blurA = cv(W / 4, H / 4); blurB = cv(W / 4, H / 4); STAMP = stampArt();
  grainC = cv(W + 512, H + 512); const gg = grainC.getContext('2d'), id = gg.createImageData(grainC.width, grainC.height), r = rng(1); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - .5) * 200; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gg.putImageData(id, 0, 0);
  build3D(); buildKF(); window.dbg = { renderer, tex, lights, THREE, paperF }; return { TH, ROW, KF };
};
window.frame = async (i, q) => { const T0 = performance.now();
  const t = i / C.FPS, bt = t / B, fl = C.flashes.find(f => i >= f.fa && i < f.fb);
  if (fl) { octx.filter = 'none'; octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.fillStyle = '#000'; octx.fillRect(0, 0, W, H); octx.save(); await FL[fl.name](octx, i - fl.fa, fl.fb - fl.fa); octx.restore(); octx.filter = 'none'; grain(t, .04); }
  else render3D(t, bt);
  const d = out.toDataURL('image/jpeg', q); window.lastMs = performance.now() - T0; return d;
};
