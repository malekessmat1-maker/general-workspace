// 7.2: the performer: one actor's whole body at time t, as a pure function of t. It combines the walk (footprints,
// pelvis), analytic leg IK (knees toward the walking direction; the pelvis lowered just enough that both ankles are in
// reach, so planted feet never slide), arm swing and gesture strokes, the spine's lean and counter-rotation, breathing,
// gaze (eyes, lids, head recruitment) and the face (visemes + emotion + blinks). perform3d gives the bone rotations for
// the 3D skeleton (bind pose = identity, world-aligned bones); perform2d gives the same performance as 2D bone angles.

import { GAITS, planWalk, pathOf } from './gaits.js';
import { twoBoneIK } from './ik.js';
import { planGaze, gazeWeights } from './gaze.js';
import { planGestures, gestureAt } from './gestures.js';
import { breath } from './springs.js';
import { layerEmotion } from '../lipsync/emotions.js';

// --- small vector / quaternion kit (quaternions as [x, y, z, w]) ---
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const qId = () => [0, 0, 0, 1];
export const qAxis = (ax, a) => { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; };
export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qInv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qRot = (q, v) => { const p = qMul(qMul(q, [v[0], v[1], v[2], 0]), qInv(q)); return [p[0], p[1], p[2]]; };
export function qFromTo(a, b) {
  const u = norm(a), v = norm(b), d = dot(u, v);
  if (d < -0.999999) { let ax = cross([1, 0, 0], u); if (len(ax) < 1e-6) ax = cross([0, 1, 0], u); return qAxis(norm(ax), Math.PI); }
  const c = cross(u, v), q = [c[0], c[1], c[2], 1 + d], l = Math.hypot(...q);
  return q.map((x) => x / l);
}
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const D = Math.PI / 180;

// Arm targets in the chest's frame (character faces +Z, +X is its left): s = forward swing, out = abduction,
// e = elbow flex (forward). Mirrored for the right arm.
function armDirs(side, s, out, e) {
  const sx = side === 'left' ? 1 : -1;
  const up = norm([sx * Math.sin(out), -Math.cos(s) * Math.cos(out), Math.sin(s) * Math.cos(out)]);
  const fo = norm([sx * Math.sin(out) * 0.7, -Math.cos(s + e), Math.sin(s + e)]);
  return { up, fo };
}
const GESTURE_POSE = {
  beat: { s: 0.5, out: 0.28, e: 1.25 },
  deictic: { s: 1.25, out: 0.12, e: 0.12 },
  iconic: { s: 0.6, out: 0.5, e: 0.95 },
  metaphoric: { s: 0.55, out: 0.42, e: 1.1 },
};

/**
 * A performance for one actor. rig: { joints, m } (the skeleton's joints, from jointsFor / buildCharacter3d B.rig).
 * opts: { gait, path: [[x, z], ...] (none: standing), t0, seed, duration, speech: { track (mouthTrack), words:
 * [{ word, t0, t1, rms }] }, emotion, emotionIntensity, listener: { yaw, pitch } (deg), gestureGain, blinkRate }.
 */
export function createPerformance(rig, opts = {}) {
  const J = rig.joints, m = rig.m || {};
  const H = m.H || J.head[1] / 0.9;
  const gaitId = opts.gait || 'normal';
  const g = GAITS[gaitId] || GAITS.normal;
  const seed = opts.seed || 'actor';
  const scale = H / 1.75;
  const path = opts.path && opts.path.length > 1 ? pathOf(opts.path) : null;
  const walk = path ? planWalk(gaitId, path, { t0: opts.t0 || 0, seed, scale, finalHeading: opts.finalHeading == null ? null : opts.finalHeading }) : null;
  const speaking = opts.speech && opts.speech.words && opts.speech.words.length ? [[opts.speech.words[0].t0, opts.speech.words[opts.speech.words.length - 1].t1]] : [];
  const duration = opts.duration || Math.max(walk ? walk.end + 0.5 : 0, speaking.length ? speaking[0][1] + 1 : 0, 4);
  const gaze = planGaze(duration, { seed: seed + ':gaze', speaking, listener: opts.listener || { yaw: 0, pitch: 0 }, blinkRate: opts.blinkRate == null ? 0.3 : opts.blinkRate });
  const gestures = opts.speech && opts.speech.words ? planGestures(opts.speech.words, { gain: opts.gestureGain == null ? 1 : opts.gestureGain, seed: [...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) }) : [];
  const legs = {};
  for (const sd of ['left', 'right']) {
    const hip = J[sd + 'UpperLeg'], knee = J[sd + 'LowerLeg'], ank = J[sd + 'Foot'];
    legs[sd] = { hipOff: sub(hip, J.hips), l1: len(sub(knee, hip)), l2: len(sub(ank, knee)), d1: norm(sub(knee, hip)), d2: norm(sub(ank, knee)), ankleH: ank[1], stand: [ank[0], ank[2]] };
  }
  const footLen = len(sub(J.leftToes, J.leftFoot));
  return { rig, J, H, g, gaitId, walk, gaze, gestures, legs, footLen, duration, seed, opts, speaking };
}

