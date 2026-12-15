// Measuring sound: loudness (LUFS, ITU-R BS.1770), speech activity, beats, peaks, and a limiter.
// Plain functions on Float32Arrays so they run anywhere and can be tested with numbers.

export const dbToGain = (db) => Math.pow(10, db / 20);
export const gainToDb = (g) => (g > 1e-10 ? 20 * Math.log10(g) : -200);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}

/** K-weighting (the ear-like filter of BS.1770): a high shelf, then a high-pass. */
function kWeight(x, sr) {
  // Stage 1: high shelf, +4 dB above about 1.7 kHz.
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sr);
  const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const s1 = biquad(x, (Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  // Stage 2: high-pass at about 38 Hz.
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / sr);
  a0 = 1 + K / Q + K * K;
  return biquad(s1, 1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
}

const lk = (p) => -0.691 + 10 * Math.log10(Math.max(p, 1e-12));

/** The gating of BS.1770 over the power of each 400 ms block: absolute gate -70 LUFS, relative gate -10 LU. */
function gated(powers) {
  const abs = powers.filter((p) => lk(p) > -70);
  if (!abs.length) return -Infinity;
  const mean = abs.reduce((a, b) => a + b, 0) / abs.length;
  const rel = lk(mean) - 10;
  const kept = abs.filter((p) => lk(p) > rel);
  if (!kept.length) return -Infinity;
  return lk(kept.reduce((a, b) => a + b, 0) / kept.length);
}

/**
 * Integrated loudness in LUFS of one or two channels, with the standard gating
 * (400 ms blocks, 75% overlap, absolute gate -70 LUFS, relative gate -10 LU).
 * Returns -Infinity for silence.
 */
export function loudness(channels, sr) {
  const ch = channels.filter(Boolean).slice(0, 2).map((c) => kWeight(c, sr));
  if (!ch.length || !ch[0].length) return -Infinity;
  const block = Math.round(0.4 * sr), hop = Math.round(0.1 * sr);
  const n = ch[0].length;
  const powers = [];
  if (n < block) {
    let p = 0;
    for (const c of ch) { let s = 0; for (let i = 0; i < n; i++) s += c[i] * c[i]; p += s / Math.max(1, n); }
    powers.push(p);
  } else {
    // Running sums per hop keep this linear in the length.
    const hops = Math.floor(n / hop);
    const sums = new Float64Array(hops);
    for (const c of ch) for (let hI = 0; hI < hops; hI++) { let s = 0; const o = hI * hop; for (let i = 0; i < hop; i++) s += c[o + i] * c[o + i]; sums[hI] += s; }
    const per = Math.round(block / hop);
    for (let hI = 0; hI + per <= hops; hI++) { let s = 0; for (let j = 0; j < per; j++) s += sums[hI + j]; powers.push(s / block); }
  }
  return gated(powers);
}

/**
 * Integrated loudness from the energy of each tenth of a second (K-weighted, channels added), as a
 * LoudnessMeter collects it. `runs` is a list of unbroken stretches: blocks never span from one to the next,
 * so parts of a long programme measured apart can be read as one.
 */
export function loudnessOfHops(runs, sr) {
  const block = Math.round(0.4 * sr), hop = Math.round(0.1 * sr), per = Math.round(block / hop);
  const powers = [];
  for (const sums of runs) {
    if (!sums) continue;
    for (let h = 0; h + per <= sums.length; h++) { let s = 0; for (let j = 0; j < per; j++) s += sums[h + j]; powers.push(s / block); }
  }
  return gated(powers);
}

function kCoefs(sr) {
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sr);
  const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const one = [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / sr);
  a0 = 1 + K / Q + K * K;
  return [one, [1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0]];
}

/**
 * Loudness measured as the sound arrives, piece by piece: after the last piece, value() is what loudness()
 * gives for the whole, without the whole ever being in memory. `sums` holds the energy of each tenth of a
 * second so far, `pos` the samples taken in.
 */
export class LoudnessMeter {
  constructor(sr) {
    this.sr = sr;
    this.hop = Math.round(0.1 * sr);
    this.block = Math.round(0.4 * sr);
    this.k = kCoefs(sr);
    this.state = [new Float64Array(8), new Float64Array(8)];
    this.sums = [];
    this.pos = 0;
    this.part = 0; // energy of the tenth of a second being filled
    this.fill = 0;
    this.energy = 0; // all of it, for sound shorter than one block
  }

