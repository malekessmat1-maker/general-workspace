// UNBOXING YOUR NEXT VIDEO: every frame is a pure function of the frame index.
// v2 ("make it so real"): lit by a real studio HDRI (Poly Haven, CC0), real PBR texture sets (ambientCG, CC0), transmissive glass over a screen layer, screen glow,
// HDR render target -> depth-driven bokeh, lens distortion, chromatic fringe, filmic tone curve and grain in a post pass; handheld drift and rack focus.
import * as THREE from './three.module.min.js';
const W = 1920, H = 1080, QS = new URLSearchParams(location.search), GW = +(QS.get('gw') || 1440), GH = GW * 9 / 16, TRANS = QS.get('tr') !== '0', ENVROT = +(QS.get('er') || 0), ENVI = +(QS.get('ei') || 1.5), KEYI = +(QS.get('ki') || 1.3), EXPO = +(QS.get('ex') || 1.1);
const RED = '#E31737', NB = '#0B0B0D', IVORY = '#f2ede3', INK = '#17161a';
const PMARK = 'M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z';
let C, renderer, scene, cam, glc, out, octx, cB, cocMat, ENV, L = {}, P = {}, I = {}, motes = [], TXI = {}, RT = {}, POST = {};
const hn = (t, s) => Math.sin(t * 1.13 + s * 1.7) * .5 + Math.sin(t * 2.31 + s * 2.9) * .3 + Math.sin(t * 4.7 + s * 4.3) * .2;   // handheld drift
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, ss = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = (u, s = 1.3) => { u = cl(u); const k = u - 1; return 1 + k * k * ((s + 1) * k + s); };
const seg = (t, a, b) => cl((t - a) / (b - a));
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const o = c.getContext; c.getContext = (k, a) => o.call(c, k, k == '2d' ? Object.assign({ willReadFrequently: true }, a) : a); return c; };
const imgs = {}; function img(p) { return imgs[p] || (imgs[p] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + p)); i.src = p; })); }
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
function ctex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function txt(g, s, x, y, size, wt = 400, col = INK, align = 'center', sp = 0) { g.font = `${wt} ${size}px Mont`; g.letterSpacing = sp + 'px'; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(s, x, y); g.letterSpacing = '0px'; }
function paper(w, h, col = IVORY, seed = 1) {
  const c = cv(w, h), g = c.getContext('2d'), r = rng(seed); g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 260; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, l = 4 + r() * 14; g.strokeStyle = r() < .5 ? 'rgba(90,80,60,.05)' : 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return c;
}
function rrect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function face(w, h, r) { const g = new THREE.ShapeGeometry(rrect(w, h, r), 12); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; }
function ringGeo(w, d, r, wall, h) { const s = rrect(w, d, r); s.holes.push(rrect(w - 2 * wall, d - 2 * wall, Math.max(.005, r - wall))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-Math.PI / 2); return g; }
const sh = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };

// ---------- real environment and textures ----------
async function loadEnv() {                                  // studio HDRI as float data (src/v2/hdr.py) -> PMREM
  const buf = new Float32Array(await (await fetch('env.f32')).arrayBuffer()), w = 1024, h = 512, d = new Uint16Array(w * h * 4), one = THREE.DataUtils.toHalfFloat(1);
  for (let i = 0, j = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) d[j++] = THREE.DataUtils.toHalfFloat(Math.min(buf[i * 3 + k], 60)); d[j++] = one; }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), e = pm.fromEquirectangular(t).texture; pm.dispose(); return e;
}
const TEXS = ['Marble016_Color', 'Marble016_Roughness', 'Marble016_NormalGL', 'Paper001_NormalGL', 'Paper003_NormalGL', 'Cardboard004_NormalGL', 'Cardboard004_Roughness', 'Metal009_Roughness', 'Metal009_NormalGL', 'Smear004_Roughness', 'Fingerprints004_Opacity'];
async function loadTex() { for (const n of TEXS) TXI[n] = await img(`tex/${n}.jpg`); }
function tx(n, rx = 1, ry = rx, srgb = false) { const t = new THREE.Texture(TXI[n]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
const nrm = (n, rx, ry, k) => ({ normalMap: tx(n, rx, ry), normalScale: new THREE.Vector2(k, k) });
function initRenderer() {
  glc = cv(W, H); renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, alpha: false, preserveDrawingBuffer: true }); renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  RT.a = new THREE.WebGLRenderTarget(GW, GH, { type: THREE.HalfFloatType, samples: +(QS.get('aa') || 4) }); RT.d = new THREE.WebGLRenderTarget(GW / 2, GH / 2, {}); RT.b = new THREE.WebGLRenderTarget(GW / 2, GH / 2, { type: THREE.HalfFloatType });
  for (const r of [RT.a, RT.d, RT.b]) { r.texture.minFilter = r.texture.magFilter = THREE.LinearFilter; r.texture.generateMipmaps = false; }
  POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); POST.scene = new THREE.Scene(); POST.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); POST.quad.frustumCulled = false; POST.scene.add(POST.quad);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  // bokeh: golden-angle disc gather at half resolution in linear HDR (bright points open into discs), guided by the circle of confusion from the depth pass
  POST.dof = new THREE.ShaderMaterial({ uniforms: { tC: { value: RT.a.texture }, tD: { value: RT.d.texture }, px: { value: new THREE.Vector2(2 / GW, 2 / GH) } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: `
    uniform sampler2D tC, tD; uniform vec2 px; varying vec2 vUv; const float MAXR = 13.0;
    void main(){ vec4 d0 = texture2D(tD, vUv); float cs = d0.r * MAXR; vec3 acc = min(texture2D(tC, vUv).rgb, vec3(24.0)); float tot = 1.0, radius = 1.1, ang = 0.0;
      for (int i = 0; i < 64; i++) { ang += 2.39996323; vec2 tc = vUv + vec2(cos(ang), sin(ang)) * px * radius; vec4 d = texture2D(tD, tc); vec3 c = min(texture2D(tC, tc).rgb, vec3(24.0)); float sz = d.r * MAXR;
        if (d.b > d0.b + 0.004) sz = clamp(sz, 0.0, cs * 2.0); float m = smoothstep(radius - 0.5, radius + 0.5, sz); acc += mix(acc / tot, c, m); tot += 1.0; radius += 1.5 / radius; if (radius > MAXR) break; }
      gl_FragColor = vec4(acc / tot, 1.0); }` });
  // lens: slight barrel distortion with a chromatic fringe, filmic curve, vignette, grain
  POST.fin = new THREE.ShaderMaterial({ uniforms: { tC: { value: RT.a.texture }, tB: { value: RT.b.texture }, tD: { value: RT.d.texture }, seed: { value: 0 }, expo: { value: EXPO }, kd: { value: -.035 } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: `
    uniform sampler2D tC, tB, tD; uniform float seed, expo, kd; varying vec2 vUv;
    vec2 dist(vec2 uv, float k){ vec2 c = uv - .5; c.x *= 1.7778; float r2 = dot(c, c); c *= (1.0 + k * r2) / (1.0 + k * 0.3); c.x /= 1.7778; return c + .5; }
    vec3 samp(vec2 uv){ float c = texture2D(tD, uv).r; return mix(min(texture2D(tC, uv).rgb, vec3(24.0)), texture2D(tB, uv).rgb, smoothstep(.04, .3, c)); }
    vec3 aces(vec3 x){ x *= 0.6; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0.0, 1.0); }
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){ vec3 a = samp(dist(vUv, kd * 1.035)), b = samp(dist(vUv, kd)), c = samp(dist(vUv, kd * .965)); vec3 col = vec3(a.r, b.g, c.b) * expo;
      vec2 q = vUv - .5; q.x *= 1.7778; float r = length(q); col *= 1.0 - .42 * smoothstep(.35, 1.05, r);
      col = pow(aces(col), vec3(1.0 / 2.2)); float l = dot(col, vec3(.3, .6, .1));
      float n = hash(gl_FragCoord.xy + seed) + hash(gl_FragCoord.xy * 1.37 + seed * 2.1) - 1.0; col += n * .042 * (1.0 - .55 * l);
      col = mix(col, col * vec3(1.02, 1.0, .975), .6); gl_FragColor = vec4(col, 1.0); }` });
}
function stoneTex() {
  const n = 1024, c = cv(n, n), g = c.getContext('2d'), r = rng(11); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, rad = 40 + r() * 220, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.04)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 26; i++) { let x = r() * n, y = r() * n, a = r() * 6.3; g.strokeStyle = `rgba(255,255,255,${.05 + r() * .12})`; g.lineWidth = .6 + r() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 40; k++) { a += (r() - .5) * .7; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); } g.stroke(); }
  const id = g.getImageData(0, 0, n, n); for (let i = 0; i < id.data.length; i += 4) { const v = (r() - .5) * 9; id.data[i] += v; id.data[i + 1] += v; id.data[i + 2] += v; } g.putImageData(id, 0, 0);
  const t = ctex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); return t;
}
function markPath(g, cx, cy, size) { g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / 100, size / 100); g.fill(new Path2D(PMARK), 'evenodd'); g.restore(); }

