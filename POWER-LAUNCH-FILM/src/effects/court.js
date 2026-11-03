// POWER v2 — the night tennis court (CG, Three.js). One continuous world for the whole personal story; the same court is where
// the floodlights slam on in Act 8. Everything is a pure function of time; no randomness at render time (seeded).
import * as THREE from "three";

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- procedural textures (canvas) ----------
function clayTexture() {
  const W = 2048, H = 2048, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const r = rng(5);
  g.fillStyle = "#7a3a22"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26000; i++) { const x = r() * W, y = r() * H, s = 1 + r() * 3; const l = 30 + r() * 25; g.fillStyle = `hsla(${14 + r() * 10},${45 + r() * 15}%,${l}%,${0.08 + r() * 0.12})`; g.fillRect(x, y, s, s); }
  // brush / drag marks of a swept clay court
  g.globalAlpha = 0.07; for (let i = 0; i < 260; i++) { g.strokeStyle = r() > 0.5 ? "#a8583a" : "#4e2214"; g.lineWidth = 2 + r() * 10; g.beginPath(); const y = r() * H; g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + (r() - 0.5) * 60, W * 0.7, y + (r() - 0.5) * 60, W, y + (r() - 0.5) * 40); g.stroke(); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function roughTexture() {
  const W = 512, c = document.createElement("canvas"); c.width = W; c.height = W; const g = c.getContext("2d"); const r = rng(9);
  g.fillStyle = "#9a9a9a"; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * W, rad = 20 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, "rgba(40,40,40,0.55)"); gr.addColorStop(1, "rgba(40,40,40,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t;
}
function netTexture() {
  const W = 512, H = 64, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  g.clearRect(0, 0, W, H); g.strokeStyle = "rgba(20,20,20,0.95)"; g.lineWidth = 1.4;
  for (let x = 0; x <= W; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); return t;
}
function fenceTexture() {
  const W = 256, c = document.createElement("canvas"); c.width = W; c.height = W; const g = c.getContext("2d");
  g.clearRect(0, 0, W, W); g.strokeStyle = "rgba(70,80,76,0.9)"; g.lineWidth = 2;
  for (let k = -W; k < W * 2; k += 22) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + W, W); g.stroke(); g.beginPath(); g.moveTo(k + W, 0); g.lineTo(k, W); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 3); return t;
}
function glowTexture() {
  const W = 256, c = document.createElement("canvas"); c.width = W; c.height = W; const g = c.getContext("2d");
  const gr = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.15, "rgba(255,240,215,0.75)"); gr.addColorStop(0.45, "rgba(255,210,160,0.18)"); gr.addColorStop(1, "rgba(255,200,150,0)");
  g.fillStyle = gr; g.fillRect(0, 0, W, W); const t = new THREE.CanvasTexture(c); return t;
}

