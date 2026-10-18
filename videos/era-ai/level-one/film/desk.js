// LEVEL ONE — INT. EDIT DESK, 2:47 AM. Procedural props, a live NLE canvas on the monitor, a bulging screen shader.
import * as THREE from "three";
import { canvasTex, roundRect, rng, clamp, smooth, inv, lerp, FONT, atlasSeek } from "./core.js";

const U = 0.0185; // key pitch (m)
const KB = { x: 0, z: 0.12, w: 0.305, d: 0.108 };
// [label, widthU]
const ROWS = [
  [["`", 1], ["1", 1], ["2", 1], ["3", 1], ["4", 1], ["5", 1], ["6", 1], ["7", 1], ["8", 1], ["9", 1], ["0", 1], ["-", 1], ["=", 1], ["⌫", 2]],
  [["TAB", 1.5], ["Q", 1], ["W", 1], ["E", 1], ["R", 1], ["T", 1], ["Y", 1], ["U", 1], ["I", 1], ["O", 1], ["P", 1], ["[", 1], ["]", 1], ["\\", 1.5]],
  [["CAPS", 1.75], ["A", 1], ["S", 1], ["D", 1], ["F", 1], ["G", 1], ["H", 1], ["J", 1], ["K", 1], ["L", 1], [";", 1], ["'", 1], ["ENTER", 2.25]],
  [["SHIFT", 2.25], ["Z", 1], ["X", 1], ["C", 1], ["V", 1], ["B", 1], ["N", 1], ["M", 1], [",", 1], [".", 1], ["/", 1], ["SHIFT ", 2.75]],
  [["CTRL", 1.25], ["❖", 1.25], ["ALT", 1.25], ["", 6.25], ["ALT ", 1.25], ["FN", 1.25], ["☰", 1.25], ["CTRL ", 1.25]],
];

function woodTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = "#2a1a10"; g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 260; i++) {
      const y = r() * h, a = 0.03 + r() * 0.08, amp = 2 + r() * 6, f = 0.004 + r() * 0.01, ph = r() * 6;
      g.strokeStyle = r() > 0.5 ? `rgba(10,5,2,${a})` : `rgba(120,70,40,${a * 0.6})`; g.lineWidth = 0.6 + r() * 2.2; g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1) * amp * 0.3);
      g.stroke();
    }
  }, { repeat: true });
}
function wallTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#151313"); gr.addColorStop(1, "#211d1a"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(3); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.025})`; g.fillRect(r() * w, r() * h, 2, 2); }
    // a film poster + a pinned print
    g.fillStyle = "#0c0b0b"; g.fillRect(640, 90, 190, 270); g.strokeStyle = "#3a332c"; g.lineWidth = 6; g.strokeRect(640, 90, 190, 270);
    const pg = g.createLinearGradient(640, 90, 830, 360); pg.addColorStop(0, "#5a2a14"); pg.addColorStop(1, "#14100e"); g.fillStyle = pg; g.fillRect(652, 102, 166, 200);
    g.fillStyle = "#6a5a48"; g.font = `700 22px ${FONT.display}`; g.fillText("FINAL_CUT", 664, 330); g.font = `500 12px ${FONT.mono}`; g.fillText("v37_REAL_FINAL", 664, 348);
    g.fillStyle = "#1a1714"; g.fillRect(150, 160, 150, 105); g.fillStyle = "#2e3640"; g.fillRect(158, 168, 134, 89);
  });
}
function blindsTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { const y = 40 + i * 19; const gr = g.createLinearGradient(0, y, w, y); gr.addColorStop(0, "rgba(120,150,210,0)"); gr.addColorStop(0.3, "rgba(120,150,210,0.85)"); gr.addColorStop(1, "rgba(120,150,210,0.1)"); g.fillStyle = gr; g.fillRect(0, y, w, 9); }
  });
}
function noteTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#ffe46a"); gr.addColorStop(1, "#f2c94a"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(0, 0, w, 26);
    g.save(); g.translate(128, 132); g.rotate(-0.08); g.fillStyle = "#1f2a8a"; g.textAlign = "center";
    g.font = `800 64px ${FONT.display}`; g.fillText("DUE", 0, -22); g.font = `800 62px ${FONT.display}`; g.fillText("9AM!!!", 0, 44);
    g.strokeStyle = "#c0262c"; g.lineWidth = 6; g.beginPath(); g.moveTo(-88, 66); g.quadraticCurveTo(0, 84, 92, 62); g.stroke(); g.restore();
  });
}
function canTex(hue) {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = "#101114"; g.fillRect(0, 0, w, h);
    g.fillStyle = hue; g.fillRect(0, 50, w, 14); g.fillRect(0, 70, w, 4);
    g.fillStyle = "#e8e8e8"; g.font = `800 34px ${FONT.display}`; g.fillText("VOLT", 30, 44); g.fillText("VOLT", 158, 44);
    g.fillStyle = "#8a8f99"; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6);
  });
}
function legendTex() {
  // 16 x 8 cells of 64px; cell 0 is blank keycap plastic
  const t = canvasTex(1024, 512, (g) => { g.fillStyle = "#1c1b1f"; g.fillRect(0, 0, 1024, 512); });
  t.userData.cells = 0; return t;
}

