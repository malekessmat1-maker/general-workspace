// The creator pack: the money sounds (a till, coins, a jackpot, a gavel, the chime of a sale) and the staples of
// short videos (a laser, a whip, a deep boom, a sub drop, a shutter, a glitch, keys, bubbles, a big riser).
// Made the same way as the rest of the library: designed here and rendered on the spot, so nothing is
// downloaded or licensed, and each has variants in pitch and side so it is not heard the same twice.
// `h` brings the building blocks from synth.js: { S, bell, click, kick, snare, crash, whooshShape }.

export function viralSfx(h) {
  const { S, bell, click, kick, whooshShape } = h;
  const tone = (k, type, f, t0, dur, a, x = {}) => k.voice({ type, f, t0, dur, a: [[0, 0], [Math.min(0.006, dur / 4), a], [dur, 0.0001, 'e']], ...x });
  const burst = (k, t0, dur, a, filter, x = {}) => k.voice({ type: 'noise', t0, dur, filter, a: [[0, a], [dur, 0.0001, 'e']], ...x });
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // A coin on a hard surface: two ringing partials that are not in tune with each other, and the tick of the edge.
  const coin = (k, t0, f, a = 0.5, len = 0.5, pan = 0) => {
    tone(k, 'sine', f, t0, len, a, { pan, send: 0.12 });
    tone(k, 'sine', f * 1.506, t0, len * 0.7, a * 0.55, { pan, send: 0.12 });
    tone(k, 'sine', f * 2.31, t0, len * 0.35, a * 0.25, { pan });
    burst(k, t0, 0.006, a * 0.6, { type: 'highpass', f: 6000 }, { pan });
  };
  const wood = (k, t0, f, a = 0.9) => {
    tone(k, 'sine', [[0, f * 1.7], [0.025, f]], t0, 0.12, a, { send: 0.25, room: 'room' });
    tone(k, 'triangle', f * 2.4, t0, 0.05, a * 0.35);
    burst(k, t0, 0.014, a * 0.6, { type: 'bandpass', f: f * 5, q: 0.9 }, { send: 0.3, room: 'room' });
  };
  // A key going down and coming up: a bright tick, a lower clack, each a little different.
  const key = (k, t0, a = 0.6) => {
    const f = 1800 + k.rng() * 1600;
    burst(k, t0, 0.012, a, { type: 'bandpass', f, q: 1.4 }, { pan: k.rng() * 0.8 - 0.4 });
    tone(k, 'sine', 180 + k.rng() * 90, t0, 0.03, a * 0.5);
    burst(k, t0 + 0.035 + k.rng() * 0.02, 0.008, a * 0.3, { type: 'highpass', f: 3500 });
  };

  return [
    // ---- Money -----------------------------------------------------------------------------------
    S('ka-ching', 'Ka-ching', 'Money', 1.15, 0.12, -7, (k, v) => {
      // The lever, the bell, the drawer rolling out and stopping, coins settling in it.
      click(k, 0, 0.8, 1500); burst(k, 0.02, 0.05, 0.5, { type: 'bandpass', f: 900, q: 1.2 });
      bell(k, 2349 * v.p, 0.12, 0.95, 1.1, 0.2);
      bell(k, 2637 * v.p, 0.125, 0.5, 0.8, 0.2);
      k.voice({ type: 'pink', t0: 0.3, dur: 0.24, filter: { type: 'bandpass', f: [[0, 500], [0.22, 1300]], q: 0.8 }, a: [[0, 0], [0.05, 0.45], [0.22, 0.3], [0.24, 0]] });
      kick(k, 0.54, 0.7, 120); burst(k, 0.54, 0.03, 0.5, { type: 'bandpass', f: 1400, q: 0.8 });
      for (let i = 0; i < 5; i++) coin(k, 0.57 + k.rng() * 0.22, (3800 + k.rng() * 2600) * v.p, 0.2, 0.22, k.rng() * 0.8 - 0.4);
    }),
    S('coin-drop', 'Coin drop', 'Money', 1.3, 0, -8, (k, v) => {
      // It lands, bounces lower and faster, then rattles flat.
      let t = 0, gap = 0.26, a = 0.9;
      for (let i = 0; i < 9; i++) { coin(k, t, (4200 + (i % 2) * 500) * v.p, a, 0.3 + a * 0.3, 0.2 * v.side); t += gap; gap *= 0.66; a *= 0.8; }
      k.voice({ type: 'sine', f: 4300 * v.p, t0: t, dur: 0.3, a: [[0, 0.25], [0.28, 0]], trem: { rate: [[0, 28], [0.28, 70]], depth: 1 }, pan: 0.2 * v.side });
    }),
    S('coins', 'Coins spilling', 'Money', 1.4, 0.05, -8, (k, v) => {
      for (let i = 0; i < 26; i++) { const t = Math.pow(k.rng(), 1.6) * 1.05; coin(k, t, (3200 + k.rng() * 3800) * v.p, 0.2 + 0.5 * (1 - t), 0.25, k.rng() * 1.4 - 0.7); }
    }),
    S('jackpot', 'Jackpot', 'Money', 2.2, 0.06, -7, (k, v) => {
      // The win tune racing up twice, a held bright chord, and the payout pouring underneath.
      const run = [72, 76, 79, 84, 76, 79, 84, 88];
      run.forEach((n, i) => tone(k, 'square', NOTE(n) * v.p, 0.06 + i * 0.07, 0.11, 0.3, { filter: { type: 'lowpass', f: 5200 } }));
      run.forEach((n, i) => bell(k, NOTE(n + 12) * v.p, 0.06 + i * 0.07, 0.35, 0.3, 0.2));
      for (const n of [84, 88, 91]) tone(k, 'triangle', NOTE(n) * v.p, 0.64, 1.3, 0.3, { send: 0.3, trem: { rate: 11, depth: 0.5 } });
      for (let i = 0; i < 30; i++) coin(k, 0.5 + k.rng() * 1.4, (3600 + k.rng() * 3600) * v.p, 0.22, 0.2, k.rng() * 1.6 - 0.8);
    }),
    S('slot-spin', 'Slot reels', 'Money', 1.6, 1.36, -10, (k, v) => {
      // Reels ticking round, then three stops.
      for (let t = 0; t < 1.0; t += 0.042) { burst(k, t, 0.01, 0.35, { type: 'bandpass', f: 2600 * v.p, q: 2 }, { pan: Math.sin(t * 9) * 0.5 }); }
      [0.92, 1.14, 1.36].forEach((t, i) => { kick(k, t, 0.6, 140 + i * 20); bell(k, NOTE(79 + i * 4) * v.p, t, 0.5, 0.35, 0.15); });
    }),
    S('sold', 'Sold (gavel)', 'Money', 0.95, 0, -6, (k, v) => {
      // Two knocks of the hammer on its block, in a room.
      wood(k, 0, 310 * v.p, 1); kick(k, 0, 0.6, 110);
      wood(k, 0.24, 300 * v.p, 0.85); kick(k, 0.24, 0.45, 105);
    }),
    S('buy-chime', 'Purchase chime', 'Money', 0.9, 0.16, -9, (k, v) => {
      // The two rising notes of a payment going through.
      bell(k, NOTE(83) * v.p, 0, 0.6, 0.5, 0.18);
      bell(k, NOTE(90) * v.p, 0.16, 0.8, 0.9, 0.24);
      tone(k, 'sine', NOTE(90) * 2 * v.p, 0.16, 0.5, 0.1, { send: 0.3 });
    }),
    S('sale-chime', 'Sale made', 'Money', 1.2, 0.3, -9, (k, v) => {
      [76, 81, 88].forEach((n, i) => bell(k, NOTE(n) * v.p, i * 0.15, 0.55 + i * 0.12, 0.7 + i * 0.2, 0.25));
      for (let i = 0; i < 5; i++) tone(k, 'sine', (5200 + k.rng() * 3000) * v.p, 0.36 + k.rng() * 0.4, 0.2, 0.08, { send: 0.4, pan: k.rng() - 0.5 });
    }),
    S('price-drop', 'Price drop', 'Money', 0.85, 0.5, -8, (k, v) => {
      // A number falling: a whistle down, a soft landing, a small bright tick that it has landed.
      k.voice({ type: 'triangle', f: [[0, 1500 * v.p], [0.48, 240 * v.p]], dur: 0.5, a: [[0, 0], [0.03, 0.5], [0.44, 0.4], [0.5, 0]], vib: { rate: 12, depth: 12 } });
      kick(k, 0.5, 0.8, 130); burst(k, 0.5, 0.04, 0.3, { type: 'lowpass', f: 1500 });
      bell(k, NOTE(88) * v.p, 0.54, 0.4, 0.4, 0.2);
    }),
    S('price-up', 'Price climbing', 'Money', 0.8, 0.6, -9, (k, v) => {
      [69, 72, 76, 79, 84].forEach((n, i) => tone(k, 'square', NOTE(n) * v.p, i * 0.12, 0.1, 0.34, { filter: { type: 'lowpass', f: 4500 } }));
      bell(k, NOTE(96) * v.p, 0.6, 0.5, 0.5, 0.25);
    }),
    S('money-count', 'Counting notes', 'Money', 1.1, 0, -10, (k, v) => {
      // A bill counter: paper flicking past, fast and even, then the last note down.
      for (let t = 0; t < 0.95; t += 0.036) burst(k, t, 0.02, 0.5, { type: 'bandpass', f: (2200 + k.rng() * 900) * v.p, q: 0.8 }, { pan: 0.25 * v.side });
      k.voice({ type: 'saw', f: 96, dur: 0.95, filter: { type: 'lowpass', f: 420 }, a: [[0, 0], [0.04, 0.12], [0.9, 0.12], [0.95, 0]] });
      burst(k, 1.0, 0.05, 0.5, { type: 'bandpass', f: 1200, q: 0.7 });
    }),
    S('card-tap', 'Card tap', 'Money', 0.55, 0.14, -10, (k, v) => {
      burst(k, 0, 0.02, 0.4, { type: 'bandpass', f: 1800, q: 1 }); tone(k, 'sine', 240, 0, 0.04, 0.35);
      tone(k, 'sine', NOTE(88) * v.p, 0.14, 0.12, 0.5); tone(k, 'sine', NOTE(93) * v.p, 0.26, 0.24, 0.55, { send: 0.15 });
    }),
    S('checkout-beep', 'Checkout beep', 'Money', 0.2, 0, -11, (k, v) => tone(k, 'square', 2050 * v.p, 0, 0.16, 0.4, { filter: { type: 'bandpass', f: 2050 * v.p, q: 3 } })),

    // ---- Viral -----------------------------------------------------------------------------------
    S('pshew', 'Laser pshew', 'Viral', 0.42, 0, -8, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 4200 * v.p], [0.3, 260 * v.p]], dur: 0.36, filter: { type: 'bandpass', f: [[0, 5200], [0.3, 700]], q: 2.2 }, a: [[0, 0.9], [0.05, 0.75], [0.36, 0]], pan: [[0, -0.5 * v.side], [0.36, 0.5 * v.side]], send: 0.18 });
      k.voice({ type: 'square', f: [[0, 2100 * v.p], [0.3, 130 * v.p]], dur: 0.34, a: [[0, 0.3], [0.34, 0]] });
      burst(k, 0, 0.03, 0.5, { type: 'highpass', f: 5000 });
    }),
    S('whip-whoosh', 'Whip whoosh', 'Viral', 0.26, 0.13, -7, (k, v) => {
      // Gone almost before it is heard, with the crack of the air closing behind it.
      whooshShape(k, v, 0.24, 1100, 7200, 1800, 1);
      burst(k, 0.125, 0.02, 0.7, { type: 'highpass', f: 3800 }, { pan: 0.3 * v.side });
    }),
    S('deep-boom', 'Deep boom (the meme one)', 'Viral', 1.9, 0, -4, (k, v) => {
      // One heavy thud in a very large room: a drum's worth of low end, a clap of air, a long dark tail.
      k.voice({ type: 'sine', f: [[0, 118 * v.p], [0.07, 62 * v.p], [0.5, 46]], dur: 1.3, a: [[0, 1], [0.12, 0.8], [1.25, 0]], drive: 0.7, send: 0.16, room: 'big' });
      k.voice({ type: 'triangle', f: [[0, 236 * v.p], [0.06, 124 * v.p]], dur: 0.2, a: [[0, 0.5], [0.18, 0]], send: 0.2, room: 'big' });
      burst(k, 0, 0.05, 0.9, { type: 'lowpass', f: 2400 }, { send: 0.22, room: 'big' });
    }),
    S('sub-drop', 'Sub drop', 'Viral', 1.6, 0, -4, (k, v) => {
      // The floor going out: a low note that falls and falls, with grit so small speakers still carry it.
      k.voice({ type: 'sine', f: [[0, 150 * v.p], [1.3, 28]], dur: 1.5, a: [[0, 1], [0.2, 1], [1.45, 0]], drive: 0.9 });
      k.voice({ type: 'saw', f: [[0, 300 * v.p], [1.3, 56]], dur: 1.4, filter: { type: 'lowpass', f: [[0, 900], [1.3, 160]] }, a: [[0, 0.35], [1.35, 0]] });
      kick(k, 0, 0.9, 170); burst(k, 0, 0.08, 0.4, { type: 'highpass', f: 3000 }, { send: 0.3 });
    }),
    S('shutter', 'Shutter click', 'Viral', 0.2, 0, -8, (k) => {
      // The mirror goes up, the curtain runs, the mirror comes down.
      click(k, 0, 0.9, 2600); burst(k, 0.004, 0.03, 0.7, { type: 'bandpass', f: 3400, q: 0.8 });
      tone(k, 'sine', 320, 0, 0.03, 0.4);
      burst(k, 0.07, 0.035, 0.5, { type: 'bandpass', f: 2200, q: 0.9 }); click(k, 0.075, 0.6, 1900);
    }),
    S('glitch-zap', 'Glitch zap', 'Viral', 0.3, 0.02, -8, (k, v) => {
      k.voice({ type: 'saw', f: [[0, 90 * v.p], [0.05, 2800 * v.p], [0.12, 140 * v.p], [0.2, 3600 * v.p]], dur: 0.26, a: [[0, 0.7], [0.24, 0.6], [0.26, 0]], drive: 1, trem: { rate: 62, depth: 1, shape: 'square' }, pan: [[0, -0.6], [0.26, 0.6]] });
      for (let i = 0; i < 5; i++) burst(k, 0.02 + i * 0.05, 0.02, 0.6, { type: 'bandpass', f: 1500 + k.rng() * 6000, q: 3 }, { pan: k.rng() * 1.6 - 0.8 });
    }),
    S('keys', 'Keyboard burst', 'Viral', 1.0, 0, -9, (k) => {
      // Someone typing fast: uneven, with the heavier fall of the space bar and the last key hit harder.
      let t = 0;
      for (let i = 0; i < 13 && t < 0.9; i++) { key(k, t, i % 5 === 4 ? 0.8 : 0.55); if (i % 5 === 4) tone(k, 'sine', 130, t, 0.05, 0.4); t += 0.05 + k.rng() * 0.05; }
      key(k, Math.min(0.93, t + 0.04), 0.9);
    }),
    S('ding-bright', 'Notification ding', 'Viral', 0.9, 0, -8, (k, v) => {
      bell(k, NOTE(93) * v.p, 0, 0.9, 1.0, 0.2);
      tone(k, 'sine', NOTE(100) * v.p, 0.004, 0.5, 0.25, { send: 0.25 });
    }),
    S('bubble-pop', 'Bubble pop', 'Viral', 0.14, 0, -8, (k, v) => {
      k.voice({ type: 'sine', f: [[0, 320 * v.p], [0.05, 1150 * v.p]], dur: 0.08, a: [[0, 0], [0.006, 0.95], [0.07, 0]] });
      burst(k, 0.045, 0.02, 0.35, { type: 'bandpass', f: 2800, q: 1 });
    }),
    S('bubbles', 'Bubbles popping up', 'Viral', 0.6, 0, -8, (k, v) => {
      [0, 0.13, 0.25, 0.36].forEach((t, i) => {
        k.voice({ type: 'sine', f: [[0, (300 + i * 90) * v.p], [0.05, (1000 + i * 260) * v.p]], t0: t, dur: 0.08, a: [[0, 0], [0.006, 0.8], [0.07, 0]], pan: (i - 1.5) * 0.3 * v.side });
        burst(k, t + 0.045, 0.016, 0.25, { type: 'bandpass', f: 3000, q: 1 });
      });
    }),
    S('pop-in', 'Pop in', 'Viral', 0.18, 0.03, -8, (k, v) => {
      // Something arriving on screen: a breath of air, a round pop.
      k.voice({ type: 'pink', dur: 0.05, filter: { type: 'bandpass', f: [[0, 900], [0.04, 3200]], q: 1 }, a: [[0, 0], [0.03, 0.5], [0.05, 0]] });
      k.voice({ type: 'sine', f: [[0, 520 * v.p], [0.04, 880 * v.p]], t0: 0.03, dur: 0.1, a: [[0, 0], [0.005, 0.9], [0.1, 0.0001, 'e']] });
      click(k, 0.03, 0.4, 3200);
    }),
    S('riser-dramatic', 'Dramatic riser', 'Viral', 2.6, 2.56, -6, (k, v) => {
      // Air, a rising note and a pulse that quickens, all cut dead at the top.
      k.voice({ type: 'noise', dur: 2.56, filter: { type: 'bandpass', f: [[0, 300], [2.5, 9000 * v.p]], q: 0.9 }, a: [[0, 0], [1.6, 0.4], [2.52, 0.95], [2.56, 0]] });
      k.voice({ type: 'saw', f: [[0, 110 * v.p], [2.5, 880 * v.p]], dur: 2.56, filter: { type: 'lowpass', f: [[0, 500], [2.5, 7000]] }, a: [[0, 0], [1.6, 0.2], [2.52, 0.45], [2.56, 0]], trem: { rate: [[0, 3], [2.5, 24]], depth: 0.9 }, detune: 9 });
      k.voice({ type: 'saw', f: [[0, 110 * v.p], [2.5, 880 * v.p]], dur: 2.56, filter: { type: 'lowpass', f: [[0, 500], [2.5, 7000]] }, a: [[0, 0], [1.6, 0.15], [2.52, 0.35], [2.56, 0]], detune: -11 });
      k.voice({ type: 'sine', f: [[0, 40], [2.5, 96]], dur: 2.56, a: [[0, 0], [2.5, 0.5], [2.56, 0]] });
    }),
    S('whoosh-hit', 'Whoosh into a hit', 'Viral', 1.9, 0.4, -5, (k, v) => {
      whooshShape(k, v, 0.42, 300, 5200, 900, 0.8);
      k.voice({ type: 'sine', f: [[0, 130 * v.p], [0.12, 44]], t0: 0.4, dur: 0.8, a: [[0, 1], [0.1, 0.9], [0.78, 0]], drive: 0.6, send: 0.14, room: 'big' });
      burst(k, 0.4, 0.06, 0.9, { type: 'lowpass', f: 3000 }, { send: 0.2, room: 'big' });
    }),
    S('dun-dun', 'Dun dun', 'Viral', 1.5, 0.5, -6, (k, v) => {
      // The two notes of trouble: low brass and a drum under each.
      [[0, 46], [0.5, 43]].forEach(([t, n]) => {
        for (const d of [-8, 7]) k.voice({ type: 'saw', f: NOTE(n) * v.p, t0: t, dur: 0.7, detune: d, filter: { type: 'lowpass', f: [[0, 2400], [0.6, 500]] }, a: [[0, 0], [0.02, 0.5], [0.3, 0.4], [0.7, 0]], send: 0.3, room: 'big' });
        kick(k, t, 0.9, 110);
      });
    }),
    S('air-horn', 'Air horn', 'Viral', 1.1, 0, -7, (k, v) => {
      // Three blasts: stacked reeds a little out of tune with each other, the pitch sagging as the air runs out.
      [[0, 0.16], [0.2, 0.16], [0.4, 0.62]].forEach(([t, d]) => {
        for (const [n, dt] of [[70, -14], [70, 12], [77, 5], [82, -6]]) k.voice({ type: 'saw', f: [[0, NOTE(n) * v.p * 1.02], [d, NOTE(n) * v.p * 0.97]], t0: t, dur: d, detune: dt, filter: { type: 'bandpass', f: 1500, q: 0.6 }, a: [[0, 0], [0.012, 0.3], [d - 0.03, 0.28], [d, 0]], drive: 0.6 });
      });
    }),
    S('wrong', 'Wrong (buzzer)', 'Viral', 0.6, 0, -8, (k, v) => {
      for (const d of [-10, 9]) k.voice({ type: 'saw', f: 117 * v.p, dur: 0.5, detune: d, filter: { type: 'lowpass', f: 1700 }, a: [[0, 0], [0.01, 0.5], [0.46, 0.5], [0.5, 0]], drive: 0.8 });
      k.voice({ type: 'square', f: 58.5 * v.p, dur: 0.5, a: [[0, 0], [0.01, 0.3], [0.46, 0.3], [0.5, 0]] });
    }),
    S('right', 'Right (ding ding)', 'Viral', 0.9, 0.16, -8, (k, v) => {
      bell(k, NOTE(88) * v.p, 0, 0.7, 0.5, 0.2);
      bell(k, NOTE(93) * v.p, 0.16, 0.9, 0.9, 0.25);
    }),
    S('record-stop', 'Record stop', 'Viral', 0.75, 0, -7, (k, v) => {
      // The music dragged to a halt: a scratch back, then the pitch falling to nothing.
      k.voice({ type: 'noise', dur: 0.12, filter: { type: 'bandpass', f: [[0, 3200], [0.1, 900]], q: 2.5 }, a: [[0, 0.7], [0.12, 0]] });
      k.voice({ type: 'saw', f: [[0, 520 * v.p], [0.6, 26]], t0: 0.1, dur: 0.62, filter: { type: 'lowpass', f: [[0, 3600], [0.6, 180]] }, a: [[0, 0.6], [0.5, 0.45], [0.62, 0]] });
      k.voice({ type: 'sine', f: [[0, 260 * v.p], [0.6, 20]], t0: 0.1, dur: 0.62, a: [[0, 0.45], [0.62, 0]] });
    }),
    S('heart-thump', 'Heartbeat (close)', 'Viral', 0.9, 0, -6, (k, v) => {
      [[0, 0.9], [0.24, 0.7]].forEach(([t, a]) => { k.voice({ type: 'sine', f: [[0, 92 * v.p], [0.1, 42]], t0: t, dur: 0.3, a: [[0, a], [0.05, a], [0.28, 0]], drive: 0.4 }); burst(k, t, 0.03, a * 0.25, { type: 'lowpass', f: 500 }); });
    }),
    S('flash', 'Camera flash', 'Viral', 0.9, 0.03, -9, (k, v) => {
      // The pop of the tube and the thin whine of it charging again.
      burst(k, 0.03, 0.05, 0.9, { type: 'highpass', f: 2500 }, { send: 0.2 }); click(k, 0.03, 0.8, 3400);
      k.voice({ type: 'sine', f: [[0, 2600 * v.p], [0.8, 9000 * v.p]], t0: 0.08, dur: 0.8, a: [[0, 0], [0.1, 0.14], [0.7, 0.1], [0.8, 0]] });
    }),
  ];
}
