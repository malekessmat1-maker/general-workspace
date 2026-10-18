// LEVEL ONE — the director. Every frame is a pure function of time t (seconds). HyperFrames dispatches hf-seek.
import * as THREE from "three";
import { W, H, makeRenderer, Post, clamp, lerp, inv, smooth, easeInOut, easeOut, easeIn, easeOutBack, keys, noise1, pulse, atlasTexture, atlasSeek, rng, FONT } from "./core.js";
import { loadHands, POSES, mixPose, handUniforms } from "./hands.js";
import { buildDesk, drawScreen, rebuildLine, pressKeys } from "./desk.js";
import { buildTunnel, updateTunnel } from "./tunnel.js";
import { buildWorld, drawMoon, drawPrompt, drawHolo, holoKeyPos, ACCENT } from "./world.js";

window.THREE = THREE;
const FPS = 30, DT = 1 / FPS;
const ORANGE = new THREE.Color(0xff5a1f), COLD = new THREE.Color(0x3a4656), BRIGHT = new THREE.Color(0xff6a2a).multiplyScalar(1.5);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------- section cuts (single source of truth) ----------------
const C = { DESK: 0, TUN: 9.75, BLINK: 11.0, WORLD: 11.6, EXIT_TUN: 50.3, DESK2: 51.0, END: 55.0, STING: 59.0, BLACK: 61.8, DUR: 62.0 };

let R = null; // runtime state
export async function boot(canvas) {
  await Promise.all([
    document.fonts.load(`700 40px ${FONT.display}`), document.fonts.load(`800 40px ${FONT.display}`), document.fonts.load(`500 40px ${FONT.mono}`),
    document.fonts.load(`600 40px ${FONT.mono}`), document.fonts.load(`500 40px ${FONT.sans}`), document.fonts.load(`600 40px ${FONT.sans}`), document.fonts.load(`700 40px ${FONT.sans}`),
  ]);
  const meta = await (await fetch("assets/atlas/atlas.json")).json();
  const atl = {};
  await Promise.all(Object.entries(meta).map(async ([k, [cols, rows, frames]]) => {
    const tex = await new THREE.TextureLoader().loadAsync(`assets/atlas/${k}.jpg`);
    tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(1 / cols, 1 / rows); tex.userData = { cols, rows, frames, fps: 10 }; atl[k] = tex;
  }));
  const renderer = makeRenderer(canvas);
  const post = new Post(renderer);
  const hands = await loadHands("assets/models/");
  const desk = buildDesk();
  const deskRT = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType });
  const tunnel = buildTunnel({ f03: atl.f03, f00: atl.f00, f09: atl.f09, f02: atl.f02 });
  const world = buildWorld(atl, deskRT);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.02, 600);
  const deskCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.02, 20);
  const rig = new THREE.Group();
  R = { renderer, post, hands, desk, tunnel, world, cam, deskCam, deskRT, rig, atl };
  // warm-up: compile every scene once so the first captured frame is not a shader-compile stall
  for (const s of [desk.scene, tunnel.scene, world.scene]) { s.add(rig); renderer.compile(s, cam); }
  drawMoon(world, "00:00:00:00");
  return R;
}

// ---------------- typing scripts ----------------
// finger index: 0 thumb 1 index 2 middle 3 ring 4 pinky
const LEFT_KEYS = "QWERTASDFGZXCVB12345", FINGER_OF = { Q: 4, A: 4, Z: 4, 1: 4, W: 3, S: 3, X: 3, 2: 3, E: 2, D: 2, C: 2, 3: 2, R: 1, F: 1, V: 1, T: 1, G: 1, B: 1, 4: 1, 5: 1, Y: 1, H: 1, N: 1, U: 1, J: 1, M: 1, I: 2, K: 2, ",": 2, O: 3, L: 3, ".": 3, P: 4, ";": 4, "/": 4, "-": 4, " ": 0, "\n": 4 };
function strokesFor(text, t0, t1) {
  const out = []; const n = text.length; const r = rng(text.length * 13 + Math.floor(t0 * 10));
  for (let i = 0; i < n; i++) { const ch = text[i].toUpperCase(); const t = t0 + ((i + r() * 0.3) / n) * (t1 - t0); out.push({ t, ch, hand: LEFT_KEYS.includes(ch) ? "left" : "right", f: FINGER_OF[ch] ?? 2 }); }
  return out;
}
const pressEnv = (dt) => (dt < 0 ? 0 : dt < 0.035 ? dt / 0.035 : dt < 0.075 ? 1 : dt < 0.16 ? 1 - (dt - 0.075) / 0.085 : 0);
// desk: CTRL+Z x3 then frantic typing
const DESK_STROKES = [
  ...[1.02, 1.1, 1.17, 1.24].map((t, i) => ({ t, ch: "JKL;"[i], hand: "right", f: [1, 2, 3, 4][i] })),
  ...[1.36, 1.74, 2.12].map((t) => ({ t, ch: "Z", hand: "left", f: 3 })),
  ...strokesFor("UNDO UNDO FIX", 2.3, 2.95).map((s) => ({ ...s, ch: s.ch === " " ? "SPACE" : s.ch })),
];
const PROMPTS = [
  { text: "30-second launch for my coffee brand.", t0: 18.75, t1: 20.25, enter: 20.35 },
  { text: "make the intro punchier.", t0: 38.55, t1: 39.55, enter: 39.65 },
  { text: "export.", t0: 43.05, t1: 43.6, enter: 43.72 },
];
PROMPTS.forEach((p) => { p.strokes = [...strokesFor(p.text, p.t0, p.t1), { t: p.enter, ch: "\n", hand: "right", f: 4 }]; });

function fingerPresses(strokes, t, hand) {
  const pr = [0, 0, 0, 0, 0]; const keysDown = {}; let dip = 0;
  for (const s of strokes) { const e = pressEnv(t - s.t); if (e <= 0) continue; keysDown[s.ch] = Math.max(keysDown[s.ch] || 0, e); if (s.hand === hand) { pr[s.f] = Math.max(pr[s.f], e); dip = Math.max(dip, e); } }
  return { pr, keysDown, dip };
}

