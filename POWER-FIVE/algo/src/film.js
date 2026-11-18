// THE ALGORITHM IS WATCHING: machine-vision POV inside a 3D sorting facility (Three.js) + a 2D HUD + a lens pass (barrel distortion, chromatic aberration, sensor noise).
// Every frame is a pure function of film time t (seconds). Timing comes from production/cues.json (beats of the music).
import * as THREE from 'three';
const W = 1920, H = 1080, RAD = Math.PI / 180;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3);
const back = u => { u = cl(u); const c = 2.2; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const CY = '#46e6ff', RED = '#ff2d2d', PR = '#E31737', YE = '#FFD400', INK = '#0B0B0D';
const REASONS = ['HOOK: NOT FOUND', 'DEAD AIR DETECTED', 'PRETTY. EMPTY.', 'SAME AS THE LAST 400', 'INTRO TOO LONG', 'NO CAPTIONS', 'TOO SLOW', 'NOTHING HAPPENS', 'SEEN IT', 'MUMBLING', 'NO PAYOFF', 'NEXT', 'NEXT', 'NEXT', 'NEXT', 'NEXT', 'NEXT', 'NEXT', 'NEXT'];
const TAGS = [['CUTS:', 'SURGICAL', 0, 200], ['CAPTIONS:', 'ON EVERY WORD', 1, 290], ['SOUND:', 'DESIGNED', 0, 470], ['MOTION + 3D:', 'YES', 1, 590], ['STORY:', 'THERE IS ONE', 0, 740]];
const SW = 2.4, SH = 1.35, TILT = 25 * RAD, P = 3.6, NREJ = 19, NP = 30, X0 = 400;
let C, K, renderer, scene, camera, GLc, out, ox, comp, cx, hud, hx, bloomC, bx, insC, ix, postScene, postCam, postMat, compTex;
let main, wide, panels = [], TEX = [], liveC, liveX, liveTex, heroC, heroX, heroTex, O = {}, L = {}, camA, camB, camI, camW;
function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
function tex(c, rx, ry) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; }
async function bmp(u) { const r = await fetch(u); if (!r.ok) throw new Error('img ' + u); return createImageBitmap(await r.blob()); }
async function seqDraw(g, name, n, i, w, h) { const k = cl(Math.floor(i), 0, n - 1); const b = await bmp(`frames/${name}/${String(k + 1).padStart(4, '0')}.jpg`); g.drawImage(b, 0, 0, w, h); b.close(); }
const std = (color, rough = .6, metal = .6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, ...extra });
function box(par, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); par.add(m); return m; }
// ---------- belt position: s(t) = how many pitches the belt has advanced; knot k = video k under the scanner ----------
function belt(t) {
  const n = K.length; if (t >= K[n - 1]) return n - 1 + .05 * (1 - Math.exp(-(t - K[n - 1]) * 2));
  let k = 0; while (K[k] < t) k++;
  const d = k ? K[k] - K[k - 1] : 1, m = Math.min(.42, d * .5); return k - 1 + sm((t - (K[k] - m)) / m);
}
// ---------- drawn textures ----------
function beltTex() { const c = cv(256, 256), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#15181c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { g.fillStyle = '#0b0d10'; g.fillRect(0, i * 64, 256, 5); g.fillStyle = '#20252b'; g.fillRect(0, i * 64 + 5, 256, 2); } g.strokeStyle = '#2b323a'; g.lineWidth = 6; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(88, 40 + i * 128); g.lineTo(128, 16 + i * 128); g.lineTo(168, 40 + i * 128); g.stroke(); } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${.03 * hash(i)})`; g.fillRect(hash(i + .3) * 256, hash(i + .7) * 256, 2, 2); } return c; }
function floorTex() { const c = cv(256, 256), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#0b0e12'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#1a2129'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(160,200,220,${.035 * hash(i)})`; g.fillRect(hash(i + .2) * 256, hash(i + .6) * 256, 3, 2); } return c; }
function hazTex(a = '#f2c200', b2 = '#111') { const c = cv(128, 128), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.fillStyle = b2; for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 + 128, 128); g.lineTo(i * 64 + 128, 128); g.fill(); } return c; }
function signTex(s, col, w = 1024, h = 256) { const c = cv(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = col; g.font = `800 ${h * .56}px JB`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2 + 8); return c; }
function genTex(i) {
  const c = cv(640, 360), g = c.getContext('2d', { willReadFrequently: true }); const head = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - r * 2.1, 360); g.quadraticCurveTo(x - r * 1.9, y + r * 1.3, x, y + r * 1.25); g.quadraticCurveTo(x + r * 1.9, y + r * 1.3, x + r * 2.1, 360); g.fill(); };
  if (i == 0) { g.fillStyle = '#8b8882'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#7b7872'; g.fillRect(0, 96, 640, 8); g.fillRect(60, 40, 90, 56); g.fillRect(470, 30, 60, 66); g.fillStyle = '#9a978f'; g.fillRect(0, 300, 640, 60); head(320, 150, 62, '#5f5c58'); }
  if (i == 1) { const gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, '#6f7780'); gr.addColorStop(.62, '#a39a90'); gr.addColorStop(.63, '#54565a'); gr.addColorStop(1, '#3f4144'); g.fillStyle = gr; g.fillRect(0, 0, 640, 360); g.fillStyle = '#c2b8aa'; g.beginPath(); g.arc(420, 200, 44, 0, 7); g.fill(); g.fillStyle = '#4a4c50'; g.beginPath(); g.moveTo(0, 228); g.lineTo(120, 170); g.lineTo(230, 226); g.lineTo(330, 190); g.lineTo(460, 228); g.lineTo(640, 200); g.lineTo(640, 240); g.lineTo(0, 240); g.fill(); }
  if (i == 2) { g.fillStyle = '#6c7078'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#8a8e96'; g.fillRect(40, 36, 380, 250); g.fillStyle = '#5a5e66'; g.fillRect(40, 36, 380, 22); for (let k = 0; k < 8; k++) { g.fillStyle = '#737780'; g.fillRect(60, 76 + k * 24, 120 + 200 * hash(k), 10); } g.fillStyle = '#7e828a'; g.fillRect(440, 60, 160, 110); head(520, 250, 26, '#555860'); g.fillStyle = '#d5d5d5'; g.beginPath(); g.moveTo(300, 200); g.lineTo(300, 226); g.lineTo(307, 220); g.lineTo(314, 232); g.lineTo(319, 229); g.lineTo(312, 218); g.lineTo(320, 217); g.fill(); }
  if (i == 3) { const gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, '#93908c'); gr.addColorStop(1, '#6e6b68'); g.fillStyle = gr; g.fillRect(0, 0, 640, 360); g.fillStyle = '#5b5855'; g.fillRect(0, 250, 640, 110); g.fillStyle = '#4a4846'; g.fillRect(292, 120, 56, 132); g.fillRect(306, 92, 28, 30); g.fillStyle = '#817e7a'; g.fillRect(292, 160, 56, 44); g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(320, 254, 70, 9, 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 344, 640, 16); g.fillStyle = '#c9c9c9'; g.fillRect(14, 350, 612, 4); g.fillStyle = '#8a8a8a'; g.fillRect(14, 350, 40 + 30 * i, 4); return c;
}
// ---------- scene ----------
function mkPanel(k) {
  const g = new THREE.Group(); box(g, 2.8, .1, 1.5, O.mTray, 0, .05, 0); box(g, .34, .5, .16, O.mDark, 0, .35, -.25);
  const s = new THREE.Group(); s.position.set(0, .98, -.05); s.rotation.x = -TILT; g.add(s); box(s, SW + .14, SH + .14, .09, O.mDark, 0, 0, -.05);
  const mat = new THREE.MeshBasicMaterial({ map: TEX[k % 8], toneMapped: false }); const pl = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), mat); s.add(pl);
  main.add(g); return { g, s, pl, mat, k };
}
function build() {
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x04070a, .02); main = new THREE.Group(); wide = new THREE.Group(); scene.add(main, wide);
  O.mDark = std(0x0d0f12, .55, .7); O.mTray = std(0x2a2f36, .45, .85); O.mSteel = std(0x39414a, .4, .9); const mBelt = std(0xffffff, .75, .2, { map: (O.beltT = tex(beltTex(), 1, 34)) });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), std(0xffffff, .5, .4, { map: tex(floorTex(), 60, 60) })); fl.rotation.x = -Math.PI / 2; main.add(fl);
  const beltAt = (x, map) => { box(main, 3.3, .3, 104, O.mSteel, x, .82, -42); const top = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 104), map); top.rotation.x = -Math.PI / 2; top.position.set(x, .975, -42); main.add(top); for (const sx of [-1, 1]) { box(main, .14, .26, 104, O.mDark, x + sx * 1.62, 1.06, -42); box(main, .04, .04, 104, glow(0x1fb6d6), x + sx * 1.62, 1.21, -42); } };
  beltAt(0, mBelt); O.sideT = tex(beltTex(), 1, 34); const mSide = std(0xffffff, .75, .2, { map: O.sideT }); beltAt(-8.5, mSide); beltAt(8.5, mSide);
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .8, .2), O.mSteel, 26 * 6); const d = new THREE.Object3D(); let n = 0; for (const bx0 of [-8.5, 0, 8.5]) for (let i = 0; i < 26; i++) for (const sx of [-1.5, 1.5]) { d.position.set(bx0 + sx, .4, 6 - i * 4); d.updateMatrix(); legs.setMatrixAt(n++, d.matrix); } main.add(legs);
  // hall: ribs, light bars, beams, far portal
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, 9, .5), O.mDark, 40), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(.08, 5, .08), glow(0x1a8fb0), 40), beams = new THREE.InstancedMesh(new THREE.BoxGeometry(34, .5, .5), O.mDark, 20), lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, .08, .22), glow(0xbfefff), 60);
  let a = 0, l = 0; for (let i = 0; i < 20; i++) { const z = 4 - i * 6; for (const sx of [-1, 1]) { d.position.set(sx * 15, 4.5, z); d.updateMatrix(); ribs.setMatrixAt(a, d.matrix); d.position.set(sx * 14.6, 4, z + 3); d.updateMatrix(); bars.setMatrixAt(a++, d.matrix); } d.position.set(0, 8.2, z); d.updateMatrix(); beams.setMatrixAt(i, d.matrix); for (const x of [-8.5, 0, 8.5]) { d.position.set(x, 7.9, z); d.updateMatrix(); lamps.setMatrixAt(l++, d.matrix); } }
  main.add(ribs, bars, beams, lamps); for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(130, 10), std(0x0b0e12, .7, .5)); w.rotation.y = -sx * Math.PI / 2; w.position.set(sx * 15.3, 5, -50); main.add(w); }
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(5, 4.2), glow(0x2a6f86)); portal.position.set(0, 3.1, -94); main.add(portal); box(main, 40, 12, .5, O.mDark, 0, 6, -94.5);
  // side lanes: dim videos passing on their own belts
  O.side = new THREE.InstancedMesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: TEX[1], color: 0x8fa0a8, toneMapped: false }), 40); O.sideTray = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, .1, 1.5), O.mTray, 40); main.add(O.side, O.sideTray);
  // scanner gantry over the scan zone, chute, arm
  for (const sx of [-1, 1]) box(main, .3, 5.4, .3, O.mSteel, sx * 2.6, 2.7, -1.6); box(main, 5.5, .35, .35, O.mSteel, 0, 5.3, -1.6); box(main, 3.2, .06, .1, glow(0x46e6ff), 0, 5.08, -1.6);
  O.fan = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 4.6), new THREE.MeshBasicMaterial({ color: 0x46e6ff, transparent: true, opacity: .06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); O.fan.position.set(0, 3.0, -.4); O.fan.rotation.x = -.26; main.add(O.fan);
  const mHaz = std(0xffffff, .5, .3, { map: tex(hazTex(), 2, 1) }), mRed = std(0x3a0d0d, .5, .6);
  box(main, 2.6, 1.6, .15, mRed, 3.3, .8, -1.5); box(main, 2.6, 1.6, .15, mRed, 3.3, .8, 1.5); box(main, .15, 1.6, 3.1, mRed, 4.6, .8, 0); box(main, 2.6, .12, .3, mHaz, 3.3, 1.62, 1.5); box(main, .3, .12, 3.1, mHaz, 4.6, 1.62, 0);
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.9), glow(0x260404)); pit.rotation.x = -Math.PI / 2; pit.position.set(3.3, .3, 0); main.add(pit);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, .75), glow(0xffffff, { map: tex(signTex('BURIED', '#ff3b30')) })); sign.position.set(3.6, 2.75, -1.7); sign.rotation.y = -.25; main.add(sign); box(main, .12, 2.6, .12, O.mSteel, 4.7, 1.4, -1.75);
  box(main, 1.5, 1.0, 1.3, O.mSteel, -3.7, 2.0, 0); box(main, 1.2, 1.2, .9, O.mDark, -3.7, .6, 0); box(main, 1.54, .16, 1.34, mHaz, -3.7, 2.56, 0); box(main, .1, .1, .5, glow(0xff3b30), -2.94, 2.3, 0);
  O.rod = box(main, 1, .16, .16, std(0xb8c2cc, .2, 1), 0, 2.0, 0); O.push = box(main, .14, 1.1, 1.7, mHaz, 0, 2.0, 0); O.pushB = box(main, .1, .9, 1.4, O.mSteel, 0, 2.0, 0);
  // videos on the belt
  for (let k = 0; k < NP; k++) panels.push(mkPanel(k)); panels[NREJ].mat.map = heroTex;
  // light
  L.hemi = new THREE.HemisphereLight(0x8fc4d8, 0x05070a, .55); L.spot = new THREE.SpotLight(0xbdf3ff, 420, 30, .5, .7, 1.6); L.spot.position.set(0, 7.5, 2.5); L.spot.target.position.set(0, 1, -.5);
  L.p1 = new THREE.PointLight(0x2bc4e6, 60, 40, 1.7); L.p1.position.set(0, 5, -16); L.p2 = new THREE.PointLight(0x2bc4e6, 60, 50, 1.7); L.p2.position.set(0, 5, -40); L.red = new THREE.PointLight(0xff2a1a, 30, 9, 1.6); L.red.position.set(3.3, 1.3, 0);
  scene.add(L.hemi, L.spot, L.spot.target, L.p1, L.p2, L.red);
  // cameras
  camera = new THREE.PerspectiveCamera(40, 16 / 9, .1, 400); camA = new THREE.Object3D(); camA.position.set(0, 4.05, 5.5); camA.lookAt(0, 2.25, -2.2); camA.rotateY(Math.PI);
  const sc = new THREE.Vector3(0, 1.98, -.05), nrm = new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT)); camB = new THREE.Object3D(); camB.position.copy(sc).addScaledVector(nrm, 2.77); camB.up.set(0, Math.cos(TILT), -Math.sin(TILT)); camB.lookAt(sc); camB.rotateY(Math.PI); O.sc = sc;
  camI = new THREE.PerspectiveCamera(42, 16 / 9, .1, 300); camI.position.set(6.5, 7, -1); camI.lookAt(0, 1.2, -10);
  buildWide();
}
// the branching belt system: one feed, seven lanes
const LX = j => (j - 3) * 5.2, JZ = -10, FZ = 5, LN = 7, WN = 26;
function lanePos(j, d, o) { if (d < 50) { o.set(0, 0, -60 + d); return; } const dx = LX(j), Lj = Math.hypot(dx, FZ - JZ), e = d - 50; if (e < Lj) { const u = e / Lj; o.set(dx * u, 0, JZ + (FZ - JZ) * u); } else o.set(dx, 0, FZ + (e - Lj)); }
function buildWide() {
  wide.position.x = X0; const mB = std(0xffffff, .75, .2, { map: (O.wT = tex(beltTex(), 1, 16)) });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), std(0xffffff, .5, .4, { map: tex(floorTex(), 60, 60) })); fl.rotation.x = -Math.PI / 2; wide.add(fl);
  const seg = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), g = new THREE.Group(); g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); g.rotation.y = Math.atan2(x1 - x0, z1 - z0); box(g, 3.4, .3, len, O.mSteel, 0, .82, 0); const top = new THREE.Mesh(new THREE.PlaneGeometry(3.1, len), mB); top.rotation.x = -Math.PI / 2; top.position.y = .975; g.add(top); for (const sx of [-1, 1]) box(g, .07, .07, len, glow(sx * (x1 - x0) > 0 || x1 == x0 ? 0xffd400 : 0xe31737), sx * 1.66, 1.1, 0); wide.add(g); };
  seg(0, -70, 0, JZ); for (let j = 0; j < LN; j++) { seg(0, JZ, LX(j), FZ); seg(LX(j), FZ, LX(j), 60); }
  const jn = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, .5, 24), O.mSteel); jn.position.set(0, .8, JZ); wide.add(jn); const ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, .07, 6, 40), glow(0xffd400)); ring.rotation.x = Math.PI / 2; ring.position.set(0, 1.08, JZ); wide.add(ring);
  O.wArm = []; for (const sx of [-1, 1]) { box(wide, 1.6, 1.4, 1.6, O.mSteel, sx * 6.2, 1.6, JZ - 2.5); const p = box(wide, 2.2, .9, .16, std(0xffffff, .5, .3, { map: tex(hazTex(), 2, 1) }), sx * 4.6, 1.9, JZ - 2.5); p.userData.sx = sx; O.wArm.push(p); }
  for (const sx of [-1, 1]) box(wide, .4, 7, .4, O.mSteel, sx * 20.5, 3.5, FZ + 1); box(wide, 41.4, .4, .4, O.mSteel, 0, 7, FZ + 1);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(36, 1.5), glow(0xffffff, { map: tex(signTex('PROMOTED   >>>   PROMOTED   >>>   PROMOTED', '#FFD400', 4096, 170)) })); sg.position.set(0, 6.0, FZ + 1.25); sg.rotation.x = -.35; wide.add(sg);
  O.wScr = new THREE.InstancedMesh(new THREE.PlaneGeometry(SW * 1.45, SH * 1.45), new THREE.MeshBasicMaterial({ map: heroTex, toneMapped: false }), LN * WN); O.wTray = new THREE.InstancedMesh(new THREE.BoxGeometry(3.0, .12, 1.6), O.mTray, LN * WN); O.wBack = new THREE.InstancedMesh(new THREE.BoxGeometry(SW * 1.45 + .16, SH * 1.45 + .16, .1), O.mDark, LN * WN); wide.add(O.wScr, O.wTray, O.wBack);
  for (const m of [O.wScr, O.wTray, O.wBack, O.side, O.sideTray]) m.frustumCulled = false;
  L.wj = new THREE.PointLight(0xffd400, 260, 60, 1.6); L.wj.position.set(X0, 6, JZ); L.wr = new THREE.PointLight(0xe31737, 240, 80, 1.6); L.wr.position.set(X0, 7, -40); L.wf = new THREE.PointLight(0xfff0c0, 300, 80, 1.5); L.wf.position.set(X0, 12, 18); scene.add(L.wj, L.wr, L.wf);
  camW = new THREE.Object3D();
}
const POST_F = `precision highp float; uniform sampler2D tD; uniform float time, k, ca, noise, tear; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*37.7) * 43758.5453); }
vec2 warp(vec2 uv, float kk){ vec2 c = uv - .5; c.x *= 1.7778; float r2 = dot(c,c); c *= (1. + kk*r2) / (1. + kk*1.04); c.x /= 1.7778; return c + .5; }
void main(){ vec2 uv = vUv; float row = floor(uv.y*54.); uv.x += tear * (h(vec2(row, 1.)) - .5) * step(.82, h(vec2(row, 7.)));
  float r = texture2D(tD, warp(uv, k + ca)).r, g = texture2D(tD, warp(uv, k)).g, b = texture2D(tD, warp(uv, k - ca)).b; vec3 c = vec3(r,g,b);
  c *= 1. - .045 * (.5 + .5*sin(vUv.y*1080.*3.14159)); c += (h(vUv*vec2(1920.,1080.)) - .5) * noise;
  vec2 q = vUv - .5; c *= 1. - .55 * smoothstep(.35, .95, length(q*vec2(1.25,1.)) ); gl_FragColor = vec4(c, 1.); }`;
