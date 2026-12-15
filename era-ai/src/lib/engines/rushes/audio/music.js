// The built-in music beds. Each bed is a small arrangement (chords, bass, drums, a top line) written
// here and rendered on the person's device, so it is free to use anywhere, never repeats between
// videos (key and chord order change with the variant) and its beat grid is known exactly.
import { SR, kit, rngFrom, kick, snare, crash, bell, finish, renderOffline } from './synth.js';

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };

// ---- instruments -------------------------------------------------------------------------------
function pad(M, notes, t, dur, lv = 0.045, cut = 1300, to) {
  for (const n of notes) for (const d of [-7, 7]) {
    M.k.voice({ type: 'saw', f: hz(n), detune: d, t0: t, dur: dur + 0.7, filter: { type: 'lowpass', f: [[0, cut * 0.5], [Math.min(dur * 0.5, 1.2), cut], [dur + 0.7, cut * 0.6]], q: 0.5 }, a: [[0, 0], [Math.min(0.35, dur * 0.3), lv], [dur, lv * 0.85], [dur + 0.7, 0]], pan: d < 0 ? -0.35 : 0.35, send: 0.3, to });
  }
}
function strings(M, notes, t, dur, lv = 0.04, to) {
  for (const n of notes) for (const d of [-9, 0, 9]) {
    M.k.voice({ type: 'saw', f: hz(n), detune: d, t0: t, dur: dur + 1, filter: { type: 'lowpass', f: [[0, 700], [dur * 0.6, 2400], [dur + 1, 900]], q: 0.4 }, a: [[0, 0], [Math.min(0.8, dur * 0.4), lv], [dur, lv], [dur + 1, 0]], vib: { rate: 5.2, depth: hz(n) * 0.004 }, pan: d / 14, send: 0.4, room: 'big', to });
  }
}
function ep(M, notes, t, dur, lv = 0.11, to) {
  for (const n of notes) {
    M.k.voice({ type: 'sine', f: hz(n), t0: t, dur: dur + 0.3, a: [[0, 0], [0.006, lv], [dur * 0.6, lv * 0.45], [dur + 0.3, 0]], trem: { rate: 4.2, depth: 0.18 }, send: 0.18, to });
    M.k.voice({ type: 'triangle', f: hz(n) * 2, t0: t, dur: 0.5, a: [[0, 0], [0.004, lv * 0.22], [0.5, 0.0001, 'e']], to });
  }
}
function pluck(M, n, t, lv = 0.12, len = 0.22, bright = 2600, to, pan = 0) {
  M.k.voice({ type: 'saw', f: hz(n), t0: t, dur: len + 0.05, filter: { type: 'lowpass', f: [[0, bright], [len, 500]], q: 1.2 }, a: [[0, 0], [0.004, lv], [len, 0.0001, 'e']], send: 0.12, pan, to });
}
function bass(M, n, t, dur, lv = 0.28, to) {
  M.k.voice({ type: 'sine', f: hz(n), t0: t, dur: dur + 0.05, a: [[0, 0], [0.012, lv], [dur * 0.8, lv * 0.8], [dur + 0.05, 0]], to });
  M.k.voice({ type: 'saw', f: hz(n), t0: t, dur, filter: { type: 'lowpass', f: 320, q: 0.7 }, a: [[0, 0], [0.012, lv * 0.25], [dur, 0]], to });
}
function sub(M, n, t, dur, lv = 0.5, to) {
  M.k.voice({ type: 'sine', f: [[0, hz(n) * 2], [0.05, hz(n)]], t0: t, dur, a: [[0, 0], [0.006, lv], [dur * 0.5, lv * 0.75], [dur, 0]], drive: 0.25, to });
}
function piano(M, n, t, dur = 1.6, lv = 0.16, to, pan = 0) {
  const f = hz(n);
  for (const [m, a, d] of [[1, 1, 1], [2.001, 0.42, 0.7], [3.003, 0.16, 0.5], [4.01, 0.07, 0.35]]) {
    M.k.voice({ type: 'sine', f: f * m, t0: t, dur: dur * d + 0.1, a: [[0, 0], [0.004, lv * a], [0.08, lv * a * 0.6], [dur * d + 0.1, 0.0001, 'e']], send: 0.2, pan, to });
  }
}
function marimba(M, n, t, lv = 0.2, to, pan = 0) {
  const f = hz(n);
  M.k.voice({ type: 'sine', f, t0: t, dur: 0.5, a: [[0, 0], [0.003, lv], [0.45, 0.0001, 'e']], send: 0.15, pan, to });
  M.k.voice({ type: 'sine', f: f * 4, t0: t, dur: 0.12, a: [[0, 0], [0.002, lv * 0.3], [0.1, 0.0001, 'e']], pan, to });
}
function pizz(M, n, t, lv = 0.18, to, pan = 0) {
  M.k.voice({ type: 'saw', f: hz(n), t0: t, dur: 0.3, filter: { type: 'lowpass', f: [[0, 2200], [0.18, 420]], q: 0.9 }, a: [[0, 0], [0.004, lv], [0.26, 0.0001, 'e']], send: 0.22, room: 'room', pan, to });
}
function stab(M, notes, t, len = 0.28, lv = 0.07, to) {
  for (const n of notes) for (const d of [-10, 10]) {
    M.k.voice({ type: 'saw', f: hz(n), detune: d, t0: t, dur: len + 0.05, filter: { type: 'lowpass', f: [[0, 3200], [len, 900]], q: 0.8 }, a: [[0, 0], [0.008, lv], [len * 0.6, lv * 0.7], [len + 0.05, 0]], pan: d / 20, send: 0.2, to });
  }
}
function hat(M, t, lv = 0.1, open = false, to, pan = 0.2) {
  const len = open ? 0.28 : 0.045;
  M.k.voice({ type: 'noise', t0: t, dur: len + 0.02, filter: { type: 'highpass', f: 7500 }, a: [[0, lv], [len, 0.0001, 'e']], pan, to });
}
function clap(M, t, lv = 0.28, to) {
  for (const d of [0, 0.011, 0.023]) M.k.voice({ type: 'noise', t0: t + d, dur: 0.14, filter: { type: 'bandpass', f: 1500, q: 0.9 }, a: [[0, lv * (d ? 0.6 : 1)], [0.12, 0.0001, 'e']], send: 0.2, room: 'room', to });
}
function rim(M, t, lv = 0.18, to) {
  M.k.voice({ type: 'sine', f: 1750, t0: t, dur: 0.03, a: [[0, lv], [0.028, 0]], to });
  M.k.voice({ type: 'noise', t0: t, dur: 0.02, filter: { type: 'bandpass', f: 3200, q: 1.5 }, a: [[0, lv * 0.7], [0.018, 0]], send: 0.1, room: 'room', to });
}
function shaker(M, t, lv = 0.05, to, pan = -0.3) {
  M.k.voice({ type: 'noise', t0: t, dur: 0.09, filter: { type: 'bandpass', f: 6200, q: 0.8 }, a: [[0, 0], [0.018, lv], [0.085, 0]], pan, to });
}
function wood(M, t, lv = 0.16, f = 900, to, pan = 0.25) {
  M.k.voice({ type: 'sine', f, t0: t, dur: 0.07, a: [[0, lv], [0.06, 0.0001, 'e']], pan, to });
  M.k.voice({ type: 'triangle', f: f * 2.4, t0: t, dur: 0.03, a: [[0, lv * 0.4], [0.025, 0]], pan, to });
}
function softKick(M, t, lv = 0.55) { kick(M.k, t, lv, 105); }
function boom(M, t, lv = 0.9) {
  M.k.voice({ type: 'sine', f: [[0, 80], [0.4, 34]], t0: t, dur: 1.8, a: [[0, lv], [0.1, lv * 0.9], [1.7, 0]], drive: 0.4, send: 0.3, room: 'big' });
  M.k.voice({ type: 'pink', t0: t, dur: 0.5, filter: { type: 'lowpass', f: [[0, 700], [0.4, 140]] }, a: [[0, lv * 0.5], [0.45, 0]], send: 0.4, room: 'big' });
}
function riser(M, t, len, lv = 0.12) {
  M.k.voice({ type: 'noise', t0: t, dur: len, filter: { type: 'bandpass', f: [[0, 500], [len, 6500]], q: 1.4 }, a: [[0, 0.002], [len * 0.97, lv, 'e'], [len, 0]], send: 0.15 });
}

