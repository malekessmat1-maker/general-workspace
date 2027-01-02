// The weak-prompt enhancer (4.8). Most briefs are a few lazy words ("make this viral", "edit my video") or none at
// all. Such a brief is never handed to the planner as it is: Rushes expands it into a Creative Director Brief of six
// parts (the hook, how the shots are paced, how the captions are set and what they sit on, how the camera moves,
// the transitions, the sound), written from two things it has in hand:
//   - what it measured in the person's own footage (how fast they talk, how much they pause, whether a face is on
//     screen and how it is framed, how much the picture moves, how the sound level rises and falls);
//   - three or four of the 330 finished edits in its corpus (data/corpus_330.json) that suit that footage, each of
//     which lends a part: one its hook, another its pacing, another its captions, and so on.
// 5.0: the corpus holds 552 learned edits. The 330 that were measured and watched still lend the six parts above:
// they are what says how an edit looks. The 222 edit timelines (source "epoch") say when things happen against the
// speech, and the ones that suit the footage are pooled into a seventh part, the timing: how often cuts fall in the
// gaps between words, how often to zoom, by how much and for how long, how much of the runtime B-roll covers and
// when the first cutaway comes, how often words go on screen. Cuts on the beat are said from the 330, whose sound
// was measured: no timeline in the corpus has its beats.
// And no two expansions are alike. Which edits are drawn, and which lends what, comes from the take's seed (a new
// one for every video unless the person locked one), and what the last few expansions on this computer used is
// kept and avoided: the same weak words twice in a row give another hook, another pacing curve, another font and
// plate, another camera and another family of transitions. A locked seed gives the same expansion again, exactly.
//   What an expansion never does: put words on the screen. It says how to cut; every word on screen still comes
// from what was said or what the person wrote (rule 4), there is one caption layer, and nothing overlaps.
// No Node, no browser: plain functions over plain data.
import { domainsOf } from '../edit/custom.js';
import { CAPTION_LABELS, TEXT_LABELS } from '../engine/kit-base.js';
import { HOOK_MECHANICS } from '../learn/corpus.js';
import { CALM, CAMERA_RULE, calmTransition, askedFor } from '../edit/calm.js';

export const ENHANCER_VERSION = 1;
/** A brief shorter than this many words is weak. */
export const WEAK_WORDS = 12;
/** How many expansions back are remembered and steered away from. */
export const RECENT_MAX = 6;
export const PLATE_ROTATES = 0.25;

// ---- is it weak? -----------------------------------------------------------------------------------------------------
// Words that say nothing about a particular video: what a lazy brief is made of.
const GENERIC = new Set(`a an the this that it its my me i im we our you your of for to on in with and or so just really very super please pls plz
make makes made making edit edits edited editing cut cuts cutting create do get give turn video videos vid vids clip clips footage film reel reels short shorts tiktok tiktoks youtube instagram insta ig post content
viral go goes going blow up trending trend best better good great nice cool awesome amazing fire lit sick clean pro professional engaging engagement attention grab grabbing catchy pop pops popping
look looks looking like feel feels something thing stuff whatever anything can could would should want need help now quick quickly fast asap one some more most all up out as is be it's lets let's
high quality elite top tier level style stylish modern fresh crazy insane epic banger views likes followers audience people everyone hook hooks hooky caption captions subtitles music effects transitions`.split(/\s+/));
const wordsOf = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}'\s-]+/gu, ' ').split(/\s+/).filter(Boolean);

/**
 * Whether a brief is too thin to plan from: nothing written, fewer than twelve words, or twelve words and more
 * that still say nothing of this video. Resolves { weak, why ('empty' | 'short' | 'generic' | ''), words, telling }.
 */
