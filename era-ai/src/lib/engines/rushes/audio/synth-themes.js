// The sounds the 4.3 editing themes asked for and the library did not have: paper for the video essay, a sting
// and ticker ticks for the newsroom, a projector gate and a wobbling tape for retro film, glass for product
// launches and luxury, soft air and swells for calm videos, a dirty hit for acid pop, a UI swipe. Made like the
// rest of the library (oscillators, noise, filters and envelopes rendered on the spot): nothing is downloaded or
// licensed, and each has variants in pitch and side so the seed has more to draw from.
// `h` brings the building blocks from synth.js: { S, bell, click, kick, snare, crash, whooshShape }.

export function themeSfx(h) {
  const { S, bell, click, kick, whooshShape } = h;
  const tone = (k, type, f, t0, dur, a, x = {}) => k.voice({ type, f, t0, dur, a: [[0, 0], [Math.min(0.006, dur / 4), a], [dur, 0.0001, 'e']], ...x });
  const burst = (k, t0, dur, a, filter, x = {}) => k.voice({ type: 'noise', t0, dur, filter, a: [[0, a], [dur, 0.0001, 'e']], ...x });
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

  return [
    // ---- the video essay: paper -------------------------------------------------------------------
    S('paper-slide', 'Paper slide', 'Transitions', 0.38, 0.22, -13, (k, v) => {
      // A sheet pushed across another: soft, dry, rising then falling, with the catch of its edge at the end.
      k.voice({ type: 'pink', dur: 0.34, filter: { type: 'bandpass', f: [[0, 1400], [0.2, 3600 * v.p], [0.34, 2000]], q: 0.6 }, a: [[0, 0], [0.18, 0.6], [0.34, 0]], pan: [[0, -0.3 * v.side], [0.34, 0.3 * v.side]] });
      burst(k, 0.3, 0.05, 0.35, { type: 'highpass', f: 2800 });
    }),
    S('paper-snap', 'Paper snap', 'Clicks and pops', 0.14, 0, -12, (k, v) => {
      // A card set down on a table: a dry tick and a short papery breath.
      burst(k, 0, 0.018, 0.9, { type: 'bandpass', f: 2600 * v.p, q: 0.9 });
      burst(k, 0.008, 0.09, 0.3, { type: 'bandpass', f: 1500, q: 0.5 });
      tone(k, 'sine', 160 * v.p, 0, 0.05, 0.25);
    }),
    // ---- the newsroom -----------------------------------------------------------------------------
    S('news-sting', 'News sting', 'Bells', 0.9, 0, -9, (k, v) => {
      // Three short brass-like stabs that fall a fifth and land, with a timpani under the last.
      const notes = [74, 71, 67];
      notes.forEach((n, i) => {
        const t0 = i * 0.11;
        tone(k, 'saw', NOTE(n) * v.p, t0, i === 2 ? 0.6 : 0.12, 0.32, { filter: { type: 'lowpass', f: 2600 }, send: 0.2 });
        tone(k, 'square', NOTE(n - 12) * v.p, t0, i === 2 ? 0.5 : 0.1, 0.16, { filter: { type: 'lowpass', f: 1400 } });
      });
      kick(k, 0.22, 0.6, 90);
    }),
    S('ticker-tick', 'Ticker ticks', 'Tech', 0.36, 0, -13, (k, v) => {
      // A row of letters flipping past: quick clicks that slow a little.
      for (let i = 0; i < 6; i++) click(k, i * (0.04 + i * 0.008), 0.55 - i * 0.05, (2600 + k.rng() * 900) * v.p);
    }),
    // ---- retro film -------------------------------------------------------------------------------
    S('film-click', 'Projector click', 'Tech', 0.4, 0, -12, (k, v) => {
      // The gate of a projector: a hard mechanical click, then the clatter of the claw.
      burst(k, 0, 0.02, 0.9, { type: 'bandpass', f: 1800 * v.p, q: 1.6 });
      tone(k, 'square', 110 * v.p, 0, 0.04, 0.2, { filter: { type: 'lowpass', f: 900 } });
      for (let i = 1; i < 6; i++) burst(k, i * 0.055, 0.012, 0.28, { type: 'bandpass', f: 2400, q: 2 });
    }),
    S('tape-wow', 'Tape wow', 'Transitions', 0.7, 0.1, -12, (k, v) => {
      // A cassette whose motor falters: a held chord sags in pitch and wobbles, then catches.
      const sag = [[0, 1], [0.2, 0.86], [0.4, 0.93], [0.6, 0.8], [0.7, 0.8]];
      for (const n of [60, 64, 67]) k.voice({ type: 'triangle', f: sag.map(([t, m]) => [t, NOTE(n) * v.p * m]), dur: 0.7, filter: { type: 'lowpass', f: 2200 }, a: [[0, 0], [0.04, 0.22], [0.6, 0.18], [0.7, 0]] });
      k.voice({ type: 'noise', dur: 0.7, filter: { type: 'bandpass', f: 4200, q: 0.7 }, a: [[0, 0.08], [0.7, 0]], trem: { rate: 9, depth: 0.6 } });
    }),
    // ---- product launches and luxury: glass ----------------------------------------------------------
    S('glass-tap', 'Glass tap', 'Interface', 0.5, 0, -12, (k, v) => {
      // A fingertip on a glass panel: a bright, slightly inharmonic ping with a short tail.
      tone(k, 'sine', 2093 * v.p, 0, 0.45, 0.4, { send: 0.3 });
      tone(k, 'sine', 2093 * 2.76 * v.p, 0, 0.2, 0.15, { send: 0.3 });
      burst(k, 0, 0.006, 0.4, { type: 'highpass', f: 7000 });
    }),
    S('pop-glass', 'Glass pop', 'Clicks and pops', 0.22, 0.01, -11, (k, v) => {
      // A pop with a glassy ring: a round pop and a high partial.
      k.voice({ type: 'sine', f: [[0, 900 * v.p], [0.03, 320 * v.p]], dur: 0.08, a: [[0, 0.8], [0.08, 0]] });
      tone(k, 'sine', 3136 * v.p, 0.01, 0.2, 0.14, { send: 0.25 });
    }),
    // ---- calm and luxury: air ---------------------------------------------------------------------
    S('soft-swell', 'Soft swell', 'Build-ups', 1.4, 1.05, -14, (k, v) => {
      // A slow breath of air and a soft fifth that grows and stops just before the moment.
      k.voice({ type: 'pink', dur: 1.4, filter: { type: 'lowpass', f: [[0, 600], [1.3, 3200 * v.p]] }, a: [[0, 0], [1.25, 0.35], [1.4, 0]], send: 0.35 });
      for (const n of [57, 64]) k.voice({ type: 'sine', f: NOTE(n) * v.p, dur: 1.4, a: [[0, 0], [1.25, 0.12], [1.4, 0]], send: 0.4 });
    }),
    S('whoosh-soft', 'Soft whoosh', 'Transitions', 0.5, 0.25, -14, (k, v) => whooshShape(k, v, 0.5, 300, 1800, 400, 0.45)),
    // ---- acid pop ---------------------------------------------------------------------------------
    S('hit-acid', 'Acid hit', 'Impacts', 0.5, 0, -8, (k, v) => {
      // A kick and a squared, filtered stab with grit: louder in the middle than a clean hit.
      kick(k, 0, 0.95, 60);
      k.voice({ type: 'square', f: [[0, 220 * v.p], [0.2, 110 * v.p]], dur: 0.3, filter: { type: 'lowpass', f: [[0, 4000], [0.25, 600]], q: 6 }, a: [[0, 0.5], [0.3, 0]] });
      burst(k, 0, 0.12, 0.5, { type: 'bandpass', f: 1800, q: 0.6 });
    }),
    // ---- an interface swipe -----------------------------------------------------------------------
    S('swipe-ui', 'UI swipe', 'Interface', 0.26, 0.14, -13, (k, v) => {
      // A finger flicking a card across a screen: a quick airy sweep and a soft landing tick.
      k.voice({ type: 'noise', dur: 0.2, filter: { type: 'bandpass', f: [[0, 1800], [0.16, 6200 * v.p]], q: 0.9 }, a: [[0, 0], [0.12, 0.5], [0.2, 0]], pan: [[0, -0.4 * v.side], [0.2, 0.4 * v.side]] });
      click(k, 0.18, 0.3, 3200 * v.p);
    }),
  ];
}
