// 5.0.1: the camera keeps calm. One file with no imports, read by the engine (how a zoom is drawn), by the
// editor's pass (how many zooms a cut may have and where), by the Director (what was asked for in words) and by
// the tests. What it holds is the whole rule:
//
//   SHAKE   Nothing shakes unless it was asked for in so many words ("impact shake", "earthquake", "shake on the
//           bass hit"). Then it is a micro-shake: at most 3 pixels (of a frame 1080 wide) for at most 180 ms,
//           dying away exponentially. A style's hand-held camera holds steady; a template's jolt is the same
//           micro-shake or nothing.
//   ZOOMS   A zoom Rushes or an AI chose is at least 7 seconds after the one before it (6 to 8 was asked for),
//           never on two cuts running, and all of them together are at most a fifth of the cuts. It is a punch
//           from 100 to at most 112 % that eases out, or a slow drift from 100 to at most 106 % that eases in
//           and out. Nothing snaps in two frames any more. A zoom a person made by hand, or asked for at a time
//           ("zoom punch on 0:22"), is theirs: it stays, eased the same way, and the automatic ones keep clear.
//   CUTS    No style uses a flash, a glitch or a slice by itself: where its list has one, the calm transition
//           beside it is used, unless the words asked for that effect by name.
//
// 5.0.0 did the opposite by default: a punch-in whenever a shot held for longer than the style's pace (every
// two to four seconds), snap zooms on every stressed word, and an endless hand-held wobble in several styles.

export const CALM = {
  /** Seconds between the end of one zoom and the start of the next. */
  cooldown: 7,
  /** Zooms are at most this share of the cuts (and always at least one may be there). */
  share: 0.2,
  /** The most a punch-in Rushes or an AI chose zooms in. */
  punch: 1.12,
  /** The most a slow drift zooms in. */
  drift: 1.06,
  /** A shake that was asked for: pixels of a frame 1080 wide, and milliseconds. */
  shakePx: 3,
  shakeMs: 180,
  /** Seconds between two shakes that were asked for by a general wish (one asked for at a time is always given). */
  shakeGap: 4,
  /** The shortest a zoom can be and still ease in and out, in seconds; and the longest one Rushes places itself. */
  minLen: 1.2,
  maxLen: 4,
  /** Rushes' own zooms sit on a grid: one stretch of the video for each, never shorter than this many seconds. */
  grid: 14,
  /**
   * 5.1: the fewest cuts from one zoomed cut to the next (3: two plain cuts lie between them). Zoom, plain, zoom,
   * plain across four cuts is the tight-wide-tight-wide pattern that reads as a tic; it cannot happen.
   */
  apart: 3,
  /**
   * 5.1: the most a picture is enlarged past the size it is fitted at, everything Rushes does to it together
   * (the crop that brings a face to its place, a zoom, a push), when the file has no pixels to spare. Past this
   * a 1080p picture goes soft. A file with more pixels than the frame may go further (upscaleCap below).
   */
  maxUp: 1.15,
};

/**
 * 5.1: the most a clip may be enlarged past its fitted size by anything automatic. `base` is how many frame pixels
 * one pixel of the file already covers when the picture is fitted (1 for a file the size of the frame, 0.5 for one
 * twice as large). A file with nothing to spare gets CALM.maxUp; one with pixels to spare may use them, to 1.5.
 */