/** The feet and pelvis at t (world, metres) with the pelvis lowered until both ankles are in reach. */
function lowerBody(P, t) {
  const { J, g, walk, legs, footLen } = P;
  const hipH = J.hips[1];
  let pel, feet = {};
  if (walk) {
    pel = walk.pelvisAt(t, hipH);
    for (const sd of ['left', 'right']) feet[sd] = walk.footAt(sd, t);
  } else {
    const sw = 0.012 * Math.sin(2 * Math.PI * 0.11 * t + 1.3);
    pel = { x: sw, y: hipH - (g.kneeFlex || 0) - (g.pelvisDrop || 0) + (g.hover ? g.hover + 0.03 * Math.sin(t * 2.1) : 0), z: 0, yaw: 0, heading: 0, roll: 0.02 * Math.sin(2 * Math.PI * 0.11 * t + 1.3), phase: 0 };
    for (const sd of ['left', 'right']) { const L = legs[sd]; const w = (sd === 'left' ? 1 : -1) * Math.max(0, g.bos / 2 - Math.abs(L.stand[0])); feet[sd] = { x: L.stand[0] + w, y: 0, z: L.stand[1], pitch: 0, heading: 0, stance: true }; }
  }
  if (g.seated) pel.y = P.opts.seatHeight != null ? P.opts.seatHeight + 0.07 * P.H / 1.75 : J.leftLowerLeg[1] + 0.06 * P.H / 1.75;
  const hipsQ = qMul(qAxis(Y, pel.yaw), qMul(qAxis(Z, pel.roll || 0), qAxis(X, (g.lean || 0) * D * 0.25)));
  const ankles = {};
  for (const sd of ['left', 'right']) {
    const f = feet[sd], L = legs[sd];
    if (g.hover) { const hj = add([pel.x, pel.y, pel.z], qRot(hipsQ, L.hipOff)); ankles[sd] = add(hj, qRot(qAxis(Y, pel.yaw), [0, -(L.l1 + L.l2) * 0.97, 0.06 + 0.04 * Math.sin(t * 1.7 + (sd === 'left' ? 0 : 1))])); continue; }
    if (g.seated) { const hj = add([pel.x, pel.y, pel.z], qRot(hipsQ, L.hipOff)); const fw = qRot(qAxis(Y, pel.yaw), [0, 0, L.l1 * 0.95]); ankles[sd] = [hj[0] + fw[0], Math.max(L.ankleH, hj[1] - L.l2 * 0.98), hj[2] + fw[2]]; continue; } // (a high stool: the feet rest on its rung)
    const lift = f.pitch > 0 ? Math.sin(f.pitch) * footLen * 0.75 : 0;
    ankles[sd] = [f.x, L.ankleH + f.y + lift, f.z];
  }
  // pelvis lowering: at most a few centimetres; keeps every planted ankle within 99.6% of full reach
  if (!g.hover && !g.seated) {
    for (let it = 0; it < 2; it++) for (const sd of ['left', 'right']) {
      const L = legs[sd], reach = (L.l1 + L.l2) * 0.996;
      const hj = add([pel.x, pel.y, pel.z], qRot(hipsQ, L.hipOff)), d = sub(ankles[sd], hj);
      const h2 = d[0] * d[0] + d[2] * d[2];
      if (h2 + d[1] * d[1] > reach * reach && h2 < reach * reach) pel.y -= Math.max(0, -d[1] - Math.sqrt(reach * reach - h2));
    }
  }
  return { pel, feet, ankles, hipsQ };
}

