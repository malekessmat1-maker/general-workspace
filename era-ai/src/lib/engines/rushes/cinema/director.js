// 7.3: the director. From a scene's blocking (actors on marks) and its timed dialogue it writes the shot list a film
// editor would: an establishing wide at the scene's open (2.5–4.5 s), then shot / reverse-shot coverage on one side of
// the 180° line of action (over-the-shoulder, medium close-up, close-up), a listener's reaction cut into any
// monologue longer than 6 s, a re-orienting two-shot now and then, at least 30° (or two shot sizes) between cuts on
// the same actor, cuts a beat before the line (so the picture leads the voice), no shot under 1.2 s, and shot lengths
// varied on a seeded 1/f (pink) sequence for scalloped pacing. Deterministic for a seed.
import { frameSubject, sideOf, SIZE_ORDER, vsub, vnorm } from './framing.js';

function pink(seed, n) {
  // Voss–McCartney pink noise: the sum of octave-held random rows
  let s = 0; for (const c of String(seed)) s = (Math.imul(s ^ c.charCodeAt(0), 2654435761) >>> 0);
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rows = [0, 0, 0, 0, 0].map(rnd), out = [];
  for (let i = 0; i < n; i++) { for (let k = 0; k < rows.length; k++) if (i % (1 << k) === 0) rows[k] = rnd(); out.push(rows.reduce((a, b) => a + b, 0) / rows.length); }
  return out;
}

const facingOf = (a) => { const y = ((a.mark.yawDeg || 0) * Math.PI) / 180; return [Math.sin(y), 0, Math.cos(y)]; };
const posOf = (a) => a.mark.pos;
const eyeOf = (a) => [a.mark.pos[0], (a.mark.posture === 'seated' ? a.mark.pos[1] + (a.eyeY || 1.62) - 0.88 * ((a.heightM || 1.75) / 1.75) : (a.eyeY || 1.62)), a.mark.pos[2]];

/**
 * scene: { sceneId, envId, start (s), duration (s), aspect, fps, outdoor, actors: [{ actorId, mark: { pos, yawDeg,
 * posture }, heightM, eyeY }], lines: [{ lineId, actorId, targetActorId, start, end }] } (times in seconds, scene-relative).
 * Returns the shots (schema 2.0.0 cameraShots, plus the framed base camera of each).
 */
