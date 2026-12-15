// 6.0: the six sound buses and the mastering chain, as one description that is turned into an FFmpeg filter graph.
// The preview (desktop: every window of sound goes through FFmpeg) and the export (the whole programme) are made
// from the same graph text, so what is heard while editing is what the file holds.
//
//   A1_dialogue   high-pass 80 Hz, noise reduction (afftdn nr 12, floor -40), a little mud and sibilance taken
//                 out, compressor -18 dB 3:1 (10 ms / 150 ms); it is also the key that ducks the music
//   A2_music      side-chain compressed by A1 (threshold 0.03, ratio 8, attack 20 ms, release 500 ms; never 0 ms),
//                 then -3.5 dB at 2.2 kHz (Q 1.2) on the middle of the stereo picture only, where a voice sits
//   A3_roomTone   a continuous loop at -38 dBFS: the sound never drops to digital silence across a cut
//   A4_risers     as made (a riser is cut 1 to 2 frames before the impact it leads to: mix.js)
//   A5_whooshes   high-pass 120 Hz
//   A6_impacts    +2.5 dB low shelf at 65 Hz
// Then all six are added with amix normalize=0 (a sum: no bus is turned down for being one of six), and the master
// is a two-pass EBU R128 loudnorm (I -14 LUFS, true peak -1 dBTP, LRA 9; or -12 LUFS for short music-led videos)
// in linear mode, after a limiter that leaves the AAC encoder room, verified on the finished file.

export const BUS_IDS = ['A1_dialogue', 'A2_music', 'A3_roomTone', 'A4_risers', 'A5_whooshes', 'A6_impacts'];
export const BUS_LABELS = { A1_dialogue: 'Dialogue', A2_music: 'Music', A3_roomTone: 'Room tone', A4_risers: 'Risers', A5_whooshes: 'Whooshes', A6_impacts: 'Impacts' };

/** The default settings of every bus and of the master (schema 1.0.0 audioMixProfile). */
export const MIX_PROFILE = {
  targetIntegratedLUFS: -14,
  maxTruePeakDbTP: -1,
  targetLRA: [4, 9],
  buses: {
    A1_dialogue: { targetAvgDbFS: [-12, -6], highpassHz: 80, nr: 12, nf: -40, mudHz: 300, mudDb: -2.5, deess: 0.4, compThresholdDb: -18, compRatio: 3, compAttackMs: 10, compReleaseMs: 150, compMakeupDb: 6 },
    A2_music: { duckUnderDialogueDbFS: [-28, -22], sidechain: { keyBus: 'A1_dialogue', thresholdLinear: 0.03, ratio: 8, attackMs: 20, releaseMs: 500 }, vocalCarveEQ: { freqHz: 2200, q: 1.2, gainDb: -3.5, midSideMode: 'mid_only' } },
    A3_roomTone: { targetDbFS: -38, loopContinuous: true },
    A4_risers: { targetDbFS: [-18, -12] },
    A5_whooshes: { highpassHz: 120, targetDbFS: [-18, -12] },
    A6_impacts: { lowShelfHz: 65, lowShelfGainDb: 2.5, targetDbFS: [-12, -8] },
  },
};
/** The two loudness targets: -14 LUFS everywhere, -12 for short-form led by its music (it plays against loud music). */
export const LOUDNESS_MODES = { standard: -14, competitive: -12 };
/** What the limiter before loudnorm leaves under the true-peak ceiling, for the AAC encoder's overshoot. */
export const AAC_HEADROOM_DB = 1.0;

const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const f3 = (v) => String(Math.round(v * 1000) / 1000);

/**
 * The settings of one take's buses: the profile, with what the archetype or the person changed (each kept inside
 * the spec's limits: attack and release never 0 ms, ratio 6 to 10, and so on).
 */
export function busSettings(over = {}) {
  const b = JSON.parse(JSON.stringify(MIX_PROFILE.buses));
  const o = over || {};
  const sc = (o.A2_music && o.A2_music.sidechain) || {};
  b.A2_music.sidechain = {
    keyBus: 'A1_dialogue',
    thresholdLinear: num(sc.thresholdLinear, 0.005, 0.5, 0.03),
    ratio: num(sc.ratio, 6, 10, 8),
    attackMs: num(sc.attackMs, 10, 50, 20),
    releaseMs: num(sc.releaseMs, 300, 800, 500),
  };
  const a1 = o.A1_dialogue || {};
  b.A1_dialogue.highpassHz = num(a1.highpassHz, 40, 150, 80);
  b.A1_dialogue.compRatio = num(a1.compRatio, 1.5, 6, 3);
  b.A1_dialogue.compThresholdDb = num(a1.compThresholdDb, -30, -6, -18);
  if (a1.nr === 0) b.A1_dialogue.nr = 0;
  const a6 = o.A6_impacts || {};
  b.A6_impacts.lowShelfGainDb = num(a6.lowShelfGainDb, 0, 6, 2.5);
  b.A3_roomTone.targetDbFS = num(o.A3_roomTone && o.A3_roomTone.targetDbFS, -45, -35, -38);
  return b;
}

