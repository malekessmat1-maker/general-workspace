// 7.2: continuous mouth trajectories. Each phoneme segment pulls the face toward its viseme with an asymmetric
// negative-exponential dominance (Cohen & Massaro): D(t) = α·exp(-θ_attack·|τ|^c) before the segment's centre and
// α·exp(-θ_decay·|τ|^c) after it, τ = t_c + t_o − t; the face at t is the dominance-weighted mean of the targets.
// On top of that, the four articulation rules: (1) bilabials close fully (resistance 1, α = 3: the neighbours'
// dominance falls to 0 at the closure), (2) /f v/ keep the lower lip under the teeth and sibilants keep the jaw
// narrow, (3) the picture leads the sound by 1–2 frames and rounding is anticipated ~100 ms, tongue-only consonants
// (α = 0.2) let the vowels around them shape the lips, (4) JALI: vowels' jaw and lip activity scale with loudness.
import { VISEME_TABLE, arkitOf, asymmetryOf, rhubarbFrames } from './visemes.js';

const CLS = { vowel: { att: 9, dec: 8 }, rounded: { att: 6, dec: 9 }, bilabial: { att: 22, dec: 22 }, labiodental: { att: 18, dec: 18 }, dental: { att: 20, dec: 20 }, sibilant: { att: 16, dec: 16 }, tongue: { att: 20, dec: 20 }, rest: { att: 10, dec: 10 } };
const C_EXP = 1.0;

/** JALI scale from loudness relative to the utterance: quiet 0.15, normal 0.45, emphatic 0.8 → a multiplier. */
export function jaliScale(rms, mu, sigma) {
  if (!(sigma > 1e-9)) return 1;
  const z = (rms - mu) / sigma;
  const v = z <= -1 ? 0.15 : z >= 1 ? 0.8 : z < 0 ? 0.45 + (z + 0) * 0.3 : 0.45 + z * 0.35;
  return v / 0.45;
}

/**
 * The mouth of an utterance. segs: [{ phone, viseme, t0, t1, stressed, rms? }] (seconds). opts: { lead (s, default
 * 0.05: the picture 1–2 frames ahead), roundLead (0.1), actorId (asymmetry), loudness: { mu, sigma } }.
 * Returns { weightsAt(t), dominantAt(t), frames(fps), segments }.
 */
