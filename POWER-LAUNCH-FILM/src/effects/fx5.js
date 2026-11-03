// POWER v5 — the WebGL camera layer (Three.js r170, software GL friendly). Pure function of time, driven by hf-seek; every cue comes from
// window.__POWER_CFG.V5 (generated from src/v5/plan.json). Shots:
//   OPEN   0 .. title   founders' photos as floating panels in a dark volumetric space; one continuous camera flies panel to panel
//                       (slow dolly on the slow intro, whips on the beat in the montage, 4-sub-frame motion blur on fast moves)
//   TYPE   q .. shatter  extruded Geist 3D type (key + red rim light) slamming in on the spoken words; EMPIRES shatters into particles
//                       that fly out and converge into the LOW POWER grid
//   POWER  a3           3D electric arcs, shockwave ring, red light wave through the void, extruded POWER on the stressed word
//   LOGO   a78          the extruded P-mark (white gloss, red emissive dot that lands last), light sweep, anamorphic flare, reflection
import * as THREE from "three";
const C = (typeof window !== "undefined" && window.__POWER_CFG && window.__POWER_CFG.V5) || null;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3), eIn = (x) => Math.pow(clamp(x), 3), eIO = (x) => (x = clamp(x), x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, u) => a + (b - a) * u;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
let R = null;

