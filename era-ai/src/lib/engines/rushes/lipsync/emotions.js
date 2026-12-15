// 7.2: eight upper-face emotion presets, layered on top of speech: brows, lids, cheeks and the nose take the
// emotion; the mouth keeps the visemes, and the emotion only adds its corners (a smile, a frown) to them.

export const EMOTIONS = {
  neutral: {},
  happy: { cheekSquintLeft: 0.45, cheekSquintRight: 0.45, eyeSquintLeft: 0.25, eyeSquintRight: 0.25, browInnerUp: 0.1, mouthSmileLeft: 0.45, mouthSmileRight: 0.45 },
  angry: { browDownLeft: 0.75, browDownRight: 0.75, eyeSquintLeft: 0.35, eyeSquintRight: 0.35, noseSneerLeft: 0.35, noseSneerRight: 0.35, mouthFrownLeft: 0.25, mouthFrownRight: 0.25, jawForward: 0.1 },
  sad: { browInnerUp: 0.75, browDownLeft: 0.15, browDownRight: 0.15, eyeBlinkLeft: 0.2, eyeBlinkRight: 0.2, mouthFrownLeft: 0.45, mouthFrownRight: 0.45, eyeLookDownLeft: 0.2, eyeLookDownRight: 0.2 },
  surprised: { browInnerUp: 0.8, browOuterUpLeft: 0.75, browOuterUpRight: 0.75, eyeWideLeft: 0.7, eyeWideRight: 0.7, jawOpen: 0.12 },
  fearful: { browInnerUp: 0.85, browOuterUpLeft: 0.3, browOuterUpRight: 0.3, eyeWideLeft: 0.55, eyeWideRight: 0.55, mouthStretchLeft: 0.3, mouthStretchRight: 0.3 },
  smug: { browOuterUpLeft: 0.45, browDownRight: 0.25, eyeSquintLeft: 0.2, eyeSquintRight: 0.35, mouthSmileLeft: 0.5, mouthSmileRight: 0.12, mouthDimpleLeft: 0.25 },
  drunk_droopy: { eyeBlinkLeft: 0.5, eyeBlinkRight: 0.42, browInnerUp: 0.2, browDownLeft: 0.1, cheekSquintLeft: 0.15, mouthSmileLeft: 0.2, mouthSmileRight: 0.05, jawOpen: 0.04, eyeLookDownLeft: 0.15, eyeLookDownRight: 0.15 },
};
export const EMOTION_IDS = Object.keys(EMOTIONS);

const MOUTH = /^(jaw|mouth|tongue)/;
const ADDITIVE_MOUTH = new Set(['mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthDimpleLeft', 'mouthDimpleRight']);

/**
 * Speech + emotion: the emotion (with intensity, or a blend { happy: 0.6, smug: 0.3 }) is added to the speech weights;
 * mouth shapes from speech are never overwritten (only the emotion's corners add to them, and a little jaw only while
 * silent). Values clamp to [0, 1].
 */
export function layerEmotion(speech = {}, emotion = 'neutral', intensity = 1) {
  const blend = typeof emotion === 'string' ? { [emotion]: intensity } : emotion || {};
  const out = { ...speech };
  const talking = (speech.jawOpen || 0) + (speech.mouthFunnel || 0) + (speech.mouthPucker || 0) + (speech.mouthPressLeft || 0) > 0.05;
  for (const [id, k] of Object.entries(blend)) {
    const e = EMOTIONS[id];
    if (!e) continue;
    for (const [key, v] of Object.entries(e)) {
      if (MOUTH.test(key) && !ADDITIVE_MOUTH.has(key) && talking) continue;
      out[key] = Math.min(1, (out[key] || 0) + v * k);
    }
  }
  return out;
}
