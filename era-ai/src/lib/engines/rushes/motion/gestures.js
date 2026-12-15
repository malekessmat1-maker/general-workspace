// 7.2: co-speech gestures (McNeill): beats on the stressed syllables, deictic points at "you / this / there", iconic
// and metaphoric shapes on content words, each in phases prep → stroke → hold → retract, the stroke landing on the
// loudness/pitch peak and the preparation starting 80–180 ms before its onset. Gains come from the persona.

const DEICTIC = /^(you|your|yours|this|that|these|those|there|here|him|her|them)$/i;
const ICONIC = /^(big|huge|small|tiny|tall|round|wide|long|up|down|away|everything|all|nothing|never|together|apart|open|close|heart|mind)$/i;

/**
 * Gesture events for an utterance. words: [{ word, t0, t1, rms? }]; returns [{ type, hand, prep, stroke, hold, retract,
 * amp, word }] (times in s). gain scales amplitude (persona.gestureGain); seed makes alternation deterministic.
 */
export function planGestures(words, { gain = 1, seed = 1 } = {}) {
  if (!words.length || gain <= 0) return [];
  const rms = words.map((w) => (w.rms == null ? 0.5 : w.rms));
  const mu = rms.reduce((a, b) => a + b, 0) / rms.length, sd = Math.sqrt(rms.reduce((a, b) => a + (b - mu) ** 2, 0) / rms.length) || 0.1;
  const out = [];
  let lastEnd = -1, hand = seed % 2 ? 'right' : 'left';
  words.forEach((w, i) => {
    const clean = w.word.replace(/[^a-z']/gi, '');
    const peak = (rms[i] - mu) / sd;
    let type = null;
    if (DEICTIC.test(clean)) type = 'deictic';
    else if (ICONIC.test(clean)) type = 'iconic';
    else if (peak > 0.8 && clean.length > 3) type = i % 3 === 0 ? 'metaphoric' : 'beat';
    else if (peak > 0.4 && i % 2 === 0) type = 'beat';
    if (!type) return;
    const lead = 0.08 + 0.1 * ((i * 37 + seed) % 10) / 10; // 80–180 ms before onset
    const prep = w.t0 - lead - (type === 'beat' ? 0.12 : 0.25);
    if (prep < lastEnd) return;
    const stroke = w.t0 - lead * 0.3;
    const hold = stroke + (type === 'beat' ? 0.12 : 0.3);
    const retract = hold + (type === 'beat' ? 0.25 : 0.4);
    out.push({ type, hand: type === 'beat' ? hand : 'right', prep, stroke, hold, retract, amp: Math.min(1.2, gain * (0.6 + 0.25 * Math.max(0, peak))), word: w.word });
    lastEnd = retract;
    if (type === 'beat') hand = hand === 'right' ? 'left' : 'right';
  });
  return out;
}

/** The gesture's weight at t (0 rest … 1 at the stroke) and its phase. */
export function gestureAt(events, t) {
  for (const e of events) {
    if (t < e.prep || t > e.retract + 0.05) continue;
    let k, phase;
    if (t < e.stroke) { const u = (t - e.prep) / Math.max(1e-3, e.stroke - e.prep); k = u * u * (3 - 2 * u); phase = 'prep'; }
    else if (t < e.hold) { k = 1; phase = 'stroke'; }
    else { const u = Math.min(1, (t - e.hold) / Math.max(1e-3, e.retract - e.hold)); k = 1 - u * u * (3 - 2 * u); phase = 'retract'; }
    return { e, k: k * e.amp, phase };
  }
  return null;
}
