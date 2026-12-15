// The built-in sound effects pack. Every sound is designed here and rendered on the person's own
// device with the Web Audio API, so the pack costs nothing to download, carries no licence, and
// each sound has variants (pitch, length, stereo side) so the same whoosh is not heard twice in a row.

import { loudness, dbToGain } from './dsp.js';

import { moreSfx, MORE_BEDS } from './synth-more.js';
import { viralSfx } from './synth-viral.js';
import { themeSfx } from './synth-themes.js';
import { styleSfx } from './synth-styles.js';
import { studioSfx } from './synth-studio.js';
export const SR = 48000;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rngFrom(seed) {
  let a = hash(String(seed)) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const noiseCache = new Map();
function noiseData(kind, seed = 'n') {
  const key = kind + seed;
  let d = noiseCache.get(key);
  if (d) return d;
  const r = rngFrom(key);
  const n = SR * 3;
  d = [new Float32Array(n), new Float32Array(n)];
  for (const c of d) {
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      if (kind === 'pink') {
        // Paul Kellet's economy pink filter.
        b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
        c[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
      } else c[i] = w;
    }
  }
  noiseCache.set(key, d);
  return d;
}

const irCache = new Map();
function impulse(ctx, seconds, bright) {
  const key = seconds + ':' + bright;
  let d = irCache.get(key);
  if (!d) {
    const r = rngFrom('ir' + key);
    const n = Math.round(SR * seconds);
    d = [new Float32Array(n), new Float32Array(n)];
    for (const c of d) {
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const a = Math.pow(1 - t, 2.2) * Math.exp(-3.2 * t);
        const cut = bright * (1 - 0.75 * t);
        lp += cut * ((r() * 2 - 1) - lp);
        c[i] = lp * a * (i < 200 ? i / 200 : 1);
      }
    }
    irCache.set(key, d);
  }
  const buf = ctx.createBuffer(2, d[0].length, SR);
  buf.copyToChannel(d[0], 0); buf.copyToChannel(d[1], 1);
  return buf;
}

export function ramp(param, pts, t0, kind = 'l') {
  if (typeof pts === 'number') { param.setValueAtTime(pts, Math.max(0, t0)); return; }
  param.setValueAtTime(kind === 'e' ? Math.max(1e-4, pts[0][1]) : pts[0][1], Math.max(0, t0 + pts[0][0]));
  for (let i = 1; i < pts.length; i++) {
    const [t, v, c] = pts[i];
    const mode = c || kind;
    const at = Math.max(0, t0 + t);
    if (mode === 'e') param.exponentialRampToValueAtTime(Math.max(1e-4, v), at);
    else if (mode === 's') param.setValueAtTime(v, at);
    else param.linearRampToValueAtTime(v, at);
  }
}

/** A small toolkit bound to one offline context: voices, noise, reverb sends. */
export function kit(ctx, out, seed) {
  const rng = rngFrom(seed);
  const rooms = new Map();
  const noises = new Map();
  const k = {
    ctx, out, rng,
    noise(kind) {
      // One buffer per colour per context: every hat and shaker shares it.
      const name = kind === 'pink' ? 'pink' : 'white';
      let buf = noises.get(name);
      if (!buf) {
        const d = noiseData(name);
        buf = ctx.createBuffer(2, d[0].length, SR);
        buf.copyToChannel(d[0], 0); buf.copyToChannel(d[1], 1);
        noises.set(name, buf);
      }
      return buf;
    },
    reverb(room = 'hall') {
      let r = rooms.get(room);
      if (!r) {
        r = ctx.createConvolver();
        r.buffer = room === 'big' ? impulse(ctx, 2.2, 0.35) : room === 'room' ? impulse(ctx, 0.5, 0.6) : impulse(ctx, 1.3, 0.45);
        const g = ctx.createGain();
        g.gain.value = room === 'big' ? 2.2 : 1.8;
        r.connect(g); g.connect(out);
        rooms.set(room, r);
      }
      return r;
    },
    /**
     * One sound source with pitch, filter and level envelopes.
     * o: { type, f, a, t0, dur, detune, rate, filter: { type, f, q }, filter2, drive, pan, send, room, trem: { rate, depth }, vib: { rate, depth } }
     */
    voice(o) {
      const t0 = o.t0 || 0, dur = o.dur;
      let src;
      if (o.type === 'noise' || o.type === 'pink') {
        src = ctx.createBufferSource();
        src.buffer = k.noise(o.type);
        src.loop = true;
        if (o.rate) ramp(src.playbackRate, o.rate, t0);
        src.start(Math.max(0, t0), rng() * 2);
      } else {
        src = ctx.createOscillator();
        src.type = o.type === 'saw' ? 'sawtooth' : o.type || 'sine';
        ramp(src.frequency, o.f, t0, 'e');
        if (o.detune) src.detune.value = o.detune;
        if (o.vib) {
          const l = ctx.createOscillator(), lg = ctx.createGain();
          ramp(l.frequency, o.vib.rate, t0);
          ramp(lg.gain, o.vib.depth, t0);
          l.connect(lg); lg.connect(src.frequency);
          l.start(Math.max(0, t0)); l.stop(t0 + dur + 0.05);
        }
        src.start(Math.max(0, t0));
      }
      src.stop(t0 + dur + 0.05);
      let node = src;
      for (const fl of [o.filter, o.filter2]) {
        if (!fl) continue;
        const f = ctx.createBiquadFilter();
        f.type = fl.type || 'lowpass';
        f.Q.value = fl.q ?? 0.8;
        ramp(f.frequency, fl.f, t0, 'e');
        node.connect(f); node = f;
      }
      if (o.drive) {
        const sh = ctx.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) { const x = (i / 511.5 - 1) * (1 + o.drive * 6); curve[i] = Math.tanh(x); }
        sh.curve = curve;
        node.connect(sh); node = sh;
      }
      const g = ctx.createGain();
      ramp(g.gain, o.a, t0);
      node.connect(g); node = g;
      if (o.trem) {
        const tg = ctx.createGain();
        tg.gain.value = 1 - o.trem.depth / 2;
        const l = ctx.createOscillator(), lg = ctx.createGain();
        l.type = o.trem.shape || 'sine';
        ramp(l.frequency, o.trem.rate, t0);
        lg.gain.value = o.trem.depth / 2;
        l.connect(lg); lg.connect(tg.gain);
        l.start(Math.max(0, t0)); l.stop(t0 + dur + 0.05);
        node.connect(tg); node = tg;
      }
      if (o.pan !== undefined) {
        const p = ctx.createStereoPanner();
        ramp(p.pan, o.pan, t0);
        node.connect(p); node = p;
      }
      node.connect(o.to || out);
      if (o.send) {
        const s = ctx.createGain();
        s.gain.value = o.send;
        node.connect(s); s.connect(k.reverb(o.room));
      }
      return node;
    },
  };
  return k;
}