/**
 * The bus part of the graph: six stereo inputs (labels, in BUS_IDS order) to one stereo sum labelled `out`.
 *   inputs   six labels such as ['1:a', ...], or 'split12': one 12-channel input [0:a], two channels a bus
 */
/**
 * The export writes each bus to disk as 24-bit PCM at 1/8 of its level (-18 dB of headroom, so a bus summed over
 * 0 dBFS before the master is never clipped), and the graph brings it back up by exactly 8 first. 24-bit at 1/8 is
 * 21 bits of the original: the error is 126 dB under full scale. Six buses of a 20-minute video take 2.1 GB of
 * working files instead of 2.8 GB of 32-bit floats.
 */
export const STEM_HEADROOM = 8;

export function busGraph({ inputs = 'split12', settings = busSettings(), out = 'mix', inputGain = 1 } = {}) {
  const s = settings;
  const parts = [];
  let L;
  if (inputs === 'split12') {
    parts.push(`[0:a]asplit=6${BUS_IDS.map((_, i) => `[s${i}]`).join('')}`);
    BUS_IDS.forEach((_, i) => parts.push(`[s${i}]pan=stereo|c0=c${i * 2}|c1=c${i * 2 + 1}[b${i}]`));
    L = BUS_IDS.map((_, i) => `b${i}`);
  } else {
    if (!Array.isArray(inputs) || inputs.length !== 6) throw new Error('busGraph needs six inputs, one for each bus.');
    const up = inputGain !== 1 ? `,volume=${f3(inputGain)}:precision=float` : '';
    BUS_IDS.forEach((_, i) => parts.push(`[${inputs[i]}]aformat=sample_fmts=flt:sample_rates=48000:channel_layouts=stereo${up}[b${i}]`));
    L = BUS_IDS.map((_, i) => `b${i}`);
  }
  const d = s.A1_dialogue;
  const a1 = [`highpass=f=${f3(d.highpassHz)}`];
  if (d.nr > 0) a1.push(`afftdn=nr=${f3(d.nr)}:nf=${f3(d.nf)}`);
  a1.push(`equalizer=f=${f3(d.mudHz)}:t=q:w=1:g=${f3(d.mudDb)}`);
  if (d.deess > 0) a1.push(`deesser=i=${f3(d.deess)}:m=0.5:f=0.5`);
  // (Make-up gain: the compressor takes about 6 dB off speech that arrives at -14 LUFS; it is given back, so the
  // dialogue stays at -12 to -6 dBFS and keys the side-chain at its full level.)
  a1.push(`acompressor=threshold=${f3(d.compThresholdDb)}dB:ratio=${f3(d.compRatio)}:attack=${f3(d.compAttackMs)}:release=${f3(d.compReleaseMs)}:makeup=${f3(Math.pow(10, (d.compMakeupDb || 0) / 20))}`);
  parts.push(`[${L[0]}]${a1.join(',')},asplit=2[d1][key]`);
  const sc = s.A2_music.sidechain, eq = s.A2_music.vocalCarveEQ;
  parts.push(`[${L[1]}][key]sidechaincompress=threshold=${f3(sc.thresholdLinear)}:ratio=${f3(sc.ratio)}:attack=${f3(sc.attackMs)}:release=${f3(sc.releaseMs)}:makeup=1[duck]`);
  // Mid/side: the carve is on the middle only, so the width of the music is left alone.
  parts.push(`[duck]pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0-0.5*c1,equalizer=f=${f3(eq.freqHz)}:t=q:w=${f3(eq.q)}:g=${f3(eq.gainDb)}:c=FL,pan=stereo|c0=c0+c1|c1=c0-c1[d2]`);
  parts.push(`[${L[2]}]anull[d3]`);
  parts.push(`[${L[3]}]anull[d4]`);
  parts.push(`[${L[4]}]highpass=f=${f3(s.A5_whooshes.highpassHz)}[d5]`);
  parts.push(`[${L[5]}]lowshelf=f=${f3(s.A6_impacts.lowShelfHz)}:g=${f3(s.A6_impacts.lowShelfGainDb)}[d6]`);
  parts.push(`[d1][d2][d3][d4][d5][d6]amix=inputs=6:normalize=0:duration=longest:dropout_transition=0[${out}]`);
  return parts.join(';\n');
}

/** The limiter that comes before loudnorm: its ceiling in dBFS so that, after the gain, peaks sit under the target. */
export function limiterCeiling(gainDb, { truePeak = MIX_PROFILE.maxTruePeakDbTP, headroom = AAC_HEADROOM_DB } = {}) {
  return Math.min(0, truePeak - headroom - gainDb);
}
const limiter = (ceilingDb) => `alimiter=limit=${Math.pow(10, ceilingDb / 20).toFixed(5)}:attack=5:release=50:level=disabled:asc=1`;

