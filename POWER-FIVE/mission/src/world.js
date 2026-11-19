// MISSION PASSED: the open world. An original low/mid-poly coastal city at golden hour (Three.js): instanced buildings, palms, neon signs with invented words,
// a causeway, a generic convertible, pedestrians, billboards that play POWER's finished edits. Rendered at 1280x720 into a half-float target, then one post pass
// (mip-chain bloom, chromatic fringe, heat haze, teal-and-magenta grade, vignette, grain) to 1920x1080. Every frame is a pure function of film time.
import * as THREE from 'three';
export const W = 1920, H = 1080, RW = 1280, RH = 720;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3);
export const back = u => { u = cl(u); const c = 2.2; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
export async function bmp(u) { const r = await fetch(u); if (!r.ok) throw new Error('img ' + u); return createImageBitmap(await r.blob()); }
export let GLc; let C, b, renderer, rt, scene, camera, postScene, postCam, postMat;
const O = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), S3 = new THREE.Vector3(), COL = new THREE.Color();
const HT = { low: 9, mid: 22, tall: 44 }, BL = [], BB = [], PED = [], NP = 64, MKZ = [-244, -300, -352, -420, -486, -556];
const S_T = 1.667, VEL = 55, RAMP = 12;
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const lam = (hex, o = {}) => new THREE.MeshLambertMaterial({ color: hex, ...o });
const glow = (r, g, bl, o = {}) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); m.color.setRGB(r, g, bl); return m; };
function box(par, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); par.add(m); return m; }
function setI(im, i, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) { E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); V.set(x, y, z); S3.set(sx, sy, sz); M4.compose(V, Q, S3); im.setMatrixAt(i, M4); }
const POST_F = `precision highp float; uniform sampler2D tD; uniform float time, desat, ca, haze, zoom, night, flash; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p + time*.37, vec2(12.9898,78.233))) * 43758.5453); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){ vec2 uv = (vUv - .5) / zoom + .5;
  float hz = haze * smoothstep(.30,.44,uv.y) * smoothstep(.66,.50,uv.y);
  uv.x += sin(uv.y*170. + time*.9) * .0016 * hz; uv.y += sin(uv.x*110. + time*1.3) * .0011 * hz;
  vec2 d = uv - .5; float r2 = dot(d,d); vec2 o = d * ca * (.4 + r2*5.);
  vec3 c = vec3(texture2D(tD, uv + o).r, texture2D(tD, uv).g, texture2D(tD, uv - o).b);
  vec3 bl = vec3(0.); vec2 px = 1. / vec2(1280., 720.);
  for (int i = 0; i < 4; i++) { float l = 2.5 + float(i); float s = exp2(l) * .5; vec2 j = vec2(mod(float(i),2.)-.5, floor(float(i)/2.)-.5);
    vec3 a = (textureLod(tD, uv + j*px*s, l).rgb + textureLod(tD, uv - j*px*s, l).rgb + textureLod(tD, uv + vec2(-j.y,j.x)*px*s, l).rgb + textureLod(tD, uv - vec2(-j.y,j.x)*px*s, l).rgb) * .25;
    bl += a * smoothstep(.55, 2.2, max(a.r, max(a.g, a.b))) * (.34 - .04*float(i)); }
  c += bl * 1.25;
  c = aces(c * 1.05);
  float lu = dot(c, vec3(.3,.59,.11));
  c = mix(c, c * mix(vec3(.78,1.03,1.10), vec3(1.12,.97,1.02), smoothstep(.15,.75,lu)), .75);      // teal shadows, magenta-warm highlights
  c = mix(vec3(lu), c, 1.22); c = max(c, 0.);
  c = mix(c, vec3(lu*.82), desat);
  c = pow(c, vec3(1./2.2));
  c *= 1. - .5 * smoothstep(.32, .95, length(d * vec2(1.15,1.)));
  c += (h(vUv*vec2(1920.,1080.)) - .5) * .05; c += flash;
  gl_FragColor = vec4(c, 1.); }`;