// ---------------- camera (pure function of t) ----------------
function camAt(t) {
  const o = { pos: V3(0, 0, 0), pitch: 0, yaw: 0, roll: 0, fov: 55 };
  if (t < C.TUN || (t >= C.DESK2 && t < C.END) || t >= C.STING) {
    if (t < C.TUN) {
      o.pitch = keys([[0, -0.78], [2.9, -0.74], [3.75, -0.1], [5.0, -0.1], [5.4, -0.3], [5.95, -0.28], [6.35, -0.1], [7.6, -0.08], [9.0, -0.04], [9.75, 0.0]], t);
      o.yaw = keys([[0, 0.02], [2.9, -0.03], [3.75, 0], [5.0, 0], [5.4, 0.6], [5.95, 0.58], [6.35, 0.03], [9.75, 0]], t);
      const z = keys([[0, 0.52], [3.0, 0.53], [3.75, 0.36], [5.0, 0.36], [5.4, 0.42], [5.95, 0.42], [6.35, 0.35], [7.6, 0.33], [9.1, 0.12], [9.75, -0.3]], t, easeIn);
      const y = keys([[0, 0.44], [3.0, 0.44], [3.75, 0.4], [7.6, 0.39], [9.75, 0.33]], t);
      o.pos.set(0, y, z); o.fov = keys([[0, 44], [3.0, 45], [3.75, 54], [9.0, 52], [9.75, 38]], t);
      o.roll = noise1(t * 0.6) * 0.012;
      // tired breathing + tiny head sway
      o.pitch += Math.sin(t * 1.6) * 0.006; o.yaw += noise1(t * 0.4 + 3) * 0.012;
      if (t > 7.9) { const k = smooth(7.9, 9.7, t); o.roll += noise1(t * 14) * 0.025 * k; o.pitch += noise1(t * 11 + 4) * 0.02 * k; }
    } else if (t < C.END) {
      const u = t;
      o.pitch = keys([[51.0, -0.05], [51.25, -0.16], [52.9, -0.13], [53.2, -0.2], [53.65, -0.18], [53.9, -0.08], [54.3, 0.05], [54.95, 0.62]], u);
      o.yaw = keys([[51.0, 0], [52.9, 0], [53.2, 0.52], [53.55, 0.5], [53.85, 0.05], [55, 0]], u);
      o.pos.set(0, keys([[51.0, 0.52], [51.15, 0.46], [51.4, 0.48], [54.3, 0.48], [55, 0.46]], u), keys([[51, 0.6], [54.3, 0.6], [55, 0.7]], u));
      o.fov = 55; o.roll = noise1(u * 0.5) * 0.01 + (u < 51.4 ? noise1(u * 30) * 0.03 * (1 - inv(51, 51.4, u)) : 0);
      o.pitch += Math.sin(u * 1.2) * 0.005;
    } else {
      o.pos.set(0, 0.36, 0.22); o.pitch = -0.04; o.yaw = 0; o.fov = 50 - inv(C.STING, C.DUR, t) * 6; o.roll = 0;
    }
    return o;
  }
  // ----- world -----
  const base = V3(0, 1.65, 0);
  // run through the portals (ability 4)
  const runZ = (tt) => { if (tt < 29.2) return 0; if (tt < 32.16) return -(tt - 29.2) * 12.5; const z0 = -(32.16 - 29.2) * 12.5;
    if (tt < 32.72) return z0 - (tt - 32.16) * 3.5; return Math.max(-50, z0 - 0.56 * 3.5 - (tt - 32.72) * 25); };
  base.z = runZ(t);
  if (t >= 33.0) base.z = -50;
  let pitch = 0, yaw = 0, roll = 0, fov = 60;
  if (t < 16.0) {
    pitch = keys([[11.6, -0.06], [12.9, -0.04], [13.2, -0.3], [13.95, -0.28], [14.0, -0.05], [14.62, 0.0], [14.95, 0.31], [15.3, 0.3], [15.8, 0.02]], t);
    yaw = keys([[11.6, 0], [13.95, 0], [14.25, 1.05], [14.33, 1.05], [14.6, -0.95], [14.66, -0.95], [14.95, 0.1], [15.3, 0.1], [15.8, 0]], t, (u) => 1 - Math.pow(1 - u, 4));
  } else if (t < 18.6) {
    pitch = keys([[16.0, -0.45], [16.7, -0.02], [18.2, -0.04], [18.6, -0.42]], t);
  } else if (t < 22.0) {
    pitch = keys([[18.6, -0.42], [20.35, -0.42], [20.65, 0.04], [21.3, 0.16], [22.0, 0.1]], t); yaw = keys([[20.35, 0], [20.9, -0.12], [21.6, -0.22], [22, -0.05]], t);
  } else if (t < 26.0) {
    pitch = keys([[22.0, 0.1], [22.6, 0.32], [23.2, 0.08], [23.9, 0.02], [24.4, -0.32], [25.0, -0.25], [25.6, 0.0], [26, 0.02]], t); yaw = keys([[22, -0.05], [22.8, 0.12], [23.6, 0.1], [24.2, -0.15], [25.4, 0], [26, 0]], t);
  } else if (t < 29.2) {
    pitch = keys([[26, 0.02], [26.4, 0.1], [28.6, 0.08], [29.2, 0]], t); yaw = keys([[26, 0], [26.6, 0.1], [27.4, -0.02], [29.2, 0]], t);
  } else if (t < 33.0) {
    // running: head-bob + sway; whip pan at the last portal
    const f = 2.7; const bob = Math.abs(Math.sin(Math.PI * f * t));
    base.y += bob * 0.07 - 0.03; roll = Math.sin(Math.PI * f * t) * 0.025; pitch = -0.03 + bob * 0.02;
    if (t > 32.16 && t < 32.72) { fov = 60 + 14 * Math.sin(inv(32.16, 32.72, t) * Math.PI); }
    yaw = t > 32.72 ? easeInOut(inv(32.74, 33.0, t)) * Math.PI * 2 : 0;
  } else if (t < 35.0) {
    pitch = keys([[33.0, 0], [33.4, -0.12], [34.0, -0.08], [34.4, -0.25], [35, -0.02]], t); yaw = keys([[33, 0], [33.7, -0.06], [35, 0]], t);
  } else if (t < 38.0) {
    pitch = keys([[35.0, -0.02], [35.5, -0.05], [36.0, 0.24], [36.6, 0.2], [37.0, 0.05], [38, 0]], t);
    fov = keys([[35.4, 60], [35.9, 72], [36.6, 72], [37.0, 62], [37.6, 62], [37.9, 60]], t);
  } else if (t < 41.0) {
    pitch = keys([[38, 0], [38.3, -0.02], [38.55, -0.42], [39.65, -0.42], [39.8, 0.02], [41, 0.03]], t); roll = keys([[38, 0], [38.2, 0.12], [38.5, 0.04], [38.9, 0]], t);
    yaw = keys([[38, 0], [38.2, 0.06], [38.5, 0], [41, 0]], t);
    fov = t > 39.7 ? 60 - 12 * Math.exp(-(t - 39.7) * 5) : 60;
  } else if (t < 47.0) {
    pitch = keys([[41, 0.03], [42.2, 0.1], [42.9, -0.42], [43.75, -0.42], [44.1, 0.05], [45.6, 0.06], [46.2, 0.12], [47, 0.04]], t);
    const shake = smooth(41.0, 41.4, t) * (1 - smooth(42.6, 43.2, t)) + 1.6 * Math.exp(-Math.max(0, t - 45.55) * 3) * (t > 45.55 ? 1 : 0) + 0.25 * smooth(44, 45.5, t) * (t < 45.55 ? 1 : 0);
    roll = noise1(t * 22) * 0.02 * shake; pitch += noise1(t * 19 + 7) * 0.02 * shake; base.y += noise1(t * 25 + 1) * 0.03 * shake;
  } else {
    pitch = keys([[47, 0.04], [47.5, 0.0], [49.0, 0.0], [49.6, -0.03]], t);
    if (t > 49.95) { base.z -= easeIn(inv(49.95, 50.3, t)) * 2.0; fov = 60 + 20 * inv(49.95, 50.3, t); }
  }
  // standing breath + idle sway
  if (!(t >= 29.2 && t < 33.0)) { base.y += Math.sin(t * 1.4) * 0.008; pitch += Math.sin(t * 1.4 + 1) * 0.004; yaw += noise1(t * 0.35 + 9) * 0.012; roll += noise1(t * 0.3 + 2) * 0.006; }
  o.pos.copy(base); o.pitch = pitch; o.yaw = yaw; o.roll = roll; o.fov = fov;
  return o;
}
function applyCam(cam, o) { cam.position.copy(o.pos); cam.rotation.set(o.pitch, o.yaw, o.roll, "YXZ"); if (cam.fov !== o.fov) { cam.fov = o.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true); }
// screen-space smear from camera angular velocity
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function smearFor(t) {
  const a = camAt(t), b = camAt(t - DT * 0.5);
  const dyaw = a.yaw - b.yaw, dpitch = a.pitch - b.pitch;
  const fovV = (a.fov * Math.PI) / 180, fovH = 2 * Math.atan(Math.tan(fovV / 2) * (16 / 9));
  return { x: (dyaw / fovH) * 1.0, y: (-dpitch / fovV) * 1.0 };
}