// ---------- generic paper card (two faces, flexes) ----------
function paperItem(w, h, fc, bc) {
  const geo = new THREE.PlaneGeometry(w, h, 14, 1), G = new THREE.Group();
  const bt = ctex(bc); bt.wrapS = THREE.RepeatWrapping; bt.repeat.x = -1; bt.offset.x = 1;
  const a = sh(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ctex(fc), color: 0xd9d9d9, roughness: .78, envMapIntensity: .5, ...nrm('Paper001_NormalGL', 2 * w, 2 * h, .6) })), true, false), b = sh(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: bt, color: 0xd9d9d9, roughness: .78, side: THREE.BackSide, envMapIntensity: .5, ...nrm('Paper001_NormalGL', 2 * w, 2 * h, .6) })), false, false);
  a.frustumCulled = b.frustumCulled = false; G.add(a, b); let last = 1e9;
  G.bend = k => { if (Math.abs(k - last) < 1e-5) return; last = k; const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2); p.setZ(i, k * (1 - x * x)); } p.needsUpdate = true; geo.computeVertexNormals(); };
  G.bend(0); return G;
}
// ---------- glass video slab ----------
function makeSlab(w, h, tw, th, engrave) {
  const m = .08, t = .15, bev = .03, G = new THREE.Group(), ow = w + 2 * m, oh = h + 2 * m, rad = .12;
  const geo = new THREE.ExtrudeGeometry(rrect(ow - 2 * bev, oh - 2 * bev, rad - bev), { depth: t - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 5, curveSegments: 10 }); geo.translate(0, 0, -(t - 2 * bev) / 2);
  const gr = cv(512, 512), gg = gr.getContext('2d'); gg.fillStyle = '#0b0b0b'; gg.fillRect(0, 0, 512, 512); gg.globalCompositeOperation = 'lighter'; gg.globalAlpha = .34; gg.drawImage(TXI.Smear004_Roughness, 0, 0, 512, 512); gg.globalAlpha = .3; gg.drawImage(TXI.Fingerprints004_Opacity, 300, 250, 190, 190); gg.globalAlpha = .22; gg.save(); gg.translate(120, 150); gg.rotate(2.3); gg.drawImage(TXI.Fingerprints004_Opacity, -70, -70, 140, 140); gg.restore();
  const grt = ctex(gr, false); grt.wrapS = grt.wrapT = THREE.RepeatWrapping; grt.repeat.set(.38, .38); grt.offset.set(.5, .5);   // smears and fingerprints only show where light rakes the glass
  const body = sh(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: TRANS ? 1 : 0, transparent: !TRANS, opacity: TRANS ? 1 : .25, thickness: .12, ior: 1.5, roughness: 1, roughnessMap: grt, metalness: 0, envMapIntensity: 1.0, specularIntensity: 1, attenuationColor: new THREE.Color(0xd4e4f0), attenuationDistance: 1.4 })), true, false); body.renderOrder = 3;
  const matT = body.material, matA = new THREE.MeshStandardMaterial({ color: 0xe6eef5, transparent: true, opacity: .1, roughness: .1, depthWrite: false, envMapIntensity: 0 });
  const gloss = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 1, roughnessMap: grt, metalness: 0, envMapIntensity: 1.0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: true })); gloss.renderOrder = 4;
  G.setGlass = real => { real = real && TRANS; body.material = real ? matT : matA; gloss.visible = !real; };
  const glow = new THREE.PointLight(0xffffff, 0, 4.5, 1.7); glow.position.set(0, -(oh / 2 + .3), .32);   // below the bottom edge, so its mirror image never sits on the glass;   // the picture's own light spilling on whatever is near
  const fc = cv(tw, th), fx = fc.getContext('2d'), tex = ctex(fc);
  const backing = new THREE.Mesh(face(w + .04, h + .04, .05), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .5, side: THREE.DoubleSide })); backing.position.z = -.012;
  const screen = new THREE.Mesh(face(w, h, .04), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(1.7, 1.7, 1.7) })); screen.position.z = 0; screen.renderOrder = 2;
  const band = sh(new THREE.Mesh(ringGeo(ow + .012, oh + .012, rad, .02, .085).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9ccd2, roughness: .75, roughnessMap: tx('Metal009_Roughness', .6, 6), ...nrm('Metal009_NormalGL', .6, 6, .5), metalness: 1, envMapIntensity: 1.3 }))); band.position.z = .0425;
  G.add(backing, screen, body, gloss, band, glow); G.matT = matT; G.gloss = gloss;
  if (engrave) { const c = cv(1400, 80), g = c.getContext('2d'); g.fillStyle = '#0b0b0d'; g.beginPath(); g.roundRect(60, 6, 1280, 68, 34); g.fill(); txt(g, engrave, 700, 56, 40, 600, '#e4e8ee', 'center', 8); const e = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .097), new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide })); e.rotation.x = Math.PI / 2; e.position.set(0, -(oh / 2 + .0075), 0); e.renderOrder = 6; G.add(e); G.eng = e; }
  G.fx = fx; G.tex = tex; G.fc = fc; G.t = t; G.screen = screen; G.body = body; G.glow = glow; G.avg = cv(4, 4).getContext('2d'); return G;
}