/** The closing chord: every bed ends on a held tonic so the video finishes with the music, not on a fade. */
function finale(M, { hit = true, inst = 'pad', lv = 1 } = {}) {
  const c = M.chord(0, true);
  if (hit) { kick(M.k, 0, 0.8); crash(M.k, 0, 0.35, 1.6); }
  if (inst === 'piano') { piano(M, c.bass + 12, 0, 3, 0.2 * lv); c.notes.forEach((n, i) => piano(M, n, i * 0.012, 3, 0.15 * lv)); }
  else if (inst === 'ep') ep(M, c.notes, 0, 2.2, 0.13 * lv);
  else if (inst === 'pluck') c.notes.concat(c.notes[0] + 12).forEach((n, i) => pluck(M, n, i * 0.014, 0.14 * lv, 1.4, 3000));
  else if (inst === 'marimba') { c.notes.concat(c.notes[0] + 12).forEach((n, i) => marimba(M, n + 12, i * 0.05, 0.2 * lv)); pizz(M, c.bass + 12, 0, 0.24 * lv); }
  else if (inst === 'strings') strings(M, c.notes, 0, 2.2, 0.05 * lv);
  if (inst !== 'marimba') pad(M, c.notes, 0, 1.8, 0.04 * lv);
  bass(M, c.bass, 0, 1.6, 0.26 * lv);
}

