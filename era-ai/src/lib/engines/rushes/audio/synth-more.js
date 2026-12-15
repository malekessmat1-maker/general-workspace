// More of the sound library: everything here is made the same way as the first set (oscillators, noise,
// filters and envelopes rendered on the spot), so nothing is downloaded, nothing is licensed, and no two
// videos need sound alike: every effect has variants in pitch and side.
// `h` brings the building blocks from synth.js: { S, bell, click, kick, snare, crash, whooshShape }.

export function moreSfx(h) {
  const { S, bell, click, kick, snare, crash, whooshShape } = h;
  // A note that starts at once and dies away. A burst of noise through a filter. Both are used everywhere below.
  const tone = (k, type, f, t0, dur, a, x = {}) => k.voice({ type, f, t0, dur, a: [[0, 0], [Math.min(0.006, dur / 4), a], [dur, 0.0001, 'e']], ...x });
  const burst = (k, t0, dur, a, filter, x = {}) => k.voice({ type: 'noise', t0, dur, filter, a: [[0, a], [dur, 0.0001, 'e']], ...x });
  const swell = (k, type, f, dur, a, x = {}) => k.voice({ type, f, dur, a: [[0, 0], [dur * 0.85, a], [dur, 0]], ...x });
  const wood = (k, t0, f, a = 0.8) => { tone(k, 'sine', [[0, f * 1.6], [0.03, f]], t0, 0.09, a); burst(k, t0, 0.012, a * 0.5, { type: 'bandpass', f: f * 4, q: 1 }); };
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

  return [
    // ---- Transitions -----------------------------------------------------------------------------
    S('whip', 'Whip', 'Transitions', 0.2, 0.1, -10, (k, v) => whooshShape(k, v, 0.2, 900, 6500, 1400, 1)),
    S('zip', 'Zip', 'Transitions', 0.16, 0.08, -12, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 300 * v.p], [0.14, 3200 * v.p]], dur: 0.16, filter: { type: 'bandpass', f: [[0, 800], [0.14, 5000]], q: 2 }, a: [[0, 0], [0.02, 0.5], [0.16, 0]], pan: [[0, -0.5 * v.side], [0.16, 0.5 * v.side]] });
      burst(k, 0, 0.16, 0.25, { type: 'highpass', f: 5000 });
    }),
    S('zoom-in', 'Zoom in', 'Transitions', 0.45, 0.4, -9, (k, v) => {
      k.voice({ type: 'pink', dur: 0.45, filter: { type: 'bandpass', f: [[0, 200], [0.42, 3800 * v.p]], q: 1.6 }, a: [[0, 0], [0.4, 0.95], [0.45, 0]], send: 0.08 });
      k.voice({ type: 'sine', f: [[0, 90], [0.42, 420 * v.p]], dur: 0.45, a: [[0, 0], [0.4, 0.35], [0.45, 0]] });
    }),
    S('zoom-out', 'Zoom out', 'Transitions', 0.45, 0.05, -9, (k, v) => {
      k.voice({ type: 'pink', dur: 0.45, filter: { type: 'bandpass', f: [[0, 3800 * v.p], [0.42, 200]], q: 1.6 }, a: [[0, 0.95], [0.4, 0.2], [0.45, 0]], send: 0.08 });
      k.voice({ type: 'sine', f: [[0, 420 * v.p], [0.42, 80]], dur: 0.45, a: [[0, 0.35], [0.45, 0]] });
    }),
    S('flutter', 'Flutter', 'Transitions', 0.5, 0.25, -12, (k, v) => k.voice({ type: 'noise', dur: 0.5, filter: { type: 'bandpass', f: [[0, 1500], [0.25, 4200 * v.p], [0.5, 1800]], q: 0.9 }, a: [[0, 0], [0.22, 0.8], [0.5, 0]], trem: { rate: 34, depth: 1, shape: 'square' }, pan: [[0, -0.6 * v.side], [0.5, 0.6 * v.side]] })),
    S('page-turn', 'Page turn', 'Transitions', 0.42, 0.2, -13, (k, v) => {
      k.voice({ type: 'noise', dur: 0.28, filter: { type: 'bandpass', f: [[0, 2200], [0.2, 5200 * v.p]], q: 0.7 }, a: [[0, 0], [0.16, 0.7], [0.28, 0]] });
      burst(k, 0.3, 0.1, 0.5, { type: 'highpass', f: 3200 });
    }),
    S('tape-rewind', 'Tape rewind', 'Transitions', 0.6, 0.55, -12, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 500], [0.55, 2600 * v.p]], dur: 0.6, filter: { type: 'bandpass', f: [[0, 1200], [0.55, 4200]], q: 2.5 }, a: [[0, 0], [0.05, 0.4], [0.55, 0.5], [0.6, 0]], trem: { rate: [[0, 18], [0.55, 60]], depth: 1 } });
      k.voice({ type: 'noise', dur: 0.6, filter: { type: 'highpass', f: 4500 }, a: [[0, 0], [0.5, 0.2], [0.6, 0]], trem: { rate: 42, depth: 1 } });
    }),
    S('tape-stop', 'Tape stop', 'Transitions', 0.6, 0, -10, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 420 * v.p], [0.55, 30]], dur: 0.6, filter: { type: 'lowpass', f: [[0, 3200], [0.55, 200]] }, a: [[0, 0.5], [0.45, 0.4], [0.6, 0]] });
      k.voice({ type: 'sine', f: [[0, 210 * v.p], [0.55, 20]], dur: 0.6, a: [[0, 0.4], [0.6, 0]] });
    }),
    S('shimmer-sweep', 'Shimmer sweep', 'Transitions', 0.9, 0.5, -11, (k, v) => {
      for (let i = 0; i < 9; i++) bell(k, NOTE(76 + i * 2 + (i % 3)) * v.p, i * 0.055, 0.2, 0.7, 0.35);
      k.voice({ type: 'noise', dur: 0.9, filter: { type: 'highpass', f: [[0, 5000], [0.5, 9000], [0.9, 6000]] }, a: [[0, 0], [0.45, 0.25], [0.9, 0]], send: 0.3 });
    }),
    S('sub-swoosh', 'Sub swoosh', 'Transitions', 0.7, 0.35, -8, (k, v) => {
      k.voice({ type: 'sine', f: [[0, 45], [0.35, 95 * v.p], [0.7, 40]], dur: 0.7, a: [[0, 0], [0.33, 0.9], [0.7, 0]] });
      whooshShape(k, v, 0.7, 150, 1100, 200, 0.5);
    }),
    S('light-leak', 'Light leak', 'Transitions', 0.8, 0.4, -14, (k, v) => {
      k.voice({ type: 'noise', dur: 0.8, filter: { type: 'bandpass', f: [[0, 3000], [0.4, 7800 * v.p], [0.8, 4200]], q: 0.5 }, a: [[0, 0], [0.4, 0.5], [0.8, 0]], send: 0.3 });
      tone(k, 'sine', NOTE(84) * v.p, 0.3, 0.5, 0.12, { send: 0.4 });
    }),
    S('cut-snap', 'Cut snap', 'Transitions', 0.06, 0, -12, (k, v) => { click(k, 0, 0.9, 2400 * v.p); burst(k, 0, 0.05, 0.5, { type: 'bandpass', f: 1800, q: 1.2 }); }),
    S('slide-in', 'Slide in', 'Transitions', 0.25, 0.22, -13, (k, v) => {
      k.voice({ type: 'triangle', f: [[0, 260 * v.p], [0.22, 780 * v.p]], dur: 0.25, a: [[0, 0], [0.04, 0.5], [0.25, 0]] });
      k.voice({ type: 'noise', dur: 0.25, filter: { type: 'highpass', f: 4000 }, a: [[0, 0], [0.2, 0.2], [0.25, 0]] });
    }),
    S('warp', 'Warp', 'Transitions', 0.5, 0.25, -10, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 900 * v.p], [0.25, 140], [0.5, 700 * v.p]], dur: 0.5, filter: { type: 'lowpass', f: [[0, 5000], [0.25, 500], [0.5, 4000]], q: 4 }, a: [[0, 0], [0.05, 0.5], [0.45, 0.5], [0.5, 0]], send: 0.15 });
    }),

    // ---- Build-ups -----------------------------------------------------------------------------------
    S('riser-short', 'Short riser', 'Build-ups', 0.8, 0.78, -9, (k, v) => {
      k.voice({ type: 'noise', dur: 0.8, filter: { type: 'bandpass', f: [[0, 500], [0.78, 7000 * v.p]], q: 1.4 }, a: [[0, 0], [0.76, 0.9], [0.8, 0]], send: 0.1 });
      k.voice({ type: 'saw', f: [[0, 180 * v.p], [0.78, 720 * v.p]], dur: 0.8, filter: { type: 'lowpass', f: [[0, 600], [0.78, 5000]] }, a: [[0, 0], [0.76, 0.3], [0.8, 0]] });
    }),
    S('riser-white', 'Noise riser', 'Build-ups', 1.6, 1.58, -10, (k) => k.voice({ type: 'noise', dur: 1.6, filter: { type: 'highpass', f: [[0, 300], [1.56, 9000]] }, a: [[0, 0], [1.55, 0.9], [1.6, 0]], trem: { rate: [[0, 4], [1.56, 24]], depth: 0.5 }, send: 0.12 })),
    S('riser-tonal', 'Tonal riser', 'Build-ups', 2.0, 1.98, -9, (k, v) => {
      for (const [m, d] of [[1, 0], [1.5, 7], [2, -6]]) k.voice({ type: 'saw', f: [[0, 110 * m * v.p], [1.96, 440 * m * v.p]], detune: d, dur: 2.0, filter: { type: 'lowpass', f: [[0, 400], [1.96, 6000]], q: 2 }, a: [[0, 0], [1.94, 0.3], [2.0, 0]], send: 0.15 });
    }),
    S('swell', 'Swell', 'Build-ups', 1.6, 1.5, -11, (k, v) => {
      for (const n of [57, 64, 69, 72]) swell(k, 'triangle', NOTE(n) * v.p, 1.6, 0.22, { filter: { type: 'lowpass', f: [[0, 400], [1.5, 3600]] }, send: 0.35 });
    }),
    S('suck-in', 'Suck in', 'Build-ups', 0.6, 0.58, -9, (k, v) => {
      k.voice({ type: 'pink', dur: 0.6, filter: { type: 'bandpass', f: [[0, 250], [0.57, 5200 * v.p]], q: 2.2 }, a: [[0, 0], [0.3, 0.2], [0.57, 1], [0.59, 0]] });
      k.voice({ type: 'sine', f: [[0, 60], [0.57, 300]], dur: 0.6, a: [[0, 0], [0.57, 0.5], [0.59, 0]] });
    }),
    S('stutter-rise', 'Stutter rise', 'Build-ups', 1.2, 1.18, -11, (k, v) => {
      let t = 0, gap = 0.16;
      for (let i = 0; t < 1.15; i++) { tone(k, 'square', (300 + i * 60) * v.p, t, Math.min(0.06, gap * 0.6), 0.3, { filter: { type: 'lowpass', f: 3000 + i * 300 } }); t += gap; gap = Math.max(0.03, gap * 0.86); }
    }),
    S('drum-build', 'Drum build', 'Build-ups', 1.6, 1.58, -9, (k) => {
      let t = 0, gap = 0.2;
      for (let i = 0; t < 1.55; i++) { snare(k, t, 0.35 + (t / 1.6) * 0.5); t += gap; gap = Math.max(0.035, gap * 0.88); }
    }),
    S('countdown', 'Countdown', 'Build-ups', 3.3, 3.0, -11, (k, v) => {
      for (let i = 0; i < 3; i++) tone(k, 'sine', 880 * v.p, i, 0.14, 0.6);
      tone(k, 'sine', 1760 * v.p, 3, 0.3, 0.7, { send: 0.15 });
    }),
    S('reverse-piano', 'Reverse note', 'Build-ups', 1.4, 1.36, -11, (k, v) => {
      for (const [m, a] of [[1, 0.5], [2, 0.2], [3, 0.1]]) k.voice({ type: 'sine', f: NOTE(57) * m * v.p, dur: 1.4, a: [[0, 0], [1.3, a, 'e'], [1.36, a], [1.4, 0]], send: 0.25 });
    }),
    S('sub-rise', 'Sub rise', 'Build-ups', 1.5, 1.48, -7, (k, v) => k.voice({ type: 'sine', f: [[0, 36], [1.46, 130 * v.p]], dur: 1.5, a: [[0, 0], [1.44, 0.95], [1.5, 0]] })),

    // ---- Impacts ---------------------------------------------------------------------------------------
    S('impact-deep', 'Deep impact', 'Impacts', 1.4, 0, -6, (k) => {
      kick(k, 0, 1, 120);
      k.voice({ type: 'sine', f: [[0, 60], [1.2, 30]], dur: 1.4, a: [[0, 0.9], [1.4, 0.0001, 'e']] });
      k.voice({ type: 'pink', dur: 0.9, filter: { type: 'lowpass', f: [[0, 2400], [0.8, 200]] }, a: [[0, 0.6], [0.9, 0.0001, 'e']], send: 0.3, room: 'big' });
    }),
    S('impact-metal', 'Metal impact', 'Impacts', 1.2, 0, -9, (k, v) => {
      for (const [m, a, d] of [[1, 0.5, 1], [1.47, 0.35, 0.8], [2.09, 0.3, 0.6], [2.56, 0.2, 0.5], [3.9, 0.12, 0.3]]) tone(k, 'sine', 240 * m * v.p, 0, 1.1 * d, a, { send: 0.3 });
      burst(k, 0, 0.08, 0.7, { type: 'highpass', f: 2000 });
      kick(k, 0, 0.6, 110);
    }),
    S('stomp', 'Stomp', 'Impacts', 0.5, 0, -7, (k) => { kick(k, 0, 0.9, 95); kick(k, 0.14, 1, 80); burst(k, 0.14, 0.1, 0.3, { type: 'lowpass', f: 900 }); }),
    S('clap', 'Clap', 'Impacts', 0.3, 0.02, -10, (k, v) => {
      for (const t of [0, 0.011, 0.024]) burst(k, t, 0.02, 0.6, { type: 'bandpass', f: 1500 * v.p, q: 0.8 });
      burst(k, 0.03, 0.18, 0.7, { type: 'bandpass', f: 1300 * v.p, q: 0.6 }, { send: 0.2, room: 'room' });
    }),
    S('snap', 'Finger snap', 'Impacts', 0.15, 0, -11, (k, v) => burst(k, 0, 0.06, 0.9, { type: 'bandpass', f: 2600 * v.p, q: 2.5 }, { send: 0.18, room: 'room' })),
    S('knock', 'Knock', 'Impacts', 0.4, 0, -10, (k, v) => { wood(k, 0, 210 * v.p, 0.9); wood(k, 0.16, 200 * v.p, 0.8); }),
    S('door-slam', 'Door slam', 'Impacts', 0.9, 0, -7, (k) => {
      kick(k, 0, 1, 130);
      burst(k, 0, 0.25, 0.8, { type: 'lowpass', f: 1400 }, { send: 0.35, room: 'room' });
      wood(k, 0.02, 320, 0.5);
    }),
    S('bass-drop', 'Bass drop', 'Impacts', 1.2, 0, -6, (k, v) => {
      k.voice({ type: 'sine', f: [[0, 150 * v.p], [0.9, 32]], dur: 1.2, a: [[0, 1], [0.9, 0.7], [1.2, 0]] });
      k.voice({ type: 'saw', f: [[0, 150 * v.p], [0.9, 32]], dur: 1.0, filter: { type: 'lowpass', f: [[0, 900], [0.9, 120]] }, a: [[0, 0.3], [1.0, 0]], drive: 0.4 });
    }),
    S('braam', 'Braam', 'Impacts', 1.9, 0.05, -7, (k, v) => {
      for (const d of [-14, 0, 12]) k.voice({ type: 'saw', f: 55 * v.p, detune: d, dur: 1.6, filter: { type: 'lowpass', f: [[0, 300], [0.12, 1800], [1.5, 300]], q: 1.5 }, a: [[0, 0], [0.05, 0.42], [1.0, 0.3], [1.6, 0]], drive: 0.6, send: 0.3, room: 'big' });
      k.voice({ type: 'sine', f: 55 * v.p, dur: 1.6, a: [[0, 0], [0.05, 0.6], [1.6, 0]] });
    }),
    S('glass', 'Glass', 'Impacts', 0.7, 0, -11, (k, v) => {
      for (let i = 0; i < 9; i++) tone(k, 'sine', (2200 + k.rng() * 5200) * v.p, k.rng() * 0.06, 0.2 + k.rng() * 0.4, 0.18, { pan: k.rng() * 2 - 1, send: 0.2 });
      burst(k, 0, 0.09, 0.8, { type: 'highpass', f: 4500 });
    }),
    S('wood-hit', 'Wood hit', 'Impacts', 0.25, 0, -10, (k, v) => { wood(k, 0, 300 * v.p, 1); tone(k, 'triangle', 150 * v.p, 0, 0.12, 0.5); }),
    S('sub-hit', 'Sub hit', 'Impacts', 0.7, 0, -6, (k, v) => k.voice({ type: 'sine', f: [[0, 80 * v.p], [0.5, 42]], dur: 0.7, a: [[0, 1], [0.7, 0.0001, 'e']] })),
    S('explosion', 'Explosion', 'Impacts', 1.8, 0, -6, (k) => {
      k.voice({ type: 'pink', dur: 1.8, filter: { type: 'lowpass', f: [[0, 5000], [0.3, 900], [1.6, 120]] }, a: [[0, 1], [0.2, 0.7], [1.8, 0.0001, 'e']], drive: 0.5, send: 0.3, room: 'big' });
      k.voice({ type: 'sine', f: [[0, 90], [1.2, 28]], dur: 1.6, a: [[0, 1], [1.6, 0.0001, 'e']] });
    }),
    S('gavel', 'Gavel', 'Impacts', 0.5, 0, -9, (k, v) => { wood(k, 0, 380 * v.p, 1); kick(k, 0, 0.5, 140); burst(k, 0, 0.2, 0.25, { type: 'bandpass', f: 900, q: 0.6 }, { send: 0.4, room: 'room' }); }),
    S('drop-thud', 'Soft thud', 'Impacts', 0.35, 0, -9, (k, v) => { k.voice({ type: 'sine', f: [[0, 110 * v.p], [0.2, 50]], dur: 0.3, a: [[0, 0.9], [0.3, 0.0001, 'e']] }); burst(k, 0, 0.05, 0.2, { type: 'lowpass', f: 700 }); }),
    S('anvil', 'Anvil', 'Impacts', 1.0, 0, -11, (k, v) => {
      for (const [m, a] of [[1, 0.5], [2.4, 0.3], [3.8, 0.25], [5.9, 0.15]]) tone(k, 'sine', 620 * m * v.p, 0, 0.9 / Math.sqrt(m), a, { send: 0.2 });
      click(k, 0, 0.9, 4000);
    }),

    // ---- Interface -------------------------------------------------------------------------------------
    S('ui-click', 'Button click', 'Interface', 0.05, 0, -14, (k, v) => click(k, 0, 0.8, 2600 * v.p)),
    S('ui-tap', 'Soft tap', 'Interface', 0.06, 0, -15, (k, v) => tone(k, 'sine', 900 * v.p, 0, 0.05, 0.6)),
    S('ui-on', 'Switch on', 'Interface', 0.14, 0, -14, (k, v) => { tone(k, 'sine', 620 * v.p, 0, 0.06, 0.5); tone(k, 'sine', 930 * v.p, 0.06, 0.08, 0.5); }),
    S('ui-off', 'Switch off', 'Interface', 0.14, 0, -14, (k, v) => { tone(k, 'sine', 930 * v.p, 0, 0.06, 0.5); tone(k, 'sine', 620 * v.p, 0.06, 0.08, 0.5); }),
    S('ui-hover', 'Hover', 'Interface', 0.04, 0, -18, (k, v) => tone(k, 'sine', 1800 * v.p, 0, 0.03, 0.4)),
    S('ui-select', 'Select', 'Interface', 0.12, 0, -14, (k, v) => { tone(k, 'triangle', NOTE(81) * v.p, 0, 0.1, 0.6, { send: 0.1 }); click(k, 0, 0.3, 3200); }),
    S('ui-back', 'Back', 'Interface', 0.14, 0, -14, (k, v) => k.voice({ type: 'triangle', f: [[0, 700 * v.p], [0.1, 420 * v.p]], dur: 0.13, a: [[0, 0.6], [0.13, 0]] })),
    S('ui-send', 'Send', 'Interface', 0.3, 0.05, -13, (k, v) => {
      k.voice({ type: 'sine', f: [[0, 500 * v.p], [0.22, 1500 * v.p]], dur: 0.25, a: [[0, 0], [0.03, 0.5], [0.25, 0]] });
      k.voice({ type: 'noise', dur: 0.25, filter: { type: 'bandpass', f: [[0, 1500], [0.22, 6000]], q: 1.5 }, a: [[0, 0], [0.1, 0.25], [0.25, 0]] });
    }),
    S('ui-receive', 'Receive', 'Interface', 0.3, 0, -13, (k, v) => { tone(k, 'sine', NOTE(88) * v.p, 0, 0.12, 0.5, { send: 0.12 }); tone(k, 'sine', NOTE(83) * v.p, 0.1, 0.18, 0.5, { send: 0.12 }); }),
    S('ui-delete', 'Delete', 'Interface', 0.22, 0, -13, (k, v) => {
      k.voice({ type: 'square', f: [[0, 520 * v.p], [0.18, 130]], dur: 0.2, filter: { type: 'lowpass', f: 2200 }, a: [[0, 0.4], [0.2, 0]] });
      burst(k, 0.02, 0.14, 0.3, { type: 'bandpass', f: 1200, q: 0.7 });
    }),
    S('ui-open', 'Open', 'Interface', 0.26, 0, -13, (k, v) => { for (const [i, n] of [72, 76, 79].entries()) tone(k, 'triangle', NOTE(n) * v.p, i * 0.05, 0.16, 0.42, { send: 0.12 }); }),
    S('ui-close', 'Close', 'Interface', 0.26, 0, -13, (k, v) => { for (const [i, n] of [79, 76, 72].entries()) tone(k, 'triangle', NOTE(n) * v.p, i * 0.05, 0.16, 0.42, { send: 0.12 }); }),
    S('ui-lock', 'Lock', 'Interface', 0.18, 0.1, -13, (k, v) => { click(k, 0, 0.6, 1800 * v.p); click(k, 0.1, 0.9, 1200 * v.p); tone(k, 'sine', 240, 0.1, 0.05, 0.4); }),
    S('ui-scroll', 'Scroll ticks', 'Interface', 0.4, 0, -16, (k, v) => { for (let i = 0; i < 7; i++) click(k, i * 0.055, 0.5, (2000 + i * 120) * v.p); }),
    S('ui-error-soft', 'Soft error', 'Interface', 0.3, 0, -13, (k, v) => { tone(k, 'triangle', 330 * v.p, 0, 0.1, 0.5); tone(k, 'triangle', 262 * v.p, 0.11, 0.18, 0.5); }),
    S('ui-done', 'Done', 'Interface', 0.5, 0, -13, (k, v) => { for (const [i, n] of [76, 81, 88].entries()) tone(k, 'sine', NOTE(n) * v.p, i * 0.07, 0.35, 0.36, { send: 0.2 }); }),
    S('key-press', 'Key press', 'Interface', 0.08, 0, -14, (k, v) => { click(k, 0, 0.8, 1700 * v.p); tone(k, 'sine', 180, 0, 0.04, 0.4); click(k, 0.05, 0.3, 2400); }),
    S('mouse-click', 'Mouse click', 'Interface', 0.12, 0, -14, (k, v) => { click(k, 0, 0.8, 3000 * v.p); click(k, 0.07, 0.5, 2300 * v.p); }),
    S('switch', 'Toggle switch', 'Interface', 0.08, 0, -13, (k, v) => { click(k, 0, 0.9, 1400 * v.p); tone(k, 'sine', 300, 0, 0.03, 0.5); }),
    S('bubble', 'Bubble', 'Interface', 0.16, 0, -13, (k, v) => k.voice({ type: 'sine', f: [[0, 380 * v.p], [0.1, 1100 * v.p]], dur: 0.13, a: [[0, 0], [0.01, 0.7], [0.13, 0]] })),
    S('drop', 'Water drop', 'Interface', 0.3, 0, -13, (k, v) => {
      k.voice({ type: 'sine', f: [[0, 1400 * v.p], [0.04, 600 * v.p], [0.1, 1700 * v.p]], dur: 0.14, a: [[0, 0.7], [0.14, 0]], send: 0.25, room: 'room' });
    }),
    S('message', 'Message', 'Interface', 0.35, 0, -13, (k, v) => { tone(k, 'sine', NOTE(79) * v.p, 0, 0.12, 0.5, { send: 0.15 }); tone(k, 'sine', NOTE(84) * v.p, 0.09, 0.22, 0.5, { send: 0.15 }); click(k, 0, 0.2, 3000); }),
    S('like', 'Like', 'Interface', 0.25, 0, -13, (k, v) => { k.voice({ type: 'triangle', f: [[0, 600 * v.p], [0.08, 1200 * v.p]], dur: 0.2, a: [[0, 0.6], [0.2, 0.0001, 'e']], send: 0.15 }); }),
    S('focus-beep', 'Focus beep', 'Interface', 0.25, 0, -15, (k, v) => { tone(k, 'sine', 2800 * v.p, 0, 0.05, 0.45); tone(k, 'sine', 2800 * v.p, 0.1, 0.05, 0.45); }),

    // ---- Comedy ------------------------------------------------------------------------------------------
    S('spring', 'Spring', 'Comedy', 0.8, 0, -10, (k, v) => k.voice({ type: 'sine', f: [[0, 300 * v.p], [0.7, 160 * v.p]], dur: 0.8, vib: { rate: [[0, 28], [0.7, 9]], depth: [[0, 120], [0.7, 10]] }, a: [[0, 0.8], [0.8, 0.0001, 'e']] })),
    S('whistle-up', 'Whistle up', 'Comedy', 0.5, 0.45, -11, (k, v) => k.voice({ type: 'sine', f: [[0, 700 * v.p], [0.45, 2400 * v.p]], dur: 0.5, vib: { rate: 6, depth: 14 }, a: [[0, 0], [0.04, 0.6], [0.45, 0.6], [0.5, 0]] })),
    S('whistle-down', 'Whistle down', 'Comedy', 0.6, 0, -11, (k, v) => k.voice({ type: 'sine', f: [[0, 2400 * v.p], [0.55, 500 * v.p]], dur: 0.6, vib: { rate: 6, depth: 14 }, a: [[0, 0], [0.04, 0.6], [0.5, 0.5], [0.6, 0]] })),
    S('squeak', 'Squeak', 'Comedy', 0.18, 0, -12, (k, v) => k.voice({ type: 'sine', f: [[0, 1500 * v.p], [0.05, 2600 * v.p], [0.15, 1900 * v.p]], dur: 0.16, a: [[0, 0], [0.01, 0.7], [0.16, 0]] })),
    S('duck', 'Quack', 'Comedy', 0.25, 0, -11, (k, v) => k.voice({ type: 'square', f: [[0, 420 * v.p], [0.18, 300 * v.p]], dur: 0.22, filter: { type: 'bandpass', f: [[0, 1700], [0.18, 1100]], q: 4 }, a: [[0, 0], [0.01, 0.9], [0.18, 0.7], [0.22, 0]] })),
    S('kazoo', 'Kazoo', 'Comedy', 0.9, 0, -11, (k, v) => {
      for (const [t, n, d] of [[0, 67, 0.2], [0.22, 67, 0.2], [0.44, 63, 0.4]]) k.voice({ type: 'saw', f: NOTE(n) * v.p, t0: t, dur: d, filter: { type: 'bandpass', f: 1300, q: 5 }, vib: { rate: 30, depth: 9 }, a: [[0, 0], [0.02, 0.7], [d - 0.03, 0.6], [d, 0]], drive: 0.5 });
    }),
    S('splat', 'Splat', 'Comedy', 0.3, 0, -9, (k, v) => {
      burst(k, 0, 0.16, 0.9, { type: 'lowpass', f: [[0, 3200], [0.14, 400]] });
      k.voice({ type: 'sine', f: [[0, 220 * v.p], [0.14, 70]], dur: 0.18, a: [[0, 0.7], [0.18, 0]] });
    }),
    S('bonk', 'Bonk', 'Comedy', 0.25, 0, -9, (k, v) => { wood(k, 0, 520 * v.p, 1); tone(k, 'sine', 260 * v.p, 0, 0.15, 0.6, { filter: { type: 'bandpass', f: 600, q: 3 } }); }),
    S('wobble', 'Wobble', 'Comedy', 0.9, 0, -10, (k, v) => k.voice({ type: 'triangle', f: [[0, 500 * v.p], [0.85, 180 * v.p]], dur: 0.9, vib: { rate: 11, depth: 80 }, a: [[0, 0.7], [0.75, 0.5], [0.9, 0]] })),
    S('fail-horn', 'Fail horn', 'Comedy', 0.9, 0, -9, (k, v) => {
      for (const [t, n, d] of [[0, 58, 0.3], [0.32, 54, 0.55]]) for (const dt of [-8, 8]) k.voice({ type: 'saw', f: [[0, NOTE(n) * v.p], [d, NOTE(n - 1) * v.p]], detune: dt, t0: t, dur: d, filter: { type: 'lowpass', f: 1800, q: 2 }, a: [[0, 0], [0.03, 0.4], [d - 0.05, 0.35], [d, 0]], drive: 0.4 });
    }),
    S('cork-pop', 'Cork pop', 'Comedy', 0.3, 0, -10, (k, v) => {
      k.voice({ type: 'sine', f: [[0, 900 * v.p], [0.04, 180]], dur: 0.07, a: [[0, 1], [0.07, 0]] });
      burst(k, 0.03, 0.22, 0.25, { type: 'highpass', f: 5000 });
    }),
    S('zip-up', 'Zipper', 'Comedy', 0.35, 0.3, -12, (k, v) => { for (let i = 0; i < 16; i++) click(k, i * 0.02, 0.4, (1200 + i * 220) * v.p); }),
    S('tiptoe', 'Tiptoe', 'Comedy', 0.9, 0, -11, (k, v) => { for (const [i, n] of [72, 74, 76, 79].entries()) tone(k, 'triangle', NOTE(n) * v.p, i * 0.2, 0.12, 0.6, { filter: { type: 'lowpass', f: 2600 } }); }),
    S('cuckoo', 'Cuckoo', 'Comedy', 0.7, 0, -11, (k, v) => { tone(k, 'sine', NOTE(79) * v.p, 0, 0.22, 0.6, { send: 0.2 }); tone(k, 'sine', NOTE(75) * v.p, 0.3, 0.3, 0.6, { send: 0.2 }); }),
    S('big-boom', 'Big boom', 'Comedy', 1.3, 0, -6, (k) => {
      kick(k, 0, 1, 110);
      k.voice({ type: 'sine', f: [[0, 70], [1.0, 34]], dur: 1.3, a: [[0, 1], [1.3, 0.0001, 'e']], send: 0.5, room: 'big' });
      burst(k, 0, 0.3, 0.5, { type: 'lowpass', f: 1200 }, { send: 0.5, room: 'big' });
    }),
    S('cartoon-run', 'Cartoon run', 'Comedy', 0.9, 0.85, -12, (k, v) => { for (let i = 0; i < 14; i++) wood(k, i * 0.06, (300 + (i % 2) * 90 + i * 14) * v.p, 0.6); }),
    S('slip', 'Slip', 'Comedy', 0.7, 0.45, -10, (k, v) => {
      k.voice({ type: 'sine', f: [[0, 400 * v.p], [0.4, 1800 * v.p]], dur: 0.44, a: [[0, 0], [0.03, 0.6], [0.44, 0]] });
      wood(k, 0.46, 420, 1); kick(k, 0.46, 0.7, 120);
    }),
    S('twinkle', 'Twinkle', 'Comedy', 0.9, 0, -13, (k, v) => { for (let i = 0; i < 8; i++) bell(k, NOTE(84 + Math.floor(k.rng() * 12)) * v.p, i * 0.08 + k.rng() * 0.03, 0.2, 0.5, 0.35); }),
    S('ta-da-small', 'Small ta-da', 'Comedy', 0.8, 0.2, -10, (k, v) => {
      for (const n of [60, 64, 67]) tone(k, 'saw', NOTE(n) * v.p, 0, 0.16, 0.25, { filter: { type: 'lowpass', f: 2600 } });
      for (const n of [65, 69, 72, 77]) tone(k, 'saw', NOTE(n) * v.p, 0.2, 0.55, 0.25, { filter: { type: 'lowpass', f: 3000 }, send: 0.2 });
    }),

    // ---- Tech -----------------------------------------------------------------------------------------------
    S('beep', 'Beep', 'Tech', 0.14, 0, -14, (k, v) => k.voice({ type: 'sine', f: 1000 * v.p, dur: 0.12, a: [[0, 0], [0.005, 0.6], [0.11, 0.6], [0.12, 0]] })),
    S('beep-double', 'Double beep', 'Tech', 0.3, 0, -14, (k, v) => { for (const t of [0, 0.15]) k.voice({ type: 'sine', f: 1300 * v.p, t0: t, dur: 0.1, a: [[0, 0], [0.005, 0.6], [0.09, 0.6], [0.1, 0]] }); }),
    S('scan', 'Scan', 'Tech', 0.8, 0.4, -13, (k, v) => k.voice({ type: 'saw', f: [[0, 300 * v.p], [0.4, 2400 * v.p], [0.8, 300 * v.p]], dur: 0.8, filter: { type: 'bandpass', f: [[0, 600], [0.4, 4000], [0.8, 600]], q: 6 }, a: [[0, 0], [0.05, 0.5], [0.75, 0.5], [0.8, 0]], trem: { rate: 38, depth: 0.8 } })),
    S('power-up', 'Power up', 'Tech', 0.9, 0.8, -11, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 60], [0.8, 880 * v.p]], dur: 0.9, filter: { type: 'lowpass', f: [[0, 300], [0.8, 6000]], q: 3 }, a: [[0, 0], [0.1, 0.4], [0.8, 0.5], [0.9, 0]] });
      tone(k, 'sine', 1760 * v.p, 0.8, 0.25, 0.3, { send: 0.2 });
    }),
    S('power-down', 'Power down', 'Tech', 0.9, 0, -11, (k, v) => k.voice({ type: 'saw', f: [[0, 880 * v.p], [0.85, 40]], dur: 0.9, filter: { type: 'lowpass', f: [[0, 6000], [0.85, 200]], q: 3 }, a: [[0, 0.5], [0.7, 0.4], [0.9, 0]] })),
    S('laser', 'Laser', 'Tech', 0.3, 0, -11, (k, v) => k.voice({ type: 'saw', f: [[0, 3200 * v.p], [0.25, 220]], dur: 0.28, filter: { type: 'lowpass', f: 7000, q: 2 }, a: [[0, 0.6], [0.28, 0]], pan: [[0, -0.5 * v.side], [0.28, 0.5 * v.side]] })),
    S('robot', 'Robot', 'Tech', 0.7, 0, -12, (k, v) => { for (let i = 0; i < 7; i++) k.voice({ type: 'square', f: (220 + Math.floor(k.rng() * 8) * 110) * v.p, t0: i * 0.09, dur: 0.075, filter: { type: 'bandpass', f: 1600, q: 2 }, a: [[0, 0.4], [0.07, 0.4], [0.075, 0]] }); }),
    S('hologram', 'Hologram', 'Tech', 1.1, 0.1, -13, (k, v) => {
      for (const m of [1, 1.5, 2.01]) k.voice({ type: 'sine', f: 880 * m * v.p, dur: 1.1, a: [[0, 0], [0.1, 0.25], [0.9, 0.2], [1.1, 0]], trem: { rate: 17 + m * 3, depth: 1 }, send: 0.3 });
      k.voice({ type: 'noise', dur: 1.1, filter: { type: 'highpass', f: 8000 }, a: [[0, 0], [0.1, 0.1], [1.1, 0]] });
    }),
    S('alarm', 'Alarm', 'Tech', 1.2, 0, -12, (k, v) => { for (let i = 0; i < 6; i++) k.voice({ type: 'square', f: (i % 2 ? 660 : 880) * v.p, t0: i * 0.2, dur: 0.19, filter: { type: 'lowpass', f: 3000 }, a: [[0, 0.35], [0.18, 0.35], [0.19, 0]] }); }),
    S('radar', 'Radar ping', 'Tech', 1.4, 0, -12, (k, v) => { tone(k, 'sine', 1500 * v.p, 0, 0.5, 0.6, { send: 0.5, room: 'big' }); tone(k, 'sine', 1500 * v.p, 0.45, 0.4, 0.15, { send: 0.5, room: 'big' }); }),
    S('modem', 'Dial-up', 'Tech', 1.2, 0, -14, (k, v) => {
      for (let i = 0; i < 10; i++) k.voice({ type: 'sine', f: (900 + k.rng() * 1600) * v.p, t0: i * 0.11, dur: 0.1, a: [[0, 0.3], [0.09, 0.3], [0.1, 0]] });
      k.voice({ type: 'noise', t0: 0.5, dur: 0.7, filter: { type: 'bandpass', f: 2200, q: 3 }, a: [[0, 0], [0.05, 0.3], [0.7, 0]] });
    }),
    S('shutter-burst', 'Shutter burst', 'Tech', 0.5, 0, -11, (k, v) => { for (const t of [0, 0.14, 0.28]) { click(k, t, 0.8, 2600 * v.p); burst(k, t + 0.012, 0.035, 0.4, { type: 'bandpass', f: 3800, q: 1 }); click(k, t + 0.05, 0.5, 1900); } }),
    S('charge', 'Charge up', 'Tech', 1.1, 1.05, -11, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 110], [1.05, 1320 * v.p]], dur: 1.1, filter: { type: 'bandpass', f: [[0, 400], [1.05, 5000]], q: 5 }, a: [[0, 0], [1.03, 0.6], [1.1, 0]], trem: { rate: [[0, 8], [1.05, 40]], depth: 0.9 } });
    }),

    // ---- Tension ------------------------------------------------------------------------------------------------
    S('drone-dark', 'Dark drone', 'Tension', 3.3, 0, -12, (k, v) => {
      for (const d of [-12, 0, 9]) k.voice({ type: 'saw', f: 55 * v.p, detune: d, dur: 3.0, filter: { type: 'lowpass', f: [[0, 200], [1.5, 520], [3.0, 200]], q: 2 }, a: [[0, 0], [0.6, 0.35], [2.4, 0.35], [3.0, 0]], send: 0.3, room: 'big' });
    }),
    S('pulse', 'Pulse', 'Tension', 2.0, 0, -9, (k, v) => { for (let i = 0; i < 4; i++) k.voice({ type: 'sine', f: [[0, 70 * v.p], [0.2, 45]], t0: i * 0.5, dur: 0.4, a: [[0, 0.9], [0.4, 0.0001, 'e']] }); }),
    S('rumble', 'Rumble', 'Tension', 2.5, 0, -9, (k) => k.voice({ type: 'pink', dur: 2.5, filter: { type: 'lowpass', f: [[0, 90], [1.2, 180], [2.5, 80]] }, a: [[0, 0], [0.5, 1], [2.0, 0.9], [2.5, 0]], trem: { rate: 7, depth: 0.5 } })),
    S('strings-tense', 'Tense strings', 'Tension', 2.2, 0, -12, (k, v) => {
      for (const n of [57, 58, 64]) for (const d of [-7, 7]) k.voice({ type: 'saw', f: NOTE(n) * v.p, detune: d, dur: 2.2, filter: { type: 'lowpass', f: 2200 }, a: [[0, 0], [0.4, 0.14], [1.9, 0.16], [2.2, 0]], trem: { rate: 13, depth: 0.7 }, send: 0.3 });
    }),
    S('breath', 'Breath', 'Tension', 1.8, 0.8, -13, (k, v) => {
      k.voice({ type: 'noise', dur: 0.8, filter: { type: 'bandpass', f: [[0, 900], [0.7, 1700 * v.p]], q: 1.2 }, a: [[0, 0], [0.6, 0.5], [0.8, 0]] });
      k.voice({ type: 'noise', t0: 0.9, dur: 0.9, filter: { type: 'bandpass', f: [[0, 1400 * v.p], [0.8, 600]], q: 1.2 }, a: [[0, 0], [0.15, 0.45], [0.9, 0]] });
    }),
    S('tick-fast', 'Fast ticking', 'Tension', 2.0, 1.95, -12, (k) => { let t = 0, gap = 0.3; for (let i = 0; t < 1.95; i++) { click(k, t, 0.7, i % 2 ? 1600 : 2300); t += gap; gap = Math.max(0.06, gap * 0.9); } }),
    S('suspense-hit', 'Suspense hit', 'Tension', 2.0, 0, -8, (k, v) => {
      for (const n of [33, 45, 46]) tone(k, 'triangle', NOTE(n) * v.p, 0, 1.9, 0.4, { send: 0.4, room: 'big' });
      kick(k, 0, 0.8, 100);
    }),

    // ---- Bells and stingers ---------------------------------------------------------------------------------------
    S('bell-low', 'Low bell', 'Bells', 2.2, 0, -10, (k, v) => bell(k, NOTE(48) * v.p, 0, 0.7, 2.2, 0.35)),
    S('gong', 'Gong', 'Bells', 3.0, 0, -9, (k, v) => {
      for (const [m, a, d] of [[1, 0.6, 1], [1.48, 0.35, 0.9], [2.13, 0.3, 0.7], [2.9, 0.2, 0.55], [4.2, 0.1, 0.35]]) k.voice({ type: 'sine', f: 98 * m * v.p, dur: 3 * d, vib: { rate: 3 + m, depth: 1 }, a: [[0, 0], [0.02, a], [3 * d, 0.0001, 'e']], send: 0.35, room: 'big' });
      burst(k, 0, 0.12, 0.3, { type: 'lowpass', f: 1500 });
    }),
    S('harp-up', 'Harp up', 'Bells', 1.0, 0.3, -11, (k, v) => { [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84].forEach((n, i) => tone(k, 'triangle', NOTE(n) * v.p, i * 0.055, 0.7, 0.3, { send: 0.3 })); }),
    S('harp-down', 'Harp down', 'Bells', 1.0, 0, -11, (k, v) => { [84, 81, 79, 76, 74, 72, 69, 67, 64, 62, 60].forEach((n, i) => tone(k, 'triangle', NOTE(n) * v.p, i * 0.055, 0.7, 0.3, { send: 0.3 })); }),
    S('sting-win', 'Win sting', 'Bells', 1.4, 0.36, -9, (k, v) => {
      [60, 64, 67, 72].forEach((n, i) => tone(k, 'saw', NOTE(n) * v.p, i * 0.09, 0.2, 0.28, { filter: { type: 'lowpass', f: 3200 } }));
      for (const n of [72, 76, 79, 84]) tone(k, 'saw', NOTE(n) * v.p, 0.36, 1.0, 0.2, { filter: { type: 'lowpass', f: 3600 }, send: 0.3 });
      crash(k, 0.36, 0.3, 0.9);
    }),
    S('sting-fail', 'Fail sting', 'Bells', 1.3, 0, -10, (k, v) => { [67, 66, 65, 60].forEach((n, i) => tone(k, 'triangle', NOTE(n) * v.p, i * 0.2, i === 3 ? 0.7 : 0.22, 0.5, { send: 0.2 })); }),
    S('sting-reveal', 'Reveal sting', 'Bells', 2.0, 0.6, -10, (k, v) => {
      k.voice({ type: 'noise', dur: 0.6, filter: { type: 'highpass', f: [[0, 800], [0.58, 8000]] }, a: [[0, 0], [0.57, 0.4], [0.6, 0]] });
      for (const n of [64, 71, 76, 83]) bell(k, NOTE(n) * v.p, 0.6, 0.3, 1.4, 0.35);
      kick(k, 0.6, 0.5, 100);
    }),
    S('logo', 'Logo hit', 'Bells', 2.2, 0.05, -8, (k, v) => {
      kick(k, 0.05, 0.9, 110);
      k.voice({ type: 'sine', f: 55 * v.p, t0: 0.05, dur: 1.6, a: [[0, 0.8], [1.6, 0.0001, 'e']] });
      for (const n of [69, 76, 81]) bell(k, NOTE(n) * v.p, 0.05, 0.22, 2.0, 0.4);
      k.voice({ type: 'noise', t0: 0.05, dur: 1.6, filter: { type: 'highpass', f: 7000 }, a: [[0, 0.15], [1.6, 0.0001, 'e']], send: 0.3 });
    }),
    S('timpani', 'Timpani', 'Bells', 1.4, 0, -8, (k, v) => { for (const [m, a] of [[1, 0.9], [1.5, 0.4], [2, 0.25]]) k.voice({ type: 'sine', f: [[0, 98 * m * v.p * 1.08], [0.08, 98 * m * v.p]], dur: 1.3, a: [[0, a], [1.3, 0.0001, 'e']], send: 0.3, room: 'big' }); burst(k, 0, 0.04, 0.4, { type: 'lowpass', f: 1800 }); }),
    S('music-box', 'Music box', 'Bells', 1.3, 0, -12, (k, v) => { [84, 88, 91, 96].forEach((n, i) => bell(k, NOTE(n) * v.p, i * 0.2, 0.3, 0.8, 0.3)); }),
    S('coin', 'Coin', 'Bells', 0.5, 0, -12, (k, v) => { tone(k, 'square', NOTE(83) * v.p, 0, 0.08, 0.3, { filter: { type: 'lowpass', f: 6000 } }); tone(k, 'square', NOTE(88) * v.p, 0.08, 0.4, 0.3, { filter: { type: 'lowpass', f: 6000 } }); }),
    S('level-up', 'Level up', 'Bells', 0.8, 0.5, -11, (k, v) => { [60, 64, 67, 72, 76, 79].forEach((n, i) => tone(k, 'square', NOTE(n) * v.p, i * 0.08, i === 5 ? 0.35 : 0.09, 0.28, { filter: { type: 'lowpass', f: 4500 }, send: 0.15 })); }),
    S('magic', 'Magic', 'Bells', 1.5, 0.2, -12, (k, v) => {
      for (let i = 0; i < 14; i++) bell(k, NOTE(79 + Math.floor(k.rng() * 17)) * v.p, 0.1 + i * 0.07 + k.rng() * 0.03, 0.16, 0.6, 0.4);
      k.voice({ type: 'noise', dur: 1.4, filter: { type: 'highpass', f: [[0, 6000], [1.3, 10000]] }, a: [[0, 0], [0.3, 0.12], [1.4, 0]], send: 0.3 });
    }),
  ];
}