// ---- building blocks shared by several sounds --------------------------------------------------
export const bell = (k, f, t0, level = 0.5, len = 1.4, send = 0.22) => {
  const parts = [[1, 1, 1], [2, 0.22, 0.7], [2.76, 0.34, 0.5], [5.4, 0.14, 0.26], [8.93, 0.06, 0.14]];
  for (const [m, a, d] of parts) k.voice({ type: 'sine', f: f * m, t0, dur: len * d, a: [[0, 0], [0.004, level * a], [len * d, 0.0001, 'e']], send });
};
export const click = (k, t0, level = 0.8, tone = 3000) => {
  k.voice({ type: 'noise', t0, dur: 0.012, filter: { type: 'highpass', f: tone * 0.7 }, a: [[0, level], [0.008, 0]] });
  k.voice({ type: 'sine', f: tone, t0, dur: 0.014, a: [[0, level * 0.35], [0.012, 0]] });
};
export const kick = (k, t0, level = 0.9, f0 = 150) => {
  k.voice({ type: 'sine', f: [[0, f0], [0.09, 48]], t0, dur: 0.24, a: [[0, level], [0.03, level * 0.9], [0.22, 0]] });
  k.voice({ type: 'noise', t0, dur: 0.02, filter: { type: 'lowpass', f: 2600 }, a: [[0, level * 0.4], [0.015, 0]] });
};
export const snare = (k, t0, level = 0.7) => {
  k.voice({ type: 'noise', t0, dur: 0.16, filter: { type: 'bandpass', f: 1900, q: 0.7 }, a: [[0, level], [0.14, 0.0001, 'e']] });
  k.voice({ type: 'sine', f: [[0, 220], [0.06, 170]], t0, dur: 0.09, a: [[0, level * 0.6], [0.08, 0]] });
};
export const crash = (k, t0, level = 0.6, len = 1.1) => {
  k.voice({ type: 'noise', t0, dur: len, filter: { type: 'highpass', f: 3800 }, filter2: { type: 'lowpass', f: 13000 }, a: [[0, level], [0.04, level * 0.8], [len, 0.0001, 'e']], send: 0.2 });
};
const whooshShape = (k, v, len, lo, hi, end, level, extra = {}) => {
  const mid = len * 0.5;
  k.voice({ type: 'pink', dur: len, filter: { type: 'bandpass', f: [[0, lo * v.p], [mid, hi * v.p], [len, end * v.p]], q: 1.3 }, a: [[0, 0], [mid * 0.92, level], [len, 0]], pan: [[0, -0.75 * v.side], [len, 0.75 * v.side]], send: 0.1, ...extra });
  k.voice({ type: 'noise', dur: len, filter: { type: 'highpass', f: 4200 }, a: [[0, 0], [mid, level * 0.22], [len * 0.9, 0]], pan: [[0, -0.5 * v.side], [len, 0.5 * v.side]] });
};

// ---- the catalogue -----------------------------------------------------------------------------
// len: seconds rendered. sync: where the moment that should land on the cut sits inside the sound.
// level: default dB offset in a mix.
const S = (id, name, group, len, sync, level, build, extra = {}) => ({ id, name, group, len, sync, level, build, ...extra });