// ---------- build ----------
const BW = 3.0, BD = 2.2, HB = .55, HL = .5, TOP = HB + HL;
function build() {

  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, GW / GH, .2, 80);
  scene.environment = ENV; scene.background = ENV; scene.backgroundBlurriness = .4; scene.backgroundIntensity = .45; scene.environmentIntensity = ENVI; scene.environmentRotation.y = scene.backgroundRotation.y = ENVROT;   // the real studio, out of focus, behind the table
  // lights: soft overhead key (shadowed), warm rim, cool fill, light inside the box
  L.key = new THREE.SpotLight(0xfff1e0, KEYI, 0, .46, .9, 0); L.key.position.set(-1.6, 10.5, 3.2); L.key.target.position.set(0, .4, .2); L.key.castShadow = true; L.key.shadow.mapSize.set(2048, 2048);   /* same direction as the octabox in the environment: it only adds the shadow and a little punch */ L.key.shadow.radius = 7; L.key.shadow.bias = -.0005; L.key.shadow.camera.near = 4; L.key.shadow.camera.far = 20; scene.add(L.key, L.key.target);


  L.inner = new THREE.PointLight(0xffe2c4, 0, 4.5, 1.6); L.inner.position.set(0, .8, 0); scene.add(L.inner);
  // stone surface (slightly see-through over a mirrored box: a soft reflection)
  // black marble table (real texture set), slightly see-through over a mirrored box so the polish shows a reflection; the room is beyond its far edge
  P.floor = sh(new THREE.Mesh(new THREE.PlaneGeometry(17, 16), new THREE.MeshStandardMaterial({ map: tx('Marble016_Color', 4, 3.76, true), color: 0xc8c8cc, roughness: 1, roughnessMap: tx('Marble016_Roughness', 4, 3.76), ...nrm('Marble016_NormalGL', 4, 3.76, .3), metalness: 0, envMapIntensity: 1, transparent: true, opacity: .8 })), false, true); P.floor.rotation.x = -Math.PI / 2; P.floor.position.z = 1.5; P.floor.renderOrder = 1; scene.add(P.floor);
  { const u = new THREE.Mesh(new THREE.PlaneGeometry(17, 16), new THREE.MeshBasicMaterial({ color: 0x010101 })); u.rotation.x = -Math.PI / 2; u.position.set(0, -1.3, 1.5); scene.add(u); }
  const noise = (() => { const c = cv(256, 256), g = c.getContext('2d'), r = rng(5), id = g.createImageData(256, 256); for (let i = 0; i < id.data.length; i += 4) { const v = 150 + (r() - .5) * 60; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); const t = ctex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t; })();
  const matte = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .92, roughnessMap: tx('Cardboard004_Roughness', 1.6), ...nrm('Cardboard004_NormalGL', 1.6, 1.6, .45), metalness: 0, envMapIntensity: .9 }), redIn = new THREE.MeshStandardMaterial({ color: 0x9c1028, roughness: .55, ...nrm('Paper001_NormalGL', 2, 2, .5), metalness: 0, envMapIntensity: .8 });
  // base, neck, printed floor
  P.base = sh(new THREE.Mesh(ringGeo(BW, BD, .06, .07, HB), matte)); scene.add(P.base);
  const neck = sh(new THREE.Mesh(ringGeo(BW - .1, BD - .1, .04, .05, TOP - .1), redIn)); neck.position.y = .02; scene.add(neck);
  { const c = cv(1400, 1000), g = c.getContext('2d'); g.fillStyle = '#131316'; g.fillRect(0, 0, 1400, 1000); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.strokeRect(46, 46, 1308, 908);
    txt(g, 'Posted for you.', 700, 470, 150, 300, '#f4f1ea', 'center', 2);
    const chip = (x, s, fill) => { g.font = '600 50px Mont'; g.letterSpacing = '6px'; const w = g.measureText(s).width + 120; g.beginPath(); g.roundRect(x - w / 2, 590, w, 96, 48); if (fill) { g.fillStyle = '#f4f1ea'; g.fill(); } else { g.strokeStyle = '#f4f1ea'; g.lineWidth = 3; g.stroke(); } g.fillStyle = RED; g.beginPath(); g.arc(x - w / 2 + 46, 638, 11, 0, 7); g.fill(); txt(g, s, x + 22, 656, 50, 600, fill ? '#131316' : '#f4f1ea', 'center', 6); };
    chip(430, 'POSTED', true); chip(900, 'SCHEDULED', false);
    P.print = sh(new THREE.Mesh(new THREE.PlaneGeometry(BW - .2, BD - .2), new THREE.MeshStandardMaterial({ map: ctex(c), roughness: .8, envMapIntensity: .3 })), false, true); P.print.rotation.x = -Math.PI / 2; P.print.position.y = .03; scene.add(P.print); }
  // lid: bevelled body + debossed top with the mark and its red dot inlay
  P.lid = new THREE.Group(); scene.add(P.lid);
  { const bv = .014, g = new THREE.ExtrudeGeometry(rrect(BW + .02 - 2 * bv, BD + .02 - 2 * bv, .06), { depth: HL - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 8 }); g.rotateX(-Math.PI / 2); g.translate(0, bv, 0);
    P.lidBody = sh(new THREE.Mesh(g, matte)); P.lid.add(P.lidBody);
    const tw = 1200, thh = 880, a = cv(tw, thh), b = cv(tw, thh), ro = cv(tw, thh), ga = a.getContext('2d'), gb = b.getContext('2d'), gr = ro.getContext('2d'), ms = 330;
    ga.fillStyle = '#101012'; ga.fillRect(0, 0, tw, thh); ga.fillStyle = '#060607'; markPath(ga, tw / 2, thh / 2, ms); { const r = rng(61); for (let i = 0; i < 420; i++) { ga.fillStyle = `rgba(210,208,200,${.08 + r() * .32})`; const z = r() < .12 ? 2.2 : 1.1; ga.fillRect(r() * tw, r() * thh, z, z); } ga.lineWidth = .9; for (let i = 0; i < 9; i++) { const x = r() * tw, y = r() * thh, a = r() * 6.3, l = 8 + r() * 22; ga.strokeStyle = `rgba(200,198,190,${.12 + r() * .18})`; ga.beginPath(); ga.moveTo(x, y); ga.quadraticCurveTo(x + Math.cos(a) * l * .5 + (r() - .5) * 10, y + Math.sin(a) * l * .5 + (r() - .5) * 10, x + Math.cos(a) * l, y + Math.sin(a) * l); ga.stroke(); } }
    gb.fillStyle = '#fff'; gb.fillRect(0, 0, tw, thh); gb.filter = 'blur(2.5px)'; gb.fillStyle = '#000'; markPath(gb, tw / 2, thh / 2, ms); gb.filter = 'none';
    gr.fillStyle = '#e6e6e6'; gr.fillRect(0, 0, tw, thh); { const r = rng(9), id = gr.getImageData(0, 0, tw, thh); for (let i = 0; i < id.data.length; i += 4) { const v = (r() - .5) * 36; id.data[i] += v; id.data[i + 1] += v; id.data[i + 2] += v; } gr.putImageData(id, 0, 0); } gr.fillStyle = '#3c3c3c'; markPath(gr, tw / 2, thh / 2, ms);
    // the mark is really pressed into the lid: a top plate with the mark cut out of it, the P left standing, a smoother floor in the recess, the red dot inlaid
    const k = (BW - .03) / tw * ms / 100, dp = .016, bv2 = .003, sp = cv(512, 512), sg = sp.getContext('2d'); sg.fillStyle = '#141416'; sg.fillRect(0, 0, 512, 512); { const r = rng(61); for (let q = 0; q < 150; q++) { sg.fillStyle = `rgba(210,208,200,${.1 + r() * .35})`; const z = r() < .12 ? 2 : 1; sg.fillRect(r() * 512, r() * 512, z, z); } sg.lineWidth = .8; for (let q = 0; q < 5; q++) { const x = r() * 512, y = r() * 512, a2 = r() * 6.3, l = 6 + r() * 16; sg.strokeStyle = `rgba(200,198,190,${.14 + r() * .2})`; sg.beginPath(); sg.moveTo(x, y); sg.quadraticCurveTo(x + Math.cos(a2) * l * .5 + (r() - .5) * 8, y + Math.sin(a2) * l * .5 + (r() - .5) * 8, x + Math.cos(a2) * l, y + Math.sin(a2) * l); sg.stroke(); } }
    const spt = ctex(sp); spt.wrapS = spt.wrapT = THREE.RepeatWrapping; spt.repeat.set(.9, .9); const plateM = new THREE.MeshStandardMaterial({ map: spt, color: 0xffffff, roughness: .92, roughnessMap: tx('Cardboard004_Roughness', 1.6), ...nrm('Cardboard004_NormalGL', 1.6, 1.6, .45), envMapIntensity: .9 });
    const plateS = rrect(BW + .02 - .03, BD + .02 - .03, .05); plateS.holes.push(rrect(100 * k, 100 * k, 30 * k));
    const pS = new THREE.Shape(), X = x => (x - 50) * k, Y = y => -(y - 50) * k; pS.moveTo(X(34), Y(22)); pS.lineTo(X(30), Y(80)); pS.lineTo(X(40), Y(80)); pS.lineTo(X(47), Y(60)); pS.lineTo(X(58), Y(60)); pS.bezierCurveTo(X(70), Y(60), X(78), Y(52), X(78), Y(41)); pS.bezierCurveTo(X(78), Y(30), X(70), Y(22), X(58), Y(22)); pS.closePath();
    const ex = shp => { const g2 = new THREE.ExtrudeGeometry(shp, { depth: dp - bv2, bevelEnabled: true, bevelThickness: bv2, bevelSize: bv2, bevelOffset: -bv2, bevelSegments: 2, curveSegments: 14 }); g2.rotateX(-Math.PI / 2); return g2; };
    const plate = sh(new THREE.Mesh(ex(plateS), plateM)); plate.position.y = HL; const pIsl = sh(new THREE.Mesh(ex(pS), plateM)); pIsl.position.y = HL; P.lid.add(plate, pIsl);
    const top = sh(new THREE.Mesh(face(100 * k + .01, 100 * k + .01, 30 * k), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .3, ...nrm('Cardboard004_NormalGL', 3, 3, .2), envMapIntensity: 1.6 })), false, true); top.rotation.x = -Math.PI / 2; top.position.y = HL + .0012; P.lid.add(top);
    const dot = sh(new THREE.Mesh(new THREE.CylinderGeometry(9 * k, 9 * k, dp - .004, 48), new THREE.MeshPhysicalMaterial({ color: 0xd9102c, roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.2 }))); dot.position.set(32 * k, HL + (dp - .004) / 2, 32 * k); P.lid.add(dot); P.markK = k; }
  // paper seal across the seam, torn in two
  { const sw = 1.5, shh = .3, tw = 1200, thh = 240, r = rng(3), edge = []; for (let x = 0; x <= tw; x += 12) edge.push(4 + r() * 7 + (r() < .12 ? 6 : 0));
    const half = (s, top) => { const c = paper(tw, thh, '#efe9dd', top ? 4 : 5), g = c.getContext('2d'); g.strokeStyle = 'rgba(23,22,26,.5)'; g.lineWidth = 2; if (top) { g.beginPath(); g.moveTo(22, thh); g.lineTo(22, 22); g.lineTo(tw - 22, 22); g.lineTo(tw - 22, thh); g.stroke(); } else { g.beginPath(); g.moveTo(22, 0); g.lineTo(22, thh - 22); g.lineTo(tw - 22, thh - 22); g.lineTo(tw - 22, 0); g.stroke(); }
      txt(g, s, tw / 2, top ? 165 : 150, 112, 500, INK, 'center', 14); g.globalCompositeOperation = 'destination-out'; g.beginPath(); if (top) { g.moveTo(0, thh + 2); edge.forEach((e, i) => g.lineTo(i * 12, thh - e)); g.lineTo(tw, thh + 2); } else { g.moveTo(0, -2); edge.forEach((e, i) => g.lineTo(i * 12, 9 - e + 4)); g.lineTo(tw, -2); } g.fill(); g.globalCompositeOperation = 'source-over';
      return sh(new THREE.Mesh(new THREE.PlaneGeometry(sw, shh).translate(0, top ? shh / 2 : -shh / 2, 0), new THREE.MeshStandardMaterial({ map: ctex(c), alphaTest: .5, roughness: .8, envMapIntensity: .3, side: THREE.DoubleSide })), false, true); };
    P.sealT = half('ONE VIDEO.', true); P.sealT.position.set(0, 0, BD / 2 + .013); P.lid.add(P.sealT);
    P.sealB = half('FINISHED.', false); P.sealB.position.set(0, HB, BD / 2 + .004); scene.add(P.sealB);
    P.bridge = new THREE.Mesh(new THREE.PlaneGeometry(sw, .03).translate(-sw / 2, 0, 0), new THREE.MeshStandardMaterial({ color: 0xefe9dd, roughness: .8, envMapIntensity: .3 })); P.bridge.position.set(sw / 2, HB, BD / 2 + .0145); scene.add(P.bridge); }
  // mirrored box under the stone
  { const mm = new THREE.MeshStandardMaterial({ color: 0x1c1c1f, roughness: .8, side: THREE.DoubleSide, envMapIntensity: .8 }); const b = new THREE.Mesh(P.base.geometry, mm); b.scale.y = -1; scene.add(b); const nm = new THREE.Mesh(neck.geometry, new THREE.MeshStandardMaterial({ color: 0x9c1028, roughness: .5, side: THREE.DoubleSide, envMapIntensity: .5 })); nm.scale.y = -1; nm.position.y = -.02; scene.add(nm); P.lidM = new THREE.Mesh(P.lidBody.geometry, mm); scene.add(P.lidM); const sb = new THREE.Mesh(P.sealB.geometry, P.sealB.material); sb.scale.y = -1; sb.position.set(0, -HB, BD / 2 + .004); scene.add(sb); P.sealTM = new THREE.Mesh(P.sealT.geometry, P.sealT.material); P.sealTM.scale.y = -1; scene.add(P.sealTM); }
  // tissue flaps
  { const c = cv(512, 512), g = c.getContext('2d'), r = rng(8); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 140; i++) { const x = r() * 512, y = r() * 512, a = r() * 6.3, l = 60 + r() * 200, gr = g.createLinearGradient(x, y, x + Math.cos(a + 1.57) * 26, y + Math.sin(a + 1.57) * 26); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(.5, 'rgba(0,0,0,.16)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.strokeStyle = gr; g.lineWidth = 30; g.filter = 'blur(3px)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const bt = ctex(c, false), mat = new THREE.MeshStandardMaterial({ color: 0xd6d2cc, roughness: .9, ...nrm('Paper003_NormalGL', 1.1, 1.5, .9), side: THREE.DoubleSide, transparent: true, opacity: .92, envMapIntensity: .35 });
    P.tissue = [-1, 1].map(sgn => { const geo = new THREE.PlaneGeometry(1.4, 1.98, 18, 8), m = sh(new THREE.Mesh(geo, mat)); m.frustumCulled = false; m.userData.sgn = sgn; scene.add(m); return m; }); }
  // ---- items ----
  const qF = Q(-Math.PI / 2, 0, 0), qP = Q(-.27, 0, 0);
  const add = (name, g, o) => { scene.add(g); I[name] = Object.assign({ g, c: C.items[name], qB: qF, qP, qL: qF, arc: .5 }, o); };
  // 1 card
  { const f = paper(900, 600, IVORY, 21), g = f.getContext('2d'); txt(g, 'FOR', 450, 205, 40, 500, '#8b867c', 'center', 14); g.fillStyle = RED; g.fillRect(420, 236, 60, 3); txt(g, 'your channel.', 450, 370, 104, 300, INK, 'center', 0);
    const b = paper(900, 600, IVORY, 22), h = b.getContext('2d'); txt(h, 'FROM', 450, 150, 40, 500, '#8b867c', 'center', 14); h.fillStyle = RED; h.fillRect(420, 180, 60, 3); txt(h, 'raw footage', 450, 318, 100, 300, INK); txt(h, 'you sent yesterday.', 450, 440, 80, 300, INK);
    add('card', paperItem(1.5, 1.0, f, b), { box: V(0, .945, 0), pres: V(0, 2.52, 4.1), lay: V(-4.5, .012, .3) }); }
  // 2, 3 slabs
  add('slab', makeSlab(2.4, 1.35, 640, 360, 'CUT  ·  GRADED  ·  CAPTIONED  ·  SCORED'), { box: V(0, .78, 0), pres: V(0, 2.6, 3.0), lay: V(3.75, .09, -1.2), arc: .7 });
  add('vert', makeSlab(.84, 1.493, 360, 640), { box: V(0, .6, 0), pres: V(0, 2.44, 3.2), lay: V(5.65, .09, -1.13) });
  // 4 hook strip
  { const G = new THREE.Group(), pw = .56, ph = .4, back = (() => { const c = cv(560, 400), g = c.getContext('2d'); g.fillStyle = '#131316'; g.fillRect(0, 0, 560, 400); g.strokeStyle = 'rgba(244,241,234,.35)'; g.lineWidth = 3; g.strokeRect(22, 22, 516, 356); txt(g, '30 HOOKS', 280, 222, 62, 500, '#f4f1ea', 'center', 12); g.fillStyle = RED; g.fillRect(250, 258, 60, 4); return new THREE.MeshStandardMaterial({ map: ctex(c), roughness: .7, envMapIntensity: .4 }); })(), edge = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: .8 }); let parent = G; G.piv = []; G.texs = [];
    for (let i = 0; i < 6; i++) { const pv = new THREE.Group(); pv.position.x = i ? pw : 0; parent.add(pv); const c = cv(560, 400), tex = ctex(c); G.texs.push([c, tex]);
      const m = sh(new THREE.Mesh(new THREE.BoxGeometry(pw, ph, .012), [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: tex, roughness: .5, envMapIntensity: .5 }), back])); m.position.x = pw / 2; pv.add(m); G.piv.push(pv); parent = pv; }
    G.pw = pw; const W6 = new THREE.Group(); W6.add(G); W6.strip = G; add('hooks', W6, { box: V(0, .47, 0), pres: V(0, 2.52, 3.55), lay: V(.25, .03, 2.52) }); }
  // 5 booklet
  { const G = new THREE.Group(), bw = .95, bh = 1.25, cov = cv(760, 1000), g = cov.getContext('2d'); g.fillStyle = '#c3122d'; g.fillRect(0, 0, 760, 1000); { const r = rng(4); for (let i = 0; i < 9000; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.04)'; g.fillRect(r() * 760, r() * 1000, 2, 2); } }
    txt(g, 'The plan.', 380, 520, 122, 300, '#fff'); g.fillStyle = '#fff'; markPath(g, 380, 860, 64); g.fillStyle = '#fff'; g.fillRect(350, 570, 60, 3);
    const pg = paper(760, 1000, '#f4f0e7', 31), q = pg.getContext('2d'); txt(q, 'WEEK ONE', 60, 104, 40, 600, INK, 'left', 8); q.fillStyle = RED; q.fillRect(60, 128, 640, 4);
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], posts = [[['LONG-FORM', RED, 360]], [['SHORT', INK, 200], ['SHORT', INK, 200]], [['SHORT', INK, 200]], [['LONG-FORM', RED, 360]], [['SHORT', INK, 200], ['SHORT', INK, 200]], [['SHORT', INK, 200]], [['REST', '#b9b3a6', 170]]];
    days.forEach((d, i) => { const y = 190 + i * 112; txt(q, d, 60, y + 58, 36, 600, '#6f6a61', 'left', 4); q.fillStyle = 'rgba(23,22,26,.14)'; q.fillRect(60, y + 96, 640, 2); let x = 200; posts[i].forEach(([s, col, w]) => { q.fillStyle = col; q.beginPath(); q.roundRect(x, y + 14, w, 66, 12); q.fill(); txt(q, s, x + w / 2, y + 59, 30, 600, '#fff', 'center', 4); x += w + 16; }); });
    const lp = paper(760, 1000, '#f4f0e7', 32), l = lp.getContext('2d'); txt(l, 'The plan.', 70, 170, 84, 300, INK, 'left'); l.fillStyle = RED; l.fillRect(70, 205, 70, 4);
    ['Ideas', 'Scripts', 'Hooks', 'Schedule', 'Posting'].forEach((s, i) => { const y = 340 + i * 118; l.strokeStyle = RED; l.lineWidth = 7; l.lineCap = 'round'; l.lineJoin = 'round'; l.beginPath(); l.moveTo(76, y - 22); l.lineTo(96, y); l.lineTo(132, y - 46); l.stroke(); txt(l, s, 170, y, 62, 400, INK, 'left'); });
    const ed = new THREE.MeshStandardMaterial({ color: 0xe9e4d9, roughness: .8 }), pm = c => new THREE.MeshStandardMaterial({ map: ctex(c), roughness: .7, envMapIntensity: .35 });
    const block = sh(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .04), [ed, ed, ed, ed, pm(pg), new THREE.MeshStandardMaterial({ color: 0xc3122d, roughness: .6 })])); G.add(block);
    const pv = new THREE.Group(); pv.position.set(-bw / 2, 0, .027); const cover = sh(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .012), [ed, ed, ed, ed, pm(cov), pm(lp)])); cover.position.x = bw / 2; pv.add(cover); G.add(pv); G.pv = pv; G.bw = bw;
    const Wp = new THREE.Group(); Wp.add(G); Wp.bk = G; add('plan', Wp, { box: V(0, .36, 0), pres: V(0, 2.62, 3.8), lay: V(4.3, .03, 1.62) }); }
  // 6 envelope
  { const G = new THREE.Group(), ew = 1.5, eh = 1.0, c = paper(900, 600, '#dcd6ca', 41), g = c.getContext('2d'); g.strokeStyle = 'rgba(60,52,40,.28)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 600); g.lineTo(450, 250); g.lineTo(900, 600); g.stroke();
    const mat = new THREE.MeshStandardMaterial({ map: ctex(c), roughness: .78, envMapIntensity: .35 }), pl = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: .8, side: THREE.DoubleSide, envMapIntensity: .35 });
    G.add(sh(new THREE.Mesh(new THREE.BoxGeometry(ew, eh, .02), [pl, pl, pl, pl, mat, pl])));
    const fs = new THREE.Shape(); fs.moveTo(-ew / 2, 0); fs.lineTo(ew / 2, 0); fs.lineTo(.06, -.56); fs.quadraticCurveTo(0, -.6, -.06, -.56); fs.closePath(); const fp = new THREE.Group(); fp.position.set(0, eh / 2, .013); const flap = sh(new THREE.Mesh(new THREE.ShapeGeometry(fs), new THREE.MeshStandardMaterial({ color: 0xe4ded2, roughness: .75, side: THREE.DoubleSide, envMapIntensity: .35 }))); fp.add(flap);
    const wax = new THREE.Mesh(new THREE.SphereGeometry(.105, 28, 14), new THREE.MeshStandardMaterial({ color: 0xd0122e, roughness: .22, metalness: .1, envMapIntensity: 1.3 })); wax.scale.z = .22; wax.position.set(0, -.5, .008); fp.add(wax); G.add(fp); G.fp = fp;
    const f = paper(780, 510, IVORY, 43), h = f.getContext('2d'); txt(h, 'Change anything.', 390, 150, 76, 400, INK); h.fillStyle = RED; h.fillRect(360, 186, 60, 3); txt(h, 'As many times', 390, 290, 66, 300, INK); txt(h, 'as you like.', 390, 376, 66, 300, INK);
    G.note = paperItem(1.3, .85, f, paper(780, 510, IVORY, 44)); G.add(G.note); add('env', G, { box: V(0, .2, 0), pres: V(0, 2.08, 1.9), lay: V(-4.75, .03, 2.45) }); }
  // shipping label
  { const c = paper(1100, 700, '#f4f0e6', 51), g = c.getContext('2d'); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(30, 30, 1040, 640); g.lineWidth = 3; g.beginPath(); g.moveTo(30, 232); g.lineTo(1070, 232); g.moveTo(30, 420); g.lineTo(1070, 420); g.stroke();
    txt(g, 'TO:', 70, 170, 56, 500, '#6f6a61', 'left', 6); txt(g, 'YOU', 330, 178, 124, 700, INK, 'left', 6);
    txt(g, 'FROM:', 70, 360, 56, 500, '#6f6a61', 'left', 6); txt(g, 'POWER', 330, 368, 124, 700, INK, 'left', 6); g.fillStyle = INK; markPath(g, 960, 325, 110); g.fillStyle = RED; g.beginPath(); g.arc(960 - 55 + 90.2, 325 - 55 + 90.2, 9.9, 0, 7); g.fill();
    txt(g, 'ARRIVES:', 70, 500, 56, 500, '#6f6a61', 'left', 6); txt(g, '24 HOURS', 420, 512, 96, 700, RED, 'left', 4); txt(g, 'AFTER YOU SEND FOOTAGE', 70, 620, 58, 600, INK, 'left', 2);
    P.label = paperItem(2.2, 1.4, c, paper(550, 350, '#efe9dd', 52)); P.label.visible = false; scene.add(P.label); }
  // depth -> circle of confusion (alpha), rendered small
  cocMat = new THREE.ShaderMaterial({ uniforms: { focus: { value: 5 }, nearR: { value: 1 }, farR: { value: 2 }, safe: { value: .2 } }, side: THREE.DoubleSide, blending: THREE.NoBlending,
    vertexShader: 'varying float vz; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vz = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float focus,nearR,farR,safe; varying float vz; void main(){ float d = vz - focus; float c = clamp((abs(d) - safe) / (d < 0.0 ? nearR : farR), 0.0, 1.0); gl_FragColor = vec4(c, d < 0.0 ? 0.0 : 1.0, clamp(vz / 60.0, 0.0, 1.0), 1.0); }' });
  const r = rng(77); for (let i = 0; i < 46; i++) motes.push({ x: r(), y: r(), z: .25 + r() * .75, p: r() * 6.3, s: .3 + r() * .7 });
}