// ---------------- hands ----------------
function setHand(h, parent, pos, rot, pose, visible = true) {
  if (h.group.parent !== parent) parent.add(h.group);
  h.group.visible = visible; if (!visible) return;
  h.group.position.copy(pos); h.group.rotation.set(rot[0], rot[1], rot[2]); h.setPose(pose);
}
const P = POSES;
function handsDesk(t, scene, rig) {
  const { right: Rh, left: Lh } = R.hands; const D = R.desk;
  const strokes = t < 4 ? DESK_STROKES : [];
  const L = fingerPresses(strokes, t, "left"), Rr = fingerPresses(strokes, t, "right");
  const keysDown = { ...L.keysDown, ...Rr.keysDown };
  if (t > 1.2 && t < 2.6) keysDown.CTRL = 1;
  if (t < C.TUN) {
    // left: on keyboard until the brace
    const lPose = { ...mixPose(P.typing, P.typing, 0), press: L.pr };
    if (t > 1.2 && t < 2.6) lPose.press[4] = Math.max(lPose.press[4], 0.7);
    const braceK = easeOutBack(inv(9.0, 9.18, t), 2.2);
    if (t < 9.0) {
      setHand(Lh, scene, V3(-0.085, 0.052 - L.dip * 0.004, 0.245), [-0.22, -0.18, 0.06], lPose);
      // right: typing -> mouse
      const toMouse = smooth(5.85, 6.1, t);
      const drag = smooth(6.15, 6.7, t), jig = t > 7.2 && t < 7.95 ? Math.sin(t * 46) * 0.01 * Math.sin(inv(7.2, 7.95, t) * Math.PI) : 0;
      const mx = 0.27 - drag * 0.035 + jig, mz = 0.16 - drag * 0.02;
      R.desk.mouse.position.set(mx, 0.006, mz);
      const kbPos = V3(0.085, 0.052 - Rr.dip * 0.004, 0.245), msPos = V3(mx + 0.004, 0.045, mz + 0.085);
      setHand(Rh, scene, kbPos.lerp(msPos, toMouse), [lerp(-0.22, -0.12, toMouse), lerp(0.18, 0.05, toMouse), lerp(-0.06, -0.1, toMouse)],
        { ...mixPose(P.typing, P.mouse, toMouse), press: toMouse > 0.5 ? [0, (t > 6.12 && t < 6.72 ? 0.5 : 0) + (t > 7.25 && t < 7.9 ? 0.3 * Math.abs(Math.sin(t * 30)) : 0), 0, 0, 0] : Rr.pr });
    } else {
      // brace: both hands shoot up in front of the lens
      for (const [h, s] of [[Lh, -1], [Rh, 1]]) {
        const y = lerp(-0.42, -0.12, braceK), shake = noise1(t * 30 + s) * 0.006;
        setHand(h, rig, V3(s * lerp(0.2, 0.15, braceK), y + shake, -0.34), [1.25, s * -0.15, s * -0.28], mixPose(P.typing, P.brace, clamp(braceK)));
      }
    }
  } else {
    // 03:01 — resting, then the note crumple, then hands behind the head
    const restL = V3(-0.085, 0.05, 0.25), restR = V3(0.085, 0.05, 0.25);
    const behind = easeInOut(inv(54.25, 54.85, t));
    if (t < 54.25) {
      setHand(Rh, scene, restR, [-0.2, 0.18, -0.06], P.relaxed);
      // left hand: reach the note (world), peel, bring to centre (cam space), crumple, toss
      if (t < 53.12) setHand(Lh, scene, restL, [-0.2, -0.18, 0.06], P.relaxed);
      else if (t < 53.55) {
        const k = easeInOut(inv(53.12, 53.42, t));
        const target = V3(-0.24, 0.11, -0.2);
        setHand(Lh, scene, restL.clone().lerp(target, k), [lerp(-0.2, 0.45, k), lerp(-0.18, 0.15, k), lerp(0.06, 0.3, k)], mixPose(P.relaxed, P.pinch, smooth(53.3, 53.48, t)));
      } else {
        const k = easeInOut(inv(53.55, 53.78, t)); const toss = easeIn(inv(54.0, 54.22, t));
        setHand(Lh, rig, V3(lerp(-0.25, -0.05, k) - toss * 0.25, lerp(-0.05, -0.12, k) + toss * 0.08, -0.36), [lerp(0.45, 0.4, k), 0.2, lerp(0.3, -0.4, k)],
          mixPose(P.pinch, P.fist, smooth(53.76, 53.98, t)));
      }
    } else {
      for (const [h, s] of [[Lh, -1], [Rh, 1]]) setHand(h, rig, V3(s * lerp(0.2, 0.075, behind), lerp(-0.35, 0.25, behind), -0.28), [lerp(0.3, -Math.PI / 2, behind), s * -0.25 * behind, 0], mixPose(P.relaxed, P.laced, behind), behind > 0.02 && behind < 0.98 ? true : behind >= 0.98);
    }
  }
  pressKeys(D, keysDown);
}