export function buildDesk(hooks) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050405);
  scene.fog = new THREE.Fog(0x050405, 1.4, 4.0);
  const S = { scene };

  // lights
  const hemi = new THREE.HemisphereLight(0x3a4a66, 0x1a120c, 0.35); scene.add(hemi);
  const monLight = new THREE.PointLight(0xbfd2ff, 1.4, 3, 2); monLight.position.set(0, 0.32, -0.28); scene.add(monLight);
  const lamp = new THREE.PointLight(0xff9a50, 1.0, 4, 2); lamp.position.set(0.72, 0.42, -0.2); scene.add(lamp);
  const moon = new THREE.DirectionalLight(0x8aa4ff, 0.35); moon.position.set(-2, 1.5, 0.5); scene.add(moon);
  const fill = new THREE.PointLight(0xff6a2a, 0.0, 2, 2); fill.position.set(0, 0.25, 0.25); scene.add(fill); // orange flare during the pull
  S.monLight = monLight; S.lamp = lamp; S.hemi = hemi; S.fill = fill; S.moon = moon;

  // desk + room
  const wood = woodTex(); wood.repeat.set(2, 1);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.95), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.0 }));
  desk.position.set(0, -0.02, -0.12); scene.add(desk);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.95 }));
  wall.position.set(0, 0.55, -0.62); scene.add(wall);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: 0.95, emissive: 0xffffff, emissiveMap: blindsTex(), emissiveIntensity: 0.07 }));
  side.position.set(-1.25, 0.55, -0.1); side.rotation.y = Math.PI / 2; scene.add(side);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshStandardMaterial({ color: 0x141214, roughness: 1 }));
  ceil.position.set(0, 1.25, 0); ceil.rotation.x = Math.PI / 2; scene.add(ceil);
  const ceilLine = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3a2a20) }));
  ceilLine.position.set(0, 1.24, -0.4); ceilLine.rotation.x = Math.PI / 2; scene.add(ceilLine);

  // lamp prop (right)
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.4, metalness: 0.7 });
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.015, 24), lampMat); lb.position.set(0.72, 0.008, -0.38); scene.add(lb);
  const la = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 8), lampMat); la.position.set(0.72, 0.21, -0.38); la.rotation.z = 0.12; scene.add(la);
  const lh = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.1, 24, 1, true), lampMat); lh.position.set(0.70, 0.45, -0.34); lh.rotation.x = 0.5; scene.add(lh);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb070).multiplyScalar(5) })); bulb.position.set(0.70, 0.43, -0.33); scene.add(bulb);
  S.bulb = bulb;

  // keyboard
  const kb = new THREE.Group(); kb.position.set(KB.x, 0, KB.z); scene.add(kb);
  const base = new THREE.Mesh(new THREE.BoxGeometry(KB.w, 0.018, KB.d), new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: 0.5, metalness: 0.4 }));
  base.position.y = 0.009; kb.add(base);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(KB.w - 0.012, KB.d - 0.012), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a1f).multiplyScalar(0.35) }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.0185; kb.add(glow); S.kbGlow = glow;
  const leg = legendTex(); const lg = leg.userData.g;
  const capMat = new THREE.MeshStandardMaterial({ map: leg, roughness: 0.45, metalness: 0.05 });
  const capLit = new THREE.MeshStandardMaterial({ map: leg, roughness: 0.45, emissive: new THREE.Color(0xff5a1f), emissiveIntensity: 0.9 });
  S.keys = {}; S.keyList = [];
  let cell = 1;
  ROWS.forEach((row, ri) => {
    let x = -7.5 * U;
    row.forEach(([label, wu]) => {
      const w = wu * U - 0.0026, dpt = U - 0.0026;
      const geo = new THREE.BoxGeometry(w, 0.009, dpt);
      // map the +Y face to a legend cell; other faces to blank cell 0
      const cx = cell % 16, cy = Math.floor(cell / 16); cell++;
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const face = Math.floor(i / 4);
        if (face === 2) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, (cx + 0.06 + u * 0.88) / 16, 1 - (cy + 0.06 + (1 - v) * 0.88) / 8); }
        else uv.setXY(i, 0.5 / 16, 1 - 0.5 / 8);
      }
      // draw legend
      const px = cx * 64, py = cy * 64;
      lg.fillStyle = label === "ENTER" ? "#e9e2d2" : label === "`" ? "#ff5a1f" : "#26252a"; lg.fillRect(px + 2, py + 2, 60, 60);
      lg.fillStyle = label === "ENTER" ? "#1a1a1a" : "#d8d4cc"; lg.font = `600 ${label.length > 2 ? 13 : 24}px ${FONT.mono}`; lg.textAlign = "left"; lg.fillText(label.trim(), px + 9, py + 32);
      const m = new THREE.Mesh(geo, capMat);
      const kx = x + (wu * U) / 2;
      m.position.set(kx, 0.0225, (ri - 2) * U);
      m.userData = { baseY: 0.0225, label: label.trim() || "SPACE" };
      kb.add(m); x += wu * U;
      const key = label.trim() || "SPACE"; S.keys[key + (S.keys[key] ? "2" : "")] = m; S.keyList.push(m);
    });
  });
  leg.needsUpdate = true;
  S.capMat = capMat; S.capLit = capLit;
  S.kb = kb;

  // mouse + pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.003, 0.22), new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.9 }));
  pad.position.set(0.31, 0.0015, 0.15); scene.add(pad);
  const mouse = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.35, metalness: 0.3 }));
  mouse.scale.set(0.032, 0.02, 0.058); mouse.position.set(0.27, 0.006, 0.16); scene.add(mouse); S.mouse = mouse;
  const mled = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.002, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a1f).multiplyScalar(3) }));
  mled.position.set(0, 1.0, -0.2); mled.scale.set(1 / 0.032, 1 / 0.02, 1 / 0.058); mouse.add(mled);

  // monitor
  const mon = new THREE.Group(); mon.position.set(0, 0, -0.42); scene.add(mon);
  const metal = new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.35, metalness: 0.6 });
  const mbase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.16), metal); mbase.position.set(0, 0.006, 0.02); mon.add(mbase);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.02), metal); neck.position.set(0, 0.11, -0.03); mon.add(neck);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.39, 0.03), new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.5, metalness: 0.3 }));
  bezel.position.set(0, 0.33, -0.005); mon.add(bezel);
  const screenTex = canvasTex(1280, 720, null);
  S.screenTex = screenTex; S.sg = screenTex.userData.g;
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: screenTex }, uBulge: { value: 0 }, uTime: { value: 0 }, uGain: { value: 1.4 }, uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uHeat: { value: 0 } },
    vertexShader: `uniform float uBulge, uTime; uniform vec2 uCenter; varying vec2 vUv; varying float vB;
      void main(){ vec3 p = position; float d = distance(uv * vec2(1.78, 1.0), uCenter * vec2(1.78, 1.0));
        float b = uBulge * exp(-d * d * 5.0) * (1.0 + 0.06 * sin(d * 46.0 - uTime * 24.0)); p.z += b; vB = b;
        vUv = mix(uv, uCenter + (uv - uCenter) * 0.55, clamp(b * 2.2, 0.0, 0.9));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uGain, uHeat; varying vec2 vUv; varying float vB;
      void main(){ vec3 c = texture2D(map, vUv).rgb * uGain; c += vec3(1.0, 0.35, 0.12) * (vB * 9.0 * uHeat); c = mix(c, c * vec3(1.3, 0.75, 0.55), clamp(vB * 3.0, 0.0, 0.8));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.349, 64, 36), screenMat);
  screen.position.set(0, 0.33, 0.0115); mon.add(screen);
  S.screen = screen; S.screenMat = screenMat; S.mon = mon;
  // escaped playhead (tube rebuilt per frame during the pull)
  S.lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a1f).multiplyScalar(9) });
  S.line = new THREE.Mesh(new THREE.BufferGeometry(), S.lineMat); S.line.visible = false; scene.add(S.line);

  // sticky note on the bezel (left-bottom), paper ball for the crumple
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.074), new THREE.MeshStandardMaterial({ map: noteTex(), roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: noteTex(), emissiveIntensity: 0.35 }));
  note.position.set(-0.262, 0.2, -0.402); note.rotation.z = 0.12; scene.add(note); S.note = note; S.noteHome = note.position.clone();
  const ballGeo = new THREE.IcosahedronGeometry(0.026, 2); const bp = ballGeo.attributes.position; const r = rng(21);
  for (let i = 0; i < bp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(bp, i); v.multiplyScalar(0.75 + r() * 0.45); bp.setXYZ(i, v.x, v.y, v.z); }
  ballGeo.computeVertexNormals();
  const ball = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0xf2cf52, roughness: 0.9, flatShading: true })); ball.visible = false; scene.add(ball); S.ball = ball;

  // coffee mug + cans (left) + phone (right)
  const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2(0.036 + 0.004 * Math.sin(i / 10 * Math.PI), i * 0.0095));
  const mug = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshStandardMaterial({ color: 0x2c3a34, roughness: 0.35, side: THREE.DoubleSide }));
  mug.position.set(-0.4, 0, 0.02); scene.add(mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 20, Math.PI), mug.material); handle.position.set(-0.44, 0.05, 0.02); handle.rotation.z = Math.PI / 2; scene.add(handle);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.037, 24), new THREE.MeshStandardMaterial({ color: 0x1a0d06, roughness: 0.15, metalness: 0.2 }));
  coffee.rotation.x = -Math.PI / 2; coffee.position.set(-0.4, 0.075, 0.02); scene.add(coffee);
  const canMat = (h) => new THREE.MeshStandardMaterial({ map: canTex(h), roughness: 0.3, metalness: 0.75 });
  const canGeo = new THREE.CylinderGeometry(0.033, 0.033, 0.122, 28);
  const c1 = new THREE.Mesh(canGeo, canMat("#39ff88")); c1.position.set(-0.53, 0.061, -0.12); c1.rotation.y = 0.6; scene.add(c1);
  const c2 = new THREE.Mesh(canGeo, canMat("#ff5a1f")); c2.position.set(-0.46, 0.061, -0.24); c2.rotation.y = 2.2; scene.add(c2);
  const c3 = new THREE.Mesh(canGeo, canMat("#3aa0ff")); c3.position.set(-0.6, 0.033, 0.06); c3.rotation.set(Math.PI / 2, 0, 0.9); scene.add(c3);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.008, 0.155), new THREE.MeshStandardMaterial({ color: 0x0c0c0f, roughness: 0.2, metalness: 0.5 }));
  phone.position.set(0.5, 0.004, 0.05); phone.rotation.y = -0.3; scene.add(phone);
  // contact shadows (soft dark blobs)
  const blob = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(0,0,0,0.75)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const shadow = (x, z, sx, sz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.0008, z); scene.add(m); };
  shadow(0, 0.12, 0.38, 0.17); shadow(-0.4, 0.02, 0.12, 0.12); shadow(-0.53, -0.12, 0.1, 0.1); shadow(-0.46, -0.24, 0.1, 0.1); shadow(0, -0.4, 0.34, 0.22); shadow(0.27, 0.16, 0.07, 0.1);

  // NLE content (seeded)
  const R = rng(99); S.clips = [];
  const COLS = ["#3b5bdb", "#5f3dc4", "#2b8a3e", "#1098ad", "#862e9c", "#364fc7", "#0b7285", "#5c940d"];
  for (let tr = 0; tr < 8; tr++) { let x = 0; while (x < 1) { const w = 0.006 + R() * 0.05; const off = R() < 0.07; S.clips.push({ tr, x, w: w * 0.92, c: off ? "#c92a2a" : COLS[Math.floor(R() * COLS.length)], off, a: tr >= 4 }); x += w + (R() < 0.15 ? R() * 0.02 : 0); } }
  S.wave = Array.from({ length: 600 }, () => R());
  return S;
}

// ---------- the monitor UI (1280x720 canvas) ----------
export function drawScreen(S, st) {
  const g = S.sg, w = 1280, h = 720;
  if (st.mode === "finished") return drawFinished(S, st);
  if (st.mode === "stinger") return drawStinger(S, st);
  g.fillStyle = "#151518"; g.fillRect(0, 0, w, h);
  // top bar
  g.fillStyle = "#1e1e22"; g.fillRect(0, 0, w, 26); g.fillStyle = "#8a8a92"; g.font = `500 12px ${FONT.sans}`; g.textAlign = "left";
  ["File", "Edit", "Clip", "Sequence", "Markers", "Graphics", "View", "Window", "Help"].forEach((s, i) => g.fillText(s, 14 + i * 64, 17));
  g.fillStyle = "#e03131"; g.fillText("● project_FINAL_v37_REAL.prproj — 214 media offline", 760, 17);
  // media bin
  g.fillStyle = "#1a1a1e"; g.fillRect(0, 26, 300, 360);
  for (let i = 0; i < 12; i++) { const x = 12 + (i % 3) * 96, y = 40 + Math.floor(i / 3) * 84; g.fillStyle = ["#2a2f3a", "#3a2a2a", "#283a30"][i % 3]; g.fillRect(x, y, 88, 50); g.fillStyle = "#77777f"; g.font = `500 10px ${FONT.mono}`; g.fillText(`A00${i}_C0${(i * 7) % 10}.mov`, x, y + 64); }
  // program monitor: MEDIA OFFLINE
  g.fillStyle = "#0b0b0d"; g.fillRect(310, 34, 640, 352);
  g.fillStyle = "#9b1c1c"; g.fillRect(470, 80, 320, 180); g.fillStyle = "#fff"; g.font = `700 28px ${FONT.sans}`; g.textAlign = "center"; g.fillText("MEDIA OFFLINE", 630, 178);
  g.font = `500 12px ${FONT.mono}`; g.fillStyle = "#bbb"; g.fillText("00:04:12:07  /  00:31:59:22", 630, 372); g.textAlign = "left";
  // effects panel
  g.fillStyle = "#1a1a1e"; g.fillRect(960, 26, 320, 360);
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 4 === 0 ? "#3a3a44" : "#26262c"; g.fillRect(972, 44 + i * 22, 290, 16); }
  // timeline
  const ty = 396; g.fillStyle = "#111114"; g.fillRect(0, ty, w, h - ty);
  g.fillStyle = "#1c1c20"; g.fillRect(0, ty, w, 22); g.fillStyle = "#6a6a72"; g.font = `500 10px ${FONT.mono}`;
  for (let i = 0; i < 16; i++) g.fillText(`00:0${Math.floor(i / 2)}:${(i % 2) * 30}`.padEnd(8, "0"), 70 + i * 76, ty + 15);
  const tx = 60, tw = w - 70, lane = 34;
  for (let tr = 0; tr < 8; tr++) { g.fillStyle = tr % 2 ? "#151519" : "#131316"; g.fillRect(0, ty + 24 + tr * lane, w, lane - 2); g.fillStyle = "#55555c"; g.fillText((tr < 4 ? "V" : "A") + ((tr % 4) + 1), 18, ty + 24 + tr * lane + 20); }
  const shift = st.shift || 0;
  for (const c of S.clips) {
    const x = tx + (c.x + (c.tr >= 2 ? shift : 0)) * tw, y = ty + 26 + c.tr * lane, cw = c.w * tw;
    g.fillStyle = c.c; g.fillRect(x, y, cw, lane - 6);
    if (c.a) { g.strokeStyle = "rgba(200,255,220,0.55)"; g.beginPath(); for (let k = 0; k < cw; k += 2) { const a = S.wave[Math.floor((x + k) % 600)] * (lane - 10) * 0.5; g.moveTo(x + k, y + (lane - 6) / 2 - a); g.lineTo(x + k, y + (lane - 6) / 2 + a); } g.stroke(); }
    if (c.off) { g.strokeStyle = "#ff6b6b"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cw, y + lane - 6); g.stroke(); }
  }
  // dragged clip
  if (st.drag) { const d = st.drag; g.fillStyle = "rgba(95,61,196,0.9)"; g.fillRect(d.x, d.y, 120, lane - 6); g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(d.x, d.y, 120, lane - 6); }
  // playhead
  const ph = st.playhead ?? { x: 540, y: 0, color: "#ffffff", glow: 0 };
  g.save(); g.translate(ph.x, ph.y); g.rotate(ph.rot || 0);
  if (ph.glow > 0) { g.shadowColor = "#ff5a1f"; g.shadowBlur = 30 * ph.glow; }
  g.fillStyle = ph.color; g.fillRect(-1.5, ty, 3, h - ty); g.beginPath(); g.moveTo(-9, ty); g.lineTo(9, ty); g.lineTo(0, ty + 12); g.fill(); g.restore();
  // render dialog
  if (st.dialog) {
    g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#232328"; roundRect(g, 390, 250, 500, 170, 8); g.fill(); g.strokeStyle = "#3a3a42"; g.stroke();
    g.fillStyle = "#e8e8ea"; g.font = `600 20px ${FONT.sans}`; g.fillText("Rendering…  3%", 420, 292);
    g.fillStyle = "#111"; g.fillRect(420, 312, 440, 14); g.fillStyle = "#4dabf7"; g.fillRect(420, 312, 440 * 0.03, 14);
    g.fillStyle = "#9a9aa2"; g.font = `500 15px ${FONT.sans}`; g.fillText("Time remaining: 6 hours", 420, 356); g.fillText("Frame 1,204 of 41,880", 420, 382);
    g.fillStyle = "#3a3a42"; roundRect(g, 770, 368, 90, 30, 5); g.fill(); g.fillStyle = "#ccc"; g.fillText("Cancel", 792, 389);
  }
  // cursor
  if (st.cursor) { const [cx, cy] = st.cursor; g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + 22); g.lineTo(cx + 6, cy + 17); g.lineTo(cx + 11, cy + 27); g.lineTo(cx + 14, cy + 25); g.lineTo(cx + 9, cy + 16); g.lineTo(cx + 16, cy + 16); g.closePath(); g.fill(); g.stroke(); }
  S.screenTex.needsUpdate = true;
}
function drawFinished(S, st) {
  const g = S.sg, w = 1280, h = 720;
  g.fillStyle = "#0b0b0c"; g.fillRect(0, 0, w, h);
  const img = st.atlas?.image;
  if (img && img.complete !== false) {
    const t = st.atlas; atlasSeek(t, st.local, true);
    const { cols, rows } = t.userData; const fw = img.width / cols, fh = img.height / rows;
    const sx = t.offset.x * img.width, sy = (1 - t.offset.y - 1 / rows) * img.height;
    g.drawImage(img, sx, sy, fw, fh, 90, 40, 1100, 619);
  }
  g.fillStyle = "#1a1a1e"; g.fillRect(0, 668, w, 52);
  g.fillStyle = "#ff5a1f"; g.fillRect(90, 684, 1100 * clamp(st.local / 5.2), 4); g.fillStyle = "#333"; g.fillRect(90 + 1100 * clamp(st.local / 5.2), 684, 1100 * (1 - clamp(st.local / 5.2)), 4);
  g.fillStyle = "#cfcfd4"; g.font = `500 14px ${FONT.mono}`; g.textAlign = "left"; g.fillText("coffee_launch_FINAL.mp4  ·  exported by era", 90, 710);
  g.fillStyle = "#51cf66"; g.textAlign = "right"; g.fillText("✓ Export complete", 1190, 710); g.textAlign = "left";
  S.screenTex.needsUpdate = true;
}
function drawStinger(S, st) {
  const g = S.sg, w = 1280, h = 720;
  g.fillStyle = "#08080a"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#e9e4d8"; g.font = `500 72px ${FONT.mono}`; g.textAlign = "left";
  const s = st.text || ""; const full = g.measureText("ready for level 2?").width; const x0 = (w - full) / 2; g.fillText(s, x0, 390);
  const tw = g.measureText(s).width; if (st.caret) { g.fillStyle = "#ff5a1f"; g.fillRect(x0 + tw + 6, 332, 34, 72); }
  if (st.flick > 0) { g.shadowColor = "#ff5a1f"; g.shadowBlur = 24; g.fillStyle = `rgba(255,90,31,${st.flick})`; g.fillRect(200, 0, 4, h); g.shadowBlur = 0; }
  S.screenTex.needsUpdate = true;
}

export function rebuildLine(S, pts) {
  const curve = new THREE.CatmullRomCurve3(pts);
  S.line.geometry.dispose();
  S.line.geometry = new THREE.TubeGeometry(curve, 40, 0.0022, 6, false);
}

// set per-key press depth (0..1)
export function pressKeys(S, pressed) {
  for (const m of S.keyList) { m.position.y = m.userData.baseY; m.material = S.capMat; }
  for (const [k, amt] of Object.entries(pressed)) { const m = S.keys[k]; if (!m) continue; m.position.y = m.userData.baseY - 0.0038 * amt; if (amt > 0.3) m.material = S.capLit; }
}
export const KEYPOS = (S, k) => { const m = S.keys[k]; const v = new THREE.Vector3(); m.getWorldPosition(v); return v; };
