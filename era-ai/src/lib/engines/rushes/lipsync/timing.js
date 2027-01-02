// 7.2: from a spoken line to timed phoneme segments. Word times come from the voice (Whisper's word timestamps on the
// generated clip) or, when there are none, are estimated from the text over the clip's length; inside each word the
// phonemes share its time by their typical durations (stressed vowels longer). Loudness per segment comes from the
// clip's RMS envelope (for JALI), and the picture/sound lock is measured against the segments (±15 ms).
import { phonemesOf, isVowel, stressOf } from './phonemes.js';
import { visemeOf, VISEME_TABLE } from './visemes.js';

const words = (text) => String(text || '').split(/\s+/).map((w) => w.trim()).filter(Boolean);
const pauseAfter = (w) => (/[.!?]["')\]]*$/.test(w) ? 0.28 : /[,;:—–-]["')\]]*$/.test(w) ? 0.14 : 0);

function phoneWeight(p) {
  const v = VISEME_TABLE[visemeOf(p)];
  const base = v ? v.ms : 60;
  return isVowel(p) ? base * (stressOf(p) === 1 ? 1.35 : stressOf(p) === 0 ? 0.7 : 1) : base;
}

/** Word timings estimated over [t0, t1] (s), with pauses at punctuation. */
export function estimateWords(text, t0, t1) {
  const ws = words(text);
  const ph = ws.map((w) => phonemesOf(w).phones);
  const wts = ph.map((p) => Math.max(60, p.reduce((s, q) => s + phoneWeight(q), 0)));
  const pauses = ws.map((w, i) => (i < ws.length - 1 ? pauseAfter(w) : 0));
  const total = wts.reduce((a, b) => a + b, 0) / 1000, pz = pauses.reduce((a, b) => a + b, 0);
  const k = Math.max(0.3, ((t1 - t0) - pz) / Math.max(total, 1e-6));
  let t = t0;
  return ws.map((w, i) => { const d = (wts[i] / 1000) * k; const o = { word: w, t0: t, t1: t + d }; t += d + pauses[i]; return o; });
}

/**
 * Timed segments from word timings: [{ phone, viseme, t0, t1, stressed, word }], with 'sil' in the gaps.
 * rmsAt(t0, t1) (optional) gives each segment's loudness.
 */
export function segmentsOf(wordTimes, { rmsAt = null } = {}) {
  const out = [];
  let last = wordTimes.length ? wordTimes[0].t0 - 0.2 : 0;
  for (const w of wordTimes) {
    if (w.t0 - last > 0.06) out.push({ phone: 'sil', viseme: 'sil', t0: last, t1: w.t0, stressed: false, word: '' });
    const { phones } = phonemesOf(w.word);
    if (!phones.length) { last = Math.max(last, w.t1); continue; }
    const wts = phones.map(phoneWeight), sum = wts.reduce((a, b) => a + b, 0);
    let t = w.t0;
    phones.forEach((p, i) => {
      const d = ((w.t1 - w.t0) * wts[i]) / sum;
      out.push({ phone: p, viseme: visemeOf(p), t0: t, t1: t + d, stressed: stressOf(p) === 1, word: w.word });
      t += d;
    });
    last = w.t1;
  }
  out.push({ phone: 'sil', viseme: 'sil', t0: last, t1: last + 0.3, stressed: false, word: '' });
  if (rmsAt) for (const s of out) s.rms = rmsAt(s.t0, s.t1);
  return out;
}

/** An RMS envelope (10 ms hops) of mono samples; returns rmsAt(t0, t1). */
export function rmsEnvelope(samples, sampleRate, hop = 0.01) {
  const n = Math.max(1, Math.floor(sampleRate * hop)), m = Math.ceil(samples.length / n), env = new Float32Array(m);
  for (let i = 0; i < m; i++) { let s = 0; const a = i * n, b = Math.min(samples.length, a + n); for (let j = a; j < b; j++) s += samples[j] * samples[j]; env[i] = Math.sqrt(s / Math.max(1, b - a)); }
  const rmsAt = (t0, t1) => { const a = Math.max(0, Math.floor(t0 / hop)), b = Math.min(m, Math.max(a + 1, Math.ceil(t1 / hop))); let s = 0; for (let i = a; i < b; i++) s += env[i]; return s / Math.max(1, b - a); };
  return { env, hop, rmsAt };
}

/**
 * The picture/sound lock: for every bilabial closure, the time the mouth is most closed versus the closure's sound
 * onset, less the intended lead. Returns { worstMs, mean } (|error| in ms).
 */
export function syncError(track, lead = 0.05, fps = 120) {
  const errs = [];
  for (const s of track.segments) {
    if (s.cls !== 'bilabial') continue;
    // the closure as seen: the run of frames where the lips are pressed shut nearest the sound's middle (less the
    // lead); a neighbouring bilabial's own closure is a different run
    const want = s.tc - lead, runs = [];
    let a = null;
    for (let t = s.t0 - 0.2; t <= s.t1 + 0.1 + 1e-9; t += 1 / fps) {
      const w = track.weightsAt(t), shut = (w.mouthPressLeft || 0) >= 0.6 && (w.jawOpen || 0) <= 0.05;
      if (shut && a == null) a = t;
      if (!shut && a != null) { runs.push([a, t - 1 / fps]); a = null; }
    }
    if (a != null) runs.push([a, s.t1 + 0.1]);
    if (!runs.length) { errs.push(1000); continue; }
    const best = runs.reduce((p, r) => (Math.abs((r[0] + r[1]) / 2 - want) < Math.abs((p[0] + p[1]) / 2 - want) ? r : p));
    errs.push(Math.abs((best[0] + best[1]) / 2 - want) * 1000);
  }
  return { worstMs: errs.length ? Math.max(...errs) : 0, mean: errs.length ? errs.reduce((x, y) => x + y, 0) / errs.length : 0, n: errs.length };
}