/**
 * The 3D pose at t: { position (hips), global: { bone: quat }, local: { bone: quat }, expression, ankles, feet, pel }.
 * local rotations are what bone.quaternion takes; position is the hips bone's.
 */
export function perform3d(P, t) {
  const { J, g, legs } = P;
  const { pel, feet, ankles, hipsQ } = lowerBody(P, t);
  const G = { hips: hipsQ };
  const ph = pel.phase || 0;
  const walking = !!P.walk && t >= P.walk.t0 && t <= P.walk.end;
  // the spine: lean (forward), thorax counter-rotation, swagger's shoulder roll, breathing, combat crouch
  const lean = (g.lean || 0) * D, counter = walking ? -(g.thorax || 0) * D * Math.sin(2 * Math.PI * ph) : 0;
  const br = breath(t, walking ? 1.4 : 1);
  const roll = g.shoulderRoll ? g.shoulderRoll * D * Math.sin(2 * Math.PI * ph) : 0;
  G.spine = qMul(G.hips, qMul(qAxis(Y, counter * 0.3), qAxis(X, lean * 0.3)));
  G.chest = qMul(G.spine, qMul(qAxis(Y, counter * 0.35), qAxis(X, lean * 0.3 - (g.chestLift || 0) * 0.3)));
  G.upperChest = qMul(G.chest, qMul(qAxis(Y, counter * 0.35), qMul(qAxis(Z, roll * 0.5), qAxis(X, lean * 0.15 - 0.012 * br))));
  // the head: gaze recruitment, a nod on beats, and enough counter-pitch to keep the eyes on the horizon
  const gz = P.gaze.at(t);
  const ge = gestureAt(P.gestures, t);
  const nod = ge && ge.e.type === 'beat' && ge.phase === 'stroke' ? 3 * D : 0;
  G.neck = qMul(G.upperChest, qAxis(X, -lean * 0.35));
  G.head = qMul(G.neck, qMul(qAxis(Y, gz.headYaw * D), qAxis(X, -gz.headPitch * D + nod - lean * 0.25)));
  // legs: two-bone IK with the knee toward the heading
  const fwdW = qRot(qAxis(Y, pel.heading || pel.yaw || 0), Z);
  for (const sd of ['left', 'right']) {
    const L = legs[sd];
    const hj = add([pel.x, pel.y, pel.z], qRot(hipsQ, L.hipOff));
    const pole = add(add(hj, mul(fwdW, 1)), [0, -0.3, 0]);
    const ik = twoBoneIK(hj, L.l1, L.l2, ankles[sd], g.seated ? add(hj, add(mul(fwdW, 1), [0, 0.6, 0])) : pole);
    const up = qMul(qFromTo(qRot(G.hips, L.d1), sub(ik.mid, hj)), G.hips);
    G[sd + 'UpperLeg'] = up;
    G[sd + 'LowerLeg'] = qMul(qFromTo(qRot(up, L.d2), sub(ik.end, ik.mid)), up);
    const f = feet[sd];
    G[sd + 'Foot'] = g.hover ? qMul(qAxis(Y, pel.yaw), qAxis(X, 0.5)) : qMul(qAxis(Y, f.heading || 0), qAxis(X, g.seated ? 0 : f.pitch || 0));
    L._ik = ik;
  }
  // arms: hang + swing (opposite the same-side leg), the gait's style, then gesture strokes on top
  for (const sd of ['left', 'right']) {
    const sw = walking ? (g.armSwing || 0) * Math.cos(2 * Math.PI * ph) * (sd === 'left' ? -1 : 1) : 0;
    let s = sw + 0.04, out = 0.11, e = 0.18 + Math.max(0, sw) * 0.6;
    if (g.elbow) e = g.elbow * D;
    if (g.guard) { s = 0.75; out = 0.22; e = 1.95; }
    if (g.cane && sd === 'right') { s = 0.32; out = 0.18; e = 0.35; }
    if (g.balanceArm) { out = 0.32 + 0.12 * Math.sin(t * 2.3 + (sd === 'left' ? 0 : 2)); e = 0.35; }
    if (g.seated) { s = 0.35; out = 0.1; e = 1.0; }
    let { up, fo } = armDirs(sd, s, out, e);
    if (ge && (ge.e.hand === sd || ge.e.type === 'iconic' || ge.e.type === 'metaphoric')) {
      const gp = GESTURE_POSE[ge.e.type], k = Math.min(1, ge.k);
      const a = armDirs(sd, gp.s, gp.out, gp.e);
      up = norm(lerp3(up, a.up, k)); fo = norm(lerp3(fo, a.fo, k));
    }
    const d0u = norm(sub(J[sd + 'LowerArm'], J[sd + 'UpperArm'])), d0f = norm(sub(J[sd + 'Hand'], J[sd + 'LowerArm']));
    const base = G.upperChest;
    G[sd + 'Shoulder'] = base;
    const ua = qMul(qFromTo(qRot(base, d0u), qRot(base, up)), base);
    G[sd + 'UpperArm'] = ua;
    const la = qMul(qFromTo(qRot(ua, d0f), qRot(base, fo)), ua);
    G[sd + 'LowerArm'] = la;
    G[sd + 'Hand'] = la;
    // a cane hangs from the fist along the grip's -w (the bind pose's backward axis): turn the wrist so it stands on
    // the floor a little ahead of the foot
    if (g.cane && sd === 'right') G.rightHand = qMul(qFromTo(qRot(la, [0, 0, -1]), qRot(qAxis(Y, pel.yaw), norm([0.05, -1, 0.1]))), la);
  }
  // locals from globals
  const local = {};
  const parentOf = { spine: 'hips', chest: 'spine', upperChest: 'chest', neck: 'upperChest', head: 'neck', leftShoulder: 'upperChest', rightShoulder: 'upperChest', leftUpperArm: 'leftShoulder', rightUpperArm: 'rightShoulder', leftLowerArm: 'leftUpperArm', rightLowerArm: 'rightUpperArm', leftHand: 'leftLowerArm', rightHand: 'rightLowerArm', leftUpperLeg: 'hips', rightUpperLeg: 'hips', leftLowerLeg: 'leftUpperLeg', rightLowerLeg: 'rightUpperLeg', leftFoot: 'leftLowerLeg', rightFoot: 'rightLowerLeg' };
  local.hips = G.hips;
  for (const [b, p] of Object.entries(parentOf)) local[b] = qMul(qInv(G[p]), G[b]);
  // the face: visemes + emotion, then the eyes (gaze, lids, blinks)
  const sp = P.opts.speech && P.opts.speech.track ? P.opts.speech.track.weightsAt(t) : {};
  const expression = layerEmotion(sp, P.opts.emotion || 'neutral', P.opts.emotionIntensity == null ? 1 : P.opts.emotionIntensity);
  const gw = gazeWeights(gz);
  for (const [k, v] of Object.entries(gw)) expression[k] = k.startsWith('eyeBlink') ? Math.min(1, Math.max(expression[k] || 0, v)) : v;
  return { position: [pel.x, pel.y, pel.z], global: G, local, expression, ankles, feet, pel, gaze: gz, gesture: ge };
}