  push(channels) {
    const ch = (channels || []).filter(Boolean).slice(0, 2);
    if (!ch.length || !ch[0].length) return this;
    const n = ch[0].length;
    const e = new Float64Array(n);
    const [A, B] = this.k;
    for (let c = 0; c < ch.length; c++) {
      const x = ch[c], st = this.state[c];
      let x1 = st[0], x2 = st[1], y1 = st[2], y2 = st[3], u1 = st[4], u2 = st[5], v1 = st[6], v2 = st[7];
      for (let i = 0; i < n; i++) {
        const xi = x[i];
        const y = A[0] * xi + A[1] * x1 + A[2] * x2 - A[3] * y1 - A[4] * y2;
        x2 = x1; x1 = xi; y2 = y1; y1 = y;
        const v = B[0] * y + B[1] * u1 + B[2] * u2 - B[3] * v1 - B[4] * v2;
        u2 = u1; u1 = y; v2 = v1; v1 = v;
        e[i] += v * v;
      }
      st[0] = x1; st[1] = x2; st[2] = y1; st[3] = y2; st[4] = u1; st[5] = u2; st[6] = v1; st[7] = v2;
    }
    let part = this.part, fill = this.fill, all = 0;
    const hop = this.hop;
    for (let i = 0; i < n; i++) {
      part += e[i]; all += e[i];
      if (++fill === hop) { this.sums.push(part); part = 0; fill = 0; }
    }
    this.part = part; this.fill = fill; this.energy += all;
    this.pos += n;
    return this;
  }

  value() {
    if (!this.pos) return -Infinity;
    if (this.pos < this.block) return gated([this.energy / this.pos]);
    return loudnessOfHops([this.sums], this.sr);
  }
}

/**
 * 5.0.1: how loud a short sound is at its loudest, in LUFS: K-weighted, over its loudest tenth of a second.
 * The ear adds a sound up over about that long, so a tick of five milliseconds is far quieter than a whoosh with
 * the same peak, and this says so. (BS.1770's own "momentary" window is 400 ms, made for programmes: it reads a
 * tick as next to nothing. A peak alone reads a tick and a held tone as the same.) A sound shorter than the
 * window is measured over the window: the silence around it counts. Both channels are added, as in loudness().
 */
export function momentLoudness(channels, sr, win = 0.1) {
  const ch = channels.filter(Boolean).slice(0, 2).map((c) => kWeight(c, sr));
  if (!ch.length || !ch[0].length) return -Infinity;
  const n = ch[0].length;
  const hop = Math.max(1, Math.round(0.005 * sr)), per = Math.max(1, Math.round(win / 0.005));
  const hops = Math.ceil(n / hop);
  const sums = new Float64Array(hops);
  for (const c of ch) for (let h = 0; h < hops; h++) { let s = 0; const o = h * hop, e = Math.min(n, o + hop); for (let i = o; i < e; i++) s += c[i] * c[i]; sums[h] += s; }
  let best = 0, run = 0;
  for (let h = 0; h < hops; h++) { run += sums[h]; if (h >= per) run -= sums[h - per]; if (run > best) best = run; }
  const p = best / (per * hop);
  return p > 1e-14 ? lk(p) : -Infinity;
}

export function peak(channels) {
  let m = 0;
  for (const c of channels) if (c) for (let i = 0; i < c.length; i++) { const v = c[i] < 0 ? -c[i] : c[i]; if (v > m) m = v; }
  return m;
}

/** RMS level per window (seconds), mono mix of the given channels. */
export function envelope(channels, sr, win = 0.02) {
  const n = channels[0].length;
  const w = Math.max(1, Math.round(win * sr));
  const out = new Float32Array(Math.ceil(n / w));
  for (let k = 0; k < out.length; k++) {
    let s = 0, count = 0;
    const end = Math.min(n, (k + 1) * w);
    for (let i = k * w; i < end; i++) {
      let v = 0;
      for (const c of channels) v += c[i];
      v /= channels.length;
      s += v * v; count++;
    }
    out[k] = Math.sqrt(s / Math.max(1, count));
  }
  return out;
}

/**
 * Where someone is talking, from a level envelope (one value per `win` seconds).
 * The threshold adapts to the clip: a little above its quietest stretches.
 */
