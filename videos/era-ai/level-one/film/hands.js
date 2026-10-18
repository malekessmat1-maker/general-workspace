// LEVEL ONE — the hero's hands: WebXR generic-hand models (MIT) re-rigged into a bone hierarchy,
// re-skinned as cel-shaded game hands (fingerless black gloves, skin fingertips, glowing ERA-orange knuckle strip),
// with an inverted-hull ink outline. Posed procedurally from time (deterministic).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { toonGradient, clamp } from "./core.js";

const FINGERS = ["thumb", "index-finger", "middle-finger", "ring-finger", "pinky-finger"];
const CHAIN = (f) => f === "thumb"
  ? ["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"]
  : [`${f}-metacarpal`, `${f}-phalanx-proximal`, `${f}-phalanx-intermediate`, `${f}-phalanx-distal`, `${f}-tip`];

const lin = (hex) => new THREE.Color(hex); // Color() converts sRGB hex -> linear working space
const GLOVE = lin(0x2b2930), HEM = lin(0x5e5a52), SKIN = lin(0xe0a27c);

export const handUniforms = {
  uKnuckle: { value: new THREE.Color(0xff5a1f).multiplyScalar(2.2) },
  uRim: { value: new THREE.Color(0x000000) },
  uKnuckleMax: { value: 3.0 },
  uInflate: { value: 0.0016 },
};

// fabric glove normal map (ambientCG Fabric026, CC0), applied only where the vertex colour is glove-dark
const FABRIC = new THREE.TextureLoader().load("assets/tex/fabric_normal.jpg");
FABRIC.wrapS = FABRIC.wrapT = THREE.RepeatWrapping; FABRIC.repeat.set(5, 5);
function toonMaterial() {
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: toonGradient(), normalMap: FABRIC, normalScale: new THREE.Vector2(0.9, 0.9) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, handUniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aEmit; varying float vEmit; uniform float uInflate;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vEmit = aEmit; transformed += normal * uInflate;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vEmit; uniform vec3 uKnuckle; uniform vec3 uRim;")
      .replace("#include <normal_fragment_maps>", "vec3 nBase = normal;\n#include <normal_fragment_maps>\n normal = normalize(mix(nBase, normal, 1.0 - smoothstep(0.08, 0.25, vColor.r)));")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += uKnuckle * vEmit;")
      .replace("#include <opaque_fragment>", "outgoingLight += uRim * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);\n#include <opaque_fragment>");
  };
  return m;
}
function toonSolid(hex) {
  const m = new THREE.MeshToonMaterial({ color: hex, gradientMap: toonGradient() });
  m.onBeforeCompile = (s) => { s.uniforms.uRim = handUniforms.uRim;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uRim;")
      .replace("#include <opaque_fragment>", "outgoingLight += 0.6 * uRim * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);\n#include <opaque_fragment>"); };
  return m;
}
const INK = new THREE.MeshBasicMaterial({ color: 0x050405, side: THREE.BackSide });
function outlineMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: 0x050405, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uInflate = handUniforms.uInflate;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uInflate;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed += normal * (uInflate + 0.0024);");
  };
  return m;
}

class Hand {
  constructor(gltf, side) {
    this.side = side; // "right" | "left"
    const s = side === "right" ? -1 : 1;
    const root = gltf.scene;
    const bones = {};
    root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    let mesh = null; root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    root.updateMatrixWorld(true);
    // rebuild hierarchy (the source skeleton is flat): wrist -> metacarpal -> ... -> tip, preserving world transforms
    for (const f of FINGERS) { let parent = bones.wrist; for (const n of CHAIN(f)) { parent.attach(bones[n]); parent = bones[n]; } }
    root.updateMatrixWorld(true);
    const P = (n) => new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld);
    const Wp = P("wrist"), Mp = P("middle-finger-phalanx-proximal"), Ip = P("index-finger-phalanx-proximal"), Pp = P("pinky-finger-phalanx-proximal");
    const fwd = Mp.clone().sub(Wp).normalize();
    const sideV = Ip.clone().sub(Pp).normalize();
    const palmOut = new THREE.Vector3().crossVectors(fwd, sideV).multiplyScalar(s).normalize();
    this.basis = { fwd, palmOut, Wp };
    // orientation fix: model fwd -> -Z, palmOut -> -Y
    const zm = fwd.clone().negate();
    const ym = palmOut.clone().negate(); ym.sub(zm.clone().multiplyScalar(ym.dot(zm))).normalize();
    const xm = new THREE.Vector3().crossVectors(ym, zm);
    const B = new THREE.Matrix4().makeBasis(xm, ym, zm);
    const q = new THREE.Quaternion().setFromRotationMatrix(B).invert();

