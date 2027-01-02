// 7.2: phonemes → the 15 Oculus visemes → ARKit blendshape targets, calibrated to real speech (not the textbook's
// exaggerated jawOpen 0.5 on every vowel), with typical durations and the Preston Blair / Rhubarb mouth (A–H, X) for
// the stepped 2D anime mode. Dominance (Cohen-Massaro α) and class are what the coarticulation model needs.

export const VISEMES = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'ih', 'oh', 'ou'];

export const PHONE_TO_VISEME = {
  P: 'PP', B: 'PP', M: 'PP', F: 'FF', V: 'FF', TH: 'TH', DH: 'TH', T: 'DD', D: 'DD', K: 'kk', G: 'kk', NG: 'kk', HH: 'kk',
  CH: 'CH', JH: 'CH', SH: 'CH', ZH: 'CH', S: 'SS', Z: 'SS', N: 'nn', L: 'nn', R: 'RR', ER: 'RR', Y: 'ih', W: 'ou',
  AA: 'aa', AE: 'aa', AH: 'aa', AY: 'aa', AW: 'aa', EH: 'E', EY: 'E', IH: 'ih', IY: 'ih', AO: 'oh', OW: 'oh', OY: 'oh', UW: 'ou', UH: 'ou',
};
export const visemeOf = (phone) => PHONE_TO_VISEME[String(phone).replace(/\d$/, '')] || 'sil';

/**
 * Per viseme: ARKit targets (symmetric names expand to Left/Right), typical duration (ms), Rhubarb shape, dominance α,
 * class (bilabial, labiodental, tongue, sibilant, rounded, vowel).
 */
export const VISEME_TABLE = {
  sil: { t: {}, ms: 120, rh: 'X', alpha: 0.6, cls: 'rest' },
  PP: { t: { jawOpen: 0.01, mouthPress: 0.12, mouthRollLower: 0.23, mouthClose: 0.01 }, ms: 50, rh: 'A', alpha: 3.0, cls: 'bilabial' },
  FF: { t: { jawOpen: 0.03, mouthRollLower: 0.82, mouthUpperUp: 0.4 }, ms: 43, rh: 'G', alpha: 1.5, cls: 'labiodental' },
  TH: { t: { tongueOut: 0.42, mouthLowerDown: 0.2, mouthShrugUpper: 0.24, jawOpen: 0.06 }, ms: 28, rh: 'H', alpha: 1.0, cls: 'dental' },
  DD: { t: { mouthLowerDown: 0.25, mouthStretch: 0.2, mouthShrugUpper: 0.25, jawOpen: 0.05 }, ms: 33, rh: 'B', alpha: 0.2, cls: 'tongue' },
  kk: { t: { jawOpen: 0.15, mouthStretch: 0.15 }, ms: 40, rh: 'B', alpha: 0.2, cls: 'tongue' },
  CH: { t: { mouthFunnel: 0.6, mouthPucker: 0.25, jawOpen: 0.04 }, ms: 53, rh: 'B', alpha: 1.2, cls: 'rounded' },
  SS: { t: { mouthStretch: 0.35, mouthShrugUpper: 0.28, mouthSmile: 0.15, jawOpen: 0.015 }, ms: 50, rh: 'B', alpha: 1.0, cls: 'sibilant' },
  nn: { t: { jawOpen: 0.115 }, ms: 45, rh: 'H', alpha: 0.2, cls: 'tongue' },
  RR: { t: { mouthFunnel: 0.35, mouthPucker: 0.35, jawOpen: 0.06 }, ms: 50, rh: 'E', alpha: 1.0, cls: 'rounded' },
  aa: { t: { jawOpen: 0.19, mouthStretch: 0.26, mouthLowerDown: 0.15 }, ms: 87, rh: 'D', alpha: 1.0, cls: 'vowel', stressedJaw: 0.35 },
  E: { t: { jawOpen: 0.17, mouthStretch: 0.3, mouthSmile: 0.15 }, ms: 100, rh: 'C', alpha: 1.0, cls: 'vowel' },
  ih: { t: { jawOpen: 0.07, mouthStretch: 0.4, mouthSmile: 0.35, mouthShrugUpper: 0.21 }, ms: 67, rh: 'B', alpha: 1.0, cls: 'vowel' },
  oh: { t: { jawOpen: 0.09, mouthPucker: 0.36, mouthFunnel: 0.42 }, ms: 100, rh: 'E', alpha: 1.0, cls: 'rounded' },
  ou: { t: { jawOpen: 0.02, mouthPucker: 0.78, mouthFunnel: 0.4 }, ms: 41, rh: 'F', alpha: 1.0, cls: 'rounded' },
};

const SIDED = new Set(['mouthPress', 'mouthUpperUp', 'mouthLowerDown', 'mouthStretch', 'mouthSmile', 'mouthFrown', 'mouthDimple']);

/** A viseme's ARKit weights, with the speaker's natural left/right asymmetry (±4–8 %, seeded per speaker). */
export function arkitOf(viseme, { stressed = false, asym = 0.06 } = {}) {
  const v = VISEME_TABLE[viseme] || VISEME_TABLE.sil;
  const out = {};
  for (const [k, val0] of Object.entries(v.t)) {
    const val = k === 'jawOpen' && stressed && v.stressedJaw ? v.stressedJaw : val0;
    if (SIDED.has(k)) { out[k + 'Left'] = val * (1 + asym / 2); out[k + 'Right'] = val * (1 - asym / 2); } else out[k] = val;
  }
  return out;
}

/** The speaker's asymmetry (between 4 and 8 %, deterministic for an actor id), sign included. */
export function asymmetryOf(actorId = '') {
  let h = 2166136261;
  for (const c of String(actorId)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const a = 0.04 + ((h % 1000) / 1000) * 0.04;
  return (h & 1 ? 1 : -1) * a;
}

/**
 * Rhubarb mouth shapes for stepped 2D (12 fps): one shape per frame from the dominant viseme, with Rhubarb's tweening
 * rule: a C is inserted between A/B and D, and an E between C/D and F, when they meet on consecutive frames.
 */
export function rhubarbFrames(dominant) {
  const out = dominant.map((v) => (VISEME_TABLE[v] || VISEME_TABLE.sil).rh);
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i];
    // (the tween takes the first frame of a run of two or more, so the target shape still shows)
    if ((a === 'A' || a === 'B') && b === 'D' && out[i + 1] === 'D') out[i] = 'C';
    else if ((a === 'C' || a === 'D') && b === 'F' && out[i + 1] === 'F') out[i] = 'E';
  }
  return out;
}