/** Puts a pose on a built 3D character (buildCharacter3d result). */
export function applyPose3d(character, pose) {
  const B = character.bones;
  B.hips.position.set(pose.position[0], pose.position[1] + (character.soleHeight || 0), pose.position[2]); // shoes lift the body
  for (const [b, q] of Object.entries(pose.local)) if (B[b]) B[b].quaternion.set(q[0], q[1], q[2], q[3]);
  if (character.setExpression) {
    // the face keeps its state between calls, so every shape the pose leaves out goes back to 0
    const w = {};
    for (const k of character.ARKIT || []) w[k] = 0;
    character.setExpression(Object.assign(w, pose.expression));
  }
}

/** Forward kinematics of a pose (world joint positions), for tests and QA. */
export function jointsOf(P, pose) {
  const J = P.J, W = { hips: pose.position };
  const chain = [['spine', 'hips'], ['chest', 'spine'], ['upperChest', 'chest'], ['neck', 'upperChest'], ['head', 'neck'], ['leftShoulder', 'upperChest'], ['rightShoulder', 'upperChest'], ['leftUpperArm', 'leftShoulder'], ['rightUpperArm', 'rightShoulder'], ['leftLowerArm', 'leftUpperArm'], ['rightLowerArm', 'rightUpperArm'], ['leftHand', 'leftLowerArm'], ['rightHand', 'rightLowerArm'], ['leftUpperLeg', 'hips'], ['rightUpperLeg', 'hips'], ['leftLowerLeg', 'leftUpperLeg'], ['rightLowerLeg', 'rightUpperLeg'], ['leftFoot', 'leftLowerLeg'], ['rightFoot', 'rightLowerLeg']];
  for (const [b, p] of chain) W[b] = add(W[p], qRot(pose.global[p], sub(J[b], J[p])));
  return W;
}