// ---- the beds ----------------------------------------------------------------------------------
// build(M) schedules one section. M.kind is 'intro' (sparse), 'a' (main), 'b' (lift: fuller) or 'end'.
export const MUSIC = [
  {
    id: 'upbeat', name: 'Upbeat pop', mood: 'Bright and driving', bpm: 120, scale: 'major', progs: [[1, 5, 6, 4], [1, 4, 6, 5], [6, 4, 1, 5]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'pluck' });
      const mus = M.bus(0.85);
      const full = M.kind !== 'intro';
      if (full) M.pump(mus, 0.3);
      M.bars_((b, T, c) => {
        for (let q = 0; q < 4; q++) {
          if (full) kick(M.k, T(q), 0.8);
          if (full && (q === 1 || q === 3)) clap(M, T(q), 0.24);
          hat(M, T(q + 0.5), M.v(0.1));
          if (M.lift) hat(M, T(q), M.v(0.05));
          if (full) for (const e of [0, 0.5]) bass(M, c.bass + (e && q % 2 ? 12 : 0), T(q + e), M.beat * 0.42, 0.26, mus);
        }
        if (!full) bass(M, c.bass, T(0), M.beat * 3.6, 0.2, mus);
        for (const pos of [0, 1.5, 2.5]) ep(M, c.notes, T(pos), M.beat * 0.5, full ? 0.075 : 0.055, mus);
        if (M.lift || !full) for (let e = 0; e < 8; e++) pluck(M, c.notes[e % c.notes.length] + 12 + (e % 4 === 3 ? 12 : 0), T(e * 0.5), M.v(full ? 0.07 : 0.06), 0.2, 2800, mus, e % 2 ? 0.3 : -0.3);
        if (M.lift) pad(M, c.notes, T(0), M.bar * 0.95, 0.03, 1500, mus);
        if (full && b === M.bars - 1) { for (let s = 0; s < 4; s++) snare(M.k, T(3 + s * 0.25), 0.2 + s * 0.08); riser(M, T(2), M.beat * 2, 0.1); }
      });
    },
  },
  {
    id: 'corporate', name: 'Clean and confident', mood: 'Steady, optimistic, stays out of the way', bpm: 108, scale: 'major', progs: [[1, 5, 6, 4], [4, 1, 5, 6], [1, 6, 4, 5]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'piano', hit: false });
      const full = M.kind !== 'intro';
      M.bars_((b, T, c) => {
        const order = [0, 1, 2, 1, 0, 1, 2, 1];
        for (let e = 0; e < 8; e++) pluck(M, c.notes[order[e] % c.notes.length], T(e * 0.5), M.v(0.1), 0.16, 1800, undefined, e % 2 ? 0.25 : -0.25);
        pad(M, c.notes, T(0), M.bar * 0.95, 0.032, 1200);
        if (full) {
          bass(M, c.bass, T(0), M.beat * 1.8, 0.24); bass(M, c.bass, T(2), M.beat * 1.6, 0.2);
          softKick(M, T(0)); softKick(M, T(2), 0.45);
          for (let e = 0; e < 8; e++) shaker(M, T(e * 0.5), M.v(e % 2 ? 0.05 : 0.03));
        }
        if (M.lift) {
          rim(M, T(1)); rim(M, T(3));
          piano(M, c.top + 12, T(0), 1.4, 0.11);
          piano(M, c.notes[1] + 12, T(2.5), 1, 0.08);
        }
        if (full && b === M.bars - 1) riser(M, T(2.5), M.beat * 1.5, 0.06);
      });
    },
  },
  {
    id: 'lofi', name: 'Lo-fi', mood: 'Warm, relaxed, a little dusty', bpm: 78, scale: 'major', seventh: true, swing: 0.3, progs: [[2, 5, 1, 6], [1, 6, 2, 5], [4, 5, 3, 6]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'ep', hit: false });
      const full = M.kind !== 'intro';
      for (let t = 0; t < M.len; t += 0.04 + M.rng() * 0.3) M.k.voice({ type: 'noise', t0: t, dur: 0.004, filter: { type: 'highpass', f: 2500 }, a: [[0, 0.012 + M.rng() * 0.02], [0.003, 0]], pan: M.rng() * 2 - 1 });
      M.bars_((b, T, c) => {
        ep(M, c.notes, T(0), M.beat * 1.7, 0.1);
        ep(M, c.notes.slice(1), T(2.5), M.beat * 0.9, 0.06);
        if (!full) return;
        softKick(M, T(0), 0.6); softKick(M, T(2.5), 0.5);
        rim(M, T(1), 0.14); snare(M.k, T(3), 0.16);
        for (let e = 0; e < 8; e++) hat(M, T(e * 0.5), M.v(e % 2 ? 0.07 : 0.045, 0.4));
        bass(M, c.bass + 12, T(0), M.beat * 1.4, 0.24); bass(M, c.bass + 12, T(2.5), M.beat * 1.1, 0.2);
        if (M.lift) for (const pos of [1, 1.5, 3, 3.5]) { if (M.rng() > 0.35) piano(M, c.notes[Math.floor(M.rng() * c.notes.length)] + 12, T(pos), 0.9, 0.07, undefined, 0.3); }
      });
    },
  },
  {
    id: 'cinematic', name: 'Cinematic', mood: 'Slow, wide, builds weight', bpm: 72, scale: 'minor', progs: [[1, 6, 3, 7], [1, 4, 6, 5], [6, 7, 1, 1]],
    build(M) {
      if (M.kind === 'end') { boom(M, 0, 0.8); return finale(M, { inst: 'strings', hit: false }); }
      const full = M.kind !== 'intro';
      M.bars_((b, T, c) => {
        strings(M, c.notes, T(0), M.bar * 0.98, M.lift ? 0.042 : 0.034);
        if (M.lift) strings(M, [c.top + 12], T(0), M.bar * 0.98, 0.025);
        if (full) for (let e = 0; e < 8; e++) sub(M, c.bass + 12, T(e * 0.5), M.beat * 0.36, M.v(e % 2 ? 0.1 : 0.16));
        piano(M, c.bass + 12, T(0), 2.6, 0.13); piano(M, c.bass + 19, T(0), 2.6, 0.08);
        for (const pos of [1.5, 2.5, 3]) if (M.rng() > 0.25) piano(M, c.notes[Math.floor(M.rng() * c.notes.length)] + 12, T(pos), 1.6, 0.09, undefined, 0.2);
        if (M.lift && b % 4 === 0) boom(M, T(0), 0.7);
        if (M.lift && b % 4 === 3) { boom(M, T(3), 0.4); boom(M, T(3.5), 0.5); }
        if (full && b === M.bars - 1) riser(M, T(1), M.beat * 3, 0.09);
      });
    },
  },
  {
    id: 'funny', name: 'Playful', mood: 'Bouncy and light, for jokes and how-tos', bpm: 126, scale: 'major', progs: [[1, 4, 5, 1], [1, 6, 2, 5], [1, 1, 4, 5]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'marimba', hit: false });
      const full = M.kind !== 'intro';
      // A two-bar tune that repeats, so it is catchy instead of random.
      const tune = [];
      const r = rngFrom('tune:' + M.seed);
      for (let e = 0; e < 16; e++) tune.push(r() > 0.42 || e % 8 === 0 ? Math.floor(r() * 5) : -1);
      M.bars_((b, T, c) => {
        pizz(M, c.bass + 12, T(0), 0.24); pizz(M, c.bass + 12 + (b % 2 ? -5 : 7), T(2), 0.2);
        for (const q of [1, 3]) c.notes.forEach((n) => pizz(M, n, T(q), 0.085, undefined, 0.2));
        if (full) {
          for (let e = 0; e < 8; e++) shaker(M, T(e * 0.5), M.v(e % 2 ? 0.05 : 0.03));
          wood(M, T(1.5), 0.12, 880); wood(M, T(3.5), 0.14, 1180);
          for (let e = 0; e < 8; e++) {
            const s = tune[(b % 2) * 8 + e];
            if (s < 0) continue;
            const n = M.scaleNote(c.deg - 1 + [0, 2, 4, 5, 7][s]) + 12;
            marimba(M, n, T(e * 0.5), M.v(0.17), undefined, -0.15);
            if (M.lift) marimba(M, n + 12, T(e * 0.5), 0.07, undefined, 0.3);
          }
        }
        if (M.lift) { softKick(M, T(0), 0.4); softKick(M, T(2), 0.35); }
        if (full && b === M.bars - 1) for (let s = 0; s < 6; s++) marimba(M, M.scaleNote(s) + 12, T(3 + s / 6 * 0.9), 0.13);
      });
    },
  },
  {
    id: 'ambient', name: 'Ambient', mood: 'Calm air under a voice, no drums', bpm: 60, scale: 'major', progs: [[1, 4, 1, 5], [1, 5, 4, 4], [6, 4, 1, 5]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'pad', hit: false });
      M.k.voice({ type: 'noise', t0: 0, dur: M.len, filter: { type: 'bandpass', f: 4500, q: 0.3 }, a: [[0, 0], [1, 0.006], [M.len - 0.5, 0.006], [M.len, 0]] });
      M.bars_((b, T, c) => {
        const add9 = c.notes.concat(M.scaleNote(c.deg) + 12);
        pad(M, add9, T(0), M.bar * 1.15, 0.034, 1100);
        if (M.lift) pad(M, [c.top + 12], T(0), M.bar * 1.1, 0.02, 1700);
        bass(M, c.bass + 12, T(0), M.bar * 0.9, 0.12);
        const count = M.kind === 'intro' ? 1 : M.lift ? 3 : 2;
        for (let i = 0; i < count; i++) bell(M.k, hz(M.scaleNote([0, 1, 2, 4, 5][Math.floor(M.rng() * 5)] + (M.rng() > 0.5 ? 7 : 0)) + 12), T(Math.floor(M.rng() * 8) * 0.5), 0.07, 2.2, 0.5);
      });
    },
  },
  {
    id: 'hype', name: 'Hype', mood: 'Hard-hitting, for fast cuts and reveals', bpm: 140, scale: 'minor', progs: [[1, 1, 6, 7], [1, 6, 1, 7], [1, 3, 6, 7]],
    build(M) {
      if (M.kind === 'end') { sub(M, M.chord(0, true).bass + 12, 0, 2, 0.55); return finale(M, { inst: 'pluck', lv: 0.8 }); }
      const full = M.kind !== 'intro';
      const motif = [];
      const r = rngFrom('motif:' + M.seed);
      for (const pos of [0, 0.75, 1.5, 3]) motif.push([pos, [0, 2, 3, 4, 6][Math.floor(r() * 5)]]);
      M.bars_((b, T, c) => {
        for (const [pos, s] of motif) {
          const n = M.scaleNote(c.deg - 1 + s);
          pluck(M, n, T(pos), 0.11, 0.3, 1500, undefined, -0.2);
          pluck(M, n, T(pos + 0.75), 0.04, 0.3, 1100, undefined, 0.4);
        }
        for (let e = 0; e < 8; e++) hat(M, T(e * 0.5), M.v(full ? 0.085 : 0.05, 0.3));
        if (!full) return;
        sub(M, c.bass + 12, T(0), M.beat * 1.6, 0.5); kick(M.k, T(0), 0.85);
        sub(M, c.bass + 12, T(2.75), M.beat * 0.6, 0.42); kick(M.k, T(2.75), 0.7);
        clap(M, T(2), 0.3); snare(M.k, T(2), 0.22);
        if (b % 2 === 1) for (let s = 0; s < 8; s++) hat(M, T(3 + s * 0.125), 0.04 + s * 0.009);
        if (M.lift) {
          if (b % 2 === 0) { stab(M, c.notes, T(0), 0.3, 0.06); stab(M, c.notes, T(1.5), 0.22, 0.045); }
          for (const q of [0.5, 2.5]) hat(M, T(q), 0.07, true);
        }
        if (b === M.bars - 1) riser(M, T(2), M.beat * 2, 0.11);
      });
    },
  },
  {
    id: 'acoustic', name: 'Acoustic', mood: 'Friendly strummed warmth', bpm: 96, scale: 'major', progs: [[1, 5, 6, 4], [1, 4, 1, 5], [6, 4, 1, 5]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'pluck', hit: false });
      const full = M.kind !== 'intro';
      M.bars_((b, T, c) => {
        const five = [c.bass + 12, c.notes[0], c.notes[1], c.notes[2], c.notes[0] + 12];
        const strum = [[0, 1, 1], [1, 1, 0.8], [1.5, -1, 0.55], [2.5, -1, 0.6], [3, 1, 0.85], [3.5, -1, 0.55]];
        for (const [pos, dir, lv] of full ? strum : strum.slice(0, 1).concat([[2, 1, 0.7]])) {
          const order = dir > 0 ? five : five.slice(1).reverse();
          order.forEach((n, i) => pluck(M, n, T(pos) + i * (dir > 0 ? 0.014 : 0.01), M.v(0.075 * lv), 0.55, 3000, undefined, (i - 2) * 0.12));
        }
        if (!full) return;
        for (let e = 0; e < 8; e++) shaker(M, T(e * 0.5), M.v(e % 2 ? 0.055 : 0.03));
        softKick(M, T(0), 0.5); softKick(M, T(2), 0.4);
        bass(M, c.bass + 12, T(0), M.beat * 1.5, 0.22); bass(M, c.bass + 12, T(2.5), M.beat * 1.2, 0.18);
        if (M.lift) {
          for (const pos of [0, 1.5, 3]) bell(M.k, hz(c.notes[Math.floor(M.rng() * 3)] + 24), T(pos), 0.045, 1, 0.3);
          hat(M, T(1), 0.06, false, undefined, -0.4); hat(M, T(3), 0.06, false, undefined, -0.4);
        }
      });
    },
  },
  {
    id: 'tech', name: 'Tech pulse', mood: 'Precise and modern, for products and data', bpm: 122, scale: 'minor', progs: [[1, 6, 3, 7], [1, 1, 6, 6], [1, 7, 6, 7]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'pluck' });
      const mus = M.bus(0.9);
      const full = M.kind !== 'intro';
      if (full) M.pump(mus, 0.35);
      M.bars_((b, T, c) => {
        const tones = c.notes.concat(c.notes.map((n) => n + 12));
        const bright = 900 + 2600 * (M.lift ? (b + 1) / M.bars : 0.35);
        for (let s = 0; s < 16; s++) {
          const n = tones[[0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1, 2, 0, 1, 3][s] % tones.length];
          M.k.voice({ type: 'square', f: hz(n), t0: T(s * 0.25), dur: 0.14, filter: { type: 'lowpass', f: [[0, bright], [0.12, 400]], q: 2 }, a: [[0, 0], [0.003, M.v(0.05)], [0.12, 0.0001, 'e']], pan: s % 2 ? 0.4 : -0.4, send: 0.15, to: mus });
        }
        pad(M, c.notes, T(0), M.bar * 0.95, M.lift ? 0.035 : 0.022, 1000, mus);
        if (!full) return;
        for (let q = 0; q < 4; q++) {
          kick(M.k, T(q), 0.7);
          hat(M, T(q + 0.5), M.v(0.08));
          bass(M, c.bass + 12, T(q + 0.5), M.beat * 0.4, 0.26, mus);
          if (M.lift && (q === 1 || q === 3)) clap(M, T(q), 0.2);
        }
        if (b === M.bars - 1) riser(M, T(2), M.beat * 2, 0.09);
      });
    },
  },
  {
    id: 'docu', name: 'Piano story', mood: 'Thoughtful piano, for real stories', bpm: 84, scale: 'major', progs: [[6, 4, 1, 5], [1, 5, 6, 4], [4, 1, 5, 6]],
    build(M) {
      if (M.kind === 'end') return finale(M, { inst: 'piano', hit: false });
      M.bars_((b, T, c) => {
        const n = c.notes;
        const broken = [c.bass + 12, n[0], n[1], n[2], n[1], n[0] + 12, n[2], n[1]];
        for (let e = 0; e < 8; e++) {
          if (M.kind === 'intro' && e % 2) continue;
          piano(M, broken[e], T(e * 0.5), e === 0 ? 2.4 : 1.2, M.v(e === 0 ? 0.15 : 0.085), undefined, e === 0 ? -0.1 : 0.15);
        }
        if (M.lift) {
          strings(M, n, T(0), M.bar * 0.98, 0.026);
          bass(M, c.bass + 12, T(0), M.bar * 0.85, 0.14);
          if (b % 4 >= 2) piano(M, c.top + 12, T(M.rng() > 0.5 ? 1 : 2), 2, 0.09, undefined, 0.3);
        }
      });
    },
  },
];

