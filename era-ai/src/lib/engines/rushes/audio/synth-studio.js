// 5.0.1: the studio pack. Sixteen clean sounds for the moves and accents an edit needs most, made to sit under a
// voice: nothing harsh, nothing that clips, each one a few plain voices with smooth starts and ends.
//
//   Transitions and motion   a soft air whoosh, a deep sub whoosh, a page slide, a card slide, a soft camera
//                            shutter, a soft click, and a riser swell of one second and of two
//   Accents and interface    a warm pop, a bubble, a crisp tick, a glass chime, a soft bass thump, a notification
//                            ping, a tension hit and a reveal hit
//
// Made like the rest of the library (oscillators, noise, filters and envelopes rendered on the person's own
// computer): nothing is downloaded and nothing is licensed. How they are kept clean:
//   - every voice starts from silence over at least 2 ms and ends on an exponential tail, so no sound begins or
//     ends on a step (a step is a click);
//   - noise is band-limited before it is heard (no hiss above 12 kHz, no rumble below 40 Hz that a phone
//     cannot play and a limiter would have to fight);
//   - nothing is driven, folded or bit-crushed, and the low sounds are single sines, so there is no distortion
//     to turn harsh when the mix is made louder;
//   - each is brought to the same peak after it is rendered (synth.js finish: 0.7 of full scale, then no louder
//     than -14 LUFS), so none can clip, alone or in a mix.
// Each says how far under the dialogue it goes when a person or an AI asks for it by name (`rel`, in dB: a hit 12
// under, a whoosh 14, a tick 16; edit/styles.js SFX_REL). Placed by the editor's pass, it goes by what it is there for.
// `h` brings the building blocks from synth.js: { S, bell, click, kick, snare, crash, whooshShape }.