const CORE = [
  S('whoosh', 'Whoosh', 'Transitions', 0.55, 0.27, -9, (k, v) => whooshShape(k, v, 0.55, 350, 2600, 520, 0.9)),
  S('whoosh-fast', 'Fast whoosh', 'Transitions', 0.3, 0.15, -9, (k, v) => whooshShape(k, v, 0.3, 600, 4200, 900, 0.9)),
  S('whoosh-deep', 'Deep whoosh', 'Transitions', 0.85, 0.42, -8, (k, v) => {
    whooshShape(k, v, 0.85, 120, 900, 170, 0.95);
    k.voice({ type: 'sine', f: [[0, 60], [0.42, 105 * v.p], [0.85, 48]], dur: 0.85, a: [[0, 0], [0.4, 0.5], [0.85, 0]] });
  }),
  S('swish', 'Swish', 'Transitions', 0.22, 0.1, -11, (k, v) => {
    k.voice({ type: 'noise', dur: 0.22, filter: { type: 'highpass', f: [[0, 2500], [0.1, 7000 * v.p], [0.22, 3500]] }, a: [[0, 0], [0.09, 0.7], [0.22, 0]], pan: [[0, -0.6 * v.side], [0.22, 0.6 * v.side]] });
  }),
  S('swipe', 'Swipe', 'Transitions', 0.18, 0.09, -13, (k, v) => {
    k.voice({ type: 'noise', dur: 0.18, filter: { type: 'bandpass', f: [[0, 1500], [0.09, 5200 * v.p], [0.18, 2400]], q: 1 }, a: [[0, 0], [0.08, 0.6], [0.18, 0]] });
  }),
  S('air-rise', 'Air rise', 'Transitions', 0.9, 0.88, -10, (k, v) => {
    k.voice({ type: 'noise', dur: 0.9, filter: { type: 'bandpass', f: [[0, 800], [0.88, 5200 * v.p]], q: 0.9 }, a: [[0, 0.002], [0.86, 0.85, 'e'], [0.9, 0]], send: 0.12 });
  }),
  S('riser', 'Riser', 'Build-ups', 1.6, 1.58, -10, (k, v) => {
    k.voice({ type: 'noise', dur: 1.6, filter: { type: 'bandpass', f: [[0, 250], [1.58, 7000]], q: 2 }, a: [[0, 0.02], [1.54, 0.85, 'e'], [1.6, 0]], send: 0.15 });
    k.voice({ type: 'saw', f: [[0, 110 * v.p], [1.58, 880 * v.p]], dur: 1.6, filter: { type: 'lowpass', f: [[0, 400], [1.58, 5200]] }, a: [[0, 0.01], [1.54, 0.24, 'e'], [1.6, 0]], trem: { rate: [[0, 4], [1.58, 18]], depth: 0.7 } });
  }),
  S('riser-long', 'Long riser', 'Build-ups', 3.2, 3.18, -10, (k, v) => {
    k.voice({ type: 'noise', dur: 3.2, filter: { type: 'bandpass', f: [[0, 180], [3.18, 7500]], q: 2.2 }, a: [[0, 0.01], [3.12, 0.85, 'e'], [3.2, 0]], send: 0.18 });
    k.voice({ type: 'saw', f: [[0, 82 * v.p], [3.18, 660 * v.p]], dur: 3.2, filter: { type: 'lowpass', f: [[0, 300], [3.18, 5000]] }, a: [[0, 0.008], [3.12, 0.24, 'e'], [3.2, 0]], trem: { rate: [[0, 3], [3.18, 20]], depth: 0.7 } });
  }),
  S('tension', 'Tension pulse', 'Build-ups', 2.4, 2.38, -9, (k, v) => {
    k.voice({ type: 'sine', f: 55 * v.p, dur: 2.4, a: [[0, 0.05], [2.3, 0.9, 'e'], [2.4, 0]], trem: { rate: [[0, 2], [2.38, 9]], depth: 0.85 }, drive: 0.3 });
    k.voice({ type: 'pink', dur: 2.4, filter: { type: 'lowpass', f: [[0, 400], [2.38, 2000]] }, a: [[0, 0.01], [2.3, 0.3, 'e'], [2.4, 0]] });
  }),
  S('reverse-cymbal', 'Reverse cymbal', 'Build-ups', 1.3, 1.28, -11, (k) => {
    k.voice({ type: 'noise', dur: 1.3, filter: { type: 'highpass', f: 3000 }, filter2: { type: 'lowpass', f: [[0, 6000], [1.28, 14000]] }, a: [[0, 0.002], [1.25, 0.8, 'e'], [1.3, 0]] });
  }),
  S('downlifter', 'Downlifter', 'Build-ups', 1.2, 0, -10, (k, v) => {
    k.voice({ type: 'noise', dur: 1.2, filter: { type: 'bandpass', f: [[0, 6000], [1.2, 180]], q: 1.6 }, a: [[0, 0.8], [1.2, 0.0001, 'e']], send: 0.2 });
    k.voice({ type: 'sine', f: [[0, 440 * v.p], [1.1, 60]], dur: 1.2, a: [[0, 0.25], [1.2, 0]] });
  }),
  S('hit', 'Cinematic hit', 'Impacts', 1.6, 0, -6, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 130 * v.p], [0.22, 42]], dur: 1.0, a: [[0, 1], [0.05, 0.9], [0.9, 0]], drive: 0.35 });
    k.voice({ type: 'noise', dur: 0.2, filter: { type: 'lowpass', f: [[0, 3200], [0.2, 500]] }, a: [[0, 0.8], [0.16, 0]], send: 0.35 });
    k.voice({ type: 'noise', dur: 0.02, filter: { type: 'highpass', f: 3000 }, a: [[0, 0.5], [0.012, 0]] });
  }),
  S('boom', 'Deep boom', 'Impacts', 2.6, 0, -5, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 72 * v.p], [0.5, 30]], dur: 2.3, a: [[0, 1], [0.1, 0.95], [2.2, 0]], drive: 0.5, send: 0.2, room: 'big' });
    k.voice({ type: 'pink', dur: 0.6, filter: { type: 'lowpass', f: [[0, 600], [0.5, 120]] }, a: [[0, 0.6], [0.5, 0]], send: 0.4, room: 'big' });
  }),
  S('thud-big', 'Heavy thud', 'Impacts', 2.8, 0, -5, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 95 * v.p], [0.3, 34]], dur: 1.6, a: [[0, 1], [0.08, 1], [1.5, 0]], drive: 0.9, send: 0.5, room: 'big' });
    k.voice({ type: 'noise', dur: 0.12, filter: { type: 'lowpass', f: 1800 }, a: [[0, 0.9], [0.1, 0]], send: 0.6, room: 'big' });
  }),
  S('punch', 'Punch', 'Impacts', 0.3, 0, -8, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 190 * v.p], [0.1, 55]], dur: 0.24, a: [[0, 1], [0.2, 0]], drive: 0.3 });
    k.voice({ type: 'noise', dur: 0.06, filter: { type: 'lowpass', f: 1200 }, a: [[0, 0.6], [0.05, 0]] });
  }),
  S('thump', 'Soft thump', 'Impacts', 0.4, 0, -9, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 90 * v.p], [0.15, 45]], dur: 0.38, a: [[0, 0.9], [0.35, 0]] });
  }),
  S('slam', 'Metal slam', 'Impacts', 1.3, 0, -7, (k, v) => {
    [[1, 0.9, 0.8], [1.48, 0.7, 0.6], [2.21, 0.5, 0.45], [2.76, 0.4, 0.35], [3.42, 0.3, 0.3]].forEach(([m, a, d]) => k.voice({ type: 'sine', f: 210 * v.p * m, dur: d, a: [[0, a * 0.5], [d, 0.0001, 'e']], send: 0.3 }));
    k.voice({ type: 'noise', dur: 0.1, filter: { type: 'bandpass', f: 2500, q: 0.8 }, a: [[0, 0.7], [0.08, 0]], send: 0.3 });
  }),
  S('pop', 'Pop', 'Clicks and pops', 0.12, 0, -11, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 380 * v.p], [0.05, 980 * v.p]], dur: 0.1, a: [[0, 0], [0.004, 0.9], [0.09, 0]] });
  }),
  S('pop-soft', 'Soft pop', 'Clicks and pops', 0.12, 0, -14, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 300 * v.p], [0.05, 620 * v.p]], dur: 0.1, a: [[0, 0], [0.005, 0.6], [0.09, 0]] });
  }),
  S('click', 'Click', 'Clicks and pops', 0.04, 0, -12, (k, v) => click(k, 0, 0.9, 2600 * v.p)),
  S('tick', 'Tick', 'Clicks and pops', 0.05, 0, -13, (k, v) => {
    k.voice({ type: 'sine', f: 3200 * v.p, dur: 0.035, a: [[0, 0.6], [0.03, 0]] });
    k.voice({ type: 'sine', f: 1600 * v.p, dur: 0.03, a: [[0, 0.3], [0.025, 0]] });
  }),
  S('tap', 'Tap', 'Clicks and pops', 0.07, 0, -12, (k) => {
    k.voice({ type: 'noise', dur: 0.05, filter: { type: 'lowpass', f: 900 }, a: [[0, 0.9], [0.04, 0]] });
  }),
  S('blip', 'Blip', 'Clicks and pops', 0.1, 0, -13, (k, v) => {
    k.voice({ type: 'square', f: 1320 * v.p, dur: 0.09, filter: { type: 'lowpass', f: 4000 }, a: [[0, 0.4], [0.06, 0.3], [0.08, 0]] });
  }),
  S('ding', 'Ding', 'Bells', 1.6, 0, -11, (k, v) => bell(k, 1318 * v.p, 0, 0.6, 1.5)),
  S('chime', 'Chime', 'Bells', 1.5, 0, -11, (k, v) => [1047, 1319, 1568].forEach((f, i) => bell(k, f * v.p, i * 0.09, 0.5, 1.2))),
  S('success', 'Success', 'Bells', 1.1, 0.21, -11, (k, v) => [523, 659, 784, 1047].forEach((f, i) => {
    k.voice({ type: 'triangle', f: f * v.p, t0: i * 0.07, dur: 0.5, a: [[0, 0], [0.006, 0.5], [0.5, 0.0001, 'e']], send: 0.2 });
    if (i === 3) bell(k, f * v.p, i * 0.07, 0.3, 0.8);
  })),
  S('notify', 'Notification', 'Bells', 0.5, 0, -12, (k, v) => {
    k.voice({ type: 'sine', f: 880 * v.p, dur: 0.3, a: [[0, 0], [0.005, 0.55], [0.3, 0.0001, 'e']], send: 0.15 });
    k.voice({ type: 'sine', f: 1175 * v.p, t0: 0.12, dur: 0.35, a: [[0, 0], [0.005, 0.55], [0.35, 0.0001, 'e']], send: 0.15 });
  }),
  S('error', 'Error', 'Bells', 0.45, 0, -11, (k) => {
    for (const [f, t0] of [[196, 0], [156, 0.2]]) k.voice({ type: 'saw', f, t0, dur: 0.18, filter: { type: 'lowpass', f: 900 }, a: [[0, 0], [0.008, 0.5], [0.16, 0.5], [0.18, 0]] });
  }),
  S('sparkle', 'Sparkle', 'Bells', 1.0, 0.1, -13, (k, v) => {
    for (let i = 0; i < 11; i++) k.voice({ type: 'sine', f: (2500 + k.rng() * 4500) * v.p, t0: k.rng() * 0.6, dur: 0.26, a: [[0, 0], [0.004, 0.3], [0.25, 0.0001, 'e']], pan: k.rng() * 1.6 - 0.8, send: 0.3 });
  }),
  S('cash', 'Cash register', 'Bells', 1.0, 0.11, -11, (k, v) => {
    bell(k, 2093 * v.p, 0, 0.5, 0.6);
    bell(k, 2637 * v.p, 0.11, 0.6, 0.9);
    for (let i = 0; i < 6; i++) k.voice({ type: 'sine', f: 3000 + k.rng() * 4000, t0: 0.15 + k.rng() * 0.4, dur: 0.2, a: [[0, 0], [0.004, 0.18], [0.2, 0.0001, 'e']], send: 0.3 });
  }),
  S('glitch', 'Glitch', 'Tech', 0.42, 0.05, -11, (k, v) => {
    let t = 0;
    for (let i = 0; i < 9 && t < 0.4; i++) {
      const d = 0.03 + k.rng() * 0.035;
      if (k.rng() > 0.2) {
        const type = ['square', 'saw', 'noise'][Math.floor(k.rng() * 3)];
        k.voice({ type, f: (80 + k.rng() * 2900) * v.p, t0: t, dur: d, a: [[0, 0.5], [d - 0.004, 0.5], [d, 0]], drive: 0.8, pan: k.rng() * 1.4 - 0.7, filter: type === 'noise' ? { type: 'bandpass', f: 1000 + k.rng() * 5000, q: 2 } : undefined });
      }
      t += d;
    }
  }),
  S('static', 'Static burst', 'Tech', 0.5, 0, -13, (k) => {
    const a = [[0, 0]];
    for (let t = 0; t < 0.46; t += 0.03 + k.rng() * 0.04) a.push([t, k.rng() > 0.35 ? 0.6 : 0.05, 's']);
    a.push([0.5, 0, 's']);
    k.voice({ type: 'noise', dur: 0.5, filter: { type: 'bandpass', f: 3000, q: 0.5 }, a });
  }),
  S('data', 'Data blips', 'Tech', 0.52, 0, -14, (k, v) => {
    for (let i = 0; i < 12; i++) k.voice({ type: 'sine', f: (900 + k.rng() * 2300) * v.p, t0: i * 0.04, dur: 0.028, a: [[0, 0.45], [0.024, 0.4], [0.028, 0]] });
  }),
  S('camera', 'Camera shutter', 'Tech', 0.3, 0, -10, (k) => {
    k.voice({ type: 'noise', dur: 0.014, filter: { type: 'bandpass', f: 3500, q: 1 }, a: [[0, 0.9], [0.012, 0]] });
    k.voice({ type: 'saw', f: 120, t0: 0.012, dur: 0.06, filter: { type: 'lowpass', f: 600 }, a: [[0, 0.15], [0.058, 0]] });
    k.voice({ type: 'noise', t0: 0.07, dur: 0.02, filter: { type: 'bandpass', f: 1800, q: 1 }, a: [[0, 0.8], [0.018, 0]] });
  }),
  S('typing', 'Typing', 'Tech', 0.5, 0, -13, (k) => {
    let t = 0;
    for (let i = 0; i < 4; i++) {
      k.voice({ type: 'noise', t0: t, dur: 0.016, filter: { type: 'bandpass', f: 2200 + k.rng() * 2000, q: 1.5 }, a: [[0, 0.7], [0.014, 0]] });
      k.voice({ type: 'sine', f: 180, t0: t, dur: 0.03, a: [[0, 0.25], [0.03, 0]] });
      t += 0.09 + k.rng() * 0.05;
    }
  }),
  S('boing', 'Boing', 'Comedy', 0.8, 0, -9, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 230 * v.p], [0.6, 160 * v.p]], dur: 0.75, a: [[0, 0], [0.006, 0.7], [0.75, 0.0001, 'e']], vib: { rate: 11, depth: [[0, 150], [0.7, 1]] } });
    k.voice({ type: 'sine', f: [[0, 460 * v.p], [0.6, 320 * v.p]], dur: 0.5, a: [[0, 0], [0.006, 0.2], [0.5, 0.0001, 'e']], vib: { rate: 11, depth: [[0, 300], [0.5, 1]] } });
  }),
  S('slide-up', 'Slide whistle up', 'Comedy', 0.56, 0.5, -10, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 480 * v.p], [0.5, 1500 * v.p]], dur: 0.55, a: [[0, 0], [0.03, 0.6], [0.5, 0.5], [0.55, 0]], vib: { rate: 6, depth: 12 } });
    k.voice({ type: 'noise', dur: 0.55, filter: { type: 'bandpass', f: [[0, 900], [0.5, 2800]], q: 3 }, a: [[0, 0], [0.03, 0.07], [0.55, 0]] });
  }),
  S('slide-down', 'Slide whistle down', 'Comedy', 0.6, 0, -10, (k, v) => {
    k.voice({ type: 'sine', f: [[0, 1400 * v.p], [0.55, 420 * v.p]], dur: 0.6, a: [[0, 0], [0.03, 0.6], [0.52, 0.5], [0.6, 0]], vib: { rate: 6, depth: 12 } });
    k.voice({ type: 'noise', dur: 0.6, filter: { type: 'bandpass', f: [[0, 2600], [0.55, 800]], q: 3 }, a: [[0, 0], [0.03, 0.07], [0.6, 0]] });
  }),
  S('honk', 'Honk', 'Comedy', 0.34, 0, -9, (k, v) => {
    for (const f of [233, 294]) k.voice({ type: 'saw', f: f * v.p, dur: 0.32, filter: { type: 'bandpass', f: 900, q: 2.2 }, drive: 0.4, a: [[0, 0], [0.01, 0.6], [0.26, 0.5], [0.32, 0]] });
  }),
  S('sad-trombone', 'Sad trombone', 'Comedy', 2.4, 0, -9, (k) => {
    [[233, 0, 0.36], [220, 0.42, 0.36], [208, 0.84, 0.36], [196, 1.26, 1.05]].forEach(([f, t0, len], i) => {
      const last = i === 3;
      k.voice({ type: 'saw', f: last ? [[0, f], [0.5, f], [len, f * 0.86]] : [[0, f * 1.03], [0.06, f], [len, f * 0.985]], t0, dur: len, filter: { type: 'lowpass', f: [[0, 500], [0.08, 1350], [len, 600]], q: 3 }, a: [[0, 0], [0.03, 0.55], [len - 0.06, 0.45], [len, 0]], vib: last ? { rate: 5.5, depth: [[0, 0], [0.3, 6], [len, 9]] } : undefined, send: 0.12, room: 'room' });
    });
  }),
  S('rimshot', 'Ba-dum-tss', 'Comedy', 1.5, 0.32, -9, (k) => {
    k.voice({ type: 'sine', f: [[0, 190], [0.1, 130]], dur: 0.14, a: [[0, 0.9], [0.13, 0]] });
    k.voice({ type: 'sine', f: [[0, 150], [0.1, 95]], t0: 0.14, dur: 0.16, a: [[0, 0.9], [0.15, 0]] });
    kick(k, 0.32, 0.8);
    crash(k, 0.32, 0.6, 1.1);
  }),
  S('record-scratch', 'Record scratch', 'Comedy', 0.5, 0, -9, (k) => {
    k.voice({ type: 'pink', dur: 0.5, rate: [[0, 1], [0.12, 2.6], [0.2, 0.4], [0.32, 2.2], [0.45, 0.3]], filter: { type: 'bandpass', f: [[0, 800], [0.12, 2400], [0.2, 600], [0.32, 2200], [0.45, 500]], q: 1.4 }, drive: 0.5, a: [[0, 0], [0.02, 0.9], [0.19, 0.9], [0.21, 0.2], [0.24, 0.9], [0.44, 0.8], [0.5, 0]] });
  }),
  S('crickets', 'Crickets', 'Comedy', 2.0, 0, -14, (k) => {
    k.voice({ type: 'sine', f: 4300, dur: 2, a: [[0, 0], [0.05, 0.3], [0.3, 0.3], [0.32, 0], [0.7, 0], [0.72, 0.3], [1.0, 0.3], [1.02, 0], [1.4, 0], [1.42, 0.3], [1.7, 0.3], [1.72, 0]], trem: { rate: 44, depth: 1, shape: 'square' } });
  }),
  S('drumroll', 'Drum roll', 'Comedy', 2.4, 1.36, -9, (k) => {
    let t = 0, gap = 0.09;
    while (t < 1.3) { snare(k, t, 0.25 + 0.4 * (t / 1.3)); t += gap; gap = Math.max(0.034, gap * 0.94); }
    kick(k, 1.36, 0.9);
    crash(k, 1.36, 0.7, 1.0);
  }),
  S('tada', 'Ta-da', 'Comedy', 1.4, 0.18, -10, (k, v) => {
    for (const [t0, len] of [[0, 0.12], [0.18, 1.0]]) for (const f of [523, 659, 784, 1047]) k.voice({ type: 'saw', f: f * v.p, t0, dur: len, filter: { type: 'lowpass', f: [[0, 800], [0.03, 3200], [len, 1200]] }, a: [[0, 0], [0.012, 0.22], [len * 0.7, 0.18], [len, 0]], send: 0.25 });
    bell(k, 2093 * v.p, 0.18, 0.25, 1.0);
  }),
  S('heartbeat', 'Heartbeat', 'Tension', 1.6, 0, -8, (k) => {
    for (const [t0, a] of [[0, 1], [0.22, 0.7], [0.8, 1], [1.02, 0.7]]) k.voice({ type: 'sine', f: [[0, 80], [0.1, 42]], t0, dur: 0.22, a: [[0, 0], [0.01, a], [0.2, 0]] });
  }),
  S('clock', 'Clock tick', 'Tension', 2.0, 0, -12, (k) => {
    for (let i = 0; i < 4; i++) {
      click(k, i * 0.5, 0.7, i % 2 ? 1500 : 2200);
      k.voice({ type: 'sine', f: i % 2 ? 900 : 1300, t0: i * 0.5, dur: 0.05, a: [[0, 0.25], [0.045, 0]], send: 0.1, room: 'room' });
    }
  }),
];