const byId = new Map(MUSIC.map((m) => [m.id, m]));
export const musicInfo = (id) => byId.get(id) || null;

/** Key, chord order and bar count for a bed, a length and a variant. */
function planFor(def, seconds, variant) {
  const r = rngFrom(`music:${def.id}:${variant}`);
  const key = variant ? Math.floor(r() * 8) - 3 : 0;
  const prog = def.progs[variant ? Math.floor(r() * def.progs.length) : 0];
  const beat = 60 / def.bpm, bar = beat * 4;
  // The closing chord lands on a bar or half-bar about a second and a half before the end, then rings out.
  const ring = Math.min(1.6, Math.max(0.8, seconds * 0.12));
  const endBeats = Math.max(2, Math.floor((seconds - ring) / (beat * 2)) * 2);
  const endBar = endBeats / 4;
  const intro = seconds > 24 ? 2 : 0;
  const blocks = [];
  let at = 0;
  if (intro) { blocks.push({ kind: 'intro', bars: intro, at: 0, cut: 0 }); at = intro; }
  let lift = false;
  while (at < endBar - 1e-6) {
    const n = Math.min(8, endBar - at);
    // A last block that stops early is rendered whole and cut where the closing chord starts.
    blocks.push({ kind: lift ? 'b' : 'a', bars: Math.ceil(n - 1e-6), at, cut: n < 8 ? n : 0 });
    at += n;
    lift = !lift;
  }
  blocks.push({ kind: 'end', bars: 1, at: endBar, cut: 0 });
  return { key, prog, beat, bar, endBar, endBeats, blocks, seed: `${def.id}:${variant}` };
}