export function studioSfx(h) {
  const { S } = h;
  const G = 'Studio';
  // A sound that starts sharply starts four milliseconds in: the first three of every sound are faded up when it
  // is finished (synth.js), and a tick's own start should not be inside that.
  const T0 = 0.004;
  /** A tone that fades in over `att` seconds and dies away exponentially. */
  const tone = (k, f, t0, dur, a, x = {}) => k.voice({ type: 'sine', f, t0, dur, a: [[0, 0], [x.att || 0.003, a], [dur, 0.0001, 'e']], ...x });
  /** Band-limited air: pink noise through a band-pass that moves, with its own level curve. */
  const air = (k, t0, dur, f, a, x = {}) => k.voice({ type: 'pink', t0, dur, filter: { type: 'bandpass', f, q: x.q || 0.9 }, filter2: { type: 'lowpass', f: x.top || 11000 }, a, ...x });

  return [
    // ---- transitions and motion --------------------------------------------------------------------------------
    S('air-whoosh', 'Soft air whoosh', G, 0.62, 0.3, -11, (k, v) => {
      // Air moving past: one breath of filtered noise that opens and closes, a little to one side then the other.
      air(k, 0, 0.62, [[0, 380 * v.p], [0.3, 1500 * v.p], [0.62, 560 * v.p]], [[0, 0], [0.28, 0.85], [0.62, 0.0001, 'e']], { q: 0.9, top: 6000, pan: [[0, -0.4 * v.side], [0.62, 0.4 * v.side]], send: 0.08, room: 'room' });
      air(k, 0.05, 0.5, [[0, 3000], [0.25, 5000 * v.p], [0.5, 3400]], [[0, 0], [0.24, 0.07], [0.5, 0.0001, 'e']], { q: 0.6, top: 9000, pan: [[0, -0.25 * v.side], [0.5, 0.25 * v.side]] });
    }, { rel: -14 }),
    S('sub-whoosh', 'Deep sub whoosh', G, 1.15, 0.56, -10, (k, v) => {
      // The cinematic one: low air with a sub tone that swells under it and falls away. Felt as much as heard.
      air(k, 0, 1.15, [[0, 90], [0.56, 430 * v.p], [1.15, 110]], [[0, 0], [0.52, 0.9], [1.15, 0.0001, 'e']], { q: 0.7, top: 1800, pan: [[0, -0.3 * v.side], [1.15, 0.3 * v.side]], send: 0.16, room: 'big' });
      k.voice({ type: 'sine', f: [[0, 44], [0.56, 68 * v.p], [1.15, 40]], dur: 1.15, a: [[0, 0], [0.5, 0.55], [1.15, 0.0001, 'e']] });
      air(k, 0.2, 0.7, [[0, 900], [0.36, 2600 * v.p], [0.7, 1100]], [[0, 0], [0.34, 0.12], [0.7, 0.0001, 'e']], { q: 0.6 });
    }, { rel: -13 }),
    S('page-slide', 'Page slide', G, 0.26, 0.1, -13, (k, v) => {
      // A sheet of paper drawn across a desk: dry, short, with the faint flutter paper has.
      air(k, 0, 0.26, [[0, 1700], [0.1, 3600 * v.p], [0.26, 2300]], [[0, 0], [0.09, 0.8], [0.26, 0.0001, 'e']], { q: 0.6, top: 9000, trem: { rate: 58, depth: 0.25 }, pan: [[0, -0.3 * v.side], [0.26, 0.3 * v.side]] });
    }, { rel: -15 }),
    S('card-slide', 'Card slide', G, 0.32, 0.26, -12, (k, v) => {
      // A card sliding into place: a short dry slide, and the small soft knock of it arriving.
      air(k, 0, 0.27, [[0, 800], [0.2, 2500 * v.p], [0.27, 1500]], [[0, 0], [0.2, 0.7], [0.27, 0.0001, 'e']], { q: 0.7, top: 8000, pan: [[0, -0.35 * v.side], [0.27, 0.1 * v.side]] });
      tone(k, [[0, 460 * v.p], [0.04, 300 * v.p]], 0.255, 0.06, 0.24, { att: 0.002 });
      tone(k, 150 * v.p, 0.255, 0.07, 0.1, { att: 0.003 });
    }, { rel: -14 }),
    S('shutter-soft', 'Soft shutter', G, 0.14, 0.02, -13, (k, v) => {
      // A quiet camera: the two small movements of a leaf shutter, a twentieth of a second apart, with a little body.
      for (const [t, a] of [[0.015, 0.8], [0.062, 0.55]]) {
        k.voice({ type: 'noise', t0: t, dur: 0.012, filter: { type: 'bandpass', f: 3200 * v.p, q: 1.1 }, filter2: { type: 'lowpass', f: 9000 }, a: [[0, 0], [0.0015, a], [0.012, 0.0001, 'e']] });
        tone(k, 1750 * v.p, t, 0.018, a * 0.3, { att: 0.0015 });
      }
      tone(k, [[0, 210], [0.03, 150]], 0.015, 0.05, 0.1, { att: 0.003 });
    }, { rel: -15 }),
    S('soft-click', 'Soft click', G, 0.06, 0.007, -15, (k, v) => {
      // A button that gives: a muted tick with a touch of tone, nothing sharp.
      k.voice({ type: 'noise', t0: T0, dur: 0.008, filter: { type: 'bandpass', f: 2400 * v.p, q: 1.4 }, filter2: { type: 'lowpass', f: 7000 }, a: [[0, 0], [0.002, 0.7], [0.008, 0.0001, 'e']] });
      tone(k, 1180 * v.p, T0, 0.03, 0.42, { att: 0.002 });
    }, { rel: -16 }),
    ...[['riser-1s', 'Riser swell, 1 s', 1], ['riser-2s', 'Riser swell, 2 s', 2]].map(([id, name, len]) => S(id, name, G, len + 0.06, len, -12, (k, v) => {
      // A swell that arrives exactly on the cut: air that opens as it rises, over a soft chord that grows with it,
      // and a quick let-go so the moment it lands on is clear. No saw, no stutter: it is a breath, not a siren.
      air(k, 0, len + 0.06, [[0, 280], [len, 4600 * v.p], [len + 0.06, 4600 * v.p]], [[0, 0.004], [len - 0.02, 0.8, 'e'], [len + 0.05, 0.0001, 'e']], { q: 1.1, send: 0.14 });
      for (const [m, a] of [[1, 0.2], [1.5, 0.13], [2, 0.09]]) {
        k.voice({ type: 'sine', f: [[0, 196 * m * v.p], [len, 233 * m * v.p]], dur: len + 0.06, a: [[0, 0.003], [len - 0.02, a, 'e'], [len + 0.05, 0.0001, 'e']], pan: m === 1.5 ? 0.3 : m === 2 ? -0.3 : 0, send: 0.1 });
      }
    }, { rel: -14 })),

    // ---- accents and interface ---------------------------------------------------------------------------------
    S('warm-pop', 'Warm pop', G, 0.14, 0.007, -12, (k, v) => {
      // A round pop: a tone that drops fast, with the smallest breath of air on its front.
      tone(k, [[0, 540 * v.p], [0.055, 190 * v.p]], T0, 0.11, 0.85, { att: 0.002 });
      k.voice({ type: 'noise', t0: T0, dur: 0.012, filter: { type: 'bandpass', f: 1500, q: 0.8 }, a: [[0, 0], [0.002, 0.18], [0.012, 0.0001, 'e']] });
    }, { rel: -14 }),
    S('warm-bubble', 'Bubble', G, 0.15, 0.008, -12, (k, v) => {
      // A bubble: the same round tone going up, as it does when one rises and bursts.
      tone(k, [[0, 320 * v.p], [0.07, 980 * v.p]], T0, 0.12, 0.8, { att: 0.003 });
      tone(k, [[0, 640 * v.p], [0.07, 1960 * v.p]], T0, 0.08, 0.12, { att: 0.003 });
    }, { rel: -14 }),
    S('crisp-tick', 'Crisp tick', G, 0.04, 0.005, -15, (k, v) => {
      // The click of something small and precise: a few milliseconds, bright but with no sizzle above it.
      k.voice({ type: 'noise', t0: T0, dur: 0.006, filter: { type: 'bandpass', f: 4200 * v.p, q: 1.6 }, filter2: { type: 'lowpass', f: 10000 }, a: [[0, 0], [0.001, 0.85], [0.006, 0.0001, 'e']] });
      tone(k, 3100 * v.p, T0, 0.014, 0.3, { att: 0.001 });
    }, { rel: -16 }),
    S('glass-chime', 'Glass chime', G, 1.3, 0.008, -13, (k, v) => {
      // A fine glass touched once: a clear note with the two partials glass has, ringing out into a small room.
      const f = 1568 * v.p;
      for (const [m, a, d] of [[1, 0.6, 1.2], [2.76, 0.16, 0.6], [5.4, 0.05, 0.25]]) tone(k, f * m, T0, d, a, { att: 0.004, send: 0.22, pan: m === 1 ? 0 : 0.25 * v.side });
    }, { rel: -14 }),
    S('bass-thump', 'Soft bass thump', G, 0.36, 0.009, -10, (k, v) => {
      // A soft low hit: one sine that falls from a hundred hertz, with a start slow enough not to click and a
      // touch of a higher note so a phone speaker has something to say.
      tone(k, [[0, 112 * v.p], [0.09, 54 * v.p]], T0, 0.32, 0.95, { att: 0.005 });
      tone(k, [[0, 224 * v.p], [0.06, 120 * v.p]], T0, 0.09, 0.16, { att: 0.004 });
    }, { rel: -12 }),
    S('ping', 'Notification ping', G, 0.62, 0.008, -13, (k, v) => {
      // A message arriving: one clean note and its octave, short, with a little room on it.
      tone(k, 1175 * v.p, T0, 0.5, 0.55, { att: 0.003, send: 0.16, room: 'room' });
      tone(k, 2350 * v.p, T0, 0.22, 0.14, { att: 0.003, send: 0.16, room: 'room' });
    }, { rel: -14 }),
    S('tension-hit', 'Tension hit', G, 1.6, 0.014, -10, (k, v) => {
      // The held breath before something: a low note with the one above it that does not quite agree, a dark
      // burst of air, and a long room.
      tone(k, 62 * v.p, T0, 1.4, 0.8, { att: 0.008, send: 0.2, room: 'big' });
      tone(k, 92.5 * v.p, T0, 1.1, 0.3, { att: 0.012, send: 0.2, room: 'big' });
      air(k, T0, 0.5, [[0, 700], [0.5, 260]], [[0, 0], [0.01, 0.4], [0.5, 0.0001, 'e']], { q: 0.6, top: 1600, send: 0.3, room: 'big' });
    }, { rel: -12 }),
    S('reveal-hit', 'Reveal hit', G, 1.5, 0.014, -10, (k, v) => {
      // The moment something is shown: a soft low hit under a bright open chord, with air that lifts off it.
      tone(k, [[0, 96 * v.p], [0.08, 55 * v.p]], T0, 0.5, 0.55, { att: 0.006 });
      for (const [f, a, p] of [[1046.5, 0.34, -0.3], [1318.5, 0.26, 0.3], [1568, 0.22, 0]]) tone(k, f * v.p, T0 + 0.004, 1.2, a, { att: 0.006, send: 0.26, pan: p });
      air(k, T0, 0.45, [[0, 5200], [0.45, 7400]], [[0, 0], [0.012, 0.2], [0.45, 0.0001, 'e']], { q: 0.5, top: 12000, send: 0.2 });
    }, { rel: -12 }),
  ];
}