// ---------- animation ----------
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
function poseItem(it, t) {
  const c = it.c, g = it.g; g.visible = t >= c.vis; if (!g.visible) return 0;
  const qa = it.qPa || it.qP, pa = it.pPa || it.pres; let pos, q, pw = 0;
  if (t < c.l0) { pos = it.box.clone(); q = it.qB.clone(); }
  else if (t < c.l1) { const u = seg(t, c.l0, c.l1), e = back(u, 1.1); pos = it.box.clone().lerp(it.pres, e); pos.y = lerp(it.box.y, it.pres.y, back(Math.min(1, u * 1.25), 1.4)); q = it.qB.clone().slerp(it.qP, eio(u)); pw = eio(u); }
  else if (t < c.a0) { pos = it.pres.clone(); q = it.qP.clone(); pw = 1; }
  else if (t < c.v0) { const u = eio(seg(t, c.a0, Math.max(c.a1, c.a0 + .01))); pos = it.pres.clone().lerp(pa, u); q = it.qP.clone().slerp(qa, u); pw = 1; }
  else if (t < c.v1) { const u = seg(t, c.v0, c.v1), e = eio(u); pos = pa.clone().lerp(it.lay, e); pos.y += it.arc * Math.sin(Math.PI * e) * .6; q = qa.clone().slerp(it.qL, eio(Math.min(1, u * 1.2))); pw = 1 - e; }
  else if (t < c.r0) { pos = it.lay.clone(); q = it.qL.clone(); }
  else if (t < c.r1) { const u = seg(t, c.r0, c.r1), e = eio(u); pos = it.lay.clone().lerp(it.box, e); pos.y += 1.5 * Math.sin(Math.PI * Math.pow(e, .8)); q = it.qL.clone().slerp(it.qBr || it.qB, e); }
  else { pos = it.box.clone(); q = (it.qBr || it.qB).clone(); }
  if (t >= c.l1 && t < c.v0) { pos.y += Math.sin(t * 2.1 + pos.z) * .014; q.multiply(_q.setFromEuler(new THREE.Euler(Math.sin(t * 1.3) * .012, Math.sin(t * 1.7 + 1) * .02, 0))); }
  g.position.copy(pos); g.quaternion.copy(q); return pw;
}
let CAM;
function buildCam() { const c = C, I_ = c.items; CAM = [ // t, position, target, cut, ease of the segment that starts here
  [0, [1.15, 1.66, 1.7], [.07, 1.05, .08], 1, 'lin'], [1.3, [.62, 1.76, 1.8], [.03, 1.05, .04]],
  [1.3, [3.0, .84, 2.5], [1.25, .57, 1.0], 1, 'lin'], [2.6, [2.6, .9, 2.75], [1.1, .57, 1.0]],
  [2.6, [.95, .74, 3.7], [0, .47, 1.1], 1, 'lin'], [3.9, [.5, .7, 3.4], [0, .47, 1.1]],
  [3.9, [1.9, 1.75, 6.4], [0, .7, .5], 1, 'eio'], [5.0, [1.7, 1.95, 6.7], [0, .8, .5], 0, 'eio'], [c.lid2, [.9, 3.4, 7.8], [0, 1.5, .7], 0, 'eio'], [I_.card.v1, [.45, 3.9, 8.0], [0, 1.55, .9], 0, 'lin'], [c.base0, [-.45, 3.9, 8.0], [0, 1.55, .9], 0, 'eio'],
  [c.base1, [0, 5.6, 2.9], [0, 0, .12], 0, 'lin'], [c.flat0, [0, 5.9, 2.7], [0, 0, .12], 0, 'eio'], [c.flat1, [0, 16.2, .75], [0, 0, .45], 0, 'lin'], [c.ret0, [0, 16.6, .75], [0, 0, .45], 0, 'eio'], [c.label0 - .2, [.45, 5.1, 2.9], [.08, 1.05, .12], 0, 'eo'], [c.D, [.3, 4.6, 2.6], [.08, 1.05, .1]]]; }