function handsWorld(t, rig) {
  const { right: Rh, left: Lh } = R.hands;
  let lv = false, rv = false;
  const hide = (h) => { if (h.group.parent !== rig) rig.add(h.group); h.group.visible = false; };
  // typing windows on the holo keyboard
  const pr = PROMPTS.find((p) => t > p.t0 - 0.5 && t < p.enter + 0.45);
  if (t >= 13.0 && t < 14.0) {
    // palms toward us, then turn over
    const up = easeOutBack(inv(13.0, 13.35, t), 1.2), turn = easeInOut(inv(13.45, 13.95, t));
    for (const [h, s] of [[Lh, -1], [Rh, 1]]) setHand(h, rig, V3(s * 0.12, lerp(-0.5, -0.17, up), -0.38), [lerp(1.35, 1.2, turn), s * 0.1, s * (lerp(Math.PI, 0.05, turn)) * (s > 0 ? 1 : -1) + s * 0.15], mixPose(P.relaxed, P.open, 0.6));
    lv = rv = true;
  } else if (t >= 14.0 && t < 14.15) {
    const k = inv(14.0, 14.15, t);
    for (const [h, s] of [[Lh, -1], [Rh, 1]]) setHand(h, rig, V3(s * 0.12, lerp(-0.17, -0.5, k), -0.38), [1.2, s * 0.1, s * 0.2], P.open);
    lv = rv = true;
  } else if (t >= 14.8 && t < 15.75) {
    // "...what?" — right hand, palm up
    const k = easeOutBack(inv(14.8, 15.05, t), 1.6), out = easeIn(inv(15.45, 15.75, t));
    setHand(Rh, rig, V3(0.13, lerp(-0.45, -0.15, k) - out * 0.3, -0.36), [0.35 + 0.1 * Math.sin(t * 6), -0.45, Math.PI - 0.15], P.what); rv = true;
  } else if (t >= 17.15 && t < 17.75) {
    // tired half-wave
    const k = easeOut(inv(17.15, 17.35, t)) * (1 - easeIn(inv(17.55, 17.75, t)));
    setHand(Rh, rig, V3(0.15, lerp(-0.45, -0.18, k), -0.38), [1.15, -0.1, -0.15 + Math.sin((t - 17.15) * 18) * 0.22], P.wave); rv = true;
  } else if (pr) {
    const appear = smooth(pr.t0 - 0.5, pr.t0 - 0.2, t) * (1 - smooth(pr.enter + 0.2, pr.enter + 0.45, t));
    const L = fingerPresses(pr.strokes, t, "left"), Rr = fingerPresses(pr.strokes, t, "right");
    const y = lerp(-0.42, -0.175, appear);
    setHand(Lh, rig, V3(-0.1, y - L.dip * 0.008, -0.42), [0.12, -0.2, 0.08], { ...P.typing, press: L.pr });
    setHand(Rh, rig, V3(0.1, y - Rr.dip * 0.008, -0.42), [0.12, 0.2, -0.08], { ...P.typing, press: Rr.pr });
    lv = rv = true;
    drawHolo(R.world, Object.fromEntries(Object.entries({ ...L.keysDown, ...Rr.keysDown }).map(([k, v]) => [k, v])), holoAlpha(t));
  } else if (t >= 23.5 && t < 24.3) {
    // sweep (right hand, palm out, right -> left)
    const k = easeInOut(inv(23.62, 24.05, t)), a = smooth(23.5, 23.65, t) * (1 - smooth(24.1, 24.3, t));
    setHand(Rh, rig, V3(lerp(0.32, -0.22, k), lerp(-0.4, -0.13, a) + Math.sin(k * Math.PI) * 0.03, -0.42), [1.1, lerp(-0.5, 0.4, k), -1.3], P.open); rv = true;
  } else if (t >= 27.5 && t < 28.5) {
    // two-finger swipe x2
    const a = smooth(27.5, 27.65, t) * (1 - smooth(28.35, 28.5, t)); const ph = (t - 27.65) / 0.35; const sw = ph < 0 ? 0 : (ph % 1);
    setHand(Rh, rig, V3(lerp(0.26, 0.08, easeInOut(sw)), lerp(-0.45, -0.19, a), -0.4), [1.0, 0.2, -0.25], P.twoFinger); rv = true;
  } else if (t >= 33.45 && t < 34.25) {
    // reach + grab Ember
    const k = easeInOut(inv(33.5, 33.92, t)), g = smooth(33.9, 34.0, t), back = easeIn(inv(34.05, 34.25, t));
    setHand(Rh, rig, V3(lerp(0.2, 0.11, k), lerp(-0.42, -0.1, k) - back * 0.3, lerp(-0.3, -0.62, k) + back * 0.1), [0.25, -0.1, -0.15], mixPose(P.claw, P.fist, g)); rv = true;
    handUniforms.uKnuckle.value.copy(ORANGE).multiplyScalar(2.6 + 10 * pulse(t, 34.0, 0.06));
  } else if (t >= 35.0 && t < 35.75) {
    // pinch the air
    const a = smooth(35.0, 35.15, t) * (1 - smooth(35.55, 35.75, t)); const p = smooth(35.22, 35.42, t);
    setHand(Rh, rig, V3(0.06, lerp(-0.45, -0.12, a), -0.36), [0.9, -0.3, -0.9], mixPose(P.pinchOpen, P.pinch, p)); rv = true;
  } else if (t >= 42.6 && t < 43.0) {
    // hover over the keys before "export"
    const a = smooth(42.6, 42.95, t);
    for (const [h, s] of [[Lh, -1], [Rh, 1]]) setHand(h, rig, V3(s * 0.1, lerp(-0.45, -0.2, a), -0.42), [0.12, s * 0.2, s * 0.08], P.claw);
    lv = rv = true;
  } else if (t >= 49.35 && t < 50.3) {
    // reach out and touch the light
    const k = easeInOut(inv(49.4, 49.95, t));
    setHand(Rh, rig, V3(lerp(0.2, 0.05, k), lerp(-0.4, -0.08, k), lerp(-0.32, -0.6, k)), [0.3, -0.1, -0.1], mixPose(P.relaxed, P.point, k)); rv = true;
  }
  if (!lv) hide(Lh); if (!rv) hide(Rh);
}
const holoAlpha = (t) => { for (const p of PROMPTS) { if (t > p.t0 - 0.6 && t < p.enter + 0.6) return smooth(p.t0 - 0.6, p.t0 - 0.25, t) * (1 - smooth(p.enter + 0.25, p.enter + 0.6, t)); } return 0; };