export function directScene(scene, { seed = 'dir' } = {}) {
  const fps = scene.fps || 24, aspect = scene.aspect || 16 / 9, dur = scene.duration;
  const actors = scene.actors, byId = Object.fromEntries(actors.map((a) => [a.actorId, a]));
  const lines = (scene.lines || []).filter((l) => byId[l.actorId]).slice().sort((a, b) => a.start - b.start);
  // the line of action between the two who speak most (or the first two)
  const count = {}; for (const l of lines) count[l.actorId] = (count[l.actorId] || 0) + 1;
  const principal = actors.slice().sort((a, b) => (count[b.actorId] || 0) - (count[a.actorId] || 0));
  const A = principal[0], B = principal[1] || principal[0];
  const pa = posOf(A), pb = posOf(B);
  const mid = [(pa[0] + pb[0]) / 2, 0, (pa[2] + pb[2]) / 2];
  const side = A === B ? 1 : sideOf(pa, pb, [mid[0], 0, mid[2] + 6]); // the camera's half-plane: toward the open front
  const shots = [];
  const push = (s) => shots.push(s);
  // ---- the establishing wide ----
  const firstLine = lines.length ? lines[0].start : dur;
  const estLen = Math.min(dur, Math.min(4.5, Math.max(2.5, firstLine - 0.15)));
  {
    const xs = actors.map((a) => posOf(a)[0]), zs = actors.map((a) => posOf(a)[2]);
    const spread = Math.max(1.2, Math.max(...xs) - Math.min(...xs) + 1.6);
    const c = [(Math.max(...xs) + Math.min(...xs)) / 2, 1.5, (Math.max(...zs) + Math.min(...zs)) / 2];
    const f = frameSubject({ eye: c, heightM: 1.75 * Math.max(1, spread / 1.6), facing: [0, 0, 1], size: 'WS', focalMm: 28, aspect, phi: 0.8 });
    push({ kind: 'establish', size: actors.length > 2 || spread > 3 ? 'EWS' : 'WS', subjects: actors.map((a) => a.actorId), start: 0, end: estLen, camera: f, moveType: scene.outdoor ? 'crane_establish' : 'slow_dolly_in', focusTarget: A.actorId, focal: 28 });
  }
  // ---- coverage of the lines ----
  let t = estLen;
  let lastOn = null, lastAngle = null, lastSize = null, k = 0;
  const pacing = pink(seed + scene.sceneId, 64);
  const single = (actor, listener, size, angleDeg) => {
    const face = listener && listener !== actor ? vnorm(vsub(posOf(listener), posOf(actor))) : facingOf(actor);
    // off the speaker's eyeline by angleDeg, on our half-plane of the line of action
    const opts = { eye: eyeOf(actor), heightM: actor.heightM || 1.75, facing: face, size, aspect };
    for (const sgn of [1, -1]) { const c = frameSubject({ ...opts, angleDeg: angleDeg * sgn }); if (A === B || sideOf(pa, pb, c.position) === side) return c; }
    return frameSubject({ ...opts, angleDeg });
  };
  const cover = (from, to, line) => {
    const sp = byId[line.actorId], li = byId[line.targetActorId] || (sp === A ? B : A);
    let size = k % 4 === 3 ? 'MS' : (to - from) > 4.5 && k % 3 === 1 ? 'CU' : 'MCU';
    let angle = k % 2 ? 38 : 30;
    let type = 'single';
    if (li && li !== sp && k % 3 === 0) { type = 'ots'; size = 'MCU'; angle = 28; }
    // the 30° rule: the same actor again needs 30° more or two sizes apart
    if (lastOn === sp.actorId && Math.abs(angle - lastAngle) < 30 && Math.abs(SIZE_ORDER.indexOf(size) - SIZE_ORDER.indexOf(lastSize)) < 2) { size = SIZE_ORDER[Math.max(0, Math.min(5, SIZE_ORDER.indexOf(size) + (SIZE_ORDER.indexOf(size) > 2 ? -2 : 2)))]; }
    const cam = single(sp, li, size, angle);
    if (type === 'ots' && li) {
      // pull back behind the listener's near shoulder
      const back = vnorm(vsub(cam.position, eyeOf(sp)));
      cam.position = [cam.position[0] + back[0] * 0.5, cam.position[1] - 0.04, cam.position[2] + back[2] * 0.5];
      cam.d += 0.5;
    }
    push({ kind: type, size, subjects: [sp.actorId], start: from, end: to, camera: cam, moveType: type === 'ots' ? 'over_the_shoulder' : size === 'CU' ? 'static_tripod' : 'subtle_handheld_drift', focusTarget: sp.actorId, focal: cam.focalLengthMm, lineId: line.lineId });
    lastOn = sp.actorId; lastAngle = angle; lastSize = size; k++;
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], next = lines[i + 1];
    const cutIn = Math.max(t, l.start - 0.15); // the cut a beat before the voice
    if (cutIn - t > 1.2) {
      // a silent stretch before the line: a re-orienting two-shot (or a reaction)
      push({ kind: 'two_shot', size: 'MS', subjects: [A.actorId, B.actorId], start: t, end: cutIn, camera: frameSubject({ eye: [mid[0], 1.55, mid[2]], heightM: 1.75 * 1.4, facing: [0, 0, 1], size: 'MS', aspect, phi: 0.75 }), moveType: 'slow_dolly_in', focusTarget: l.actorId, focal: 40, rackFocusDurationMs: 320 });
      t = cutIn;
    } else if (shots.length) shots[shots.length - 1].end = cutIn, t = cutIn;
    const end = next ? Math.max(l.end, next.start - 0.15) : dur;
    const len = end - t;
    if (len > 6 && byId[l.targetActorId || (l.actorId === A.actorId ? B.actorId : A.actorId)] && A !== B) {
      // a monologue: speaker, the listener's reaction, the speaker again
      const r = 1.2 + pacing[k % pacing.length] * 0.9, m0 = t + (len - r) * 0.55;
      cover(t, m0, l);
      const li = byId[l.targetActorId] || (l.actorId === A.actorId ? B : A);
      push({ kind: 'reaction', size: 'MCU', subjects: [li.actorId], start: m0, end: m0 + r, camera: single(li, byId[l.actorId], 'MCU', 32), moveType: 'static_tripod', focusTarget: li.actorId, focal: 50, lineId: l.lineId });
      lastOn = li.actorId; lastAngle = 32; lastSize = 'MCU';
      cover(m0 + r, end, l);
    } else cover(t, end, l);
    t = end;
  }
  if (t < dur - 1e-6) {
    if (shots.length && dur - t < 1.2) shots[shots.length - 1].end = dur;
    else push({ kind: 'two_shot', size: 'WS', subjects: actors.map((a) => a.actorId), start: t, end: dur, camera: frameSubject({ eye: [mid[0], 1.5, mid[2]], heightM: 1.75 * 1.6, facing: [0, 0, 1], size: 'WS', aspect, phi: 0.8 }), moveType: 'slow_dolly_in', focusTarget: A.actorId, focal: 28 });
  }
  // no shot under 1.2 s: merge short ones into their neighbour
  for (let i = shots.length - 1; i > 0; i--) if (shots[i].end - shots[i].start < 1.2) { shots[i - 1].end = shots[i].end; shots.splice(i, 1); }
  if (shots.length > 1 && shots[0].end - shots[0].start < 1.2) { shots[1].start = 0; shots.shift(); }
  // to the schema: frames, focus pulls
  const f0 = Math.round((scene.start || 0) * fps);
  return shots.map((s, i) => {
    const prev = shots[i - 1];
    return {
      shotId: `${scene.sceneId}_shot_${String(i + 1).padStart(2, '0')}_${s.kind}`,
      envId: scene.envId, startFrame: f0 + Math.round(s.start * fps), durationFrames: Math.max(1, Math.round(s.end * fps) - Math.round(s.start * fps)),
      shotSize: s.size, focalLengthMm: Math.round(s.focal || s.camera.focalLengthMm), moveType: s.moveType,
      easing: s.kind === 'establish' ? { type: 'minimumJerk' } : { type: 'cubic-bezier', points: [0.65, 0, 0.35, 1] },
      focusTarget: s.focusTarget, subjects: s.subjects, lineOfActionSide: side, verifiedUnoccluded: false,
      ...(prev && prev.focusTarget !== s.focusTarget ? { rackFocusDurationMs: 250 + Math.round(pacing[i % pacing.length] * 200) } : {}),
      camera: { position: s.camera.position.map((v) => Math.round(v * 1000) / 1000), target: s.camera.target.map((v) => Math.round(v * 1000) / 1000) },
      lineId: s.lineId || null, kind: s.kind,
    };
  });
}

/** The line of action of a scene's principal pair: { a, b, side } (for QA_SPATIAL_04). */
export function lineOfAction(scene) {
  const count = {}; for (const l of scene.lines || []) count[l.actorId] = (count[l.actorId] || 0) + 1;
  const p = scene.actors.slice().sort((a, b) => (count[b.actorId] || 0) - (count[a.actorId] || 0));
  const a = p[0].mark.pos, b = (p[1] || p[0]).mark.pos;
  return { a, b, side: sideOf(a, b, [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2 + 6]) };
}