export function isWeakBrief(text) {
  const all = wordsOf(text);
  const telling = all.filter((w) => w.length > 2 && !GENERIC.has(w) && !GENERIC.has(w.replace(/'s$|s$/, '')));
  if (!all.length) return { weak: true, why: 'empty', words: 0, telling: 0 };
  if (all.length < WEAK_WORDS) return { weak: true, why: 'short', words: all.length, telling: telling.length };
  if (new Set(telling).size < 5) return { weak: true, why: 'generic', words: all.length, telling: telling.length };
  return { weak: false, why: '', words: all.length, telling: telling.length };
}

// ---- drawing by seed ---------------------------------------------------------------------------------------------------
const hash = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return h >>> 0; };
function rng(seed) {
  let x = hash(seed) || 1;
  return () => { x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

// ---- the families that are rotated -------------------------------------------------------------------------------------
/** How an edit's shots change through its length, as one of a few shapes. */
export function curveOf(t) {
  const c = t && t.cuts;
  if (!c || c.n < 2) return 'one held shot';
  if (c.accel >= 1.5) return 'front-loaded';
  if (c.accel <= 0.6) return 'slow burn';
  const k = c.curve || [];
  if (k.length >= 9) {
    const head = (k[0] + k[1] + k[2] + k[3] + k[4] + k[5]) / 6, tail = (k[7] + k[8] + (k[9] || k[8])) / 3;
    if (tail > head * 1.4 && tail > 0.3) return 'accelerating finish';
    const mean = k.reduce((a, v) => a + v, 0) / k.length || 0.001;
    const dev = Math.sqrt(k.reduce((a, v) => a + (v - mean) * (v - mean), 0) / k.length) / mean;
    if (dev > 0.6) return 'surges and rests';
  }
  return 'even pulse';
}
export const CURVES = ['front-loaded', 'slow burn', 'accelerating finish', 'surges and rests', 'even pulse', 'one held shot'];
const TRANS_FAMILY = { cut: 'hard', smash: 'hard', snap: 'hard', 'whip-left': 'motion', 'whip-right': 'motion', 'slide-left': 'motion', 'slide-right': 'motion', 'slide-up': 'motion', 'slide-down': 'motion', zoom: 'motion', 'zoom-blur': 'motion', 'slide-blur': 'motion', spin: 'motion',
  glitch: 'digital', slice: 'digital', 'tape-stop': 'digital', shutter: 'digital', flash: 'light', burn: 'light', 'light-leak': 'light', dip: 'light', fade: 'light', blur: 'light', page: 'shape', 'wipe-left': 'shape', 'wipe-right': 'shape', iris: 'shape' };
/** The family an edit's transitions belong to: what its first transition that is not a plain cut is. */
export function transFamilyOf(d) {
  const list = (d && d.transitions) || [];
  const first = list.find((x) => TRANS_FAMILY[x] && TRANS_FAMILY[x] !== 'hard') || list[0] || 'cut';
  return TRANS_FAMILY[first] || 'hard';
}
export const PARTS = ['hook', 'pacing', 'captions', 'camera', 'transitions', 'sfx'];
/** (5.0) The seventh part: not lent by one edit, but pooled from the edit timelines that suit the footage. */
export const TIMING = 'timing';
export const ALL_PARTS = [...PARTS, TIMING];
/** How many edit timelines are pooled for the timing at most. */
export const TIMING_POOL = 24;
/** What an entry is in each rotated family: the value two expansions in a row must not share. */
export function familiesOf(e) {
  const d = e.d || {};
  const cap = d.captions || {};
  return {
    hook: e.hook ? e.hook.mechanic : 'other', pacing: curveOf(e.t), captions: cap.look || 'pop', plate: d.plate || 'plain', font: (d.fonts && d.fonts.heading) || '',
    camera: d.camera || 'punch', transitions: transFamilyOf(d), sfx: `${(d.sound && d.sound.energy) || 'medium'}/${(d.sound && d.sound.flavour) || 'studio'}`,
  };
}

// ---- which edits suit this footage ---------------------------------------------------------------------------------------
const UP = new Set('fast quick energetic energy hype viral punchy loud exciting bold dynamic tiktok reel reels shorts intense crazy insane banger trending'.split(' '));
const DOWN = new Set('calm slow relaxing gentle quiet soft cozy cosy cinematic elegant thoughtful peaceful minimal serene classy luxury'.split(' '));
const TAG_WORDS = { dark: /\b(dark|moody|luxury|luxe|cinematic|editorial|noir|premium|classy)\b/i, retro: /\b(retro|vintage|film|vhs|analog|nostalg\w*|old[- ]school)\b/i, explainer: /\b(explain\w*|tutorial|how[- ]to|tips|guide|demo|walkthrough|product|app|saas)\b/i,
  fast: /\b(viral|fast|hype|tiktok|reels?|shorts|punchy|trending|banger)\b/i, talking: /\b(podcast|interview|talking|talk|speech|vlog|story)\b/i };

/** How fast the edit should feel for this footage and these words, from -1 (calm) to 1 (fast). */
export function energyOf(brief, a) {
  let e = 0;
  for (const w of wordsOf(brief)) { if (UP.has(w)) e += 0.35; if (DOWN.has(w)) e -= 0.35; }
  if (a) {
    if (a.wpm > 170) e += 0.35; else if (a.wpm && a.wpm < 125) e -= 0.3;
    if (a.shape === 'tall') e += 0.12; else if (a.shape === 'wide') e -= 0.08;
    if (a.shortClips >= 4) e += 0.2;
    if (a.sound === 'lively') e += 0.12; else if (a.sound === 'even') e -= 0.06;
    if (a.picture === 'busy') e += 0.2; else if (a.picture === 'still') e -= 0.08;
    if (a.pauses > 0.25) e -= 0.12;
  }
  return clamp(e, -1, 1);
}
const speedOf = (t) => { const s = (t && t.cuts && t.cuts.shot && t.cuts.shot.median) || 3; return s < 1 ? 1 : s < 1.6 ? 0.5 : s < 2.6 ? 0 : -0.7; };

/**
 * How well an entry of the corpus suits a video: from what was measured in the footage (`a`: analyseFootage()'s
 * result), the kinds of video the brief and the words said name (`kinds`), and the brief's own words.
 */
export function suits(e, { a = null, kinds = [], brief = '', energy = 0 } = {}) {
  const t = e.t;
  let s = 0;
  const talkShare = a && a.seconds ? a.talk / a.seconds : 0;
  const talking = !!a && (a.faces > 0 ? talkShare > 0.35 : talkShare > 0.6);
  const entryTalks = !!(t.layout && t.layout.talking) || e.tags.includes('talking');
  if (talking && entryTalks) s += 1;
  if (talking && !entryTalks && t.audio && !t.audio.silent && t.audio.speech < 0.25) s -= 0.6;
  if (a && !talking && a.clips && !entryTalks) s += 0.5;
  if (a && !a.clips && e.tags.includes('explainer')) s += 0.8;
  if (a && ((a.shape === 'tall' && t.shape === 'vertical') || (a.shape === 'wide' && t.shape === 'landscape') || (a.shape === 'square' && t.shape === 'square'))) s += 0.5;
  s += (1 - Math.min(1, Math.abs(energy - speedOf(t)))) * 0.8;
  const k = kinds.indexOf(e.kind);
  if (k === 0) s += 1; else if (k > 0) s += 0.4;
  for (const [tag, re] of Object.entries(TAG_WORDS)) if (re.test(brief) && e.tags.includes(tag)) s += 0.6;
  if (e.vision) s += 0.35;
  s += (e.w - 1) * 0.15;
  return s;
}

// ---- the six parts, in words ---------------------------------------------------------------------------------------------
const HOOK_SAY = {
  'kinetic stat slam': 'slam the strongest number or claim from what is said onto the screen inside the first second, big, then cut',
  'split-screen contrast': 'open on a split frame: the subject in one half and the contrast or the proof in the other',
  'pattern-interrupt b-roll': 'break the opening shot with a cutaway inside the first two seconds, then come back to the subject',
  'whip-zoom onto subject': 'start wider and snap in onto the subject on the first stressed word',
  'annotated ui/proof card': 'open on the proof: a card or a screen with the part that matters marked, the voice running over it',
  'cold-open title card': 'open on a type-only card that makes the promise of the video, for under a second, then cut to the picture',
  'bold claim to camera': 'open on the boldest line said to camera with no lead-in, its caption landing with the first word',
  'question on screen': 'open on the question the video answers, on screen as it is asked',
  'mid-action open': 'open in the middle of the action: no intro, the first frame already moving',
  'rapid montage burst': 'open with a burst of three or four quick shots before the first full sentence',
  'before/after reveal': 'show the end result first for a beat, then cut back to where it started',
  'visual gag': 'open on the oddest or funniest picture there is and let it sit for a beat',
  other: 'open on the strongest moment, not on the beginning of the recording',
};
const CURVE_SAY = {
  'front-loaded': (a, b) => `front-loaded: the fastest cutting is in the first three seconds, then it settles to a change of picture every ${a} to ${b} s`,
  'slow burn': (a, b) => `a slow burn: hold the opening shot, then quicken to a change of picture every ${a} to ${b} s`,
  'accelerating finish': (a, b) => `an accelerating finish: a change of picture every ${a} to ${b} s that tightens through the last third`,
  'surges and rests': (a, b) => `surges and rests: bursts of quick cuts (down to ${a} s) with held shots (up to ${b} s) between them`,
  'even pulse': (a, b) => `an even pulse: a change of picture every ${a} to ${b} s from start to finish`,
  'one held shot': (a, b) => `long holds: let shots run ${a} to ${b} s and let what happens inside the frame carry them`,
};
// 5.0.1: every camera is said calmly (src/edit/calm.js is the rule; these are its words). A style's camera now
// decides WHERE its few zooms land, not how many there are: none snaps, none shakes, and a hand-held one holds steady.
const CAMERA_SAY = { beat: 'a smooth push-in now and then, landing on the beat of the music', snap: 'a smooth punch-in on a stressed word now and then', 'snap-hold': 'a smooth punch-in, then a hold, on a key line now and then', punch: 'smooth punch-ins on the few lines that matter most',
  drift: 'a slow drift across a shot now and then', push: 'slow push-ins that build', handheld: 'a natural, steady frame, held by hand but never shaking', static: 'a locked-off frame: all the movement comes from the cut' };
export { CAMERA_RULE };
const TRANS_SAY = { cut: 'hard cuts', smash: 'smash cuts', snap: 'snap cuts', 'whip-left': 'whip pans', 'whip-right': 'whip pans', 'slide-left': 'slides', 'slide-right': 'slides', 'slide-up': 'slides', 'slide-down': 'slides', zoom: 'zoom-throughs', 'zoom-blur': 'zoom blurs', 'slide-blur': 'slide blurs',
  spin: 'spins', glitch: 'glitch cuts', slice: 'glitch slices', 'tape-stop': 'tape stops', shutter: 'shutter wipes', flash: 'film flashes', burn: 'film burns', 'light-leak': 'light leaks', dip: 'dips to black', fade: 'dissolves', blur: 'blur cuts', page: 'page turns', 'wipe-left': 'wipes', 'wipe-right': 'wipes', iris: 'iris wipes' };
const ENERGY_SAY = { minimal: 'almost bare', light: 'light', medium: 'present but not busy', high: 'busy and loud' };
const PLACE_SAY = { top: 'at the top of the frame', upper: 'high in the frame', center: 'mid-frame', lower: 'low in the frame', bottom: 'at the bottom of the frame' };
const f1 = (v) => (Number(v) || 0).toFixed(1);
const an = (w) => `${/^[aeiou]/i.test(String(w)) ? 'an' : 'a'} ${w}`;
const uniq = (list) => [...new Set(list.filter(Boolean))];

function footageLine(a) {
  if (!a || (!a.clips && !a.pictures)) return 'no footage: the video is built from the brief, with stock pictures and motion graphics';
  const bits = [`${a.clips} clip${a.clips === 1 ? '' : 's'}, ${a.seconds} s`];
  if (a.wpm) bits.push(`talking at ${a.wpm} words a minute (${a.wpm > 170 ? 'fast' : a.wpm < 125 ? 'slow' : 'conversational'}) with pauses ${Math.round((a.pauses || 0) * 100)}% of the talk`);
  else if (a.clips) bits.push('little or no talking');
  if (a.faces) bits.push(`a face on screen${a.framing ? `, framed ${a.framing}` : ''}`);
  if (a.picture) bits.push(a.picture === 'busy' ? 'a busy picture' : a.picture === 'moving' ? 'a moving picture' : 'a mostly still picture');
  if (a.sound) bits.push(a.sound === 'lively' ? 'a lively sound level with peaks to cut on' : 'an even sound level');
  bits.push(a.shape === 'tall' ? 'vertical' : a.shape === 'wide' ? 'wide' : 'square');
  return bits.join('; ');
}

// ---- the expansion -------------------------------------------------------------------------------------------------------
/** Entries of the corpus fit to lend a look: measured, with a direction of their own (never an edit timeline). */
const usable = (corpus) => ((corpus && corpus.entries) || []).filter((e) => e && e.t && e.d && e.hook && e.source !== 'epoch');
/** (5.0) The edit timelines of the corpus: what says when things happen. */
const timelines = (corpus) => ((corpus && corpus.entries) || []).filter((e) => e && e.source === 'epoch' && e.t && e.x);

/** How well an edit timeline suits a video: whether both are someone talking, the shape, how fast they talk, how long it is. */
export function suitsTimeline(e, { a = null, kinds = [], energy = 0 } = {}) {
  const t = e.t, x = e.x;
  let s = 0;
  if (a) {
    const talkShare = a.seconds ? a.talk / a.seconds : 0;
    const talking = a.faces > 0 ? talkShare > 0.35 : talkShare > 0.6;
    s += talking === !!t.layout.talking ? 1 : -0.4;
    if (talking && a.faces > 0 && x.faces >= 0.5) s += 0.3;
    if ((a.shape === 'tall' && t.shape === 'vertical') || (a.shape === 'wide' && t.shape === 'landscape') || (a.shape === 'square' && t.shape === 'square')) s += 0.5;
    if (a.wpm && x.speech.wpm) s += (1 - Math.min(1, Math.abs(a.wpm - x.speech.wpm) / 80)) * 0.5;
    if (a.seconds > 0) s += (1 - Math.min(1, Math.abs(Math.log2(Math.max(5, a.seconds) / Math.max(5, t.seconds))) / 4)) * 0.4;
  }
  s += (1 - Math.min(1, Math.abs(energy - speedOf(t)))) * 0.6;
  const k = kinds.indexOf(e.kind);
  if (k === 0) s += 0.6; else if (k > 0) s += 0.25;
  // (Several rows cut from one long video count for less each: learn/epoch.js weights them down.)
  s += (e.w - 1) * 0.3;
  return s;
}

const med = (list) => { const v = list.filter((n) => Number.isFinite(n)).sort((p, q) => p - q); return v.length ? v[Math.round((v.length - 1) / 2)] : 0; };
/** A share over everything pooled: each entry's share counted as often as it has the thing. */
const pooled = (list, share, count) => { let n = 0, d = 0; for (const e of list) { const c = count(e); if (c > 0) { n += share(e) * c; d += c; } } return d ? n / d : 0; };
const pc = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
const LIFT = 1.3;

/** The cameras that zoom: only under one of these does the timing say how often and how far. */
const ZOOMING = new Set(['beat', 'snap', 'snap-hold', 'punch', 'push']);
/**
 * The timing of the edit timelines that suit a video, pooled (5.0). `ranked`: [{ e, s }] best first; `looks`: the
 * watched edits that suit it ([{ e }]), for the one thing no timeline has: the beat. Resolves the part, with its
 * numbers and its sentence; null when there is no timeline to pool or nothing to say.
 *   talking  someone is on screen talking (a zoom then never crops into the face, and a lower third has someone to name)
 *   speech   something is said in the footage (only then is anything timed against words)
 *   camera   the camera the look asks for: the timing never argues with it, so a locked-off frame is given no zooms
 *   seconds  how long the footage is: "the first cutaway" is said as a moment of this video, not of a longer one
 */
export function timingOf(ranked, looks = [], { talking = false, speech = true, camera = '', seconds = 0 } = {}) {
  const pool = (ranked || []).slice(0, TIMING_POOL).map((r) => r.e);
  if (pool.length < 3) return null;
  const frac = (list, at) => med(list.map((e) => (e.t.seconds > 0 ? at(e) / e.t.seconds : 0)));
  const moment = (f) => (seconds > 0 ? f * seconds : 0);
  const has = (k) => pool.filter((e) => e.x[k] && e.x[k].n > 0);
  const cutters = pool.filter((e) => e.t.cuts.n >= 4);
  const cuts = { n: cutters.reduce((n, e) => n + e.t.cuts.n, 0), inPause: r2(pooled(cutters, (e) => e.x.cuts.inPause, (e) => e.t.cuts.n)), pause: r2(pooled(cutters, (e) => e.x.base.pause, (e) => e.t.cuts.n)),
    onSentence: r2(pooled(cutters, (e) => e.x.cuts.onSentence, (e) => e.t.cuts.n)), boundary: r2(pooled(cutters, (e) => e.x.base.boundary, (e) => e.t.cuts.n)) };
  const Z = has('zoom'), B = has('broll'), T = has('text'), L = has('lower');
  const punchers = Z.filter((e) => e.x.zoom.cut > 0 && e.x.zoom.onSentence != null);
  const zoom = { have: r2(Z.length / pool.length), perMin: r2(med(Z.map((e) => e.x.zoom.perMin))), amount: r2(med(Z.map((e) => e.x.zoom.amount))), hold: r2(med(Z.map((e) => e.x.zoom.hold))), push: r2(pooled(Z, (e) => e.x.zoom.push, (e) => e.x.zoom.n)),
    onSentence: r2(pooled(punchers, (e) => e.x.zoom.onSentence, (e) => e.x.zoom.cut)), start: r2(pooled(punchers, (e) => e.x.base.start, (e) => e.x.zoom.cut)), punches: punchers.reduce((n, e) => n + e.x.zoom.cut, 0) };
  const broll = { have: r2(B.length / pool.length), share: r2(med(B.map((e) => e.x.broll.share))), len: r2(med(B.map((e) => e.x.broll.len))), first: r2(frac(B, (e) => e.x.broll.firstAt)), perMin: r2(med(B.map((e) => e.x.broll.perMin))),
    onSentence: r2(pooled(B, (e) => e.x.broll.onSentence, (e) => e.x.broll.runs)), start: r2(pooled(B, (e) => e.x.base.start, (e) => e.x.broll.runs)), runs: B.reduce((n, e) => n + e.x.broll.runs, 0) };
  const zones = {};
  for (const e of T) for (const [k, v] of Object.entries(e.x.text.zones || {})) zones[k] = (zones[k] || 0) + v * e.x.text.n;
  const zone = Object.entries(zones).sort((p, q) => q[1] - p[1])[0];
  const text = { have: r2(T.length / pool.length), perMin: r2(med(T.map((e) => e.x.text.perMin))), len: r2(med(T.map((e) => e.x.text.len))), words: Math.round(med(T.map((e) => e.x.text.words))) || 1,
    spoken: r2(pooled(T, (e) => e.x.text.spoken, (e) => e.x.text.n)), upper: r2(pooled(T, (e) => e.x.text.upper, (e) => e.x.text.n)), zone: zone ? zone[0] : '' };
  const lower = { have: r2(L.length / pool.length), first: r2(frac(L, (e) => e.x.lower.firstAt)), len: r2(med(L.map((e) => e.x.lower.len))), y: r2(med(L.map((e) => e.x.lower.y))) };
  // The beat: only an edit whose sound was measured can say. Of the watched edits that suit and have music with a
  // tempo, how many put most of their cuts on it, and how many of their cuts that is.
  const musical = (looks || []).map((r) => r.e).filter((e) => e.t && e.t.audio && !e.t.audio.silent && e.t.audio.bpm > 0 && e.t.cuts.n >= 4);
  const beat = { edits: musical.length, on: r2(musical.length ? musical.filter((e) => e.t.cuts.onBeat >= 0.6).length / musical.length : 0), cuts: r2(musical.length ? musical.reduce((n, e) => n + e.t.cuts.onBeat, 0) / musical.length : 0), bpm: Math.round(med(musical.map((e) => e.t.audio.bpm))) };

  const say = [];
  if (speech && cuts.n >= 30 && cuts.pause > 0 && cuts.inPause >= cuts.pause * LIFT) say.push(`cut in the gaps between words (${pc(cuts.inPause)} of their cuts fall in one, where gaps are ${pc(cuts.pause)} of the runtime)`);
  else if (speech && cuts.n >= 30 && cuts.boundary > 0 && cuts.onSentence >= cuts.boundary * LIFT) say.push(`cut where a sentence starts or ends (${pc(cuts.onSentence)} of their cuts do, ${pc(cuts.boundary)} by chance)`);
  // (The look decides whether the camera zooms at all. Under a camera that does, the timelines say how often, how far and for how long.)
  if ((!camera || ZOOMING.has(camera)) && zoom.have >= 0.25) {
    const withSentence = speech && zoom.punches >= 12 && zoom.start > 0 && zoom.onSentence >= zoom.start * LIFT;
    // 5.0.1: what the timelines do is said within the camera rule (src/edit/calm.js): never more often than the
    // cooldown allows, never by more than a punch may zoom. The timelines themselves zoom about nine times a minute.
    const perMin = Math.min(zoom.perMin, Math.floor(60 / (CALM.cooldown + 2)));
    say.push(`zoom about ${f1(perMin)} times a minute at the most, by ${pc(Math.min(zoom.amount, CALM.punch - 1))}, each eased in and out and at least ${CALM.cooldown} s after the last, and hold it about ${f1(Math.max(1.2, Math.min(zoom.hold, CALM.maxLen)))} s (${zoom.push >= 0.6 ? 'mostly slow pushes' : zoom.push <= 0.4 ? 'mostly punch-ins on a cut' : 'punch-ins on a cut and slow pushes alike'})${withSentence ? `, a punch-in starting as a sentence starts (${pc(zoom.onSentence)} do, ${pc(zoom.start)} by chance)` : ''}${talking ? ', never cropping into the face' : ''}`);
  }
  if (broll.have >= 0.25) {
    const withSentence = speech && broll.runs >= 12 && broll.start > 0 && broll.onSentence >= broll.start * LIFT;
    const at = moment(broll.first);
    say.push(`lay B-roll over about ${pc(broll.share)} of the runtime in shots of about ${f1(broll.len)} s${seconds > 0 ? `, the first cutaway ${at <= 3 ? 'inside the first three seconds' : `about ${Math.round(at)} s in`}` : ''}${withSentence ? `, each starting as a sentence starts (${pc(broll.onSentence)} do, ${pc(broll.start)} by chance)` : ''}`);
  } else say.push('stay on the main picture: most of them lay no B-roll over it');
  if (text.have >= 0.25) say.push(`besides the captions, put a title or key words on screen about ${f1(text.perMin)} times a minute for about ${f1(text.len)} s, ${text.words === 1 ? 'one word' : `about ${text.words} words`} each${speech && text.spoken >= 0.5 ? ', repeating what is being said' : ''}${text.zone ? `, mostly ${PLACE_SAY[text.zone] || 'low in the frame'}` : ''}`);
  if (talking && seconds >= 20 && lower.have >= 0.2) { const at = moment(lower.first); say.push(`a lower third ${at < 1.5 ? 'from the first second' : `about ${Math.round(at)} s in`} for about ${f1(lower.len)} s`); }
  if (beat.edits >= 4 && beat.on >= 0.4) say.push(`where the music has a clear beat, put the cuts on it (${pc(beat.on)} of the ${beat.edits} watched edits with music do, at about ${beat.bpm} beats a minute)`);
  if (!say.length) return null;
  const sentence = say.join('; ');
  return { from: '', timelines: pool.length, ids: pool.slice(0, 5).map((e) => e.id), cuts, zoom, broll, titles: text, lower, beat, text: `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.` };
}

/**
 * Draw `n` entries from a pool, the better suited the more likely, no two from the same folder (so the parts come
 * from different kinds of edit), none in `skip`.
 */
function drawLenders(pool, n, draw, skip) {
  const out = [];
  let left = pool.filter((x) => !skip.has(x.e.id));
  if (left.length < n * 3) left = pool.slice();
  const best = left.length ? left[0].s : 0;
  // High entropy on purpose: most finished edits share the commonest way of doing each thing (plain captions cut
  // straight on, hard cuts, a held opening), and drawing by how often a way occurs would give most people that same
  // edit. So the rarer a way of doing something is among the suited edits, the more an edit that does it is
  // favoured: every hook, caption look, plate, pacing curve and camera in the pool gets a fair turn.
  const share = {};
  for (const k of ['hook', 'pacing', 'captions', 'plate', 'camera', 'transitions']) { share[k] = {}; for (const x of pool) share[k][x.fam[k]] = (share[k][x.fam[k]] || 0) + 1 / pool.length; }
  const rare = (x) => (1 / share.captions[x.fam.captions]) ** 0.45 * (1 / share.plate[x.fam.plate]) ** 0.4 * (1 / share.pacing[x.fam.pacing]) ** 0.35 * (1 / share.hook[x.fam.hook]) ** 0.3 * (1 / share.camera[x.fam.camera]) ** 0.25 * (1 / share.transitions[x.fam.transitions]) ** 0.25;
  while (out.length < n && left.length) {
    const weights = left.map((x) => Math.exp((x.s - best) * 1.05) * rare(x));
    const sum = weights.reduce((a, v) => a + v, 0);
    let at = draw() * sum, i = 0;
    while (i < left.length - 1 && (at -= weights[i]) > 0) i++;
    const got = left[i];
    out.push(got);
    left = left.filter((x) => x.e.f !== got.e.f);
  }
  return out;
}

/**
 * Expand a weak brief. Resolves null for a brief that is not weak (it goes to the planner as it was written).
 *   brief     the person's words ('' for none)
 *   analysis  what was measured in the footage (edit/custom.js analyseFootage), with `said` (the words spoken) if known
 *   corpus    the editing corpus (data/corpus.js CORPUS)
 *   seed      the take's seed; with `locked`, the same seed gives the same expansion and nothing is steered away from
 *   recent    what the last expansions on this computer used: [{ from: [ids], fam: familiesOf-like }], newest first
 *   fixed     the name of the editing style the person picked ('' on Auto): its look stays its own
 *   force     expand even a brief that is not weak (the pill's "draw another")
 */
export function enhanceBrief({ brief = '', analysis = null, corpus = null, seed = '', locked = false, recent = [], fixed = '', force = false } = {}) {
  // 5.0.1: what the person's own words allow that is not calm (a shake, a flash or a glitch by name): edit/calm.js.
  const asked = askedFor(brief);
  const weak = isWeakBrief(brief);
  if (!weak.weak && !force) return null;
  const a = analysis || null;
  const said = (a && a.said) || '';
  const own = String(brief || '').replace(/\s+/g, ' ').trim();
  const kinds = uniq([...domainsOf(own), ...domainsOf(`${said} ${(a && a.topWords ? a.topWords.join(' ') : '')}`)].map((x) => x.id));
  const energy = energyOf(own, a);
  const s = String(seed || 'rushes');
  const draw = rng(`${s}:enhance:${ENHANCER_VERSION}`);
  const memory = locked ? [] : (Array.isArray(recent) ? recent : []).filter((x) => x && x.fam).slice(0, RECENT_MAX);
  const last = memory[0] || null;
  const entries = usable(corpus);
  const ranked = entries.map((e) => ({ e, s: suits(e, { a, kinds, brief: own, energy }), fam: familiesOf(e) })).sort((x, y) => y.s - x.s || (x.e.id < y.e.id ? -1 : 1));
  // The pool: everything within reach of the best, a third of the corpus at most: wide enough that two draws rarely meet.
  const pool = ranked.filter((x, i) => i < 110 && x.s >= (ranked[0] ? ranked[0].s : 0) - 2);
  const skip = new Set(memory.slice(0, 2).flatMap((m) => m.from || []));
  const lenders = drawLenders(pool, pool.length >= 4 ? 4 : Math.min(3, pool.length), draw, skip);
  // Who lends what. Each part goes to a lender whose way of doing it is not the last expansion's (and, where there
  // is a choice, not one of the few before it), the lender who has lent least first.
  const lent = new Map(lenders.map((x) => [x.e.id, 0]));
  const order = PARTS.map((p) => [p, draw()]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
  const by = {};
  const seenBefore = (part, v) => memory.slice(1).some((m) => m.fam && m.fam[part] === v);
  // (The captions' lender must differ in both the caption look and the headline font; the plate is settled after.)
  const famKey = (part) => (part === 'captions' ? ['captions', 'font'] : [part]);
  const differs = (x, part) => !last || famKey(part).every((k) => x.fam[k] !== last.fam[k]);
  // (4.8.1) The hook is lent by an edit whose opening has a name, while one of the lenders has: of the 330 as Gemini
  // watched them, about one in five opens in a way that fits none of the twelve named ones ("other"), and all that
  // can be said of those is "open on the strongest moment". That line is kept for when there is nothing better.
  const named = (x) => x.fam.hook !== 'other';
  for (const part of order) {
    const unnamed = (x) => (part === 'hook' && !named(x) ? 1 : 0);
    let cands = lenders.filter((x) => differs(x, part));
    if (!cands.length && last) {
      // None of the lenders does this part differently from last time: one that does is brought in from the pool
      // in place of a lender that has lent nothing yet (or as the part's own lender when all have).
      // (Not one of the edits the last two expansions drew, while there are others.)
      const able = pool.filter((x) => differs(x, part) && !lenders.includes(x));
      const fresh = able.filter((x) => !skip.has(x.e.id));
      const wide = fresh.length ? fresh : able;
      // (For the hook, an edit whose opening has a name, while there is one: see `named` below.)
      const from = part === 'hook' && wide.some(named) ? wide.filter(named) : wide;
      const other = from[Math.floor(draw() * Math.min(4, from.length))] || null;
      if (other) {
        const idle = lenders.findIndex((x) => !lent.get(x.e.id));
        if (idle >= 0) { lent.delete(lenders[idle].e.id); lenders[idle] = other; } else if (lenders.length < 4) lenders.push(other); else { by[part] = other; continue; }
        lent.set(other.e.id, 0);
        cands = [other];
      }
    }
    if (!cands.length) cands = lenders.slice();
    if (!cands.length) continue;
    // (The pacing is lent by the edit whose speed is nearest what the words and the footage ask for: "viral" is not
    // answered with long holds, nor "calm" with a cut every half second.)
    const off = (x) => (part === 'pacing' ? Math.round(Math.abs(speedOf(x.e.t) - energy)) + (energy > 0.2 && x.fam.pacing === 'one held shot' ? 4 : 0) : 0);
    cands.sort((x, y) => unnamed(x) - unnamed(y) || (seenBefore(part, x.fam[part]) ? 1 : 0) - (seenBefore(part, y.fam[part]) ? 1 : 0) || off(x) - off(y) || lent.get(x.e.id) - lent.get(y.e.id) || y.s - x.s);
    by[part] = cands[0];
    lent.set(cands[0].e.id, (lent.get(cands[0].e.id) || 0) + 1);
  }
  const L = (part) => (by[part] ? by[part].e : null);
  const used = uniq(PARTS.map((p) => (by[p] ? by[p].e.id : '')));
  const from = used.map((id) => { const x = [...lenders, ...Object.values(by)].find((y) => y.e.id === id).e; return { id: x.id, arch: x.arch, seen: !!x.vision, lends: PARTS.filter((p) => by[p] && by[p].e.id === id) }; });

  // ---- each part, from its lender (or, with no corpus at all, from the seed alone)
  // Someone is (most likely) on screen: a face was found, or most of the footage is talk. Captions then never
  // sit across the middle of the frame, and the camera never crops into the face.
  const talking = !!a && (a.faces > 0 || (a.seconds > 0 && a.talk / a.seconds >= 0.5));
  const hookE = L('hook');
  const mechanic = hookE ? hookE.hook.mechanic : HOOK_MECHANICS[Math.floor(draw() * (HOOK_MECHANICS.length - 1))];
  const paceE = L('pacing');
  const curve = paceE ? curveOf(paceE.t) : CURVES[Math.floor(draw() * 5)];
  let pace = paceE && paceE.d ? paceE.d.pace.slice() : energy > 0.3 ? [0.9, 1.9] : energy < -0.25 ? [2.6, 5] : [1.5, 3.1];
  // (How fast the person talks moves the rhythm a little: fast talk is cut tighter, slow talk is given room.)
  const k = (a && a.wpm > 170 ? 0.9 : a && a.wpm && a.wpm < 125 ? 1.12 : 1) * (energy > 0.3 && pace[0] > 1.6 ? 0.8 : 1);
  pace = [clamp(pace[0] * k, 0.6, 6), 0];
  pace[1] = clamp(((paceE && paceE.d ? paceE.d.pace[1] : pace[0] * 2.1)) * k, pace[0] + 0.3, 8);
  // Held inside what was asked for: fast words are never answered with shots that sit, nor calm ones with a flicker.
  if (energy > 0.3 && pace[0] > 1.4) { const q = 1.4 / pace[0]; pace = [1.4, Math.max(1.9, pace[1] * q)]; }
  if (energy > 0.3 && pace[1] > 3.2) pace[1] = 3.2;
  if (energy < -0.25 && pace[0] < 1.8) { const q = 1.8 / pace[0]; pace = [1.8, Math.min(8, pace[1] * q)]; }
  pace = [r2(pace[0]), r2(Math.max(pace[0] + 0.3, pace[1]))];
  const capE = L('captions');
  const cap = capE ? { ...capE.d.captions } : { look: ['pop', 'box', 'karaoke', 'slam', 'marker', 'outline'][Math.floor(draw() * 6)], words: 1 + Math.floor(draw() * 3), size: 1, case: draw() > 0.4 ? 'upper' : 'sentence', place: 'lower' };
  if (talking && cap.place === 'center') cap.place = 'lower';
  const fonts = capE ? { ...capE.d.fonts } : { heading: ['Anton', 'Montserrat', 'Playfair Display', 'Space Grotesk', 'Poppins', 'Bebas Neue'][Math.floor(draw() * 6)], body: 'Inter' };
  // What the words sit on. The caption lender's own plate, unless the last expansion used the same: then another
  // lender's, and failing that the plate of a well-suited edit from the pool, so plates rotate as the fonts do.
  // (4.8.1) Only where the edits that suit really differ in it. Watched by Gemini, 316 of the 330 put their words
  // straight on the picture: where nearly every suitable edit agrees like that, the lender's plate stands, and the
  // same one twice in a row is what was learned, not a clone. (PLATE_ROTATES: the share of the pool that must use
  // another plate than last time before the plate is rotated.)
  let plate = capE ? capE.d.plate : ['plain', 'glass', 'tape', 'brutal', 'pill', 'card'][Math.floor(draw() * 6)];
  if (capE && last && plate === last.fam.plate) {
    const others = pool.filter((x) => x.e.d.plate !== last.fam.plate);
    if (others.length >= pool.length * PLATE_ROTATES) {
      const able = others.slice(0, 12);
      const other = lenders.find((x) => x.e.d.plate !== last.fam.plate) || able[Math.floor(draw() * able.length)];
      if (other) plate = other.e.d.plate;
    }
  }
  const camE = L('camera');
  const camera = camE ? camE.d.camera : ['snap', 'punch', 'drift', 'push', 'handheld', 'snap-hold'][Math.floor(draw() * 6)];
  const trE = L('transitions');
  // (5.0.1: a flash, a glitch or a slice gives way to the calm transition beside it unless the words ask for it by name.)
  const transitions = [...new Set((trE && trE.d.transitions.length ? trE.d.transitions.slice(0, 4) : [['cut', 'whip-left'], ['cut', 'flash'], ['cut', 'zoom'], ['cut', 'slice'], ['cut', 'fade']][Math.floor(draw() * 5)]).map((x) => calmTransition(x, asked.effects || null)))];
  const sfxE = L('sfx');
  const sound = sfxE ? { ...sfxE.d.sound } : { energy: energy > 0.3 ? 'high' : energy < -0.25 ? 'light' : 'medium', flavour: 'studio' };
  const music = sfxE ? sfxE.d.music : 'upbeat';
  const titles = capE ? capE.d.titles : 'rise';

  const sa = sfxE && !sfxE.t.audio.silent ? sfxE.t.audio : null;
  const sfxBits = sa ? [sa.sfxPerMin >= 8 ? `about ${Math.round(sa.sfxPerMin)} effect hits a minute` : '', sa.whooshOnCuts >= 0.3 ? 'a whoosh on the moving transitions' : '', sa.risersPerMin >= 2 ? 'a riser into the big cuts' : ''].filter(Boolean) : [];
  const hookT = hookE ? hookE.t.cuts.hook : null;
  const parts = {
    hook: { from: hookE ? hookE.id : '', mechanic, text: `${HOOK_SAY[mechanic] || HOOK_SAY.other}${hookT ? (hookT.cuts ? `; make the first cut by ${f1(Math.min(3, Math.max(0.4, hookT.first)))} s` : '; no cut inside the first three seconds') : ''}.` },
    pacing: { from: paceE ? paceE.id : '', curve, pace, text: `${(CURVE_SAY[curve] || CURVE_SAY['even pulse'])(f1(pace[0]), f1(pace[1]))}${paceE && paceE.t.cuts.onBeat >= 0.6 && paceE.t.audio && paceE.t.audio.bpm ? ', the cuts on the beat of the music' : ''}.` },
    captions: { from: capE ? capE.id : '', look: cap.look, words: cap.words, case: cap.case, place: cap.place, plate, fonts: [fonts.heading, fonts.body],
      text: fixed ? `one caption layer, set the way the ${fixed} style sets it; ${cap.words === 1 ? 'one word' : `${cap.words} words`} at a time where the style allows.`
        : `one caption layer, ${cap.words === 1 ? 'one word' : `${cap.words} words`} at a time, ${cap.case === 'upper' ? 'in capitals' : 'in sentence case'}, ${PLACE_SAY[cap.place] || 'low in the frame'}, ${cap.look === 'clean' ? 'cutting on with no animation' : `in the "${(CAPTION_LABELS[cap.look] || cap.look).toLowerCase()}" caption look`}${plate && plate !== 'plain' && plate !== 'minimal' ? ` on ${an((TEXT_LABELS[plate] || plate).toLowerCase())} plate` : ', straight on the picture'}; set in ${fonts.heading}${fonts.body !== fonts.heading ? ` with ${fonts.body}` : ''}.` },
    // (5.0.1: "about N a minute" is said within the camera rule, and the rule itself follows. `shake` is only ever true when the person's own words asked for one.)
    camera: { from: camE ? camE.id : '', camera, text: `${CAMERA_SAY[camera] || CAMERA_SAY.punch}${camE && camE.t.camera.punchPerMin + camE.t.camera.snapPerMin >= 2.5 ? `, about ${Math.min(Math.floor(60 / (CALM.cooldown + 2)), Math.round(camE.t.camera.punchPerMin + camE.t.camera.snapPerMin))} a minute at the most` : ''}${talking ? '; never crop into the face' : ''}. ${CAMERA_RULE}${asked.shake ? `; a small impact shake where a hit lands is wanted (the app makes it: ${CALM.shakePx} pixels, ${CALM.shakeMs} ms)` : ''}.` },
    transitions: { from: trE ? trE.id : '', list: transitions, family: transFamilyOf({ transitions }), text: `${uniq(transitions.map((x) => TRANS_SAY[x] || x)).join(', then ')}${transitions.length > 1 ? ': the plain cut inside one idea, the others between ideas, never two effect transitions in a row' : ' only: no transition effects'}.` },
    sfx: { from: sfxE ? sfxE.id : '', energy: sound.energy, flavour: sound.flavour, music,
      text: `${ENERGY_SAY[sound.energy] || 'present'}${sfxBits.length ? ` (${sfxBits.join(', ')})` : ''}, ${an(sound.flavour)} feel, ${music === 'none' ? 'no music bed' : `${an(music)} bed`} kept under the voice.` },
  };
  // (5.0) The seventh part, the timing: pooled from the edit timelines that suit this footage. It is said in words to
  // whoever cuts the video; it does not move the look, which stays what the watched edits lent.
  const lines = timelines(corpus);
  // (Only for a video made from footage: a video built from a brief alone has no speech to time anything against.)
  const timing = a && a.clips ? timingOf(lines.map((e) => ({ e, s: suitsTimeline(e, { a, kinds, energy }) })).sort((x, y) => y.s - x.s || (x.e.id < y.e.id ? -1 : 1)), pool, { talking, speech: a.wpm > 0 || (a.seconds > 0 && a.talk / a.seconds >= 0.2), camera, seconds: a.seconds || 0 }) : null;
  if (timing) parts[TIMING] = timing;
  const steer = fixed ? null : { pace, camera, captions: { look: cap.look, words: cap.words, case: cap.case, place: cap.place }, fonts: { heading: fonts.heading, body: fonts.body }, plate, transitions, titles, sound: { energy: sound.energy, flavour: sound.flavour }, music };
  const fam = { hook: mechanic, pacing: curve, captions: cap.look, plate, font: fonts.heading, camera, transitions: parts.transitions.family, sfx: `${sound.energy}/${sound.flavour}` };
  const out = {
    v: ENHANCER_VERSION, weak: weak.weak, why: weak.why || (force ? 'asked' : ''), seed: s, locked: !!locked, own, fixed: fixed || '', kinds: kinds.slice(0, 3), energy: r2(energy),
    footage: footageLine(a), from, parts, steer, fam,
    // (5.0) What the corpus it was drawn from holds: every learned edit, those that say how an edit looks, and the timelines.
    studied: { total: ((corpus && corpus.entries) || []).length, looks: entries.length, timelines: lines.length },
  };
  out.text = briefText(out);
  return out;
}

/** The expansion as the brief an AI is given: the person's own words first, then the six parts. */
export function briefText(x) {
  const p = x.parts;
  const seen = x.from.filter((f) => f.seen).length;
  const tm = p[TIMING] && p[TIMING].text ? p[TIMING] : null;
  const lines = [
    x.own ? `The person wrote only: "${x.own}". Rushes expanded it into the direction below; wherever their own words say something specific, their words win.` : 'The person wrote no brief. Rushes wrote the direction below from their footage.',
    '',
    `Creative Director Brief (from what was measured in the footage and ${x.from.length ? `${x.from.length} finished edits Rushes has studied${seen ? `, ${seen} of them watched by an AI` : ''}` : 'the take\'s seed'}${tm ? `; the timing from ${tm.timelines} edit timelines that suit it` : ''}):`,
    `Footage: ${x.footage}.`,
    `1. Hook (first 3 s): ${p.hook.text}`,
    `2. Shot pacing: ${p.pacing.text}`,
    `3. Captions and plate: ${p.captions.text}`,
    `4. Camera: ${p.camera.text}`,
    `5. Transitions: ${p.transitions.text}`,
    `6. Sound: ${p.sfx.text}`,
    ...(tm ? [`7. Timing: ${tm.text}`] : []),
    x.fixed ? `The person picked the ${x.fixed} style: its fonts, colours, plates and caption look stay as they are. Apply the brief above to structure, rhythm and emphasis inside that style.`
      : `If you are asked for a "direction", use: pace [${p.pacing.pace.join(', ')}], camera "${p.camera.camera}", captions look "${p.captions.look}" with ${p.captions.words} word${p.captions.words === 1 ? '' : 's'}, case "${p.captions.case}", place "${p.captions.place}", fonts "${p.captions.fonts[0]}" and "${p.captions.fonts[1]}", plate "${p.captions.plate}", transitions [${p.transitions.list.join(', ')}], sound energy "${p.sfx.energy}" and flavour "${p.sfx.flavour}", music "${p.sfx.music}".`,
    'Always: exactly one caption layer; nothing may overlap a face, a caption or another graphic; every word on screen comes from what is said in the footage or from the person\'s own words, never invented.',
  ];
  return lines.join('\n');
}

/**
 * 5.0: what the corpus says of edits like this one, a sentence each: for a prompt a person pastes into an AI in a
 * browser (ai/director.js packPrompt). From the edits that lend an expansion its look come the rules Gemini wrote
 * of each when it watched it (two of each at most), and from the edit timelines the pooled timing. `expansion`: the
 * one the video already has; without one, one is drawn for this purpose alone and nothing of it is kept.
 */
export function learnedRules({ brief = '', analysis = null, corpus = null, seed = 'rushes', expansion = null, max = 10 } = {}) {
  const x = expansion && expansion.parts ? expansion : enhanceBrief({ brief, analysis, corpus, seed, locked: true, force: true });
  if (!x) return [];
  const byId = new Map(((corpus && corpus.entries) || []).map((e) => [e.id, e]));
  const out = [];
  for (const f of x.from || []) {
    const e = byId.get(f.id);
    if (!e) continue;
    const said = (e.vision && e.vision.rules && e.vision.rules.length ? e.vision.rules : e.rules || []).slice(0, 2);
    for (const r of said) out.push(`${r} (from a watched edit, "${e.arch}")`);
  }
  const tm = x.parts[TIMING];
  const head = out.slice(0, Math.max(0, max - (tm && tm.text ? 1 : 0)));
  if (tm && tm.text) head.push(`Timing, pooled from ${tm.timelines} edit timelines like this footage: ${tm.text}`);
  return head;
}

/** What an expansion leaves in the memory of recent ones: which edits it drew and what it was in each family. */
export const memoryOf = (x) => (x ? { from: x.from.map((f) => f.id), fam: { ...x.fam }, seed: x.seed } : null);
/** The memory with a new expansion at its head. */
export function remember(recent, x) {
  const m = memoryOf(x);
  return m ? [m, ...(Array.isArray(recent) ? recent : []).filter((r) => r && r.fam && r.seed !== m.seed)].slice(0, RECENT_MAX) : (Array.isArray(recent) ? recent : []);
}
/** In how many of the rotated families two expansions differ (of eight: hook, pacing, captions, plate, font, camera, transitions, sound). */
export function divergence(x, y) {
  if (!x || !y) return 0;
  return Object.keys(x.fam).filter((k) => x.fam[k] !== y.fam[k]).length;
}

/**
 * An expansion as it is kept with a video, made safe (it is read back from a saved file): its words cut to length
 * and its parts held to plain values. null when it is not one.
 */
export function cleanExpansion(x) {
  if (!x || typeof x !== 'object' || !x.parts || typeof x.text !== 'string') return null;
  const str = (v, n = 400) => String(v == null ? '' : v).slice(0, n);
  const parts = {};
  for (const k of PARTS) { const p = x.parts[k] || {}; parts[k] = { ...JSON.parse(JSON.stringify(p)), text: str(p.text), from: str(p.from, 8) }; }
  // (5.0) The timing, where the expansion has one (a video expanded before 5.0 has six parts and stays as it is).
  const tm = x.parts[TIMING];
  if (tm && typeof tm === 'object' && typeof tm.text === 'string' && tm.text.trim()) parts[TIMING] = { ...JSON.parse(JSON.stringify(tm)), text: str(tm.text, 900), from: '', timelines: Math.round(clamp(Number(tm.timelines) || 0, 0, 999)), ids: (Array.isArray(tm.ids) ? tm.ids : []).slice(0, 5).map((id) => str(id, 8)) };
  const st = x.studied && typeof x.studied === 'object' ? x.studied : null;
  return {
    v: ENHANCER_VERSION, weak: !!x.weak, why: str(x.why, 16), seed: str(x.seed, 16), locked: !!x.locked, own: str(x.own, 2000), fixed: str(x.fixed, 48), kinds: (Array.isArray(x.kinds) ? x.kinds : []).map((k) => str(k, 24)).slice(0, 3), energy: r2(x.energy),
    footage: str(x.footage, 400), from: (Array.isArray(x.from) ? x.from : []).slice(0, 5).map((f) => ({ id: str(f && f.id, 8), arch: str(f && f.arch, 60), seen: !!(f && f.seen), lends: (Array.isArray(f && f.lends) ? f.lends : []).filter((p) => PARTS.includes(p)) })),
    parts, steer: x.steer && typeof x.steer === 'object' ? JSON.parse(JSON.stringify(x.steer)) : null, fam: x.fam && typeof x.fam === 'object' ? Object.fromEntries(Object.entries(x.fam).map(([k, v]) => [str(k, 16), str(v, 48)])) : {},
    ...(st ? { studied: { total: Math.round(clamp(Number(st.total) || 0, 0, 99999)), looks: Math.round(clamp(Number(st.looks) || 0, 0, 99999)), timelines: Math.round(clamp(Number(st.timelines) || 0, 0, 99999)) } } : null),
    text: str(x.text, 4000), ...(x.edited ? { edited: true } : null), ...(x.off ? { off: true } : null),
  };
}
