// MISSION PASSED v2: the open world, now lit by a real sky (Poly Haven HDRI), CC0 PBR textures (ambientCG), shadows, MSAA at native 1080p, half-res bloom, speed blur.
// MISSION PASSED: the open world. An original low/mid-poly coastal city at golden hour (Three.js): instanced buildings, palms, neon signs with invented words,
// a causeway, a generic convertible, pedestrians, billboards that play POWER's finished edits. Rendered at 1280x720 into a half-float target, then one post pass
// (mip-chain bloom, chromatic fringe, heat haze, teal-and-magenta grade, vignette, grain) to 1920x1080. Every frame is a pure function of film time.
import * as THREE from 'three';
import { RGBELoader } from './RGBELoader.js';
export const W = 1920, H = 1080, RW = 1920, RH = 1080;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3);
export const back = u => { u = cl(u); const c = 2.2; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
export async function bmp(u) { const r = await fetch(u); if (!r.ok) throw new Error('img ' + u); return createImageBitmap(await r.blob()); }
export let GLc; let C, b, renderer, rt, scene, camera, postScene, postCam, postMat;
const O = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), S3 = new THREE.Vector3(), COL = new THREE.Color();
const HT = { low: 9, mid: 22, tall: 44 }, BL = [], BB = [], PED = [], NP = 64, MKZ = [-244, -300, -352, -420, -486, -556];
const S_T = 1.667, VEL = 50, RAMP = 13, T_AIR = .85, H_AIR = 3.4, LIP = 2.7;
let TX = {}, rtB, bloomMat, bloomScene; const SUNROT = 2.243;
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const lam = (hex, o = {}) => new THREE.MeshLambertMaterial({ color: hex, ...o });
const glow = (r, g, bl, o = {}) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); m.color.setRGB(r, g, bl); return m; };
function box(par, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); par.add(m); return m; }
function setI(im, i, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) { E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); V.set(x, y, z); S3.set(sx, sy, sz); M4.compose(V, Q, S3); im.setMatrixAt(i, M4); }
const BLOOM_F = `precision highp float; uniform sampler2D tD; varying vec2 vUv;
void main(){ vec3 bl = vec3(0.); vec2 px = 1. / vec2(1920., 1080.);
  for (int i = 0; i < 5; i++) { float l = 2. + float(i); float s = exp2(l) * .6;
    vec3 a = (textureLod(tD, vUv + vec2(s,s)*px, l).rgb + textureLod(tD, vUv + vec2(-s,s)*px, l).rgb + textureLod(tD, vUv + vec2(s,-s)*px, l).rgb + textureLod(tD, vUv + vec2(-s,-s)*px, l).rgb) * .25;
    bl += a * smoothstep(1.0, 3.0, max(a.r, max(a.g, a.b))) * (.22 - .02*float(i)); }
  gl_FragColor = vec4(bl, 1.); }`;