/**
 * The whole graph, as text for -filter_complex_script.
 *   stage   'preview': limiter and the gain loudnorm will apply (linear mode is a gain)
 *           'measure': limiter and loudnorm's first pass (print_format=json)
 *           'final':   limiter and loudnorm's second pass, linear, with the measured values
 *   master  { gainDb, ceilingDb, target, measured }
 */
export function masterGraph({ inputs = 'split12', settings = busSettings(), stage = 'preview', master = {}, out = 'out', inputGain = 1 } = {}) {
  const target = num(master.target, -24, -9, MIX_PROFILE.targetIntegratedLUFS);
  const tp = MIX_PROFILE.maxTruePeakDbTP, lra = MIX_PROFILE.targetLRA[1];
  const lim = master.ceilingDb != null ? limiter(master.ceilingDb) : 'anull';
  let tail;
  if (stage === 'measure') tail = `${lim},loudnorm=I=${target}:TP=${tp}:LRA=${lra}:print_format=json`;
  else if (stage === 'final') {
    const m = master.measured;
    if (!m) throw new Error('The second loudness pass needs the first pass\'s figures.');
    // (6.1: master.tpMargin lowers the true-peak target of this pass after a file came out over -1 dBTP: when
    // loudnorm cannot stay linear it limits to TP itself, and the AAC encoder then adds its overshoot on top)
    const tpOut = Math.round((tp - Math.max(0, Math.min(3, Number(master.tpMargin) || 0))) * 100) / 100;
    tail = `${lim},loudnorm=I=${target}:TP=${tpOut}:LRA=${lra}:measured_I=${f3(m.input_i)}:measured_TP=${f3(m.input_tp)}:measured_LRA=${f3(m.input_lra)}:measured_thresh=${f3(m.input_thresh)}:offset=${f3(m.target_offset || 0)}:linear=true:print_format=json,aresample=48000`;
  } else tail = `${lim},volume=${f3(master.gainDb || 0)}dB`;
  return `${busGraph({ inputs, settings, out: 'mix', inputGain })};\n[mix]${tail}[${out}]`;
}

/** loudnorm's JSON report, from FFmpeg's log. */
export function parseLoudnorm(log) {
  const s = String(log || '');
  const i = s.lastIndexOf('{');
  if (i < 0) return null;
  const j = s.indexOf('}', i);
  try {
    const o = JSON.parse(s.slice(i, j + 1));
    const n = (k) => (o[k] == null ? null : Number(o[k]));
    return { input_i: n('input_i'), input_tp: n('input_tp'), input_lra: n('input_lra'), input_thresh: n('input_thresh'), output_i: n('output_i'), output_tp: n('output_tp'), output_lra: n('output_lra'), target_offset: n('target_offset'), normalization_type: o.normalization_type || '' };
  } catch { return null; }
}
/** The gain the second, linear pass applies: what the preview applies too. */
export const linearGain = (measured, target = MIX_PROFILE.targetIntegratedLUFS) => (measured && Number.isFinite(measured.input_i) ? target - measured.input_i : 0);

/**
 * Which bus an effect goes on, from its id, name and group: a riser builds to something, a whoosh moves air,
 * everything that strikes (hits, booms, pops, clicks, dings) is an impact.
 */
export function busOfSfx(id = '', def = null) {
  const s = `${id} ${(def && def.name) || ''} ${(def && def.group) || ''}`.toLowerCase();
  if (/rise|riser|swell|build|tension|reverse|suck|uplift|sweep up/.test(s)) return 'A4_risers';
  if (/whoosh|swish|swipe|swoosh|woosh|whip|air|zip|slide|swing|pass|transition/.test(s)) return 'A5_whooshes';
  return 'A6_impacts';
}

/** Interleave six stereo buses (each [L, R], same length) into one 12-channel Float32Array. */
export function interleave12(buses, n) {
  const out = new Float32Array(n * 12);
  for (let b = 0; b < 6; b++) {
    const pair = buses[b];
    if (!pair) continue;
    const l = pair[0], r = pair[1];
    for (let i = 0; i < n; i++) { out[i * 12 + b * 2] = l[i] || 0; out[i * 12 + b * 2 + 1] = r[i] || 0; }
  }
  return out;
}

/**
 * A take's mix settings, from its timeline (`tl.audioMix`, set by an archetype or in the Audio tab):
 * { settings (the buses), target (LUFS), mode }.
 */
export function audioMixOf(tl) {
  const a = (tl && tl.audioMix) || {};
  const mode = a.loudness === 'competitive' ? 'competitive' : 'standard';
  return { mode, target: LOUDNESS_MODES[mode], settings: busSettings(a.buses || {}) };
}