// ---------- the scene ----------
export function buildCourt(W, H) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070a);
  scene.fog = new THREE.FogExp2(0x070a0e, 0.028);
  const cam = new THREE.PerspectiveCamera(36, W / H, 0.1, 300);

  // ground: clay court 23.77 x 10.97 (doubles) + run-off; outer surround darker
  const clay = clayTexture(), rough = roughTexture();
  const courtMat = new THREE.MeshPhysicalMaterial({ map: clay, roughness: 0.62, roughnessMap: rough, clearcoat: 0.45, clearcoatRoughness: 0.35, color: 0xffffff });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 22), courtMat); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x0b1310, roughness: 0.9 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.01; scene.add(outer);
  // white lines (slightly dusty)
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xe9e2d6, roughness: 0.8 });
  const L = 23.77 / 2, D = 10.97 / 2, S = 8.23 / 2, SV = 6.40, w = 0.05;
  const seg = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0) + w; const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), lineMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(z1 - z0, x1 - x0); m.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2); scene.add(m); };
  seg(-L, -D, L, -D); seg(-L, D, L, D); seg(-L, -S, L, -S); seg(-L, S, L, S); seg(-L, -D, -L, D); seg(L, -D, L, D);
  seg(-SV, -S, -SV, S); seg(SV, -S, SV, S); seg(-SV, 0, SV, 0); seg(-L, 0, -L + 0.15, 0); seg(L - 0.15, 0, L, 0);
  // net + posts
  const net = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 0.95), new THREE.MeshStandardMaterial({ map: netTexture(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 }));
  net.rotation.y = Math.PI / 2; net.position.set(0, 0.48, 0); scene.add(net);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 12.8), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.6 })); tape.position.set(0, 0.95, 0); scene.add(tape);
  for (const z of [-6.4, 6.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.07, 12), new THREE.MeshStandardMaterial({ color: 0x1b1d1c, metalness: 0.6, roughness: 0.4 })); p.position.set(0, 0.53, z); scene.add(p); }
  // fence on 4 sides
  const fenceMat = new THREE.MeshStandardMaterial({ map: fenceTexture(), transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.8, metalness: 0.3 });
  const fence = (x, z, len, rot) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(len, 4), fenceMat); f.position.set(x, 2, z); f.rotation.y = rot; scene.add(f); };
  fence(0, -11, 40, 0); fence(0, 11, 40, 0); fence(-20, 0, 22, Math.PI / 2); fence(20, 0, 22, Math.PI / 2);
  // floodlight poles at the corners, each with a bank of 3x4 lamps facing the court
  const glowT = glowTexture(); const banks = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x15181a, metalness: 0.7, roughness: 0.35 });
  const corners = [[-18, -10.2], [18, -10.2], [-18, 10.2], [18, 10.2]];
  corners.forEach(([x, z], i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 14, 10), poleMat); pole.position.set(x, 7, z); scene.add(pole);
    const bank = new THREE.Group(); bank.position.set(x * 0.98, 14, z * 0.98); bank.lookAt(0, 0, 0); scene.add(bank);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 0.25), poleMat); bank.add(frame);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a, toneMapped: false }); const lamps = [];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), lampMat); l.position.set(-0.93 + a * 0.62, -0.62 + b * 0.62, 0.14); bank.add(l); lamps.push(l); }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xfff1dc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0, toneMapped: false }));
    glow.scale.set(9, 9, 1); glow.position.copy(bank.position); scene.add(glow);
    const spot = new THREE.SpotLight(0xfff0dc, 0, 80, 0.62, 0.55, 1.2); spot.position.copy(bank.position); spot.target.position.set(-x * 0.15, 0, -z * 0.15); scene.add(spot); scene.add(spot.target);
    // volumetric cone (additive), from the bank toward the court
    const coneLen = 26; const coneGeo = new THREE.ConeGeometry(9.5, coneLen, 40, 1, true); coneGeo.translate(0, -coneLen / 2, 0);
    const coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uI: { value: 0 }, uT: { value: 0 }, uL: { value: coneLen } },
      vertexShader: "varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 w = modelViewMatrix*vec4(position,1.0); vV = normalize(-w.xyz); vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*w; }",
      fragmentShader: `uniform float uI; uniform float uT; uniform float uL; varying vec3 vP; varying vec3 vN; varying vec3 vV;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ float along = clamp(-vP.y/uL, 0.0, 1.0); float rim = pow(abs(dot(vN, vV)), 1.6);
          float mist = 0.55 + 0.45*n3(vP*0.35 + vec3(0.0, uT*0.15, uT*0.08));
          float a = uI * rim * (1.0-along) * (1.0-along*0.4) * mist * 0.55; gl_FragColor = vec4(vec3(1.0,0.93,0.82)*a, a); }` });
    const cone = new THREE.Mesh(coneGeo, coneMat); cone.position.copy(bank.position);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-x, -14, -z).normalize()); scene.add(cone);
    banks.push({ lamps, lampMat, glow, spot, cone, coneMat });
  });
  // the single faint pool of light (one lamp left on) + moon
  const pool = new THREE.SpotLight(0xffd9ad, 30, 40, 0.42, 0.85, 1.5); pool.position.set(1.5, 16, 1.0); pool.target.position.set(-1.0, 0, 0.6); scene.add(pool); scene.add(pool.target);
  const moon = new THREE.DirectionalLight(0x6f86a8, 0.12); moon.position.set(-20, 30, 10); scene.add(moon);
  const amb = new THREE.HemisphereLight(0x23324a, 0x080604, 0.18); scene.add(amb);
  // mist: layered, drifting fbm sheets (additive), lit by the pool / banks via a uniform
  const mistMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uI: { value: 0.5 }, uC: { value: new THREE.Color(0x8fa3bd) } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: `uniform float uT; uniform float uI; uniform vec3 uC; varying vec2 vUv; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=0.5; } return v; }
      void main(){ vec2 p = vW.xz*0.09 + vec2(uT*0.025, uT*0.012); float m = fbm(p + 0.55*n(p*1.7 - uT*0.02));   // (perf) single-octave warp instead of a nested fbm
        float edge = smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x)*smoothstep(0.0,0.25,vUv.y)*smoothstep(1.0,0.75,vUv.y);
        float a = smoothstep(0.35, 0.85, m) * edge * uI * 0.22; gl_FragColor = vec4(uC*a, a); }` });
  const mists = [];
  for (let k = 0; k < 6; k++) { const mm = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), mistMat); mm.rotation.x = -Math.PI / 2; mm.position.y = 0.25 + k * 0.45; scene.add(mm); mists.push(mm); }
  // dust motes in the air
  const ND = 1800, r = rng(17), dp = new Float32Array(ND * 3), ds = new Float32Array(ND);
  for (let i = 0; i < ND; i++) { dp[i * 3] = (r() - 0.5) * 40; dp[i * 3 + 1] = r() * 9; dp[i * 3 + 2] = (r() - 0.5) * 24; ds[i] = r(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3)); dg.setAttribute("seed", new THREE.BufferAttribute(ds, 1));
  const dustMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uI: { value: 0.4 }, uS: { value: H / 1080 } },
    vertexShader: `attribute float seed; uniform float uT; uniform float uS; varying float vA; void main(){ vec3 p = position;
      p.x += sin(uT*0.11 + seed*40.0)*0.9 + uT*0.05; p.y += sin(uT*0.07 + seed*21.0)*0.4; p.z += cos(uT*0.09 + seed*13.0)*0.7;
      p.x = mod(p.x + 20.0, 40.0) - 20.0; vec4 mv = modelViewMatrix*vec4(p,1.0); vA = smoothstep(40.0, 4.0, -mv.z);
      gl_PointSize = (1.5 + seed*3.0) * uS * (12.0 / max(1.5, -mv.z)); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uI; varying float vA; void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; float a = smoothstep(0.5,0.0,d)*vA*uI*0.5; gl_FragColor = vec4(vec3(1.0,0.92,0.8)*a, a); }` });
  const dust = new THREE.Points(dg, dustMat); dust.frustumCulled = false; scene.add(dust);
  // the tennis ball that rolls across the dark court (Act 3)
  const ballTex = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#c9dc2e"; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#f4f6e6"; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= 256; x += 4) { const y = 64 + Math.sin(x / 256 * Math.PI * 4) * 34; x === 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.067, 32, 16), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.95 })); ball.visible = false; scene.add(ball);
  const ballLight = new THREE.PointLight(0xffe2b8, 0, 3.0, 2); scene.add(ballLight);
  return { scene, cam, banks, pool, moon, amb, mistMat, mists, dustMat, ball, ballLight, courtMat };
}

// camera keys: [t, pos[x,y,z], look[x,y,z]] — interpolated with smoothstep between keys
export function camAt(keys, t) {
  if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let i = 0; i < keys.length - 1; i++) { const a = keys[i], b = keys[i + 1]; if (t < b[0]) { const u = smooth(a[0], b[0], t);
    return [a[1].map((v, k) => v + (b[1][k] - v) * u), a[2].map((v, k) => v + (b[2][k] - v) * u)]; } }
  const z = keys[keys.length - 1]; return [z[1], z[2]];
}
export { clamp, smooth };