function camAt(t) {
  let k = 0; for (let i = 0; i < CAM.length; i++) if (CAM[i][0] <= t) k = i;
  const a = CAM[k], b = (CAM[k + 1] && !CAM[k + 1][3]) ? CAM[k + 1] : a, u0 = b[0] > a[0] ? seg(t, a[0], b[0]) : 0, u = a[4] == 'lin' ? u0 : a[4] == 'eo' ? eo(u0) * .7 + u0 * .3 : eio(u0);
  return [a[1].map((v, i) => lerp(v, b[1][i], u)), a[2].map((v, i) => lerp(v, b[2][i], u))];
}
function update(t) {
  const c = C, it = c.items;
  // --- lid ---
  const lid = P.lid, layL = V(-4.55, 0, -1.45); let lp = V(0, HB, 0), lrz = 0;
  if (t >= c.lid0 && t < c.lid1) { const u = seg(t, c.lid0, c.lid1); lp.y = HB + 1.5 * (.1 * ss(0, .5, u) + .9 * eio((u - .3) / .7)); lrz = Math.sin(u * 9) * .012 * (1 - u); }
  else if (t >= c.lid1 && t < c.lid2) { const u = eio(seg(t, c.lid1, c.lid2)); lp = V(0, HB + 1.5, 0).lerp(layL, u); lp.y = lerp(HB + 1.5, 0, u * u) + Math.sin(Math.PI * u) * .25; lrz = Math.sin(Math.PI * u) * .1; }
  else if (t >= c.lid2 && t < c.lidR0) lp = layL;
  else if (t >= c.lidR0 && t < c.lidR1) { const u = seg(t, c.lidR0, c.lidR1), a = eio(seg(u, 0, .62)), d = seg(u, .55, 1); lp = layL.clone().lerp(V(0, HB + 1.1, 0), a); lp.y = lerp(0, HB + 1.1, Math.sqrt(a)) - 1.1 * (1 - Math.pow(1 - d, 2.6)) * (a >= 1 ? 1 : 0); if (a < 1) lp.y += Math.sin(Math.PI * a) * .3; lrz = -Math.sin(Math.PI * a) * .08; }
  { const closed = (t < c.lid0 ? 1 : 0) + ss(c.lidR1 - .25, c.lidR1, t); lp.x += .007 * closed; lid.rotation.set(0, .0045 * closed, lrz); } lid.position.copy(lp); P.lidM.position.set(lp.x, -lp.y, lp.z); P.lidM.scale.y = -1; P.lidM.rotation.set(0, lid.rotation.y, -lrz); P.sealTM.position.set(lp.x, -lp.y, lp.z + BD / 2 + .013);
  // --- seal ---
  const tu = seg(t, c.tear0, c.tear1); P.bridge.scale.x = Math.max(.0001, 1 - eio(tu)); P.bridge.visible = tu < 1; 
  // --- tissue ---
  const open = eio(seg(t, c.tissue0, c.tissue1)) * (1 - eio(seg(t, c.tissueR0, c.tissueR1)));
  for (const m of P.tissue) { const s = m.userData.sgn, p = m.geometry.attributes.position, Lg = 1.4, n = 18, nz = 8, xs = [], ys = []; let x = 0, y = 0;
    for (let i = 0; i <= n; i++) { const sg = i / n, phi = open * Math.PI * (.5 + .5 * ss(0, .3, sg) + .44 * ss(.3, .85, sg)); if (i) { x += Math.cos(phi) * Lg / n; y += Math.sin(phi) * Lg / n; } xs.push(x); ys.push(y); }
    for (let j = 0; j <= nz; j++) { const z = lerp(.99, -.99, j / nz); for (let i = 0; i <= n; i++) { const sg = i / n, rip = (Math.sin(z * 4.2 + i * .7 + s) * .016 * sg + Math.sin(z * 9.1 + i * 1.9 + s * 2) * .005) * (.35 + .65 * open); p.setXYZ(j * (n + 1) + i, -s * (1.39 - xs[i]), .905 + ys[i] + rip, z); } }
    p.needsUpdate = true; m.geometry.computeVertexNormals(); m.visible = t < c.lidR1; }
  // --- items ---
  let pw = 0, focusItem = null;
  { const k = I.card, cu = k.c, fl = eio(seg(t, cu.a0, cu.a1)); k.qPa = Q(.27, Math.PI, 0); k.qL = Q(-Math.PI / 2, 0, 0).multiply(Q(0, Math.PI, 0)); k.qBr = k.qL; const w = poseItem(k, t); if (w > pw) { pw = w; focusItem = k; }
    k.g.bend(.05 * Math.sin(Math.PI * seg(t, cu.l0, cu.l1 + .3)) - .07 * Math.sin(Math.PI * fl) + .04 * Math.sin(Math.PI * seg(t, cu.v0, cu.v1))); }
  { const k = I.slab, cu = k.c; k.qPa = Q(-1.12, .0, 0); k.pPa = V(0, 2.62, 3.7); { const gk = Math.max(ss(cu.a0, cu.a0 + .3, t) - ss(cu.v1 - .3, cu.v1, t), .9 * ss(cu.l0, cu.l0 + .12, t) * (1 - ss(cu.l1 - .05, cu.l1 + .35, t))); k.g.matT.specularIntensity = 1 - .8 * gk; k.g.gloss.material.opacity = 1 - .8 * gk; k.g.setGlass(t >= cu.l0 && t < cu.v1); k.g.spillK = (t < cu.l0 || t >= cu.r1) ? .25 : 1; } /* tilted flat it would mirror the whole key soft box: keep the picture readable */ const w = poseItem(k, t); if (w > pw) { pw = w; focusItem = k; }
    if (t >= cu.l1 && t < cu.v0) { const sw = Math.sin(Math.PI * seg(t, cu.l1, cu.a0)) * .16 - Math.sin(Math.PI * 2 * seg(t, cu.a0, cu.a1)) * .2; k.g.quaternion.multiply(Q(0, sw, 0)); } }
  for (const n of ['vert', 'hooks', 'plan', 'env']) { const k = I[n]; if (n == 'vert') { const cu = k.c; k.qPa = k.qP; } const w = poseItem(k, t); if (w > pw) { pw = w; focusItem = k; } }
  { const k = I.vert, cu = k.c, gk = .85 * ss(cu.l0, cu.l0 + .12, t) * (1 - ss(cu.l1 - .05, cu.l1 + .3, t)); k.g.matT.specularIntensity = 1 - .7 * gk; k.g.gloss.material.opacity = 1 - .7 * gk; k.g.setGlass(t >= cu.l0 && t < cu.v1); k.g.spillK = (t < cu.l0 || t >= cu.r1) ? .25 : 1; if (t >= cu.l1 && t < cu.v0) k.g.quaternion.multiply(Q(0, .5 * Math.sin(Math.PI * 2 * seg(t, cu.l1, cu.v0)) * (1 - seg(t, cu.l1, cu.v0) * .5), 0)); }
  { const k = I.hooks, cu = k.c, S = k.g.strip, o = eio(seg(t, cu.a0, cu.a1)) * (1 - eio(seg(t, cu.r0 - .15, cu.r0 + .25))), a = lerp(Math.PI * .972, .34, o) + (t > cu.v1 ? -.34 * ss(cu.v1 - .3, cu.v1, t) * o : 0); let cum = 0, x = 0, ext = 0;
    S.piv.forEach((pv, i) => { const r = i == 0 ? 0 : (i % 2 ? -a : a); pv.rotation.y = r; cum += r; ext = x + Math.cos(cum) * S.pw; x = ext; }); S.rotation.y = lerp(0, .17, o) * (t > cu.v1 - .3 ? 1 - ss(cu.v1 - .3, cu.v1, t) : 1); S.position.x = -ext / 2 * o - (1 - o) * S.pw / 2; }
  { const k = I.plan, cu = k.c, B = k.g.bk, o = eio(seg(t, cu.a0, cu.a1)) * (1 - eio(seg(t, cu.r0 - .2, cu.r0 + .2))); B.pv.rotation.y = -o * 3.02 * (t > cu.v0 ? lerp(1, 1.035, ss(cu.v0, cu.v1, t)) : 1); B.position.x = o * B.bw / 2; }
  { const k = I.env, cu = k.c, G = k.g, back_ = 1 - eio(seg(t, cu.r0 - .25, cu.r0 + .15)), fo = eio(seg(t, cu.a0, cu.a0 + .42)) * back_ * (1 - eio(seg(t, cu.v0 + .2, cu.v1))), no = eo(seg(t, cu.a0 + .4, cu.a1)) * back_, side = eio(seg(t, cu.v0, cu.v1)) * back_;
    G.fp.rotation.x = -fo * 2.95; G.note.visible = fo > .5; G.note.position.set(lerp(0, 1.62, side), lerp(.0, .64, no) * (1 - side), lerp(.014, .13, no) * (1 - side) + .016 * side); G.note.bend(.02 * Math.sin(Math.PI * no)); }
  // --- label card ---
  { const u = seg(t, c.label0, c.label1); P.label.visible = t >= c.label0; if (P.label.visible) { const e = eio(u), a = V(1.4, 4.6, 2.6), b = V(.1, TOP + .03, .1); P.label.position.copy(a.lerp(b, e)); P.label.position.y += Math.sin(Math.PI * e) * .2; const s = seg(t, c.label1, c.label1 + .5); P.label.quaternion.copy(Q(-.6, .5, .3).slerp(Q(-Math.PI / 2, 0, 0).multiply(Q(0, 0, .055)), eio(Math.min(1, u * 1.15)))); P.label.bend(.1 * (1 - e) + .035 * Math.sin(Math.PI * Math.min(1, s * 1.2)) * (1 - s)); } }
  // --- video on the glass ---
  const f = Math.round(t * 30);
  return (async () => {
    if (I.slab.g.visible) { const im = await img(`clips/lc/${String(f % 108).padStart(3, '0')}.jpg`); I.slab.g.fx.drawImage(im, 0, 0, 640, 360); I.slab.g.tex.needsUpdate = true; spill(I.slab.g, im, 2.6); }
    if (I.vert.g.visible) { const im = await img(`clips/luke/${String(f % 191).padStart(3, '0')}.jpg`); I.vert.g.fx.drawImage(im, 0, 0, 360, 640); I.vert.g.tex.needsUpdate = true; spill(I.vert.g, im, 1.5); }
    // --- light ---
    const glow = ss(c.lid0 + .25, c.lid1, t) * (1 - ss(c.lidR0 + .5, c.lidR1, t)); L.inner.intensity = glow * 1.2 * (1 + .8 * Math.exp(-Math.pow((t - c.lid1) / .5, 2)));
    L.key.position.x = -1.6 + (t < 3.9 ? Math.sin(t * 1.25 - .6) * 3.2 : Math.sin(t * .21) * .5);
    { const fl = ss(C.flat0, C.flat1, t) * (1 - ss(C.ret0, C.lidR1, t)); P.floor.material.roughness = 1 + 2.6 * fl; } P.floor.material.envMapIntensity = 1 * (1 - .9 * ss(C.flat0, C.flat1, t) * (1 - ss(C.ret0, C.lidR1, t))); { const mb = t < 1.3 ? 2.3 : t < 2.6 ? 1.6 : 1; scene.environmentIntensity = ENVI * mb; L.key.intensity = KEYI * mb; } L.key.intensity *= (1 - .3 * ss(C.flat0, C.flat1, t) * (1 - ss(C.ret0, C.lidR1, t)));
    // --- camera, focus ---
    const [cp, ct] = camAt(t); { const am = t < 3.9 ? .35 : (t >= c.flat0 && t < c.ret0 ? 2.2 : 1); cam.position.set(cp[0] + hn(t, 1) * .016 * am, cp[1] + hn(t, 2) * .013 * am, cp[2] + hn(t, 3) * .012 * am); } cam.up.set(0, 1, 0);
    const tgt = V(...ct); let focusPt = tgt.clone(), coc = { nearR: 1.4, farR: 2.4, safe: .5 };
    if (t < 3.9) { coc = { nearR: .35, farR: .6, safe: .1 }; if (t < 1.3) { const u = ss(.15, 1.0, t); focusPt = V(lerp(-.3, .26, u), 1.05, lerp(.36, .26, u)); coc = { nearR: .26, farR: .5, safe: .06 }; } else if (t < 2.6) focusPt = V(lerp(1.5, 1.1, (t - 1.3) / 1.3), .56, 1.1); }
    else if (t < c.base0) { const boxF = V(0, .9, .6); focusPt = boxF.clone(); if (focusItem) focusPt.lerp(focusItem.g.position, ss(.15, .85, pw)); coc = { nearR: lerp(2.2, 1.0, pw), farR: lerp(3.0, 1.5, pw), safe: lerp(.9, .45, pw) }; tgt.y += pw * .25; tgt.z += pw * .3; }
    else if (t < c.ret0) { focusPt = V(0, .1, .3); coc = { nearR: 4, farR: 6, safe: 2.5 }; }
    else { focusPt = V(.1, TOP, .1); const k = ss(c.lidR1, c.label1, t); coc = { nearR: lerp(4, 1.3, k), farR: lerp(6, 2.2, k), safe: lerp(2.5, .5, k) }; }
    cam.lookAt(tgt); cam.rotateX(hn(t * .9, 4) * .0021); cam.rotateY(hn(t * .9, 5) * .0026); cam.rotateZ(hn(t * .8, 6) * .0016); cam.fov = (t < 3.9 ? 22 : 26) * (1 + .014 * (pw - .5) * (t > 7 && t < c.base0 ? 1 : 0)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cocMat.uniforms.focus.value = -focusPt.clone().applyMatrix4(cam.matrixWorldInverse).z; cocMat.uniforms.nearR.value = coc.nearR; cocMat.uniforms.farR.value = coc.farR; cocMat.uniforms.safe.value = coc.safe;
    return { glow, pw };
  })();
}

function spill(G, im, k) { k *= G.spillK === undefined ? 1 : G.spillK; const a = G.avg; a.drawImage(im, 0, 0, 4, 4); const d = a.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const lin = v => Math.pow(v / 16 / 255, 2.2); G.glow.color.setRGB(lin(r), lin(g), lin(b)); const m = Math.max(G.glow.color.r, G.glow.color.g, G.glow.color.b, .02); G.glow.color.multiplyScalar(1 / m); G.glow.intensity = k * (.35 + 2.2 * m); }
// ---------- overlay type ----------
function proj(v) { const p = v.clone().project(cam); return [(p.x * .5 + .5) * W, (-p.y * .5 + .5) * H]; }
function cap(s, a, y = 950, size = 50, wt = 300, sp = 2.5, line = true, x = W / 2) {
  if (a <= 0.003) return; const g = octx; g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 22; g.shadowOffsetY = 2;
  txt(g, s, x, y + (1 - a) * 10, size, wt, '#f5f2ec', 'center', sp); txt(g, s, x, y + (1 - a) * 10, size, wt, '#f5f2ec', 'center', sp);
  if (line) { g.shadowBlur = 8; g.fillStyle = RED; g.fillRect(x - 28 * a, y - size - 22, 56 * a, 3); } g.restore();
}
const fade = (t, a, b, d = .28) => ss(a, a + d, t) * (1 - ss(b - d, b, t));
function overlay(t, st) {
  const g = octx, c = C, it = c.items;
  // dust motes in the key light
  g.save(); g.globalCompositeOperation = 'lighter'; const dens = t < c.flat0 ? 1 : (t < c.ret0 ? .25 : .7);
  for (const m of motes) { const x = ((m.x + t * .006 * m.s + Math.sin(t * .4 + m.p) * .01) % 1) * W, y = ((m.y + 1 - t * .008 * m.s + Math.sin(t * .5 + m.p * 2) * .008) % 1) * H * .8, r = 1.5 + m.z * m.z * 9, a = (.05 + .12 * (1 - m.z)) * (.6 + .4 * Math.sin(t * 1.1 + m.p * 3)) * dens; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,236,210,${a})`); gr.addColorStop(m.z > .6 ? .6 : .25, `rgba(255,236,210,${a * .55})`); gr.addColorStop(1, 'rgba(255,236,210,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // breath of light as the lid lets go
  const br = Math.exp(-Math.pow((t - (c.lid1 - .1)) / .7, 2)) * .5; if (br > .01) { const [x, y] = proj(V(0, TOP, 0)); const gr = g.createRadialGradient(x, y, 0, x, y, 620); gr.addColorStop(0, `rgba(255,214,170,${br})`); gr.addColorStop(.4, `rgba(255,190,140,${br * .35})`); gr.addColorStop(1, 'rgba(255,190,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  g.restore();
  // type
  cap('Unboxing your next video.', fade(t, .35, 3.75), 1000, 54, 300, 5);
  cap('Your video. Edited.', fade(t, it.slab.l1 - .15, it.slab.a0 + .3), 990);
  cap('And the short. For the scroll.', fade(t, it.vert.l1 - .1, it.vert.v0 + .1), 985);
  cap('Hooks. Up to 30 of them.', fade(t, it.hooks.l1, it.hooks.v0 + .1), 985);
  cap('Strategy, included.', fade(t, it.plan.a0 + .1, it.plan.v0 + .1), 985);
  cap('Unlimited revisions.', fade(t, it.env.l1, it.env.v0 + .1), 985);
  // flat-lay: hairline labels and the title
  const fa = fade(t, c.flat1 - .25, c.ret0 + .1, .35);
  if (fa > .003) {
    const lab = (s, v, i) => { const a = fa * ss(0, .3, t - (c.flat1 - .2) - i * .07), [x, y] = proj(v); g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 14; txt(g, s, x, y + 34, 44, 300, '#f5f2ec', 'center', 1.5); g.shadowBlur = 0; g.fillStyle = 'rgba(245,242,236,.55)'; g.fillRect(x - 22, y - 22, 44, 1.5); g.restore(); };
    lab('Your video', V(3.75, 0, -.14), 0); lab('The short', V(5.65, 0, -.14), 1); lab('From raw footage', V(-4.5, 0, 1.0), 6); lab('The plan', V(4.78, 0, 2.52), 2); lab('30 hooks', V(.25, 0, 2.98), 3); lab('Posted for you', V(0, 0, 1.6), 4); lab('Unlimited revisions', V(-3.95, 0, 3.2), 5);
    const ta = fade(t, c.flatTitle, c.ret0 + .1, .4); g.save(); g.globalAlpha = ta; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 20; txt(g, 'Everything in the box.', W / 2, 150 + (1 - ta) * 8, 58, 500, '#fff', 'center', 1); const a2 = ta * ss(c.flatTitle + .5, c.flatTitle + .9, t); g.globalAlpha = a2; txt(g, 'Nothing left for you to do.', W / 2, 228 + (1 - a2) * 8, 50, 300, '#f5f2ec', 'center', 1); g.restore();
  }
  // end card
  const e = ss(c.end0, c.end1, t); if (e > 0) {
    g.save(); g.globalAlpha = e; const y0 = 250; g.fillStyle = '#fff'; markPath(g, W / 2, y0, 150); g.fillStyle = RED; g.beginPath(); g.arc(W / 2 - 75 + 123, y0 - 75 + 123, 13.5, 0, 7); g.fill();
    const a1 = ss(c.end0 + .1, c.end1 + .05, t), a2 = ss(c.end0 + .2, c.end1 + .15, t), a3 = ss(c.end0 + .3, c.end1 + .25, t); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 24;
    g.globalAlpha = a1; txt(g, 'Order yours.', W / 2, 470 + (1 - a1) * 10, 72, 300, '#f5f2ec', 'center', 3);
    g.globalAlpha = a2; txt(g, 'powerstudios.online', W / 2, 660 + (1 - a2) * 10, 134, 600, '#fff', 'center', -1); g.shadowBlur = 0; g.fillStyle = RED; g.fillRect(W / 2 - 60 * a2, 716, 120 * a2, 4);
    g.globalAlpha = a3; txt(g, 'First edit in 24 hours. Unlimited revisions.', W / 2, 830 + (1 - a3) * 10, 50, 400, '#f5f2ec', 'center', 1.5); g.restore(); }
}
function grain(t, a) { const f = Math.round(t * 30), r = rng(f * 7919 + 13); octx.globalAlpha = a; octx.globalCompositeOperation = 'overlay'; octx.drawImage(grainC, -(r() * 512 | 0), -(r() * 512 | 0)); octx.globalCompositeOperation = 'source-over'; octx.globalAlpha = 1; }

window.boot = async (cues) => {
  C = cues; for (const w of [300, 400, 500, 600, 700]) await document.fonts.load(`${w} 40px Mont`);
  out = cv(W, H); octx = out.getContext('2d'); document.body.appendChild(out); cB = cv(W / 4, H / 4);
  initRenderer(); ENV = await loadEnv(); await loadTex(); build(); buildCam();
  for (let i = 0; i < 6; i++) { const im = await img(`clips/hooks/${i}.jpg`), [c, tex] = I.hooks.g.strip.texs[i], g = c.getContext('2d'); g.fillStyle = '#f1ece2'; g.fillRect(0, 0, 560, 400); g.drawImage(im, 26, 26, 508, 318); txt(g, 'HOOK ' + String(i + 1).padStart(2, '0'), 26, 383, 26, 600, INK, 'left', 4); g.fillStyle = RED; g.beginPath(); g.arc(524, 373, 8, 0, 7); g.fill(); tex.needsUpdate = true; }
  return { ok: 1, gw: GW, trans: TRANS };
};
window.frame = async (i, q) => {
  const T0 = performance.now(), t = i / C.FPS, st = await update(t);
  renderer.setRenderTarget(RT.a); renderer.render(scene, cam);                                         // beauty: linear HDR, 4x MSAA (glass transmission pass inside)
  const bg = scene.background; scene.background = null; renderer.setClearColor(0xffffff, 1); scene.overrideMaterial = cocMat; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(RT.d); renderer.render(scene, cam); renderer.shadowMap.autoUpdate = true; scene.overrideMaterial = null; scene.background = bg;   // depth -> circle of confusion
  POST.quad.material = POST.dof; renderer.setRenderTarget(RT.b); renderer.render(POST.scene, POST.cam);  // bokeh
  POST.quad.material = POST.fin; POST.fin.uniforms.seed.value = (i * 7.31) % 97; renderer.setRenderTarget(null); renderer.render(POST.scene, POST.cam);   // lens + film
  octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.filter = 'none'; octx.drawImage(glc, 0, 0, W, H);
  const e = ss(C.end0 - .1, C.end1, t); if (e > 0) { const a = cB.getContext('2d'); a.globalCompositeOperation = 'copy'; a.filter = 'blur(7px) brightness(.42)'; a.drawImage(out, 0, 0, cB.width, cB.height); a.filter = 'none'; octx.globalAlpha = e; octx.drawImage(cB, 0, 0, W, H); octx.globalAlpha = 1; }
  overlay(t, st);
  const fi = ss(0, .35, t); if (fi < 1) { octx.fillStyle = `rgba(0,0,0,${1 - fi})`; octx.fillRect(0, 0, W, H); }
  const d = out.toDataURL('image/jpeg', q); window.lastMs = performance.now() - T0; window.lastParts = []; return d;
};