/** Quiet beds that run under a whole video. Rendered to the length asked for. */
export const BEDS = {
  room: (k, len) => {
    k.voice({ type: 'pink', dur: len, filter: { type: 'lowpass', f: 480 }, filter2: { type: 'highpass', f: 60 }, a: 0.012 });
    k.voice({ type: 'noise', dur: len, filter: { type: 'bandpass', f: 5200, q: 0.3 }, a: 0.0012 });
  },
  air: (k, len) => k.voice({ type: 'noise', dur: len, filter: { type: 'bandpass', f: 5000, q: 0.3 }, a: 0.006 }),
  wind: (k, len) => {
    const f = [[0, 400]];
    for (let t = 1; t < len; t += 1 + k.rng()) f.push([t, 280 + k.rng() * 480]);
    k.voice({ type: 'pink', dur: len, filter: { type: 'bandpass', f, q: 1.2 }, a: 0.06 });
  },
  rain: (k, len) => {
    k.voice({ type: 'noise', dur: len, filter: { type: 'highpass', f: 1500 }, filter2: { type: 'lowpass', f: 9000 }, a: 0.035 });
    for (let t = 0; t < len; t += 0.02 + k.rng() * 0.07) k.voice({ type: 'sine', f: 1800 + k.rng() * 3000, t0: t, dur: 0.012, a: [[0, 0.02 + k.rng() * 0.03], [0.01, 0]], pan: k.rng() * 2 - 1 });
  },
  vinyl: (k, len) => {
    k.voice({ type: 'pink', dur: len, filter: { type: 'lowpass', f: 300 }, a: 0.006 });
    for (let t = 0; t < len; t += 0.03 + k.rng() * 0.25) k.voice({ type: 'noise', t0: t, dur: 0.004, filter: { type: 'highpass', f: 2500 }, a: [[0, 0.03 + k.rng() * 0.05], [0.003, 0]], pan: k.rng() * 2 - 1 });
  },
};