/** Beat times for a bed at a length, without rendering any sound. */
export function musicGrid(id, seconds, variant = 0) {
  const def = byId.get(id);
  if (!def) return { bpm: 0, beats: [], downbeats: [], endAt: seconds };
  const P = planFor(def, seconds, variant);
  const beats = [], downbeats = [];
  for (let i = 0; i <= P.endBeats; i++) { beats.push(i * P.beat); if (i % 4 === 0) downbeats.push(i * P.beat); }
  return { bpm: def.bpm, beats, downbeats, endAt: P.endBeats * P.beat };
}

function makeM(k, def, P, kind, bars, len) {
  const sc = SCALES[def.scale] || SCALES.major;
  const tone = (d) => { const i = d - 1; return sc[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7); };
  const M = {
    k, kind, bars, len, lift: kind === 'b', beat: P.beat, bar: P.bar, rng: k.rng, seed: P.seed,
    v: (lv, spread = 0.2) => lv * (1 - spread * k.rng()),
    /** A note of the key's scale: 0 is the tonic above middle C, 1 the next scale step, and so on. */
    scaleNote: (i) => 60 + P.key + tone(i + 1),
    chord(b, tonic) {
      const deg = tonic ? 1 : P.prog[b % P.prog.length];
      const tones = [tone(deg), tone(deg + 2), tone(deg + 4)];
      if (def.seventh) tones.push(tone(deg + 6));
      const notes = tones.map((x) => { let m = 60 + P.key + x; while (m >= 69) m -= 12; while (m < 57) m += 12; return m; }).sort((a, c) => a - c);
      let low = 36 + ((((P.key + tone(deg)) % 12) + 12) % 12);
      if (low > 44) low -= 12;
      return { deg, notes, bass: low, top: notes[notes.length - 1] };
    },
    bus(level) { const g = k.ctx.createGain(); g.gain.value = level; g.connect(k.out); return g; },
    /** Dip a bus on every beat and let it swell back: the pumping feel of dance music. */
    pump(bus, depth) {
      const base = bus.gain.value;
      for (let i = 0; i < bars * 4; i++) {
        const t = i * P.beat;
        bus.gain.setValueAtTime(base * (1 - depth), t);
        bus.gain.linearRampToValueAtTime(base, t + P.beat * 0.6);
      }
    },
    bars_(fn) {
      for (let b = 0; b < bars; b++) {
        const T = (pos) => {
          let t = b * P.bar + pos * P.beat;
          const e = pos * 2;
          if (def.swing && Math.abs(e - Math.round(e)) < 1e-6 && Math.round(e) % 2 === 1) t += def.swing * P.beat * 0.5;
          return t;
        };
        fn(b, T, M.chord(b));
      }
    },
  };
  return M;
}