// ---------------- world state ----------------
function promptState(t) {
  // which text is on the console
  for (let i = PROMPTS.length - 1; i >= 0; i--) { const p = PROMPTS[i]; if (t >= p.t0 - 0.9) { const n = p.strokes.filter((s) => s.ch !== "\n" && s.t <= t).length; return { text: p.text.slice(0, n), sent: t >= p.enter, p }; } }
  return { text: "", sent: false, p: null };
}
const PROMPT_VIS = [[18.2, 20.75], [38.15, 40.05], [42.55, 44.1]];
function updateWorld(t, cam, rig) {
  const S = R.world;
  // accent colour (ability 5: unbranded -> Ember shockwave)
  const cold = smooth(33.0, 33.35, t) * (1 - smooth(34.05, 34.65, t));
  ACCENT.copy(ORANGE).lerp(COLD, cold);
  if (t > 34.05 && t < 35.2) ACCENT.lerp(BRIGHT, Math.sin(inv(34.05, 35.2, t) * Math.PI) * 0.8);
  S.duneMat.uniforms.uTime.value = t;
  // timecode moon counts once the world boots
  const tcS = Math.max(0, t - 15.0); const tc = `00:00:${String(Math.floor(tcS)).padStart(2, "0")}:${String(Math.floor((tcS % 1) * 30)).padStart(2, "0")}`;
  if (S._tc !== tc) { drawMoon(S, tc); S._tc = tc; }
  // monoliths play their clips; ability 1 flips; ability 7 shuffles
  S.monos.forEach((m) => {
    atlasSeek(m.tex, t * 1.0 + m.i * 0.7);
    let ry = m.ry;
    if (m.kinetic) { const order = [0, 1, 4].indexOf(m.i); ry += Math.PI * easeOutBack(inv(20.5 + order * 0.18, 21.0 + order * 0.18, t), 1.4); }
    m.g.rotation.y = ry;
    m.g.position.copy(m.base);
    if (t > 39.7 && t < 40.5 && m.i >= 4 && m.i <= 7) { const k = easeInOut(inv(39.7 + (m.i - 4) * 0.05, 40.1 + (m.i - 4) * 0.05, t)); const partner = S.monos[m.i ^ 1]; m.g.position.lerpVectors(m.base, partner.base, k); m.g.position.y = Math.sin(k * Math.PI) * 1.5; }
  });
  // A1 bars + logo
  S.bars.forEach((b, k) => { const h = (1.2 + k * 0.75) * easeOutBack(inv(20.6 + k * 0.07, 21.15 + k * 0.07, t), 1.8); b.scale.y = Math.max(0.001, h); b.position.y = h / 2; b.visible = t > 20.5 && t < 29.4; });
  const lg = easeOutBack(inv(20.95, 21.6, t), 1.5); S.logo.visible = t > 20.9 && t < 29.3; S.logo.scale.setScalar(Math.max(0.001, lg)); S.logo.material.opacity = 1 - smooth(28.6, 29.2, t);
  // A2 loot
  S.loot.forEach((L, i) => {
    const tt = t - L.delay; const vis = t > 21.9 && t < 26.5; L.g.visible = vis; L.pillar.visible = vis && tt < 24.0 && tt > 22.0;
    if (!vis) return;
    let p = new THREE.Vector3(); let rot = new THREE.Euler();
    if (tt < 23.0) { const k = easeOut(inv(22.0, 23.0, tt)); p.lerpVectors(L.start, L.hover, k); rot.set(0, L.spin * (1 - k), 0); }
    else if (t < 23.9 + i * 0.07) { p.copy(L.hover); p.y += Math.sin(t * 3 + i) * 0.08; rot.set(0, Math.sin(t + i) * 0.2, 0); }
    else { const k = easeIn(inv(23.9 + i * 0.07, 24.35 + i * 0.07, t)); p.lerpVectors(L.hover, L.slot, k); p.y += Math.sin(k * Math.PI) * 1.2; rot.set(-Math.PI / 2 * k, 0, 0); }
    L.g.position.copy(p); L.g.rotation.copy(rot);
    const lookAtCam = tt < 23.9 + i * 0.07; if (lookAtCam) { L.g.lookAt(cam.position.x, L.g.position.y, cam.position.z); }
    L.pillar.position.set(L.hover.x, 15, L.hover.z); L.pillar.material.opacity = 0.3 * smooth(22.0, 22.4, tt) * (1 - smooth(23.6, 24.0, tt));
    atlasSeek(L.t, t + i * 0.3);
  });
  S.pops.forEach((pp) => { const tt = t - 24.35 - pp.i * 0.16; const vis = tt > 0 && tt < 1.3; pp.sp.visible = vis; if (!vis) return;
    const a = (pp.seed - 0.5) * 2.4; const k = tt / 1.3; pp.sp.position.set(cam.position.x + Math.sin(a) * (2.4 - k * 1.2), cam.position.y + 0.2 + Math.cos(pp.i) * 0.6, cam.position.z - 9 + k * 10); pp.sp.material.rotation = Math.sin(tt * 3 + pp.i) * 0.2; });
  // A3 caption screen (moves for ability 7), word projectiles
  const csUp = easeOutBack(inv(25.9, 26.45, t), 1.2) * (1 - easeIn(inv(28.8, 29.15, t)));
  const csUp7 = easeOutBack(inv(37.95, 38.35, t), 1.2) * (1 - easeIn(inv(40.9, 41.3, t)));
  if (t < 33) { S.capScreen.position.set(0, lerp(-3, 3.0, csUp), -12); S.capScreen.visible = csUp > 0.001; S.capFace.material.map = S.capT; atlasSeek(S.capT, t - 26.2, true); }
  else { S.capScreen.position.set(0, lerp(-3, 3.0, csUp7), -62); S.capScreen.visible = csUp7 > 0.001; const re = t > 39.7; S.capFace.material.map = re ? S.askT : S.capT; atlasSeek(re ? S.askT : S.capT, re ? t - 39.7 + 2.2 : t - 38.0, true); }
  S.words.forEach((w) => { const t0 = 26.45 + w.i * 0.16; const k = inv(t0, t0 + 0.45, t); const vis = t > t0 && t < 27.9; w.sp.visible = vis; if (!vis) return;
    const from = V3(-6 + w.i * 0.3, 2.5 + w.i * 0.2, -9), to = V3(-1.6 + (w.i % 3) * 1.6, 1.6 - Math.floor(w.i / 3) * 0.45, -11.8);
    const e = easeIn(k); w.sp.position.lerpVectors(from, to, e); w.sp.position.y += Math.sin(e * Math.PI) * 0.8; const lock = k >= 1 ? 1 + 0.35 * Math.exp(-(t - t0 - 0.45) * 12) : 1; w.sp.scale.set(1.3 * lock, 0.33 * lock, 1);
    w.sp.material.opacity = 1 - smooth(27.5, 27.9, t); });
  // A4 portals
  S.portals.forEach((p) => { p.inner.material.uniforms.uT.value = t; p.g.visible = t > 28.6 && t < 33.2; p.g.position.y = lerp(-4, 0, easeOutBack(inv(28.7 + (p.z + 16) / -60, 29.2 + (p.z + 16) / -60, t), 1.3)); });
  // A5 orbs + shockwave
  const orbBase = V3(0, 1.6, -50.75);
  S.orbs.forEach((o) => { const vis = t > 33.05 && t < 35.0; o.g.visible = vis; if (!vis) return; const a = easeOutBack(inv(33.1 + o.i * 0.06, 33.45 + o.i * 0.06, t), 2);
    const xs = [0.11, -0.34, -0.12, 0.34][o.i]; o.g.position.set(orbBase.x + xs, orbBase.y - 0.02 + Math.sin(t * 2.2 + o.i) * 0.02, orbBase.z + (o.i === 0 ? 0.12 : 0)); o.g.scale.setScalar(Math.max(0.001, a));
    if (o.i === 0) { const g = smooth(33.9, 34.02, t); o.g.scale.multiplyScalar(1 - g); }
    else o.g.scale.multiplyScalar(1 - smooth(34.1, 34.4, t)); });
  const sw = inv(34.0, 34.9, t); S.ring.visible = S.shell.visible = t > 34.0 && t < 34.95;
  S.ring.position.set(0, 0.05, -50.6); S.ring.scale.setScalar(0.3 + easeOut(sw) * 70); S.ring.material.opacity = 1 - sw;
  S.shell.position.set(0.1, 1.5, -50.6); S.shell.scale.setScalar(0.2 + easeOut(sw) * 45); S.shell.material.opacity = 0.8 * (1 - sw);
  // A6 canyon walls
  const wallX = t < 35.4 || t > 38.0 ? 12 : keys([[35.45, 12], [35.9, 2.0], [36.6, 2.0], [37.0, 3.4], [37.5, 3.4], [37.9, 12]], t);
  S.walls.forEach((w, k) => { w.visible = t > 35.4 && t < 38.0; w.position.set((k ? 1 : -1) * wallX, 9, -60); }); atlasSeek(S.vertT, t, true);
  // boss
  const rise = easeOut(inv(41.0, 42.8, t));
  S.boss.visible = t > 40.9 && t < 45.6; S.boss.position.set(0, lerp(-30, 11.5, rise) + (t < 42.8 ? noise1(t * 30) * 0.3 : 0), -130);
  const fillK = easeInOut(inv(44.05, 45.4, t)); const { bw } = S.bossDims;
  S.bossFill.scale.x = Math.max(0.001, fillK); S.bossFill.position.x = -(bw - 2) / 2 * (1 - fillK); S.bossLight.intensity = 400 * fillK;
  S.vox.visible = t >= 45.55 && t < 48.6;
  if (S.vox.visible) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1); const dt = t - 45.55;
    S.voxData.forEach((d, i) => { const p = d.p.clone().add(S.boss.position).addScaledVector(d.v, dt); p.y -= 9.8 * dt * dt * 0.9; e.set(d.rs.x * dt, d.rs.y * dt, d.rs.z * dt); q.setFromEuler(e); m.compose(p, q, s.setScalar(Math.max(0.001, 1 - dt / 3))); S.vox.setMatrixAt(i, m); });
    S.vox.instanceMatrix.needsUpdate = true; }
  S.conf.visible = t > 45.6 && t < 49.2;
  if (S.conf.visible) { const pa = S.conf.geometry.attributes.position; const dt = t - 45.6; S.confData.forEach((d, i) => { pa.setXYZ(i, cam.position.x + d.x + Math.sin(dt * 2 + d.ph) * 0.4, d.y - dt * d.sp, cam.position.z + d.z); }); pa.needsUpdate = true; }
  // beam
  S.beam.visible = t > 43.85 && t < 45.6;
  // spark
  const sp = sparkPos(t, cam); S.spark.visible = !!sp; S.sparkL.intensity = sp ? 3 + 6 * smooth(43.8, 45.5, t) * (t < 45.6 ? 1 : 0) : 0;
  if (sp) { S.spark.position.copy(sp); const pul = 1 + 0.15 * Math.sin(t * 7); const dist = sp.distanceTo(cam.position); S.spark.scale.setScalar(Math.min(1, dist / 1.6)); S.sparkHalo.scale.setScalar(Math.min(0.5, 0.25 * Math.min(1, dist / 1.6)) * pul * (t > 43.85 && t < 45.6 ? 2.2 : 1)); S.sparkL.position.copy(sp);
    S.trail.forEach((tr, k) => { const pp = sparkPos(t - (k + 1) * 0.03, cam) || sp; tr.position.copy(pp); tr.visible = true; }); }
  else S.trail.forEach((tr) => (tr.visible = false));
  if (S.beam.visible && sp) { const a = sp.clone(), b = V3(0, S.boss.position.y, -126); const mid = a.clone().add(b).multiplyScalar(0.5); const len = a.distanceTo(b) * smooth(43.85, 44.1, t);
    S.beam.position.copy(a.clone().lerp(b, 0.5 * smooth(43.85, 44.1, t))); S.beam.scale.set(0.12 + 0.05 * Math.sin(t * 40), len, 0.12 + 0.05 * Math.sin(t * 40)); S.beam.lookAt(b); S.beam.rotateX(Math.PI / 2); }
  // prompt console + holo keyboard (camera-space)
  const pv = PROMPT_VIS.find(([a, b]) => t > a && t < b);
  if (S.prompt.parent !== rig) { rig.add(S.prompt); rig.add(S.holo); }
  if (pv) { const k = easeOutBack(inv(pv[0], pv[0] + 0.35, t), 1.3) * (1 - easeIn(inv(pv[1] - 0.3, pv[1], t))); S.prompt.visible = true; S.prompt.position.set(0, 0.07, -0.8); S.prompt.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1);
    const st = promptState(t); const caret = Math.floor(t * 3) % 2 === 0 || (st.text.length > 0 && !st.sent); const key = st.text + caret + st.sent; if (S._pk !== key) { drawPrompt(S, st.text, caret, st.sent); S._pk = key; } }
  else S.prompt.visible = false;
  const ha = holoAlpha(t); S.holo.visible = ha > 0.001; S.holo.position.set(0, -0.212, -0.56); S.holo.rotation.set(-1.15, 0, 0);
  if (S.holo.visible && !PROMPTS.find((p) => t > p.t0 - 0.5 && t < p.enter + 0.45)) drawHolo(S, {}, ha);
  // exit window
  const ew = easeOutBack(inv(49.0, 49.4, t), 1.4); S.exitWin.visible = S.exitGlow.visible = t > 49.0 && t < 50.35;
  S.exitWin.position.set(0, 1.62, -52.3); S.exitWin.scale.set(Math.max(0.001, ew), Math.max(0.001, ew), 1); S.exitGlow.position.set(0, 1.62, -52.6); S.exitGlow.scale.setScalar(5 * ew + 0.4 * Math.sin(t * 5) * ew);
  // dust drift
  S.dust.position.z = cam.position.z * 0.0; S.dust.position.x = Math.sin(t * 0.1) * 0.5; S.dust.position.y = -((t * 0.15) % 1);
  // hand rim light picks up the world's orange
  handUniforms.uRim.value.copy(ACCENT).multiplyScalar(0.38);
  S.handL.intensity = 0.6; S.handL.position.copy(cam.position).add(V3(0, -0.2, -0.6));
}
function consoleDot(cam) { return V3(-0.43, 0.07, -0.8).applyMatrix4(cam.matrixWorld); }
function sparkPos(t, cam) {
  const eye = V3(cam.position.x, 1.62, cam.position.z);
  if (t < 16.0 || t >= 49.75) return null;
  if (t < 16.65) { const k = easeOut(inv(16.0, 16.65, t)); return V3(0.0 + Math.sin(k * 6) * 0.05 * (1 - k), lerp(0.05, 1.62, k), -1.6); }
  if (t < 18.2) return V3(0, 1.62 + Math.sin(t * 2) * 0.02, -1.6);
  if (t < 18.5) { const k = easeInOut(inv(18.2, 18.5, t)); const a = consoleDot(cam); return V3(lerp(0, a.x, k), lerp(1.62, a.y, k), lerp(-1.6, a.z, k)); }
  if (t < 20.9) return consoleDot(cam); // sits in the prompt's orange dot
  if (t < 43.85) { // hovers ahead, slightly right, follows the walk
    const z = cam.position.z; const k = t < 21.4 ? easeInOut(inv(20.9, 21.4, t)) : 1;
    if (t > 38.1 && t < 40.05) return consoleDot(cam); // in the console again for ability 7
    if (t > 42.55) return consoleDot(cam);
    return V3(lerp(-0.43, 0.9, k) + Math.sin(t * 1.3) * 0.08, 1.9 + Math.sin(t * 1.7) * 0.06, z - lerp(0.79, 2.4, k));
  }
  if (t < 45.6) { return consoleDot(cam); }
  if (t < 47.0) { const k = easeInOut(inv(45.6, 47.0, t)); const a = consoleDot(cam); return V3(lerp(a.x, 0, k), lerp(a.y, 1.62, k), lerp(a.z, -51.6, k)); }
  if (t < 49.4) return V3(0, 1.62 + Math.sin(t * 2) * 0.015, -51.6);
  const k = easeIn(inv(49.4, 49.75, t)); return V3(0, 1.62, lerp(-51.6, -52.3, k));
}