Object.assign(BEDS, MORE_BEDS);

// Beds as effects: eight seconds of a place, faded in and out, to lay under a scene.
const AMBIENCE = [['amb-room', 'Room tone', 'room'], ['amb-city', 'City street', 'city'], ['amb-cafe', 'Cafe', 'cafe'], ['amb-forest', 'Forest birds', 'forest'], ['amb-ocean', 'Ocean waves', 'ocean'], ['amb-night', 'Night crickets', 'night'], ['amb-rain', 'Rain', 'rain'], ['amb-wind', 'Wind', 'wind'], ['amb-fire', 'Fireplace', 'fire'], ['amb-office', 'Office', 'office'], ['amb-crowd', 'Crowd murmur', 'crowd'], ['amb-space', 'Space drone', 'space'], ['amb-vinyl', 'Vinyl crackle', 'vinyl']]
  .map(([id, name, bed]) => S(id, name, 'Ambience', 8, 0, -16, (k) => {
    const g = k.ctx.createGain();
    g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, 0.5); g.gain.setValueAtTime(1, 7.3); g.gain.linearRampToValueAtTime(0, 8);
    g.connect(k.out);
    BEDS[bed](kit(k.ctx, g, 'amb:' + bed), 8);
  }, { bed }));

// (5.0.1: the studio pack comes first: it is the one to reach for, in the Sounds panel and in every list of sounds.)
export const SFX = [...studioSfx({ S, bell, click, kick, snare, crash, whooshShape }), ...CORE, ...moreSfx({ S, bell, click, kick, snare, crash, whooshShape }), ...viralSfx({ S, bell, click, kick, snare, crash, whooshShape }), ...themeSfx({ S, bell, click, kick, snare, crash, whooshShape }), ...styleSfx({ S, bell, click, kick, snare, crash, whooshShape }), ...AMBIENCE];

