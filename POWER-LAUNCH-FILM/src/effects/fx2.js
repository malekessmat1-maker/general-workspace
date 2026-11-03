// POWER film — WebGL effect layer (Three.js r1xx, local vendor copy). Every frame is a pure function of global time t.
// HyperFrames' three adapter dispatches `hf-seek`; index.html forwards it to renderAt(t).
//  A  0.8 - 18.6   projector lamp + god rays + dust motes (Act 1, key effect #1), screen-blended
//  B  120.6 - 124.4 the unfinished concept dissolves into particles (Act 6, key effect #4), alpha over the desk
//  C  146.35 - 151.6 the real site's sections as depth layers in space (Act 8, key effect #6), opaque
import * as THREE from "three";
import { buildCourt, camAt, smooth as sm } from "./court.js";
// v2 timing (seconds). CFG can be overridden from index.html (window.__POWER_CFG) by src/utilities/build.py.
const CFG = Object.assign({ A0: 0.8, A1: 18.58, LAMP_OFF: 3.25, B0: 116.0, B1: 119.6, DISS: 116.25,
  COURT: [[19.9, 121.0], [131.95, 146.0]], POOL_OFF: [112.0, 120.4], BANKS: [132.0, 132.85, 133.6, 134.25], BALL: [61.2, 65.0],
  LOGO: 141.2, CAM: null }, (typeof window !== "undefined" && window.__POWER_CFG) || {});
const T = CFG;
let R = null;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function loadImage(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }

export async function boot(canvas, W, H, offset = 0) {
  const VERT = H > W * 1.2, P = Math.min(W, H) / 1080;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  const RS = W > 2600 ? 1920 / W : 1; renderer.setPixelRatio(1); renderer.setSize(Math.round(W * RS), Math.round(H * RS), false);   // 4K: WebGL drawn at 1920 wide and CSS-scaled to 3840 (soft, atmospheric layer; DOM type/photos stay native 4K) renderer.outputColorSpace = THREE.SRGBColorSpace;
  // ---------- A: lamp + rays (full-screen shader) + dust (points), orthographic pixel space
  const ortho = new THREE.OrthographicCamera(0, W, H, 0, -1000, 1000);
  const sceneA = new THREE.Scene();
  const rayMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) }, uC: { value: new THREE.Vector2(W * 0.5, H * 0.52) }, uI: { value: 0 }, uHaze: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform float uT; uniform vec2 uRes; uniform vec2 uC; uniform float uI; uniform float uHaze; varying vec2 vUv;
      float h(float n){ return fract(sin(n)*43758.5453); }
      float n1(float x){ float i=floor(x), f=fract(x); return mix(h(i), h(i+1.0), f*f*(3.0-2.0*f)); }
      void main(){ vec2 p = vUv*uRes; vec2 d = p - uC; float r = length(d) / uRes.y; float a = atan(d.y, d.x);
        float rays = 0.55*n1(a*9.0 + uT*0.35) + 0.45*n1(a*23.0 - uT*0.6 + 3.0); rays = pow(rays, 2.2);
        float core = exp(-r*r*900.0)*2.4 + exp(-r*22.0)*0.55;
        float streak = exp(-abs(d.y)/uRes.y*160.0) * exp(-abs(d.x)/uRes.x*3.2) * 0.55;   // anamorphic streak
        float beam = rays * exp(-r*2.6) * 0.65;
        vec3 warm = vec3(1.0, 0.86, 0.66);
        vec3 col = warm * (core + streak + beam) * uI + warm * uHaze * (0.10 + 0.06*rays) * (1.0 - vUv.y*0.6);
        gl_FragColor = vec4(col, clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0)); }`,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, transparent: true,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(W, H), rayMat); quad.position.set(W / 2, H / 2, 0); sceneA.add(quad);
  const ND = 1400, r0 = rng(7), dpos = new Float32Array(ND * 3), dseed = new Float32Array(ND * 4);
  for (let i = 0; i < ND; i++) { dpos[i * 3] = r0() * W; dpos[i * 3 + 1] = r0() * H; dpos[i * 3 + 2] = 0; dseed[i * 4] = r0(); dseed[i * 4 + 1] = r0(); dseed[i * 4 + 2] = r0(); dseed[i * 4 + 3] = r0(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3)); dg.setAttribute("seed", new THREE.BufferAttribute(dseed, 4));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) }, uC: { value: new THREE.Vector2(W * 0.5, H * 0.52) }, uA: { value: 0 }, uP: { value: P } },
    vertexShader: `attribute vec4 seed; uniform float uT; uniform vec2 uRes; uniform vec2 uC; uniform float uP; varying float vB; varying float vZ;
      void main(){ vec3 p = position; float z = seed.x; // depth 0 (far) .. 1 (near)
        p.x += sin(uT*(0.08+seed.y*0.12) + seed.z*6.28)*60.0*uP*(0.4+z) + uT*(6.0+seed.w*10.0)*uP*(z-0.3);
        p.y += cos(uT*(0.07+seed.w*0.1) + seed.y*6.28)*40.0*uP*(0.4+z) + uT*(3.0+seed.z*5.0)*uP;
        p.x = mod(p.x, uRes.x); p.y = mod(p.y, uRes.y);
        float r = length(p.xy - uC)/uRes.y; vB = exp(-r*1.6); vZ = z;
        gl_PointSize = (1.2 + z*z*7.0) * uP; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `uniform float uA; varying float vB; varying float vZ; void main(){ vec2 c = gl_PointCoord-0.5; float d = length(c); if(d>0.5) discard;
      float soft = smoothstep(0.5, 0.0, d) * (vZ > 0.85 ? 0.35 : 1.0); vec3 c = vec3(1.0,0.9,0.75) * soft * (0.25 + 0.9*vB) * uA; gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0)); }`,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, transparent: true,
  });
  const dust = new THREE.Points(dg, dustMat); dust.frustumCulled = false; sceneA.add(dust);

  // ---------- B: concept card particles (sampled from the same PNG the DOM shows)
  const sceneB = new THREE.Scene();
  const img = await loadImage((location.pathname.includes("/renders/") ? "../" : "") + "assets/img/concept-card.png");
  const cv = document.createElement("canvas"); const step = W > 2500 ? 3 : 4; cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, img.width, img.height).data;
  const cardW = (VERT ? 0.86 : 0.60) * W * (CFG.CARD_SCALE || 1.06), cardH = cardW * img.height / img.width, left = W / 2 - cardW / 2, top = H / 2 - cardH / 2;
  const bp = [], bc = [], bs = []; const r1 = rng(11);
  for (let y = 0; y < img.height; y += step) for (let x = 0; x < img.width; x += step) {
    const k = (y * img.width + x) * 4; if (px[k + 3] < 60) continue;
    bp.push(left + x / img.width * cardW, H - (top + y / img.height * cardH), 0); bc.push(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255);
    bs.push(x / img.width, r1(), r1(), r1());
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3)); bg.setAttribute("seed", new THREE.Float32BufferAttribute(bs, 4));
  const partMat = new THREE.ShaderMaterial({
    uniforms: { uU: { value: 0 }, uP: { value: P }, uS: { value: cardW / img.width * step } },
    vertexShader: `attribute vec4 seed; attribute vec3 color; uniform float uU; uniform float uP; uniform float uS; varying vec3 vC; varying float vA;
      void main(){ float delay = seed.x*0.55 + seed.y*0.12; float u = clamp((uU - delay)/0.45, 0.0, 1.0); float e = u*u*(3.0-2.0*u);
        vec3 p = position; float ang = seed.z*6.2831 + p.y*0.004;
        p.x += (90.0 + 260.0*seed.w) * e * uP + sin(ang + e*4.0) * 40.0 * e * uP;
        p.y += (60.0 + 220.0*seed.y) * e * uP + cos(ang*1.3 + e*3.0) * 36.0 * e * uP;
        vC = color * (1.0 + 1.6*e*(1.0-e)) + vec3(0.25,0.08,0.1)*e*(1.0-e); vA = 1.0 - smoothstep(0.35, 1.0, u);
        gl_PointSize = max(1.0, uS * (1.0 - 0.5*e)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC * vA, vA); }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending, premultipliedAlpha: true,
  });
  const parts = new THREE.Points(bg, partMat); parts.frustumCulled = false; sceneB.add(parts);

  // ---------- COURT: the night tennis court world (v2)
  const court = buildCourt(W, H);
  R = { renderer, canvas, W, H, VERT, P, ortho, sceneA, rayMat, dustMat, sceneB, partMat, court, offset };
}

function show(mode) { const c = R.canvas; c.style.visibility = mode ? "visible" : "hidden"; c.style.mixBlendMode = mode === "screen" ? "screen" : "normal"; }

export function renderAt(time) {
  if (!R) return;
  const t = time + R.offset; const { renderer } = R;
  if (t >= T.A0 && t < T.A1) {
    show("normal"); renderer.setClearColor(0x000000, 0); renderer.clear();
    // lamp strikes at 1.15 (flicker), full until the gate opens at 2.8, then only haze + dust over the gate
    let I = 0; if (t < T.LAMP_OFF) { I = smooth(1.12, 1.35, t) * (t < 1.5 ? (Math.floor(t * 24) % 3 === 0 ? 0.4 : 1.0) : 1.0) * (1 - smooth(2.75, T.LAMP_OFF, t)); }
    R.rayMat.uniforms.uT.value = t; R.rayMat.uniforms.uI.value = I * 1.1; R.rayMat.uniforms.uHaze.value = smooth(2.8, 3.6, t) * 0.55 * (1 - smooth(18.2, 18.58, t));
    R.dustMat.uniforms.uT.value = t; R.dustMat.uniforms.uA.value = (t < T.LAMP_OFF ? smooth(1.2, 1.8, t) * 1.0 : 0.42) * (1 - smooth(18.2, 18.58, t));
    renderer.render(R.sceneA, R.ortho); return;
  }
  if (t >= T.B0 && t < T.B1) {
    const courtToo = CFG.COURT.some(([a, b]) => t >= a && t < b);
    show("normal");
    if (courtToo) { renderCourt(t); renderer.autoClear = false; } else { renderer.setClearColor(0x000000, 0); renderer.clear(); }
    R.partMat.uniforms.uU.value = clamp((t - T.DISS) / 3.0, 0, 1) * 1.05 - (t < T.DISS ? 0.0 : 0.0);
    if (t >= T.DISS) renderer.render(R.sceneB, R.ortho);
    renderer.autoClear = true; return;
  }
  const inCourt = CFG.COURT.some(([a, b]) => t >= a && t < b);
  if (inCourt) { show("normal"); renderCourt(t); return; }
  show(null);
}

// ---------- the court controller ----------
const KEYS = [ // [t, camera position, look-at]
  [19.9, [-19, 1.6, 7.8], [0, 0.6, 0]], [42, [-17, 1.5, 6.2], [2, 0.6, -0.5]], [60.6, [-8, 1.1, -7.6], [3, 0.4, 1.5]], [61.4, [-7.5, 0.55, -5.2], [-2.5, 0.1, -0.8]], [65, [-6.2, 0.6, -4.6], [3.0, 0.1, 1.0]],
  [85, [-2.5, 0.75, -5.2], [4, 0.3, 2.5]], [98, [-6, 1.4, 2.5], [2, 0.5, 0]], [121, [-12, 2.4, 4], [0, 0.4, 0]],
  [131.95, [-17.5, 1.3, 1.0], [18, 7.0, 0]], [134.4, [-17.5, 1.4, 1.0], [18, 6.2, 0]], [137.5, [-18.5, 3.4, 1.0], [0, 1.4, 0]], [141, [-16, 6.0, 0.5], [0, 2.4, 0]], [146, [-13, 8.0, 0], [0, 4.0, 0]] ];
function flick(t, t0, seed) { // ignition flicker for a floodlight bank: a few hard on/off frames, then steady
  if (t < t0) return 0; const f = Math.floor((t - t0) * 24); const pat = [1, 0, 1, 1, 0.3, 1, 0, 1]; if (f < pat.length) return pat[(f + seed) % pat.length]; return 1; }
function renderCourt(t) {
  const C = R.court, { renderer } = R; renderer.setClearColor(0x05070a, 1); renderer.clear();
  const [p, l] = camAt(CFG.CAM || KEYS, t);
  // gentle handheld breathing on the camera (seeded sines, not random)
  const br = 0.035; C.cam.position.set(p[0] + Math.sin(t * 0.7) * br, p[1] + Math.sin(t * 0.9 + 1) * br * 0.6, p[2] + Math.sin(t * 0.5 + 2) * br);
  C.cam.lookAt(l[0], l[1], l[2]);
  const fadeIn = sm(CFG.COURT[0][0], CFG.COURT[0][0] + 2.2, t);
  // the pool of light shrinks to nothing in Act 6
  const poolK = 1 - sm(CFG.POOL_OFF[0], CFG.POOL_OFF[1], t);
  const powered = t >= CFG.BANKS[0];
  const early = 1 + 1.3 * (1 - sm(36, 42, t));   // Act 2: the pool reads a little stronger so the world registers between flashes
  C.pool.intensity = powered ? 0 : 420 * poolK * fadeIn * early; C.pool.visible = C.pool.intensity > 0.01;   // (perf) unlit lights are removed from the shaders
  C.pool.angle = (0.18 + 0.26 * poolK) * (1 + 0.25 * (early - 1));
  C.moon.intensity = 0.45 * fadeIn * (powered ? 0.4 : 0.5 + 0.5 * poolK); C.amb.intensity = 0.32 * fadeIn * (powered ? 1 : 0.4 + 0.6 * poolK);
  let lit = 0;
  C.banks.forEach((b, i) => { const k = flick(t, CFG.BANKS[i], i * 3); lit += k;
    b.lampMat.color.setRGB(0.08 + 9 * k, 0.08 + 8.6 * k, 0.08 + 7.8 * k); b.spot.intensity = 260 * k; b.spot.visible = powered; b.glow.material.opacity = 1.0 * k; b.glow.scale.setScalar(13 + 3 * k * (1 + 0.04 * Math.sin(t * 50 + i))); b.coneMat.uniforms.uI.value = k; b.coneMat.uniforms.uT.value = t; });
  // light pours into the centre before the logo: everything blooms toward white
  const pour = sm(CFG.LOGO - 1.6, CFG.LOGO + 0.2, t);
  C.mistMat.uniforms.uT.value = t; C.mistMat.uniforms.uI.value = (powered ? 0.16 + 2.5 * pour : 0.9 * (0.55 + 0.45 * poolK)) * fadeIn;
  C.mistMat.uniforms.uC.value.setRGB(powered ? 1.0 : 0.56, powered ? 0.92 : 0.64, powered ? 0.82 : 0.74);
  C.dustMat.uniforms.uT.value = t; C.dustMat.uniforms.uI.value = (0.35 + 0.8 * (lit / 4)) * fadeIn;
  C.scene.fog.density = 0.028 + 0.02 * pour;
  // the ball rolls across the dark court in Act 3 (the only moving object)
  const [b0, b1] = CFG.BALL; C.ball.visible = t > b0 && t < b1;
  if (C.ball.visible) { const u = (t - b0) / (b1 - b0); const e = 1 - Math.pow(1 - u, 2.2); const x = -6.5 + 10.5 * e, z = -2.2 + 3.6 * e;
    C.ball.position.set(x, 0.067, z); C.ball.rotation.z = -e * 9 * Math.PI / (2 * Math.PI * 0.067) * 0.05; C.ball.rotation.x = e * 30; C.ballLight.position.set(x, 0.4, z); C.ballLight.intensity = 0.35; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0 + 3.0 * pour;
  renderer.render(C.scene, C.cam); renderer.toneMapping = THREE.NoToneMapping;
}
