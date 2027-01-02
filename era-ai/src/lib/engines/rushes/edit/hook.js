// 6.0: the opening and the shape of a video (schema 1.0.0 sceneBeats; spec section 2).
//   The three-channel hook, in the first 3 s (9:16) or 8 s (16:9): nothing fades in from black, the first word is
//   heard within 100 ms, the hook's words sit in the upper safe band (y 288 to 720 on 1920) from frame 0, and the
//   picture changes for the first time between 1.0 and 2.0 s.
//   The five acts: hook, setup, escalation, payoff (with a breath of 200 to 500 ms before it) and an abrupt end on
//   the call to action (on 9:16 the last frame cuts so the loop back to frame 0 is clean: no fade, no outro).
//   The pattern-interrupt ladder: L1 the camera (a punch-in), L2 a graphic, L3 B-roll, L4 the picture dimmed and
//   blurred behind a figure, L5 a drop in the sound. After an interrupt of level 3 or more the viewer gets 2 to 3 s
//   to take it in (LC4MP's encoding recovery) before the next.
//   Pacing is not a metronome: the gaps between changes follow 1/f (pink) noise round the style's shot length.
export const HOOK = { seconds: { tall: 3, wide: 8 }, onsetMs: 100, bandPx: [288, 720], firstChange: [1.0, 2.0] };
export const BREATH = [0.2, 0.5];
export const RECOVERY = [2, 3];
export const LADDER = { 1: 'camera', 2: 'graphic', 3: 'broll', 4: 'dim', 5: 'sound' };
export const PHASES = ['hook', 'setup', 'escalation', 'payoff', 'cta'];

const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * How much to take off the head of the first scene so the first word is heard within 100 ms (keeping 20 ms of room
 * before it). `words` of the source, the scene plays from `inn` for `len` s at `speed`. Resolves seconds (0: none).
 */
export function onsetTrim(words, inn, len, speed = 1) {
  if (!Array.isArray(words) || !words.length) return 0;
  const end = inn + len * speed;
  const first = words.find((w) => w[1] > inn + 0.01 && w[0] < end);
  if (!first) return 0;
  const at = (Math.max(inn, first[0]) - inn) / speed;
  if (at <= HOOK.onsetMs / 1000) return 0;
  const cut = r3(Math.max(0, at - 0.02));
  return len - cut >= 0.6 ? cut : 0;
}

/** The narrative phase of each moment of a video `total` s long: hook, setup, escalation, payoff, cta. */
export function phaseAt(t, total, { tall = true } = {}) {
  const hookEnd = Math.min(total * 0.25, tall ? HOOK.seconds.tall : HOOK.seconds.wide);
  if (t < hookEnd) return 'hook';
  const rest = (t - hookEnd) / Math.max(0.001, total - hookEnd);
  return rest < 0.25 ? 'setup' : rest < 0.7 ? 'escalation' : rest < 0.92 ? 'payoff' : 'cta';
}

/**
 * Gaps between visual changes that follow 1/f noise round `mean` seconds (Voss-McCartney, 5 rows), held to
 * [lo, hi]. Deterministic for a seed (a number). Resolves `n` gaps.
 */
export function pinkGaps(n, mean, { lo = mean * 0.5, hi = mean * 1.6, seed = 1 } = {}) {
  let s = (seed >>> 0) || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 - 0.5; };
  const rows = new Array(5).fill(0).map(() => rnd());
  const out = [];
  for (let i = 0; i < n; i++) {
    for (let r = 0; r < rows.length; r++) if (i % (1 << r) === 0) rows[r] = rnd();
    const v = rows.reduce((a, b) => a + b, 0) / rows.length; // -0.5..0.5, 1/f
    out.push(r3(Math.min(hi, Math.max(lo, mean * (1 + v * 1.6)))));
  }
  return out;
}

/** The level of a visual event on the interrupt ladder (1 to 5). */
export function ladderLevel(ev) {
  if (!ev) return 0;
  if (ev.kind === 'hush' || ev.kind === 'drop') return 5;
  if (ev.kind === 'dim' || (ev.props && (ev.props.dim > 0 || ev.props.backgroundDimScrimAlpha > 0))) return 4;
  if (ev.kind === 'broll') return 3;
  if (ev.kind === 'zoom' || ev.kind === 'punch' || ev.kind === 'cut') return 1;
  return 2;
}

/**
 * The visual changes of a timeline in order, with their ladder level: cuts, punch-ins, graphics, B-roll, dims and
 * sound drops. [{ t, level, kind, id }] in seconds from the start.
 */
export function changesOf(tl) {
  const out = [];
  let t0 = 0;
  for (const s of (tl && tl.scenes) || []) {
    if (t0 > 0) out.push({ t: r3(t0), level: 1, kind: 'cut', id: s.id });
    for (const z of (s.a && s.a.zooms) || []) out.push({ t: r3(t0 + (z.at || 0)), level: 1, kind: 'zoom', id: s.id });
    for (const b of s.b || []) out.push({ t: r3(t0 + (b.at || 0)), level: 3, kind: 'broll', id: b.id });
    for (const g of s.g || []) if (g && g.kind !== 'caption') out.push({ t: r3(t0 + (g.at || 0)), level: ladderLevel(g), kind: g.kind, id: g.id });
    if (s.hush) out.push({ t: r3(t0), level: 5, kind: 'hush', id: s.id });
    t0 += s.len || 0;
  }
  return out.sort((a, b) => a.t - b.t);
}

/**
 * How the opening and the pacing of a timeline measure against the rules: { firstChange, hookOk, longestStatic,
 * recoveryBreaks: [...], phases }. `maxStatic`: the longest a frame may stand still (the archetype's, 4.5 s).
 */
export function pacingReport(tl, { maxStatic = 4.5 } = {}) {
  const total = ((tl && tl.scenes) || []).reduce((a, s) => a + (s.len || 0), 0);
  const tall = (tl.height || 1920) > (tl.width || 1080) * 1.2;
  const ch = changesOf(tl);
  // (What is there on frame 0, the hook's own words, is the opening state, not a change.)
  const moving = ch.filter((c) => c.t >= 0.1);
  const firstChange = moving.length ? moving[0].t : null;
  const window = tall ? HOOK.firstChange : [0, HOOK.seconds.wide];
  let longestStatic = 0, last = 0;
  for (const c of ch) { longestStatic = Math.max(longestStatic, c.t - last); last = c.t; }
  longestStatic = r3(Math.max(longestStatic, total - last));
  const recoveryBreaks = [];
  for (let i = 0; i + 1 < ch.length; i++) if (ch[i].level >= 3 && ch[i + 1].level >= 2 && ch[i + 1].t - ch[i].t < RECOVERY[0] && ch[i + 1].t > ch[i].t) recoveryBreaks.push({ at: ch[i].t, next: ch[i + 1].t });
  return { total: r3(total), firstChange, hookOk: firstChange != null && firstChange >= window[0] - 0.05 && firstChange <= window[1] + 0.05, longestStatic, staticOk: longestStatic <= maxStatic + 0.05, recoveryBreaks, changes: ch.length };
}