const byId = new Map(SFX.map((s) => [s.id, s]));
export const sfxInfo = (id) => byId.get(id) || null;

// ---- a sound by the name a person gives it -----------------------------------------------------------------
// No request to an AI carries the list of two hundred sounds. A person (or an AI) names a sound in plain words
// and the nearest one is found here.
const plain = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const byName = new Map(SFX.map((s) => [plain(s.name), s.id]));
const SOUND_ALSO = {
  swoosh: 'whoosh', woosh: 'whoosh', bell: 'ding', bang: 'boom', thud: 'thump', 'cash register': 'cash', kaching: 'ka-ching', 'cha ching': 'ka-ching', 'ka ching': 'ka-ching',
  'vine boom': 'deep-boom', 'meme boom': 'deep-boom', buzzer: 'wrong', 'wrong answer': 'wrong', correct: 'right', airhorn: 'air-horn', scratch: 'record-scratch', 'drum roll': 'drumroll',
  'ta da': 'tada', 'ba dum tss': 'rimshot', 'badum tss': 'rimshot', trombone: 'sad-trombone', 'slide whistle': 'slide-up', quack: 'duck', notification: 'notify', 'camera click': 'shutter',
  keyboard: 'keys', typewriter: 'typing', 'dun dun dun': 'dun-dun', applause: 'clap', explode: 'explosion', zipper: 'zip-up', register: 'cash', money: 'ka-ching', swell: 'swell',
  // (5.0.1: the studio pack by the names people give its sounds.)
  'bass hit': 'bass-thump', 'bass thump': 'bass-thump', 'air whoosh': 'air-whoosh', 'sub whoosh': 'sub-whoosh', 'cinematic whoosh': 'sub-whoosh',
  'card slide': 'card-slide', 'page slide': 'page-slide', 'soft shutter': 'shutter-soft', 'riser swell': 'riser-1s', 'long swell': 'riser-2s',
  'glass chime': 'glass-chime', 'notification ping': 'ping', 'reveal hit': 'reveal-hit', 'tension hit': 'tension-hit', 'crisp tick': 'crisp-tick',
  'heart beat': 'heartbeat', suspense: 'suspense-hit', reveal: 'sting-reveal', win: 'sting-win', fail: 'sting-fail', rewind: 'tape-rewind', laser: 'laser', pew: 'pshew', 'pew pew': 'pshew',
};
const SOUND_WORDS = new Set([...SFX.flatMap((x) => [...x.id.split('-'), ...plain(x.name).split(' ')]), ...Object.keys(SOUND_ALSO).flatMap((k) => k.split(' '))]);
const SOUND_NOISE = new Set(['a', 'an', 'the', 'sound', 'sounds', 'effect', 'effects', 'sfx', 'fx', 'noise']);
/**
 * The id of the sound a name means: "ding", "Cash register", "vine boom", "a soft pop sound". By default only a
 * name that is one of the sounds (its id, its name in the Sounds panel, or a common other name for it). With
 * `loose`, for a word that is known to be asking for a sound, also the sound that has every word asked for,
 * or failing that the one named by the last word ("loud boom" is a boom). Null when there is none.
 */