export function upscaleCap(base) {
  const b = Number(base) > 0 ? Number(base) : 1;
  return Math.round((b >= 1 ? CALM.maxUp : Math.min(1.5, CALM.maxUp / b)) * 1000) / 1000;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r3 = (v) => Math.round(v * 1000) / 1000;
/** A number from 0 up to 1 for a string: the same string always gives the same number. (This file imports nothing.) */
function unit(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** The camera rule in one sentence, for a brief an AI reads (the app holds every edit to it whatever the AI writes). */
export const CAMERA_RULE = `No camera shake and no wobble; at most one zoom every ${CALM.cooldown} seconds, never on two cuts running, each eased in and out (a punch to at most ${Math.round((CALM.punch - 1) * 100)} %, or a slow drift to at most ${Math.round((CALM.drift - 1) * 100)} %), never snapped`;

/** Slow at both ends (a cubic): the curve of a drift and of a zoom letting go. */
export const easeInOutCubic = (x) => { const t = clamp(x, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
/** Arrives and settles (a cubic): the curve of a punch-in. Never overshoots. */
export const easeOutCubic = (x) => { const t = clamp(x, 0, 1); return 1 - Math.pow(1 - t, 3); };

/**
 * How far in a zoom is at `t` seconds of its clip, from 0 (not at all) to 1 (all the way): `z` = { at, len, ease? }.
 * A punch rises over about a third of a second and eases out, holds, and lets go slowly (up to 0.8 s, eased at
 * both ends); a drift (`ease: 'drift'`) rises through most of its length and lets go over up to 1.2 s. `snap` is
 * no longer read: nothing is there in two frames. A zoom too short to do all of that is smaller, never faster.
 *   held   the zoom runs to the cut (the engine says so): then it does not let go at all, it is still in when the
 *          picture changes, the way an editor leaves a push-in. A drift then takes its whole length to arrive.
 */
export function zoomEnvelope(z, t, held = false) {
  const zs = Number(z.at) || 0, len = Math.max(0.05, Number(z.len) || 1), ze = zs + len;
  if (t <= zs || (!held && t >= ze)) return 0;
  if (z.ease === 'drift') {
    if (held) return easeInOutCubic((t - zs) / len);
    const out = clamp(len * 0.3, 0.5, 1.2);
    return Math.min(easeInOutCubic((t - zs) / Math.max(0.2, len - out)), 1 - easeInOutCubic((t - (ze - out)) / out));
  }
  const rin = clamp(len * 0.3, 0.2, 0.42);
  if (held) return easeOutCubic((t - zs) / rin);
  const rout = clamp(len * 0.35, 0.3, 0.8);
  return Math.min(easeOutCubic((t - zs) / rin), 1 - easeInOutCubic((t - (ze - rout)) / rout));
}

/** A zoom that ends within this many seconds of the end of its clip runs to the cut: it is held, not let go. */
export const HOLD_TO_CUT = 0.3;

/**
 * An impact shake at `dt` seconds after it began: { x, y } in pixels of a frame 1080 wide. `px` is how hard it
 * was asked for (never more than CALM.shakePx is given); after CALM.shakeMs it is nothing. A damped sine, the
 * same every time (no random jolt per frame, which is what read as jitter), so a frame drawn twice is the same.
 */
export function shakeAt(dt, px = CALM.shakePx, phase = 0) {
  const T = CALM.shakeMs / 1000;
  if (!(dt >= 0) || dt >= T) return { x: 0, y: 0, a: 0 };
  const amp = clamp(Number(px) || CALM.shakePx, 0, CALM.shakePx) * Math.exp(-dt / (T / 4)) * (1 - dt / T);
  const w = dt * Math.PI * 2 * 16;
  // `a`: how far it can reach at this moment (the picture is drawn that much larger, so no edge shows).
  return { x: r3(amp * Math.sin(w + phase)), y: r3(amp * 0.6 * Math.sin(w * 1.3 + phase + 1.1)), a: r3(amp) };
}

// ---- what the words asked for --------------------------------------------------------------------------------

// A mention of an effect asks for it, or asks for none of it, or complains of it. Which is read from the clause
// the mention is in. A clause ends at a full stop, a new line, a semicolon or a colon, at "but", "then", "instead"
// and "however", and at a comma or an "and" that begins a new request ("don't cut the intro, add an impact shake").
const CLAUSE = /[.!?\n;:]|\b(?:but|then|instead|however|though)\b|,\s*(?:and\s+)?(?:add|put|give|use|make|do|i\s+want|i\s+need|i'd\s+like|i\s+would\s+like|please|just|only|keep)\b|\band\s+(?:add|put|give|use|make)\b/gi;
// Words that, before the mention and in its clause, mean it is not wanted: "no camera shake", "less shake", "why
// is it shaking", "fix the shake", "too much shake".
const NEG = /\b(?:no|not|none|without|remov(?:e|es|ed|ing)|stop|less|fewer|zero|kill|never|avoid|don'?t|doesn'?t|do not|get rid of|too|why|hate|fix|reduce|lower|tone down|stabili[sz]e|turn off|take out|take away|lose the|drop the|cut the)\b/i;
// And right after it: "the shake is too much", "turn the shake off", "take the glitch out".
const AFTER = /^\s*(?:(?:is|are|was|were|looks?|feels?|seems?)\s+)?(?:(?:way|far|much|a bit|a little)\s+)?(?:too|off|out|gone)\b/i;

/** Whether the mention of an effect at [index, end) of `t` asks for it (true), or asks for none or complains (false). */
function asksAt(t, index, end) {
  let before = t.slice(Math.max(0, index - 72), index);
  let cut = 0;
  CLAUSE.lastIndex = 0;
  for (let m = CLAUSE.exec(before); m; m = CLAUSE.exec(before)) cut = m.index + (m[0][0] === ',' ? 1 : m[0].length);
  before = before.slice(cut);
  if (NEG.test(before)) return false;
  return !AFTER.test(t.slice(end, end + 28));
}

/**
 * What all the mentions of an effect in `t` come to. The last one decides: words are read in the order they were
 * written (the brief, then what was said to the Director, then the notes), so "remove the shake" after "impact
 * shake on the hits" means none. No mention at all is no.
 */
function asksFor(t, re, skip = null) {
  let last = false;
  re.lastIndex = 0;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    if (skip && skip(t, m)) continue;
    last = asksAt(t, m.index, m.index + m[0].length);
  }
  return last;
}

// The words of a shake. An "impact shake", an "earthquake" and a "bass hit" are the three that were named for it;
// a camera or a screen that is asked to shake is the same wish. "Shaky" is not here: it is nearly always a complaint.
const SHAKE = /\b(?:impact[- ]shake|camera[- ]shake|screen[- ]shake|shak(?:e|es|ing)|earth ?quake|quake|bass[- ]hits?)\b/gi;
// A shake that is something else: a milkshake, a handshake, shaking things up.
const NOT_A_SHAKE = /(?:protein|milk|chocolate|vanilla|strawberry|banana|hand)\s+$/i;
const SHAKE_IDIOM = /^\s+(?:things|it up|hands|up)\b/i;
const otherShake = (t, m) => /^shak/i.test(m[0]) && (NOT_A_SHAKE.test(t.slice(Math.max(0, m.index - 12), m.index)) || SHAKE_IDIOM.test(t.slice(m.index + m[0].length, m.index + m[0].length + 12)));

/**
 * True when the words ask for a shake ("impact shake at 0:10", "earthquake on the bass hit", "a bass hit on the
 * drop") and the last they say of it is not that they want none ("no camera shake", "the shake is too much").
 */
export function wantsShake(text) {
  return asksFor(String(text || ''), SHAKE, otherShake);
}

/** The jittery transitions and the calm one used in their place when nobody asked for the effect. */
export const JITTERY = { flash: 'fade', glitch: 'zoom-blur', slice: 'slide-blur' };
const EFFECT_WORDS = { flash: /\b(?:flash(?:es|ing)?|strobe)\b/gi, glitch: /\bglitch(?:es|y|ing)?\b/gi, slice: /\b(?:glitch slice|slice transition)\b/gi };

/** Which of the jittery transitions the words ask for by name: ['glitch', 'flash'] or []. The last mention of each decides. */
export function wantsEffects(text) {
  const t = String(text || '');
  const out = [];
  for (const [name, re] of Object.entries(EFFECT_WORDS)) if (asksFor(t, re)) out.push(name);
  if (out.includes('glitch') && !out.includes('slice')) out.push('slice');
  return out;
}

// 5.1: moves of the frame that shift it sideways or up and down, or keep it moving for as long as a shot lasts.
// None is ever a default: a style's or a template's picture holds still (or pushes in slowly, which moves nothing
// across the frame). Each is there only when the person's own words ask for it by name, or they chose it for a clip.
const MOVE_WORDS = {
  pan: /\b(?:pan(?:s|ned|ning)?|ken burns)\b/gi,
  drift: /\bdrift(?:s|ed|ing)?\b/gi,
  float: /\b(?:float(?:s|ed|ing)?|bob(?:s|bed|bing)?|sway(?:s|ed|ing)?|hover(?:s|ed|ing)?)\b/gi,
  handheld: /\bhand[- ]?held\b/gi,
};
/** Which of those moves the words ask for by name: ['pan', 'float'] or []. The last mention of each decides. */
export function wantsMoves(text) {
  const t = String(text || '');
  return Object.entries(MOVE_WORDS).filter(([, re]) => asksFor(t, re)).map(([name]) => name);
}
/** The family of a clip motion that shifts or keeps moving ('pan', 'drift', 'float', 'handheld'), or '' for one that does not. */
export function moveFamily(motion) {
  const m = String(motion || '');
  return /^pan-/.test(m) ? 'pan' : m === 'drift' ? 'drift' : m === 'handheld' ? 'handheld' : m === 'float' || m === 'tilt' ? 'float' : '';
}
/** The motion a shot of footage gets in place of `motion`: itself, or a slow push or pull when it shifts the frame and was not asked for. */
export function calmMotion(motion, asked = null, k = 0) {
  const fam = moveFamily(motion);
  const card = motion === 'float' || motion === 'tilt';
  const ok = !!fam && Array.isArray(asked) && asked.includes(fam);
  if (motion === 'punch' || motion === 'punch-in' || (fam && !card && !ok)) return k % 3 === 2 ? 'pull' : 'push';
  return motion;
}
/**
 * The motions of a timeline, in place (5.1). The speaker's shot holds still: any motion on it that the person did
 * not choose themselves (`moBy: 'me'`) or ask for in words is taken off, a slow push included (a push on every
 * shot is a zoom on every cut; the zoom rule above decides the few there are). A B-roll shot keeps a slow push or
 * pull, which moves nothing across the frame; a pan, a drift or a hand-held feel that nobody asked for becomes a
 * push. A picture on a card keeps its card ('float', 'tilt'): the engine no longer bobs or sways those.
 * Returns how many clips were changed.
 */
export function calmMotions(tl) {
  let changed = 0;
  if (!tl || !Array.isArray(tl.scenes)) return 0;
  const asked = new Set((tl.asked && tl.asked.moves) || []);
  const mine = (c) => c.moBy === 'me';
  tl.scenes.forEach((s, i) => {
    const a = s && s.a;
    // A shot with its sound off and nobody speaking in it (a montage of footage) is a B-roll shot on V1.
    const slow = (c, k) => {
      if (!c || mine(c)) return;
      const next = calmMotion(c.motion, [...asked], i + k);
      if (next !== c.motion) { c.motion = next; changed++; }
    };
    if (a && a.mute) slow(a, 0);
    else if (a && a.motion && a.motion !== 'none' && !mine(a) && !asked.has(moveFamily(a.motion))) { a.motion = 'none'; delete a.autoMo; changed++; }
    ((s && s.b) || []).forEach((b, k) => slow(b, k + 1));
  });
  return changed;
}

/** The transition to use for `type`: itself, or the calm one beside it when it is jittery and was not asked for. */
export function calmTransition(type, allow = null) {
  const t = String(type || '');
  if (!JITTERY[t]) return t;
  return allow && (allow === true || (Array.isArray(allow) && allow.includes(t))) ? t : JITTERY[t];
}

/**
 * What a timeline may do that is not calm, read from the words that go with it: { shake, effects: [] }.
 * Kept on the timeline as `tl.asked` (only what is true), so a take still knows after the words have changed.
 */
export function askedFor(text) {
  const out = {};
  if (wantsShake(text)) out.shake = true;
  const fx = wantsEffects(text);
  if (fx.length) out.effects = fx;
  const mv = wantsMoves(text);
  if (mv.length) out.moves = mv;
  return out;
}

// ---- the zooms of a timeline -----------------------------------------------------------------------------------

/**
 * 5.1: how calm, by the intensity the project was started with (`tl.intensity`): the seconds between two zoom moves
 * (6 to 8) and how many cuts apart two of them must be (3 or 4: never on the cut next to one, nor the one after, so
 * the picture can never go wide, tight, wide, tight).
 */
export function calmOf(tl) {
  const k = tl && typeof tl.intensity === 'string' ? tl.intensity : '';
  return k === 'clean' ? { cooldown: 8, apart: 4 } : k === 'max' ? { cooldown: 6, apart: CALM.apart } : { cooldown: CALM.cooldown, apart: CALM.apart };
}

/**
 * 5.1: where the size of the speaker changes AT a cut because the pass framed a jump cut closer or wider
 * (`a.scale` with `a.autoScale`): [{ i (the scene the cut goes into), at (seconds) }]. Such a change is a zoom move
 * like any other: the zoom rule keeps its own zooms the cooldown away from it and off the cuts beside it.
 */
export function framingChanges(tl) {
  const out = [];
  let t = 0, prev = null;
  (tl && Array.isArray(tl.scenes) ? tl.scenes : []).forEach((s, i) => {
    const a = s && s.a;
    if (a && prev && prev.media === a.media && (prev.autoScale || a.autoScale) && Math.abs((Number(a.scale) || 1) - (Number(prev.scale) || 1)) > 0.02) out.push({ i, at: t });
    prev = a || null;
    t += Number(s && s.len) || 0;
  });
  return out;
}

/** A zoom Rushes or an AI chose (the pass marks its own `auto`, a plan's are marked `ai`). Anything else is a person's. */
// (6.0: the hook's first change, `hook`, is the spec's own rule: kept like a person's, never taken by the budget.)
export const isFreeZoom = (z) => !!z && !z.hook && (z.auto === true || z.ai === true);

/** Make one zoom calm in place: no snap, no more than a punch (or a drift) zooms in. Returns true when it changed. */
export function softenZoom(z, cap = CALM.punch) {
  let changed = false;
  if (z.snap) { delete z.snap; changed = true; }
  // (6.0: an archetype may raise the punch-in ceiling, tl.punchCap, to 125 % at the most: edit/archetypes.js.)
  const most = z.ease === 'drift' ? CALM.drift : Math.min(1.25, Math.max(CALM.punch, Number(cap) || CALM.punch));
  const s = Number(z.scale) || most;
  if (s > most + 1e-6) { z.scale = most; changed = true; }
  return changed;
}

/**
 * The zoom rule for a whole timeline, in place. Zooms a person made stay as they are. Of the others, each is made
 * calm, and then only those are kept that the rule allows:
 *   - a zoom starts at least `cooldown` seconds after the end of the one before it, and is not on the cut next
 *     to one that has a zoom;
 *   - all of them together are at most a fifth of the cuts (at least one may always be there), the person's own
 *     counted first;
 *   - an AI's choice of moment comes before Rushes' own, spread over the video when it chose more than fit;
 *   - then a slow drift that stands in for B-roll nothing was found for (`for`: the slot's id), where it keeps
 *     clear of those. It is the picture changing where the cut meant it to, so it comes before a zoom that is
 *     only there for variety, and the nearest of those gives way when there is not room for both.
 * Rushes' own are then placed on a grid: the video is divided into equal stretches (never shorter than
 * CALM.grid seconds, and as many as there is room left for), and the scene at the middle of each stretch may
 * keep the one proposal nearest that middle. Which scene that is depends on the lengths of the scenes alone, so
 * changing what is in one scene leaves the zooms of every other scene where they were.
 * Returns { kept, removed, softened, fixed, budget, cuts, standIns }.
 */
export function calmZooms(tl, { cooldown = calmOf(tl).cooldown, share = CALM.share, apart = calmOf(tl).apart } = {}) {
  const report = { kept: 0, removed: 0, softened: 0, fixed: 0, budget: 0, cuts: 0, standIns: 0 };
  if (!tl || !Array.isArray(tl.scenes)) return report;
  const all = [];
  const spans = [];
  let t = 0;
  tl.scenes.forEach((s, i) => {
    const len = Number(s && s.len) || 0;
    spans.push([t, t + len]);
    const a = s && s.a;
    if (a && Array.isArray(a.zooms)) {
      for (const z of a.zooms) {
        if (!z || typeof z !== 'object') continue;
        const free = isFreeZoom(z);
        if (free && softenZoom(z, tl.punchCap)) report.softened++;
        const at = Number(z.at) || 0, zl = Number(z.len) || 1;
        all.push({ z, i, free, ai: !!z.ai, from: t + at, to: t + at + zl, short: zl < CALM.minLen - 1e-6 });
      }
    }
    // A B-roll shot's own zooms: one at most, made calm (the shot is a few seconds long and has its own movement).
    for (const b of (s && s.b) || []) {
      if (!b || !Array.isArray(b.zooms)) continue;
      const mine = b.zooms.filter((z) => !isFreeZoom(z));
      const free = b.zooms.filter((z) => isFreeZoom(z));
      for (const z of free) if (softenZoom(z, tl.punchCap)) report.softened++;
      const keep = mine.length ? [] : free.slice(0, 1);
      report.removed += free.length - keep.length;
      b.zooms = [...mine, ...keep].sort((x, y) => (x.at || 0) - (y.at || 0));
      if (!b.zooms.length) delete b.zooms;
    }
    t += len;
  });
  const total = t;
  const cuts = tl.scenes.length;
  const budget = Math.max(1, Math.floor(cuts * share));
  const fixed = all.filter((x) => !x.free);
  report.cuts = cuts; report.budget = budget; report.fixed = fixed.length;
  const near = (c, o) => c.from < o.to + cooldown - 1e-6 && o.from < c.to + cooldown - 1e-6;
  // (5.1: not on the cut beside a zoomed one, nor on the one after that: CALM.apart.)
  const beside = (c, o) => { const d = Math.abs(c.i - o.i); return d >= 1 && d < apart; };
  const clear = (c, list) => !list.some((o) => near(c, o) || beside(c, o));
  let room = Math.max(0, budget - fixed.length);
  // 5.1: a cut at which the framing of the speaker changes is a zoom move too. It takes no room from the budget,
  // but no zoom of Rushes' or an AI's choosing may be within the cooldown of it or on the cuts beside it.
  for (const ch of framingChanges(tl)) fixed.push({ z: null, i: ch.i, free: false, from: ch.at, to: ch.at, cut: true });
  const kept = [];
  // 1. An AI's own: those that keep clear of the person's and of each other, spread over the video if too many.
  // When more keep clear than there is room for: that many of them, spread over the video.
  const spread = (list, n) => {
    if (list.length <= n) return list;
    const pick = new Set();
    for (let k = 0; k < n; k++) pick.add(list[Math.min(list.length - 1, Math.floor(((k + 0.5) * list.length) / n))]);
    return list.filter((c) => pick.has(c));
  };
  let ai = [];
  for (const c of all.filter((x) => x.free && x.ai && !x.short).sort((x, y) => x.from - y.from)) if (clear(c, fixed) && clear(c, ai)) ai.push(c);
  ai = spread(ai, room);
  kept.push(...ai);
  room -= ai.length;
  // 2. The stand-ins for B-roll that was not found.
  let fb = [];
  for (const c of all.filter((x) => x.free && !x.ai && x.z.for && !x.short).sort((x, y) => x.from - y.from)) if (clear(c, fixed) && clear(c, ai) && clear(c, fb)) fb.push(c);
  fb = spread(fb, room);
  kept.push(...fb);
  report.standIns = fb.length;
  // 3. Rushes' own, on the grid. (The grid is laid out for the room there was before the stand-ins, so finding or
  //    missing one B-roll clip moves only the zoom nearest to it and leaves the rest of the video as it was.)
  //    Where in each stretch the point falls is the take's own (its seed: from three tenths to seven tenths of
  //    the way in), so another take of the same footage zooms at other moments. No seed: the middle, as before.
  const grid = [];
  if (room > 0 && total >= 4) {
    const P = Math.max(CALM.grid, total / room);
    const w = Math.max(1, Math.min(4, (P - cooldown - CALM.maxLen) / 2));
    const phase = tl.seed ? 0.3 + 0.4 * unit(String(tl.seed) + ':zoom-grid') : 0.5;
    const points = [];
    if (total < P) points.push(total * phase); else for (let g = P * phase; g < total - 0.5 && points.length < room; g += P) points.push(g);
    let lastScene = -9;
    for (const g of points) {
      const i = spans.findIndex(([a, b]) => g >= a && g < b);
      if (i < 0) continue;
      const was = lastScene;
      lastScene = i;
      // Never on two cuts running: decided by where the scenes are, not by what the one before ended up with.
      if (i - was >= 1 && i - was < apart) continue;
      let best = null;
      for (const c of all) {
        if (!c.free || c.ai || c.z.for || c.short || c.i !== i || Math.abs(c.from - g) > w + 1e-6) continue;
        if (!best || Math.abs(c.from - g) < Math.abs(best.from - g) - 1e-9) best = c;
      }
      if (!best) continue;
      // It lasts no longer than the grid leaves room for, so the next one is a full cooldown away.
      const most = Math.max(CALM.minLen, Math.min(CALM.maxLen, spans[i][1] - best.from));
      if ((Number(best.z.len) || 1) > most + 1e-6) { best.z.len = r3(most); best.to = best.from + most; }
      if (!clear(best, fixed) || !clear(best, ai) || !clear(best, fb)) continue;
      grid.push(best);
    }
  }
  // Where the stand-ins used up the room, the grid zoom nearest to one of them gives way to it.
  const mid = (c) => (c.from + c.to) / 2;
  while (grid.length > Math.max(0, room - fb.length)) {
    let worst = grid.length - 1, dist = Infinity;
    grid.forEach((c, k) => { const d = fb.length ? Math.min(...fb.map((f) => Math.abs(mid(f) - mid(c)))) : 0; if (d < dist - 1e-9) { dist = d; worst = k; } });
    grid.splice(worst, 1);
  }
  kept.push(...grid);
  const keep = new Set(kept.map((c) => c.z));
  for (const s of tl.scenes) {
    const a = s && s.a;
    if (!a || !Array.isArray(a.zooms)) continue;
    const before = a.zooms.length;
    a.zooms = a.zooms.filter((z) => z && typeof z === 'object' && (!isFreeZoom(z) || keep.has(z)));
    report.removed += before - a.zooms.length;
    if (!a.zooms.length) delete a.zooms;
  }
  report.kept = keep.size;
  return report;
}

/**
 * Whether one more zoom that Rushes chooses would fit the rule beside the zooms already there: in scene `i`, from
 * `at` for `len` seconds. For where a zoom is added without the whole rule being run again (the stand-in for
 * B-roll that was not found, at the end of a search), so nothing that is there is moved to make room for it.
 */
export function zoomFits(tl, i, at, len, { cooldown = calmOf(tl).cooldown, share = CALM.share, apart = calmOf(tl).apart } = {}) {
  if (!tl || !Array.isArray(tl.scenes) || !tl.scenes[i]) return false;
  const all = [];
  let t = 0, start = 0;
  tl.scenes.forEach((s, k) => {
    if (k === i) start = t;
    for (const z of (s && s.a && s.a.zooms) || []) if (z && typeof z === 'object') all.push({ i: k, from: t + (Number(z.at) || 0), to: t + (Number(z.at) || 0) + (Number(z.len) || 1) });
    t += Number(s && s.len) || 0;
  });
  if (all.length >= Math.max(1, Math.floor(tl.scenes.length * share))) return false;
  const from = start + at, to = from + len;
  const moves = [...all, ...framingChanges(tl).map((c) => ({ i: c.i, from: c.at, to: c.at }))];
  return !moves.some((o) => (from < o.to + cooldown - 1e-6 && o.from < to + cooldown - 1e-6) || (Math.abs(o.i - i) >= 1 && Math.abs(o.i - i) < apart));
}

/**
 * After a change to one moment. Such a change is put into its ten seconds and every other scene is put back as
 * it was, so a zoom the person has just asked for (or a stand-in that has just appeared) can have one of Rushes'
 * own zooms closer to it than the rule allows, in a scene that was not touched. That one gives way: any zoom
 * Rushes chose that is within the cooldown of a zoom it must keep (a person's, a stand-in), or on the cut next
 * to one, is taken out. Nothing is added and nothing is moved. Returns how many were taken out (none, after a
 * whole pass: the rule has then already been kept).
 */
export function calmAround(tl, { cooldown = calmOf(tl).cooldown, apart = calmOf(tl).apart } = {}) {
  if (!tl || !Array.isArray(tl.scenes)) return 0;
  const all = [];
  let t = 0;
  tl.scenes.forEach((s, i) => {
    for (const z of (s && s.a && s.a.zooms) || []) {
      if (!z || typeof z !== 'object') continue;
      const at = Number(z.at) || 0, zl = Number(z.len) || 1;
      all.push({ z, i, from: t + at, to: t + at + zl, stays: !isFreeZoom(z) || !!z.for });
    }
    t += Number(s && s.len) || 0;
  });
  const hold = all.filter((x) => x.stays);
  const drop = new Set();
  for (const c of all) if (!c.stays && hold.some((o) => (c.from < o.to + cooldown - 1e-6 && o.from < c.to + cooldown - 1e-6) || (Math.abs(c.i - o.i) >= 1 && Math.abs(c.i - o.i) < apart))) drop.add(c.z);
  if (!drop.size) return 0;
  for (const s of tl.scenes) {
    const a = s && s.a;
    if (!a || !Array.isArray(a.zooms)) continue;
    a.zooms = a.zooms.filter((z) => !drop.has(z));
    if (!a.zooms.length) delete a.zooms;
  }
  return drop.size;
}

/**
 * The shakes of a timeline, in place: `a.shakes` = [{ at, px }]. Where no shake was asked for (`ok` false) every one
 * a plan put in is taken out, except one asked for at a time (`by: 'order'`); where it was, each is held to the
 * micro-shake and two are never closer than CALM.shakeGap. Returns { kept, removed }.
 */
export function calmShakes(tl, ok = false) {
  const report = { kept: 0, removed: 0 };
  if (!tl || !Array.isArray(tl.scenes)) return report;
  let t = 0, last = -1e9;
  for (const s of tl.scenes) {
    for (const c of [s && s.a, ...((s && s.b) || [])]) {
      if (!c || !Array.isArray(c.shakes)) continue;
      const out = [];
      for (const k of c.shakes.filter((x) => x && typeof x === 'object').sort((x, y) => (x.at || 0) - (y.at || 0))) {
        const mine = k.by === 'order';
        const at = t + (Number(k.at) || 0);
        if (!mine && (!ok || at - last < CALM.shakeGap)) { report.removed++; continue; }
        out.push({ at: r3(Math.max(0, Number(k.at) || 0)), px: clamp(Number(k.px) || CALM.shakePx, 0.5, CALM.shakePx), ...(mine ? { by: 'order' } : null), ...(k.auto ? { auto: true } : null) });
        last = at; report.kept++;
      }
      if (out.length) c.shakes = out; else delete c.shakes;
    }
    t += Number(s && s.len) || 0;
  }
  return report;
}

/** The transitions of a timeline that Rushes chose itself (`auto`), in place: a jittery one gives way to the calm one. */
export function calmTransitions(tl, allow = null) {
  let changed = 0;
  if (!tl || !Array.isArray(tl.scenes)) return 0;
  for (const s of tl.scenes) {
    for (const c of [s && s.a, ...((s && s.b) || [])]) {
      if (!c) continue;
      for (const key of ['tIn', 'tOut']) {
        const tr = c[key];
        if (!tr || !tr.auto || !JITTERY[tr.type]) continue;
        const next = calmTransition(tr.type, allow);
        if (next !== tr.type) { tr.type = next; changed++; }
      }
    }
  }
  return changed;
}

/**
 * Everything above, for one timeline, in place. What may be done that is not calm is read from `tl.asked`
 * ({ shake, effects }), which the Director sets from the person's own words. Returns what was done.
 */
export function calmTimeline(tl, opts = {}) {
  const asked = (tl && tl.asked) || {};
  return {
    motions: calmMotions(tl),
    zooms: calmZooms(tl, opts),
    shakes: calmShakes(tl, !!asked.shake),
    transitions: calmTransitions(tl, asked.effects || null),
  };
}

/** One plain line about what the zoom rule did to a cut, or '' when it had nothing to do. */
export function calmLine(r) {
  if (!r || !r.zooms) return '';
  const z = r.zooms;
  const parts = [];
  if (z.removed) parts.push(`${z.removed} zoom${z.removed === 1 ? '' : 's'} too close to another ${z.removed === 1 ? 'was' : 'were'} left out (one every ${CALM.cooldown} seconds at most, never on two cuts running, ${z.kept + z.fixed} kept)`);
  if (r.shakes && r.shakes.removed) parts.push(`${r.shakes.removed} camera shake${r.shakes.removed === 1 ? '' : 's'} nobody asked for ${r.shakes.removed === 1 ? 'was' : 'were'} taken out`);
  if (r.transitions) parts.push(`${r.transitions} flash or glitch transition${r.transitions === 1 ? '' : 's'} became a smooth one`);
  return parts.length ? `Kept the camera calm: ${parts.join('; ')}.` : '';
}
