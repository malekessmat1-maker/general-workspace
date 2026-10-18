// LEVEL ONE — the pull: a flight through the pixels. Instanced RGB subpixels the size of buildings, clip streaks, speed lines.
import * as THREE from "three";
import { rng } from "./core.js";

export function buildTunnel(atlases) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.018);
  const S = { scene };
  const r = rng(5);
  const HALF = 3.2, LEN = 140, CELL = 0.9;
  const bar = new THREE.BoxGeometry(CELL * 0.27, CELL * 0.82, 0.12);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const perWall = Math.floor((HALF * 2) / CELL), along = Math.floor(LEN / CELL);
  const count = 4 * perWall * along * 3;
  const inst = new THREE.InstancedMesh(bar, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  let i = 0;
  const RGB = [new THREE.Color(1.0, 0.08, 0.05), new THREE.Color(0.1, 1.0, 0.2), new THREE.Color(0.12, 0.25, 1.0)];
  for (let w = 0; w < 4; w++) {
    const rotZ = (w * Math.PI) / 2;
    q.setFromEuler(new THREE.Euler(0, 0, rotZ));
    for (let a = 0; a < along; a++) for (let k = 0; k < perWall; k++) {
      // "image" intensity: bands of colour like a zoomed-in UI (orange playhead, blue clips)
      const zz = -a * CELL, xx = -HALF + (k + 0.5) * CELL;
      const big = Math.sin(a * 0.21 + k * 0.7) * 0.5 + 0.5, hot = r() < 0.07;
      const lv = [0.25 + big * 0.9 + (hot ? 1.6 : 0), 0.15 + (1 - big) * 0.7 + r() * 0.3, 0.3 + big * 0.5 + r() * 0.4];
      for (let ch = 0; ch < 3; ch++) {
        const lx = xx + (ch - 1) * CELL * 0.3;
        p.set(lx, -HALF, zz).applyAxisAngle(new THREE.Vector3(0, 0, 1), rotZ);
        // face inward: bars stand on the wall plane
        const qq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
        m.compose(p, qq, s); inst.setMatrixAt(i, m);
        c.copy(RGB[ch]).multiplyScalar(lv[ch] * 2.2); inst.setColorAt(i, c); i++;
      }
    }
  }
  inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
  scene.add(inst);
  // face-on pixel wall we burst through at the start (the screen itself)
  const wallN = 26 * 15 * 3;
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.32, 0.05), mat, wallN); i = 0;
  for (let y = 0; y < 15; y++) for (let x = 0; x < 26; x++) for (let ch = 0; ch < 3; ch++) {
    p.set((x - 12.5) * 0.4 + (ch - 1) * 0.12, (y - 7) * 0.4, 0); m.compose(p, new THREE.Quaternion(), s); wall.setMatrixAt(i, m);
    const hot = Math.abs(x - 13) < 1 ? 2.5 : 0.4 + r() * 0.6; c.copy(RGB[ch]).multiplyScalar(hot * 1.5); wall.setColorAt(i, c); i++;
  }
  wall.position.z = 1.5; scene.add(wall); S.wall = wall;
  // speed streaks
  const streakN = 260;
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.018, 4.5), new THREE.MeshBasicMaterial({ color: 0xffffff }), streakN);
  S.streakData = [];
  for (let k = 0; k < streakN; k++) {
    const ang = r() * Math.PI * 2, rad = 0.6 + r() * 2.4;
    S.streakData.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, z: -r() * LEN, sp: 0.6 + r() * 0.8 });
    c.set(r() < 0.5 ? 0xff5a1f : 0xfff1e0).multiplyScalar(4); streaks.setColorAt(k, c);
  }
  streaks.instanceColor.needsUpdate = true;
  scene.add(streaks); S.streaks = streaks;
  // clip streak panels (real ERA footage), stretched along the flight
  S.panels = [];
  const keys = Object.keys(atlases);
  for (let k = 0; k < 22; k++) {
    const t = atlases[keys[k % keys.length]].clone(); t.needsUpdate = true;
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.6, 1.6, 1.6), side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    const wsel = k % 4, off = (r() - 0.5) * 3;
    const pos = [[off, -HALF + 0.3, 0], [HALF - 0.3, off, 0], [off, HALF - 0.3, 0], [-HALF + 0.3, off, 0]][wsel];
    pm.position.set(pos[0], pos[1], -8 - k * 5.5 - r() * 3);
    pm.rotation.set(wsel % 2 === 0 ? Math.PI / 2 : 0, wsel % 2 === 1 ? Math.PI / 2 : 0, 0);
    pm.scale.set(1, 1, 1);
    scene.add(pm); S.panels.push({ m: pm, t, k });
  }
  S.LEN = LEN;
  return S;
}

export function updateTunnel(S, u, cam, atlasSeekFn) {
  // u = 0..1 progress through the flight; camera flies -Z with acceleration
  const z = -Math.pow(u, 1.6) * 110 + 1.5 * (1 - u);
  cam.position.set(Math.sin(u * 7) * 0.15, Math.cos(u * 5) * 0.12, z + 3.2);
  cam.rotation.set(0, 0, u * 1.4 + Math.sin(u * 9) * 0.05);
  cam.fov = 70 + u * 25; cam.updateProjectionMatrix();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1 + u * 3);
  S.streakData.forEach((d, k) => { let zz = d.z + u * 40 * d.sp; zz = ((zz - z) % 60) + z - 50; p.set(d.x, d.y, zz); m.compose(p, q, s); S.streaks.setMatrixAt(k, m); });
  S.streaks.instanceMatrix.needsUpdate = true;
  S.panels.forEach(({ m: pm, t, k }) => { pm.scale.set(1, 1 + u * 2.5, 1); atlasSeekFn(t, u * 1.5 + k * 0.37); });
  S.wall.visible = u < 0.2;
}