/**
 * The same performance as 2D bone angles (rad, counter-clockwise, y up) for character2d.setPose, plus the root
 * offset, the head turn and the expression. The 2D rig faces the camera: legs and arms swing in the picture plane
 * toward the direction of travel on screen (a paper-cut walk), knees bend as the 3D IK bends them.
 */
export function perform2d(P, t, { screenDir = null } = {}) {
  const p3 = perform3d(P, t);
  const { g } = P;
  const heading = p3.pel.heading || 0;
  const dirSign = screenDir != null ? screenDir : Math.abs(Math.sin(heading)) > 0.3 ? Math.sign(Math.sin(heading)) : 0;
  const pose = {};
  const fwd = [Math.sin(heading), 0, Math.cos(heading)];
  for (const sd of ['left', 'right']) {
    const L = P.legs[sd], ik = L._ik;
    const hj = add(p3.position, qRot(p3.global.hips, L.hipOff));
    const f = dot(sub(p3.ankles[sd], hj), fwd);
    const knee = Math.PI - ik.angles.beta;
    pose[sd + 'UpperLeg'] = (dirSign || 0) * Math.atan2(f, L.l1 + L.l2) + (g.seated ? (sd === 'left' ? 0.25 : -0.25) : 0);
    pose[sd + 'LowerLeg'] = -(dirSign || 0) * knee * 0.8;
    pose[sd + 'Foot'] = -(dirSign || 0) * (p3.feet[sd].pitch || 0) * 0.6;
  }
  // arms: from A-pose down to hanging, then the 3D arm's forward swing turned into the plane
  const hang = Math.PI / 2 - (42 * D) - 0.1;
  for (const sd of ['left', 'right']) {
    const sx = sd === 'left' ? 1 : -1;
    const W = jointsOf(P, p3);
    const up = norm(sub(W[sd + 'LowerArm'], W[sd + 'UpperArm'])), fo = norm(sub(W[sd + 'Hand'], W[sd + 'LowerArm']));
    const bodyFwd = qRot(p3.global.upperChest, Z), bodyLat = qRot(p3.global.upperChest, X);
    const swing = Math.atan2(dot(up, bodyFwd), -dot(up, qRot(p3.global.upperChest, Y)));
    const raise = Math.atan2(dot(up, bodyLat) * sx, -dot(up, qRot(p3.global.upperChest, Y))) - 0.11;
    const elbow = Math.acos(Math.max(-1, Math.min(1, dot(up, fo))));
    pose[sd + 'UpperArm'] = -sx * hang + sx * raise * 1.0 + (dirSign || 0) * swing * 0.8;
    pose[sd + 'LowerArm'] = (dirSign ? dirSign : sx) * elbow * (dirSign ? 0.9 : 0.7);
  }
  pose.spine = -(dirSign || 0) * (g.lean || 0) * D * 0.3;
  pose.chest = -(dirSign || 0) * (g.lean || 0) * D * 0.3;
  pose.hips = (p3.pel.roll || 0) * 0.5;
  pose.head = -p3.gaze.headPitch * D * 0.3 * (dirSign || 1);
  const bob = p3.position[1] - P.J.hips[1];
  return { pose, root: [p3.position[0], bob], yaw: p3.gaze.headYaw * D + (dirSign ? dirSign * 0.35 : 0), expression: p3.expression, p3 };
}

/** Puts a 2D performance on a character2d actor. */
export function applyPose2d(actor, frame) {
  actor.setPose(frame.pose); actor.setRoot(frame.root[0], frame.root[1]); actor.setYaw(frame.yaw); actor.setExpression(frame.expression);
}