const sectionCache = new Map();
function renderSection(def, P, kind, bars, variant) {
  const key = `${def.id}:${variant}:${kind}:${bars}`;
  let p = sectionCache.get(key);
  if (!p) {
    const len = bars * P.bar + (kind === 'end' ? 3.2 : 2.6);
    p = renderOffline(len, (ctx) => {
      const out = ctx.createGain();
      // A gentle bus compressor, as on any finished track: it evens out drum and piano peaks so the bed
      // can sit at a steady level without the master limiter having to do the work.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.008; comp.release.value = 0.16;
      out.connect(comp); comp.connect(ctx.destination);
      const k = kit(ctx, out, 'music:' + key);
      def.build(makeM(k, def, P, kind, bars, len));
    });
    sectionCache.set(key, p);
    if (sectionCache.size > 40) sectionCache.delete(sectionCache.keys().next().value);
    p.catch(() => { if (sectionCache.get(key) === p) sectionCache.delete(key); });
  }
  return p;
}

/**
 * A stretch of a bed made to fit a video of `seconds`: samples [from, to) of the whole song at 48 kHz. Only the
 * sections that sound in the stretch are rendered and laid, so an hour of music costs no more memory than the
 * stretch asked for, and there is no limit on the length. The level is as rendered (the mixer sets it), so a
 * stretch is the same sound whether it is made alone or as part of a longer one. Resolves { L, R } or null.
 */
