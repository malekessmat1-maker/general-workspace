// THE MUSEUM OF DEAD VIDEOS: a white-cube gallery in Three.js. Every frame is a pure function of film time t (seconds).
import * as THREE from 'three';
import { Reflector } from './Reflector.js';
const W = 1920, H = 1080, RAD = Math.PI / 180;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3);
const bump = u => (u <= 0 || u >= 1) ? 0 : Math.pow(Math.sin(Math.PI * u), 2);
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
let C, renderer, scene, camera, out, ox, GLc, bloomC, bx, grainC, gx2, screens = [], dyn = [], walkers = [];
const CH = 3.8, WCX = 32, WCZ = 3, AP = 5, SIDE = 2 * AP * Math.tan(22.5 * RAD);       // ceiling height; wing centre, apothem, side width
function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// ---------- camera path ----------
function wingPose(t) {
  const A = C.A, rho = 1.3, s = [C.TW, A[0] + 1, A[1] + 1], e = [A[0], A[1], A[2]];
  const ph = k => k < 3 ? 45 * k + rho * (t - (s[k] + e[k]) / 2) : 135, rr = k => k < 3 ? 2.15 : 1.8 + .32 * sm((t - A[2] - .8) / (C.D - A[2] - .8));
  let phi = ph(0), r = rr(0);
  for (let k = 0; k < 3; k++) { const u = sm((t - A[k]) / 1.0); phi = lerp(phi, ph(k + 1), u); r = lerp(r, rr(k + 1), u); r -= .75 * bump((t - A[k]) / 1.0); }
  return { x: WCX + r * Math.cos(phi * RAD), z: WCZ + r * Math.sin(phi * RAD), yaw: phi, pitch: 0, y: 1.55 };
}
function cam(t) {
  if (t >= C.TW) return wingPose(t);
  const J = 4 - .14 * C.BAR; let x = -4.287 + .14 * Math.min(t, C.DOOR), z = 2.3, yaw = -90, pitch = -.5, b = 0;
  for (let i = 0; i < 6; i++) { const u = (t - (C.A0 + C.BAR * i)) / C.W; x += J * sm(u); b += bump(u); }
  const ti = 1 - sm((t - 1.3) / 2.2); z += 1.9 * b + 2.0 * ti; yaw += 23 * b + 12 * (1 - sm(t / 2.6)); pitch += -6 * b - 1.0 * ti;
  if (t > C.DOOR) { const u = (t - C.DOOR) / C.TD, e = wingPose(C.TW); x = lerp(x, e.x, Math.pow(sm(u), 1.6)); z = lerp(z, e.z, sm(u / .3)); yaw = lerp(-90, e.yaw, sm(u / .25)); pitch = 5 * bump(u / .5); }
  return { x, z, yaw, pitch, y: 1.55 };
}
// ---------- painting helpers (walls are baked: soft light pools and contact shadows are painted, the renderer adds no lights to them) ----------
function panel(wm, hm, ppm) { const c = cv(wm * ppm, hm * ppm), g = c.getContext('2d'); return { c, g, ppm, w: wm, h: hm, X: u => (u + wm / 2) * ppm, Y: v => (hm - v) * ppm }; }
function paintWall(P, warm) {
  const g = P.g, w = P.c.width, h = P.c.height; g.fillStyle = warm ? '#b49d7e' : '#9a9ea5'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.34)'); gr.addColorStop(.3, 'rgba(0,0,0,.06)'); gr.addColorStop(.8, 'rgba(0,0,0,.0)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, h - .012 * P.ppm, w, .012 * P.ppm);                                      // shadow gap at the floor
}
function pool(P, u, v, ru, rv, a, warm) {                                                                                 // light from a ceiling spot: brightest high, falling off down the wall
  const g = P.g; g.save(); g.globalCompositeOperation = 'screen'; g.translate(P.X(u), P.Y(v)); g.scale(ru * P.ppm, rv * P.ppm);
  const gr = g.createRadialGradient(0, -.25, 0, 0, 0, 1); const c = warm ? '255,236,205' : '236,241,248'; gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.5, `rgba(${c},${a * .72})`); gr.addColorStop(.8, `rgba(${c},${a * .22})`); gr.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = gr; g.fillRect(-1.2, -1.2, 2.4, 2.4); g.restore();
}
function shadow(P, u, v, w, h, a = .42) { const g = P.g; g.save(); g.filter = `blur(${.045 * P.ppm}px)`; g.fillStyle = `rgba(20,18,16,${a})`; g.fillRect(P.X(u - w / 2 + .01), P.Y(v + h / 2 - .05), (w - .02) * P.ppm, (h + .03) * P.ppm); g.restore(); }
function engrave(P, s, u, v, fs, font, ls = 0) {
  const g = P.g, x = P.X(u), y = P.Y(v), px = fs * P.ppm; g.font = font.replace('$', px.toFixed(1)); g.textAlign = 'center'; g.letterSpacing = (ls * px).toFixed(1) + 'px';
  const d = Math.max(1.2, px * .022); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(s, x + d, y + d); g.fillStyle = 'rgba(30,32,36,.55)'; g.fillText(s, x - d * .8, y - d * .8); g.fillStyle = '#6f7379'; g.fillText(s, x, y); g.letterSpacing = '0px';
}
function wallMesh(P, group, u = 0, alpha = false) { const m = new THREE.Mesh(new THREE.PlaneGeometry(P.w, P.h), new THREE.MeshBasicMaterial({ map: tex(P.c), alphaTest: alpha ? .5 : 0 })); m.position.set(u, P.h / 2, 0); group.add(m); return m; }
function grp(x, z, rotY) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g); return g; }
const FRAME_MAT = () => new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: .55, metalness: .1 });
function frame(group, u, v, w, h, scr) {
  { const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: frame.sheen || (frame.sheen = sheenTex()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 })); sh.position.set(u, v, .0595); group.add(sh); }                       // a framed screen on a wall
  const f = new THREE.Mesh(new THREE.BoxGeometry(w + .07, h + .07, .055), FRAME_MAT()); f.position.set(u, v, .03); group.add(f);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: scr.tex })); m.position.set(u, v, .0585); group.add(m); scr.mesh = m; return m;
}
function wrap(g, s, maxw) { const out = []; let line = ''; for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxw && line) { out.push(line); line = w; } else line = t; } out.push(line); return out; }
function placard(group, u, v, w, lines, ppm = 900, warm = false) {  // lines: [text, style] with style t(itle) m(edium) c(ause) s(tatus)
  const mg = .075, c0 = cv(10, 10).getContext('2d'); const ST = { t: [.1, 'italic 600 $px Corm', '#111'], m: [.07, '500 $px Corm', '#6a6a6a'], c: [.076, '600 $px Corm', '#15151a'], s: [.082, '600 $px Corm', '#15151a'] };
  const rows = []; let hgt = mg + .03;
  for (const [s, k, sc] of lines) { const [fs0, font, col] = ST[k], fs = fs0 * (sc || 1); c0.font = font.replace('$', (fs * ppm).toFixed(1)); const ls = wrap(c0, s, (w - 2 * mg) * ppm); if (k === 'c' || k === 's') hgt += .05; for (const l of ls) { hgt += fs * 1.16; rows.push([l, fs, font, col, hgt, k]); } if (k === 't') hgt += .015; }
  const h = hgt + mg * .9, c = cv(w * ppm, h * ppm), g = c.getContext('2d'); g.fillStyle = warm ? '#fffaf0' : '#f4f4f1'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = warm ? '#E31737' : '#111'; g.fillRect(mg * ppm, mg * .55 * ppm, .16 * ppm, .012 * ppm);
  for (const [l, fs, font, col, y, k] of rows) { g.font = font.replace('$', (fs * ppm).toFixed(1)); g.textAlign = 'left';
    if (k === 's' && l.startsWith('Status:')) { g.fillStyle = '#6a6a6a'; g.fillText('Status:', mg * ppm, y * ppm); const o = g.measureText('Status: ').width; g.fillStyle = '#c0102c'; g.fillText(l.slice(8), mg * ppm + o, y * ppm); }
    else { g.fillStyle = k === 's' ? '#c0102c' : col; g.fillText(l, mg * ppm, y * ppm); } }
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .018), new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: .8 })); b.position.set(u, v, .009); group.add(b);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(c) })); m.position.set(u, v, .0185); group.add(m); return h;
}
function blob(x, z, rx, rz, a = .5) { const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), new THREE.MeshBasicMaterial({ map: blob.t, transparent: true, depthWrite: false, opacity: a })); m.rotation.x = -Math.PI / 2; m.position.set(x, .004, z); scene.add(m); return m; }
function visitor(x, z, s = 1, tone = 0x17181b) {               // faceless scale figure: a lathed body and a sphere head
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: tone, roughness: .92 });
  const pr = [[0, 0], [.15, 0], [.165, .04], [.135, .5], [.16, .95], [.215, 1.3], [.22, 1.41], [.13, 1.49], [.055, 1.525], [.05, 1.6]].map(p => new THREE.Vector2(p[0], p[1]));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pr, 28), mat); body.scale.z = .62; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.105, 24, 18), mat); head.position.y = 1.68; g.add(head);
  g.scale.setScalar(s); g.position.set(x, 0, z); scene.add(g); g.userData.blob = blob(x, z + .05, .42, .34, .55); return g;
}
// ---------- screens ----------
async function bmp(u) { const r = await fetch(u); if (!r.ok) throw new Error('img ' + u); return createImageBitmap(await r.blob()); }
function screen(w, h, t0, t1, draw) { const c = cv(w, h), s = { c, g: c.getContext('2d'), tex: tex(c), t0, t1, draw, w, h }; s.tex.generateMipmaps = true; screens.push(s); return s; }
const pp = (i, n) => { i = i % (2 * n - 2); return i < n ? i : 2 * n - 2 - i; };                       // ping-pong index
async function seqDraw(s, name, n, i, loop) { const k = loop === 'pp' ? pp(i, n) : i % n; const b = await bmp(`frames/${name}/${String(k + 1).padStart(4, '0')}.jpg`); s.g.drawImage(b, 0, 0, s.w, s.h); b.close(); }
function dim(s, a) { s.g.fillStyle = `rgba(22,24,28,${a})`; s.g.fillRect(0, 0, s.w, s.h); }
// ---------- build ----------
async function boot() {
  C = await (await fetch('cues.json')).json();
  await Promise.all(['600 20px Corm', 'italic 600 20px Corm', '500 20px Corm', '800 20px Mont', '600 20px Mont'].map(f => document.fonts.load(f)));
  out = document.getElementById('c'); ox = out.getContext('2d'); GLc = cv(W, H); bloomC = cv(W / 4, H / 4); bx = bloomC.getContext('2d'); grainC = cv(640, 360); gx2 = grainC.getContext('2d');
  renderer = new THREE.WebGLRenderer({ canvas: GLc, antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H, false); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c0c0d); camera = new THREE.PerspectiveCamera(40, W / H, .1, 120);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.7)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(-2, 6, 4); scene.add(dl);
  { const c = cv(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(.5, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); blob.t = new THREE.CanvasTexture(c); }
  // ---- floor: polished concrete, soft planar reflection ----
  const FL = cv(2500, 600), fg = FL.getContext('2d'), fX = x => (x + 10) * 50, fZ = z => (z + 3) * 50; fg.fillStyle = '#5d6064'; fg.fillRect(0, 0, 2500, 600);
  const fpool = (x, z, r, a, c) => { const gr = fg.createRadialGradient(fX(x), fZ(z), 0, fX(x), fZ(z), r * 50); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); fg.globalCompositeOperation = 'screen'; fg.fillStyle = gr; fg.fillRect(fX(x - r), fZ(z - r), r * 100, r * 100); fg.globalCompositeOperation = 'source-over'; };
  for (let i = -1; i < 6; i++) fpool(4 * i - .2, 1.3, 2.3, .5, '225,232,242');
  fg.fillStyle = 'rgba(150,120,80,.25)'; fg.fillRect(fX(26), 0, 2500, 600);
  for (let k = 0; k < 8; k++) fpool(WCX + 3.6 * Math.cos(k * 45 * RAD), WCZ + 3.6 * Math.sin(k * 45 * RAD), 2.6, .62, '255,226,180'); fpool(WCX, WCZ, 3, .35, '255,226,180'); fpool(25.2, 3, 2.2, .45, '255,220,170');
  fg.strokeStyle = 'rgba(0,0,0,.22)'; fg.lineWidth = 1.5; for (let x = -10; x < 40; x += 3) { fg.beginPath(); fg.moveTo(fX(x), 0); fg.lineTo(fX(x), 600); fg.stroke(); } for (const z of [0, 3.5, 7]) { fg.beginPath(); fg.moveTo(0, fZ(z)); fg.lineTo(2500, fZ(z)); fg.stroke(); }
  const DT = cv(512, 512), dg = DT.getContext('2d'), id = dg.createImageData(512, 512); let s = 7; for (let i = 0; i < id.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = 150 + (s % 90); id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } dg.putImageData(id, 0, 0);
  dg.filter = 'blur(6px)'; dg.globalAlpha = .55; dg.drawImage(DT, 0, 0); dg.filter = 'none'; dg.globalAlpha = 1;
  const dt = new THREE.CanvasTexture(DT); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; const ft = tex(FL);
  const shader = { name: 'Floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tFloor: { value: null }, tDetail: { value: null } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tFloor; uniform sampler2D tDetail; varying vec4 vUv; varying vec3 vW;
      void main(){ vec2 uv = vUv.xy / vUv.w; vec3 V = normalize(cameraPosition - vW); float fres = pow(1.0 - max(V.y, 0.0), 2.5);
        vec2 px = vec2(1.0 / 640.0, 1.0 / 360.0) * 1.6; vec3 r = vec3(0.0); float ws = 0.0;
        for (int i = -2; i <= 2; i++) for (int j = -1; j <= 1; j++) { float w = exp(-float(i * i + j * j) * 0.3); r += texture2D(tDiffuse, uv + vec2(float(i), float(j) * 2.2) * px).rgb * w; ws += w; }
        r /= ws; float d = texture2D(tDetail, vW.xz * 0.31).r; vec3 base = texture2D(tFloor, vec2((vW.x + 10.0) / 50.0, 1.0 - (vW.z + 3.0) / 12.0)).rgb * (0.72 + 0.5 * d);
        float k = mix(0.2, 0.72, fres) * (0.85 + 0.3 * d); gl_FragColor = vec4(base * (1.0 - 0.45 * k) + r * k, 1.0);
        #include <colorspace_fragment>
      }` };
  const floor = new Reflector(new THREE.PlaneGeometry(60, 16), { textureWidth: 640, textureHeight: 360, shader, clipBias: .003 }); floor.rotation.x = -Math.PI / 2; floor.position.set(15, 0, 3); scene.add(floor);
  floor.material.uniforms.tFloor.value = ft; floor.material.uniforms.tDetail.value = dt;
  // ---- the hall: exhibit wall along z = 0, nine 4 m segments ----
  const EX = [
    ['Untitled (Final_v7)', 'Raw footage, never edited.', 'Died waiting for someone to cut it.'],
    ['The Long Intro', 'Forty seconds of hello.', 'Lost its audience before the point.'],
    ['Beautiful, Empty', '4K, colour, transitions.', 'Looked perfect. Said nothing.'],
    ['No Captions', 'Sound on a muted feed.', 'Nobody heard a word.'],
    ['Posted Once', 'A single upload.', 'No plan came after it.'],
    ['The Wrong First Line', 'A good video.', 'Scrolled past in a second.']];
  const S0 = i => C.A0 + C.W + C.BAR * i;                                                 // settle time on exhibit i
  for (let i = -2; i <= 6; i++) {
    const hi = i === -1, P = panel(4, CH, hi ? 512 : 256), G = grp(4 * i, 0, 0); paintWall(P, false);
    if (hi) { pool(P, 0, 2.0, 2.6, 1.9, .9); engrave(P, 'THE MUSEUM OF', 0, 2.2, .30, '600 $px Corm', .09); engrave(P, 'DEAD VIDEOS', 0, 1.7, .46, '600 $px Corm', .06); P.g.fillStyle = '#6f7379'; P.g.fillRect(P.X(-.35), P.Y(1.42), .7 * P.ppm, .008 * P.ppm); engrave(P, 'Permanent collection', 0, 1.08, .2, 'italic 500 $px Corm', .02); }
    if (i >= 0 && i < 6) { const vert = i === 3, fw = vert ? .62 : 1.3, fh = vert ? 1.1 : 1.3 * 9 / 16, fu = vert ? -.36 : -.62, fv = 1.6;
      pool(P, fu + .35, 2.0, 1.9, 1.75, .8); shadow(P, fu, fv, fw + .07, fh + .07); shadow(P, .7, 1.58, 1.08, .64, .3);
      const sc = deadScreen(i, vert, S0(i)); frame(G, fu, fv, fw, fh, sc);
      placard(G, .7, 1.58, 1.08, [[EX[i][0], 't'], [EX[i][1], 'm'], [EX[i][2], 'c']]);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(.06, .075, .22, 16), FRAME_MAT()); can.position.set(fu + .3, CH - .2, 1.7); can.rotation.x = -.5; G.add(can); }
    wallMesh(P, G);
  }
  { const P = panel(36, CH, 64), G = grp(8, 7, Math.PI); paintWall(P, false); for (let x = -16; x <= 16; x += 4) pool(P, x, 2.2, 1.8, 1.8, .5); wallMesh(P, G); }                      // back wall
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(40, 7), new THREE.MeshBasicMaterial({ color: 0x77797d })); c.rotation.x = Math.PI / 2; c.position.set(8, CH, 3.5); scene.add(c);
    const tr = new THREE.Mesh(new THREE.BoxGeometry(36, .05, .06), FRAME_MAT()); tr.position.set(8, CH - .05, 1.7); scene.add(tr); }
  // end wall with the door to the new wing (hole cut with alpha), sign above it
  { const P = panel(7, CH, 256), G = grp(26, 3.5, -Math.PI / 2); paintWall(P, false); pool(P, -.5, 2.6, 2.6, 2.2, .75, true); pool(P, -.5, 3.1, 1.6, .8, .7, true);
    P.g.fillStyle = '#1a1a1c'; P.g.fillRect(P.X(-1.47), P.Y(2.42), 1.94 * P.ppm, 2.42 * P.ppm); P.g.clearRect(P.X(-1.4), P.Y(2.35), 1.8 * P.ppm, 2.35 * P.ppm + 2);
    P.g.fillStyle = '#E31737'; P.g.beginPath(); P.g.arc(P.X(-.5), P.Y(3.2), .085 * P.ppm, 0, 7); P.g.fill();
    P.g.font = `600 ${.3 * P.ppm}px Corm`; P.g.textAlign = 'center'; P.g.letterSpacing = (.05 * P.ppm) + 'px'; P.g.fillStyle = '#17171a'; P.g.fillText('NEW WING', P.X(-.5) + .02 * P.ppm, P.Y(2.66)); P.g.letterSpacing = '0px';
    wallMesh(P, G, 0, true);
    const jm = new THREE.MeshBasicMaterial({ color: 0xb09a7c }); for (const z of [2.1, 3.9]) { const j = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.35), jm); j.position.set(26.5, 1.175, z); j.rotation.y = z < 3 ? 0 : Math.PI; scene.add(j); }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.8), new THREE.MeshBasicMaterial({ color: 0x8d7a60 })); top.rotation.x = Math.PI / 2; top.position.set(26.5, 2.35, 3); scene.add(top); }
  // ---- the POWER wing: an octagonal room, warm ----
  const WING = [
    { main: ['lc', 360, 1.3, -1.02], second: ['lk', 360, 'v'], pl: [['Same footage.', 't'], ['Edited by POWER.', 'm', 1.18], ['Status: still being watched.', 's']] },
    { main: ['re', 360, 1.3, -1.02], second: ['sb', 220, 'v'], pl: [['The First Line, Rewritten.', 't'], ['Edited by POWER.', 'm', 1.18], ['Status: nobody scrolled.', 's']] },
    { main: ['il', 360, 1.3, -1.02], second: ['bt', 196, 'h'], pl: [['Captioned, Cut, Scored.', 't'], ['Edited by POWER.', 'm', 1.18], ['Status: alive.', 's']] }];
  for (let k = 0; k < 8; k++) {
    const a = k * 45 * RAD, G = grp(WCX + AP * Math.cos(a), WCZ + AP * Math.sin(a), Math.atan2(-Math.cos(a), -Math.sin(a))), hi = k === 3, P = panel(SIDE + .02, CH, hi ? 512 : 256); paintWall(P, true);
    if (k < 3) { const d = WING[k]; pool(P, -.5, 2.1, 2.3, 1.9, .9, true); pool(P, 1.0, 1.9, 1.3, 1.3, .5, true);
      shadow(P, d.main[3], 1.62, 1.37, 1.3 * 9 / 16 + .07);
      const t0 = C.DOOR - .5, t1 = k < 2 ? C.A[k + 1] + 1.2 : C.A[2] + 1.3;
      const sm1 = screen(800, 450, t0, t1, async (s, t) => seqDraw(s, d.main[0], d.main[1], Math.round((t - C.DOOR + 1) * 30)));
      frame(G, d.main[3], 1.62, 1.3, 1.3 * 9 / 16, sm1);
      if (d.second[2] === 'v') { shadow(P, .02, 1.62, .53, .89); const s2 = screen(360, 640, t0, t1, async (s, t) => seqDraw(s, d.second[0], d.second[1], Math.round((t - C.DOOR + 1) * 30), d.second[0] === 'sb' ? 'pp' : 0)); frame(G, .02, 1.62, .46, .46 * 16 / 9, s2); }
      else { shadow(P, .08, 1.62, .73, .44); const s2 = screen(800, 450, t0, t1, async (s, t) => seqDraw(s, d.second[0], d.second[1], Math.round((t - C.DOOR + 1) * 30), 'pp')); frame(G, .08, 1.62, .66, .66 * 9 / 16, s2); }
      const pu = k === 2 ? 1.1 : 1.0; shadow(P, pu, 1.6, 1.12, .62, .3); placard(G, pu, 1.6, 1.12, d.pl, 900, true);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(.06, .075, .22, 16), FRAME_MAT()); can.position.set(-.5, CH - .2, 1.7); can.rotation.x = -.5; G.add(can); }
    else if (k === 3) { pool(P, 0, 2.0, 2.4, 2.0, .9, true); shadow(P, -.62, 1.72, 1.37, 1.3 * 9 / 16 + .07); shadow(P, .76, 1.72, 1.08, .42, .3);
      const sc = screen(640, 360, C.A[2], C.D + 1, (s, t) => markScreen(s, t)); frame(G, -.62, 1.72, 1.3, 1.3 * 9 / 16, sc);
      placard(G, .76, 1.72, 1.08, [['Your next video.', 't'], ['Reserved.', 's', 1.1]], 900, true);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), new THREE.MeshBasicMaterial({ map: blob.h = haloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); halo.position.set(-.62, 1.72, .012); G.add(halo);
      dyn.push(t => { halo.material.opacity = .5 * eo((t - C.LIT) / .5) * (1 + .12 * Math.sin((t - C.LIT) * 13.4)); });
      const txt = (s, v, fs, font, col, t0, ls = 0) => { const pm = 520, c = cv(SIDE * pm, fs * 1.6 * pm), g = c.getContext('2d'); g.font = font.replace('$', (fs * pm).toFixed(1)); g.textAlign = 'center'; g.letterSpacing = (ls * fs * pm) + 'px'; g.fillStyle = col; g.fillText(s, c.width / 2, fs * 1.15 * pm);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(SIDE, fs * 1.6), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false, opacity: 0 })); m.position.set(0, v + fs * .35, .004); G.add(m); dyn.push(t => { const u = eo((t - t0) / .45); m.material.opacity = u; m.position.y = v + fs * .35 - .04 * (1 - u); }); return g; };
      txt("Don't end up in the permanent collection.", 2.36, .168, '600 $px Corm', '#17171a', C.TEXT);
      txt('powerstudios.online', .97, .225, '800 $px Mont', '#0B0B0D', C.URL, -.01);
      txt('First edit in 24 hours.', .7, .112, 'italic 600 $px Corm', '#3a3a3a', C.SMALL);
      { const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .014), new THREE.MeshBasicMaterial({ color: 0xE31737, transparent: true, opacity: 0 })); m.position.set(0, .9, .004); G.add(m); dyn.push(t => { const u = eo((t - C.URL - .15) / .4); m.material.opacity = u; m.scale.x = .05 + 2.9 * u; }); } }
    else { pool(P, 0, 2.1, 2.0, 1.8, .7, true); }
    if (k === 4) { P.g.fillStyle = '#1a1a1c'; P.g.fillRect(P.X(-.97), P.Y(2.42), 1.94 * P.ppm, 2.42 * P.ppm); P.g.clearRect(P.X(-.9), P.Y(2.35), 1.8 * P.ppm, 2.35 * P.ppm + 2); }
    wallMesh(P, G, 0, k === 4);
  }
  { const c = new THREE.Mesh(new THREE.CircleGeometry(5.6, 8), new THREE.MeshBasicMaterial({ color: 0x9c886c })); c.rotation.x = Math.PI / 2; c.rotation.z = 22.5 * RAD; c.position.set(WCX, CH, WCZ); scene.add(c); }
  // ---- furniture and visitors ----
  const oak = new THREE.MeshStandardMaterial({ color: 0x2b241f, roughness: .6 });
  const bench = (x, z, ry) => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(1.7, .07, .46), oak); s.position.y = .45; g.add(s); for (const dx of [-.7, .7]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.07, .42, .42), oak); l.position.set(dx, .21, 0); g.add(l); } g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); const b = blob(x, z, 1.15, .5, .6); b.rotation.z = ry; };
  bench(10, 1.3, 0); bench(WCX - .6, WCZ - 1.9, .5);
  { const brass = new THREE.MeshStandardMaterial({ color: 0x8a6f3a, roughness: .35, metalness: .8 }), xs = [6.75, 8.2], z = .85;       // rope barrier in front of "Beautiful, Empty"
    for (const x of xs) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1.24, 14), brass); p.position.set(x, .62, z); scene.add(p); const b = new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .03, 24), brass); b.position.set(x, .015, z); scene.add(b); const k = new THREE.Mesh(new THREE.SphereGeometry(.04, 16, 12), brass); k.position.set(x, 1.26, z); scene.add(k); blob(x, z, .3, .3, .6); }
    const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new THREE.Vector3(lerp(xs[0], xs[1], u), 1.22 - .1 * Math.sin(Math.PI * u), z)); }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .017, 8), new THREE.MeshStandardMaterial({ color: 0x7c1226, roughness: .7 })));
    const c = cv(600, 300), g = c.getContext('2d'); g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 600, 300); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(14, 14, 572, 272); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'italic 600 104px Corm'; g.fillText('Do not', 300, 128); g.fillText('resuscitate', 300, 234);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(.56, .28), new THREE.MeshBasicMaterial({ map: tex(c) })); sg.position.set(7.5, 1.2, z + .022); scene.add(sg); }
  visitor(2.15, 1.0, 1.0); visitor(18.2, 1.15, .96); const wk = visitor(12.6, 1.5, 1.02); walkers.push(t => { const x = 13.75 + .05 * (t - 10); /* strolls inside the gap between exhibits 4 and 5, never across a placard */ wk.position.x = x; wk.position.y = .012 * Math.abs(Math.sin(t * 5.2)); wk.userData.blob.position.x = x; });
  for (const [k, u, d, s] of [[0, -1.14, 1.2, 1.0], [0, 1.95, 1.5, .93], [1, -1.12, 1.2, .97], [1, 2.0, 1.45, 1.03], [2, -1.14, 1.2, 1.0], [2, 1.98, 1.4, .95], [3, -1.75, 1.3, .98], [3, 1.85, 1.5, 1.0]]) {
    const a = k * 45 * RAD, nx = Math.cos(a), nz = Math.sin(a), rx = -Math.sin(a), rz = Math.cos(a); const v = visitor(WCX + (AP - d) * nx + rx * u, WCZ + (AP - d) * nz + rz * u, s, 0x1d1a18); v.rotation.y = -a; }
  return 1;
}
function sheenTex() { const c = cv(256, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 256, 200); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(.3, 'rgba(255,255,255,.03)'); gr.addColorStop(.6, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }
function haloTex() { const c = cv(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 20, 128, 128, 128); gr.addColorStop(0, 'rgba(255,240,225,.9)'); gr.addColorStop(.4, 'rgba(255,225,200,.35)'); gr.addColorStop(1, 'rgba(255,220,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }
function markScreen(s, t) {                                     // the reserved frame: dark glass, then the POWER mark switches on
  const g = s.g, d = t - C.LIT; g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, 640, 360); const gr = g.createLinearGradient(0, 0, 640, 360); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(.4, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 640, 360);
  if (d < 0) return; const fl = d < .35 ? [1, .2, .9, .4, 1, 1, .7, 1, 1, 1, 1][Math.floor(d * 30)] : 1, pulse = 1 + .03 * Math.exp(-((d % (2 * C.BEAT)) * 5));
  g.fillStyle = `rgba(227,23,55,${fl})`; g.fillRect(0, 0, 640, 360); const rg = g.createRadialGradient(320, 180, 20, 320, 180, 380); rg.addColorStop(0, 'rgba(255,90,110,.55)'); rg.addColorStop(1, 'rgba(120,0,20,.35)'); g.fillStyle = rg; g.globalAlpha = fl; g.fillRect(0, 0, 640, 360);
  g.save(); g.translate(320, 180); const sc = 2.1 * pulse * (0.8 + .2 * eo(d / .3)); g.scale(sc, sc); g.translate(-50, -50); g.fillStyle = '#fff'; g.fill(PM, 'evenodd'); g.fillStyle = '#0B0B0D'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); g.globalAlpha = 1;
}
function deadScreen(i, vert, s0) {
  const w = vert ? 360 : 640, h = vert ? 640 : 360, t0 = s0 - 5.2, t1 = s0 + 5.2, idx = t => Math.max(0, Math.round((t - t0) * 10));
  const lab = (s, str, x, y, px, col = 'rgba(235,235,235,.85)', al = 'left') => { s.g.font = `600 ${px}px Mont`; s.g.textAlign = al; s.g.fillStyle = col; s.g.fillText(str, x, y); };
  const D = [
    async (s, t) => { await seqDraw(s, 'd1', 51, idx(t), 'pp'); dim(s, .25); s.g.fillStyle = 'rgba(0,0,0,.55)'; s.g.fillRect(0, 300, 640, 60); lab(s, 'Final_v7.mov', 22, 340, 30); s.g.fillStyle = 'rgba(255,255,255,.25)'; s.g.fillRect(300, 322, 318, 8); },
    async (s, t) => { await seqDraw(s, 'd2', 51, idx(t), 'pp'); dim(s, .25); s.g.fillStyle = 'rgba(255,255,255,.3)'; s.g.fillRect(24, 326, 592, 8); s.g.fillStyle = '#ddd'; s.g.fillRect(24, 326, 22, 8); s.g.beginPath(); s.g.arc(46, 330, 9, 0, 7); s.g.fill(); lab(s, 'Hey guys, so, um, welcome back to...', 320, 300, 26, 'rgba(240,240,240,.8)', 'center'); },
    (s, t) => { const g = s.g, gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, '#77808f'); gr.addColorStop(.55, '#b9a79b'); gr.addColorStop(.56, '#6f6a68'); gr.addColorStop(1, '#3f3e40'); g.fillStyle = gr; g.fillRect(0, 0, 640, 360);
      const sx = 330 + 14 * Math.sin(t * .4); const rg = g.createRadialGradient(sx, 190, 0, sx, 190, 150); rg.addColorStop(0, 'rgba(255,244,225,.95)'); rg.addColorStop(.2, 'rgba(240,215,190,.5)'); rg.addColorStop(1, 'rgba(230,200,180,0)'); g.fillStyle = rg; g.fillRect(0, 0, 640, 360);
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.strokeRect(540, 22, 78, 40); lab(s, '4K', 579, 52, 26, 'rgba(255,255,255,.8)', 'center'); },
    async (s, t) => { await seqDraw(s, 'd4', 51, idx(t), 'pp'); dim(s, .25); const g = s.g; g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(180, 500, 56, 0, 7); g.fill(); g.fillStyle = '#e8e8e8'; g.beginPath(); g.moveTo(150, 488); g.lineTo(166, 488); g.lineTo(186, 470); g.lineTo(186, 530); g.lineTo(166, 512); g.lineTo(150, 512); g.fill(); g.strokeStyle = '#e8e8e8'; g.lineWidth = 6; g.beginPath(); g.moveTo(198, 486); g.lineTo(222, 514); g.moveTo(222, 486); g.lineTo(198, 514); g.stroke(); },
    (s, t) => { const g = s.g; g.fillStyle = '#2b2d31'; g.fillRect(0, 0, 640, 360); lab(s, 'CONTENT PLAN', 28, 44, 24, 'rgba(220,220,220,.7)'); for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { const on = r === 0 && c === 2; g.fillStyle = on ? '#b9bcc2' : 'rgba(255,255,255,.07)'; g.fillRect(28 + c * 84, 64 + r * 70, 76, 62); if (on) { g.fillStyle = '#2b2d31'; g.beginPath(); g.moveTo(56 + c * 84, 80); g.lineTo(56 + c * 84, 110); g.lineTo(82 + c * 84, 95); g.fill(); } } },
    async (s, t) => { const g = s.g, o = ((t - t0) * 46) % 420; g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, 640, 360); const b = await bmp(`frames/d6/${String(pp(idx(t), 51) + 1).padStart(4, '0')}.jpg`); g.drawImage(b, 0, -o, 640, 360); g.drawImage(b, 0, 420 - o, 640, 360); b.close(); dim(s, .3); g.fillStyle = '#1b1c1f'; g.fillRect(0, 360 - o, 640, 60); }];
  return screen(w, h, t0, t1, D[i]);
}
// ---------- one frame ----------
async function frame1(t, q) {
  await Promise.all(screens.filter(s => t >= s.t0 && t <= s.t1).map(async s => { await s.draw(s, t); s.tex.needsUpdate = true; }));
  for (const f of dyn) f(t); for (const f of walkers) f(t);
  const p = cam(t), d = [Math.cos(p.yaw * RAD) * Math.cos(p.pitch * RAD), Math.sin(p.pitch * RAD), Math.sin(p.yaw * RAD) * Math.cos(p.pitch * RAD)];
  camera.position.set(p.x, p.y, p.z); camera.lookAt(p.x + d[0], p.y + d[1], p.z + d[2]); camera.updateMatrixWorld();
  renderer.render(scene, camera); renderer.getContext().finish();
  // grade + bloom + grain (2D)
  const warm = sm((t - C.DOOR - .2) / 1.7), c = ox; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.filter = `saturate(${lerp(.55, 1.12, warm).toFixed(3)}) contrast(${lerp(1.04, 1.08, warm).toFixed(3)}) brightness(${lerp(.97, 1.03, warm).toFixed(3)})`; c.drawImage(GLc, 0, 0); c.filter = 'none';
  bx.filter = 'blur(10px) brightness(1.1)'; bx.drawImage(out, 0, 0, W / 4, H / 4); bx.filter = 'none'; c.globalCompositeOperation = 'screen'; c.globalAlpha = lerp(.16, .24, warm); c.drawImage(bloomC, 0, 0, W, H); c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over'; const vg = c.createRadialGradient(960, 540, 560, 960, 540, 1230); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(8,6,4,${lerp(.5, .36, warm)})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  const id = gx2.createImageData(640, 360), dd = id.data; let s = (Math.round(t * 30) * 7919 + 13) % 2147483647; for (let i = 0; i < dd.length; i += 4) { s = (s * 48271) % 2147483647; const v = s & 255; dd[i] = dd[i + 1] = dd[i + 2] = v; dd[i + 3] = 255; } gx2.putImageData(id, 0, 0);
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = .075; c.drawImage(grainC, 0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const fi = t < .5 ? 1 - sm(t / .5) : t > C.D - .4 ? sm((t - (C.D - .4)) / .35) : 0; if (fi > 0) { c.fillStyle = `rgba(0,0,0,${fi})`; c.fillRect(0, 0, W, H); }
  return out.toDataURL('image/jpeg', q || .93);
}
window.boot = boot; window.frame = frame1;