// ---------------- post params per time ----------------
function postFor(t) {
  const p = { time: t, grain: 0.055, vignette: 0.55, ca: 0.0035, distort: 0.06, exposure: 1.0, fade: 0, flash: 0, lid: 0, tear: 0, vhs: 0, burn: 0, glitch: 0, bloom: 1.0, bloomThresh: 1.0, sat: 1, tint: [1, 1, 1], maskOn: 0, maskX: 0.5, maskY: 0.5, aperture: 0, focus: 2, dofMax: 0.85, taps: 1, smearX: 0, smearY: 0, radial: 0, lift: 0 };
  return p;
}

let lastSection = null;
export function renderAt(t) {
  if (!R) return;
  t = Math.max(0, Math.min(C.DUR - 1e-4, t));
  const { renderer, post, cam, rig, desk: D, world: Wd, tunnel: Tn } = R;
  const p = postFor(t);
  handUniforms.uKnuckle.value.copy(ORANGE).multiplyScalar(1.1);
  handUniforms.uRim.value.setRGB(0.05, 0.06, 0.09);

  // END CARD: 3D off (the HTML end card covers it)
  if (t >= C.END && t < C.STING) { renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); renderer.clear(); return; }

  let scene;
  if (t < C.TUN || (t >= C.DESK2 && t < C.END) || t >= C.STING) {
    scene = D.scene; const o = camAt(t); applyCam(cam, o);
    rig.position.copy(cam.position); rig.quaternion.copy(cam.quaternion); if (rig.parent !== scene) scene.add(rig);
    R.world.prompt.visible = R.world.holo.visible = false;
    const sm = smearFor(t); p.smearX = sm.x; p.smearY = sm.y;
    // monitor content
    const st = { mode: "nle", playhead: { x: 540, y: 0, color: "#ffffff", glow: 0 }, dialog: t > 3.0 && t < 5.9, cursor: [720, 300] };
    if (t < C.TUN) {
      if (t > 5.9 && t < 6.75) { const k = easeInOut(inv(6.1, 6.7, t)); st.cursor = [lerp(80, 760, k), lerp(70, 520, k)]; if (t > 6.1) st.drag = { x: st.cursor[0] - 30, y: st.cursor[1] - 10 }; }
      else if (t >= 6.75) st.cursor = [760, 520];
      st.shift = 0.045 * easeOutBack(inv(6.72, 6.95, t), 2);
      const orange = smooth(7.0, 7.45, t), drift = easeIn(inv(7.5, 8.6, t));
      const c = new THREE.Color(0xffffff).lerp(ORANGE, orange);
      st.playhead = { x: 540 + drift * 120, y: -drift * 330, rot: drift * 0.5, color: "#" + c.getHexString(), glow: orange };
      D.screenMat.uniforms.uBulge.value = keys([[7.95, 0], [8.8, 0.07], [9.4, 0.17], [9.75, 0.34]], t, easeIn);
      D.screenMat.uniforms.uHeat.value = smooth(7.9, 9.5, t); D.screenMat.uniforms.uTime.value = t; D.screenMat.uniforms.uGain.value = 1.35 + 0.7 * smooth(8.6, 9.75, t);
      // escaped playhead line bending toward the lens
      const lk = smooth(7.95, 9.2, t); D.line.visible = lk > 0.01;
      if (D.line.visible) { const a = V3(0.04, 0.33 + 0.02, -0.395); const b = V3(0.03, 0.36, lerp(-0.39, -0.15, lk)); const c2 = V3(0.0, 0.40, lerp(-0.38, 0.1, lk)); const d = V3(-0.02, 0.43, lerp(-0.37, 0.3, lk * lk));
        rebuildLine(D, [a, b.add(V3(noise1(t * 9) * 0.01, 0, 0)), c2.add(V3(0, noise1(t * 7) * 0.01, 0)), d]); }
      D.monLight.color.set(0xbfd2ff).lerp(ORANGE, smooth(7.9, 9.4, t)); D.monLight.intensity = 1.4 + 0.5 * smooth(8.2, 9.75, t);
      D.fill.intensity = 0;
      handUniforms.uKnuckle.value.copy(ORANGE).multiplyScalar(1.1 + 3 * smooth(8.95, 9.1, t) * (1 + 0.3 * Math.sin(t * 40)));
      p.fade = 1 - smooth(1.0, 1.7, t);
      p.aperture = 0.55; p.focus = keys([[0, 0.55], [3.0, 0.55], [3.7, 0.78], [5.0, 0.78], [5.4, 0.7], [5.95, 0.7], [6.35, 0.76], [7.6, 0.74], [9.1, 0.53]], t);
      p.ca = 0.0035 + 0.02 * smooth(8.2, 9.75, t); p.distort = 0.06 + 0.35 * smooth(8.4, 9.75, t); p.exposure = 1 + 0.25 * smooth(9.4, 9.75, t);
      p.vignette = 0.6 + 0.25 * smooth(8.0, 9.4, t); p.flash = 0.7 * smooth(9.62, 9.75, t);
      D.lamp.intensity = 0.9; D.hemi.intensity = 0.35;
    } else if (t < C.END) {
      st.mode = "finished"; st.atlas = R.atl.f03; st.local = t - 51.0;
      D.screenMat.uniforms.uBulge.value = 0; D.screenMat.uniforms.uHeat.value = 0; D.screenMat.uniforms.uGain.value = 0.95; D.line.visible = false;
      D.monLight.color.set(0xffd7b0); D.monLight.intensity = 1.8; D.fill.intensity = 0; D.lamp.intensity = 1.1; D.hemi.intensity = 0.4;
      p.aperture = 0.5; p.focus = keys([[51, 1.02], [53.0, 1.02], [53.3, 0.8], [53.6, 0.4], [54.2, 0.4], [54.6, 1.2]], t);
      p.tint = [1.04, 1.0, 0.95];
      // thud blink
      p.lid = t < 51.3 ? Math.sin(inv(51.05, 51.3, t) * Math.PI) : 0;
    } else {
      st.mode = "stinger"; const msg = "ready for level 2?"; const n = Math.floor(clamp((t - 59.45) / 1.35) * msg.length); st.text = msg.slice(0, n);
      st.caret = Math.floor(t * 2.5) % 2 === 0; st.flick = t > 60.95 && t < 61.75 ? (Math.sin(t * 61) > 0.1 ? 1 : 0.15) : 0;
      D.screenMat.uniforms.uGain.value = 1.2; D.screenMat.uniforms.uBulge.value = 0; D.screenMat.uniforms.uHeat.value = 0; D.line.visible = false;
      D.monLight.color.set(0x8090c0); D.monLight.intensity = 0.9 + 1.2 * st.flick; D.lamp.intensity = 0.0; D.hemi.intensity = 0.2; D.bulb.visible = false; D.fill.intensity = 0;
      p.fade = Math.max(1 - smooth(59.0, 59.5, t), t >= C.BLACK ? 1 : 0); p.aperture = 0.4; p.focus = 1.05; p.vignette = 0.8;
      R.hands.left.group.visible = R.hands.right.group.visible = false;
    }
    if (t < C.STING) { D.bulb.visible = true; }
    drawScreen(D, st);
    if (t < C.STING) handsDesk(t, scene, rig); else { if (R.hands.left.group.parent) R.hands.left.group.visible = false; if (R.hands.right.group.parent) R.hands.right.group.visible = false; pressKeys(D, {}); }
    if (t >= C.DESK2 && t < C.END) {
      // the note: peeled + crumpled
      const peel = t > 53.42;
      if (!peel) { D.note.position.copy(D.noteHome); D.note.rotation.set(0, 0, 0.12); D.note.scale.setScalar(1); D.note.visible = true; D.ball.visible = false; }
      else {
        rig.updateMatrixWorld(true); const L = R.hands.left.group; L.updateMatrixWorld(true);
        const tip = V3(0.0, 0.02, -0.11).applyMatrix4(L.matrixWorld); tip.lerp(cam.position, 0.12);
        const crumple = smooth(53.76, 53.98, t);
        D.note.visible = crumple < 0.6; D.note.position.copy(tip); D.note.lookAt(cam.position); D.note.scale.setScalar(Math.max(0.001, 1.3 * (1 - crumple)));
        D.ball.visible = crumple > 0.3; D.ball.position.copy(tip); D.ball.scale.setScalar(Math.max(0.001, crumple * 1.1));
        if (t > 54.0) { const k = t - 54.0; D.ball.position.add(V3(-1.2 * k, 0.6 * k - 4 * k * k, 0.2 * k)); D.ball.rotation.set(k * 9, k * 7, 0); }
      }
    }
    if (t >= C.DESK2 && t < C.END && t < 51.0) { }
  } else if ((t >= C.TUN && t < C.BLINK) || (t >= C.EXIT_TUN && t < C.DESK2)) {
    scene = Tn.scene;
    const u = t < C.BLINK ? inv(C.TUN, C.BLINK, t) : 1 - inv(C.EXIT_TUN, C.DESK2, t) * 0.92;
    updateTunnel(Tn, u, cam, atlasSeek); cam.updateMatrixWorld(true);
    if (rig.parent !== scene) scene.add(rig); R.hands.left.group.visible = R.hands.right.group.visible = false; R.world.prompt.visible = R.world.holo.visible = false;
    p.radial = 0.04 + 0.1 * (t < C.BLINK ? u : 1 - u); p.taps = 10; p.tear = 0.45; p.ca = 0.018; p.distort = 0.22; p.vhs = 0.4; p.bloom = 0.9; p.bloomThresh = 1.4;
    p.flash = t < C.BLINK ? Math.max(0.7 * (1 - smooth(9.75, 9.88, t)), smooth(10.8, 11.0, t)) : Math.max(0.7 * (1 - smooth(50.3, 50.42, t)), smooth(50.85, 51.0, t));
  } else if (t >= C.BLINK && t < C.WORLD) {
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); renderer.clear(); return;
  } else {
    scene = Wd.scene; const o = camAt(t); applyCam(cam, o);
    rig.position.copy(cam.position); rig.quaternion.copy(cam.quaternion); if (rig.parent !== scene) scene.add(rig);
    updateWorld(t, cam, rig);
    handsWorld(t, rig);
    const sm = smearFor(t); p.smearX = sm.x; p.smearY = sm.y;
    // eyes open (with a heavy half-blink), focus pull near -> far
    p.lid = t < 12.4 ? keys([[11.6, 1], [11.85, 0.15], [11.97, 0.55], [12.2, 0.0]], t) : 0;
    p.aperture = 0.6 * (1 - smooth(11.7, 12.6, t)) + 0.25; p.focus = keys([[11.6, 0.3], [12.6, 12], [13.0, 0.5], [13.95, 0.5], [14.1, 20], [16.6, 1.6], [18.6, 0.8], [20.6, 0.8], [20.9, 25]], t);
    if (t > 21 && t < 49) p.focus = keys([[21, 25], [22, 14], [26, 12], [29, 20], [33, 1.0], [35, 1.0], [35.5, 20], [38.2, 0.8], [39.8, 12], [41, 80], [43, 0.8], [43.8, 80], [47.0, 1.7]], t);
    p.dofMax = 0.6;
    p.bloom = 1.1; p.grain = 0.05; p.vignette = 0.5;
    // blink transitions + looks
    p.lid = Math.max(p.lid, Math.sin(clamp(inv(22.0, 22.12, t)) * Math.PI) * (t < 22.12 ? 1 : 0));
    if (t > 30.48 && t < 31.04) { p.vhs = 1; p.tear = 0.18; p.sat = 0.8; p.tint = [1.05, 0.95, 1.1]; }
    if (t > 31.04 && t < 31.6) { p.burn = Math.sin(inv(31.04, 31.6, t) * Math.PI) * 1.2; p.tint = [1.08, 0.98, 0.88]; }
    if (t > 31.6 && t < 32.16) { p.glitch = 1; p.ca = 0.02; p.tear = 0.3; }
    if (t > 32.16 && t < 32.72) { p.sat = 1.35; p.exposure = 1.1; }
    const flashAt = [30.48, 31.04, 31.6, 32.16, 32.72].reduce((a, x) => Math.max(a, 0.6 * Math.exp(-Math.abs(t - x) * 14)), 0);
    p.flash = Math.max(flashAt, 0.7 * pulse(t, 34.02, 0.05), 0.4 * pulse(t, 39.7, 0.04), 0.9 * Math.exp(-Math.max(0, t - 45.55) * 5) * (t > 45.55 ? 1 : 0), 0.6 * pulse(t, 20.38, 0.05));
    if (t > 49.95) p.flash = Math.max(p.flash, smooth(50.05, 50.3, t)), p.radial = 0.2 * inv(49.95, 50.3, t), p.taps = 8;
    // world goes desaturated before the brand shockwave
    const cold = smooth(33.0, 33.35, t) * (1 - smooth(34.05, 34.65, t)); p.sat = lerp(p.sat, 0.45, cold);
    // format folding mask (ability 6)
    if (t > 35.45 && t < 37.95) { p.maskOn = 1; p.maskX = keys([[35.45, 0.5], [35.9, 0.158], [36.6, 0.158], [37.05, 0.281], [37.5, 0.281], [37.95, 0.5]], t, (u) => easeOutBack(u, 1.1)); p.maskY = 0.5; }
    if (t > 29.2 && t < 33.0 || t > 41 && t < 47) { if (Math.abs(p.smearX) + Math.abs(p.smearY) > 0.004) p.taps = 9; }
    if (t > 32.72 && t < 33.0) p.taps = 12;
    // render the bedroom into the exit window
    if (t > 49.0 && t < 50.35) {
      const dc = R.deskCam; dc.position.set(0, 0.44, 0.45); dc.rotation.set(-0.16, 0, 0); dc.updateMatrixWorld(true);
      D.monLight.color.set(0xffd7b0); D.monLight.intensity = 1.8; D.lamp.intensity = 2.2; drawScreen(D, { mode: "finished", atlas: R.atl.f03, local: 0.5 });
      R.hands.left.group.visible = R.hands.right.group.visible; // unaffected
      const lv = R.hands.left.group.visible, rv = R.hands.right.group.visible; const lp = R.hands.left.group.parent, rp = R.hands.right.group.parent;
      D.scene.remove(rig); renderer.setRenderTarget(R.deskRT); renderer.render(D.scene, dc); renderer.setRenderTarget(null); Wd.scene.add(rig);
    }
  }
  if (Math.abs(p.smearX) + Math.abs(p.smearY) > 0.003 && p.taps < 6) p.taps = 7;
  post.render(scene, cam, p);
}
