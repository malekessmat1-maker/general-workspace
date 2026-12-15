// 7.2: "Eyes Alive" (after Lee, Badler & Badler): the eyes fixate, then jump (conjugate saccades at 400–600°/s, lasting
// D0 + d·A ≈ 30–40 ms, at least 50–100 ms apart); fixations last an exponentially distributed while (shorter when
// speaking); the speaker looks away while hesitating and back at the listener as the utterance ends; gaze shifts past
// 15–20° recruit the head (reacting 20–50 ms late, or leading by 100 ms when the shift is predictable); the lids follow
// vertical gaze; blinks come every 2.5–5.5 s for 120–180 ms, biased to pauses and gaze shifts. Seeded and pure in t.

function rngOf(seed) { let s = 0; for (const c of String(seed)) s = (Math.imul(s ^ c.charCodeAt(0), 2654435761) >>> 0); return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * A gaze plan over [0, duration]. speaking: [[t0, t1], ...] (the actor's lines); listener: { yaw, pitch } (deg) of the
 * person they talk to; blinkRate (blinks per second, default 0.3).
 * Returns { at(t) -> { yaw, pitch (eyes, deg), headYaw, headPitch (deg), blink (0..1), lidV }, saccades, blinks }.
 */
export function planGaze(duration, { seed = 'gaze', speaking = [], listener = { yaw: 0, pitch: 0 }, blinkRate = 0.3 } = {}) {
  const r = rngOf(seed);
  const isSpeaking = (t) => speaking.some(([a, b]) => t >= a && t <= b);
  const utteranceEnd = (t) => speaking.find(([a, b]) => t >= b - 0.5 && t <= b);
  const sacc = [];
  let t = 0, yaw = listener.yaw, pitch = listener.pitch;
  sacc.push({ t: 0, dur: 0, from: [yaw, pitch], to: [yaw, pitch] });
  while (t < duration) {
    // fixation: exponential, mean 0.9 s listening, 0.55 s speaking; never under 80 ms
    const mean = isSpeaking(t) ? 0.55 : 0.9;
    t += Math.max(0.08, -Math.log(1 - r()) * mean);
    if (t >= duration) break;
    let target;
    if (utteranceEnd(t)) target = [listener.yaw, listener.pitch]; // back to the listener as the line ends
    else if (isSpeaking(t) && r() < 0.35) target = [listener.yaw + (r() < 0.5 ? -1 : 1) * (8 + r() * 14), listener.pitch + (r() < 0.6 ? -1 : 1) * (3 + r() * 9)]; // hesitation aversion
    else target = [listener.yaw + (r() * 2 - 1) * 6, listener.pitch + (r() * 2 - 1) * 3]; // small re-fixations near the listener
    const A = Math.hypot(target[0] - yaw, target[1] - pitch);
    const dur = 0.022 + 0.0024 * A * 0.6; // ≈ 30–40 ms for 5–15°: ~450°/s peak
    sacc.push({ t, dur, from: [yaw, pitch], to: target, A });
    [yaw, pitch] = target;
    t += dur + 0.05;
  }
  // blinks: every 2.5–5.5 s (at the given rate), more likely at pauses and with big saccades
  const blinks = [];
  let bt = 0.6 + r() * 1.5;
  while (bt < duration) {
    const big = sacc.find((s) => s.A > 12 && Math.abs(s.t - bt) < 0.4);
    const at = big ? big.t : bt;
    blinks.push({ t: at, dur: 0.12 + r() * 0.06 });
    bt = at + Math.max(2.5, Math.min(5.5, (1 / Math.max(0.05, blinkRate)) * (0.7 + r() * 0.6)));
  }
  function at(tt) {
    let i = 0; while (i + 1 < sacc.length && sacc[i + 1].t <= tt) i++;
    const s = sacc[i];
    const k = s.dur > 0 ? Math.min(1, (tt - s.t) / s.dur) : 1;
    const e = k * k * (3 - 2 * k);
    const ey = s.from[0] + (s.to[0] - s.from[0]) * e, ep = s.from[1] + (s.to[1] - s.from[1]) * e;
    // head recruitment: past 15° the head takes the excess, 40 ms late
    const lag = 0.04, sl = sacc[Math.max(0, i - (tt - s.t < lag ? 1 : 0))];
    const hy = Math.abs(sl.to[0] - listener.yaw) > 15 ? (sl.to[0] - Math.sign(sl.to[0] - listener.yaw) * 15) * 0.7 : listener.yaw * 0.3;
    const hp = Math.abs(sl.to[1]) > 15 ? (sl.to[1] - Math.sign(sl.to[1]) * 15) * 0.6 : 0;
    let blink = 0;
    for (const b of blinks) { const d = tt - b.t; if (d >= 0 && d <= b.dur) { blink = Math.sin(Math.PI * d / b.dur); break; } }
    return { yaw: ey - hy, pitch: ep - hp, headYaw: hy, headPitch: hp, blink, lidV: Math.max(-1, Math.min(1, ep / 25)) };
  }
  return { at, saccades: sacc, blinks };
}

/** Eye angles (deg) as ARKit eye weights (look in/out/up/down per eye) plus the blink and the lid–gaze coupling. */
export function gazeWeights(g) {
  const w = {};
  const yawK = Math.min(1, Math.abs(g.yaw) / 30), pitchK = Math.min(1, Math.abs(g.pitch) / 25);
  if (g.yaw > 0) { w.eyeLookOutLeft = yawK; w.eyeLookInRight = yawK; } else { w.eyeLookInLeft = yawK; w.eyeLookOutRight = yawK; }
  if (g.pitch > 0) { w.eyeLookUpLeft = pitchK; w.eyeLookUpRight = pitchK; } else { w.eyeLookDownLeft = pitchK; w.eyeLookDownRight = pitchK; }
  // looking down lowers the upper lids a little (vertical gaze–lid coupling); then the blink
  const lid = g.pitch < 0 ? pitchK * 0.25 : 0;
  w.eyeBlinkLeft = Math.min(1, lid + g.blink); w.eyeBlinkRight = Math.min(1, lid + g.blink);
  if (g.pitch > 0) { w.eyeWideLeft = pitchK * 0.2; w.eyeWideRight = pitchK * 0.2; }
  return w;
}