export function mouthTrack(segs, opts = {}) {
  const lead = opts.lead == null ? 0.05 : opts.lead, roundLead = opts.roundLead == null ? 0.1 : opts.roundLead;
  const asym = asymmetryOf(opts.actorId || '');
  const rmsList = segs.filter((s) => s.rms != null && VISEME_TABLE[s.viseme].cls !== 'rest').map((s) => s.rms);
  const mu = opts.loudness ? opts.loudness.mu : rmsList.length ? rmsList.reduce((a, b) => a + b, 0) / rmsList.length : 0;
  const sigma = opts.loudness ? opts.loudness.sigma : rmsList.length ? Math.sqrt(rmsList.reduce((a, b) => a + (b - mu) ** 2, 0) / rmsList.length) : 0;
  const S = segs.map((s) => {
    const v = VISEME_TABLE[s.viseme] || VISEME_TABLE.sil;
    const cls = v.cls;
    const k = CLS[cls] || CLS.vowel;
    const dur = Math.max(0.02, s.t1 - s.t0);
    // the dominance falls off over about the segment's own length (θ in 1/s, scaled by duration)
    const scale = 0.09 / Math.max(0.04, dur);
    let targets = arkitOf(s.viseme, { stressed: !!s.stressed, asym });
    if ((cls === 'vowel' || cls === 'rounded') && s.rms != null) {
      const j = jaliScale(s.rms, mu, sigma);
      targets = Object.fromEntries(Object.entries(targets).map(([key, val]) => [key, Math.min(1, val * (key === 'jawOpen' ? j : 0.6 + 0.4 * j))]));
    }
    const tOff = -lead - (cls === 'rounded' ? roundLead : 0);
    return { ...s, cls, alpha: v.alpha, att: k.att * scale, dec: k.dec * scale, tc: (s.t0 + s.t1) / 2, tOff, targets, dur };
  });
  const keys = [...new Set(S.flatMap((s) => Object.keys(s.targets)))];
  const bilabials = S.filter((s) => s.cls === 'bilabial');
  function dominance(s, t) {
    const tau = s.tc + s.tOff - t;
    const th = tau >= 0 ? s.att : s.dec;
    return s.alpha * Math.exp(-th * Math.pow(Math.abs(tau), C_EXP) * 4);
  }
  function weightsAt(t) {
    // only segments within reach matter
    let num = {}, den = 0;
    const ds = [];
    for (const s of S) {
      if (Math.abs(s.tc + s.tOff - t) > 0.45) continue;
      let d = dominance(s, t);
      // rule 1: a bilabial resists its neighbours — their dominance goes to 0 at its closure
      if (s.cls !== 'bilabial') for (const b of bilabials) { const dt = Math.abs(b.tc + b.tOff - t); const half = Math.max(0.025, b.dur / 2); if (dt < half) d *= dt / half; }
      ds.push([s, d]);
      den += d;
    }
    const out = {};
    if (den < 1e-6) return out;
    for (const k of keys) num[k] = 0;
    for (const [s, d] of ds) for (const k of keys) num[k] += d * (s.targets[k] || 0);
    for (const k of keys) { const v = num[k] / den; if (v > 1e-4) out[k] = v; }
    // the clamps of rules 1 and 2, inside each closure's own window
    for (const [s, d] of ds) {
      const w = d / den;
      if (w < 0.35) continue;
      const inside = Math.abs(s.tc + s.tOff - t) < s.dur / 2;
      if (!inside) continue;
      if (s.cls === 'bilabial') { out.mouthPressLeft = Math.max(out.mouthPressLeft || 0, 0.65); out.mouthPressRight = Math.max(out.mouthPressRight || 0, 0.65); out.jawOpen = Math.min(out.jawOpen || 0, 0.05); out.mouthClose = Math.max(out.mouthClose || 0, out.jawOpen || 0); }
      if (s.cls === 'labiodental') { out.mouthRollLower = Math.max(out.mouthRollLower || 0, 0.75); out.mouthUpperUpLeft = Math.max(out.mouthUpperUpLeft || 0, 0.35); out.mouthUpperUpRight = Math.max(out.mouthUpperUpRight || 0, 0.35); }
      if (s.cls === 'sibilant') out.jawOpen = Math.min(out.jawOpen || 0, 0.03);
    }
    return out;
  }
  function dominantAt(t) {
    let best = 'sil', bd = 0;
    for (const s of S) { if (Math.abs(s.tc + s.tOff - t) > 0.45) continue; const d = dominance(s, t) * (s.cls === 'rest' ? 0.5 : 1); if (d > bd) { bd = d; best = s.viseme; } }
    return bd > 1e-4 ? best : 'sil';
  }
  return {
    segments: S, keys, weightsAt, dominantAt, loudness: { mu, sigma },
    /** Frames at fps: [{ t, weights, viseme }] plus the Rhubarb shapes (on twos at 12 fps when stepped). */
    frames(fps = 24, { stepFps = null, from = 0, to = null } = {}) {
      const end = to == null ? (S.length ? S[S.length - 1].t1 + 0.2 : 0) : to;
      const out = [];
      for (let i = Math.floor(from * fps); i / fps <= end; i++) {
        const tt = stepFps ? Math.floor((i / fps) * stepFps) / stepFps : i / fps;
        out.push({ t: i / fps, weights: weightsAt(tt), viseme: dominantAt(tt) });
      }
      const rh = rhubarbFrames(out.map((f) => f.viseme));
      out.forEach((f, i) => { f.rhubarb = rh[i]; });
      return out;
    },
  };
}