export function speechSegments(env, win = 0.02, { minSpeech = 0.18, minSilence = 0.32, pad = 0.08 } = {}) {
  if (!env.length) return [];
  const sorted = Float32Array.from(env).sort();
  const floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
  const loud = sorted[Math.floor(sorted.length * 0.95)] || 0;
  if (loud < 0.003) return [];
  const thr = Math.max(floor * 3.2, loud * 0.12, 0.004);
  const raw = [];
  let start = -1;
  for (let i = 0; i <= env.length; i++) {
    const on = i < env.length && env[i] > thr;
    if (on && start < 0) start = i;
    if (!on && start >= 0) { raw.push([start * win, i * win]); start = -1; }
  }
  // Join speech separated by pauses shorter than a breath, then drop blips.
  const joined = [];
  for (const seg of raw) {
    const last = joined[joined.length - 1];
    if (last && seg[0] - last[1] < minSilence) last[1] = seg[1];
    else joined.push(seg.slice());
  }
  const total = env.length * win;
  return joined.filter((s) => s[1] - s[0] >= minSpeech).map((s) => ({ start: Math.max(0, s[0] - pad), end: Math.min(total, s[1] + pad) }));
}

/** Brick-wall limiter with a short look-ahead. Works in place; returns how many dB it shaved at most. */
export function limit(channels, sr, ceilingDb = -1.5) {
  const ceil = dbToGain(ceilingDb);
  const n = channels[0].length;
  const look = Math.max(8, Math.round(0.004 * sr)), rel = Math.exp(-1 / (0.08 * sr));
  const need = new Float32Array(n);
  let any = false;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (const c of channels) { const v = Math.abs(c[i]); if (v > m) m = v; }
    if (m > ceil) { need[i] = ceil / m; any = true; } else need[i] = 1;
  }
  if (!any) return 0;
  // Gain needed at each sample: the lowest over the next `look` samples, let back up slowly.
  const gr = new Float32Array(n);
  const queue = new Int32Array(n);
  let head = 0, tail = 0, g = 1;
  for (let i = 0; i < n + look; i++) {
    if (i < n) { while (tail > head && need[queue[tail - 1]] >= need[i]) tail--; queue[tail++] = i; }
    const o = i - look;
    if (o < 0) continue;
    while (tail > head && queue[head] < o) head++;
    const win = tail > head ? need[queue[head]] : 1;
    g = win < g ? win : Math.min(1, win + (g - win) * rel);
    gr[o] = g;
  }
  // Average over the look-ahead so the gain glides down instead of stepping; it still arrives in time.
  let sum = 0, most = 1;
  for (let i = 0; i < n; i++) {
    sum += gr[i];
    if (i >= look) sum -= gr[i - look];
    const a = sum / Math.min(i + 1, look);
    if (a < most) most = a;
    for (const c of channels) c[i] *= a;
  }
  return gainToDb(most);
}

/** Min/max pairs for drawing a waveform `width` columns wide. */
export function waveformPeaks(channel, width) {
  const out = new Float32Array(width * 2);
  const step = channel.length / width;
  for (let x = 0; x < width; x++) {
    let lo = 0, hi = 0;
    const a = Math.floor(x * step), b = Math.min(channel.length, Math.floor((x + 1) * step) + 1);
    for (let i = a; i < b; i++) { const v = channel[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    out[x * 2] = lo; out[x * 2 + 1] = hi;
  }
  return out;
}

function downmix(channels, sr, target = 11025) {
  const step = Math.max(1, Math.round(sr / target));
  const n = Math.floor(channels[0].length / step);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < step; j++) { let v = 0; for (const c of channels) v += c[i * step + j]; s += v / channels.length; }
    out[i] = s / step;
  }
  return { data: out, sr: sr / step };
}

/**
 * Tempo and beat times for a piece of music.
 * Onset strength from band-energy rises, tempo by autocorrelation, beats by dynamic programming.
 * Returns { bpm, beats: [seconds], downbeats: [seconds], confidence }.
 */