    // per-bone rest data + curl axes (in each bone's local frame)
    this.bones = bones;
    this.rest = {};
    for (const n in bones) this.rest[n] = bones[n].quaternion.clone();
    const worldQ = (n) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(bones[n].matrixWorld));
    this.axes = {};
    for (const f of FINGERS) {
      const ch = CHAIN(f);
      const base = P(ch[1]), tip = P(ch[ch.length - 1]);
      const dir = tip.clone().sub(base).normalize();
      const curlAxis = new THREE.Vector3().crossVectors(dir, palmOut).normalize();
      for (const n of ch) {
        const wq = worldQ(n).invert();
        this.axes[n] = { curl: curlAxis.clone().applyQuaternion(wq), spread: palmOut.clone().applyQuaternion(wq), roll: dir.clone().applyQuaternion(wq) };
      }
    }

    // vertex attributes: glove/skin colours + knuckle strip emissive
    const g = mesh.geometry;
    const pos = g.attributes.position, ji = g.attributes.skinIndex, jw = g.attributes.skinWeight;
    const jointNames = mesh.skeleton.bones.map((b) => b.name);
    const bindInv = mesh.bindMatrix; // positions are in mesh space; joint world == mesh-space at bind (identity root)
    const col = new Float32Array(pos.count * 3), emit = new Float32Array(pos.count);
    const v = new THREE.Vector3();
    const kA = P("index-finger-phalanx-proximal"), kB = P("pinky-finger-phalanx-proximal");
    const kDir = kB.clone().sub(kA); const kLen = kDir.length(); kDir.normalize();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = jw.getComponent(i, k); if (w > bw) { bw = w; best = ji.getComponent(i, k); } }
      const name = jointNames[best];
      let glove = name === "wrist" || name.includes("metacarpal");
      let hem = false;
      if (name.includes("phalanx-proximal")) {
        const f = name.replace("-phalanx-proximal", "");
        const a = P(name), b = P(f === "thumb" ? "thumb-phalanx-distal" : `${f}-phalanx-intermediate`);
        const d = b.clone().sub(a); const sP = v.clone().sub(a).dot(d) / d.lengthSq();
        glove = sP < 0.5; hem = sP >= 0.4 && sP < 0.5;
      }
      const c = hem ? HEM : glove ? GLOVE : SKIN;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      // knuckle strip: a band across the back of the hand just behind the knuckle line
      const rel = v.clone().sub(kA); const tLine = rel.dot(kDir) / kLen;
      const along = rel.dot(fwd) + 0.011, up = -rel.dot(palmOut);
      if (tLine > -0.18 && tLine < 1.15 && Math.abs(along) < 0.0042 && up > 0.0) emit[i] = 1;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aEmit", new THREE.BufferAttribute(emit, 1));
    mesh.material = toonMaterial();
    mesh.frustumCulled = false;
    const outline = new THREE.SkinnedMesh(g, outlineMaterial());
    outline.bind(mesh.skeleton, mesh.bindMatrix);
    outline.frustumCulled = false;
    mesh.parent.add(outline);

    // wrapper groups: this.group (posed by the film) -> orient (fixed) -> offset (wrist at origin) -> gltf root
    this.group = new THREE.Group();
    const orient = new THREE.Group(); orient.quaternion.copy(q);
    const offset = new THREE.Group(); offset.position.copy(Wp).negate();
    offset.add(root); orient.add(offset); this.group.add(orient);
    // glove cuff + dark hoodie sleeve (so the wrist never reads as an open end); group space: wrist at origin, fingers -Z, palm -Y
    const limb = (rTop, rBot, len, z, mat, sx, sy) => {
      const g = new THREE.CylinderGeometry(rTop, rBot, len, 24, 1, true);
      const m = new THREE.Mesh(g, mat); m.rotation.x = Math.PI / 2; m.position.z = z; m.scale.set(sx, 1, sy);
      const o = new THREE.Mesh(g, INK); o.scale.set(1.08, 1.0, 1.08); m.add(o); this.group.add(m); return m;
    };
    limb(0.031, 0.027, 0.075, 0.025, toonSolid(0x2b2930), 1.28, 0.9);
    limb(0.052, 0.033, 0.5, 0.31, toonSolid(0x0d0c10), 1.2, 0.95);
    this.group.scale.setScalar(1.3);
    this.mesh = mesh;
  }
  // pose: { curl:[t,i,m,r,p] 0..1, spread 0..1, thumbOpp 0..1, press:[...] per finger extra curl on proximal only, splay:[..] }
  setPose(p) {
    const b = this.bones, R = this.rest, A = this.axes;
    const q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
    const curl = p.curl || [0, 0, 0, 0, 0];
    const press = p.press || [0, 0, 0, 0, 0];
    const spread = p.spread ?? 0;
    FINGERS.forEach((f, fi) => {
      const ch = CHAIN(f);
      const c = clamp(curl[fi], -0.3, 1.2);
      const angles = f === "thumb" ? [0.25 * c, 0.55 * c, 0.75 * c] : [0, 1.25 * c + 0.55 * press[fi], 1.5 * c - 0.15 * press[fi], 0.9 * c + 0.1 * press[fi]];
      ch.forEach((n, k) => {
        if (k >= angles.length) return;
        q.copy(R[n]);
        if (angles[k]) q.multiply(q2.setFromAxisAngle(A[n].curl, angles[k]));
        if (k === 1 && f !== "thumb") { const sp = [0, -0.16, -0.03, 0.09, 0.2][fi] * spread; q.multiply(q2.setFromAxisAngle(A[n].spread, sp)); }
        if (f === "thumb" && k === 0) {
          const opp = p.thumbOpp ?? 0; q.multiply(q2.setFromAxisAngle(A[n].spread, -0.5 * opp * (this.side === "right" ? 1 : -1)));
        }
        b[n].quaternion.copy(q);
      });
    });
  }
}