const POST_F = `precision highp float; uniform sampler2D tD, tB; uniform float time, desat, ca, haze, zoom, night, flash, mblur; uniform vec2 mc, shake; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p + time*.37, vec2(12.9898,78.233))) * 43758.5453); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){ vec2 uv = (vUv - .5) / zoom + .5 + shake;
  float hz = haze * smoothstep(.30,.44,uv.y) * smoothstep(.62,.50,uv.y);
  uv.x += sin(uv.y*230. + time*.9) * .0009 * hz; uv.y += sin(uv.x*150. + time*1.3) * .0006 * hz;
  vec2 d = uv - .5; float r2 = dot(d,d); vec2 o = d * ca * (.4 + r2*5.);
  vec2 md = uv - mc; float mk = mblur * smoothstep(.10, .55, length(md * vec2(1.78, 1.)));          // speed blur: streaks away from the car, the car itself stays sharp
  vec3 c = vec3(0.); float jit = h(vUv * 911.) - .5;
  c = vec3(texture2D(tD, uv + o).r, texture2D(tD, uv).g, texture2D(tD, uv - o).b);
  if (mk > .0005) { for (int i = 1; i < 6; i++) c += texture2D(tD, uv - md * mk * (float(i) + jit) * .2).rgb; c /= 6.; }
  c += texture2D(tB, uv).rgb * 1.15;
  c = aces(c * .8);
  float lu = dot(c, vec3(.3,.59,.11));
  c = mix(c, c * mix(vec3(.80,1.02,1.10), vec3(1.12,.96,1.03), smoothstep(.15,.75,lu)), .7);      // teal shadows, magenta-warm highlights
  c *= vec3(1.07, .96, 1.0); c = mix(vec3(lu), c, 1.38); c = max(c, 0.);
  c = mix(c, vec3(lu*.82), desat);
  c = pow(c, vec3(1./2.2));
  c *= 1. - .42 * smoothstep(.36, .98, length(d * vec2(1.15,1.)));
  c += (h(vUv*vec2(1920.,1080.)) - .5) * .035; c += flash;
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
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 70, 620); camera = new THREE.PerspectiveCamera(55, 16 / 9, .3, 9000);
  scene.background = TX.sky; scene.environment = TX.env; scene.backgroundRotation.y = scene.environmentRotation.y = SUNROT;
  O.skyD = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex(false), side: THREE.BackSide, fog: false, depthWrite: false })); O.skyD.visible = false; scene.add(O.skyD);
  O.skyN = new THREE.Mesh(new THREE.SphereGeometry(1480, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex(true), side: THREE.BackSide, fog: false, transparent: true, depthWrite: false })); scene.add(O.skyN);
  O.sunDisc = new THREE.Mesh(new THREE.CircleGeometry(20, 40), glow(5, 2.6, .9, { transparent: true })); O.sunDisc.position.set(0, 105, -1400); scene.add(O.sunDisc);
  O.sun = new THREE.DirectionalLight(0xffffff, 1); O.sun.castShadow = true; O.sun.shadow.mapSize.set(1536, 1536); const sc = O.sun.shadow.camera; sc.left = sc.bottom = -90; sc.right = sc.top = 90; sc.near = 1; sc.far = 800; O.sun.shadow.bias = -.0006; O.sun.shadow.normalBias = .06; scene.add(O.sun, O.sun.target); O.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(O.hemi);
  // ground, beach, water, causeway
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), pbr('asph', 110, 60)); gnd.receiveShadow = true; gnd.rotation.x = -Math.PI / 2; gnd.position.set(0, -.02, 50); scene.add(gnd);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(900, 22), lam(0xf0c9a0)); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0, -205); scene.add(sand);
  const wn = TX.asph_n.clone(); wn.repeat.set(260, 260); wn.needsUpdate = true; O.water = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000), new THREE.MeshPhongMaterial({ color: 0x0c2a3a, envMap: TX.env, reflectivity: .8, combine: THREE.MixOperation, shininess: 90, specular: 0x554433, normalMap: wn, normalScale: new THREE.Vector2(.5, .5), fog: false })); O.water.rotation.x = -Math.PI / 2; O.water.position.set(0, -1.6, -3000); scene.add(O.water);
  O.streak = new THREE.Mesh(new THREE.PlaneGeometry(26, 1300), glow(1.2, .5, .25, { transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); O.streak.visible = false; scene.add(O.streak);
  const cw = box(scene, 14, .6, 460, pbr('asph', 2, 60, { rgb: [2.3, 2.25, 2.5] }), 0, -.3, -430); cw.receiveShadow = true; box(scene, .4, 1.1, 460, lam(0xe8d8d0), -7, .55, -430); O.railR = box(scene, .4, 1.1, 460, lam(0xe8d8d0), 7, .55, -430);
  for (const s of [-1, 1]) box(scene, 5, .22, 270, lam(0xd9b9b0), s * 9.5, .11, -65).receiveShadow = true;
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .04, 4), glow(1.5, 1.2, .4, { fog: true }), 90); for (let i = 0; i < 90; i++) setI(dash, i, 0, .03, 70 - i * 8.2); scene.add(dash);
  const lampP = new THREE.InstancedMesh(new THREE.BoxGeometry(.25, 8, .25), lam(0x2a2434), 44), lampG = new THREE.InstancedMesh(new THREE.SphereGeometry(.55, 8, 6), glow(2.4, 1.6, .9), 44);
  for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, z = -212 - Math.floor(i / 2) * 20; setI(lampP, i, s * 7.4, 4, z); setI(lampG, i, s * 6.6, 8.1, z); } lampP.castShadow = true; scene.add(lampP, lampG);
  const pil = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 8, 3), lam(0x6a5a70), 12); for (let i = 0; i < 12; i++) setI(pil, i, 0, -4.4, -225 - i * 38); scene.add(pil);
  // the stunt ramp (left lane, kicked toward open water)
  const rm = lam(0xffd400), zt = -150 - VEL * S_T, sl = Math.atan(LIP / RAMP); O.ramp = new THREE.Mesh(new THREE.BoxGeometry(4.6, .3, Math.hypot(RAMP, LIP)), rm); O.ramp.position.set(-3, LIP / 2 - .16, zt + RAMP / 2); O.ramp.rotation.x = sl; O.ramp.castShadow = O.ramp.receiveShadow = true; scene.add(O.ramp);
  O.rampB = box(scene, 4.6, LIP - .1, .4, lam(0x2a2434), -3, LIP / 2 - .1, zt - .1); O.rampB.castShadow = true; for (const s of [-1, 1]) { const st = box(scene, .3, .6, Math.hypot(RAMP, LIP), glow(1.2, .1, .15, { fog: true }), -3 + s * 2.45, LIP / 2 + .1, zt + RAMP / 2); st.rotation.x = sl; O['rs' + s] = st; }
  // buildings
  const pal = [0xf6c6b0, 0xf2a7a0, 0x9fd8d0, 0xf7e3b5, 0xc9b6e8, 0xffffff, 0xf0b97a, 0x7fc7c9, 0xff9fb6];
  const hero = { '22,-110': 'tall', '-40,-74': 'tall', '-22,-74': 'mid', '22,-92': 'mid', '-22,-20': 'mid', '22,-128': 'mid', '-22,16': 'low', '22,-20': 'low', '22,-38': 'low', '-22,-128': 'mid', '22,-164': 'low', '-22,-164': 'low', '-22,-182': 'low', '22,-182': 'low', '40,-182': 'low', '-40,-182': 'mid' };
  for (const x of [-134, -116, -98, -80, -62, -40, -22, 22, 40, 62, 80, 98, 116, 134]) for (let z = -182; z <= 124; z += 18) { const m = ((z % 50) + 50) % 50; if (Math.min(m, 50 - m) < 7) continue; const hh = hash(x * 3.1 + z * 1.7), ax = Math.abs(x);
    const type = hero[`${x},${z}`] || (ax == 22 ? (hh < .4 ? 'low' : 'mid') : ax == 40 ? (hh < .5 ? 'mid' : 'tall') : hh < .25 ? 'low' : hh < .65 ? 'mid' : 'tall'); BL.push({ x, z, type, c: pal[Math.floor(hash(x + z * 9.3) * pal.length)] }); }
  for (let i = 0; i < 14; i++) BL.push({ x: -200 + i * 30 + hash(i) * 10, z: -900 - hash(i + 5) * 60, type: 'tall', c: 0xb090c0, far: 1 });
  O.winE = []; const emis = (img, cols, rows, lit = .55) => { const c = cv(1024, 1024), g = c.getContext('2d'); g.drawImage(img, 0, 0, 1024, 1024); g.globalCompositeOperation = 'multiply'; for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const hh = hash(r * 17.3 + q * 5.1 + cols); g.fillStyle = hh < 1 - lit ? '#000' : hh > .985 ? '#ff7ad8' : hh > .97 ? '#7ae4ff' : hh > .75 ? '#ffe7b0' : '#ffb860'; g.fillRect(q * 1024 / cols, r * 1024 / rows, 1024 / cols + 1, 1024 / rows + 1); } const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const FAC = { f6: [28, 26, emis(TX.f6_m.image, 14, 8, .4)], f1: [30, 30, emis(TX.f1_m.image, 16, 10, .32)], f5: [36, 36, emis(TX.f5_m.image, 26, 26, .25)], f9: [34, 40, TX.f9_e] };
  const fmat = (key, w, hgt) => { const [tw, th, em] = FAC[key], cl2 = n => { const t = TX[key + '_' + n].clone(); t.repeat.set(w / tw, hgt / th); t.needsUpdate = true; return t; }, e = em.clone(); e.wrapS = e.wrapT = THREE.RepeatWrapping; e.repeat.set(w / tw, hgt / th); e.needsUpdate = true;
    const m = new THREE.MeshLambertMaterial({ map: cl2('c'), specularMap: cl2('m'), envMap: TX.env, reflectivity: .2, combine: THREE.MixOperation, emissive: 0xffffff, emissiveMap: e }); m.envMapRotation.y = SUNROT; O.winE.push(m); return m; };      // real facade colour + glass that mirrors the real sky (one env lookup: the full PBR stack was 3x slower in software GL)
  for (const [type, w, keys] of [['low', 14, ['f6', 'f5']], ['mid', 14, ['f6', 'f1']], ['tall', 15, ['f9', 'f1']]]) keys.forEach((key, kk) => { const hgt = HT[type], list = BL.filter((q, i) => q.type == type && (hash(q.x * 1.3 + q.z * 7.1) > .5 ? 1 : 0) == kk); if (!list.length) return; const side = fmat(key, w, hgt), roof = lam(0x6a6070);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(w, hgt, w), [side, side, roof, roof, side, side], list.length); list.forEach((q, i) => { setI(im, i, q.x, hgt / 2, q.z, 0, 1, q.far ? 1.6 : 1, 1); im.setColorAt(i, COL.setHex(key == 'f6' ? q.c : 0xffffff).lerp(new THREE.Color(0xffffff), key == 'f6' ? .25 : 0)); }); im.receiveShadow = true; scene.add(im); });
  // palms
  const pp = []; for (let z = 62; z > -196; z -= 12.5) for (const s of [-1, 1]) pp.push([s * 11.6, z]); for (let x = -140; x <= 140; x += 14) if (Math.abs(x) > 16) pp.push([x + hash(x) * 5, -203 + hash(x + 2) * 6]);
  const fg = new THREE.PlaneGeometry(3.8, 1.1, 6, 1); fg.translate(1.9, 0, 0); fg.rotateX(-Math.PI / 2); const pa = fg.attributes.position; for (let i = 0; i < pa.count; i++) { const l = pa.getX(i); pa.setY(i, .5 * l - .2 * l * l); pa.setZ(i, pa.getZ(i) * (1 - l / 3.8 * .85)); } fg.computeVertexNormals();
  const tg = new THREE.CylinderGeometry(.16, .3, 7.4, 6); tg.translate(0, 3.7, 0);
  const trunks = new THREE.InstancedMesh(tg, lam(0x6b4a3a), pp.length), fronds = new THREE.InstancedMesh(fg, lam(0x1f6b52, { side: THREE.DoubleSide }), pp.length * 8);
  pp.forEach(([x, z], i) => { const lean = (hash(i * 3.3) - .5) * .22, hs = .85 + hash(i * 1.9) * .4; setI(trunks, i, x, 0, z, hash(i) * 6, 1, hs, 1, 0, lean); const tx = x - Math.sin(lean) * 7.4 * hs * Math.cos(hash(i) * 6), ty = 7.3 * hs; for (let k = 0; k < 8; k++) setI(fronds, i * 8 + k, tx, ty, z, k * .785 + hash(i + k) * .5, 1, 1, 1, 0, (hash(i * 8 + k) - .5) * .5); }); trunks.castShadow = true; scene.add(trunks, fronds);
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
  // the car: a generic convertible, no real make. Body on a suspension group, wheels on the road.
  const car = O.car = new THREE.Group(), body = O.body = new THREE.Group(); car.add(body); const yel = new THREE.MeshStandardMaterial({ color: 0xffc800, metalness: .6, roughness: .28, envMapIntensity: 1.5 }), dk = new THREE.MeshStandardMaterial({ color: 0x15121c, metalness: .3, roughness: .5 }), chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: .15 });
  box(body, 1.95, .46, 4.5, yel, 0, .64, 0); box(body, 1.85, .14, 1.55, yel, 0, .93, -1.42); box(body, 1.85, .18, 1.1, yel, 0, .95, 1.65); box(body, 1.6, .33, 1.7, dk, 0, .86, .15); box(body, 2.0, .16, 4.6, dk, 0, .36, 0); box(body, 2.02, .1, .1, chrome, 0, .5, -2.28); box(body, 2.02, .1, .1, chrome, 0, .5, 2.28);
  const ws = box(body, 1.7, .55, .06, new THREE.MeshStandardMaterial({ color: 0x9fe0ff, transparent: true, opacity: .35, metalness: 1, roughness: .05 }), 0, 1.2, -.72); ws.rotation.x = -.45; box(body, 1.8, .06, .1, chrome, 0, 1.46, -.6);
  O.wheels = []; for (const s of [-1, 1]) { box(body, .5, .5, .5, dk, s * .45, 1.0, .55); for (const zz of [-1.45, 1.45]) { const wl = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .3, 18), dk); wl.rotation.z = Math.PI / 2; wl.position.set(s * .98, .38, zz); wl.castShadow = true; car.add(wl); const hub = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .32, 6), chrome); hub.rotation.z = Math.PI / 2; hub.position.copy(wl.position); car.add(hub); O.wheels.push(hub); } box(body, .5, .14, .08, glow(3.2, .15, .2), s * .62, .74, 2.27); box(body, .4, .14, .08, glow(1.5, 1.3, .9), s * .62, .72, -2.27); }
  const red = new THREE.MeshStandardMaterial({ color: 0xe31737, roughness: .8 }); box(body, .62, .6, .34, red, -.45, 1.42, .28); const hd = new THREE.Mesh(new THREE.SphereGeometry(.24, 14, 12), red); hd.position.set(-.45, 1.9, .3); body.add(hd); const hd2 = new THREE.Mesh(new THREE.SphereGeometry(.19, 12, 10), new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: .9 })); hd2.position.set(-.45, 1.9, .2); body.add(hd2);
  for (const s of [-1, 1]) { const a = box(body, .16, .16, .62, red, -.45 + s * .34, 1.38, -.1); a.rotation.x = .3; } box(body, .24, .16, .12, dk, .4, 1.08, .3);
  body.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .4, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .04; O.shadow = sh; sh.visible = false; scene.add(car);
  // dust and tyre smoke for the landing
  const dc = cv(128, 128), dg = dc.getContext('2d'), rg = dg.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,.85)'); rg.addColorStop(.5, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = rg; dg.fillRect(0, 0, 128, 128); const dt = tex(dc);
  O.dust = []; for (let i = 0; i < 22; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dt, transparent: true, depthWrite: false, fog: true })); sp.material.color.setRGB(1.5, 1.05, .8); scene.add(sp); O.dust.push(sp); }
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
function pbr(key, rx, ry, o = {}) { const cl2 = n => { const t = TX[key + '_' + n].clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; }; const m = new THREE.MeshLambertMaterial({ map: cl2('c') }); m.color.setRGB(...(o.rgb || [2.4, 2.3, 2.6])); return m; }
export async function init(cues) {
  C = cues; b = C.b; GLc = cv(RW, RH);
  renderer = new THREE.WebGLRenderer({ canvas: GLc, antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(RW, RH, false); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = !location.hash.includes('sh0'); renderer.shadowMap.type = THREE.PCFShadowMap;
  rt = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: location.hash.includes('aa0') ? 0 : location.hash.includes('aa2') ? 2 : 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.LinearSRGBColorSpace });
  rtB = new THREE.WebGLRenderTarget(RW / 2, RH / 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.LinearSRGBColorSpace });
  // real sky (Poly Haven, CC0) and real surfaces (ambientCG, CC0)
  const hdr = f => new Promise((res, rej) => new RGBELoader().load(f, t => { t.mapping = THREE.EquirectangularReflectionMapping; res(t); }, undefined, rej)), tl = new THREE.TextureLoader();
  const img = (f, srgb) => new Promise((res, rej) => tl.load(f, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; res(t); }, undefined, rej));
  TX.sky = await hdr('tex/sky_4k.hdr'); TX.env = await hdr('tex/sky_1k.hdr');
  for (const [key, dir] of [['asph', 'Asphalt012'], ['f1', 'Facade001'], ['f5', 'Facade005'], ['f6', 'Facade006'], ['f9', 'Facade009']]) { const p = `tex/${dir}/${dir}_1K-JPG_`; TX[key + '_c'] = await img(p + 'Color.jpg', true); TX[key + '_n'] = await img(p + 'NormalGL.jpg'); TX[key + '_r'] = await img(p + 'Roughness.jpg'); if (key != 'asph') TX[key + '_m'] = await img(p + 'Metalness.jpg'); }
  TX.f9_e = await img('tex/Facade009/Facade009_1K-JPG_Emission.jpg', true);
  build(); O.water.material.envMapRotation.y = SUNROT;
  bloomMat = new THREE.ShaderMaterial({ uniforms: { tD: { value: rt.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BLOOM_F, depthTest: false, depthWrite: false }); bloomScene = new THREE.Scene(); bloomScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bloomMat));
  postMat = new THREE.ShaderMaterial({ uniforms: { tD: { value: rt.texture }, tB: { value: rtB.texture }, time: { value: 0 }, desat: { value: 0 }, ca: { value: .003 }, haze: { value: 1 }, zoom: { value: 1 }, night: { value: 0 }, flash: { value: 0 }, mblur: { value: 0 }, mc: { value: new THREE.Vector2(.5, .5) }, shake: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: POST_F, depthTest: false, depthWrite: false });
  postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat)); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
function setTod(n, far = 620) { const L = (a, c) => lerp(a, c, n);
  O.skyN.material.opacity = sm(n * 1.25 - .15); O.sunDisc.material.opacity = 1 - sm(n * 1.6); O.sunDisc.visible = n < .6; scene.backgroundIntensity = L(.42, .0); scene.environmentIntensity = L(.75, .1); O.water.material.reflectivity = L(.8, .08); O.water.material.color.setRGB(L(.02, .01), L(.09, .02), L(.13, .06));
  O.sun.color.setRGB(L(1, .3), L(.62, .35), L(.42, .8)); O.sun.intensity = L(1.7, .4); O.hemi.color.setRGB(L(1, .3), L(.6, .22), L(.72, .7)); O.hemi.groundColor.setRGB(L(.4, .1), L(.3, .06), L(.5, .22)); O.hemi.intensity = L(1.25, .85);
  scene.fog.color.setRGB(L(.62, .03), L(.30, .015), L(.30, .07)); scene.fog.near = 70; scene.fog.far = far; 
  O.winE.forEach(m => { m.emissiveIntensity = .05 + 1.9 * n * n; m.reflectivity = L(.2, .04); }); O.signs.forEach((m, i) => m.material.color.setScalar(L(1.7, 2.6))); postMat.uniforms.haze.value = 1 - n; }
function placeCar(x, y, z, yaw, pitch = 0, roll = 0, susp = 0) { O.car.position.set(x, y, z); O.car.rotation.set(pitch, yaw, roll, 'YXZ'); O.body.position.y = susp; O.body.rotation.x = susp * .25; O.wheels.forEach(h => h.rotation.x = -z * 2.6); O.shadow.position.set(x, .05, z); O.shadow.rotation.z = yaw; }
function cam(px, py, pz, tx, ty, tz, fov = 55, roll = 0) { camera.position.set(px, py, pz); camera.up.set(Math.sin(roll), Math.cos(roll), 0); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
export function proj(x, y, z) { V.set(x, y, z).project(camera); return [(V.x + 1) * W / 2, (1 - V.y) * H / 2, V.z < 1 && V.z > -1]; }
// the stunt: s = seconds of game time since the stream shot started
export function carAt(s) { const zt = -150 - VEL * S_T, sl = Math.atan(LIP / RAMP); if (s <= S_T) { const z = -150 - VEL * s, d = cl((zt + RAMP - z) / RAMP); return [-3, d * LIP, z, 0, sl * sm(d * 5), 0, d > 0 && d < .2 ? -.1 * Math.sin(d * 5 * Math.PI) : .03 * Math.sin(s * 23) * (d > 0 ? 0 : 1), 0]; }
  const T = s - S_T; if (T <= T_AIR) { const u = T / T_AIR; return [-3 + .5 * u, LIP * (1 - u) + 4 * H_AIR * u * (1 - u), zt - VEL * T, .03 * Math.sin(u * 3), sl - .36 * u, .09 * Math.sin(u * Math.PI), .12 * Math.sin(u * Math.PI), 1]; }
  const T2 = T - T_AIR; return [-2.5 - .5 * (1 - Math.exp(-T2 * 3)) * 0, 0, zt - VEL * T, .03 * Math.sin(3) * Math.exp(-T2 * 5), (sl - .36) * Math.exp(-T2 * 8) * Math.cos(T2 * 15), 0, -.26 * Math.exp(-T2 * 6.5) * Math.cos(T2 * 14), 2 + T2]; }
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
  O.car.visible = false; O.ramp.visible = O.rampB.visible = O.rs1.visible = O['rs-1'].visible = true; O.dust.forEach(s => s.visible = false); U.mblur.value = 0; U.shake.value.set(0, 0); U.mc.value.set(.5, .5); U.zoom.value = 1; U.ca.value = .003; U.flash.value = 0; U.desat.value = sc.desat || 0;
  const k = sc.kind;
  if (k == 'jump') { const s = sc.s, p = carAt(s), zt = -150 - VEL * S_T, zl = zt - VEL * T_AIR; O.car.visible = true; placeCar(p[0], p[1], p[2], p[3], p[4], p[5], p[6]); mm = { x: p[0], z: p[2], yaw: p[3] };
    const T2 = s - S_T - T_AIR; O.dust.forEach((sp, i) => { const a = T2 / (.7 + hash(i) * .6); sp.visible = T2 > 0 && a < 1; if (!sp.visible) return; const side = i % 2 ? 1 : -1, tr = i < 8 ? 1 : 0; sp.position.set(-3 + side * (1 + hash(i * 3) * 1.4 + a * 3 * hash(i * 7)), .5 + a * (1.2 + hash(i * 5) * 2.2), zl - (tr ? VEL * T2 * .55 * hash(i * 11) : hash(i * 13) * 6) + 1); const sz = 1.5 + a * (4 + hash(i * 9) * 4); sp.scale.set(sz, sz, 1); sp.material.opacity = .6 * (1 - a) * cl(a * 8); });
    if (sc.clip) { const u = cl((s - S_T) / T_AIR), a2 = Math.max(0, T2); cam(p[0] + 6.2 - u * 1.2, Math.max(.7, p[1] * .55 + .9), p[2] - 4.5 + u * 2 + a2 * 6, p[0], p[1] + .75, p[2] - .3, 40, .03); U.mblur.value = .025; }
    else if (s < S_T) { const e = eo(s / .9), bk = 8.5 + 20 * (1 - e), up = 3.0 + 13 * (1 - e), sw = Math.sin(s * 5.1) * .45; cam(p[0] + 2.4 + sw, p[1] * .6 + up, p[2] + bk, p[0] + .5, p[1] * .7 + 1.3, p[2] - 14, 60 + 9 * e, Math.sin(s * 3.3) * .016); U.mblur.value = .07 * e; }
    else if (T2 < .13) { const u = cl((s - S_T) / T_AIR); cam(1.6, .8 + u * .25, zl - 13 + u * 1.5, p[0] + .6, p[1] + .8 - u * .3, p[2], 34 + u * 5, -.035); U.mblur.value = .03; }
    else { const a = T2 - .13, shk = Math.exp(-a * 5.5); cam(p[0] + 2.2 + Math.sin(a * 9) * .3, 2.9 + shk * Math.sin(a * 46) * .5, p[2] + 9 - shk * 1.5, p[0] + .4, 1.2 + shk * Math.sin(a * 38) * .35, p[2] - 14, 66, shk * Math.sin(a * 31) * .05); U.mblur.value = .08; U.shake.value.set(shk * Math.sin(a * 53) * .006, shk * Math.cos(a * 61) * .009); }
    if (T2 > 0 && T2 < .13 + 1e-3) { const shk = Math.exp(-T2 * 9); U.shake.value.set(shk * Math.sin(T2 * 70) * .004, shk * Math.cos(T2 * 90) * .01); }
    const pc = proj(p[0], p[1] + .8, p[2]); U.mc.value.set(cl(pc[0] / W), cl(1 - pc[1] / H)); U.zoom.value = sc.zoom || 1; }
  else if (k == 'vod') { const u = sc.u; tod = .55; O.tl.visible = O.scan.visible = true; O.ramp.visible = O.rampB.visible = O.rs1.visible = O['rs-1'].visible = false; const sz = lerp(-206, -640, cl(u / 2.3)); O.scan.position.set(1, 5.5, sz); O.scan.visible = u < 2.3; O.scan.material.opacity = .4 + .2 * Math.sin(fr * 2.1);
    O.mk.forEach((m, i) => { const ui = 2.3 * (-m.z - 206) / 434 + .05, a = (u - ui) / .4; m.g.visible = m.seg.visible = a > 0; const bo = a < 1 ? 1 - eo(a) : Math.abs(Math.sin((a - 1) * 5)) * .12 * Math.exp(-(a - 1) * 3); m.di.position.y = 5.5 + bo * 30; m.di.rotation.y = t * 3 + i; m.seg.position.set(-1.6, .75, m.z); m.seg.scale.set(1, 1, cl(a * 2)); m.g.children[0].material.opacity = .38 * cl(a * 1.5); });
    const e2 = sm((u - 2.0) / 1.8), cz = Math.max(sz, -590) + 46 + e2 * 90; cam(8 - e2 * 3, 13 + e2 * 50, cz, 0, 2, cz - 70 + e2 * 10, 58, Math.sin(u * 2.2) * .02 * (1 - e2)); mm = { x: 0, z: Math.max(sz, -640) + 20, yaw: 0 }; far = 900; }
  else if (k == 'hl') { const u = sc.u; tod = .55; O.tl.visible = true; O.ramp.visible = O.rampB.visible = O.rs1.visible = O['rs-1'].visible = false; O.tl.position.y = -3.2 * sm(u / 1.6); far = 900;
    O.mk.forEach((m, i) => { m.seg.visible = true; const a = eo((u - (.15 + i * .24)) / .8), tz = -392 + (i - 2.5) * 8.25; m.seg.position.set(lerp(-1.6, 0, a), lerp(.75, 17, a) + Math.sin(a * Math.PI) * 9, lerp(m.z, tz, a)); m.seg.scale.set(1, 1 + a * 3, 1); m.seg.rotation.z = (1 - a) * 0 + Math.sin(a * Math.PI) * .6; });
    const dn = cl((u - 1.95) / .3); O.hlFrame.visible = u > 1.6; O.hlFrame.position.set(-.4, 17, -392); O.hlFrame.scale.set(1, 2.4, 1); const p = sm(u / 4); cam(64 - p * 10, 24, -338, 0, 14, -392, 50, 0); U.flash.value = .12 * Math.exp(-Math.max(0, u - 2) * 5) * (u >= 2 ? 1 : 0); mm = { x: 0, z: -392, yaw: -1.2 }; O.tl.position.y += 0; }
  else if (k == 'sting') { const u = sc.u; tod = .62; O.letBack.visible = true; O.letLegs.forEach(l => l.visible = true);
    O.let.forEach((l, i) => { l.grp.visible = true; const a = eo((u - (.1 + i * .3)) / .95), r = 1 - a, lit = u >= 2 ? (2.6 + 2.5 * Math.exp(-(u - 2) * 4)) * (hash(fr + i) > .1 || u > 2.6 ? 1 : .4) : .35 + .5 * a * (hash(fr * 3 + i) > .5 ? 1 : .3);
      l.grp.position.set(lerp(l.fx + (hash(i * 3.1) - .5) * 50, l.fx, a), lerp(64 + hash(i * 5.3) * 22, 52.5, a), lerp(-110 + 22 + hash(i * 7.7) * 20, -110.4, a)); l.grp.rotation.set(r * 3 * (hash(i) - .5), r * 6.2 * (i % 2 ? 1 : -1), r * 2); l.mats.forEach(m => m.material.color.setScalar(m.userData.k ? .22 * lit / (m.userData.k) : lit)); });
    const an = -.5 + u * .2; cam(22 + Math.sin(an) * 25, 54.5 - u * .4, -110 + Math.cos(an) * 25, 22, 51.8, -110, 52, 0); mm = { x: 22, z: -110, yaw: an }; U.flash.value = .1 * Math.exp(-Math.max(0, u - 2) * 6) * (u >= 2 ? 1 : 0); }
  else if (k == 'cal') { const u = sc.u; tod = .3; O.cal.visible = true; O.ramp.visible = O.rampB.visible = O.rs1.visible = O['rs-1'].visible = false;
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
  else if (k == 'cruise') { const u = sc.u; tod = sc.tod ?? 1; O.car.visible = true; const z = 46 - u * 11, x = 2.8 + Math.sin(u * .8) * .5; placeCar(x, 0, z, Math.cos(u * .8) * .02, 0, 0, .02 * Math.sin(u * 9)); U.mblur.value = .04; U.mc.value.set(.5, .42); cam(x + .9 + Math.sin(u * 1.3) * .7, 3.0, z + 8.6, x - .4, 2.2, z - 16, 60, Math.sin(u * 1.1) * .02); mm = { x, z, yaw: 0 }; O.beams.forEach((m, i) => { m.visible = tod > .9; m.rotation.set(Math.sin(t * .9 + i * 1.7) * .5, 0, Math.cos(t * .7 + i * 2.3) * .5); }); }
  setTod(tod, far);
  // pedestrians: they walk past until the stars start to fill, then stop, look up, phones out
  PED.forEach((p, i) => { let stopped = allOn || k == 'street' || t >= p.stop, ck = stopped && !allOn && k != 'street' ? p.stop : (stopped ? 20 : t), z = ((p.z0 + p.dir * p.sp * ck - 64) % 250 + 250) % 250 - 186, x = p.s * p.dx, a = stopped ? (allOn || k == 'street' ? 1 : sm((t - p.stop) / .3)) : 0;
    if (k == 'street' && i < 9) { x = 7.6 + (i % 3) * 1.3 + hash(i) * .5; z = -27.5 - Math.floor(i / 3) * 3.2 - (i % 3) * 1.1; }
    const bob = stopped ? 0 : Math.abs(Math.sin(t * 7 + i)) * .07; setI(O.pb, i, x, .78 + bob, z, 0, 1, 1, 1, a * .22); setI(O.ph, i, x, 1.66 + bob, z + a * .16, 0, 1, 1, 1); setI(O.pp, i, x + .22, 1.78, z - .3, 0, a, a, a, -.5); });
  O.pb.instanceMatrix.needsUpdate = O.ph.instanceMatrix.needsUpdate = O.pp.instanceMatrix.needsUpdate = true;
  O.skyD.position.copy(camera.position); O.skyN.position.copy(camera.position); O.sunDisc.position.set(camera.position.x, camera.position.y + 62, camera.position.z - 1400); O.sunDisc.lookAt(camera.position);
  O.sun.castShadow = k == 'jump' || k == 'cruise';       // real shadows where the car is the subject; the dusk and night set pieces do without (shadow sampling doubled the frame time in software GL)
  O.sun.target.position.set(mm.x, 0, mm.z - 20); O.sun.position.set(mm.x - 40, 70, mm.z - 20 - 330); O.sun.target.updateMatrixWorld();
  U.time.value = fr % 613; if (sc.flash) U.flash.value += sc.flash;
  const gl = renderer.getContext(), T0 = performance.now(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); gl.finish(); const T1 = performance.now(); renderer.setRenderTarget(rtB); renderer.render(bloomScene, postCam); gl.finish(); const T2 = performance.now(); renderer.setRenderTarget(null); renderer.render(postScene, postCam); gl.finish(); if (window.TIMING) console.error(`TIME ${sc.kind} scene ${(T1 - T0) | 0} ms (calls ${renderer.info.render.calls}, tris ${renderer.info.render.triangles}) bloom ${(T2 - T1) | 0} post ${(performance.now() - T2) | 0}`);
  out.mm = mm; return out;
}
