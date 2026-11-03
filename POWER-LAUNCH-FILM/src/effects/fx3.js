// POWER v3 "POWER ON" — WebGL layer: the 3D chess knight in red rim light (Act 5, MOTION). Original model built from a lathe base and an
// extruded horse-head silhouette (a nod to POWER's Blender 3D chess film; nothing copied). Pure function of time; driven by hf-seek.
import * as THREE from "three";
const CFG = Object.assign({ K0: 49.8, K1: 57.4 }, (typeof window !== "undefined" && window.__POWER_CFG) || {});
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let R = null;
function knight() {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x131316, roughness: 0.28, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.12 });
  // base: lathe profile (radius, height)
  const prof = [[0, 0], [0.62, 0], [0.64, 0.05], [0.6, 0.12], [0.52, 0.16], [0.54, 0.22], [0.44, 0.27], [0.36, 0.34], [0.33, 0.5], [0.38, 0.56], [0.4, 0.62], [0, 0.62]].map(([x, y]) => new THREE.Vector2(x, y));
  const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), mat); g.add(base);
  // head: horse silhouette (side profile), extruded with a generous bevel
  const s = new THREE.Shape();
  const P = [[-0.34, 0], [0.36, 0], [0.32, 0.18], [0.2, 0.38], [0.24, 0.58], [0.4, 0.74], [0.52, 0.86], [0.56, 0.98], [0.5, 1.06], [0.34, 1.04], [0.2, 1.1], [0.14, 1.22], [0.06, 1.3], [0.0, 1.22], [-0.06, 1.3], [-0.14, 1.2], [-0.26, 1.06], [-0.36, 0.86], [-0.42, 0.62], [-0.44, 0.36], [-0.4, 0.16]];
  s.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) s.lineTo(P[i][0], P[i][1]); s.lineTo(P[0][0], P[0][1]);
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.06, bevelSegments: 6, curveSegments: 4 }), mat);
  head.geometry.translate(0, 0, -0.17); head.position.y = 0.6; g.add(head);
  // eye + mane notches (small dark insets read as detail under the rim light)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.2 }));
  eye.position.set(0.22, 1.6, 0.27); g.add(eye); const eye2 = eye.clone(); eye2.position.z = -0.27; g.add(eye2);
  return g;
}
export async function boot(canvas, W, H) {
  const RS = W > 2600 ? 1920 / W : 1;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(Math.round(W * RS), Math.round(H * RS), false); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(H > W ? 42 : 30, W / H, 0.1, 100);
  const k = knight(); scene.add(k);
  const mirror = knight(); mirror.scale.y = -1; mirror.position.y = -0.002; mirror.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.18; } }); scene.add(mirror);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.18, clearcoat: 1, transparent: true, opacity: 0.86 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.0005; scene.add(floor);
  const rimL = new THREE.SpotLight(0xe31737, 140, 20, 0.5, 0.6, 1.4); rimL.position.set(-2.6, 2.6, -2.4); rimL.target.position.set(0, 1.0, 0); scene.add(rimL, rimL.target);
  const rimR = new THREE.SpotLight(0xff2a47, 120, 20, 0.5, 0.6, 1.4); rimR.position.set(2.6, 2.2, -2.2); rimR.target.position.set(0, 1.0, 0); scene.add(rimR, rimR.target);
  const key = new THREE.SpotLight(0xfff2ea, 55, 20, 0.5, 0.8, 1.6); key.position.set(1.8, 3.4, 3.2); key.target.position.set(0, 0.9, 0); scene.add(key, key.target);
  const under = new THREE.PointLight(0xe31737, 3, 3, 2); under.position.set(0, 0.2, 0.9); scene.add(under);
  scene.add(new THREE.HemisphereLight(0x302030, 0x050505, 0.25));
  // red dust
  const N = 600, pos = new Float32Array(N * 3); let s = 9; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < N; i++) { pos[i * 3] = (r() - 0.5) * 6; pos[i * 3 + 1] = r() * 3; pos[i * 3 + 2] = (r() - 0.5) * 6; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xff3b55, size: 0.012 * (H / 1080) * 1.6, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);
  R = { renderer, canvas, scene, cam, k, mirror, dust, rimL, rimR, W, H };
}
export function renderAt(t) {
  if (!R) return; const { renderer } = R;
  if (t < CFG.K0 || t >= CFG.K1) { R.canvas.style.visibility = "hidden"; return; }
  R.canvas.style.visibility = "visible"; renderer.setClearColor(0x000000, 0); renderer.clear();
  const u = (t - CFG.K0) / (CFG.K1 - CFG.K0);
  const fadeIn = smooth(CFG.K0, CFG.K0 + 0.6, t), fadeOut = 1 - smooth(CFG.K1 - 0.5, CFG.K1, t);
  const ang = -0.42 + u * 0.8, rad = 4.4 - u * 0.8, VERT = R.H > R.W;
  R.cam.position.set(Math.sin(ang) * rad, 1.25 + Math.sin(u * 3.0) * 0.08, Math.cos(ang) * rad); R.cam.lookAt(0, VERT ? 1.0 : 0.95, 0);
  R.k.rotation.y = u * 0.6; R.mirror.rotation.y = R.k.rotation.y;
  R.rimL.intensity = 110 * fadeIn * fadeOut * (1 + 0.15 * Math.sin(t * 9)); R.rimR.intensity = 95 * fadeIn * fadeOut;
  R.dust.rotation.y = t * 0.05; R.dust.position.y = -((t * 0.08) % 0.3);
  R.canvas.style.opacity = String(fadeIn * fadeOut);
  renderer.render(R.scene, R.cam);
}