// ---------------------------------------------------------------- 3D type from the glyph JSON (assets/fonts3d/geist-800.json)
function textShapes(font, str, size) {
  const sc = size / font.unitsPerEm; let x = 0; const shapes = [];
  for (const ch of str) {
    const g = font.glyphs[ch] || font.glyphs[" "]; if (!g) continue;
    const sp = new THREE.ShapePath();
    for (const c of g.cmds) {
      if (c[0] === "M") sp.moveTo(x + c[1] * sc, c[2] * sc);
      else if (c[0] === "L") sp.lineTo(x + c[1] * sc, c[2] * sc);
      else if (c[0] === "Q") sp.quadraticCurveTo(x + c[1] * sc, c[2] * sc, x + c[3] * sc, c[4] * sc);
      else if (c[0] === "C") sp.bezierCurveTo(x + c[1] * sc, c[2] * sc, x + c[3] * sc, c[4] * sc, x + c[5] * sc, c[6] * sc);
    }
    shapes.push(...sp.toShapes(false)); x += g.adv * sc - size * 0.04;   // tight tracking (-0.04 em) like the brand headlines
  }
  return { shapes, width: x };
}
function word3D(font, str, size, mat, depth = 0.22) {
  const { shapes, width } = textShapes(font, str, size);
  const geo = new THREE.ExtrudeGeometry(shapes, { depth: size * depth, bevelEnabled: true, bevelThickness: size * 0.03, bevelSize: size * 0.018, bevelSegments: 2, curveSegments: 5 });
  geo.computeBoundingBox(); const bb = geo.boundingBox; geo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -size * depth / 2);
  const m = new THREE.Mesh(geo, mat); m.userData.w = width; return m;
}
// ---------------------------------------------------------------- the P-mark (from the site's SVG path, 100x100 units)
function pMark(matBody) {
  const s = new THREE.Shape(); const r = 30;
  s.moveTo(30, 0); s.lineTo(70, 0); s.absarc(70, 30, r, -Math.PI / 2, 0, false); s.lineTo(100, 70); s.absarc(70, 70, r, 0, Math.PI / 2, false);
  s.lineTo(30, 100); s.absarc(30, 70, r, Math.PI / 2, Math.PI, false); s.lineTo(0, 30); s.absarc(30, 30, r, Math.PI, Math.PI * 1.5, false);
  const h = new THREE.Path();   // the P counter: M34 22 L30 80 H40 L47 60 H58 c12 0 20-8 20-19 s-8-19-20-19 H34 Z
  h.moveTo(34, 22); h.lineTo(30, 80); h.lineTo(40, 80); h.lineTo(47, 60); h.lineTo(58, 60); h.bezierCurveTo(70, 60, 78, 52, 78, 41); h.bezierCurveTo(78, 30, 70, 22, 58, 22); h.lineTo(34, 22);
  s.holes.push(h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 14, bevelEnabled: true, bevelThickness: 3, bevelSize: 2.2, bevelSegments: 4, curveSegments: 24 });
  geo.translate(-50, -50, -7); geo.scale(0.01, 0.01, 0.01);
  const m = new THREE.Mesh(geo, matBody); m.rotation.x = Math.PI;   // SVG y-down -> y-up by a rotation (keeps the winding / normals)
  const g = new THREE.Group(); g.add(m); return g;
}
function glowTex(r, g, b, hard = 0.0) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.25 + hard * 0.4, `rgba(${r},${g},${b},${0.45 + hard * 0.3})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function beamTex() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 256; const x = c.getContext("2d");
  const g1 = x.createLinearGradient(0, 0, 64, 0); g1.addColorStop(0, "rgba(255,240,225,0)"); g1.addColorStop(0.5, "rgba(255,240,225,1)"); g1.addColorStop(1, "rgba(255,240,225,0)");
  x.fillStyle = g1; x.fillRect(0, 0, 64, 256); x.globalCompositeOperation = "destination-in";
  const g2 = x.createLinearGradient(0, 0, 0, 256); g2.addColorStop(0, "rgba(0,0,0,1)"); g2.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g2; x.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// archival panel material: partial desaturation + warm tint + edge falloff + manual fog
const PANEL_VS = `varying vec2 vUv; varying float vDepth; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`;
const PANEL_FS = `uniform sampler2D map; uniform float opacity; uniform float fogD; uniform float sat; varying vec2 vUv; varying float vDepth;
void main(){ vec3 c = texture2D(map, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); vec3 g = mix(vec3(l), c, sat) * vec3(1.06,0.97,0.86);
  g = (g - 0.5) * 1.12 + 0.48; vec2 e = min(vUv, 1.0 - vUv); float edge = smoothstep(0.0, 0.035, min(e.x, e.y));
  float fog = exp(-fogD * max(0.0, vDepth - 2.0) * 0.18); vec3 o = pow(clamp(g, 0.0, 1.0), vec3(1.0 / 2.2)) * fog; gl_FragColor = vec4(o * edge, opacity * edge); }`;

export async function boot(canvas, W, H) {
  if (!C) return;
  const RS = Math.min(1, C.internalW / W);                  // 3D layer internal resolution (upscaled by the canvas)
  const iw = Math.round(W * RS), ih = Math.round(H * RS);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(iw, ih, false); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.autoClear = false;
  const VERT = H > W, aspect = W / H;
  const cam = new THREE.PerspectiveCamera(VERT ? 52 : 34, aspect, 0.05, 200);
  // motion-blur accumulation + final pass (chromatic aberration on hits)
  const rtA = new THREE.WebGLRenderTarget(iw, ih, { type: THREE.HalfFloatType }), rtB = new THREE.WebGLRenderTarget(iw, ih, { type: THREE.HalfFloatType });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const accMat = new THREE.ShaderMaterial({ uniforms: { tex: { value: null }, w: { value: 1 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tex; uniform float w; varying vec2 v; void main(){ gl_FragColor = texture2D(tex, v) * w; }`, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false });   // v6.1: premultiplied accumulate (no alpha double-multiply -> the motion-blurred frames keep full brightness)
  const finMat = new THREE.ShaderMaterial({ uniforms: { tex: { value: null }, ca: { value: 0 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tex; uniform float ca; varying vec2 v; void main(){ vec2 d = (v - 0.5) * ca; vec4 c = texture2D(tex, v); float r = texture2D(tex, v + d).r; float b = texture2D(tex, v - d).b; gl_FragColor = vec4(r, c.g, b, c.a); }`,
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), accMat); const qScene = new THREE.Scene(); qScene.add(quad);
  // ---------------- OPEN: panels in a volumetric void
  const S1 = new THREE.Scene(); const loader = new THREE.TextureLoader();
  const loadTex = (u) => new Promise((res) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; res(t); }, undefined, () => res(null)));
  const panels = [];
  const texs = await Promise.all(C.panels.map((p) => loadTex(p.src)));
  C.panels.forEach((p, i) => {
    const t = texs[i]; if (!t) return; const a = t.image.width / t.image.height; const hgt = 1.0, wid = hgt * a;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, hgt), new THREE.ShaderMaterial({ uniforms: { map: { value: t }, opacity: { value: 1 }, fogD: { value: 0.9 }, sat: { value: p.sat } },
      vertexShader: PANEL_VS, fragmentShader: PANEL_FS, transparent: true, depthWrite: true }));
    m.position.set(p.pos[0], p.pos[1], p.pos[2]); m.rotation.y = p.rot; S1.add(m); panels.push({ m, p, wid, hgt });
  });
  // v6: the crash panel at the end of the corridor (camera flies through it into the question)
  let crash = null; if (panels.length) { const cp = panels[panels.length - 1]; crash = new THREE.Mesh(cp.m.geometry, cp.m.material.clone()); crash.scale.setScalar(1.7);
    crash.position.set(0, 0, Math.min(...panels.map((q) => q.p.pos[2])) - 3.5); crash.visible = false; S1.add(crash); }
  // volumetric light shafts (additive tapered beams) + dust
  const bt = beamTex(); const beams = [];
  const rb = rng(77);
  for (let k = 0; k < 9; k++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 14), new THREE.MeshBasicMaterial({ map: bt, color: k % 4 === 0 ? 0xff5a6e : 0xfff0e2, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    b.position.set((rb() - 0.5) * 9, 4.5, -rb() * C.depth); b.rotation.set(0, rb() * Math.PI, -0.25 + rb() * 0.5); S1.add(b); beams.push(b);
  }
  const ND = 1400, dp = new Float32Array(ND * 3); const rd = rng(9);
  for (let i = 0; i < ND; i++) { dp[i * 3] = (rd() - 0.5) * 10; dp[i * 3 + 1] = (rd() - 0.5) * 6; dp[i * 3 + 2] = 4 - rd() * (C.depth + 8); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: glowTex(255, 236, 215), size: 0.035, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })); S1.add(dust);
  // ---------------- TYPE
  const font = await (await fetch(C.font)).json();
  const S2 = new THREE.Scene();
  const matW = new THREE.MeshStandardMaterial({ color: 0xf2f0ec, roughness: 0.32, metalness: 0.25 }), matR = new THREE.MeshStandardMaterial({ color: 0xe31737, roughness: 0.3, metalness: 0.2, emissive: 0x3a0008 });
  const key = new THREE.DirectionalLight(0xfff4ec, 2.6); key.position.set(2.5, 3, 6); const rim = new THREE.DirectionalLight(0xff2a47, 4.0); rim.position.set(-4, 1.5, -5);
  const rim2 = new THREE.DirectionalLight(0xff2a47, 2.2); rim2.position.set(4, -1, -4); const amb = new THREE.AmbientLight(0x404048, 0.35);
  S2.add(key, rim, rim2, amb);
  const TS = VERT ? 0.5 : 0.68;     // type size (world units) at the type plane (z = 0, camera at ~8)
  const qWords = C.q.map(([w], i) => word3D(font, w, TS * (VERT ? 0.9 : 1), w.endsWith("?") ? matR : matW));
  // layout: two lines (WHAT DO THEY ALL / HAVE IN COMMON?) — vertical: three lines
  const lines = VERT ? [[0, 1], [2, 3], [4, 5], [6]] : [[0, 1, 2, 3], [4, 5, 6]]; const gap = TS * 0.32;
  lines.forEach((ln, li) => { const tot = ln.reduce((a, k) => a + qWords[k].userData.w, 0) + gap * (ln.length - 1); let x = -tot / 2;
    ln.forEach((k) => { const m = qWords[k]; m.position.set(x + m.userData.w / 2, ((lines.length - 1) / 2 - li) * TS * 1.15, 0); m.userData.home = m.position.clone(); x += m.userData.w + gap; S2.add(m); }); });
  const tWords = [["ATTENTION", matR], ["BUILT", matW], ["EMPIRES.", matW]].map(([w, mt]) => { const mm = mt.clone(); mm.transparent = true; return word3D(font, w, TS * (VERT ? 1.0 : 1.35), mm); });
  tWords.forEach((m, i) => { m.position.set(0, (1 - i) * TS * (VERT ? 1.3 : 1.5), 0); m.userData.home = m.position.clone(); S2.add(m); });
  // EMPIRES -> particles: sample the extruded geometry's vertices (dense) + jitter; target = a receding 4x3 grid of screen outlines
  const eg = tWords[2].geometry; const ev = eg.attributes.position; const NP = 4200; const pp = new Float32Array(NP * 3), p0 = new Float32Array(NP * 3), p1 = new Float32Array(NP * 3), pv = new Float32Array(NP * 3);
  const rp = rng(1234);
  for (let i = 0; i < NP; i++) {
    const j = Math.floor(rp() * ev.count); p0[i * 3] = ev.getX(j) + tWords[2].position.x + (rp() - 0.5) * 0.02; p0[i * 3 + 1] = ev.getY(j) + tWords[2].position.y + (rp() - 0.5) * 0.02; p0[i * 3 + 2] = ev.getZ(j);
    pv[i * 3] = (rp() - 0.5) * 6; pv[i * 3 + 1] = (rp() - 0.3) * 5; pv[i * 3 + 2] = (rp() - 0.2) * 6;
    const cols = VERT ? 2 : 4, rows = VERT ? 6 : 3, k = i % (cols * rows), c = k % cols, rr = Math.floor(k / cols); const per = rp() * 4, sw = VERT ? 1.5 : 1.85, sh = sw * 9 / 16;
    let ex, ey; if (per < 1) { ex = (per - 0.5) * sw; ey = sh / 2; } else if (per < 2) { ex = (per - 1.5) * sw; ey = -sh / 2; } else if (per < 3) { ex = -sw / 2; ey = (per - 2.5) * sh; } else { ex = sw / 2; ey = (per - 3.5) * sh; }
    p1[i * 3] = (c - (cols - 1) / 2) * (sw + 0.2) + ex; p1[i * 3 + 1] = (rr - (rows - 1) / 2) * (sh + 0.2) * -1 + ey; p1[i * 3 + 2] = -2 - rr * 0.9;
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex(255, 70, 90, 0.3), size: 0.05, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); S2.add(sparks);
  // ---------------- POWER ON
  const S3 = new THREE.Scene(); S3.add(key.clone(), rim.clone(), rim2.clone(), amb.clone());
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff2440 })); S3.add(dot);
  const dotGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 40, 70), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); S3.add(dotGlow);
  const NA = 16, SEG = 12; const arcGeo = []; const arcLines = [];
  for (let k = 0; k < NA; k++) for (const [col, op] of [[0xffe9ec, 0.95], [0xe31737, 0.6]]) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); S3.add(l); arcLines.push(l); arcGeo.push(g);
  }
  const arcGlowM = new THREE.PointsMaterial({ map: glowTex(255, 60, 85), size: 0.22, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const agp = new Float32Array(NA * (SEG + 1) * 3); const agg = new THREE.BufferGeometry(); agg.setAttribute("position", new THREE.BufferAttribute(agp, 3)); const arcGlow = new THREE.Points(agg, arcGlowM); S3.add(arcGlow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 128), new THREE.MeshBasicMaterial({ color: 0xffd0d8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); S3.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.0, 128), new THREE.MeshBasicMaterial({ color: 0xe31737, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); S3.add(ring2);
  const wave = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ map: glowTex(227, 23, 55, 0.0), color: 0xe31737, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide })); S3.add(wave);
  const powerW = word3D(font, "POWER", VERT ? 0.72 : 1.3, matW, 0.3); S3.add(powerW);
  // ---------------- LOGO
  const S4 = new THREE.Scene();
  const matP = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ef, roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 });
  const logo = pMark(matP); const logoG = new THREE.Group(); logoG.add(logo);
  const ldot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 32, 20), new THREE.MeshStandardMaterial({ color: 0xe31737, emissive: 0xe31737, emissiveIntensity: 1.6, roughness: 0.3 }));
  logoG.add(ldot); const lglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(227, 23, 55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); logoG.add(lglow);
  const mirror = logoG.clone(true); mirror.scale.y = -1; mirror.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.12; } });
  mirror.visible = false; S4.add(logoG);
  // v6: thousands of red particles converge into the mark
  const LP = (C.logoParticles && C.logoParticles.n) || 0; let lpts = null, lp0 = null, lp1 = null;
  if (LP) { const lm = logo.children[0]; const gv = lm.geometry.attributes.position; lp0 = new Float32Array(LP * 3); lp1 = new Float32Array(LP * 3); const rr = rng(4242);
    for (let i = 0; i < LP; i++) { const j = Math.floor(rr() * gv.count); lp1[i * 3] = gv.getX(j); lp1[i * 3 + 1] = -gv.getY(j); lp1[i * 3 + 2] = -gv.getZ(j);
      const th = rr() * Math.PI * 2, ph = Math.acos(2 * rr() - 1), rad = 3.5 + rr() * 6.0; lp0[i * 3] = rad * Math.sin(ph) * Math.cos(th); lp0[i * 3 + 1] = rad * Math.sin(ph) * Math.sin(th); lp0[i * 3 + 2] = rad * Math.cos(ph) * 0.6; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LP * 3), 3));
    lpts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(255, 90, 110, 0.45), size: 0.11, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); logoG.add(lpts); }
  const dring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.0, 96), new THREE.MeshBasicMaterial({ color: 0xff3b55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); logoG.add(dring);
  const lk = new THREE.DirectionalLight(0xffffff, 3.4); lk.position.set(1, 2, 4); const lr = new THREE.DirectionalLight(0xff2a47, 3.2); lr.position.set(-3, 1, -3);
  const sweep = new THREE.PointLight(0xffffff, 0, 6, 1.6); S4.add(lk, lr, sweep, new THREE.AmbientLight(0x303036, 0.5));
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 120, 140, 0.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); S4.add(flare);
  const flare2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 230, 235, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); S4.add(flare2);
  R = { lpts, lp0, lp1, LP, dring, logoBody: null, crash, renderer, canvas, cam, rtA, rtB, quad, qScene, quadCam, accMat, finMat, S1, panels, beams, dust, S2, qWords, tWords, sparks, pp, p0, p1, pv, NP, S3, dot, dotGlow, arcLines, arcGeo, agp, agg, arcGlow, ring, ring2, wave, powerW,
       S4, logoG, mirror, ldot, lglow, sweep, flare, flare2, W, H, VERT, iw, ih };
}

// ---------------------------------------------------------------- camera for the OPEN fly-through
function openCam(t, cam) {
  const K = C.camKeys; let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++;
  const a = K[i], b = K[i + 1]; const u = clamp((t - a.t) / Math.max(1e-3, b.t - a.t)); const e = b.whip ? eIO(u) : (b.ease === "out" ? eOut(u) : u);
  const P = [0, 1, 2].map((k) => lerp(a.p[k], b.p[k], e)), L = [0, 1, 2].map((k) => lerp(a.l[k], b.l[k], e));
  cam.position.set(P[0], P[1], P[2]); cam.lookAt(L[0], L[1], L[2]); cam.rotateZ(lerp(a.roll || 0, b.roll || 0, e));
  return b.whip ? Math.sin(Math.PI * u) : 0;     // speed proxy for motion blur
}
function shake(t) { let s = 0; for (const [t0, amp, d] of C.shakes) { const u = (t - t0) / d; if (u >= 0 && u < 1) s += amp * (1 - u) * (1 - u); } return s; }
function drawScene(scene, t, setCam) { const { renderer, cam } = R; setCam(t); renderer.render(scene, cam); }
function drawPasses(passes, t) { passes.forEach(([sc, sc2], i) => { if (i) R.renderer.clearDepth(); drawScene(sc, t, sc2); }); }
function compose(scene, t, setCam, blur, ca = 0, extra = null) {
  const { renderer, rtA, quad, qScene, quadCam, accMat, finMat } = R;
  const passes = [[scene, setCam]].concat(extra || []);
  const K = blur > 0.25 ? 6 : 1; const sh = 0.5 / 24;
  renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 0); renderer.clear();
  if (K === 1) { drawPasses(passes, t); }
  else {
    const rt = R.rtB;
    for (let k = 0; k < K; k++) {
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); drawPasses(passes, t - sh * (k / (K - 1)));
      renderer.setRenderTarget(rtA); quad.material = accMat; accMat.uniforms.tex.value = rt.texture; accMat.uniforms.w.value = 1 / K; renderer.render(qScene, quadCam);
    }
  }
  renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0); renderer.clear();
  quad.material = finMat; finMat.uniforms.tex.value = rtA.texture; finMat.uniforms.ca.value = ca; renderer.render(qScene, quadCam);
}
export function renderAt(t) {
  if (!R || !C) return; const { canvas } = R;
  const T = C.T; let on = false;
  // ---- OPEN (photos) + TYPE share the cold-open window
  if (t >= 0 && t < T.typeEnd) {
    on = true; const inType = t >= T.q0 && t < T.qOut || t >= T.title && t < T.typeEnd;
    if (!inType) {
      let blur = 0; compose(R.S1, t, (tt) => { blur = Math.max(blur, openCam(tt, R.cam)); const s = shake(tt); R.cam.position.x += Math.sin(tt * 97) * s; R.cam.position.y += Math.cos(tt * 83) * s;
        if (R.crash) R.crash.visible = false; R.panels.forEach((q) => { q.m.material.uniforms.fogD.value = 0.9; });
        R.beams.forEach((b, k) => { b.material.color.setHex(k % 4 === 0 ? 0xff5a6e : 0xfff0e2); b.material.opacity = 0.11 + 0.05 * Math.sin(tt * 0.7 + k); }); R.dust.position.y = -((tt * 0.05) % 1); }, openCam(t, R.cam) > 0.25 ? 1 : 0);
    } else if (T.fly0 !== undefined && t >= T.fly0 && t < T.fly1) {   // v6: corridor fly-through under the first question words, crash at fly1
      compose(R.S1, t, (tt) => flyCam(tt), 1, Math.max(0, 1 - (T.fly1 - t) / 0.15) * 0.02, [[R.S2, (tt) => typeCam(tt)]]);
    } else {
      compose(R.S2, t, (tt) => typeCam(tt), 0, Math.max(0, C.caHits.concat(T.fly1 ? [T.fly1] : []).reduce((a, h) => Math.max(a, (1 - Math.abs(t - h) / 0.12)), 0)) * 0.012);
    }
  } else if (t >= T.p0 && t < T.p1) {   // ---- POWER ON
    on = true; compose(R.S3, t, (tt) => powerCam(tt), 0, Math.max(0, 1 - Math.abs(t - T.surge) / 0.16) * 0.02 + Math.max(0, 1 - Math.abs(t - T.powerKey) / 0.12) * 0.012);
  } else if (t >= T.l0 && t < T.l1) {   // ---- LOGO
    on = true; compose(R.S4, t, (tt) => logoCam(tt), 0, 0);
  }
  if (C.punches && C.punches.some(([a, b]) => t >= a - 0.001 && t < b - 0.001)) on = false;   // full-frame rocket punches (DOM video) own the frame
  canvas.style.visibility = on ? "visible" : "hidden";
}
function flyCam(t) {
  const { cam, crash, beams, dust } = R; const T = C.T; const u = clamp((t - T.fly0) / (T.fly1 - T.fly0));
  const sr = u + 0.12 * Math.sin(2 * Math.PI * u);                     // speed ramp: fast - slow - fast
  const z0 = 3.0, z1 = (crash ? crash.position.z : -40) + 0.4; const z = lerp(z0, z1, sr);
  if (crash) { crash.visible = true; }
  cam.position.set(Math.sin(t * 3.1) * 0.25, Math.sin(t * 2.3) * 0.12, z); cam.lookAt(Math.sin(t * 2.0) * 0.4, 0, z - 6); cam.rotateZ(Math.sin(t * 1.7) * 0.08);
  beams.forEach((b, k) => { b.material.color.setHex(k % 2 ? 0xff2a47 : 0xfff0e2); b.material.opacity = 0.26; }); R.panels.forEach((q) => { q.m.material.uniforms.fogD.value = 0.22; }); if (crash) crash.material.uniforms.fogD.value = 0.1;
  dust.position.y = 0; return 1;
}
function typeCam(t) {
  const { cam, qWords, tWords, sparks, pp, p0, p1, pv, NP } = R; const T = C.T;
  const inQ = t < T.qOut; const s = shake(t);
  qWords.forEach((m, i) => { const t0 = C.q[i][1]; const u = (t - t0) / 0.14; m.visible = inQ && t >= t0 - 0.001;
    const e = eOut(u); m.position.z = m.userData.home.z + (1 - e) * 4; m.scale.setScalar(1 + (1 - e) * 0.35); m.rotation.x = (1 - e) * -0.5; });
  // title + shatter
  tWords.forEach((m, i) => { const t0 = T.title + i * 0.1; const u = (t - t0) / 0.16; const e = eOut(u); m.visible = !inQ && t >= t0 - 0.001 && !(i === 2 && t >= T.shatter);
    m.position.z = (1 - e) * 5; m.scale.setScalar(1 + (1 - e) * 0.4);
    if (i < 2 && t > T.shatter) { const v = eIn((t - T.shatter) / 0.45); m.position.z = v * 5; m.position.y = m.userData.home.y + v * (i === 0 ? 3.2 : -3.2); m.material.opacity = 1 - smooth(0.0, 0.45, t - T.shatter); } else { m.position.y = m.userData.home.y; m.material.opacity = 1; } });
  sparks.visible = !inQ && t >= T.shatter;
  if (sparks.visible) { const u = t - T.shatter, conv = smooth(0.35, T.gridIn - T.shatter, u);
    for (let i = 0; i < NP; i++) for (let k = 0; k < 3; k++) { const fly = p0[i * 3 + k] + pv[i * 3 + k] * eOut(u / 0.9) * 0.9; pp[i * 3 + k] = lerp(fly, p1[i * 3 + k], conv); }
    sparks.geometry.attributes.position.needsUpdate = true; sparks.material.opacity = 1 - smooth(T.gridIn - 0.1, T.typeEnd, t); sparks.material.size = lerp(0.11, 0.045, conv); }
  // camera: push on the question, slam-push on the title, pull back as the particles form the grid
  let z;
  if (inQ) z = lerp(9.2, 7.6, smooth(T.q0, T.qOut, t)) - 0.5 * eOut((t - C.q[C.q.length - 1][1]) / 0.3);
  else z = lerp(8.4, 7.0, eOut((t - T.title) / 1.0)) + 4.5 * eIO((t - T.shatter) / (T.typeEnd - T.shatter));
  cam.position.set(Math.sin(t * 0.7) * 0.15 + Math.sin(t * 91) * s, Math.cos(t * 0.5) * 0.08 + Math.cos(t * 77) * s, z); cam.lookAt(0, 0, 0);
}
function powerCam(t) {
  const { cam, dot, dotGlow, arcGeo, arcLines, agp, agg, arcGlow, ring, ring2, wave, powerW } = R; const T = C.T; const s = shake(t);
  const dIn = smooth(T.p0 + 0.05, T.p0 + 0.35, t); dot.visible = t < T.powerKey; dot.scale.setScalar(dIn * (1 + 0.25 * Math.sin(t * 8)) * (t > T.surge - 0.08 && t < T.surge ? 2.2 : 1));
  dotGlow.scale.setScalar(0.9 * dIn + (t > T.surge ? 3 * Math.max(0, 1 - (t - T.surge) / 0.6) : 0)); dotGlow.visible = t < T.powerKey + 0.2;
  // arcs: re-drawn every frame (seeded by frame), 3D, decaying after the surge
  const f = Math.floor(t * 24); const r = rng(9001 + f); const e = t >= T.surge ? Math.max(0, 1 - (t - T.surge) / 1.7) : 0;
  let gi = 0;
  for (let k = 0; k < arcGeo.length / 2; k++) {
    const onA = e > 0 && r() < 0.35 + 0.6 * e; const th = (k / (arcGeo.length / 2)) * Math.PI * 2 + r() * 0.5, ph = (r() - 0.5) * 1.2; const len = (1.5 + 3.5 * r()) * (0.6 + 0.6 * e);
    const pa = arcGeo[2 * k].attributes.position, pb = arcGeo[2 * k + 1].attributes.position;
    for (let j = 0; j <= 12; j++) { const u = j / 12; const jx = (r() - 0.5) * 0.35 * u, jy = (r() - 0.5) * 0.35 * u, jz = (r() - 0.5) * 0.35 * u;
      const x = Math.cos(th) * Math.cos(ph) * len * u + jx, y = Math.sin(th) * Math.cos(ph) * len * u + jy, z = Math.sin(ph) * len * u + jz;
      pa.setXYZ(j, x, y, z); pb.setXYZ(j, x * 1.01, y * 1.01, z); agp[gi++] = onA ? x : 999; agp[gi++] = y; agp[gi++] = z; }
    pa.needsUpdate = pb.needsUpdate = true; arcLines[2 * k].visible = arcLines[2 * k + 1].visible = onA; arcLines[2 * k].material.opacity = 0.95 * e + 0.05;
  }
  agg.attributes.position.needsUpdate = true; arcGlow.material.opacity = 0.7 * e;
  const ur = (t - T.surge) / 0.9; ring.visible = ring2.visible = ur > 0 && ur < 1; ring.scale.setScalar(0.2 + eOut(ur) * 9); ring2.scale.setScalar(0.15 + eOut(ur) * 7); ring.material.opacity = 1 - ur; ring2.material.opacity = 0.8 * (1 - ur);
  const uw = (t - T.surge) / 1.4; wave.visible = uw > 0 && uw < 1; wave.scale.setScalar(1 + eOut(uw) * 30); wave.material.opacity = 0.32 * (1 - uw);
  const up = (t - T.powerKey) / 0.16; powerW.visible = t >= T.powerKey - 0.001 && t < T.powerOut; const ep = eOut(up);
  powerW.position.z = (1 - ep) * 5; powerW.scale.setScalar(1 + (1 - ep) * 0.4); powerW.rotation.y = Math.sin(t * 0.9) * 0.06; if (t > T.powerOut - 0.3) powerW.position.z += eIn((t - (T.powerOut - 0.3)) / 0.3) * 6;
  const z = 8.5 - 1.2 * eOut((t - T.surge) / 0.6) - 0.8 * eOut((t - T.powerKey) / 0.5) + 0.6 * smooth(T.powerKey + 0.5, T.powerOut, t);
  cam.position.set(Math.sin(t * 91) * s, Math.cos(t * 79) * s, z); cam.lookAt(0, 0, 0);
}
function logoCam(t) {
  const { cam, logoG, mirror, ldot, lglow, sweep, flare, flare2, VERT } = R; const T = C.T; const L = C.logo;
  const ui = eOut((t - T.mark) / 0.9); const LPc = C.logoParticles; logoG.visible = t >= (LPc ? LPc.t0 : T.mark); logoG.children[0].visible = t >= T.mark;
  if (R.lpts) { const u = eIO((t - LPc.t0) / (LPc.t1 - LPc.t0)); const pa = R.lpts.geometry.attributes.position.array;
    for (let i = 0; i < R.LP * 3; i++) pa[i] = lerp(R.lp0[i], R.lp1[i], u) + (1 - u) * Math.sin(t * 3 + i) * 0.05;
    R.lpts.geometry.attributes.position.needsUpdate = true; R.lpts.visible = t < LPc.t1 + 0.45; R.lpts.material.opacity = 1 - smooth(LPc.t1 - 0.05, LPc.t1 + 0.45, t); }
  { const ur = (t - T.dotland) / 0.7; R.dring.visible = ur > 0 && ur < 1; R.dring.position.set(0.32, -0.32, 0.12); R.dring.scale.setScalar(0.05 + eOut(ur) * 1.15); R.dring.material.opacity = 0.9 * (1 - ur); }
  // place the mark where the DOM end card expects it (screen y = 40 %, ~190 px at 1080p); up + scale at the end card like the DOM layout
  const endU = eIO((t - (T.endcard - 0.4)) / 0.8); const sc = L.size * (0.86 + 0.14 * ui) * (1 - 0.15 * endU);
  logoG.scale.setScalar(sc); logoG.position.set(0, L.y + endU * L.endDy, 0); logoG.rotation.set(0.12 * (1 - ui), lerp(-0.9, 0, ui) + Math.sin(t * 0.6) * 0.05, 0);
  // the red dot lands last (bounce), with a flare burst
  const ud = clamp((t - (T.dotland - 0.42)) / 0.42); const bounce = ud < 1 ? 1 - Math.abs(Math.cos(ud * Math.PI * 1.5)) * (1 - ud) : 1;
  ldot.visible = t >= T.dotland - 0.42; ldot.position.set(0.32, -0.32 + (1 - bounce) * 1.4, 0.1); lglow.position.copy(ldot.position); lglow.scale.setScalar(0.5 + 1.6 * Math.max(0, 1 - (t - T.dotland) / 0.5) * (t >= T.dotland ? 1 : 0));
  const us = (t - T.dotland - 0.1) / 1.2; sweep.intensity = us > 0 && us < 1 ? 6 : 0; sweep.position.set(lerp(-1.6, 1.6, eIO(us)) * sc, logoG.position.y + 0.3 * sc, 1.2 * sc);
  const uf = (t - T.dotland) / 0.9; flare.material.opacity = uf > 0 && uf < 1 ? 0.9 * (1 - uf) : 0; flare.scale.set(6 * sc, 0.12 * sc, 1); flare.position.set(ldot.position.x * sc, logoG.position.y + ldot.position.y * sc, 0.5);
  flare2.material.opacity = flare.material.opacity; flare2.scale.set(1.2 * sc, 1.2 * sc, 1); flare2.position.copy(flare.position);
  cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
}