/** The ids of the studio pack, in the order of the Sounds panel. */
export const STUDIO_IDS = ['air-whoosh', 'sub-whoosh', 'page-slide', 'card-slide', 'shutter-soft', 'soft-click', 'riser-1s', 'riser-2s', 'warm-pop', 'warm-bubble', 'crisp-tick', 'glass-chime', 'bass-thump', 'ping', 'tension-hit', 'reveal-hit'];

/**
 * What kind of sound each of the pack is, in the groups the rest of the library has: the editor's rules about
 * whooshes and risers (all of one is kept clear of other sounds) and about what a sound may be used for go by this.
 */
export const STUDIO_AS = {
  'air-whoosh': 'Transitions', 'sub-whoosh': 'Transitions', 'page-slide': 'Transitions', 'card-slide': 'Transitions', 'riser-1s': 'Build-ups', 'riser-2s': 'Build-ups',
  'shutter-soft': 'Clicks and pops', 'soft-click': 'Clicks and pops', 'warm-pop': 'Clicks and pops', 'warm-bubble': 'Clicks and pops', 'crisp-tick': 'Clicks and pops',
  'glass-chime': 'Bells', ping: 'Bells', 'bass-thump': 'Impacts', 'reveal-hit': 'Impacts', 'tension-hit': 'Tension',
};
/** The group a sound behaves as: its own, or for one of the studio pack the group of its kind. */
export const kindOfSound = (d) => (d ? STUDIO_AS[d.id] || d.group : '');
