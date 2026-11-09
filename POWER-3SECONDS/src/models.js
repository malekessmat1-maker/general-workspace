// POWER "THREE SECONDS": every model is original and procedural (Lathe / Extrude / instanced planes).
import * as THREE from "three";
import { FontLoader } from "../vendor/addons/FontLoader.js";
import { glassMaterial } from "./stage.js";

const P3 = window.P3;

// ---------------- materials ----------------
export function glassMat(env, o = {}) {
  return new THREE.MeshPhysicalMaterial(Object.assign({
    color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.12, ior: 1.5,
    clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.6,
    attenuationColor: new THREE.Color(0.93, 0.96, 1.0), attenuationDistance: 3.0, side: THREE.FrontSide, depthWrite: false,
  }, o));
}
export function chromeMat(env, o = {}) {
  return new THREE.MeshPhysicalMaterial(Object.assign({ color: 0xd9dade, metalness: 1, roughness: 0.12, envMapIntensity: 1.4, clearcoat: 0.3 }, o));
}
export function blackMat(env, o = {}) {
  return new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x0b0b0c, metalness: 0.2, roughness: 0.32, envMapIntensity: 1.0, clearcoat: 0.8, clearcoatRoughness: 0.15 }, o));
}
export function screenMat(env, tex, o = {}) {
  return new THREE.MeshPhysicalMaterial(Object.assign({
    color: 0x020202, metalness: 0, roughness: 0.18, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.35,
    clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.7,
  }, o));
}

// ---------------- hourglass ----------------
// inner glass radius as a function of height (y in -1.5..1.5, neck at 0)
const PROF = [[0.0, 0.075], [0.06, 0.09], [0.18, 0.2], [0.35, 0.43], [0.55, 0.64], [0.8, 0.8], [1.05, 0.86], [1.25, 0.8], [1.38, 0.62], [1.46, 0.4], [1.5, 0.3]];
export function hgRadius(y) {
  const a = Math.abs(y);
  if (a >= PROF[PROF.length - 1][0]) return PROF[PROF.length - 1][1];
  for (let i = 1; i < PROF.length; i++) if (a < PROF[i][0]) {
    const p = PROF[i - 1], q = PROF[i], u = (a - p[0]) / (q[0] - p[0]);
    const s = u * u * (3 - 2 * u);
    return p[1] + (q[1] - p[1]) * (0.5 * u + 0.5 * s);
  }
  return 0.3;
}
export function hourglass(env) {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 160; i++) { const y = -1.5 + (3 * i) / 160; pts.push(new THREE.Vector2(hgRadius(y) + 0.012, y)); }
  const glass = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), glassMaterial({ refr: 0.025, envK: 0.8, rim: 0.7 }));
  glass.layers.set(2);
  glass.userData.noDepth = true;
  g.add(glass);
  // inner wall: additive env reflections only (reads as the back surface of a thick glass bulb; cheap vs double-sided transmission)
  const ip = pts.map((p) => new THREE.Vector2(Math.max(0.01, p.x - 0.03), p.y));
  const inner = new THREE.Mesh(new THREE.LatheGeometry(ip, 96), new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 1, roughness: 0.06, envMapIntensity: 0.3,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  inner.userData.noDepth = true;
  // g.add(inner); (dropped: the custom glass shader carries the reflections)
  const FL = window.P3_FLAGS || '';
  if (FL.includes('noinner')) inner.visible = false;
  if (FL.includes('noglass')) glass.visible = false;
  // caps: lathe with rounded edges, black lacquer; thin chrome ring
  const cp = [];
  const R = 1.08, T = 0.14;
  cp.push(new THREE.Vector2(0, -T / 2));
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; cp.push(new THREE.Vector2(R - 0.05 + Math.cos(a) * 0.05 * 1.0, Math.sin(a) * (T / 2))); }
  cp.push(new THREE.Vector2(0, T / 2));
  const capGeo = new THREE.LatheGeometry(cp, 96);
  const capM = blackMat(env);
  const ringM = chromeMat(env, { roughness: 0.18 });
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(capGeo, capM);
    c.position.y = s * (1.5 + T / 2);
    c.castShadow = c.receiveShadow = true;
    g.add(c);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.02, 0.012, 8, 96), ringM);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = s * (1.5 + T / 2) + s * 0.0;
    g.add(ring);
    const red = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.006, 6, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(P3.RED).multiplyScalar(2.2) }));
    red.rotation.x = Math.PI / 2;
    red.position.y = s * (1.5 + T + 0.001);
    g.add(red);
  }
  // three chrome pillars
  const pil = new THREE.CylinderGeometry(0.032, 0.032, 3.0, 20);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const p = new THREE.Mesh(pil, ringM);
    p.position.set(Math.cos(a) * 0.98, 0, Math.sin(a) * 0.98);
    p.castShadow = true;
    g.add(p);
  }
  g.traverse((o) => { if (o.isMesh && o !== glass) o.castShadow = true; });
  return { group: g, glass };
}