export async function musicWindow(id, seconds, variant = 0, from = 0, to = Infinity) {
  const def = byId.get(id);
  if (!def) return null;
  const total = Math.max(2, seconds);
  const n = Math.ceil(total * SR);
  const a0 = Math.max(0, Math.floor(from)), b0 = Math.min(n, Math.ceil(to));
  const len = Math.max(0, b0 - a0);
  const L = new Float32Array(len), R = new Float32Array(len);
  if (!len) return { L, R };
  const P = planFor(def, total, variant);
  const fade = 2400;
  for (const blk of P.blocks) {
    // The compressor delays its output by about 6 ms; start that much earlier so the beat grid stays exact.
    const at = Math.round((blk.at * P.bar - 0.006) * SR);
    const whole = Math.ceil((blk.bars * P.bar + (blk.kind === 'end' ? 3.2 : 2.6)) * SR);
    const reach = Math.min(whole, n - at, blk.cut ? Math.round(blk.cut * P.bar * SR) + fade : whole);
    if (at + reach <= a0 || at >= b0) continue;
    const buf = await renderSection(def, P, blk.kind, blk.bars, variant);
    const a = buf.getChannelData(0), b = buf.getChannelData(1);
    // A full block rings into the next one. A shortened last block stops where the closing chord starts.
    const count = Math.min(a.length, n - at, blk.cut ? Math.round(blk.cut * P.bar * SR) + fade : a.length);
    const j1 = Math.min(count, b0 - at);
    for (let j = Math.max(0, -at, a0 - at); j < j1; j++) {
      const g = blk.cut && j > count - fade ? (count - j) / fade : 1;
      L[at + j - a0] += a[j] * g; R[at + j - a0] += b[j] * g;
    }
  }
  // The song's own edges: it ends on a short fade, and its first and last few milliseconds are eased.
  const edge = Math.min(n, Math.round(0.08 * SR));
  for (let i = Math.max(a0, n - edge); i < b0; i++) { const g = (n - 1 - i) / edge; L[i - a0] *= g; R[i - a0] *= g; }
  const lead = Math.min(144, n >> 3);
  for (let i = a0; i < Math.min(b0, lead); i++) { const g = i / lead; L[i - a0] *= g; R[i - a0] *= g; }
  for (let i = Math.max(a0, n - lead); i < b0; i++) { const g = (n - 1 - i) / lead; L[i - a0] *= g; R[i - a0] *= g; }
  return { L, R };
}