export function detectBeats(channels, sr) {
  const { data, sr: r } = downmix(channels, sr);
  const hop = Math.round(r * 0.01161); // about 11.6 ms
  const frameRate = r / hop;
  const frames = Math.floor(data.length / hop) - 2;
  if (frames < 100) return { bpm: 0, beats: [], downbeats: [], confidence: 0 };
  // Three crude bands via one-pole filters: lows carry kicks, highs carry hats and snares.
  const onset = new Float32Array(frames);
  const low = new Float32Array(frames);
  let lp = 0, lp2 = 0;
  const aLow = Math.exp((-2 * Math.PI * 180) / r), aMid = Math.exp((-2 * Math.PI * 2200) / r);
  const prev = [0, 0, 0];
  for (let f = 0; f < frames; f++) {
    const e = [0, 0, 0];
    for (let i = 0; i < hop; i++) {
      const x = data[f * hop + i];
      lp = aLow * lp + (1 - aLow) * x;
      lp2 = aMid * lp2 + (1 - aMid) * x;
      e[0] += lp * lp; e[1] += (lp2 - lp) * (lp2 - lp); e[2] += (x - lp2) * (x - lp2);
    }
    let flux = 0;
    for (let b = 0; b < 3; b++) {
      const v = Math.log(1 + 400 * Math.sqrt(e[b] / hop));
      const d = v - prev[b];
      if (d > 0) flux += d * (b === 0 ? 1.4 : 1);
      if (b === 0) low[f] = Math.max(0, d);
      prev[b] = v;
    }
    onset[f] = flux;
  }
  // Remove the slow average so steady loud passages do not count as onsets.
  const meanWin = Math.round(frameRate * 0.5);
  const norm = new Float32Array(frames);
  let acc = 0;
  for (let f = 0; f < frames; f++) {
    acc += onset[f];
    if (f >= meanWin) acc -= onset[f - meanWin];
    norm[f] = Math.max(0, onset[f] - acc / Math.min(f + 1, meanWin));
  }
  // Tempo: best autocorrelation lag between 60 and 190 BPM, leaning toward 120.
  let best = 0, bestLag = 0, total = 0;
  const lagMin = Math.round((frameRate * 60) / 190), lagMax = Math.round((frameRate * 60) / 60);
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let s = 0;
    for (let f = 0; f + lag < frames; f++) s += norm[f] * norm[f + lag];
    // Add the double-period echo: real beats repeat at twice the lag too.
    let s2 = 0;
    for (let f = 0; f + 2 * lag < frames; f++) s2 += norm[f] * norm[f + 2 * lag];
    const bpm = (60 * frameRate) / lag;
    const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 118) / 0.9, 2));
    const score = (s + 0.5 * s2) * prior;
    total += score;
    if (score > best) { best = score; bestLag = lag; }
  }
  if (!bestLag) return { bpm: 0, beats: [], downbeats: [], confidence: 0 };
  // Refine the lag with a parabola through its neighbours.
  const period = bestLag;
  // Beat tracking (Ellis): pick beat frames that land on onsets and keep a steady period.
  const score = new Float32Array(frames), from = new Int32Array(frames).fill(-1);
  const tight = 100;
  for (let f = 0; f < frames; f++) {
    let bestPrev = -1, bestVal = 0;
    const lo = Math.max(0, f - Math.round(period * 2)), hi = f - Math.round(period / 2);
    for (let p = lo; p <= hi; p++) {
      const d = Math.log((f - p) / period);
      const v = score[p] - tight * d * d;
      if (bestPrev < 0 || v > bestVal) { bestVal = v; bestPrev = p; }
    }
    score[f] = norm[f] + (bestPrev >= 0 ? Math.max(0, bestVal) : 0);
    from[f] = bestPrev >= 0 && bestVal > 0 ? bestPrev : -1;
  }
  let end = frames - 1, top = -1;
  for (let f = Math.max(0, frames - Math.round(period * 2)); f < frames; f++) if (score[f] > top) { top = score[f]; end = f; }
  const idx = [];
  for (let f = end; f >= 0; f = from[f]) { idx.push(f); if (from[f] < 0) break; }
  idx.reverse();
  // Fill back to the start at the detected period, since the tracker begins at the first strong onset.
  while (idx.length && idx[0] - period > 0) idx.unshift(Math.round(idx[0] - period));
  const beats = idx.map((f) => (f * hop + hop / 2) / r);
  // Downbeat: the phase (of four) whose beats carry the most low-end energy.
  let phase = 0, phaseBest = -1;
  for (let ph = 0; ph < 4; ph++) {
    let s = 0, c = 0;
    for (let i = ph; i < idx.length; i += 4) { s += low[idx[i]] + (idx[i] > 0 ? low[idx[i] - 1] : 0) + (idx[i] + 1 < frames ? low[idx[i] + 1] : 0); c++; }
    const v = c ? s / c : 0;
    if (v > phaseBest) { phaseBest = v; phase = ph; }
  }
  const downbeats = beats.filter((_, i) => i % 4 === phase);
  const count = lagMax - lagMin + 1;
  return { bpm: Math.round(((60 * frameRate) / period) * 10) / 10, beats, downbeats, confidence: clamp((best / (total / count) - 1) / 3, 0, 1) };
}

/** The nearest of `points` to `t` if it is within `tolerance` seconds, else t itself. */
export function snap(t, points, tolerance) {
  let best = t, d = tolerance;
  for (const p of points) { const e = Math.abs(p - t); if (e <= d) { d = e; best = p; } }
  return best;
}