// ---------- drawn textures ----------
function skyTex(night) { const c = cv(1024, 512), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512);
  if (night) { [[0, '#05030f'], [.3, '#0d0726'], [.44, '#3a1259'], [.5, '#a0286e'], [.51, '#12081f'], [1, '#05030f']].forEach(([s, col]) => gr.addColorStop(s, col)); }
  else { [[0, '#2a1f6e'], [.22, '#5b2f8f'], [.36, '#c2408c'], [.44, '#ff7a4a'], [.492, '#ffc46a'], [.5, '#ffe2a0'], [.51, '#b0506a'], [1, '#402040']].forEach(([s, col]) => gr.addColorStop(s, col)); }
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  if (night) { for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${.25 + .7 * hash(i)})`; const s = hash(i + .5) > .9 ? 2 : 1; g.fillRect(hash(i + .1) * 1024, hash(i + .3) * 230, s, s); } }
  else { const rg = g.createRadialGradient(768, 236, 0, 768, 236, 300); rg.addColorStop(0, 'rgba(255,240,190,.95)'); rg.addColorStop(.25, 'rgba(255,170,90,.55)'); rg.addColorStop(1, 'rgba(255,120,80,0)'); g.fillStyle = rg; g.fillRect(400, 0, 624, 512);
    for (let i = 0; i < 26; i++) { const x = hash(i) * 1024, y = 120 + hash(i + .4) * 115, w = 60 + hash(i + .7) * 190; g.fillStyle = i % 3 ? 'rgba(255,150,170,.34)' : 'rgba(90,40,120,.38)'; g.beginPath(); g.ellipse(x, y, w, 3 + hash(i + .2) * 5, 0, 0, 7); g.fill(); } }
  return tex(c); }
function winTex(emis) { const c = cv(256, 512), g = c.getContext('2d'); g.fillStyle = emis ? '#000' : '#f4e9df'; g.fillRect(0, 0, 256, 512);
  for (let r = 0; r < 8; r++) { if (!emis) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, r * 64 + 58, 256, 6); }
    for (let k = 0; k < 4; k++) { const hh = hash(r * 7 + k * 13 + 3); if (emis) { if (hh < .5) continue; g.fillStyle = hh > .93 ? '#ff5ad0' : hh > .86 ? '#5ae0ff' : hh > .7 ? '#ffe7b0' : '#ffc470'; } else g.fillStyle = hh > .6 ? '#39456b' : '#20294a'; g.fillRect(k * 64 + 12, r * 64 + 12, 40, 38); } }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function signTex(s, col, col2) { const c = cv(1024, 256), g = c.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.fillStyle = 'rgba(8,6,16,.92)'; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = col2; g.lineWidth = 10; g.shadowColor = col2; g.shadowBlur = 26; g.strokeRect(22, 22, 980, 212);
  g.font = '150px Bu'; let w = g.measureText(s).width; const f = Math.min(1, 900 / w); g.font = `${150 * f}px Bu`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 34; g.fillStyle = col; g.fillText(s, 512, 136); g.shadowBlur = 8; g.fillStyle = '#fff'; g.globalAlpha = .75; g.fillText(s, 512, 136); return tex(c); }
function labelTex(s, bg, fg, w = 512, h = 300, size = 150) { const c = cv(w, h), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); g.font = `${size}px An`; const f = Math.min(1, (w - 60) / g.measureText(s).width); g.font = `${size * f}px An`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.fillText(s, w / 2, h / 2 + 8); return tex(c); }
function waterTex() { const c = cv(64, 512), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#f09060'); gr.addColorStop(.12, '#b04a78'); gr.addColorStop(.4, '#2a5a8a'); gr.addColorStop(1, '#0e3e58'); g.fillStyle = gr; g.fillRect(0, 0, 64, 512); return tex(c); }
// ---------- build ----------
function build() {
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 70, 620); camera = new THREE.PerspectiveCamera(55, 16 / 9, .3, 2500);
  O.skyD = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex(false), side: THREE.BackSide, fog: false, depthWrite: false })); O.skyD.material.color.setRGB(1.25, 1.25, 1.25); scene.add(O.skyD);
  O.skyN = new THREE.Mesh(new THREE.SphereGeometry(1480, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex(true), side: THREE.BackSide, fog: false, transparent: true, depthWrite: false })); scene.add(O.skyN);
  O.sunDisc = new THREE.Mesh(new THREE.CircleGeometry(62, 40), glow(7, 3.6, 1.3, { transparent: true })); O.sunDisc.position.set(0, 105, -1400); scene.add(O.sunDisc);
  O.sun = new THREE.DirectionalLight(0xffffff, 1); O.sun.position.set(-.15, .22, -1); scene.add(O.sun); O.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(O.hemi);
  // ground, beach, water, causeway
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), lam(0x4a4254)); gnd.rotation.x = -Math.PI / 2; gnd.position.set(0, -.02, 50); scene.add(gnd);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(900, 22), lam(0xf0c9a0)); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0, -205); scene.add(sand);
  O.water = new THREE.Mesh(new THREE.PlaneGeometry(3000, 1400), new THREE.MeshBasicMaterial({ map: waterTex(), fog: false })); O.water.rotation.x = -Math.PI / 2; O.water.position.set(0, -1.6, -900); scene.add(O.water);
  O.streak = new THREE.Mesh(new THREE.PlaneGeometry(26, 1300), glow(1.2, .5, .25, { transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); O.streak.rotation.x = -Math.PI / 2; O.streak.position.set(0, -1.5, -900); scene.add(O.streak);
  box(scene, 14, .6, 460, lam(0x5a5062), 0, -.3, -430); box(scene, .4, 1.1, 460, lam(0xe8d8d0), -7, .55, -430); O.railR = box(scene, .4, 1.1, 460, lam(0xe8d8d0), 7, .55, -430);
  for (const s of [-1, 1]) box(scene, 5, .22, 270, lam(0xd9b9b0), s * 9.5, .11, -65);
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .04, 4), glow(1.5, 1.2, .4, { fog: true }), 90); for (let i = 0; i < 90; i++) setI(dash, i, 0, .03, 70 - i * 8.2); scene.add(dash);
  const lampP = new THREE.InstancedMesh(new THREE.BoxGeometry(.25, 8, .25), lam(0x2a2434), 44), lampG = new THREE.InstancedMesh(new THREE.SphereGeometry(.55, 8, 6), glow(5, 3.4, 2), 44);
  for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, z = -212 - Math.floor(i / 2) * 20; setI(lampP, i, s * 7.4, 4, z); setI(lampG, i, s * 6.6, 8.1, z); } scene.add(lampP, lampG);
  const pil = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 8, 3), lam(0x6a5a70), 12); for (let i = 0; i < 12; i++) setI(pil, i, 0, -4.4, -225 - i * 38); scene.add(pil);
  // the stunt ramp (left lane, kicked toward open water)
  const rm = lam(0xffd400); O.ramp = new THREE.Mesh(new THREE.BoxGeometry(5, .35, RAMP + 1), rm); O.ramp.position.set(-2.6, 2.05, -150 - VEL * S_T + RAMP / 2 - .2); O.ramp.rotation.set(.35, .1, 0, 'YXZ'); scene.add(O.ramp); box(scene, 4.6, 4, .5, lam(0x2a2434), -2.9, 2, -150 - VEL * S_T - .3).rotation.y = .1;
  // buildings
  const pal = [0xf6c6b0, 0xf2a7a0, 0x9fd8d0, 0xf7e3b5, 0xc9b6e8, 0xffffff, 0xf0b97a, 0x7fc7c9, 0xff9fb6];
  const hero = { '22,-110': 'tall', '-40,-74': 'tall', '-22,-74': 'mid', '22,-92': 'mid', '-22,-20': 'mid', '22,-128': 'mid', '-22,16': 'low', '22,-20': 'low', '22,-38': 'low', '-22,-128': 'mid', '22,-164': 'low', '-22,-164': 'low', '-22,-182': 'low', '22,-182': 'low', '40,-182': 'low', '-40,-182': 'mid' };
  for (const x of [-134, -116, -98, -80, -62, -40, -22, 22, 40, 62, 80, 98, 116, 134]) for (let z = -182; z <= 124; z += 18) { const m = ((z % 50) + 50) % 50; if (Math.min(m, 50 - m) < 7) continue; const hh = hash(x * 3.1 + z * 1.7), ax = Math.abs(x);
    const type = hero[`${x},${z}`] || (ax == 22 ? (hh < .4 ? 'low' : 'mid') : ax == 40 ? (hh < .5 ? 'mid' : 'tall') : hh < .25 ? 'low' : hh < .65 ? 'mid' : 'tall'); BL.push({ x, z, type, c: pal[Math.floor(hash(x + z * 9.3) * pal.length)] }); }
  for (let i = 0; i < 14; i++) BL.push({ x: -200 + i * 30 + hash(i) * 10, z: -900 - hash(i + 5) * 60, type: 'tall', c: 0xb090c0, far: 1 });
  O.winE = []; const wd = winTex(false), we = winTex(true);
  for (const [type, w] of [['low', 14], ['mid', 14], ['tall', 15]]) { const hgt = HT[type], list = BL.filter(q => q.type == type), a = wd.clone(), e = we.clone(); a.repeat.set(1, hgt / 26.4); e.repeat.set(1, hgt / 26.4); a.needsUpdate = e.needsUpdate = true;
    const side = new THREE.MeshLambertMaterial({ map: a, emissive: 0xffffff, emissiveMap: e }), roof = lam(0x8a7a88); O.winE.push(side);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(w, hgt, w), [side, side, roof, roof, side, side], list.length); list.forEach((q, i) => { setI(im, i, q.x, hgt / 2, q.z, 0, 1, q.far ? 1.6 : 1, 1); im.setColorAt(i, COL.setHex(q.c)); }); scene.add(im); }
  // palms
  const pp = []; for (let z = 62; z > -196; z -= 12.5) for (const s of [-1, 1]) pp.push([s * 11.6, z]); for (let x = -140; x <= 140; x += 14) if (Math.abs(x) > 16) pp.push([x + hash(x) * 5, -203 + hash(x + 2) * 6]);
  const fg = new THREE.PlaneGeometry(3.8, 1.1, 6, 1); fg.translate(1.9, 0, 0); fg.rotateX(-Math.PI / 2); const pa = fg.attributes.position; for (let i = 0; i < pa.count; i++) { const l = pa.getX(i); pa.setY(i, .5 * l - .2 * l * l); pa.setZ(i, pa.getZ(i) * (1 - l / 3.8 * .85)); } fg.computeVertexNormals();
  const tg = new THREE.CylinderGeometry(.16, .3, 7.4, 6); tg.translate(0, 3.7, 0);
  const trunks = new THREE.InstancedMesh(tg, lam(0x6b4a3a), pp.length), fronds = new THREE.InstancedMesh(fg, lam(0x1f6b52, { side: THREE.DoubleSide }), pp.length * 8);
  pp.forEach(([x, z], i) => { const lean = (hash(i * 3.3) - .5) * .22, hs = .85 + hash(i * 1.9) * .4; setI(trunks, i, x, 0, z, hash(i) * 6, 1, hs, 1, 0, lean); const tx = x - Math.sin(lean) * 7.4 * hs * Math.cos(hash(i) * 6), ty = 7.3 * hs; for (let k = 0; k < 8; k++) setI(fronds, i * 8 + k, tx, ty, z, k * .785 + hash(i + k) * .5, 1, 1, 1, 0, (hash(i * 8 + k) - .5) * .5); }); scene.add(trunks, fronds);
  // neon signs: our own invented words
  O.signs = [];
  for (const [s, col, col2, x, y, z, ry, w] of [['HOOK MOTEL', '#ff4fd8', '#46e6ff', -22, 12.6, 23.2, .3, 13], ['CUT & GRADE', '#46e6ff', '#ffd400', 22, 12.6, -13, -.3, 13], ['RENDER BAR', '#ffd400', '#ff4fd8', 22, 12.6, -31, -.3, 13], ['CAPTIONS 24H', '#7dff9a', '#ff4fd8', -22, 25.8, -121, .25, 13.5], ['RENDER BAR', '#ffd400', '#ff4fd8', 22, 12.4, -157, -.25, 13], ['HOOK MOTEL', '#ff4fd8', '#46e6ff', -22, 12.4, -157, .25, 13], ['CUT & GRADE', '#46e6ff', '#ffd400', -22, 12.4, -175, .25, 12], ['CAPTIONS 24H', '#7dff9a', '#ff4fd8', 22, 12.4, -175, -.25, 12]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: signTex(s, col, col2), fog: false })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); O.signs.push(m); box(scene, .3, 3.4, .3, lam(0x2a2434), x - 4 * Math.cos(ry), y - 2.6, z - .3); box(scene, .3, 3.4, .3, lam(0x2a2434), x + 4 * Math.cos(ry), y - 2.6, z - .3); }
  // billboards: 4 clips in one atlas; first four are hand-placed near the boulevard
  for (const [x, z] of [[-22, -74], [22, -92], [-22, -20], [22, -128]]) BB.push({ x, z, y: 22 + 5.2 });
  BL.filter(q => !q.far && Math.abs(q.x) <= 98 && !hero[`${q.x},${q.z}`] && hash(q.x * 5.7 + q.z * 2.3) > .52).slice(0, 34).forEach(q => BB.push({ x: q.x, z: q.z, y: HT[q.type] + 5.2 }));
  BB.forEach((q, i) => { q.ry = -Math.sign(q.x) * .22; q.q = i % 4; q.on = i < 4 ? C.MS[Math.min(4, i + 1)] + 2 * b : C.MS[5] + (.5 + hash(i * 3.7) * 1.3) * b; });
  O.bbC = cv(768, 432); O.bbX = O.bbC.getContext('2d'); O.bbT = tex(O.bbC); O.bb = [];
  for (let k = 0; k < 4; k++) { const g = new THREE.PlaneGeometry(13.6, 7.65), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + k % 2) / 2, (uv.getY(i) + (k < 2 ? 1 : 0)) / 2);
    const list = BB.filter(q => q.q == k), im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: O.bbT, fog: false }), list.length); list.forEach((q, i) => { setI(im, i, q.x, q.y, q.z + .3, q.ry, 1, 1, 1, -.12); q.im = im; q.i = i; }); scene.add(im); O.bb.push(im); }
  const fr = new THREE.InstancedMesh(new THREE.BoxGeometry(14.6, 8.6, .5), lam(0x1a1622), BB.length), leg = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, 2, .6), lam(0x1a1622), BB.length); BB.forEach((q, i) => { setI(fr, i, q.x, q.y, q.z, q.ry, 1, 1, 1, -.12); setI(leg, i, q.x, q.y - 4.6, q.z); }); scene.add(fr, leg);
  // the car: a generic convertible, no real make
  const car = O.car = new THREE.Group(), yel = lam(0xffd400), dk = lam(0x1c1826); box(car, 1.95, .5, 4.5, yel, 0, .62, 0); box(car, 1.85, .16, 1.5, yel, 0, .92, -1.45); box(car, 1.85, .2, 1.1, yel, 0, .94, 1.65); box(car, 1.6, .35, 1.7, dk, 0, .86, .15); box(car, 2.0, .2, 4.6, dk, 0, .34, 0);
  const ws = box(car, 1.7, .55, .08, new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: .35 }), 0, 1.2, -.72); ws.rotation.x = -.45; box(car, 1.8, .06, .1, dk, 0, 1.46, -.6);
  for (const s of [-1, 1]) { box(car, .5, .5, .5, dk, s * .45, 1.0, .55); for (const zz of [-1.45, 1.45]) { const wl = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .3, 14), dk); wl.rotation.z = Math.PI / 2; wl.position.set(s * .98, .38, zz); car.add(wl); } box(car, .5, .14, .08, glow(6, .3, .4), s * .62, .74, 2.27); box(car, .4, .14, .08, glow(5, 4.4, 3), s * .62, .72, -2.27); }
  const red = lam(0xe31737); box(car, .62, .6, .34, red, -.45, 1.42, .28); const hd = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 10), red); hd.position.set(-.45, 1.9, .3); car.add(hd); const hd2 = new THREE.Mesh(new THREE.SphereGeometry(.19, 10, 8), lam(0x2a1c18)); hd2.position.set(-.45, 1.9, .2); car.add(hd2);
  for (const s of [-1, 1]) { const a = box(car, .16, .16, .62, red, -.45 + s * .34, 1.38, -.1); a.rotation.x = .3; } box(car, .24, .16, .12, dk, .4, 1.08, .3);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .4, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .04; O.shadow = sh; scene.add(sh, car);
  // pedestrians and their phones
  for (let i = 0; i < NP; i++) PED.push({ s: hash(i * 2.1) > .5 ? 1 : -1, dx: 8.1 + hash(i * 5.3) * 2.6, z0: 64 - hash(i * 7.7) * 250, dir: hash(i * 1.3) > .5 ? 1 : -1, sp: 1.1 + hash(i * 9.1) * .6, c: [0x46e6ff, 0xff4fd8, 0xffd400, 0xffffff, 0xff8a4a, 0x7dff9a, 0xb48cff][i % 7], stop: C.MS[i % 6] + 2 * b });
  O.pb = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.27, .95, 4, 8), lam(0xffffff), NP); O.ph = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 8, 6), lam(0x8a5a44), NP); O.pp = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .34), glow(3, 3.4, 4.2, { side: THREE.DoubleSide }), NP);
  PED.forEach((p, i) => O.pb.setColorAt(i, COL.setHex(p.c))); scene.add(O.pb, O.ph, O.pp);
  // the crowd from the air: dots of phone light
  const cp = []; for (let i = 0; i < 1500; i++) { const r = hash(i * 1.37); if (r < .45) cp.push((hash(i + .2) - .5) * 20, .6, 60 - hash(i + .5) * 250); else if (r < .85) { cp.push((hash(i + .2) - .5) * 260, .6, [-150, -100, -50, 0, 50][i % 5] + (hash(i + .8) - .5) * 9); } else cp.push((hash(i + .2) - .5) * 280, .6, -198 - hash(i + .6) * 12); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); O.crowd = new THREE.Points(cg, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: true, fog: false, transparent: true })); O.crowd.material.color.setRGB(3.2, 3.6, 4.6); scene.add(O.crowd);
  O.beams = []; for (let i = 0; i < 7; i++) { const g = new THREE.CylinderGeometry(13, .4, 240, 18, 1, true); g.translate(0, 120, 0); const m = new THREE.Mesh(g, glow(.55, .5, .9, { transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set((hash(i * 4.1) - .5) * 220, 0, -180 + hash(i * 2.9) * 200); scene.add(m); O.beams.push(m); }
  // the six-hour timeline on the causeway (missions I and III)
  const tl = O.tl = new THREE.Group(); scene.add(tl); let z = -212, n = 0; const cl2 = []; while (z > -640) { const len = 6 + hash(n * 3.3) * 15; cl2.push([z - len / 2, len]); z -= len + .7; n++; }
  O.clips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .22, 1), new THREE.MeshBasicMaterial({ fog: true }), cl2.length * 2); cl2.forEach(([zc, len], i) => { setI(O.clips, i * 2, -1.6, .5, zc, 0, 6.2, 1, len); O.clips.setColorAt(i * 2, COL.setRGB(.2 + hash(i) * .12, .16 + hash(i + 1) * .08, .34 + hash(i + 2) * .14)); setI(O.clips, i * 2 + 1, 4, .5, zc, 0, 3, 1, len); O.clips.setColorAt(i * 2 + 1, COL.setRGB(.08, .2 + hash(i) * .1, .24)); }); tl.add(O.clips);
  O.scan = new THREE.Mesh(new THREE.PlaneGeometry(15, 11), glow(.15, 1.3, 1.5, { transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); scene.add(O.scan);
  O.mk = MKZ.map((mz, i) => { const g = new THREE.Group(); const col = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 34, 14, 1, true), glow(2.6, 1.9, .3, { transparent: true, opacity: .38, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); col.position.y = 17; const di = new THREE.Mesh(new THREE.OctahedronGeometry(2.6), glow(4.5, 3.2, .4)); di.position.y = 5.5; g.add(col, di); g.position.set(-1.6, 0, mz); scene.add(g);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(6.4, .5, 8), glow(3.2, 2.3, .25)); scene.add(seg); return { g, di, seg, z: mz }; });
  O.hlFrame = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.2, 52), glow(.06, .05, .1)); scene.add(O.hlFrame);
  // the launch-week calendar painted on the boulevard (mission V)
  O.cal = new THREE.Group(); scene.add(O.cal); O.chips = [];
  ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].forEach((dn, i) => { const zc = 30 - i * 17, m = new THREE.Mesh(new THREE.PlaneGeometry(13, 15.4), new THREE.MeshBasicMaterial({ map: (() => { const c = cv(416, 512), g = c.getContext('2d'); g.fillStyle = 'rgba(14,10,26,.9)'; g.fillRect(0, 0, 416, 512); g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.strokeRect(6, 6, 404, 500); g.font = '120px An'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(dn, 208, 130); return tex(c); })() })); m.rotation.x = -Math.PI / 2; m.position.set(0, .3, zc); O.cal.add(m);
    const hl = i == 2 || i == 5, lab = labelTex(hl ? 'HIGHLIGHTS' : 'CLIP', hl ? '#ffd400' : '#46e6ff', '#0b0b0d'), top = new THREE.MeshBasicMaterial({ map: lab, fog: false }); top.color.setRGB(1.5, 1.5, 1.5); const sd = glow(hl ? .9 : .15, hl ? .7 : .7, hl ? .1 : .9);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(11, 1.4, 7.4), [sd, sd, top, sd, sd, sd]); ch.geometry.attributes.uv.needsUpdate = true; O.cal.add(ch); O.chips.push({ ch, zc: zc + 2.6 }); });
  // rooftop antenna (mission VI) and the 3D intro sting (mission IV)
  const an = O.ant = new THREE.Group(); an.position.set(-40, 44, -74); scene.add(an); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const l = box(an, .28, 18.4, .28, dk, sx * 1.1, 9, sz * 1.1); l.rotation.set(sz * .1, 0, -sx * .1); } for (let k = 1; k < 5; k++) box(an, 2.6 - k * .42, .16, 2.6 - k * .42, dk, 0, k * 3.6, 0); box(an, .16, 6, .16, dk, 0, 21, 0); O.tip = new THREE.Mesh(new THREE.SphereGeometry(.7, 12, 10), glow(8, .6, .8)); O.tip.position.y = 24; an.add(O.tip);
  O.rings = []; for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 6, 48), glow(6, .8, 1.2, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); r.position.set(-40, 68, -74); r.rotation.x = Math.PI / 2; scene.add(r); O.rings.push(r); }
  const lp = new Float32Array(BB.length * 6); O.lg = new THREE.BufferGeometry(); O.lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); O.lines = new THREE.LineSegments(O.lg, new THREE.LineBasicMaterial({ fog: false, transparent: true, blending: THREE.AdditiveBlending })); O.lines.material.color.setRGB(5, 1.2, 1.6); O.lines.frustumCulled = false; scene.add(O.lines);
  O.pk = new THREE.InstancedMesh(new THREE.SphereGeometry(.9, 8, 6), glow(7, 4.5, 1), BB.length); O.pk.frustumCulled = false; scene.add(O.pk);
  O.let = [...'LIVE'].map((ch, i) => { const c = cv(256, 320), g = c.getContext('2d'); g.font = '250px Bu'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff2a6a'; g.shadowBlur = 30; g.fillStyle = '#ff4f86'; g.fillText(ch, 128, 170); g.shadowBlur = 6; g.fillStyle = '#fff'; g.globalAlpha = .8; g.fillText(ch, 128, 170); const t = tex(c), grp = new THREE.Group(); const mats = [];
    for (let k = 3; k >= 0; k--) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 6.75), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, alphaTest: .08, side: THREE.DoubleSide })); m.position.z = -k * .28; m.userData.k = k; grp.add(m); mats.push(m); } scene.add(grp); return { grp, mats, fx: 22 + (i - 1.5) * 5.4 }; });
  O.letBack = box(scene, 24, 8.4, .5, lam(0x15101f), 22, 52.5, -110.9); O.letLegs = [box(scene, .5, 5, .5, lam(0x15101f), 14, 46.2, -110.9), box(scene, .5, 5, .5, lam(0x15101f), 30, 46.2, -110.9)];
}
export async function init(cues) {
  C = cues; b = C.b; GLc = cv(W, H);
  renderer = new THREE.WebGLRenderer({ canvas: GLc, antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.NoToneMapping;
  rt = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.LinearSRGBColorSpace });
  build();
  postMat = new THREE.ShaderMaterial({ uniforms: { tD: { value: rt.texture }, time: { value: 0 }, desat: { value: 0 }, ca: { value: .004 }, haze: { value: 1 }, zoom: { value: 1 }, night: { value: 0 }, flash: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: POST_F, depthTest: false, depthWrite: false });
  postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat)); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
function setTod(n, far = 620) { const L = (a, c) => lerp(a, c, n);
  O.skyN.material.opacity = sm(n * 1.15); O.sunDisc.material.opacity = 1 - sm(n * 1.6); O.sunDisc.visible = n < .6; O.streak.material.opacity = .4 * (1 - n) * (1 - n);
  O.sun.color.setRGB(L(1, .3), L(.5, .35), L(.26, .8)); O.sun.intensity = L(3.0, .5); O.hemi.color.setRGB(L(1, .3), L(.6, .22), L(.72, .7)); O.hemi.groundColor.setRGB(L(.4, .1), L(.3, .06), L(.5, .22)); O.hemi.intensity = L(1.5, 1.0);
  scene.fog.color.setRGB(L(.92, .05), L(.42, .025), L(.38, .12)); scene.fog.near = 70; scene.fog.far = far; O.water.material.color.setRGB(L(1, .16), L(1, .14), L(1, .3));
  O.winE.forEach(m => m.emissiveIntensity = L(.5, 2.4)); O.signs.forEach((m, i) => m.material.color.setScalar(L(1.7, 2.6))); postMat.uniforms.haze.value = 1 - n; }
function placeCar(x, y, z, yaw, pitch = 0, roll = 0) { O.car.position.set(x, y, z); O.car.rotation.set(pitch, yaw, roll, 'YXZ'); O.shadow.position.set(x, .05, z); O.shadow.rotation.z = yaw; O.shadow.visible = y < 1 && z > -640; O.shadow.material.opacity = .4; }
function cam(px, py, pz, tx, ty, tz, fov = 55, roll = 0) { camera.position.set(px, py, pz); camera.up.set(Math.sin(roll), Math.cos(roll), 0); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
export function proj(x, y, z) { V.set(x, y, z).project(camera); return [(V.x + 1) * W / 2, (1 - V.y) * H / 2, V.z < 1 && V.z > -1]; }
// the stunt: s = seconds of game time since the stream shot started
export function carAt(s) { const zt = -150 - VEL * S_T; if (s <= S_T) { const z = -150 - VEL * s, d = cl((z - (zt + RAMP)) / -RAMP); return [-2.6 - d * d * .6, d * d * 4.1, z, d * .1, sm(d * 1.6) * .35, 0]; }
  const T = s - S_T, vy = 19.5; return [-3.2 - VEL * .17 * T, 4.1 + vy * T - 4.9 * T * T, zt - VEL * .93 * T, .1 + .25 * T, .35 - .55 * T, 1.3 * T]; }
async function clipFrame(g, name, k, x, y, w, h) { const im = await bmp(`frames/${name}/${String(k).padStart(4, '0')}.jpg`); g.drawImage(im, x, y, w, h); im.close(); }
const BBMAP = (() => { const a = []; for (let i = 1; i <= 58; i++) a.push(i); for (let i = 80; i <= 116; i++) a.push(i); for (let i = 132; i <= 147; i++) a.push(i); return a; })();
export async function render(sc) {
  const t = sc.t, fr = Math.round(t * 30), U = postMat.uniforms; let tod = 0, far = 620, mm = { x: 0, z: 0, yaw: 0 }, out = { chips: [] };
  // billboard atlas: level-complex (flash frames skipped), robert-edit, luke-edit, iman-luxury
  await clipFrame(O.bbX, 'bb0', BBMAP[fr % BBMAP.length], 0, 0, 384, 216); await clipFrame(O.bbX, 'bb1', 1 + fr % 60, 384, 0, 384, 216); await clipFrame(O.bbX, 'bb2', 1 + fr % 59, 0, 216, 384, 216); await clipFrame(O.bbX, 'bb3', 1 + fr % 57, 384, 216, 384, 216); O.bbT.needsUpdate = true;
  const allOn = sc.kind == 'aerial' || sc.kind == 'cruise';
  BB.forEach((q, i) => { const on = allOn ? 1 : cl((t - q.on) / .12), fl = on > 0 && on < 1 ? 2.5 : 1; q.im.setColorAt(q.i, COL.setScalar(lerp(.03, 1.9, on) * fl)); }); O.bb.forEach(im => im.instanceColor.needsUpdate = true);
  // defaults
  O.tl.visible = O.scan.visible = O.hlFrame.visible = O.cal.visible = O.ant.visible = O.lines.visible = O.pk.visible = O.crowd.visible = O.letBack.visible = false; O.mk.forEach(m => { m.g.visible = m.seg.visible = false; }); O.rings.forEach(r => r.visible = false); O.beams.forEach(m => m.visible = false); O.let.forEach(l => l.grp.visible = false); O.letLegs.forEach(l => l.visible = false);
  O.car.visible = false; O.shadow.visible = false; O.ramp.visible = true; U.zoom.value = 1; U.ca.value = .004; U.flash.value = 0; U.desat.value = sc.desat || 0;
  const k = sc.kind;
  if (k == 'jump') { const s = sc.s, p = carAt(s); O.car.visible = true; placeCar(...p); mm = { x: p[0], z: p[2], yaw: p[3] };
    if (s < S_T && !sc.clip) { const e = eo(s / .9), bk = 8.5 + 22 * (1 - e), up = 3.1 + 15 * (1 - e), sw = Math.sin(s * 5.1) * .5; cam(p[0] + 2.6 + sw, p[1] * .6 + up, p[2] + bk, p[0] + .5, p[1] * .7 + 1.3, p[2] - 14, 60 + 8 * e, Math.sin(s * 3.3) * .018); }
    else { const T = Math.max(0, s - S_T), cz = sc.clip ? 7.2 : 9.5; cam(p[0] + (sc.clip ? 2.4 : 6.5) - T * 5, p[1] - .9 + T * 1.5, p[2] + cz - T * 3, p[0], p[1] + .7, p[2], sc.clip ? 36 : 42, -.06 + T * .1); U.ca.value = .009; }
    U.zoom.value = sc.zoom || 1; }
  else if (k == 'vod') { const u = sc.u; tod = .55; O.tl.visible = O.scan.visible = true; O.ramp.visible = false; const sz = lerp(-206, -640, cl(u / 2.3)); O.scan.position.set(1, 5.5, sz); O.scan.visible = u < 2.3; O.scan.material.opacity = .4 + .2 * Math.sin(fr * 2.1);
    O.mk.forEach((m, i) => { const ui = 2.3 * (-m.z - 206) / 434 + .05, a = (u - ui) / .4; m.g.visible = m.seg.visible = a > 0; const bo = a < 1 ? 1 - eo(a) : Math.abs(Math.sin((a - 1) * 5)) * .12 * Math.exp(-(a - 1) * 3); m.di.position.y = 5.5 + bo * 30; m.di.rotation.y = t * 3 + i; m.seg.position.set(-1.6, .75, m.z); m.seg.scale.set(1, 1, cl(a * 2)); m.g.children[0].material.opacity = .38 * cl(a * 1.5); });
    const e2 = sm((u - 2.0) / 1.8), cz = Math.max(sz, -590) + 46 + e2 * 90; cam(8 - e2 * 3, 13 + e2 * 50, cz, 0, 2, cz - 70 + e2 * 10, 58, Math.sin(u * 2.2) * .02 * (1 - e2)); mm = { x: 0, z: Math.max(sz, -640) + 20, yaw: 0 }; far = 900; }
  else if (k == 'hl') { const u = sc.u; tod = .55; O.tl.visible = true; O.ramp.visible = false; O.tl.position.y = -3.2 * sm(u / 1.6); far = 900;
    O.mk.forEach((m, i) => { m.seg.visible = true; const a = eo((u - (.15 + i * .24)) / .8), tz = -392 + (i - 2.5) * 8.25; m.seg.position.set(lerp(-1.6, 0, a), lerp(.75, 17, a) + Math.sin(a * Math.PI) * 9, lerp(m.z, tz, a)); m.seg.scale.set(1, 1 + a * 3, 1); m.seg.rotation.z = (1 - a) * 0 + Math.sin(a * Math.PI) * .6; });
    const dn = cl((u - 1.95) / .3); O.hlFrame.visible = u > 1.6; O.hlFrame.position.set(-.4, 17, -392); O.hlFrame.scale.set(1, 2.4, 1); const p = sm(u / 4); cam(64 - p * 10, 24, -338, 0, 14, -392, 50, 0); U.flash.value = .12 * Math.exp(-Math.max(0, u - 2) * 5) * (u >= 2 ? 1 : 0); mm = { x: 0, z: -392, yaw: -1.2 }; O.tl.position.y += 0; }
  else if (k == 'sting') { const u = sc.u; tod = .62; O.letBack.visible = true; O.letLegs.forEach(l => l.visible = true);
    O.let.forEach((l, i) => { l.grp.visible = true; const a = eo((u - (.1 + i * .3)) / .95), r = 1 - a, lit = u >= 2 ? (2.6 + 2.5 * Math.exp(-(u - 2) * 4)) * (hash(fr + i) > .1 || u > 2.6 ? 1 : .4) : .35 + .5 * a * (hash(fr * 3 + i) > .5 ? 1 : .3);
      l.grp.position.set(lerp(l.fx + (hash(i * 3.1) - .5) * 50, l.fx, a), lerp(64 + hash(i * 5.3) * 22, 52.5, a), lerp(-110 + 22 + hash(i * 7.7) * 20, -110.4, a)); l.grp.rotation.set(r * 3 * (hash(i) - .5), r * 6.2 * (i % 2 ? 1 : -1), r * 2); l.mats.forEach(m => m.material.color.setScalar(m.userData.k ? .22 * lit / (m.userData.k) : lit)); });
    const an = -.5 + u * .2; cam(22 + Math.sin(an) * 25, 54.5 - u * .4, -110 + Math.cos(an) * 25, 22, 51.8, -110, 52, 0); mm = { x: 22, z: -110, yaw: an }; U.flash.value = .1 * Math.exp(-Math.max(0, u - 2) * 6) * (u >= 2 ? 1 : 0); }
  else if (k == 'cal') { const u = sc.u; tod = .42; O.cal.visible = true; O.ramp.visible = false;
    O.chips.forEach((c, i) => { const a = (u - (.2 + i * .25)) / .3; c.ch.visible = a > 0; const bo = a < 1 ? 1 - a * a : Math.abs(Math.sin((a - 1) * 6)) * .1 * Math.exp(-(a - 1) * 4); c.ch.position.set(0, 1.1 + bo * 26, c.zc); c.ch.rotation.y = (1 - cl(a)) * .5; });
    const p = sm(u / 2.1), e2 = sm((u - 1.9) / 1.6), zc = lerp(22, -54, p) + e2 * 34; cam(0, 34 + e2 * 46, zc + 34 - e2 * 6, 0, 0, zc - 8 - e2 * 2, 56, Math.sin(u * 1.7) * .015); mm = { x: 0, z: zc, yaw: 0 }; }
  else if (k == 'drop') { const u = sc.u; tod = .72; O.ant.visible = true; O.lines.visible = O.pk.visible = true; const tp = [-40, 68, -74]; O.tip.material.color.setRGB(8 * (fr % 6 < 3 ? 1 : .4), .6, .8);
    O.rings.forEach((r, i) => { const a = ((u * .9 + i / 5) % 1); r.visible = true; r.scale.setScalar(1 + a * 46); r.material.opacity = (1 - a) * .9; });
    const lp = O.lg.attributes.position.array; BB.forEach((q, i) => { const a = cl((t - (q.on - .3)) / .3), fd = cl(1 - (t - q.on) / .6); lp.set([tp[0], tp[1], tp[2], lerp(tp[0], q.x, a), lerp(tp[1], q.y, a), lerp(tp[2], q.z, a)], i * 6); const s = a > 0 && a < 1 ? 1 : 0; setI(O.pk, i, lerp(tp[0], q.x, a), lerp(tp[1], q.y, a) + Math.sin(a * Math.PI) * 6, lerp(tp[2], q.z, a), 0, s, s, s); }); O.lg.attributes.position.needsUpdate = true; O.pk.instanceMatrix.needsUpdate = true; O.lines.material.opacity = .8;
    cam(-23 + u * 1.5, 61 + u * 1.2, -22 + u * 2, -6, 30, -150, 58, Math.sin(u) * .01); mm = { x: -40, z: -74, yaw: 0 }; far = 800;
    BB.forEach((q, i) => { if (t >= q.on) { const p = proj(q.x, q.y + 6.4, q.z); if (p[2]) out.chips.push([p[0], p[1], t - q.on, i]); } }); }
  else if (k == 'street') { const u = sc.u; tod = .82; cam(6.3 - u * .25, 1.25, -22 - u * 1.2, -4.5, 11.5, -78, 58, .03); mm = { x: 6, z: -24, yaw: 0 }; BB.forEach((q, i) => { const p = proj(q.x, q.y + 6.4, q.z); if (p[2] && i < 12) out.chips.push([p[0], p[1], t - q.on, i]); }); }
  else if (k == 'aerial') { const u = sc.u; tod = 1; far = 1300; O.crowd.visible = true; O.crowd.material.opacity = .65 + .35 * Math.sin(fr * 1.9); O.beams.forEach((m, i) => { m.visible = true; m.rotation.set(Math.sin(t * .9 + i * 1.7) * .5, 0, Math.cos(t * .7 + i * 2.3) * .5); });
    cam(46 - u * 5, 132 - u * 5, 156 - u * 9, 0, 6, -92, 52, 0); mm = { x: 0, z: -60, yaw: 0 }; }
  else if (k == 'cruise') { const u = sc.u; tod = 1; O.car.visible = true; O.ramp.visible = false; const z = 46 - u * 11, x = 2.8 + Math.sin(u * .8) * .5; placeCar(x, 0, z, 0); O.shadow.visible = false; cam(x + .9 + Math.sin(u * 1.3) * .7, 3.0, z + 8.6, x - .4, 2.2, z - 16, 60, Math.sin(u * 1.1) * .02); mm = { x, z, yaw: 0 }; O.beams.forEach((m, i) => { m.visible = true; m.rotation.set(Math.sin(t * .9 + i * 1.7) * .5, 0, Math.cos(t * .7 + i * 2.3) * .5); }); }
  setTod(tod, far);
  // pedestrians: they walk past until the stars start to fill, then stop, look up, phones out
  PED.forEach((p, i) => { let stopped = allOn || k == 'street' || t >= p.stop, ck = stopped && !allOn && k != 'street' ? p.stop : (stopped ? 20 : t), z = ((p.z0 + p.dir * p.sp * ck - 64) % 250 + 250) % 250 - 186, x = p.s * p.dx, a = stopped ? (allOn || k == 'street' ? 1 : sm((t - p.stop) / .3)) : 0;
    if (k == 'street' && i < 9) { x = 7.6 + (i % 3) * 1.3 + hash(i) * .5; z = -27.5 - Math.floor(i / 3) * 3.2 - (i % 3) * 1.1; }
    const bob = stopped ? 0 : Math.abs(Math.sin(t * 7 + i)) * .07; setI(O.pb, i, x, .78 + bob, z, 0, 1, 1, 1, a * .22); setI(O.ph, i, x, 1.66 + bob, z + a * .16, 0, 1, 1, 1); setI(O.pp, i, x + .22, 1.78, z - .3, 0, a, a, a, -.5); });
  O.pb.instanceMatrix.needsUpdate = O.ph.instanceMatrix.needsUpdate = O.pp.instanceMatrix.needsUpdate = true;
  O.skyD.position.copy(camera.position); O.skyN.position.copy(camera.position); O.sunDisc.position.set(camera.position.x - 150, 108, camera.position.z - 1400); O.sunDisc.lookAt(camera.position);
  U.time.value = fr % 613; if (sc.flash) U.flash.value += sc.flash;
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); renderer.getContext().finish();
  out.mm = mm; return out;
}
