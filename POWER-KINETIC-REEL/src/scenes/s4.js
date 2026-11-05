// Scene 4 (f960-1320): kinetic interrogation on off-white (Three.js).
// "AND / BEFORE / YOU / ASK" left-pinned on the wall, staggered black bold with skew + mask reveals.
// Oversized 3D "?" marks fall from above and bounce as rigid bodies (deterministic 2D impulse sim,
// precomputed at setup), casting sharp shadows on the seamless cyc. A fast downward camera whip
// follows the last one (sub-frame accumulation blur); scene 5 is revealed by a red diagonal slash.
import * as THREE from "three";
import { ThreeStage, textTexture } from "../components/PerspectiveGrid.js";
import { FontLoader } from "../../vendor/addons/FontLoader.js";
import { TextGeometry } from "../../vendor/addons/TextGeometry.js";

const PK = window.PK;

export async function buildS4(root) {
  const C = PK.COL, cue = PK.cue, E = PK.E;
  const F0 = 958, F1 = 1320;
  root.style.background = C.light;
  const canvas = PK.el("canvas", {}, root);
  const st = new ThreeStage(canvas, { fov: 40, clear: 0xf4f4f6, msaa: 4 });
  const { scene, camera, renderer } = st;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const FLOOR_Y = -4.6;
  // seamless cyc: wall + floor in flat off-white, with shadow-catcher overlays
  const offWhite = new THREE.Color(C.light);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshBasicMaterial({ color: offWhite }));
  wall.position.set(0, 20, 0);
  scene.add(wall);
  const floorC = new THREE.Color("#ECECEF");
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: floorC }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, FLOOR_Y, 40);
  scene.add(floor);
  const shWall = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ opacity: 0.3, color: 0x000000 }));
  shWall.position.set(0, 20, 0.01);
  shWall.receiveShadow = true;
  scene.add(shWall);
  const shFloor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.34, color: 0x000000 }));
  shFloor.rotation.x = -Math.PI / 2;
  shFloor.position.set(0, FLOOR_Y + 0.01, 40);
  shFloor.receiveShadow = true;
  scene.add(shFloor);
  // faint seam line + orthographic grid on the floor (design-system texture)
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(80, 0.025), new THREE.MeshBasicMaterial({ color: 0xcfcfd4 }));
  seam.position.set(0, FLOOR_Y + 0.012, 0.02);
  scene.add(seam);
  const gridHelper = new THREE.GridHelper(80, 80, 0xdcdce0, 0xe2e2e6);
  gridHelper.position.set(0, FLOOR_Y + 0.015, 40);
  scene.add(gridHelper);

  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-7, 16, 14);
  sun.target.position.set(0, FLOOR_Y, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -14; sun.shadow.camera.right = 14; sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -14;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 60;
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 1.5;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d8de, 1.4));

  // ---- left-pinned lines on the wall ----
  const LINES = ["AND", "BEFORE", "YOU", "ASK"];
  const lineCues = [cue("s4.line_and"), cue("s4.line_before"), cue("s4.line_you"), cue("s4.line_ask")];
  const camPos = new THREE.Vector3(0, 0.8, 24), camLook = new THREE.Vector3(0, 0.2, 0);
  const visH = 2 * camPos.z * Math.tan(THREE.MathUtils.degToRad(20)), visW = (visH * 1080) / 1920;
  const pxU = 1080 / visW; // px per world unit at the wall
  const leftX = -visW / 2 + 70 / pxU;
  // fit: the widest line (BEFORE) spans 840 px; all lines share one cap height
  const probe = LINES.map((t) => textTexture(t, { font: "Archivo Black", size: 300, color: "#080808", pad: 20, tracking: -0.01 }));
  const capPx = 0.72 * 300;
  const maxTextPx = Math.max(...probe.map((tt) => tt.w - 40));
  const LH = ((840 / pxU) * capPx) / maxTextPx; // world cap height
  const lines = LINES.map((t, i) => {
    const tt = probe[i];
    const hWorld = (LH / capPx) * tt.h;
    const wWorld = (hWorld * tt.w) / tt.h;
    const mat = new THREE.MeshBasicMaterial({ map: tt.tex, transparent: true, depthWrite: false });
    tt.tex.wrapS = THREE.ClampToEdgeWrapping;
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0.5, 0, 0); // anchor at left edge
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 5;
    m.matrixAutoUpdate = false;
    scene.add(m);
    const pad = (20 / tt.w) * wWorld;
    return { m, tt, hWorld, wWorld, pad, y: 4.9 - i * LH * 1.28, f: lineCues[i] };
  });

  // ---- 3D question marks ----
  const font = new FontLoader().parse(window.POWER_FONTS3D.archivo);
  const qGeoBase = new TextGeometry("?", { font, size: 1, depth: 0.32, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 3 });
  qGeoBase.computeBoundingBox();
  const bb = qGeoBase.boundingBox;
  qGeoBase.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
  qGeoBase.computeVertexNormals();
  const qW = bb.max.x - bb.min.x, qH = bb.max.y - bb.min.y;
  // convex hull of the glyph outline (2D) for ground contact
  const pts = [];
  const pos = qGeoBase.attributes.position;
  for (let i = 0; i < pos.count; i += 3) pts.push([pos.getX(i), pos.getY(i)]);
  const hull = convexHull(pts);
  const redM = new THREE.MeshStandardMaterial({ color: new THREE.Color(C.red), roughness: 0.38, metalness: 0.0 });
  const blackM = new THREE.MeshStandardMaterial({ color: new THREE.Color("#111113"), roughness: 0.45, metalness: 0.0 });
  const Q = [
    { s: 3.0, x: 2.4, z: 1.4, mat: blackM, land: cue("s4.q1_land"), th0: 0.35, w0: -3.2, vx: -0.6, yaw: 0.5 },
    { s: 3.0, x: -2.0, z: 2.6, mat: redM, land: cue("s4.q2_land"), th0: -0.5, w0: 2.6, vx: 0.4, yaw: -0.6 },
    { s: 3.9, x: 1.0, z: 4.0, mat: redM, land: cue("s4.q3_land"), th0: 0.15, w0: -1.2, vx: -0.1, yaw: 0.35 },
    { s: 1.9, x: 3.6, z: 5.8, mat: blackM, land: cue("s4.q3_land") + 22, th0: 1.1, w0: 4, vx: -1, yaw: -0.9 },
    { s: 2.1, x: -3.5, z: 6.6, mat: blackM, land: cue("s4.q3_land") + 36, th0: -0.8, w0: -3.5, vx: 0.9, yaw: 0.8 },
    { s: 1.8, x: 0.0, z: 17.4, mat: redM, land: 1262, th0: 0.4, w0: -2.2, vx: 0.0, yaw: 0.3, late: true },
  ];
  const G = -70, DT = 1 / 600;
  for (const q of Q) {
    q.mesh = new THREE.Mesh(qGeoBase, q.mat);
    q.mesh.scale.setScalar(q.s);
    q.mesh.castShadow = true;
    scene.add(q.mesh);
    // simulate from release (t=0) at y0 until settled; record states
    const hullS = hull.map(([x, y]) => [x * q.s, y * q.s]);
    const m = 1, I = (m * ((qW * q.s) ** 2 + (qH * q.s) ** 2)) / 12;
    let x = q.x, y = FLOOR_Y + 13 + q.s, th = q.th0, vx = q.vx, vy = -4, w = q.w0;
    const rec = [];
    let firstContact = -1;
    for (let k = 0; k < 600 * 7; k++) {
      vy += G * DT;
      x += vx * DT; y += vy * DT; th += w * DT;
      // lowest hull point
      const c = Math.cos(th), s = Math.sin(th);
      let minY = 1e9, rx = 0, ry = 0;
      for (const [hx, hy] of hullS) { const wy = hx * s + hy * c; if (wy < minY) { minY = wy; rx = hx * c - hy * s; ry = wy; } }
      const pen = FLOOR_Y - (y + minY);
      if (pen > 0) {
        if (firstContact < 0) firstContact = k;
        y += pen;
        const vrx = vx - w * ry, vry = vy + w * rx;
        if (vry < 0) {
          const e = Math.abs(vry) > 3 ? 0.42 : 0.0;
          const jn = (-(1 + e) * vry) / (1 / m + (rx * rx) / I);
          vy += jn / m; w += (rx * jn) / I;
          const vt = vrx;
          let jt = -vt / (1 / m + (ry * ry) / I);
          jt = Math.max(-0.9 * jn, Math.min(0.9 * jn, jt));
          vx += jt / m; w += (-ry * jt) / I;
        }
        w *= 0.985; vx *= 0.985; // rolling resistance: heavy props settle instead of rolling away
      }
      // keep props on the set (soft side walls just outside the frame edges at this depth)
      const half = (24 - q.z) * Math.tan((20 * Math.PI) / 180) * (1080 / 1920) - q.s * 0.32;
      if (x > half && vx > 0) vx *= -0.3;
      if (x < -half && vx < 0) vx *= -0.3;
      rec.push([x, y, th]);
    }
    q.rec = rec;
    q.t0 = q.land - (firstContact * DT) * 60; // release frame so first contact lands on the cue
  }
  const qState = (q, f) => {
    const k = Math.round(((f - q.t0) / 60) / DT);
    if (k < 0) return null;
    return q.rec[Math.min(q.rec.length - 1, k)];
  };

  // camera: gentle drift, impact nudges, then the whip down following the last ? (f1236-1268)
  const fWhip = cue("s4.whip");
  const camY = PK.track([[960, 0.8], [fWhip, 0.6, "inOut"], [fWhip + 26, 3.6, "inOut"], [F1, 3.7, "out"]]);
  const camZ = PK.track([[960, 24], [fWhip, 23.4, "linear"], [fWhip + 26, 19.4, "inOut"], [F1, 19.2, "out"]]);
  const pitch = PK.track([[960, 0], [fWhip, 0.0], [fWhip + 26, -1.33, "inOut"], [F1, -1.36, "out"]]);
  const lineSlide = (i, f) => PK.track([[lines[i].f, -1.6], [lines[i].f + 14, 0, "out"]])(f);
  const tracks = lines.map((L) => ({
    rev: PK.track([[L.f, 0], [L.f + 12, 1, "out"]]),
    slide: PK.track([[L.f, -1.4], [L.f + 14, 0, "out"]]),
    skew: PK.track([[L.f, 0.55], [L.f + 16, 0, "out"]]),
  }));
  const shake = (f) => {
    let a = 0;
    for (const q of Q.slice(0, 3)) { const d = f - q.land; if (d >= 0 && d < 14) a += (q.s / 4) * 0.06 * Math.pow(1 - d / 14, 2); }
    const d6 = f - Q[5].land; if (d6 >= 0 && d6 < 16) a += 0.12 * Math.pow(1 - d6 / 16, 2);
    return a;
  };
  const mtx = new THREE.Matrix4(), shear = new THREE.Matrix4();
  function pose(f) {
    const sh = shake(f);
    camera.position.set(PK.noise(f * 0.8, 4) * sh, camY(f) + PK.noise(f * 0.8, 5) * sh, camZ(f));
    camera.rotation.set(0.0 + pitch(f) - 0.025, 0, 0);
    camera.updateMatrixWorld();
    lines.forEach((L, i) => {
      const T = tracks[i];
      const p = T.rev(f);
      L.m.visible = f >= L.f;
      // mask reveal: show the left p of the texture without squashing
      L.tt.tex.repeat.set(Math.max(0.001, p), 1);
      L.tt.tex.offset.set(0, 0);
      const w = L.wWorld * Math.max(0.001, p);
      mtx.makeScale(w, L.hWorld, 1);
      shear.set(1, Math.tan(T.skew(f)) * 0.0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      // skewX (italic lean) while it slides in
      shear.set(1, Math.tan(T.skew(f)), 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      const tr = new THREE.Matrix4().makeTranslation(leftX - L.pad + T.slide(f), L.y, 0.05);
      L.m.matrix.copy(tr.multiply(shear).multiply(mtx));
      L.m.matrixWorldNeedsUpdate = true;
    });
    for (const q of Q) {
      if (q.late) { poseLate(q, f); continue; }
      const s = qState(q, f);
      q.mesh.visible = !!s;
      if (!s) continue;
      q.mesh.position.set(s[0], s[1], q.z);
      const settle = PK.clamp((f - q.land) / 70);
      q.mesh.rotation.set(0.12 * (1 - settle), q.yaw * (1 - settle * 0.6) + 0.25 * Math.sin((f - q.t0) * 0.05) * (1 - settle), s[2]);
    }
  }

  // the last "?" falls past the lens and lands FLAT, face up, in front of the camera's whip-down:
  // analytic drop + 2 damped bounces, tipping backwards onto its back as it lands
  function poseLate(q, f) {
    const tl = (f - q.land) / 60; // seconds relative to first contact
    const flatY = FLOOR_Y + 0.19 * q.s;
    let y, tip;
    if (tl < 0) { y = flatY - 0.5 * G * tl * tl - 9 * tl; tip = PK.clamp(1 + tl / 0.75); }
    else {
      const v0 = 7.5, b1 = (2 * v0) / -G, v1 = v0 * 0.35, b2 = (2 * v1) / -G;
      if (tl < b1) y = flatY + v0 * tl + 0.5 * G * tl * tl;
      else if (tl < b1 + b2) { const u = tl - b1; y = flatY + v1 * u + 0.5 * G * u * u; }
      else y = flatY;
      tip = 1;
    }
    q.mesh.visible = f >= q.land - 60;
    q.mesh.position.set(q.x, y, q.z);
    const sp = Math.exp(-Math.max(0, tl) * 5);
    q.mesh.rotation.set(-Math.PI / 2 * PK.E.out(tip) + 0.25 * sp * Math.sin(tl * 30), 0, 0.22 + (1 - tip) * 1.4 + 0.06 * sp);
  }

  // red diagonal slash (drawn by scene 5's mask using this progress)
  const fSlash = cue("s4.slash");
  PK.slashP = PK.track([[fSlash, 0], [F1 + 8, 1, "inOut"]]);
  PK.themes.push({ from: 960, to: fSlash + 18, fn: () => "dark" });
  PK.impacts.push({ f: Q[0].land, rgb: 8, len: 1 }, { f: Q[2].land, rgb: 12, len: 2 }, { f: Q[5].land, rgb: 14, len: 2 });
  lines.forEach((L) => PK.impacts.push({ f: L.f + 6, rgb: 7, len: 1 }));
  PK.rumbles.push({ f: 960, amp: 8, len: 10 });
  const flashIn = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;background:#F4F4F6;opacity:0" }, root);

  PK.on((f) => {
    if (f < F0 || f > F1 + 1) return;
    const vy = Math.abs(camY(f) - camY(f - 1)) + Math.abs(pitch(f) - pitch(f - 1)) * 12;
    let qv = 0;
    for (const q of Q) { const a = qState(q, f), b = qState(q, f - 1); if (a && b) qv = Math.max(qv, Math.hypot(a[0] - b[0], a[1] - b[1]) * (q.late ? 0.4 : 0.25)); }
    const samples = Math.min(12, 1 + Math.round(vy * 10 + qv * 6));
    st.draw(pose, f, samples, PK.SHUTTER);
    // white hold from the scene-3 flash for 2 frames, then cut
    PK.css(flashIn, "opacity", (1 - PK.prog(f, 960, 966)).toFixed(3));
  });
}

function convexHull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop();
  return lo.concat(up);
}