export async function loadHands(base = "assets/models/") {
  const loader = new GLTFLoader();
  const [r, l] = await Promise.all([loader.loadAsync(base + "right.glb"), loader.loadAsync(base + "left.glb")]);
  return { right: new Hand(r, "right"), left: new Hand(l, "left") };
}

// ----- named poses (curl arrays: thumb,index,middle,ring,pinky) -----
export const POSES = {
  relaxed: { curl: [0.25, 0.25, 0.3, 0.35, 0.4], spread: 0.3 },
  typing: { curl: [0.25, 0.42, 0.45, 0.45, 0.42], spread: 0.35 },
  open: { curl: [0.0, 0.02, 0.02, 0.03, 0.05], spread: 0.9 },
  brace: { curl: [0.1, 0.12, 0.12, 0.15, 0.18], spread: 1.0 },
  grip: { curl: [0.55, 0.75, 0.8, 0.85, 0.85], spread: 0.1, thumbOpp: 0.6 },
  fist: { curl: [0.7, 1.0, 1.05, 1.05, 1.0], spread: 0, thumbOpp: 0.8 },
  point: { curl: [0.6, 0.0, 0.95, 1.0, 1.0], spread: 0.1, thumbOpp: 0.5 },
  twoFinger: { curl: [0.6, 0.0, 0.0, 1.0, 1.0], spread: 0.25, thumbOpp: 0.5 },
  pinch: { curl: [0.45, 0.55, 0.15, 0.2, 0.25], spread: 0.5, thumbOpp: 1.0 },
  pinchOpen: { curl: [0.05, 0.1, 0.15, 0.2, 0.25], spread: 0.7, thumbOpp: 0.3 },
  what: { curl: [0.05, 0.1, 0.15, 0.2, 0.25], spread: 0.8 },
  mouse: { curl: [0.35, 0.3, 0.35, 0.5, 0.55], spread: 0.15, thumbOpp: 0.2 },
  wave: { curl: [0.1, 0.08, 0.08, 0.1, 0.12], spread: 0.6 },
  claw: { curl: [0.5, 0.6, 0.62, 0.65, 0.68], spread: 0.5, thumbOpp: 0.7 },
  laced: { curl: [0.3, 0.55, 0.55, 0.55, 0.55], spread: 0.2 },
};
export function mixPose(a, b, t) {
  const out = { curl: [], spread: (a.spread ?? 0) * (1 - t) + (b.spread ?? 0) * t, thumbOpp: (a.thumbOpp ?? 0) * (1 - t) + (b.thumbOpp ?? 0) * t };
  for (let i = 0; i < 5; i++) out.curl[i] = a.curl[i] * (1 - t) + b.curl[i] * t;
  return out;
}
