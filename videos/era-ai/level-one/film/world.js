// LEVEL ONE — EXT. INSIDE THE EDIT. A timeline world: track-roads to the horizon, clip monoliths (real ERA clips),
// waveform dunes, a timecode moon, the spark, the prompt console, ability props, and the RENDER BAR boss.
import * as THREE from "three";
import { canvasTex, roundRect, rng, clamp, smooth, inv, lerp, easeOut, easeInOut, easeOutBack, FONT, atlasSeek, pulse } from "./core.js";

export const ACCENT = new THREE.Color(0xff5a1f); // shared, recolourable world accent (ability 5)
const ORANGE = new THREE.Color(0xff5a1f);
const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

function glowSprite(size = 128, inner = "rgba(255,255,255,1)", mid = "rgba(255,140,80,0.35)") {
  return canvasTex(size, size, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, inner); gr.addColorStop(0.18, mid); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
}
function textPanel(w, h, draw) { return canvasTex(w, h, draw); }

export function buildWorld(atlases, deskRT) {
  const scene = new THREE.Scene();
  const S = { scene, atlases };
  const bg = new THREE.Color(0x040507);
  scene.background = bg;
  scene.fog = new THREE.FogExp2(0x06070a, 0.0135);
  const R = rng(1234);
  S.WARM = new THREE.Color(1.0, 0.78, 0.58); // neutral warm-white light for the world (orange is reserved for ERA)

  // environment for glossy reflections: a dim room-environment PMREM
  S.pmrem = null;

  // lights: cool moon key with real shadows, faint warm bounce, the spark's light
  scene.add(new THREE.HemisphereLight(0x2a3240, 0x0a0806, 0.35));
  const moonL = new THREE.DirectionalLight(0xdfe6ff, 0.9); moonL.position.set(-18, 40, -95); scene.add(moonL); scene.add(moonL.target);
  moonL.castShadow = true; moonL.shadow.mapSize.set(2048, 2048); moonL.shadow.bias = -0.0006; moonL.shadow.normalBias = 0.02; moonL.shadow.radius = 3;
  const sc = moonL.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 260;
  S.moonL = moonL;
  const sparkL = new THREE.PointLight(0xff6a2a, 3, 14, 1.6); scene.add(sparkL); S.sparkL = sparkL;
  const handL = new THREE.PointLight(0xffd2b0, 0.0, 3, 2); scene.add(handL); S.handL = handL;

  // sky dome: near-black, cool haze, a faint warm band at the horizon
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uAccent: { value: ACCENT } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uAccent; varying vec3 vP; void main(){ float h = vP.y; vec3 top = vec3(0.003, 0.0035, 0.005); vec3 hor = vec3(0.022, 0.024, 0.03);
      vec3 c = mix(hor, top, smoothstep(-0.02, 0.4, h)); c += vec3(0.09, 0.06, 0.045) * exp(-abs(h - 0.01) * 30.0) + uAccent * 0.025 * exp(-abs(h) * 60.0);
      c = mix(c, vec3(0.004), smoothstep(0.0, -0.2, h)); gl_FragColor = vec4(c, 1.0); }`,
  }));
  scene.add(sky); S.sky = sky;

  // ground: dark wet asphalt with a planar reflection (Reflector RT sampled in a PBR material), fine grid, real shadows
  S.reflector = null; // created in main (needs renderer-size) — see attachReflection()
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.32, metalness: 0.2 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground); S.ground = ground; S.groundMat = groundMat;

  // track-roads: no painted surface, just thin light lines + ruler ticks; the centre track (his path) is ERA orange
  S.TRACKS = [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6];
  const lineW = new THREE.MeshBasicMaterial({ color: S.WARM.clone().multiplyScalar(0.55) });
  const lineO = new THREE.MeshBasicMaterial({ color: ACCENT }); lineO.color = ACCENT;
  const tickMat = new THREE.MeshBasicMaterial({ color: S.WARM.clone().multiplyScalar(0.18) });
  S.lineO = lineO;
  for (const x of S.TRACKS) {
    for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 520), x === 0 ? lineO : lineW); l.rotation.x = -Math.PI / 2; l.position.set(x + sx * 1.2, 0.012, -250); scene.add(l); }
  }
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.025), tickMat, 7 * 2 * 140); let ti = 0; const tm = new THREE.Matrix4(), tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  for (const x of S.TRACKS) for (const sx of [-1, 1]) for (let k = 0; k < 140; k++) { tm.compose(new THREE.Vector3(x + sx * 1.05, 0.011, 8 - k * 2), tq, new THREE.Vector3(k % 5 === 0 ? 1.6 : 1, 1, 1)); ticks.setMatrixAt(ti++, tm); }
  scene.add(ticks);
  // clips laid on the tracks: dark slabs with a thin, muted coloured top
  const CLIPC = [0x8a5a44, 0x6b4a3c, 0x7a3b38, 0x3c4a6b, 0x5c574f];
  const clipMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.4, metalness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.0 });
  const clipTop = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const clipsN = 150; const clips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), clipMat, clipsN); const tops = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), clipTop, clipsN);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < clipsN; i++) {
    const tr = S.TRACKS[i % 7]; if (tr === 0 && R() < 0.85) { m4.makeScale(0, 0, 0); clips.setMatrixAt(i, m4); tops.setMatrixAt(i, m4); continue; }
    const len = 1.5 + R() * 6, z = -6 - R() * 260;
    m4.compose(new THREE.Vector3(tr, 0.06, z), new THREE.Quaternion(), new THREE.Vector3(1.9, 0.1, len)); clips.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(tr, 0.112, z), tq, new THREE.Vector3(1.9, len, 1)); tops.setMatrixAt(i, m4);
    col.set(CLIPC[Math.floor(R() * CLIPC.length)]).multiplyScalar(0.2); tops.setColorAt(i, col);
  }
  tops.instanceColor.needsUpdate = true; clips.castShadow = true; clips.receiveShadow = true; scene.add(clips); scene.add(tops);

  // monoliths: dark glass slabs with a screen (real ERA clips) and a hairline edge
  const atlasKeys = ["f03", "f00", "f07y", "f09", "f10", "f01", "f02", "f04"];
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.16, metalness: 0.9, envMapIntensity: 0.55 });
  S.slabMat = slabMat;
  const edgeMat = new THREE.MeshBasicMaterial({ color: S.WARM.clone().multiplyScalar(0.35) });
  S.monos = [];
  const MONO_POS = [[-5.0, -14, 0.25], [5.2, -18, -0.3], [-8.4, -30, 0.15], [8.2, -34, -0.2], [-4.6, -46, 0.1], [4.8, -52, -0.1], [-12, -60, 0.4], [12, -66, -0.4], [-7, -80, 0.2], [7.5, -90, -0.2], [-16, -40, 0.6], [16, -24, -0.6], [-20, -95, 0.4], [20, -110, -0.3]];
  MONO_POS.forEach(([x, z, ry], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry + (x < 0 ? 0.35 : -0.35);
    const hgt = 5.2 + R() * 3, wid = 2.6 + R() * 0.8;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(wid, hgt, 0.5), slabMat); slab.position.y = hgt / 2; slab.castShadow = true; slab.receiveShadow = true; g.add(slab);
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.02, 0.018, 0.52), edgeMat); e1.position.y = hgt; g.add(e1);
    const e2 = new THREE.Mesh(new THREE.BoxGeometry(0.018, hgt, 0.52), edgeMat); e2.position.set(-wid / 2, hgt / 2, 0); g.add(e2);
    const e3 = e2.clone(); e3.position.x = wid / 2; g.add(e3);
    const key = atlasKeys[i % atlasKeys.length];
    const tex = atlases[key].clone(); tex.needsUpdate = true;
    const fw = wid - 0.3, fh = fw * 9 / 16;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.95, 0.95, 0.95) }));
    face.position.set(0, hgt * 0.62, 0.26); g.add(face);
    // back side kinetic-type face (ability 1)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(wid - 0.2, hgt - 0.4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
    back.position.set(0, hgt / 2, -0.26); back.rotation.y = Math.PI; g.add(back);
    scene.add(g);
    S.monos.push({ g, face, tex, back, hgt, wid, base: g.position.clone(), ry: g.rotation.y, i });
  });
  const kin = ["FRESH.", "BOLD.", "YOURS."];
  [0, 1, 4].forEach((mi, k) => {
    const mo = S.monos[mi];
    mo.back.material.map = textPanel(512, 1024, (g, w, h) => { g.fillStyle = k === 1 ? "#e4572e" : "#e9e4d8"; g.fillRect(0, 0, w, h); g.fillStyle = k === 1 ? "#12110f" : "#12110f";
      g.font = `800 150px ${FONT.display}`; g.textAlign = "center"; g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillText(kin[k], 0, 52); g.restore();
      g.font = `600 26px ${FONT.mono}`; g.fillText("EMBER ROAST · 00:0" + (k * 3 + 1), w / 2, h - 50); });
    mo.back.material.color = new THREE.Color(0.52, 0.52, 0.52); mo.back.material.needsUpdate = true; mo.kinetic = true;
  });

  // waveform dunes (both sides): displaced planes with glowing contour lines
  const duneMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAccent: { value: ACCENT }, fogColor: { value: new THREE.Color(0x0d0b0a) } },
    vertexShader: `uniform float uTime; varying float vH; varying float vD; varying vec2 vXZ;
      float wave(vec2 p){ return (sin(p.x * 0.35 + uTime * 0.8) * 0.6 + sin(p.x * 1.3 - uTime * 1.6) * 0.25 + sin(p.x * 3.1 + p.y * 0.2) * 0.12) * (0.6 + 0.4 * sin(p.y * 0.15)); }
      void main(){ vec3 p = position; float env = smoothstep(0.0, 18.0, abs(p.x)); p.y = (1.0 + wave(vec2(p.z, p.x))) * 1.6 * env; vH = p.y; vXZ = p.xz;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uAccent; varying float vH; varying float vD; varying vec2 vXZ;
      void main(){ float l = abs(fract(vXZ.x * 0.5) - 0.5); float line = smoothstep(0.06, 0.0, l) * (0.4 + vH * 0.5);
        vec3 c = vec3(0.012, 0.013, 0.016) + vec3(0.30, 0.27, 0.24) * line * 0.5 + vec3(0.02, 0.02, 0.025) * vH; float f = 1.0 - exp(-vD * vD * 0.00018);
        gl_FragColor = vec4(mix(c, vec3(0.022, 0.024, 0.03), f), 1.0); }`,
  });
  S.duneMat = duneMat;
  for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(60, 300, 90, 120), duneMat); d.rotation.x = -Math.PI / 2; d.position.set(sx * 44, 0, -150); scene.add(d); }

  // timecode moon
  const moonTex = canvasTex(1024, 1024, null); S.moonTex = moonTex;
  const moon = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, fog: false, color: new THREE.Color(1.05, 1.02, 0.98), depthWrite: false }));
  moon.position.set(-25, 70, -260); scene.add(moon); S.moon = moon;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(256, "rgba(230,225,215,0.22)", "rgba(200,190,175,0.07)"), blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
  halo.scale.set(150, 150, 1); halo.position.copy(moon.position).add(new THREE.Vector3(0, 0, -1)); scene.add(halo);
  // god rays from the moon (additive cones)
  const rayMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { uAccent: { value: ACCENT }, uI: { value: 0.035 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uAccent; uniform float uI; varying vec2 vUv; void main(){ float a = (1.0 - vUv.y) * smoothstep(0.0, 0.4, vUv.x) * smoothstep(1.0, 0.6, vUv.x); gl_FragColor = vec4(vec3(0.85, 0.88, 1.0) * a * uI, 1.0); }` });
  S.rayMat = rayMat;
  for (let k = 0; k < 5; k++) { const ray = new THREE.Mesh(new THREE.PlaneGeometry(14 + k * 4, 170), rayMat); ray.position.set(-25 + (k - 2) * 12, -10, -230 + k * 8); ray.rotation.set(0, 0, (k - 2) * 0.12); scene.add(ray); }
  // horizon glow band
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(900, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uAccent: { value: ACCENT } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uAccent; varying vec2 vUv; void main(){ float a = exp(-pow((vUv.y - 0.3) * 7.0, 2.0)); gl_FragColor = vec4(vec3(0.35, 0.27, 0.21) * a * 0.5 + uAccent * a * 0.06, 1.0); }` }));
  horizon.position.set(0, 6, -330); scene.add(horizon);
  // dust motes
  const dustN = 1400, dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (R() - 0.5) * 60; dp[i * 3 + 1] = R() * 12; dp[i * 3 + 2] = -R() * 90 + 10; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.04, map: glowSprite(32), color: hdr(0xe8ddd0, 0.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust); S.dust = dust;

  // ---------- the spark (ERA) ----------
  const spark = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: hdr(0xffd0a0, 12) }));
  const sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(128, "rgba(255,220,180,1)", "rgba(255,90,31,0.55)"), blending: THREE.AdditiveBlending, depthWrite: false, color: hdr(0xffffff, 2.5) }));
  sh.scale.set(0.5, 0.5, 1); spark.add(core); spark.add(sh); scene.add(spark); S.spark = spark; S.sparkHalo = sh;
  // light-trail behind the spark
  S.trail = []; for (let k = 0; k < 28; k++) { const tsp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(64), blending: THREE.AdditiveBlending, depthWrite: false, color: hdr(0xff7a3a, 1.2 * (1 - k / 28)) })); tsp.scale.setScalar(0.16 * (1 - k / 32)); scene.add(tsp); S.trail.push(tsp); }

  // ---------- prompt console + holographic keyboard (camera-space props, parented later) ----------
  const promptTex = canvasTex(1400, 200, null); S.promptTex = promptTex;
  const prompt = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.16), new THREE.MeshBasicMaterial({ map: promptTex, transparent: true, depthWrite: false, fog: false, color: new THREE.Color(1.25, 1.25, 1.25) }));
  S.prompt = prompt;
  const holoTex = canvasTex(1024, 360, null); S.holoTex = holoTex;
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({ map: holoTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: new THREE.Color(1.6, 1.6, 1.6) }));
  S.holo = holo;

  // ---------- ability props ----------
  // A1: bar chart erupting + logo bloom in the sky
  S.bars = []; for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1, 0.8), new THREE.MeshStandardMaterial({ color: 0x0c0d10, emissive: k === 6 ? hdr(0xff5a1f, 0.9) : hdr(0xe8ddd0, 0.04 + k * 0.012), roughness: 0.2, metalness: 0.8 })); b.position.set(3.2 + k * 1.05, 0, -11 - k * 0.25); b.castShadow = true; scene.add(b); S.bars.push(b); }
  const logoTex = textPanel(1024, 512, (g, w, h) => { g.textAlign = "center"; g.strokeStyle = "#ff5a1f"; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, 170, 120, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#f3f0e8"; g.font = `800 110px ${FONT.display}`; g.fillText("☕", w / 2, 210); g.font = `800 92px ${FONT.display}`; g.fillText("EMBER ROAST", w / 2, 410); g.font = `500 30px ${FONT.mono}`; g.fillStyle = "#ff5a1f"; g.fillText("FRESH · BOLD · YOURS", w / 2, 470); });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, fog: false, depthWrite: false, color: new THREE.Color(1.1, 1.1, 1.1) }));
  logo.position.set(10, 26, -90); scene.add(logo); S.logo = logo;

  // A2: loot clips raining down, with light pillars
  S.loot = [];
  const lootKeys = ["f00", "f02", "f01", "f07y", "f00", "f09", "f02", "f10", "f00", "f01"];
  lootKeys.forEach((k, i) => {
    const t = atlases[k].clone(); t.needsUpdate = true;
    const g = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.95, 0.95, 0.95), side: THREE.DoubleSide }));
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.02), new THREE.MeshBasicMaterial({ color: hdr(0xe8ddd0, 0.6), side: THREE.DoubleSide })); frame.position.z = -0.01; frame.scale.set(0.97, 0.95, 1);
    g.add(frame); g.add(face);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: hdr(0xd8dce8, 0.25), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    scene.add(g); scene.add(pillar);
    const ang = (i / lootKeys.length) * 2.2 - 1.1;
    const start = new THREE.Vector3(Math.sin(ang) * (5 + (i % 3) * 2), 14 + R() * 10, -6 - Math.cos(ang) * (6 + (i % 4) * 2.5));
    const hover = new THREE.Vector3(start.x * 0.5, 1.5 + (i % 3) * 0.55, start.z * 0.55 - 1.0); g.scale.setScalar(1.35);
    const tr = S.TRACKS[[2, 4, 1, 5, 3, 2, 4, 1, 5, 3][i]];
    const slot = new THREE.Vector3(tr, 0.14, -7 - i * 2.4);
    S.loot.push({ g, t, pillar, start, hover, slot, delay: i * 0.12, spin: R() * 6 });
  });
  // pop-up collectibles
  const pops = [["★", "#e9e2d4"], ["♥", "#e9e2d4"], ["SUBSCRIBE", "#ff7a45"], ["↗", "#e9e2d4"], ["→", "#e9e2d4"], ["NEW", "#e9e2d4"], ["✓", "#e9e2d4"], ["@ember.roast", "#e9e2d4"]];
  S.pops = pops.map(([s, c], i) => { const tx = textPanel(256, 128, (g, w, h) => { g.fillStyle = "rgba(18,17,15,0.85)"; roundRect(g, 6, 14, w - 12, h - 28, 26); g.fill(); g.strokeStyle = c; g.lineWidth = 2.5; roundRect(g, 6, 14, w - 12, h - 28, 26); g.stroke(); g.fillStyle = c; g.textAlign = "center"; g.font = `800 ${s.length > 3 ? 34 : 64}px ${FONT.display}`; g.fillText(s, w / 2, h / 2 + (s.length > 3 ? 12 : 22)); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: new THREE.Color(0.95, 0.95, 0.95), depthWrite: false })); sp.scale.set(0.9, 0.45, 1); scene.add(sp); return { sp, i, seed: R() }; });

  // A3: big caption screen (real ERA caption looks) + word projectiles
  const capT = atlases.f03.clone(); capT.needsUpdate = true; S.capT = capT;
  const askT = atlases.f04.clone(); askT.needsUpdate = true; S.askT = askT;
  const capScreen = new THREE.Group();
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.97), new THREE.MeshBasicMaterial({ map: capT, color: new THREE.Color(0.95, 0.95, 0.95) }));
  const csb = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.27, 0.2), slabMat); csb.position.z = -0.12; csb.castShadow = true;
  const cse = new THREE.Mesh(new THREE.BoxGeometry(7.56, 0.06, 0.24), edgeMat); cse.position.set(0, -2.15, -0.1);
  capScreen.add(csb); capScreen.add(cs); capScreen.add(cse); capScreen.position.set(0, 3.0, -12); scene.add(capScreen); S.capScreen = capScreen; S.capFace = cs;
  S.words = ["the", "hardest", "part", "is", "finding", "clients"].map((wd, i) => { const tx = textPanel(512, 128, (g, w, h) => { g.textAlign = "center"; g.font = `800 84px ${FONT.display}`; g.shadowColor = "rgba(255,200,160,0.6)"; g.shadowBlur = 14; g.fillStyle = "#f6efe4"; g.fillText(wd.toUpperCase(), w / 2, 92); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: new THREE.Color(1.15, 1.15, 1.15), depthWrite: false, transparent: true })); sp.scale.set(1.6, 0.4, 1); scene.add(sp); return { sp, i }; });

  // A4: portals (looks) along the centre track
  S.PORTALS = [["VHS", 0x8fb8d0], ["FILM BURN", 0xd9a070], ["GLITCH", 0xc08ac8], ["SPEED RAMP", 0xa8c890], ["WHIP PAN", 0xd8c890]];
  S.portals = S.PORTALS.map(([name, c], i) => {
    const g = new THREE.Group(); const z = -16 - i * 7; g.position.set(0, 0, z);
    const fm = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.25, metalness: 0.9, emissive: hdr(c, 0.55) });
    const pw = 2.6, ph = 3.4;
    [[-pw / 2, ph / 2, 0.18, ph], [pw / 2, ph / 2, 0.18, ph], [0, ph, pw + 0.18, 0.18]].forEach(([x, y, w2, h2]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.18), fm); b.position.set(x, y, 0); g.add(b); });
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uC: { value: new THREE.Color(c) }, uT: { value: 0 }, uK: { value: i } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uC; uniform float uT, uK; varying vec2 vUv; void main(){ vec2 p = vUv - 0.5; float r = length(p * vec2(1.0, 0.75)); float a = atan(p.y, p.x);
        float sw = 0.5 + 0.5 * sin(a * 5.0 + r * 18.0 - uT * 6.0 + uK); float lines = (uK < 0.5) ? 0.5 + 0.5 * sin(vUv.y * 160.0 + uT * 20.0) : 1.0;
        gl_FragColor = vec4(uC * (0.18 + 0.35 * sw) * lines * smoothstep(0.75, 0.1, r) * 0.55, 1.0); }` }));
    inner.position.y = ph / 2; g.add(inner);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: new THREE.Color(0.9, 0.9, 0.9), map: textPanel(512, 108, (gg, w, h) => { gg.textAlign = "center"; gg.font = `700 54px ${FONT.mono}`; gg.fillStyle = "#" + new THREE.Color(c).getHexString(); gg.fillText(name, w / 2, 72); }) }));
    label.position.set(0, ph + 0.5, 0); g.add(label);
    scene.add(g); return { g, inner, z, name };
  });

  // A5: colour orbs
  const ORBS = [["EMBER", 0xff5a1f], ["SIGNAL", 0x4f7bff], ["NIGHT DRIVE", 0xb04dff], ["PASTEL POP", 0xff9ed8]];
  S.orbs = ORBS.map(([n, c], i) => {
    const g = new THREE.Group();
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshBasicMaterial({ color: hdr(c, 1.1) }));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(128, "rgba(255,255,255,1)", "rgba(255,255,255,0.25)"), color: hdr(c, 0.45), blending: THREE.AdditiveBlending, depthWrite: false })); h.scale.set(0.26, 0.26, 1);
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.07), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: new THREE.Color(1.4, 1.4, 1.4), map: textPanel(512, 84, (gg, w) => { gg.textAlign = "center"; gg.font = `600 46px ${FONT.mono}`; gg.fillStyle = "#f3f0e8"; gg.fillText(n, w / 2, 58); }) }));
    lbl.position.y = -0.2; g.add(o); g.add(h); g.add(lbl); scene.add(g); return { g, c: new THREE.Color(c), i };
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 128), new THREE.MeshBasicMaterial({ color: hdr(0xff5a1f, 1.6), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; scene.add(ring); S.ring = ring;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: hdr(0xff5a1f, 0.18), transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(shell); S.shell = shell;

  // A6: phone-canyon walls of 9:16 video
  const vt = atlases.f07t.clone(); vt.needsUpdate = true; vt.wrapS = THREE.RepeatWrapping; S.vertT = vt;
  // dark glass walls, each carrying inset 9:16 screens playing the clip at normal exposure
  S.walls = [-1, 1].map((sx) => {
    const w = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.3, 16, 40), slabMat); slab.position.y = 8; w.add(slab);
    for (let k = 0; k < 4; k++) { const t2 = vt.clone(); t2.needsUpdate = true;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.04), new THREE.MeshBasicMaterial({ map: t2, color: new THREE.Color(0.62, 0.62, 0.62) }));
      scr.position.set(-sx * 0.16, 4.2, -15 + k * 8.5); scr.rotation.y = -sx * Math.PI / 2; w.add(scr); (S.wallScreens = S.wallScreens || []).push({ t: t2, k });
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 6.14), edgeMat); fr.position.set(-sx * 0.155, 4.2, -15 + k * 8.5); fr.rotation.y = -sx * Math.PI / 2; w.add(fr); }
    w.position.set(sx * 12, 0, -60); scene.add(w); return w; });

  // BOSS: the render bar
  const boss = new THREE.Group(); boss.position.set(0, -30, -130); scene.add(boss); S.boss = boss;
  const stoneTex = canvasTex(2048, 512, (g, w, h) => {
    g.fillStyle = "#5a5753"; g.fillRect(0, 0, w, h); const r = rng(77);
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${r() * 0.08})`; g.fillRect(r() * w, r() * h, 3 + r() * 10, 3 + r() * 10); }
    g.strokeStyle = "rgba(20,18,16,0.85)"; for (let c = 0; c < 26; c++) { g.lineWidth = 1 + r() * 4; g.beginPath(); let x = r() * w, y = r() < 0.5 ? 0 : h; g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (r() - 0.5) * 120; y += (y < h / 2 ? 1 : -1) * r() * 70; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = "rgba(255,255,255,0.08)"; g.font = `800 150px ${FONT.display}`; g.textAlign = "center"; g.fillText("6 HOURS REMAINING", w / 2 + 4, h / 2 + 58);
    g.fillStyle = "rgba(20,18,16,0.9)"; g.fillText("6 HOURS REMAINING", w / 2, h / 2 + 54);
  });
  const bw = 100, bh = 24, bd = 8;
  // emissive cracks + carved letters glow faintly orange from within
  const crackTex = canvasTex(2048, 512, (g, w, h) => {
    g.drawImage(stoneTex.userData.canvas, 0, 0); const id = g.getImageData(0, 0, w, h); const d = id.data;
    for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; const k = l < 40 ? 1 : 0.06; d[i] = 255 * k * 0.9; d[i + 1] = 90 * k * 0.7; d[i + 2] = 31 * k * 0.4; }
    g.putImageData(id, 0, 0);
  });
  const bossShell = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), [new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x55524e, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x302e2b, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.85, emissive: 0xffffff, emissiveMap: crackTex, emissiveIntensity: 0.45 }), new THREE.MeshStandardMaterial({ color: 0x302e2b })]);
  boss.add(bossShell); S.bossShell = bossShell;
  const fill = new THREE.Mesh(new THREE.BoxGeometry(bw - 2, bh - 3, 0.4), new THREE.MeshBasicMaterial({ color: hdr(0xff6a2a, 1.25) }));
  fill.position.z = bd / 2 + 0.25; boss.add(fill); S.bossFill = fill; S.bossDims = { bw, bh, bd };
  const bl = new THREE.PointLight(0xff5a1f, 0, 220, 1.2); bl.position.set(0, 0, 20); boss.add(bl); S.bossLight = bl;
  // voxels for the shatter
  const VX = 40, VY = 9, VZ = 3, vs = bw / VX;
  const vox = new THREE.InstancedMesh(new THREE.BoxGeometry(vs * 0.92, vs * 0.92, vs * 0.92), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.0 }), VX * VY * VZ);
  S.voxData = []; let vi = 0;
  for (let x = 0; x < VX; x++) for (let y = 0; y < VY; y++) for (let z = 0; z < VZ; z++) {
    const p = new THREE.Vector3((x - VX / 2 + 0.5) * vs, (y - VY / 2 + 0.5) * vs, (z - VZ / 2 + 0.5) * vs);
    const v = new THREE.Vector3(p.x * 0.35 + (R() - 0.5) * 14, 6 + R() * 22, 10 + R() * 40);
    S.voxData.push({ p, v, rs: new THREE.Vector3(R(), R(), R()).multiplyScalar(8), hot: R() < 0.55 });
    vox.setColorAt(vi, R() < 0.18 ? hdr(0xff6a2a, 0.9) : new THREE.Color(0x4a4744)); vi++;
  }
  vox.instanceColor.needsUpdate = true; vox.visible = false; scene.add(vox); S.vox = vox;
  // beam
  S.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: hdr(0xffa070, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  S.beam.visible = false; scene.add(S.beam);
  // pixel confetti (points)
  const cN = 2500, cp = new Float32Array(cN * 3), cc = new Float32Array(cN * 3); S.confData = [];
  const CC = [[0.7, 0.25, 0.09], [0.6, 0.6, 0.58], [0.55, 0.35, 0.15], [0.4, 0.4, 0.42]];
  for (let i = 0; i < cN; i++) { S.confData.push({ x: (R() - 0.5) * 40, y: 8 + R() * 30, z: -R() * 40 - 2, sp: 1.5 + R() * 3, ph: R() * 6 }); const c = CC[Math.floor(R() * 4)]; cc.set([c[0] * 1.3, c[1] * 1.3, c[2] * 1.3], i * 3); }
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute("position", new THREE.BufferAttribute(cp, 3)); cgeo.setAttribute("color", new THREE.BufferAttribute(cc, 3));
  S.conf = new THREE.Points(cgeo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false })); S.conf.visible = false; scene.add(S.conf);

  // EXIT: window of warm light into the bedroom (live render of the desk scene)
  const exitMat = new THREE.MeshBasicMaterial({ map: deskRT, color: new THREE.Color(1.7, 1.55, 1.4), fog: false });
  const exitWin = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), exitMat); exitWin.visible = false; scene.add(exitWin); S.exitWin = exitWin;
  const exitGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(256, "rgba(255,200,150,0.9)", "rgba(255,140,60,0.3)"), blending: THREE.AdditiveBlending, depthWrite: false, color: hdr(0xffd0a8, 0.35) }));
  exitGlow.visible = false; scene.add(exitGlow); S.exitGlow = exitGlow;
  return S;
}

// ---------- canvas UIs ----------
export function drawMoon(S, tc) {
  const g = S.moonTex.userData.g, w = 1024;
  g.clearRect(0, 0, w, w);
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, "rgba(235,232,224,0.10)"); gr.addColorStop(0.8, "rgba(220,215,205,0.07)"); gr.addColorStop(0.97, "rgba(240,236,228,0.55)"); gr.addColorStop(1, "rgba(240,236,228,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(240,236,228,0.32)"; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 60, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 60; k++) { const a = (k / 60) * Math.PI * 2; const r1 = w / 2 - 60, r2 = r1 - (k % 5 === 0 ? 34 : 14); g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r1, w / 2 + Math.sin(a) * r1); g.lineTo(w / 2 + Math.cos(a) * r2, w / 2 + Math.sin(a) * r2); g.stroke(); }
  g.fillStyle = "#efe9dd"; g.font = `500 112px ${FONT.mono}`; g.textAlign = "center"; g.shadowColor = "rgba(255,255,255,0.4)"; g.shadowBlur = 12; g.fillText(tc, w / 2, w / 2 + 40); g.shadowBlur = 0;
  g.font = `500 30px ${FONT.mono}`; g.fillStyle = "rgba(255,90,31,0.75)"; g.fillText("TIMECODE", w / 2, w / 2 - 90);
  S.moonTex.needsUpdate = true;
}
export function drawPrompt(S, text, caret, sent) {
  const g = S.promptTex.userData.g, w = 1400, h = 200;
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(24,22,20,0.72)"; roundRect(g, 8, 8, w - 16, h - 16, 40); g.fill();
  g.strokeStyle = sent ? "rgba(255,90,31,1)" : "rgba(255,140,90,0.75)"; g.lineWidth = sent ? 6 : 3; roundRect(g, 8, 8, w - 16, h - 16, 40); g.stroke();
  g.fillStyle = "rgba(255,255,255,0.06)"; roundRect(g, 14, 14, w - 28, 50, 30); g.fill();
  g.fillStyle = "#ff5a1f"; g.beginPath(); g.arc(80, h / 2, 14, 0, Math.PI * 2); g.fill();
  g.font = `500 52px ${FONT.mono}`; g.textAlign = "left"; g.fillStyle = text ? "#f3f0e8" : "rgba(243,240,232,0.38)";
  const s = text || "Describe your video…"; g.fillText(s, 130, h / 2 + 18);
  if (caret) { const tw = text ? g.measureText(text).width : 0; g.fillStyle = "#ff5a1f"; g.fillRect(134 + tw, h / 2 - 28, 5, 58); }
  g.fillStyle = sent ? "#ff5a1f" : "rgba(255,90,31,0.35)"; roundRect(g, w - 170, 44, 130, 112, 30); g.fill(); g.fillStyle = "#12110f"; g.font = `800 54px ${FONT.display}`; g.textAlign = "center"; g.fillText("↵", w - 105, h / 2 + 18);
  S.promptTex.needsUpdate = true;
}
const HOLO_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
export function drawHolo(S, lit, alpha) {
  const g = S.holoTex.userData.g, w = 1024, h = 360;
  g.clearRect(0, 0, w, h); if (alpha <= 0) { S.holoTex.needsUpdate = true; return; }
  g.globalAlpha = alpha;
  const kw = 84, gap = 10;
  HOLO_ROWS.forEach((row, ri) => { const ox = (w - row.length * (kw + gap)) / 2 + ri * 12; [...row].forEach((ch, i) => {
    const x = ox + i * (kw + gap), y = 24 + ri * (kw + gap); const on = lit[ch] || 0;
    g.fillStyle = `rgba(255,90,31,${0.08 + on * 0.7})`; roundRect(g, x, y, kw, kw, 12); g.fill(); g.strokeStyle = `rgba(255,150,100,${0.55 + on * 0.45})`; g.lineWidth = 2.5; roundRect(g, x, y, kw, kw, 12); g.stroke();
    g.fillStyle = `rgba(255,236,220,${0.6 + on * 0.4})`; g.font = `600 30px ${FONT.mono}`; g.textAlign = "center"; g.fillText(ch, x + kw / 2, y + kw / 2 + 11); }); });
  const sy = 24 + 3 * (kw + gap); const on = lit[" "] || 0; g.fillStyle = `rgba(255,90,31,${0.08 + on * 0.7})`; roundRect(g, 300, sy, 424, 60, 12); g.fill(); g.strokeStyle = "rgba(255,150,100,0.6)"; roundRect(g, 300, sy, 424, 60, 12); g.stroke();
  const en = lit["\n"] || 0; g.fillStyle = `rgba(255,90,31,${0.2 + en * 0.8})`; roundRect(g, 760, sy, 160, 60, 12); g.fill(); g.fillStyle = "#fff"; g.font = `700 28px ${FONT.mono}`; g.fillText("ENTER", 840, sy + 40);
  g.globalAlpha = 1; S.holoTex.needsUpdate = true;
}
// key centre on the holo keyboard plane (local coords in metres) for fingertip targeting
export function holoKeyPos(ch) {
  const w = 1024, h = 360, kw = 84, gap = 10;
  for (let ri = 0; ri < 3; ri++) { const i = HOLO_ROWS[ri].indexOf(ch.toUpperCase()); if (i >= 0) { const ox = (w - HOLO_ROWS[ri].length * (kw + gap)) / 2 + ri * 12; const x = ox + i * (kw + gap) + kw / 2, y = 24 + ri * (kw + gap) + kw / 2; return [(x / w - 0.5) * 0.62, (0.5 - y / h) * 0.22]; } }
  if (ch === "\n") return [(840 / w - 0.5) * 0.62, (0.5 - 330 / h) * 0.22];
  return [0, (0.5 - 330 / h) * 0.22];
}
