// POWER film — WebGL effect layer (Three.js r1xx, local vendor copy). Every frame is a pure function of global time t.
// HyperFrames' three adapter dispatches `hf-seek`; index.html forwards it to renderAt(t).
//  A  0.8 - 18.6   projector lamp + god rays + dust motes (Act 1, key effect #1), screen-blended
//  B  120.6 - 124.4 the unfinished concept dissolves into particles (Act 6, key effect #4), alpha over the desk
//  C  146.35 - 151.6 the real site's sections as depth layers in space (Act 8, key effect #6), opaque
import * as THREE from "three";
const T = { A0: 0.8, A1: 18.58, LAMP_OFF: 3.25, B0: 120.6, B1: 124.4, DISS: 120.85, C0: 146.35, C1: 151.6 };
let R = null;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function loadImage(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }

export async function boot(canvas, W, H, offset = 0) {
  const VERT = H > W * 1.2, P = Math.min(W, H) / 1080;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace;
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
  const img = await loadImage("assets/img/concept-card.png");
  const cv = document.createElement("canvas"); const step = W > 2500 ? 3 : 4; cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, img.width, img.height).data;
  const cardW = (VERT ? 0.86 : 0.60) * W * 1.06, cardH = cardW * img.height / img.width, left = W / 2 - cardW / 2, top = H / 2 - cardH / 2;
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

  // ---------- C: depth layers of the real site, perspective, fog, mirrored floor
  const sceneC = new THREE.Scene(); sceneC.background = new THREE.Color(0x0b0b0d); sceneC.fog = new THREE.Fog(0x0b0b0d, 9, 24);
  const camC = new THREE.PerspectiveCamera(35, W / H, 0.05, 100);
  const loader = new THREE.TextureLoader();
  const files = [["hero-viewport-1920", 0, 0, 0], ["section-work-viewport-1920", -5.3, 0.7, -3.2], ["section-services-viewport-1920", 4.9, -0.5, -2.6],
    ["section-how-it-works-viewport-1920", -1.6, -0.3, -7.2], ["section-boost-viewport-1920", 3.4, 1.1, -8.4], ["section-portal-viewport-1920", -6.4, -0.9, -9.4], ["section-pricing-viewport-1920", 7.6, 0.2, -10.5]];
  const panels = [];
  const FLOOR = -1.95;
  await Promise.all(files.map(async ([f, x, y, z], i) => {
    const tex = await loader.loadAsync(`assets/website/screens/${f}.png`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: i === 0 ? 1 : 0 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.25), m); mesh.position.set(x, y, z); mesh.rotation.y = -x * 0.035; sceneC.add(mesh);
    const mm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0 });
    const mir = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.25), mm); mir.scale.y = -1; mir.position.set(x, 2 * FLOOR - y, z); mir.rotation.y = mesh.rotation.y; sceneC.add(mir);
    panels.push({ mesh, mir, i });
  }));
  // a dark glossy floor that fades the mirror images
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: {},
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: "varying vec3 vW; void main(){ gl_FragColor = vec4(0.043,0.043,0.051, 0.72); }" }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR - 0.001; floor.renderOrder = 1; sceneC.add(floor);
  panels.forEach((p) => { p.mir.renderOrder = 0; p.mesh.renderOrder = 2; });
  R = { renderer, canvas, W, H, VERT, P, ortho, sceneA, rayMat, dustMat, sceneB, partMat, sceneC, camC, panels, offset };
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
    show("normal"); renderer.setClearColor(0x000000, 0); renderer.clear();
    R.partMat.uniforms.uU.value = clamp((t - T.DISS) / 3.0, 0, 1) * 1.05 - (t < T.DISS ? 0.0 : 0.0);
    if (t < T.DISS) { renderer.setClearColor(0x000000, 0); renderer.clear(); return; }
    renderer.render(R.sceneB, R.ortho); return;
  }
  if (t >= T.C0 && t < T.C1) {
    show("normal"); renderer.setClearColor(0x0b0b0d, 1); renderer.clear();
    const u = clamp((t - T.C0) / (T.C1 - T.C0)); const e = easeInOut(clamp((t - T.C0 - 0.15) / 4.6));
    const z0 = 3.57, cam = R.camC;
    cam.position.set(2.3 * e, 0.55 * e, z0 + (10.2 - z0) * e);
    const look = new THREE.Vector3(0.7 * e, -0.15 * e, -4.0 * e); cam.lookAt(look);
    R.panels.forEach(({ mesh, mir, i }) => {
      const a = i === 0 ? 1 : smooth(0.25 + i * 0.07, 0.55 + i * 0.07, u * 1.6);
      mesh.material.opacity = a * (1 - smooth(0.93, 1.0, u)); mir.material.opacity = a * 0.22 * smooth(0.1, 0.4, u) * (1 - smooth(0.93, 1.0, u));
    });
    renderer.render(R.sceneC, cam); return;
  }
  show(null);
}
