// The sounds the 4.4 styles asked for and the library did not have: a rubber stamp and a typewriter key for the
// archival dossier, a suspense sting for true crime and cliffhangers, a map pin for map essays, a data chirp for
// markets, a HUD beep and a lock-on scan for cyberpunk, a comic "pow", vinyl crackle for lo-fi, a sizzle and a
// knife chop for the kitchen, a metal clank and a bass pulse for workouts and hardware, a mic bump for street
// interviews. (A drum roll, a ticking clock, a buzzer, a record scratch and keyboard typing were already in the
// library, so the styles use those.) Made like the rest of the library
// (oscillators, noise, filters and envelopes rendered on the spot): nothing is downloaded or licensed, and each
// has variants in pitch and side so the seed has more to draw from.
// `h` brings the building blocks from synth.js: { S, bell, click, kick, snare, crash, whooshShape }.

export function styleSfx(h) {
  const { S, click, kick } = h;
  const tone = (k, type, f, t0, dur, a, x = {}) => k.voice({ type, f, t0, dur, a: [[0, 0], [Math.min(0.006, dur / 4), a], [dur, 0.0001, 'e']], ...x });
  const burst = (k, t0, dur, a, filter, x = {}) => k.voice({ type: 'noise', t0, dur, filter, a: [[0, a], [dur, 0.0001, 'e']], ...x });

  return [
    // ---- the archival dossier ---------------------------------------------------------------------
    S('stamp', 'Rubber stamp', 'Everyday objects', 0.36, 0, -9, (k, v) => {
      // A stamp brought down on paper on a desk: a dull wooden knock, the slap of rubber, a papery breath.
      tone(k, 'sine', 120 * v.p, 0, 0.18, 0.7, { f: [[0, 160 * v.p], [0.12, 90 * v.p]] });
      burst(k, 0, 0.03, 0.8, { type: 'bandpass', f: 900 * v.p, q: 1.2 });
      burst(k, 0.01, 0.16, 0.25, { type: 'bandpass', f: 2400, q: 0.6 });
    }),
    S('typewriter-key', 'Typewriter key', 'Everyday objects', 0.22, 0, -11, (k, v) => {
      // A typebar striking the platen: a sharp metallic click with a dull thud under it, then the carriage tick.
      burst(k, 0, 0.012, 0.95, { type: 'bandpass', f: 3400 * v.p, q: 2.2 });
      tone(k, 'square', 210 * v.p, 0, 0.03, 0.22, { filter: { type: 'lowpass', f: 700 } });
      click(k, 0.07, 0.3, 4200 * v.p);
    }),
    // ---- true crime and cliffhangers ------------------------------------------------------------------
    S('suspense-sting', 'Suspense sting', 'Tension', 1.6, 0, -12, (k, v) => {
      // A low cluster of bowed tones that slowly opens, with a high harmonic floating above: something is wrong.
      for (const [f, a] of [[55, 0.3], [58.3, 0.24], [82.4, 0.18]]) k.voice({ type: 'saw', f: f * v.p, dur: 1.6, filter: { type: 'lowpass', f: [[0, 300], [1.4, 1400]] }, a: [[0, 0], [0.5, a], [1.6, 0]], send: 0.3 });
      k.voice({ type: 'sine', f: 1661 * v.p, dur: 1.4, t0: 0.2, a: [[0, 0], [0.8, 0.06], [1.4, 0]], trem: { rate: 6, depth: 0.4 }, send: 0.5 });
    }),
    // ---- maps and places ---------------------------------------------------------------------------------
    S('map-pin', 'Map pin', 'Interface', 0.45, 0, -12, (k, v) => {
      // A pin dropped on a map: a short falling whistle into a soft wooden plock.
      tone(k, 'sine', 1400 * v.p, 0, 0.16, 0.18, { f: [[0, 2200 * v.p], [0.16, 900 * v.p]] });
      tone(k, 'sine', 520 * v.p, 0.16, 0.22, 0.5, { send: 0.2 });
      burst(k, 0.16, 0.02, 0.4, { type: 'bandpass', f: 1600, q: 1.5 });
    }),
    // ---- screens, markets and hardware -------------------------------------------------------------------
    S('data-chirp', 'Data chirp', 'Tech', 0.3, 0, -13, (k, v) => {
      // A number updating: two quick rising digital blips.
      tone(k, 'square', 1320 * v.p, 0, 0.05, 0.16, { filter: { type: 'lowpass', f: 5000 } });
      tone(k, 'square', 1980 * v.p, 0.07, 0.07, 0.16, { filter: { type: 'lowpass', f: 5000 } });
    }),
    S('clank', 'Metal clank', 'Everyday objects', 0.6, 0, -10, (k, v) => {
      // Steel set down on steel: a hard strike with an inharmonic ring.
      burst(k, 0, 0.02, 0.9, { type: 'highpass', f: 1800 });
      for (const [r, a] of [[1, 0.28], [2.76, 0.16], [5.4, 0.08]]) tone(k, 'sine', 380 * r * v.p, 0, 0.5, a, { send: 0.15 });
      kick(k, 0, 0.35, 110);
    }),
    // ---- cyberpunk -----------------------------------------------------------------------------------------
    S('hud-beep', 'HUD beep', 'Interface', 0.25, 0, -13, (k, v) => {
      // A display confirming something: a bright sine blip and its echo a fifth up.
      tone(k, 'sine', 1760 * v.p, 0, 0.08, 0.3);
      tone(k, 'sine', 2637 * v.p, 0.09, 0.1, 0.18, { send: 0.3 });
    }),
    S('hud-scan', 'HUD scan', 'Tech', 0.8, 0.66, -13, (k, v) => {
      // A scanner sweeping across: a filtered tone rising with a fine pulse, then a lock-on blip.
      k.voice({ type: 'saw', f: [[0, 220 * v.p], [0.6, 880 * v.p]], dur: 0.65, filter: { type: 'bandpass', f: [[0, 600], [0.6, 3000]], q: 4 }, a: [[0, 0], [0.1, 0.18], [0.6, 0.12], [0.65, 0]], trem: { rate: 24, depth: 0.7 } });
      tone(k, 'sine', 1760 * v.p, 0.66, 0.1, 0.25);
    }),
    // ---- comics ----------------------------------------------------------------------------------------------
    S('comic-pow', 'Comic pow', 'Comedy', 0.5, 0, -8, (k, v) => {
      // A cartoon punch: a hit with a springy pitch drop and a burst of crunch.
      kick(k, 0, 0.9, 180);
      tone(k, 'square', 300 * v.p, 0, 0.25, 0.25, { f: [[0, 520 * v.p], [0.25, 120 * v.p]], filter: { type: 'lowpass', f: 2600 } });
      burst(k, 0, 0.12, 0.6, { type: 'bandpass', f: 1200, q: 0.7 });
    }),
    // ---- lo-fi -------------------------------------------------------------------------------------------------
    S('vinyl-crackle', 'Vinyl crackle', 'Everyday objects', 0.9, 0, -15, (k, v) => {
      // The surface of a record: soft hiss with scattered pops.
      k.voice({ type: 'pink', dur: 0.9, filter: { type: 'bandpass', f: 3000, q: 0.5 }, a: [[0, 0], [0.1, 0.05], [0.8, 0.05], [0.9, 0]] });
      for (let i = 0; i < 9; i++) burst(k, k.rng() * 0.85, 0.004, 0.2 + k.rng() * 0.4, { type: 'highpass', f: 2500 }, { pan: (k.rng() - 0.5) * 0.6 });
    }),
    // ---- the kitchen -------------------------------------------------------------------------------------------
    S('sizzle', 'Pan sizzle', 'Everyday objects', 1.1, 0, -14, (k, v) => {
      // Something laid in a hot pan: a hiss that flares and settles, crackling.
      k.voice({ type: 'noise', dur: 1.1, filter: { type: 'highpass', f: 3200 * v.p }, a: [[0, 0], [0.05, 0.35], [0.4, 0.2], [1.1, 0]] });
      for (let i = 0; i < 14; i++) burst(k, k.rng() * 1, 0.005, 0.15 + k.rng() * 0.25, { type: 'highpass', f: 4500 });
    }),
    S('chop', 'Knife chop', 'Everyday objects', 0.25, 0, -11, (k, v) => {
      // A knife through a vegetable onto a board: a short crisp crunch and a wooden knock.
      burst(k, 0, 0.03, 0.7, { type: 'bandpass', f: 3200 * v.p, q: 1 });
      tone(k, 'sine', 180 * v.p, 0.02, 0.08, 0.5, { f: [[0, 220 * v.p], [0.08, 120 * v.p]] });
    }),
    // ---- workouts ------------------------------------------------------------------------------------------------
    S('bass-pulse', 'Bass pulse', 'Impacts', 0.5, 0, -9, (k, v) => {
      // One beat of a club bass: a sub kick with a short saw growl on top.
      kick(k, 0, 1, 70);
      tone(k, 'saw', 55 * v.p, 0, 0.3, 0.25, { filter: { type: 'lowpass', f: [[0, 900], [0.3, 200]] } });
    }),
    // ---- street interviews -----------------------------------------------------------------------------------------
    S('mic-pop', 'Mic bump', 'Everyday objects', 0.3, 0, -12, (k, v) => {
      // A hand microphone bumped: a soft low thud and a little handling noise.
      tone(k, 'sine', 90 * v.p, 0, 0.12, 0.6, { f: [[0, 120 * v.p], [0.12, 70 * v.p]] });
      burst(k, 0, 0.08, 0.2, { type: 'lowpass', f: 900 });
    }),
  ];
}