/** More beds to run quietly under a video, or to drop in for a few seconds as an effect. */
export const MORE_BEDS = {
  city: (k, len) => {
    k.voice({ type: 'pink', dur: len, filter: { type: 'lowpass', f: 260 }, a: 0.05 });
    k.voice({ type: 'noise', dur: len, filter: { type: 'bandpass', f: 1800, q: 0.4 }, a: 0.006 });
    for (let t = 1 + k.rng() * 2; t < len - 2; t += 3 + k.rng() * 4) { const d = 2 + k.rng() * 1.5, side = k.rng() > 0.5 ? 1 : -1; k.voice({ type: 'pink', t0: t, dur: d, filter: { type: 'bandpass', f: [[0, 300], [d / 2, 900], [d, 260]], q: 0.8 }, a: [[0, 0], [d / 2, 0.05], [d, 0]], pan: [[0, -0.8 * side], [d, 0.8 * side]] }); }
  },
  cafe: (k, len) => {
    for (let i = 0; i < 5; i++) k.voice({ type: 'pink', dur: len, filter: { type: 'bandpass', f: 350 + i * 260, q: 2.2 }, a: 0.022, trem: { rate: 2.3 + i * 1.1, depth: 1 }, pan: i / 2 - 1 });
    for (let t = k.rng() * 2; t < len; t += 0.8 + k.rng() * 2.4) k.voice({ type: 'sine', f: 2400 + k.rng() * 2600, t0: t, dur: 0.12, a: [[0, 0.012 + k.rng() * 0.012], [0.12, 0.0001, 'e']], pan: k.rng() * 2 - 1, send: 0.3, room: 'room' });
  },
  forest: (k, len) => {
    k.voice({ type: 'pink', dur: len, filter: { type: 'bandpass', f: 700, q: 0.5 }, a: 0.014, trem: { rate: 0.3, depth: 0.8 } });
    for (let t = k.rng(); t < len - 0.5; t += 0.5 + k.rng() * 1.8) { const f = 2600 + k.rng() * 2600, n = 1 + Math.floor(k.rng() * 4); for (let i = 0; i < n; i++) k.voice({ type: 'sine', f: [[0, f], [0.05, f * (1.1 + k.rng() * 0.3)], [0.09, f * 0.95]], t0: t + i * 0.11, dur: 0.09, a: [[0, 0], [0.01, 0.03], [0.09, 0]], pan: k.rng() * 2 - 1, send: 0.3 }); }
  },
  ocean: (k, len) => {
    const a = [[0, 0.02]], f = [[0, 500]];
    for (let t = 0; t < len; t += 4.5 + k.rng() * 2) { a.push([t + 1.6, 0.075], [t + 4, 0.018]); f.push([t + 1.6, 2400], [t + 4, 450]); }
    k.voice({ type: 'pink', dur: len, filter: { type: 'lowpass', f }, a });
    k.voice({ type: 'noise', dur: len, filter: { type: 'highpass', f: 5000 }, a: a.map(([t, v]) => [t, v * 0.12]) });
  },
  night: (k, len) => {
    k.voice({ type: 'pink', dur: len, filter: { type: 'lowpass', f: 300 }, a: 0.008 });
    for (const [f, r, p] of [[4300, 21, -0.6], [4900, 17, 0.5], [5600, 26, 0.1]]) k.voice({ type: 'sine', f, dur: len, a: 0.01, trem: { rate: r, depth: 1, shape: 'square' }, pan: p });
  },
  fire: (k, len) => {
    k.voice({ type: 'pink', dur: len, filter: { type: 'lowpass', f: 420 }, a: 0.035, trem: { rate: 5, depth: 0.6 } });
    for (let t = 0; t < len; t += 0.02 + k.rng() * 0.16) k.voice({ type: 'noise', t0: t, dur: 0.008 + k.rng() * 0.02, filter: { type: 'bandpass', f: 1200 + k.rng() * 4000, q: 1.5 }, a: [[0, 0.02 + k.rng() * 0.07], [0.02, 0]], pan: k.rng() * 2 - 1 });
  },
  office: (k, len) => {
    k.voice({ type: 'pink', dur: len, filter: { type: 'lowpass', f: 600 }, filter2: { type: 'highpass', f: 90 }, a: 0.02 });
    k.voice({ type: 'sine', f: 120, dur: len, a: 0.004 });
    for (let t = k.rng() * 2; t < len; t += 0.12 + k.rng() * 1.4) k.voice({ type: 'noise', t0: t, dur: 0.012, filter: { type: 'highpass', f: 2200 }, a: [[0, 0.012 + k.rng() * 0.012], [0.012, 0]], pan: 0.3 + k.rng() * 0.4 });
  },
  space: (k, len) => {
    for (const [f, d] of [[55, 0], [82.4, 6], [110, -5]]) k.voice({ type: 'sine', f, detune: d, dur: len, a: 0.03, trem: { rate: 0.13 + f / 900, depth: 0.9 }, send: 0.4, room: 'big' });
    k.voice({ type: 'noise', dur: len, filter: { type: 'bandpass', f: 7000, q: 4 }, a: 0.0025, trem: { rate: 0.21, depth: 1 } });
  },
  crowd: (k, len) => {
    for (let i = 0; i < 8; i++) k.voice({ type: 'pink', dur: len, filter: { type: 'bandpass', f: 280 + i * 190, q: 3 }, a: 0.02, trem: { rate: 1.7 + i * 0.83, depth: 1 }, pan: (i / 7) * 1.6 - 0.8, send: 0.2, room: 'room' });
  },
};