export function soundNamed(name, { loose = false } = {}) {
  const raw = String(name == null ? '' : name).trim();
  if (byId.has(raw)) return raw;
  const exact = (k) => { if (!k) return null; const id = k.replace(/ /g, '-'); return byId.has(id) ? id : SOUND_ALSO[k] && byId.has(SOUND_ALSO[k]) ? SOUND_ALSO[k] : byName.get(k) || null; };
  const k = plain(raw);
  const words = k.split(' ').filter((w) => w && !SOUND_NOISE.has(w));
  // "whooshes", "pops": the word without its plural, where that is a word one of the sounds has.
  const single = words.map((w) => (SOUND_WORDS.has(w) ? w : w.endsWith('es') && SOUND_WORDS.has(w.slice(0, -2)) ? w.slice(0, -2) : w.endsWith('s') && SOUND_WORDS.has(w.slice(0, -1)) ? w.slice(0, -1) : w));
  const hit = exact(k) || exact(words.join(' ')) || exact(single.join(' '));
  if (hit || !loose || !single.length) return hit;
  // Every word asked for is one of the sound's own; of those, the sound with the fewest other words.
  let best = null, size = Infinity;
  for (const s of SFX) {
    const own = new Set([...s.id.split('-'), ...plain(s.name).split(' ')]);
    if (single.every((w) => own.has(w)) && own.size < size) { best = s.id; size = own.size; }
  }
  return best || exact(single[single.length - 1]);
}
export const SFX_GROUPS = [...new Set(SFX.map((s) => s.group))];
/**
 * 5.0.1: the sounds the quick edit menu (a right-click on the picture or the timeline) offers first: the studio
 * pack, clean and quiet, made to sit under a voice. Any that this build does not have are left out.
 */