// ---------------- instanced glowing frames ----------------
// tile = atlas cell (8x8), glow = emissive gain. Output is linear HDR (bloom picks up the brightest).
export function frameInstances(count, atlas, { w = 0.064, h = 0.036, glow = 2.2 } = {}) {
  const geo = new THREE.PlaneGeometry(w, h);
  const tile = new Float32Array(count), gl = new Float32Array(count);
  for (let i = 0; i < count; i++) { tile[i] = i % 64; gl[i] = 1; }
  geo.setAttribute("aTile", new THREE.InstancedBufferAttribute(tile, 1));
  geo.setAttribute("aGlow", new THREE.InstancedBufferAttribute(gl, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { atlas: { value: atlas }, glow: { value: glow }, tint: { value: new THREE.Color(1, 1, 1) } },
    side: THREE.DoubleSide,
    vertexShader: `attribute float aTile; attribute float aGlow; varying vec2 vUv; varying float vG;
      void main(){ float tx = mod(aTile, 8.0), ty = floor(aTile / 8.0);
        vUv = vec2((tx + 0.04 + uv.x * 0.92) / 8.0, 1.0 - (ty + 0.04 + (1.0 - uv.y) * 0.92) / 8.0); vG = aGlow;
        #include <begin_vertex>
        #include <project_vertex>
      }`,
    fragmentShader: `uniform sampler2D atlas; uniform float glow; uniform vec3 tint; varying vec2 vUv; varying float vG;
      void main(){ vec3 c = texture2D(atlas, vUv).rgb; gl_FragColor = vec4((c * 0.85 + 0.06) * glow * vG * tint, 1.0); }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

// ---------------- rounded slab (phone body / screen bezel) ----------------
export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI, false);
  return s;
}
export function roundedSlab(w, h, r, depth, bevel, curveSeg = 16) {
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w - bevel * 2, h - bevel * 2, Math.max(0.001, r - bevel)), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: curveSeg,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// phone lying flat (screen up, top of the phone toward -z). Screen is a separate mesh with the feed texture.
export function phone(env, feedTex) {
  const W = 3.5, L = 7.2, D = 0.26;
  const g = new THREE.Group();
  const body = new THREE.Mesh(roundedSlab(W, L, 0.52, D - 0.08, 0.04, 20), [
    new THREE.MeshPhysicalMaterial({ color: 0x030303, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.2 }), // faces (front glass/back)
    new THREE.MeshPhysicalMaterial({ color: 0x8c8f96, metalness: 1, roughness: 0.28, envMapIntensity: 1.3 }), // titanium frame
  ]);
  body.rotation.x = -Math.PI / 2;
  body.position.y = D / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const scr = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(W - 0.2, L - 0.2, 0.44), 24), screenMat(env, feedTex, { emissiveIntensity: 1.25 }));
  // map UVs from the shape's xy
  const pos = scr.geometry.attributes.position, uv = scr.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (W - 0.2) + 0.5, pos.getY(i) / (L - 0.2) + 0.5);
  scr.rotation.x = -Math.PI / 2;
  scr.position.y = D + 0.002;
  scr.receiveShadow = true;
  g.add(scr);
  // side buttons
  const btnM = new THREE.MeshPhysicalMaterial({ color: 0x8c8f96, metalness: 1, roughness: 0.3 });
  for (const [z, l] of [[-1.6, 0.9], [-0.5, 0.5]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, l), btnM);
    b.position.set(-W / 2 - 0.02, D / 2, z);
    g.add(b);
  }
  return { group: g, screen: scr, W, L, D };
}

// floating display: dark rounded bezel slab + emissive screen face
export function display(env, w, h, tex) {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(roundedSlab(w + 0.12, h + 0.12, 0.1, 0.05, 0.025, 10), [
    blackMat(env, { roughness: 0.25 }), chromeMat(env, { color: 0x6f7178, roughness: 0.3 }),
  ]);
  slab.castShadow = true;
  g.add(slab);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat(env, tex));
  scr.position.z = 0.051;
  g.add(scr);
  g.userData.screen = scr;
  return g;
}

// ---------------- 3D type ----------------
let FONT = null;
export function font() { return FONT || (FONT = new FontLoader().parse(window.P3_FONTS3D.black)); }
export function textGeo(str, { size = 1, depth = 0.3, bevel = 0.03, curve = 8, tracking = 0.02 } = {}) {
  const f = font();
  const shapes = [];
  let x = 0;
  const scale = size / f.data.resolution;
  for (const ch of str) {
    const gl = f.data.glyphs[ch];
    const ss = f.generateShapes(ch, size);
    for (const s of ss) {
      const sh = new THREE.Shape();
      sh.copy(s);
      shapes.push({ s: sh, dx: x });
    }
    x += gl.ha * scale + tracking * size;
  }
  const geos = shapes.map(({ s, dx }) => {
    const g = new THREE.ExtrudeGeometry(s, { depth, curveSegments: curve, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3 });
    g.translate(dx, 0, 0);
    return g;
  });
  const geo = mergeGeos(geos);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  geo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
  geo.computeBoundingBox();
  return geo;
}
// merge non-indexed extrude geometries keeping the two material groups (0 = caps, 1 = sides)
export function mergeGeos(geos) {
  const parts = [[], []];
  for (const g of geos) {
    const ng = g.index ? g.toNonIndexed() : g;
    for (const gr of ng.groups) {
      const p = ng.attributes.position.array.slice(gr.start * 3, (gr.start + gr.count) * 3);
      const n = ng.attributes.normal.array.slice(gr.start * 3, (gr.start + gr.count) * 3);
      const u = ng.attributes.uv.array.slice(gr.start * 2, (gr.start + gr.count) * 2);
      parts[gr.materialIndex || 0].push({ p, n, u });
    }
  }
  const out = new THREE.BufferGeometry();
  const cat = (k, w) => { const arrs = [...parts[0], ...parts[1]].map((x) => x[k]); const len = arrs.reduce((a, b) => a + b.length, 0); const o = new Float32Array(len); let i = 0; for (const a of arrs) { o.set(a, i); i += a.length; } return o; };
  out.setAttribute("position", new THREE.BufferAttribute(cat("p"), 3));
  out.setAttribute("normal", new THREE.BufferAttribute(cat("n"), 3));
  out.setAttribute("uv", new THREE.BufferAttribute(cat("u"), 2));
  const c0 = parts[0].reduce((a, b) => a + b.p.length / 3, 0), c1 = parts[1].reduce((a, b) => a + b.p.length / 3, 0);
  out.addGroup(0, c0, 0); out.addGroup(c0, c1, 1);
  return out;
}
// glyph sample points (for the "3" formed by the falling frames, and the P mosaic)
export function shapePoints(shapes, n, seed = 7) {
  const tris = [];
  let area = 0;
  for (const s of shapes) {
    const { shape: pts, holes } = s.extractPoints(16);
    const faces = THREE.ShapeUtils.triangulateShape(pts, holes);
    const all = pts.concat(...holes);
    for (const f of faces) {
      const a = all[f[0]], b = all[f[1]], c = all[f[2]];
      const ar = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
      area += ar; tris.push([a, b, c, area]);
    }
  }
  const rnd = P3.rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const r = rnd() * area;
    let lo = 0, hi = tris.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m][3] < r) lo = m + 1; else hi = m; }
    const [a, b, c] = tris[lo];
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    out.push(new THREE.Vector2(a.x + (b.x - a.x) * u + (c.x - a.x) * v, a.y + (b.y - a.y) * u + (c.y - a.y) * v));
  }
  return out;
}

// ---------------- the P-mark (official path, viewBox 0..100, evenodd) ----------------
// M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Z
// m4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z ; dot (82,82) r9 #E31737
export function pShapes(size = 1) {
  const k = size / 100;
  const X = (x) => (x - 50) * k, Y = (y) => (50 - y) * k;
  const s = new THREE.Shape();
  s.moveTo(X(30), Y(0)); s.lineTo(X(70), Y(0));
  s.absarc(X(70), Y(30), 30 * k, Math.PI / 2, 0, true);
  s.lineTo(X(100), Y(70));
  s.absarc(X(70), Y(70), 30 * k, 0, -Math.PI / 2, true);
  s.lineTo(X(30), Y(100));
  s.absarc(X(30), Y(70), 30 * k, -Math.PI / 2, -Math.PI, true);
  s.lineTo(X(0), Y(30));
  s.absarc(X(30), Y(30), 30 * k, Math.PI, Math.PI / 2, true);
  const h = new THREE.Path();
  h.moveTo(X(34), Y(22)); h.lineTo(X(30), Y(80)); h.lineTo(X(40), Y(80)); h.lineTo(X(47), Y(60)); h.lineTo(X(58), Y(60));
  h.bezierCurveTo(X(70), Y(60), X(78), Y(52), X(78), Y(41));
  h.bezierCurveTo(X(78), Y(30), X(70), Y(22), X(58), Y(22));
  h.lineTo(X(34), Y(22));
  s.holes.push(h);
  return { shape: s, dot: new THREE.Vector2(X(82), Y(82)), dotR: 9 * k };
}
export function pmark(env, size = 2.4, { depth = 0.34, body: bodyC = [0, 0, 0] } = {}) {
  const { shape, dot, dotR } = pShapes(size);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, curveSegments: 48, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 6 });
  geo.translate(0, 0, -depth / 2);
  const glass = glassMaterial({ refr: 0.11, envK: 1.6, rim: 1.4, tint: [0.92, 0.95, 1.0], body: bodyC });
  const chrome = chromeMat(env, { roughness: 0.08, envMapIntensity: 1.8 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(geo, [glass, chrome]);
  body.layers.set(2);
  body.userData.noDepth = true;
  body.castShadow = true;
  g.add(body);
  const dg = new THREE.CylinderGeometry(dotR, dotR, depth * 1.1, 64);
  dg.rotateX(Math.PI / 2);
  const dm = new THREE.MeshPhysicalMaterial({ color: P3.RED, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, emissive: P3.RED, emissiveIntensity: 0.55, envMapIntensity: 1.2 });
  const d = new THREE.Mesh(dg, dm);
  d.position.set(dot.x, dot.y, 0);
  g.add(d);
  return { group: g, body, dot: d, glass, chrome, shape };
}