const songCache = new Map();

/**
 * Render a bed to fit a video of `seconds`. It ends on a held chord just before the end.
 * Resolves { buffer, bpm, beats, downbeats, endAt } with the beat times in seconds.
 */
export function renderMusic(id, seconds, variant = 0) {
  const def = byId.get(id);
  if (!def) return Promise.resolve(null);
  // The whole song in memory is for listening to a bed and for short videos. A long video's music is made a
  // stretch at a time by musicWindow, which has no limit.
  const total = Math.max(2, Math.min(seconds, 1200));
  const key = `${id}:${variant}:${Math.round(total * 20)}`;
  let p = songCache.get(key);
  if (!p) {
    p = (async () => {
      const P = planFor(def, total, variant);
      const n = Math.ceil(total * SR);
      const L = new Float32Array(n), R = new Float32Array(n);
      // Sections render side by side (each on its own thread), then are laid end to end.
      const rendered = await Promise.all(P.blocks.map((blk) => renderSection(def, P, blk.kind, blk.bars, variant)));
      for (let i = 0; i < P.blocks.length; i++) {
        const blk = P.blocks[i];
        const buf = rendered[i];
        // The compressor delays its output by about 6 ms; start that much earlier so the beat grid stays exact.
        const at = Math.round((blk.at * P.bar - 0.006) * SR);
        const a = buf.getChannelData(0), b = buf.getChannelData(1);
        // A full block rings into the next one. A shortened last block stops where the closing chord starts.
        const fade = 2400;
        const count = Math.min(a.length, n - at, blk.cut ? Math.round(blk.cut * P.bar * SR) + fade : a.length);
        for (let j = Math.max(0, -at); j < count; j++) {
          const g = blk.cut && j > count - fade ? (count - j) / fade : 1;
          L[at + j] += a[j] * g; R[at + j] += b[j] * g;
        }
      }
      const edge = Math.min(n, Math.round(0.08 * SR));
      for (let j = 0; j < edge; j++) { const g = j / edge; L[n - 1 - j] *= g; R[n - 1 - j] *= g; }
      const buffer = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR });
      buffer.copyToChannel(L, 0); buffer.copyToChannel(R, 1);
      finish(buffer, 0.8);
      return { id, variant, buffer, ...musicGrid(id, total, variant) };
    })();
    songCache.set(key, p);
    if (songCache.size > 6) songCache.delete(songCache.keys().next().value);
    p.catch(() => songCache.delete(key));
  }
  return p;
}