export const QUICK_SFX = ['air-whoosh', 'warm-pop', 'crisp-tick', 'glass-chime', 'bass-thump', 'riser-1s', 'reveal-hit', 'shutter-soft', 'whoosh-soft', 'pop-soft', 'tick', 'chime'].filter((id) => SFX.some((s) => s.id === id));

export function finish(buf, target) {
  // A few milliseconds of fade at both ends, then bring the peak to the target.
  let m = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    const n = d.length, edge = Math.min(144, n >> 3);
    for (let i = 0; i < edge; i++) { d[i] *= i / edge; d[n - 1 - i] *= i / edge; }
    for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > m) m = v; }
  }
  if (target && m > 1e-5) {
    const g = target / m;
    for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= g; }
  }
  return buf;
}

const cache = new Map();

// ---- rendering, with a limit ---------------------------------------------------------------------
// Every sound and every bar of music is made by an offline context, and what a render resolves is kept and
// shared: a render that never answered would leave every mix that needs that sound waiting for as long as
// the app is open. Nothing here has shown the browser doing that with these graphs, but a wait with no limit
// is how one stall becomes a frozen app, so each render has one. The context is held until it answers (so it
// cannot be let go of in the middle of its work); a render that has not answered after a generous time is made
// once more (the graph comes from a seed, so it is the same sound); and if that does not answer either, the
// failure is said in words and not kept, so the next mix tries again.
const rendering = new Set();
// Far longer than any machine takes (these renders run many times faster than the sound plays, in well under a
// second each here), so a slow or busy computer is never mistaken for one that is not answering.
const PATIENCE = (seconds) => 90000 + seconds * 4000;
let patience = PATIENCE;
/** For tests: how long a render of `seconds` may take, in ms, before it is made again. Call with nothing to put it back. */
export function setRenderPatience(f) { patience = f || PATIENCE; }
let told = null;
/** Be told, in a sentence, when a render had to be made again (the app writes it to its log). */
export function onRenderRetry(f) { told = f || null; }

/** Render `seconds` of stereo sound from the graph that `make(ctx)` builds on a new offline context. Resolves an AudioBuffer. */
export async function renderOffline(seconds, make) {
  const frames = Math.ceil(seconds * SR);
  for (let attempt = 1; ; attempt++) {
    const ctx = new OfflineAudioContext(2, frames, SR);
    make(ctx);
    rendering.add(ctx);
    let timer = 0;
    try {
      const buf = await Promise.race([ctx.startRendering(), new Promise((r) => { timer = setTimeout(r, patience(seconds), null); })]);
      if (buf) return buf;
    } finally { clearTimeout(timer); rendering.delete(ctx); }
    if (attempt >= 2) throw new Error('A sound could not be made: the sound engine did not answer. Close Rushes and open it again.');
    try { if (told) told(`A sound of ${seconds.toFixed(1)} s was made a second time: its first render had not answered after ${Math.round(patience(seconds) / 100) / 10} s.`); } catch { /* being told is a nicety */ }
  }
}

/** Render one effect. `variant` (any integer) picks a pitch, length and stereo side. Resolves an AudioBuffer. */
export function renderSfx(id, variant = 0) {
  const def = byId.get(id);
  if (!def) return Promise.resolve(null);
  const key = id + ':' + variant;
  let p = cache.get(key);
  if (!p) {
    const r = rngFrom('var:' + key);
    const v = variant === 0 ? { p: 1, side: 1 } : { p: 0.9 + r() * 0.22, side: r() > 0.5 ? 1 : -1 };
    p = renderOffline(def.len + 0.9, (ctx) => {
      const out = ctx.createGain();
      out.connect(ctx.destination);
      def.build(kit(ctx, out, 'sfx:' + key), v);
    }).then((b) => {
      finish(b, 0.7);
      // Held tones sound far louder than clicks at the same peak, so cap how loud any one effect can be.
      const l = loudness([b.getChannelData(0), b.getChannelData(1)], SR);
      if (isFinite(l) && l > -14) {
        const g = dbToGain(-14 - l);
        for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= g; }
      }
      return b;
    });
    cache.set(key, p);
    p.catch(() => { if (cache.get(key) === p) cache.delete(key); });
  }
  return p;
}

/** Render a background bed (room tone, wind, rain, vinyl, air) of the given length. */
export function renderAmbience(name, seconds) {
  const build = BEDS[name] || BEDS.room;
  const len = Math.max(0.5, Math.min(seconds, 600));
  const key = 'bed:' + name + ':' + Math.round(len * 10);
  let p = cache.get(key);
  if (!p) {
    p = renderOffline(len, (ctx) => {
      const out = ctx.createGain();
      out.connect(ctx.destination);
      build(kit(ctx, out, key), len);
    }).then((b) => finish(b, 0));
    cache.set(key, p);
    p.catch(() => { if (cache.get(key) === p) cache.delete(key); });
  }
  return p;
}

/** Play an effect right now on a live context (interface sounds, auditioning in the library). */
export async function playSfx(liveCtx, id, { variant = 0, gain = 0.5 } = {}) {
  const buf = await renderSfx(id, variant);
  if (!buf || !liveCtx) return;
  const src = liveCtx.createBufferSource();
  src.buffer = buf;
  const g = liveCtx.createGain();
  g.gain.value = gain;
  src.connect(g); g.connect(liveCtx.destination);
  src.start();
}
