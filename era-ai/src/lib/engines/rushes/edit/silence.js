// 6.0: how silence is cut out of speech (schema 1.0.0 pacingBudget.silenceRemoval).
//   - Speech is found in 40 ms slices against a threshold of -35 dBFS, moved to sit 5 to 10 dB above the room's own
//     floor when the room is noisier or quieter than that.
//   - A silence is cut when it is longer than 350 ms (each style may ask for more, never less).
//   - A burst of sound shorter than 750 ms between silences is not speech (a cough, a click, a breath) and goes;
//     300 ms in interview mode, where short answers ("yes", "no") matter.
//   - Every cut keeps 10 to 50 ms of room before the first word (20 by default; never under 10) and 150 to 200 ms
//     after the last (160 by default; never under 150), so a final S, T or P is never clipped.
//   - Each edge is moved to the nearest zero crossing within 5 ms and faded with an equal-power curve of 8 to 30 ms
//     (12 by default): no cut clicks.
export const SILENCE = {
  thresholdDb: -35, floorAboveDb: [5, 10], sliceMs: 40, minSilenceMs: 350, minSpeechBlipMs: 750, interviewBlipMs: 300,
  leftPaddingMs: 20, leftRangeMs: [10, 50], rightPaddingMs: 160, rightRangeMs: [150, 200], zeroCrossingSnapMs: 5, edgeFadeMs: 12, fadeRangeMs: [8, 30],
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const db = (a) => 20 * Math.log10(Math.max(1e-6, a));

/** The padding kept before and after speech, in seconds, held to the spec's ranges. */
export function pads({ left = SILENCE.leftPaddingMs, right = SILENCE.rightPaddingMs } = {}) {
  return { left: clamp(left, ...SILENCE.leftRangeMs) / 1000, right: clamp(right, ...SILENCE.rightRangeMs) / 1000 };
}

/** The threshold speech is found against: -35 dBFS, moved to 5 to 10 dB above the room's floor. */
export function speechThreshold(floorDb) {
  if (!Number.isFinite(floorDb)) return SILENCE.thresholdDb;
  return clamp(SILENCE.thresholdDb, floorDb + SILENCE.floorAboveDb[0], floorDb + SILENCE.floorAboveDb[1]);
}

/**
 * Speech in a recording found by its level alone (when there is no transcript), as [{ start, end }] in seconds with
 * the padding already in. `env`: the level (0..1 RMS) every `win` seconds. Readings are taken in 40 ms slices.
 */
export function speechByLevel(env, win = 0.02, { interview = false, minSilenceMs = SILENCE.minSilenceMs, left, right } = {}) {
  if (!env || !env.length) return { segments: [], threshold: SILENCE.thresholdDb, floor: -Infinity };
  const per = Math.max(1, Math.round(SILENCE.sliceMs / 1000 / win));
  const slices = [];
  for (let i = 0; i < env.length; i += per) { let s = 0, n = 0; for (let j = i; j < Math.min(env.length, i + per); j++) { s += env[j] * env[j]; n++; } slices.push(db(Math.sqrt(s / n))); }
  const sorted = slices.slice().sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)];
  const thr = speechThreshold(floor);
  const step = per * win;
  const raw = [];
  let st = -1;
  for (let i = 0; i <= slices.length; i++) {
    const on = i < slices.length && slices[i] > thr;
    if (on && st < 0) st = i;
    if (!on && st >= 0) { raw.push([st * step, i * step]); st = -1; }
  }
  const joined = [];
  for (const s of raw) { const last = joined[joined.length - 1]; if (last && s[0] - last[1] < minSilenceMs / 1000) last[1] = s[1]; else joined.push(s.slice()); }
  const blip = (interview ? SILENCE.interviewBlipMs : SILENCE.minSpeechBlipMs) / 1000;
  const p = pads({ left, right });
  const total = env.length * win;
  const segments = joined.filter((s) => s[1] - s[0] >= blip).map((s) => ({ start: Math.max(0, s[0] - p.left), end: Math.min(total, s[1] + p.right) }));
  for (let i = 1; i < segments.length; i++) if (segments[i].start < segments[i - 1].end) { segments[i - 1].end = segments[i].end; segments.splice(i, 1); i--; }
  return { segments, threshold: thr, floor };
}

/**
 * The nearest zero crossing to sample `at` within `reach` samples of a mono signal (or `at` when there is none).
 */
export function zeroCrossing(mono, at, reach) {
  const n = mono.length;
  for (let d = 0; d <= reach; d++) {
    for (const i of [at - d, at + d]) {
      if (i <= 0 || i >= n) continue;
      if ((mono[i - 1] <= 0 && mono[i] > 0) || (mono[i - 1] >= 0 && mono[i] < 0) || mono[i] === 0) return i;
    }
  }
  return at;
}