async function boot() {
  C = await (await fetch('cues.json')).json(); K = [...C.A, C.HERO]; await document.fonts.load('700 40px JB'); await document.fonts.load('800 40px Mont'); await document.fonts.load('900 40px Mont'); await document.fonts.load('400 40px JB'); await document.fonts.ready;
  out = document.getElementById('c'); ox = out.getContext('2d', { willReadFrequently: true }); GLc = cv(W, H); comp = cv(W, H); cx = comp.getContext('2d', { willReadFrequently: true }); hud = cv(W, H); hx = hud.getContext('2d', { willReadFrequently: true }); bloomC = cv(W / 4, H / 4); bx = bloomC.getContext('2d', { willReadFrequently: true }); insC = cv(480, 270); ix = insC.getContext('2d', { willReadFrequently: true }); O.gc = cv(W / 2, H / 2); O.gx = O.gc.getContext('2d', { willReadFrequently: true });
  renderer = new THREE.WebGLRenderer({ canvas: GLc, antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.setClearColor(0x04070a, 1);
  for (let i = 0; i < 4; i++) { const c = cv(640, 360); await seqDraw(c.getContext('2d', { willReadFrequently: true }), 'raw' + i, 45, 0, 640, 360); TEX[i * 2] = tex(c); TEX[i * 2 + 1] = tex(genTex(i)); }
  liveC = cv(640, 360); liveX = liveC.getContext('2d', { willReadFrequently: true }); liveTex = tex(liveC); heroC = cv(1280, 720); heroX = heroC.getContext('2d', { willReadFrequently: true }); heroTex = tex(heroC);
  build();
  compTex = new THREE.CanvasTexture(comp); compTex.colorSpace = THREE.NoColorSpace; compTex.minFilter = compTex.magFilter = THREE.LinearFilter; compTex.generateMipmaps = false;
  postMat = new THREE.ShaderMaterial({ uniforms: { tD: { value: compTex }, time: { value: 0 }, k: { value: .07 }, ca: { value: .004 }, noise: { value: .05 }, tear: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: POST_F, depthTest: false, depthWrite: false, toneMapped: false });
  postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat)); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
// ---------- HUD helpers ----------
function T(g, s, x, y, size, col, o = {}) { g.font = `${o.w || 700} ${size}px ${o.f || 'JB'}`; g.textAlign = o.a || 'left'; g.textBaseline = o.b || 'alphabetic'; g.fillStyle = col; g.fillText(s, x, y); }
function brackets(g, x0, y0, x1, y1, len, col, lw = 3) { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'square'; g.beginPath(); for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.moveTo(x + sx * len, y); g.lineTo(x, y); g.lineTo(x, y + sy * len); } g.stroke(); }
const V = new THREE.Vector3();
function bbox(p, pad = 14) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.set(u * SW / 2, v * SH / 2, 0); p.pl.localToWorld(V); V.project(camera); const x = (V.x + 1) * W / 2, y = (1 - V.y) * H / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0 - pad, y0 - pad, x1 + pad, y1 + pad]; }
function mark(g, x, y, s, a = 1) { g.save(); g.globalAlpha *= a; g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); g.fillStyle = PR; g.fill(PM, 'evenodd'); g.fillStyle = '#F4F4F6'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); }
const typed = (s, t, t0, cps) => s.slice(0, cl(Math.floor((t - t0) * cps), 0, s.length));
const pad6 = n => String(Math.floor(n)).padStart(6, '0');
function chip(g, lines, x, y, size, bg, fg, o = {}) { g.font = `700 ${size}px JB`; const w = Math.max(...lines.map(s => g.measureText(s).width)) + 44, h = lines.length * size * 1.22 + 26, s = o.s ?? 1, xx = o.right ? x - w : x; g.save(); g.translate(xx + w / 2, y + h / 2); g.scale(s, s); g.rotate(o.rot || 0); g.fillStyle = bg; g.fillRect(-w / 2, -h / 2, w, h); if (o.border) { g.strokeStyle = o.border; g.lineWidth = 6; g.strokeRect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18); } lines.forEach((sx, i) => T(g, sx, -w / 2 + 22, -h / 2 + 13 + size * 1.02 + i * size * 1.22, size, fg)); g.restore(); return [xx, y, w, h]; }
// ---------- one frame ----------
async function frame1(t, q) {
  const b = C.b, s = belt(t), hooked = sm((t - C.HOOK) / (2 * b)), turn = sm((t - C.HOOK) / .5), isWide = t >= C.WIDE, fr = Math.round(t * 30);
  // which video is under the scanner
  let cur = -1; for (let k = 0; k < K.length; k++) if (t >= K[k] - .12) cur = k;
  // --- screens ---
  if (cur >= 0 && cur < NREJ && (cur % 8) % 2 == 0) { await seqDraw(liveX, 'raw' + ((cur % 8) / 2), 45, (t - K[cur] + .3) * 30, 640, 360); liveTex.needsUpdate = true; }
  if (t >= C.HERO - 1.2) { let nm = 'hero', n = 147, i = (t - C.HERO) * 30;
    if (t >= C.REPLAY) { i = ((t - C.REPLAY) * 30) % 147; } else if (t >= C.REPLAY - .24) { i = 44 * (1 - (t - (C.REPLAY - .24)) / .24); } else if (t >= C.CL[2]) { nm = 'il'; n = 57; i = (t - C.CL[2]) * 30; } else if (t >= C.CL[1]) { nm = 'lk'; n = 59; i = (t - C.CL[1]) * 30; } else if (t >= C.CL[0]) { nm = 're'; n = 60; i = (t - C.CL[0]) * 30; }
    await seqDraw(heroX, nm, n, Math.max(0, i), 1280, 720); if (t >= C.REPLAY - .24 && t < C.REPLAY) { heroX.fillStyle = 'rgba(255,255,255,.10)'; for (let r = 0; r < 6; r++) heroX.fillRect(0, hash(fr + r) * 720, 1280, 6 + 20 * hash(fr * 3 + r)); } heroTex.needsUpdate = true; }
  // --- facility ---
  main.visible = !isWide; wide.visible = isWide; L.wj.visible = L.wr.visible = L.wf.visible = isWide; L.spot.visible = L.p1.visible = L.p2.visible = L.red.visible = !isWide;
  let armE = 0;
  if (!isWide) {
    O.beltT.offset.y = (s * P / 104 * 34) % 1; O.sideT.offset.y = (t * 2.2 / 104 * 34) % 1;
    const jam = sm((t - C.HOOK) / (C.WARN - C.HOOK));
    for (const p of panels) { const k = p.k, g = p.g; g.visible = true; g.rotation.set(0, 0, 0); let z = -(k - s) * P; p.mat.map = k == NREJ ? heroTex : (k == cur && (k % 8) % 2 == 0 ? liveTex : TEX[k % 8]);
      if (k < NREJ) { const rej = C.A[k] + .45 * C.DN[k], tau = t - C.HIT[k]; p.mat.color.setRGB(1, 1, 1); if (t >= rej) p.mat.color.setRGB(1, .32, .3);
        if (tau >= 0) { const z0 = -(k - belt(C.HIT[k])) * P; g.position.set(13 * tau + 8 * tau * tau, 1 - 22 * Math.pow(Math.max(0, tau - .16), 2), z0 + (hash(k) - .5) * tau); g.rotation.z = -5.5 * tau; g.rotation.y = (hash(k + 5) - .5) * 3 * tau; p.mat.color.setRGB(.5, .12, .1); g.visible = tau < .8; } else g.position.set(0, 1, z); }
      else if (k == NREJ) { g.position.set(0, 1, z); p.mat.color.setRGB(1, 1, 1); }
      else { const i = k - NREJ, zz = -(i - (s - NREJ)) * P * lerp(1, .42, jam) - 1.2 * jam; g.position.set((hash(k * 3) - .5) * .5 * jam, 1 + jam * .55 * hash(k + 9) * (i % 2), zz); g.rotation.x = -jam * (.12 + .3 * hash(k)) * (i % 2 ? 1 : -.4); g.rotation.z = jam * (hash(k + 2) - .5) * .5; g.rotation.y = jam * (hash(k + 4) - .5) * .4; p.mat.color.setRGB(.8, .8, .8); }
      if (z < -100) g.visible = false; }
    // side lanes
    const d = O.d || (O.d = new THREE.Object3D()); for (let i = 0; i < 40; i++) { const sx = i % 2 ? 8.5 : -8.5, zz = 8 - (((i >> 1) * 5.2 - t * (sx > 0 ? 2.2 : 3.1)) % 104 + 104) % 104; d.rotation.set(0, 0, 0); d.position.set(sx, 1.05, zz); d.updateMatrix(); O.sideTray.setMatrixAt(i, d.matrix); d.position.set(sx, 1.98, zz - .05); d.rotation.x = -TILT; d.updateMatrix(); O.side.setMatrixAt(i, d.matrix); } O.side.instanceMatrix.needsUpdate = O.sideTray.instanceMatrix.needsUpdate = true;
    // arm
    for (let k = 0; k < NREJ; k++) { const tau = t - (C.HIT[k] - .05); if (tau >= 0) { const e = tau < .05 ? tau / .05 : 1 - (tau - .05) / Math.min(.3, C.DN[k] * .32); armE = Math.max(armE, cl(e)); } }
    const hes = sm((t - (C.HERO + 2.3 * b)) / .3) * (1 - sm((t - (C.HERO + 4.3 * b)) / .45)); armE = Math.max(armE, hes * (.26 + .025 * Math.sin(t * 46) + .05 * sm((t - (C.HERO + 3.2 * b)) / .2) * (1 - sm((t - (C.HERO + 3.7 * b)) / .2))));
    const px = -2.75 + armE * 1.75; O.push.position.x = px; O.pushB.position.x = px - .12; O.rod.position.x = (px - 3.0) / 2; O.rod.scale.x = Math.max(.01, px + 3.0);
    // light: cold while it sorts, warm once it is hooked
    L.spot.color.set(0xbdf3ff).lerp(new THREE.Color(0xffe9a0), hooked); L.spot.intensity = 420 + 260 * hooked; L.red.intensity = 30 + 90 * cl(armE); L.p1.color.set(0x2bc4e6).lerp(new THREE.Color(0xffc21a), hooked); O.fan.material.opacity = (.05 + .03 * Math.sin(t * 40)) * (1 - hooked); O.fan.material.color.set(0x46e6ff);
    // camera: scanner eye, then pulled in to the screen
    const sway = 1 - hooked; camera.position.copy(camA.position); camera.quaternion.copy(camA.quaternion); camera.position.x += .05 * Math.sin(t * 1.3) * sway; camera.position.y += .03 * Math.sin(t * 1.9 + 1) * sway;
    const kick = cur >= 0 && cur <= NREJ ? Math.exp(-(t - K[cur] + .12) * 14) : 0; camera.position.z -= .09 * kick; camera.rotateZ(.004 * Math.sin(t * 2.3) * sway); camera.rotateY(-.012 * cl(armE) * sway);
    if (t > C.HERO) { const lean = sm((t - C.HERO - .2) / 2.2) * (1 - turn); camera.position.z -= .5 * lean; camera.position.y -= .12 * lean; }
    if (turn > 0) { const u = eo((t - C.HOOK) / (2 * b)); V.copy(O.sc).setY(panels[NREJ].g.position.y + .98).setZ(panels[NREJ].g.position.z - .05); camera.position.lerp(camB.position.clone().add(V).sub(O.sc), u); camera.quaternion.slerp(camB.quaternion, u); const br = .012 * Math.sin((t - C.HOOK) * 1.1); camera.position.addScaledVector(new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT)), br * 6); }
    camera.fov = 40; camera.updateProjectionMatrix();
  } else {
    const tw = t - C.WIDE, d = O.d || (O.d = new THREE.Object3D()), o = new THREE.Vector3(); let n = 0; O.wT.offset.y = (-tw * 10 / 16) % 1; O.wide = [];
    for (let j = 0; j < LN; j++) for (let i = 0; i < WN; i++, n++) { const dist = 10 * tw + 64 - i * 10 * b; let vis = dist > 0 && (dist >= 50 || j == 3) && dist < 125; lanePos(j, Math.max(dist, 0), o); const pop = dist >= 50 ? 1 + .25 * Math.exp(-(dist - 50) * .5) : 1;
      d.rotation.set(0, 0, 0); d.scale.setScalar(vis ? 1 : 0); d.position.set(o.x, 1.06, o.z); d.updateMatrix(); O.wTray.setMatrixAt(n, d.matrix); d.rotation.x = -.62; d.scale.setScalar(vis ? pop : 0); d.position.set(o.x, 2.15, o.z - .05); d.updateMatrix(); O.wScr.setMatrixAt(n, d.matrix); d.translateZ(-.07); d.updateMatrix(); O.wBack.setMatrixAt(n, d.matrix); if (vis && dist >= 50) O.wide.push([o.x + X0, 2.15, o.z, dist]); }
    O.wScr.instanceMatrix.needsUpdate = O.wTray.instanceMatrix.needsUpdate = O.wBack.instanceMatrix.needsUpdate = true;
    const ph = ((tw / b) % 1 + 1) % 1, pu = Math.exp(-ph * 5); for (const p of O.wArm) p.position.x = p.userData.sx * (4.9 - 1.5 * pu); L.wj.intensity = 260 + 500 * pu;
    const u = eo(tw / 4.6); camera.position.set(X0 + lerp(-2.5, 1.5, u), lerp(9.5, 12.5, u), lerp(18, 24, u)); camera.up.set(0, 1, 0); camera.lookAt(X0, lerp(1.5, .5, u), lerp(-6, -1, u)); camera.fov = 46; camera.updateProjectionMatrix();
  }
  // --- inset camera on the backed-up queue ---
  const insOn = !isWide && t >= C.WARN - .1 && t < C.PROMO;
  if (insOn) { renderer.setViewport(0, 0, 480, 270); renderer.setScissor(0, 0, 480, 270); renderer.setScissorTest(true); panels[NREJ].g.visible = false; renderer.render(scene, camI); panels[NREJ].g.visible = true; ix.drawImage(GLc, 0, H - 270, 480, 270, 0, 0, 480, 270); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); }
  const dark = t < C.EYE - b - .02 || t > C.CARD + .02;        // iris shut / end card: nothing of the hall is visible, skip the 3D pass
  cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1; cx.filter = 'none';
  if (dark) { cx.fillStyle = '#0B0B0D'; cx.fillRect(0, 0, W, H); } else { renderer.render(scene, camera); cx.drawImage(GLc, 0, 0); }
  if (!dark) { bx.filter = 'blur(9px) brightness(1.15)'; bx.drawImage(comp, 0, 0, W / 4, H / 4); bx.filter = 'none'; cx.globalCompositeOperation = 'screen'; cx.globalAlpha = .34; cx.drawImage(bloomC, 0, 0, W, H); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; }
  // cold grade while sorting
  cx.globalCompositeOperation = 'soft-light'; cx.fillStyle = `rgba(40,150,190,${.22 * (1 - hooked)})`; cx.fillRect(0, 0, W, H); cx.globalCompositeOperation = 'source-over';
  const coll = sm((t - C.COLL) / (C.CARD - C.COLL)); if (t > C.LOG1 - .3) { cx.fillStyle = `rgba(11,11,13,${.35 * sm((t - C.LOG1 + .3) / .4) + .65 * coll})`; cx.fillRect(0, 0, W, H); }
  // ================= HUD =================
  const g = hx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = 1; const stut = t >= C.HERO && t < C.HOOK, jit = stut && hash(fr) > .72 ? (hash(fr + 3) - .5) * 14 : 0; g.translate(jit, 0);
  const AC = hooked > .5 ? YE : CY, acA = (a) => hooked > .5 ? `rgba(255,212,0,${a})` : `rgba(70,230,255,${a})`;
  if (t < C.COLL + .01 && t >= C.EYE - 1.5 * b) {
    g.globalAlpha = (1 - coll) * sm((t - (C.EYE - b)) / .4);
    // frame furniture
    brackets(g, 40, 40, W - 40, H - 40, 46, acA(.9), 3); g.strokeStyle = acA(.35); g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 40; i++) { const x = 360 + i * 30; g.moveTo(x, 40); g.lineTo(x, i % 5 ? 50 : 60); g.moveTo(x, H - 40); g.lineTo(x, H - (i % 5 ? 50 : 60)); } g.stroke();
    if (!isWide && hooked < .5) { g.strokeStyle = acA(.5); g.beginPath(); g.moveTo(930, 540); g.lineTo(950, 540); g.moveTo(970, 540); g.lineTo(990, 540); g.moveTo(960, 510); g.lineTo(960, 530); g.moveTo(960, 550); g.lineTo(960, 570); g.stroke(); const sy = stut ? 420 + 6 * hash(fr) : (t * 520) % H; const gr = g.createLinearGradient(0, sy - 60, 0, sy); gr.addColorStop(0, 'rgba(70,230,255,0)'); gr.addColorStop(1, 'rgba(70,230,255,.10)'); g.fillStyle = gr; g.fillRect(40, sy - 60, W - 80, 60); g.fillStyle = 'rgba(70,230,255,.4)'; g.fillRect(40, sy, W - 80, 2); }
    T(g, 'FEED RANKER v9 // ONLINE', 74, 96, 28, AC); T(g, hooked > .5 ? 'OBJECTIVE: KEEP WATCHING THIS ONE' : 'OBJECTIVE: KEEP HUMANS WATCHING', 74, 130, 22, acA(.65), { w: 500 });
    g.fillStyle = RED; if (fr % 30 < 20) { g.beginPath(); g.arc(84, H - 84, 8, 0, 7); g.fill(); } T(g, `T+${t.toFixed(2).padStart(6, '0')}  LANE 01/64`, 104, H - 74, 24, acA(.8), { w: 500 }); T(g, hooked > .5 ? 'PATIENCE: UNLIMITED' : 'PATIENCE: 0.3 SEC', W - 74, H - 74, 28, AC, { a: 'right' });
    // counters
    const bur = 48213 * Math.pow(cl((t - C.EYE) / (C.HERO - C.EYE)), 2.3); g.save(); g.globalAlpha *= lerp(1, .45, hooked); T(g, 'BURIED', W - 74, 110, 44, RED, { a: 'right' }); T(g, pad6(bur), W - 74, 186, 76, '#fff', { a: 'right', w: 800 }); g.restore();
    if (t < C.PROMO) T(g, 'PROMOTED: 0', W - 74, 250, 44, hooked > .5 ? YE : acA(.75), { a: 'right' });
    else { T(g, 'PROMOTED', W - 74, 250, 44, YE, { a: 'right' }); const dig = Math.min(9, 1 + Math.floor((t - C.PROMO) * 3.4)); for (let pass = 0; pass < 3; pass++) { let sN = ''; for (let i = 0; i < dig; i++) sN += i == 0 && pass == 2 ? 1 + Math.floor(hash(fr * .37) * 9) : Math.floor(hash(fr * 7.3 + i * 13 + pass * 101) * 10); g.save(); g.globalAlpha *= pass == 2 ? 1 : .3; T(g, sN, W - 74, 330 + (pass - 2) * 16, 80, YE, { a: 'right', w: 800 }); g.restore(); } }
    if (!isWide) {
      // small scrolling log (decoration) while it sorts
      if (t < C.HERO + .4) { const lines = []; for (let k = 0; k <= Math.min(cur, NREJ - 1); k++) { const a = K[k], dd = C.DN[k], id = 10000 + Math.floor(hash(k + 1) * 89999); lines.push([a - .1, `> vid_${id} in frame`], [a + .1 * dd, `  ${REASONS[k].toLowerCase()}`], [a + .45 * dd, '  verdict: REJECT'], [a + .6 * dd, '  arm_01 fire. buried.']); } const vis = lines.filter(l => l[0] <= t).slice(-15); vis.forEach((l, i) => T(g, l[1], 74, 330 + i * 31, 22, l[1].includes('REJECT') ? RED : acA(.3 + .6 * (i + 1) / vis.length), { w: 500 }));
 }
      // queue boxes
      if (hooked < .3) for (let k = cur + 1; k <= Math.min(cur + 3, NP - 1); k++) { const [x0, y0, x1, y1] = bbox(panels[k], 6); g.strokeStyle = acA(.38); g.lineWidth = 1.5; g.strokeRect(x0, y0, x1 - x0, y1 - y0); T(g, 'PENDING', x0, y0 - 8, 16, acA(.5), { w: 500 }); }
      // the box on the video under the scanner
      if (cur >= 0) { const p = panels[cur], rejT = cur < NREJ ? C.A[cur] + .45 * C.DN[cur] : 1e9, hitT = cur < NREJ ? C.HIT[cur] : 1e9; if (t < hitT + .1) { let [x0, y0, x1, y1] = bbox(p); const sn = 1 - eo((t - (K[cur] - .12)) / .12), col = t >= rejT ? RED : (cur == NREJ ? AC : CY); const ex = 70 * sn; x0 -= ex; y0 -= ex; x1 += ex; y1 += ex; g.save(); g.globalAlpha *= t > hitT ? 1 - (t - hitT) / .1 : 1;
          g.strokeStyle = col; g.lineWidth = 1.5; g.globalAlpha *= .6; g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.globalAlpha /= .6; brackets(g, x0, y0, x1, y1, 34, col, 5);
          if (hooked < .5) { g.fillStyle = col; const lw = 210; g.fillRect(x0 - 2.5, y0 - 36, lw, 32); T(g, `VID ${10000 + Math.floor(hash(cur + 1) * 89999)}`, x0 + 8, y0 - 12, 22, INK);
            if (cur < NREJ && t < rejT) { const u = cl((t - K[cur]) / (rejT - K[cur])), sy = lerp(y0, y1, u); g.fillStyle = 'rgba(70,230,255,.85)'; g.fillRect(x0, sy, x1 - x0, 3); g.fillStyle = 'rgba(70,230,255,.10)'; g.fillRect(x0, y0, x1 - x0, sy - y0); }
            if (cur < NREJ && t >= rejT) { g.strokeStyle = RED; g.lineWidth = 7; g.beginPath(); g.moveTo(x0 + 30, y0 + 30); g.lineTo(x1 - 30, y1 - 30); g.moveTo(x1 - 30, y0 + 30); g.lineTo(x0 + 30, y1 - 30); g.stroke(); }
            if (cur == NREJ) { const u = ((t - C.HERO) * 1.1) % 1, sy = lerp(y0, y1, .5 + .42 * Math.sin(u * 6.283) * Math.exp(-(t - C.HERO) * .5)); g.fillStyle = 'rgba(70,230,255,.9)'; g.fillRect(x0, sy, x1 - x0, 3); } }
          g.restore(); } }
      // verdict strip
      if (cur >= 0 && t < C.PROMO) { let reason, t0, stamp = null, sCol = RED, sT = 0;
        if (cur < NREJ) { t0 = C.A[cur] + .1 * C.DN[cur]; if (t < t0 && cur > 0) { reason = REASONS[cur - 1]; stamp = 'REJECT'; sT = 9; } else { reason = typed(REASONS[cur], t, t0, 160); if (t >= C.A[cur] + .45 * C.DN[cur]) { stamp = 'REJECT'; sT = t - (C.A[cur] + .45 * C.DN[cur]); } } }
        else { t0 = C.HERO + .3 * b; if (t < t0) { reason = REASONS[NREJ - 1]; stamp = 'REJECT'; sT = 9; } else { reason = typed('HOOK: FOUND', t, t0, 40); if (t >= C.HERO + b) { if (t < C.HOOK) { stamp = 'ANALYSING' + '.'.repeat(1 + Math.floor((t - C.HERO) * 5) % 3); sCol = null; } else { stamp = 'WATCHING'; sCol = YE; } sT = t - (t < C.HOOK ? C.HERO + b : C.HOOK); } } }
        if (reason !== undefined) { g.font = '700 64px JB'; const wr = g.measureText(cur < NREJ ? (t < t0 ? reason : REASONS[cur]) : (t < t0 ? reason : 'HOOK: FOUND')).width, sw = stamp ? (sCol === null ? 500 : stamp.length * 51 + 60) : 348, tot = wr + 50 + sw, x0 = 960 - tot / 2, y = 950;
          g.fillStyle = 'rgba(4,9,13,.78)'; g.fillRect(x0 - 28, y - 56, wr + 56, 112); g.fillStyle = cur == NREJ && t >= t0 ? AC : CY; g.fillRect(x0 - 28, y - 56, 6, 112); T(g, reason, x0, y + 22, 64, '#fff');
          if (stamp) { const sc = 1 + 1.3 * (1 - eo(sT / .09)), sx = x0 + wr + 50 + sw / 2; g.save(); g.translate(sx, y); g.scale(sc, sc); g.rotate(sCol === RED ? -.035 : 0);
            if (sCol === null) { g.strokeStyle = CY; g.lineWidth = 4; g.strokeRect(-sw / 2, -52, sw, 104); T(g, stamp, -sw / 2 + 28, 22, 60, hash(fr) > .2 ? CY : '#fff'); } else { g.fillStyle = sCol; g.fillRect(-sw / 2, -56, sw, 112); T(g, stamp, 0, 28, 84, INK, { a: 'center', w: 800 }); } g.restore(); } } }
      // the machine talks to itself (large)
      if (t >= C.HERO + 1.5 * b && t < C.HOOK + 1.2 * b) { const a = 1 - sm((t - C.HOOK - .6 * b) / (.6 * b)); g.save(); g.globalAlpha *= a; [['watch time exceeding estimate', 1.5], ['re-scanning', 3.3], ['unable to look away', 4.4]].forEach(([sx, bt], i) => { const t0 = C.HERO + bt * b; if (t < t0) return; const st = typed(sx, t, t0, 70), y = 330 + i * 64; g.font = '700 46px JB'; g.fillStyle = 'rgba(4,9,13,.8)'; g.fillRect(64, y - 46, g.measureText('> ' + sx).width + 34, 60); T(g, '> ' + st + (st.length < sx.length || (i == 2 && fr % 16 < 8) ? '█' : ''), 78, y, 46, i == 2 ? YE : CY); }); g.restore(); }
      // hooked: admiring tags
      if (t >= C.TAGS[0] && t < C.PROMO + .2) { g.save(); g.globalAlpha *= 1 - sm((t - (C.PROMO - .25)) / .25); TAGS.forEach(([a, v, right, y], i) => { const tt = t - C.TAGS[i]; if (tt < 0) return; const sc = back(tt / .22), r = chip(g, [a, v], right ? W - 54 : 54, y, 44, YE, INK, { s: sc, right }); const ex = right ? r[0] : r[0] + r[2], dx = right ? -1 : 1, u = eo((tt - .1) / .25); if (tt > .1) { g.strokeStyle = YE; g.lineWidth = 4; g.beginPath(); g.moveTo(ex, y + r[3] / 2); g.lineTo(ex + dx * 90 * u, y + r[3] / 2); g.stroke(); g.fillStyle = YE; g.beginPath(); g.arc(ex + dx * 90 * u, y + r[3] / 2, 9, 0, 7); g.fill(); } }); g.restore(); }
      // warning, dismissed
      if (insOn) { const a = sm((t - C.WARN + .1) / .15) * (1 - sm((t - (C.PROMO - .2)) / .2)); g.save(); g.globalAlpha *= a; const x = 1404, y = 786; g.fillStyle = INK; g.fillRect(x - 6, y - 40, 492, 316); g.drawImage(insC, x, y); g.strokeStyle = t < C.IGN ? RED : acA(.5); g.lineWidth = 3; g.strokeRect(x, y, 480, 270); T(g, 'CAM 02 // QUEUE', x + 4, y - 12, 22, t < C.IGN ? RED : acA(.7)); g.restore(); }
      if (t >= C.WARN && t < C.IGN) { const on = Math.floor((t - C.WARN) / (b / 4)) % 2 == 0 || t > C.WARN + b; g.save(); g.globalAlpha *= on ? 1 : .35; g.font = '800 62px JB'; const w = g.measureText('! QUEUE BACKING UP').width + 80; g.fillStyle = RED; g.fillRect(960 - w / 2, 46, w, 100); T(g, '! QUEUE BACKING UP', 960, 118, 62, INK, { a: 'center', w: 800 }); g.restore(); }
      if (t >= C.IGN && t < C.PROMO) { const s2 = '> ' + typed('IGNORE. REPLAY.', t, C.IGN + .05, 45); g.font = '800 62px JB'; const w = g.measureText('> IGNORE. REPLAY.').width + 80; g.fillStyle = 'rgba(4,9,13,.9)'; g.fillRect(960 - w / 2, 46, w, 100); g.strokeStyle = YE; g.lineWidth = 4; g.strokeRect(960 - w / 2, 46, w, 100); T(g, s2, 960 - w / 2 + 40, 118, 62, YE, { w: 800 }); if (t >= C.REPLAY - .24 && t < C.REPLAY + .5) T(g, '◀◀ REPLAY', 960, 540, 90, '#fff', { a: 'center', w: 800 }); }
      // PROMOTE TO EVERYONE
      if (t >= C.PROMO) { const tt = t - C.PROMO, sc = 1 + 1.6 * (1 - eo(tt / .11)), sh = Math.exp(-tt * 9) * 16; g.save(); g.translate(960 + sh * Math.sin(tt * 90), 520 + sh * Math.cos(tt * 70)); g.rotate(-.05); g.scale(sc, sc); g.font = '800 118px JB'; const w = g.measureText('PROMOTE TO EVERYONE').width + 110; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-w / 2 + 14, -96, w, 220); g.fillStyle = PR; g.fillRect(-w / 2, -110, w, 220); g.strokeStyle = YE; g.lineWidth = 8; g.strokeRect(-w / 2 + 14, -96, w - 28, 192); T(g, 'PROMOTE TO EVERYONE', 0, 42, 118, '#fff', { a: 'center', w: 800 }); g.restore(); }
    } else {
      // wide: every copy gets a box
      const tw = t - C.WIDE; let n = 0; for (const [x, y, z, dist] of O.wide) { V.set(x, y, z).project(camera); if (V.z > 1 || Math.abs(V.x) > .97 || Math.abs(V.y) > .93) continue; const px = (V.x + 1) * W / 2, py = (1 - V.y) * H / 2, sz = 2400 / camera.position.distanceTo(new THREE.Vector3(x, y, z)), a = cl((dist - 50) / 6); if (sz < 22) continue; g.save(); g.globalAlpha *= a * .9; brackets(g, px - sz, py - sz * .58, px + sz, py + sz * .58, sz * .28, YE, 3); if (sz > 60 && n++ < 12) T(g, 'PROMOTED', px - sz, py - sz * .58 - 8, 18, YE); g.restore(); }
      chip(g, ['VERDICT: PROMOTE TO EVERYONE'], 74, 160, 44, PR, '#fff', { s: back(tw / .25), border: YE });
      [['source identified: POWER', C.LOG1], ['note to self: more like this', C.LOG2]].forEach(([sx, t0], i) => { if (t < t0) return; const st = typed(sx, t, t0, 38), y = 880 + i * 84; g.font = '700 56px JB'; const w = g.measureText('> ' + sx).width + 40; g.fillStyle = 'rgba(4,6,8,.86)'; g.fillRect(64, y - 58, w, 76); const pre = '> '; T(g, pre, 82, y, 56, YE); const px = 82 + g.measureText(pre).width; if (i == 0 && st.length > 19) { T(g, st.slice(0, 19), px, y, 56, '#fff'); T(g, st.slice(19), px + g.measureText(st.slice(0, 19)).width, y, 56, PR, { w: 800 }); } else T(g, st, px, y, 56, '#fff'); if (st.length < sx.length || (i == 1 && fr % 16 < 8) && t < C.COLL) T(g, '█', px + g.measureText(st).width, y, 56, YE); });
    }
    g.globalAlpha = 1;
  }
  // ---------- boot text ----------
  if (t < C.EYE + .3) { const a = 1 - sm((t - (C.EYE - 1.5 * b)) / (.45 * b)); g.save(); g.globalAlpha = a; [['FEED RANKER v9 // ONLINE', .12, CY], ['OBJECTIVE: KEEP HUMANS WATCHING', 1.0, '#fff'], ['PATIENCE: 0.3 SEC', 1.9, YE]].forEach(([sx, t0, col], i) => { if (t < t0) return; const st = typed(sx, t, t0, 60), y = 430 + i * 104; T(g, st, 300, y, 62, col); if (st.length < sx.length || (i == 2 || t < [1.0, 1.9, 9][i]) && fr % 14 < 8) { g.font = '700 62px JB'; T(g, '█', 300 + g.measureText(st).width + 4, y, 62, col); } }); T(g, 'boot sequence // sensor warm', 300, 330, 24, 'rgba(70,230,255,.5)', { w: 500 }); g.restore(); }
  // ---------- collapse into the mark, end card ----------
  if (t >= C.COLL) { g.setTransform(1, 0, 0, 1, 0, 0); const u = eo((t - C.COLL) / (C.CARD - C.COLL)), ms = 210, mx = 960, my = 232, x0 = lerp(40, mx - ms / 2 - 22, u), y0 = lerp(40, my - ms / 2 - 22, u), x1 = lerp(W - 40, mx + ms / 2 + 22, u), y1 = lerp(H - 40, my + ms / 2 + 22, u);
    g.strokeStyle = 'rgba(70,230,255,.07)'; g.lineWidth = 1; g.globalAlpha = sm((t - C.CARD) / .5); g.beginPath(); for (let x = 60; x < W; x += 60) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 60; y < H; y += 60) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); g.globalAlpha = 1;
    brackets(g, x0, y0, x1, y1, lerp(46, 30, u), YE, 4);
    if (t >= C.CARD - .08) { const tt = t - (C.CARD - .08), sc = 1 + .5 * (1 - eo(tt / .14)); mark(g, mx, my, ms * sc, cl(tt / .06)); T(g, 'SOURCE: POWER // LOCKED', mx, my + ms / 2 + 66, 26, 'rgba(70,230,255,.85)', { a: 'center', w: 500 }); brackets(g, 40, 40, W - 40, H - 40, 46, 'rgba(70,230,255,.6)', 3); T(g, 'status: still watching', 74, H - 74, 24, 'rgba(70,230,255,.6)', { w: 500 }); if (fr % 30 < 20) { g.fillStyle = PR; g.beginPath(); g.arc(W - 84, H - 82, 8, 0, 7); g.fill(); } }
    if (t >= C.L1) T(g, typed('Make the algorithm stop sorting.', t, C.L1, 70), 960, 520, 70, '#fff', { a: 'center', f: 'Mont', w: 800 });
    if (t >= C.L2) { const tt = t - C.L2, sc = 1 + .12 * (1 - eo(tt / .16)); g.save(); g.translate(960, 690); g.scale(sc, sc); g.globalAlpha = cl(tt / .08); T(g, 'powerstudios.online', 0, 44, 136, YE, { a: 'center', f: 'Mont', w: 900 }); g.font = '900 136px Mont'; const w = g.measureText('powerstudios.online').width / 2 + 40, ex = 60 * (1 - eo(tt / .2)); brackets(g, -w - ex, -84 - ex, w + ex, 84 + ex, 36, CY, 4); g.restore(); if (tt > .25) chip(g, ['GO HERE'], 960 + w + 4, 778, 44, CY, INK, { s: back((tt - .25) / .2), right: true }); }
    if (t >= C.L3) T(g, typed('First edit in 24 hours.', t, C.L3, 50), 960, 930, 50, '#fff', { a: 'center' });
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // HUD onto the picture, with glow
  cx.drawImage(hud, 0, 0); O.gx.globalCompositeOperation = 'copy'; O.gx.filter = 'blur(3.5px)'; O.gx.drawImage(hud, 0, 0, W / 2, H / 2); O.gx.filter = 'none'; cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = .4; cx.drawImage(O.gc, 0, 0, W, H); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  // the eye: black before boot, iris opens
  if (t < C.EYE + b) { const u = eo((t - (C.EYE - b)) / (1.6 * b)), r = u * 1250; cx.save(); cx.fillStyle = '#020405'; cx.beginPath(); cx.rect(0, 0, W, H); if (r > 1) { for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.2832 + u * 1.2, x = 960 + r * Math.cos(a), y = 540 + r * Math.sin(a); i ? cx.lineTo(x, y) : cx.moveTo(x, y); } } cx.fill('evenodd'); if (r > 1) { cx.strokeStyle = 'rgba(70,230,255,.7)'; cx.lineWidth = 4; cx.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.2832 + u * 1.2, x = 960 + r * Math.cos(a), y = 540 + r * Math.sin(a); i ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke(); } cx.restore(); if (t < C.EYE) { cx.globalAlpha = 1; cx.drawImage(hud, 0, 0); } }
  // flashes on the big hits
  for (const [t0, col, amt] of [[C.PROMO, '227,23,55', .35], [C.WIDE, '255,212,0', .22], [C.CARD - .08, '255,255,255', .12]]) if (t >= t0 && t < t0 + .3) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = `rgba(${col},${amt * (1 - (t - t0) / .3)})`; cx.fillRect(0, 0, W, H); cx.globalCompositeOperation = 'source-over'; }
  const fo = t > C.D - .3 ? sm((t - (C.D - .3)) / .25) : 0; if (fo > 0) { cx.fillStyle = `rgba(0,0,0,${fo})`; cx.fillRect(0, 0, W, H); }
  // ---------- lens ----------
  const hitK = Math.exp(-Math.abs(t - C.HERO) * 6) + (stut ? .5 + .5 * hash(fr + 9) : 0) * .6 + Math.exp(-Math.max(0, t - C.PROMO) * 6) * (t >= C.PROMO ? 1 : 0) + Math.exp(-Math.max(0, t - C.REPLAY + .24) * 8) * (t >= C.REPLAY - .24 ? 1 : 0);
  compTex.needsUpdate = true; postMat.uniforms.time.value = fr % 977; postMat.uniforms.k.value = t >= C.CARD ? .035 : .075; postMat.uniforms.ca.value = .0035 + .012 * cl(hitK); postMat.uniforms.noise.value = .055 + .05 * cl(hitK); postMat.uniforms.tear.value = (stut && hash(fr + 1) > .55 ? .02 : 0) + (t >= C.REPLAY - .24 && t < C.REPLAY ? .03 : 0);
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.render(postScene, postCam); renderer.toneMapping = tm; renderer.getContext().finish();
  ox.drawImage(GLc, 0, 0); return out.toDataURL('image/jpeg', q || .93);
}
window.boot = boot; window.frame = frame1;
