// Where to cut, by ear. A transcript says roughly when each word starts and ends; the sound itself says
// exactly. Each file has an envelope (how loud it is, a hundred times a second), and a cut edge is moved along
// it to true silence: back from a word's first sound to where the room is quiet, forward from its last sound to
// where it has died away, never further than a quarter of a second and never into the word next door. A cut
// placed this way cannot clip a word, and the air left around it is the room's own.
//
// env: { step (seconds between readings), db (Uint8Array: byte = (dB + 96) * 2.5) }.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r3 = (x) => Math.round(x * 1000) / 1000;

/** How far an edge may be moved from where the transcript put it, in seconds. */
export const REACH = 0.25;

export const isEnv = (e) => !!e && e.step > 0 && e.db && e.db.length > 4;
const idx = (env, t) => clamp(Math.round(t / env.step), 0, env.db.length - 1);
export const dbAt = (env, t) => env.db[idx(env, t)] / 2.5 - 96;

/** The envelope bytes for sound levels given as amplitudes (0..1), one per reading. */
export function packEnv(rms, step) {
  const db = new Uint8Array(rms.length);
  for (let i = 0; i < rms.length; i++) db[i] = clamp(Math.round((20 * Math.log10(Math.max(1e-5, rms[i])) + 96) * 2.5), 0, 255);
  return { step, db };
}

/** The quietest and the loudest level between two times. */
function range(env, t0, t1) {
  let lo = 255, hi = 0;
  for (let i = idx(env, t0), n = idx(env, t1); i <= n; i++) { const v = env.db[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  return [lo / 2.5 - 96, hi / 2.5 - 96];
}

/**
 * The level under which there is nothing but the room, near a word: a little above the quietest moment
 * around it, and well below the word itself.
 */
function quietLine(env, t0, t1, w0, w1) {
  const [floor] = range(env, t0, t1);
  const [, peak] = range(env, w0, w1);
  return Math.min(Math.max(floor + 8, peak - 26), peak - 10);
}

/** True when a cut at t would land on sound: a word's start or the end of the one before. */
export function isHot(env, t, w0, w1) {
  if (!isEnv(env)) return false;
  return dbAt(env, t) > quietLine(env, t - 0.4, t + 0.4, w0, w1);
}

/**
 * Where to cut in before a word that starts at `at` (by the transcript), no earlier than `lo`.
 * First the word's real first sound is found, within REACH of where the transcript put it: back through the
 * word if the transcript is late, forward through the quiet if it is early. Then up to `pad` seconds of the
 * room are left before it, never reaching back into the sound before.
 * Resolves the time, or null when the envelope cannot help.
 */
export function edgeIn(env, at, lo, pad = 0.08) {
  if (!isEnv(env)) return null;
  lo = Math.max(0, lo);
  const line = quietLine(env, Math.max(lo, at - REACH) - 0.2, at + 0.1, at, at + 0.35);
  const quiet = (i) => env.db[i] / 2.5 - 96 <= line;
  const need = Math.max(1, Math.round(0.02 / env.step));
  const iLo = idx(env, Math.max(lo, at - REACH)), iAt = idx(env, at), iHi = idx(env, at + REACH);
  let onset = -1;
  if (quiet(iAt) && quiet(Math.min(env.db.length - 1, iAt + need))) {
    // The transcript is early: the word begins at the first sound after here.
    let run = 0;
    for (let i = iAt; i <= iHi; i++) { if (!quiet(i)) run++; else run = 0; if (run >= need) { onset = i - run + 1; break; } }
    if (onset < 0) return r3(Math.max(lo, at - pad));
  } else {
    // The transcript is late, or on time: back to the quiet just before the word.
    let run = 0;
    for (let i = Math.min(env.db.length - 1, iAt + need); i >= iLo; i--) { if (quiet(i)) run++; else run = 0; if (run >= need) { onset = i + run; break; } }
    if (onset < 0) {
      // No quiet at all in reach (the words run together): the quietest moment is the least bad place.
      let best = iLo;
      for (let i = iLo; i <= iAt; i++) if (env.db[i] < env.db[best]) best = i;
      return r3(best * env.step);
    }
  }
  let q = onset - 1;
  const iStop = idx(env, lo);
  while (q > iStop && quiet(q - 1)) q--;
  return r3(clamp(onset * env.step - pad, Math.max(lo, q * env.step), onset * env.step));
}

/**
 * Where to cut out after a word that ends at `at` (by the transcript), no later than `hi`.
 * The word's real last sound is found within REACH of the transcript's time, then up to `pad` seconds of the
 * room are left after it, never reaching into the sound that follows.
 */
export function edgeOut(env, at, hi, pad = 0.12) {
  if (!isEnv(env)) return null;
  const last = env.db.length - 1;
  hi = Math.min(hi, last * env.step);
  const line = quietLine(env, at - 0.1, Math.min(hi, at + REACH) + 0.2, at - 0.35, at);
  const quiet = (i) => env.db[i] / 2.5 - 96 <= line;
  const need = Math.max(1, Math.round(0.03 / env.step));
  const iAt = idx(env, at), iHi = idx(env, Math.min(hi, at + REACH)), iLo = idx(env, at - REACH);
  let gone = -1;
  if (quiet(iAt) && quiet(Math.max(0, iAt - need))) {
    // The transcript is late: the word ended at the last sound before here.
    let run = 0;
    for (let i = iAt; i >= iLo; i--) { if (!quiet(i)) run++; else run = 0; if (run >= 2) { gone = i + run; break; } }
    if (gone < 0) return r3(Math.min(hi, at + pad));
  } else {
    let run = 0;
    for (let i = Math.max(0, iAt - need); i <= iHi; i++) { if (quiet(i)) run++; else run = 0; if (run >= need) { gone = i - run + 1; break; } }
    if (gone < 0) {
      let best = iHi;
      for (let i = iHi; i >= iAt; i--) if (env.db[i] < env.db[best]) best = i;
      return r3(best * env.step);
    }
  }
  let q = gone;
  const iStop = idx(env, hi);
  while (q < iStop && quiet(q + 1)) q++;
  return r3(clamp(gone * env.step + pad, gone * env.step, Math.min(hi, q * env.step)));
}

const ENDS = /[.!?…]["')\]]?$/, CLAUSE = /[,;:]["')\]]?$/;
/**
 * How much of the room to leave after a word and before the next, where a long pause is cut short: a full beat
 * after a sentence, less after a comma, least in the middle of a thought. [after, before] in seconds.
 */
export function beat(lastWord) {
  const w = String(lastWord || '');
  // 6.0 (edit/silence.js): after the last word 150 to 200 ms, never less, so a final S, T or P is never clipped;
  // before the next 10 to 50 ms, never less than 10.
  return ENDS.test(w) ? [0.2, 0.05] : CLAUSE.test(w) ? [0.165, 0.035] : [0.155, 0.02];
}
