// The editor's pass. An AI (or a person) decides what the video says and shows; this file enforces the
// craft rules that are mechanical, the same way every time: tight ends, no jump cuts without a reason,
// a picture change before attention drops, B-roll held long enough to read, cuts on the beat,
// a sound for every move. It is idempotent: running it twice changes nothing the second time.
import { SILENCE } from './silence.js';
import { onsetTrim, pacingReport, HOOK, phaseAt } from './hook.js';
import { intentsOf } from './intent.js';
import { archetypeOf } from './archetypes.js';
import { safeFor } from '../engine/safezones.js';
import { MOTIONS, TRANSITIONS, LAYOUTS, fitOf, flatten, sceneSpans } from '../engine/timeline.js';
import { STYLES, styleOf, paceFor, GRADES, TRANSITION_SECONDS, SOUND_KITS, SFX_LEVEL, SFX_LEVEL_QUIET, FIRST_STYLES, cameraOf } from './styles.js';
import { soundWords } from './soundwords.js';
import { isEnv, isHot, edgeIn, edgeOut } from './edges.js';
import { seedPick, seedFloat, seedInt } from './seed.js';
import { MOTION_FOR, MOTION_IDS, motionStyle, isMotionStyle } from '../engine/mstyle.js';
import { CAPTION_MODES, TEXT_MODES } from '../engine/kit-base.js';
import { musicInfo, musicGrid } from '../audio/music.js';
import { sfxInfo, soundNamed } from '../audio/synth.js';

// 4.2: how loud a template's own cue is, by the kind of moment or the group the effect belongs to (SFX_LEVEL).
const CUE_CLASS = { whip: 'cut', slide: 'cut', zoom: 'cut', flash: 'cut', glitch: 'cut', blur: 'cut', wipe: 'cut', iris: 'cut', broll: 'cut', strap: 'cut', chapter: 'cut', quote: 'cut',
  title: 'land', slam: 'land', punch: 'land', land: 'land', pop: 'pop', sticker: 'pop', callout: 'pop', list: 'click', click: 'click', stat: 'ding', ding: 'ding', end: 'end',
  money: 'money', drop: 'money', up: 'money', sold: 'sold', rise: 'rise' };
const GROUP_CLASS = { Transitions: 'cut', 'Build-ups': 'rise', Impacts: 'land', 'Clicks and pops': 'click', Bells: 'ding', Tech: 'click', Comedy: 'pop', Tension: 'rise', Interface: 'click', Money: 'money', Viral: 'pop' };
import { wordsIn, cutPlan, captionFor, nameFrom, sentenceSnap } from './transcript.js';
import { heardWords, narrationSig, sceneStarts as voiceStarts, narrationWords } from '../voice/track.js';
const narrationWordsOn = (tl) => !!(tl.voice && Array.isArray(tl.voice.lines) && tl.voice.lines.length) && narrationWords(tl).length > 0;
import { cleanProps, isEmptyGraphic, placeholdersIn, overlap } from './text.js';
import { aimFor, layoutAspect } from '../engine/placement.js';
import { assetKind } from '../media/classify.js';
import { isTrack, reframe, usualZoom, usualPlace, zoomCap, fitScale, camAt, boxAt } from '../vision/faces.js';
import { MIN_BROLL, isWant, shots, cleanQuery, isGif, brollFallback } from './broll.js';
import { motionPass, phraseStarts } from './motion.js';
import { findPhrase, syncGraphic, sceneWords } from './sync.js';
import { listTimes, stepTimes } from '../engine/timing.js';
import { kindOfSound } from '../audio/synth-studio.js';
import { AUTO, isCustom, registerDirection } from './custom.js';
import { isLearned, registerLearned } from '../learn/learned.js';
import { isIntensity, startIntensity, intensityMotion } from './intensity.js';
import { applyLook, presetLook } from './captionlook.js';
import { CALM, calmOf, calmZooms, calmShakes, calmTransitions, calmTransition, calmMotions, moveFamily, upscaleCap, zoomFits, isFreeZoom } from './calm.js';

/** 4.4: the move on the speaker that goes with each style camera (the rest leave the speaker still). */
const CAMERA_MOTION = { drift: 'drift', push: 'push', handheld: 'handheld' };
/** 4.4: words a 'snap' camera zooms on: numbers and the words people lean on. */
const KEY_WORD = /^(?:\d[\d.,%$]*|never|always|every|only|best|worst|biggest|huge|secret|truth|wrong|stop|now|free|crazy|insane|instantly|forever|million|billion|thousand|double|half|zero|first|last|nobody|everyone)[.,!?]?$/i;
/** 4.4: the sound moment of each transition the plain rule below does not name (a 4.3 gap: these were silent). */
/** 6.0: effects are rationed: at most `most` in any 10 seconds (0.5 a second), and one sound not again within `repeat` s. */
export const SFX_BUDGET = { perSecond: 0.5, most: 5, repeat: 10 };
const TRANS_SOUND = { 'zoom-blur': 'zoom', 'slide-blur': 'slide', 'light-leak': 'leak', 'tape-stop': 'tape', shutter: 'shutter', spin: 'whip', snap: 'snap', smash: 'smash', slice: 'slice', burn: 'burn', page: 'page', 'camera-blur': 'whip', 'zoom-through': 'zoom', 'mask-wipe': 'wipe', 'paper-tear': 'page', 'luma-fade': '', morph: '' };

export const GRAPHICS = ['title', 'caption', 'lower-third', 'callout', 'stat', 'list', 'quote', 'chapter', 'end-card', 'sticker', 'progress', 'scrim', 'backdrop', 'badge', 'highlight', 'kinetic', 'icon', 'arrow', 'chart', 'meter', 'compare', 'mockup', 'text3d', 'steps', 'spotlight', 'sweep'];
const QUIET_GRAPHICS = new Set(['caption', 'progress', 'scrim', 'backdrop', 'sweep']);
export { MIN_BROLL };

const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && isFinite(Number(v)) ? Number(v) : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
export const hash = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const pick = (list, v, d) => (list.includes(v) ? v : d);
const hex = (v, d) => (typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.trim()) ? v.trim() : d);

let idSeq = 0;
// While a take with a seed is being made or passed, the names given to new things come from the seed too
// (in order), so the same seed and the same cut give the same names, and so the same choices: that is what
// makes a locked seed reproduce a take. `idn` on the timeline is how many names it has used.
let idFrom = null;
function mkId(prefix) {
  if (idFrom) return prefix + hash(idFrom.seed + ':' + prefix + ':' + idFrom.n++).toString(36);
  idSeq = (idSeq + 1) % 1e6;
  return prefix + Date.now().toString(36).slice(-4) + idSeq.toString(36);
}
function withIds(seed, from, fn) {
  const before = idFrom;
  idFrom = seed ? { seed: String(seed), n: from || 0 } : null;
  try { return fn(idFrom); } finally { idFrom = before; }
}

function transition(v) {
  if (!v) return null;
  const type = typeof v === 'string' ? v : v.type;
  if (!type || type === 'cut' || !TRANSITIONS.includes(type)) return null;
  return { type, dur: clamp(num(typeof v === 'object' ? v.dur : undefined, TRANSITION_SECONDS[type] || 0.3), 0.06, 1.5) };
}

/** The look a timeline starts from: the style's own, the brand kit over it, the AI's choices over that. */
/**
 * What a new take is given to draw its own choices from: the seed (a fresh one, or the one the person locked)
 * and, when they chose one, the motion style. A take made before 4.0 has neither and keeps its old look.
 */
export const seeded = (ctx) => {
  // `own`: what this person's takes start with beyond the style's own. It comes from what Rushes learned from
  // their edits (edit/lessons.js) and from a reference style applied to the project (edit/refstyle.js).
  const own = (ctx && ctx.own) || {};
  const ms = ctx && isMotionStyle(ctx.mstyle) ? ctx.mstyle : isMotionStyle(own.mstyle) ? own.mstyle : '';
  // A preset or a lesson sets how loud the effects sit; failing those, the editing theme does (4.3).
  const gain = Number(own.sfxGain) || Number(ctx && styleOf(ctx.style).sfxGain) || 0;
  const flags = {};
  for (const k of ['autoMotion', 'follow', 'pages', 'autoTrans']) if (own.flags && own.flags[k] === false) flags[k] = false;
  return { ...(ctx && isIntensity(ctx.intensity) ? { intensity: ctx.intensity } : null), ...(ctx && ctx.seed ? { seed: String(ctx.seed) } : null), ...(ms ? { mstyle: ms } : null), ...(gain ? { sfxGain: clamp(gain, -12, 12) } : null), ...flags, ...(own.noMusic ? { noMusic: true } : null) };
};
/**
 * A look with the person's own defaults laid over the style's: a grade, a caption look, a headline font, an
 * accent colour. What the cut itself asked for (`asked`) and a brand kit are never replaced by them.
 */
export function lookWith(look, ctx, asked) {
  const o = ctx && ctx.own && ctx.own.look;
  if (!o) return look;
  const a = asked && typeof asked === 'object' ? asked : {};
  const b = (ctx && ctx.brand) || {};
  const out = { ...look };
  if (o.grade && a.grade == null) out.grade = typeof o.grade === 'string' ? (GRADES[o.grade] ? { ...GRADES[o.grade] } : out.grade) : { ...out.grade, ...o.grade };
  if (o.captionMode && !(a.captions || a.captionMode)) out.captionMode = o.captionMode;
  if (o.heading && !a.heading && !b.headingFont) { out.heading = o.heading; out.ownFont = true; }
  if (o.accent && !a.accent && !b.accent) out.accent = o.accent;
  return out;
}

export function lookFor(styleId, brand, over) {
  const st = styleOf(styleId);
  const o = over && typeof over === 'object' ? over : {};
  const b = brand || {};
  const gradeName = typeof o.grade === 'string' && GRADES[o.grade] ? o.grade : st.grade;
  const grade = o.grade && typeof o.grade === 'object' ? { ...GRADES.none, ...o.grade } : { ...GRADES[gradeName] };
  return {
    ink: hex(o.ink, hex(b.ink, st.look.ink)),
    accent: hex(o.accent, hex(b.accent, st.look.accent)),
    bg: hex(o.bg || o.background, hex(b.background, st.look.bg)),
    heading: typeof o.heading === 'string' && o.heading ? o.heading : b.headingFont || st.look.heading,
    body: typeof o.body === 'string' && o.body ? o.body : b.bodyFont || st.look.body,
    upper: typeof o.upper === 'boolean' ? o.upper : st.look.upper,
    captionMode: pick(CAPTION_MODES, o.captions || o.captionMode, st.captions),
    grade,
    // 4.3: what the editing theme says about captions and the surface words sit on. Absent for the six first
    // styles, which draw as they always did.
    ...themeLook(st, o),
  };
}
/** The caption and text fields of a style's look (4.3 themes), with any of them given in `o` taking their place. */
function themeLook(st, o) {
  const out = {};
  const text = typeof o.text === 'string' && TEXT_MODES.includes(o.text) ? o.text : st.text;
  if (text && text !== 'plain') out.text = text;
  const pos = ['bottom', 'lower', 'center', 'upper', 'top'].includes(o.captionPos) ? o.captionPos : st.captionPos;
  if (pos && pos !== 'bottom') out.captionPos = pos;
  const chunk = num(o.captionChunk, num(st.captionChunk, 0));
  if (chunk) out.captionChunk = clamp(Math.round(chunk), 1, 5);
  // 4.4: the case and the face of a style's captions, when it sets them.
  const cs = o.captionCase === 'upper' || o.captionCase === 'sentence' ? o.captionCase : st.captionCase;
  if (cs) out.captionCase = cs;
  if (typeof (o.captionFont ?? st.captionFont) === 'string' && (o.captionFont ?? st.captionFont)) out.captionFont = o.captionFont ?? st.captionFont;
  const size = num(o.captionSize, num(st.captionSize, 0));
  if (size && size !== 1) out.captionSize = clamp(size, 0.6, 1.6);
  if (o.back === true || (o.back !== false && st.back)) out.back = true;
  return out;
}

function mediaIndex(ctx) {
  const map = new Map();
  for (const m of ctx.media || []) {
    map.set(String(m.id), m);
    if (m.key) map.set(String(m.key).toUpperCase(), m);
    if (m.name) map.set(String(m.name).toLowerCase(), m);
  }
  return (ref) => {
    if (ref === undefined || ref === null || ref === '') return null;
    const s = String(ref).trim();
    return map.get(s) || map.get(s.toUpperCase()) || map.get(s.toLowerCase()) || null;
  };
}

/** The most scenes an edit may have, and the longest a scene may be (seconds). An hour of talk, cut tight, is several hundred scenes. */
export const MAX_SCENES = 2000;
export const MAX_SCENE = 7200;
/** The words an item was tied to ("on": "a thousand bucks"), or ''. */
const onWords = (r) => { const v = r && (r.on ?? r.onWords ?? r.when); return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 160) : Array.isArray(v) ? v.map(String).join(' ').trim().slice(0, 160) : ''; };

function zoomsFrom(list) {
  if (!Array.isArray(list)) return undefined;
  // 5.0.1: a zoom is the plan's own (`ai`: the zoom rule of edit/calm.js holds it) unless the edit it was read
  // from says it is the person's (`keep`, which toEdl writes for a zoom made by hand or asked for at a time);
  // `ease: "drift"` is a slow drift, anything else a punch that settles.
  const out = list.filter((z) => z && typeof z === 'object').slice(0, 12).map((z) => ({ at: Math.max(0, r2(num(z.at, 0))), len: clamp(r2(num(z.len, 1.5)), 0.3, 30), scale: clamp(num(z.scale, 1.12), 1.02, 2.5), ...(z.x != null ? { x: clamp(num(z.x, 0.5), 0, 1) } : {}), ...(z.y != null ? { y: clamp(num(z.y, 0.5), 0, 1) } : {}), ...(z.ease === 'drift' ? { ease: 'drift' } : {}), ...(z.keep ? {} : { ai: true }) }));
  return out.length ? out : undefined;
}
function focusFrom(f) {
  return Array.isArray(f) && f.length >= 2 ? [clamp(num(f[0], 0.5), 0, 1), clamp(num(f[1], 0.5), 0, 1)] : undefined;
}

/**
 * Turn the compact edit an AI writes into a stored timeline.
 * ctx: { width, height, fps, style, brand, media: [{ id, key, kind, name, duration, hasAudio, speech }] }
 * Returns { timeline, notes } where notes lists what was dropped or corrected.
 */
export function expandEdl(edl, ctx) {
  return withIds(ctx && ctx.seed, 0, (ids) => { const r = expandEdl0(edl, ctx); if (ids && r && r.timeline) r.timeline.idn = ids.n; return r; });
}
function expandEdl0(edl, ctx) {
  const notes = [];
  const tally = {};
  const say = (k) => { tally[k] = (tally[k] || 0) + 1; };
  const e = edl && typeof edl === 'object' ? edl : {};
  const find = mediaIndex(ctx);
  // A direction Auto gave the video (4.5) stands over a style an AI names in its edit; otherwise the edit's own style may.
  const styleId = isCustom(ctx.style) && STYLES[ctx.style] ? ctx.style : STYLES[e.style] ? e.style : ctx.style || 'clean';
  const tl = { v: 2, fps: ctx.fps || 30, width: ctx.width || 1080, height: ctx.height || 1920, style: styleId, ...seeded(ctx), look: lookWith(lookFor(styleId, ctx.brand, e.look), ctx, e.look), music: null, overlays: [], scenes: [], modules: {} };
  if (typeof e.title === 'string' && e.title.trim()) tl.title = e.title.trim().slice(0, 80);
  // The name of the first chapter of a long video: its start has the title on screen, not a chapter card.
  if (typeof e.opening === 'string' && e.opening.trim()) tl.opening = e.opening.trim().slice(0, 80);
  // Music: a built-in bed by id, one of the person's own tracks by its letter, or none.
  const mu = e.music;
  if (mu === false || mu === 'none' || (mu && mu.bed === 'none')) tl.noMusic = true;
  else if (mu && typeof mu === 'object') {
    const own = find(mu.clip);
    if (own && (own.kind === 'audio' || own.hasAudio)) tl.music = { src: 'media:' + own.id, in: Math.max(0, num(mu.in, 0)), gain: clamp(num(mu.gain, 0), -20, 12), fadeOut: clamp(num(mu.fadeOut, 1.5), 0.2, 8) };
    else if (musicInfo(mu.bed)) tl.music = { src: 'bed:' + mu.bed, variant: Math.max(0, Math.round(num(mu.variant, 0))), gain: clamp(num(mu.gain, 0), -20, 12) };
    else if (mu.bed || mu.clip) notes.push(`Music "${mu.bed || mu.clip}" is not available, so the style's own choice is used.`);
  } else if (typeof mu === 'string' && musicInfo(mu)) tl.music = { src: 'bed:' + mu, variant: 0, gain: 0 };
  for (const o of Array.isArray(e.overlays) ? e.overlays.slice(0, 4) : []) {
    const g = graphicFrom(o, notes);
    // Marked as the AI's: a caption overlay of its own gives way to the captions made from the speech.
    if (g) tl.overlays.push({ id: g.id, kind: g.kind, props: g.props, by: 'ai' });
  }
  let n = 0;
  // Things an AI tied to words ("on") that are not said in their scene.
  let missed = 0;
  for (const raw of Array.isArray(e.scenes) ? e.scenes.slice(0, MAX_SCENES) : []) {
    if (!raw || typeof raw !== 'object') continue;
    n++;
    const s = { id: mkId('s'), name: String(raw.name || `Scene ${n}`).slice(0, 60), len: 0, a: null, b: [], g: [], sfx: [] };
    const a = raw.a && typeof raw.a === 'object' ? raw.a : null;
    let speed = 1;
    if (a) {
      const m = find(a.clip ?? a.media);
      if (!m) notes.push(`Scene "${s.name}" asked for footage "${a.clip ?? a.media}", which is not in the media list.`);
      else if (m.kind === 'audio') notes.push(`Scene "${s.name}" used a sound file as footage.`);
      else {
        speed = clamp(num(a.speed, 1), 0.25, 4);
        s.a = { media: m.id, in: Math.max(0, r3(num(a.in, 0))), speed, fit: fitOf(a.fit), motion: pick(MOTIONS, a.motion, 'none'), layout: pick(LAYOUTS, a.layout, 'full') };
        const f = focusFrom(a.focus); if (f) { s.a.focus = f; s.a.aimBy = 'ai'; }
        if (a.scale != null) s.a.scale = clamp(num(a.scale, 1), 0.5, 3);
        // (5.0.1: marked as the plan's own, so the zoom rule holds them like Rushes' own. A zoom made by hand has no mark.)
        const z = zoomsFrom(a.zooms); if (z) s.a.zooms = z;
        const t = transition(a.t ?? a.tIn ?? raw.t); if (t) s.a.tIn = t;
        if (a.mute) s.a.mute = true;
        if (a.gain != null) s.a.gain = clamp(num(a.gain, 0), -30, 12);
        if (a.lead) s.a.lead = clamp(num(a.lead, 0), 0, 1.5);
        if (a.tail) s.a.tail = clamp(num(a.tail, 0), 0, 1.5);
        if (a.keep) s.a.keep = true;
      }
    }
    let len = num(raw.len ?? raw.seconds, 0);
    if (!(len > 0) && a && num(a.out, 0) > num(a.in, 0)) len = (num(a.out, 0) - num(a.in, 0)) / speed;
    s.len = clamp(r3(len > 0 ? len : 3), 0.3, MAX_SCENE);
    // What is said under this scene, when its footage has a transcript: things can be put "on" words.
    const heard = s.a ? find(s.a.media) : null;
    const said = heard && Array.isArray(heard.words) && heard.words.length ? heard.words : null;
    /** Seconds from the start of the scene at which a phrase is said, or null. */
    const whenSaid = (phrase, near) => {
      if (!said || !phrase) return null;
      const hit = findPhrase(said, phrase, { from: s.a.in - 0.25, to: s.a.in + s.len * speed + 0.25, near: near != null && num(near, 0) > 0 ? s.a.in + num(near, 0) * speed : null });
      return hit ? Math.max(0, r3((hit.t0 - s.a.in) / speed)) : null;
    };
    if (raw.bg) { const c = hex(raw.bg, ''); if (c) s.bg = c; }
    if (raw.hush) s.hush = clamp(num(raw.hush === true ? 0.6 : raw.hush, 0.6), 0.2, 1.5);
    for (const rb of Array.isArray(raw.b) ? raw.b.slice(0, 12) : []) {
      if (!rb || typeof rb !== 'object') continue;
      // B-roll is one of the person's clips, by letter, or a picture asked for in words ("find"): a slot that
      // Rushes fills from the stock libraries.
      const m = find(rb.clip ?? rb.media);
      const own = m && m.kind !== 'audio' ? m : null;
      const want = own ? '' : cleanQuery(rb.find ?? rb.search ?? rb.query);
      if (!own && !want) { notes.push(`B-roll "${rb.clip ?? rb.media}" in "${s.name}" is not in the media list.`); continue; }
      let at = Math.max(0, r3(num(rb.at, 0))), sync = false;
      const phrase = onWords(rb);
      if (phrase) {
        const t = whenSaid(phrase, rb.at);
        if (t != null) { at = t; sync = true; }
        else if (rb.at == null) { missed++; continue; }
      }
      const b = { id: mkId('b'), ...(own ? { media: own.id } : { find: want }), at, len: clamp(r3(num(rb.len, own ? MIN_BROLL : MIN_BROLL + 1)), own ? 0.3 : MIN_BROLL, 600), in: own ? Math.max(0, r3(num(rb.in, 0))) : 0, speed: own ? clamp(num(rb.speed, 1), 0.25, 4) : 1, fit: fitOf(rb.fit), motion: pick(MOTIONS, rb.motion, 'push'), layout: pick(LAYOUTS, rb.layout, 'full') };
      if (!own) { b.by = 'ai'; if (rb.want === 'video' || rb.want === 'image') b.want = rb.want; }
      if (sync) b.sync = true;
      const f = focusFrom(rb.focus); if (f) { b.focus = f; b.aimBy = 'ai'; }
      const ti = transition(rb.t ?? rb.tIn); if (ti) b.tIn = ti;
      const to = transition(rb.out ?? rb.tOut); if (to) b.tOut = to;
      if (rb.sound || rb.audio) b.audio = true;
      const z = zoomsFrom(rb.zooms); if (z) b.zooms = z;
      s.b.push(b);
    }
    for (const rg of Array.isArray(raw.g) ? raw.g.slice(0, 16) : []) {
      const g = graphicFrom(rg, notes, s.name);
      if (!g) continue;
      if (g.kind === 'caption') {
        const why = captionVerdict(g, s, s.a ? find(s.a.media) : null, ctx);
        if (why === 'transcript') { say('capTranscript'); continue; }
        if (why === 'unheard') { say('capUnheard'); continue; }
        if (why === 'mine') delete g.by;
      } else if (said) {
        // A graphic lands on the words it belongs to. Kinetic words show what is said, so they find their own.
        const phrase = onWords(rg);
        if (phrase) {
          const r = syncGraphic(g, phrase, s.a, s.len, said);
          if (r.found) { g.at = r.at; g.sync = true; }
          else if (rg.at == null) { missed++; continue; }
        } else if (g.kind === 'kinetic' && g.props && g.props.text) {
          const r = syncGraphic(g, g.props.text, s.a, s.len, said, 0.8);
          if (r.found) { g.at = r.at; g.sync = true; }
        }
      }
      s.g.push(g);
    }
    for (const rx of Array.isArray(raw.sfx) ? raw.sfx.slice(0, 16) : []) {
      const named = rx && (rx.s || rx.sound || rx.id);
      if (!named) continue;
      // The request does not carry the list of sounds: a name in plain words is matched to the nearest one here.
      const id = /^media:\w+$/.test(String(named)) ? String(named) : soundNamed(named, { loose: true });
      if (!id) { notes.push(`There is no sound effect called "${named}".`); continue; }
      let at = Math.max(0, r3(num(rx.at, 0))), sync = false;
      const phrase = onWords(rx);
      if (phrase) {
        const t = whenSaid(phrase, rx.at);
        if (t != null) { at = t; sync = true; }
        else if (rx.at == null) { missed++; continue; }
      }
      // A sound an AI wrote: the pass keeps it only where something happens (or on the words it was tied to).
      s.sfx.push({ id: mkId('x'), s: String(id), at, gain: clamp(num(rx.gain, 0), -24, 12), by: 'ai', ...(sync ? { sync: true } : {}) });
    }
    tl.scenes.push(s);
  }
  // Whole sentences: where the AI's cut landed a few words inside one, the sentence is finished, unless
  // another scene already plays that stretch (then the split is the AI's own, and the words would repeat).
  for (let i = 0; i < tl.scenes.length; i++) {
    const s = tl.scenes[i], a = s.a;
    if (!a || a.keep || a.mute) continue;
    const m = find(a.media);
    if (!m || !Array.isArray(m.words) || !m.words.length) continue;
    const end = a.in + s.len * a.speed;
    const snap = sentenceSnap(m.words, a.in, end);
    if (!snap) continue;
    const others = tl.scenes.filter((x, j) => j !== i && x.a && x.a.media === a.media).map((x) => [x.a.in, x.a.in + x.len * x.a.speed]);
    let [from, to] = snap;
    if (from < a.in && others.some(([p, q]) => q > from + 0.05 && p < a.in - 0.05)) from = a.in;
    if (to > end && others.some(([p, q]) => p < to - 0.05 && q > end + 0.05)) to = end;
    if (m.duration > 0) to = Math.min(to, m.duration);
    if (Math.abs(from - a.in) < 0.004 && Math.abs(to - end) < 0.004) continue;
    const cut = (from - a.in) / a.speed;
    a.in = r3(from);
    s.len = clamp(r3((to - from) / a.speed), 0.3, MAX_SCENE);
    if (Math.abs(cut) > 0.004) shiftItems(s, cut);
    say('sentence');
  }
  if (missed) notes.push(`${missed} thing${missed === 1 ? ' was' : 's were'} meant to land on words that are not said in ${missed === 1 ? 'its' : 'their'} scene, and ${missed === 1 ? 'was' : 'were'} left out.`);
  if (tally.sentence) notes.push(`Finished ${tally.sentence} sentence${tally.sentence === 1 ? '' : 's'} that a cut had landed inside.`);
  if (tally.capTranscript) notes.push(`Left out ${tally.capTranscript} caption${tally.capTranscript === 1 ? '' : 's'} the AI wrote: captions for transcribed speech come from the transcript, word for word.`);
  if (tally.capUnheard) notes.push(`Left out ${tally.capUnheard} caption${tally.capUnheard === 1 ? '' : 's'} the AI wrote for speech nobody has transcribed: it had not heard the words, so they would have been a guess.`);
  return { timeline: tl, notes };
}

/**
 * May this caption stay? A caption says "this is what is being said", so over a voice it must come from the
 * transcript (Rushes writes those itself) or from words the person gave. Returns 'keep', 'mine' (the person
 * typed it), 'transcript' (leave it to the transcript) or 'unheard' (a guess: drop it).
 */
function captionVerdict(g, s, m, ctx) {
  const p = g.props || {};
  const text = String(p.text || (Array.isArray(p.words) ? p.words.map((w) => (w && w.w) || '').join(' ') : '')).trim();
  const typed = ctx && ctx.typed;
  if (typed && text && typed.has(captionKey(text))) return 'mine';
  // No voice under it (a graphics scene, a photo, a silent or muted clip): these are just words on screen.
  if (!s.a || !m || m.kind !== 'video' || m.hasAudio === false || s.a.mute) return 'keep';
  if (Array.isArray(m.words) && m.words.length) return 'transcript';
  if (Array.isArray(m.speech) && !m.speech.length) return 'keep';
  const own = [m.note, ctx && ctx.brief].filter(Boolean).join('\n');
  return own && overlap(text, own) >= 0.6 ? 'keep' : 'unheard';
}
export const captionKey = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The captions a person typed themselves in a timeline, as keys: an AI revision may hand these back unchanged. */
export function typedCaptions(tl) {
  const out = new Set();
  for (const s of (tl && tl.scenes) || []) for (const g of s.g || []) if (g.kind === 'caption' && !g.auto && g.by !== 'ai' && g.props && g.props.text) out.add(captionKey(g.props.text));
  return out;
}

// Other names an AI reaches for: [the kit's own field, ...what it is also called]. The first that has a value is used.
const ALIASES = {
  title: [['text', 'title', 'heading', 'headline', 'content', 'label'], ['sub', 'subtitle', 'subheading', 'tagline'], ['kicker', 'eyebrow', 'overline']],
  caption: [['text', 'caption', 'content', 'sentence', 'line']],
  'lower-third': [['name', 'text', 'title'], ['role', 'subtitle', 'sub', 'job', 'title', 'description']],
  callout: [['text', 'label', 'title', 'content']],
  stat: [['value', 'number', 'amount', 'figure'], ['label', 'text', 'title', 'caption']],
  list: [['items', 'points', 'bullets', 'lines', 'list'], ['title', 'heading', 'text']],
  quote: [['text', 'quote', 'content', 'line'], ['by', 'author', 'who', 'attribution', 'source']],
  chapter: [['title', 'text', 'name', 'heading'], ['index', 'number', 'n']],
  'end-card': [['title', 'text', 'heading', 'headline'], ['button', 'cta', 'action'], ['handle', 'link', 'url', 'username']],
  sticker: [['text', 'label', 'word']],
  badge: [['text', 'value', 'title', 'word', 'content']],
  highlight: [['text', 'title', 'headline', 'content', 'value'], ['label', 'kicker', 'eyebrow'], ['sub', 'subtitle', 'caption']],
  kinetic: [['text', 'phrase', 'line', 'content', 'title'], ['emphasis', 'highlight', 'strong', 'accentWord']],
  text3d: [['text', 'phrase', 'line', 'content', 'title', 'heading', 'headline', 'label'], ['emphasis', 'highlight', 'strong', 'accentWord']],
  icon: [['name', 'icon', 'symbol', 'glyph'], ['label', 'text', 'title']],
  arrow: [['label', 'text', 'title']],
  chart: [['values', 'data', 'numbers', 'series'], ['labels', 'categories', 'names'], ['title', 'text', 'heading']],
  meter: [['value', 'percent', 'progress', 'amount'], ['label', 'text', 'title']],
  compare: [['left', 'a', 'first', 'before', 'leftLabel'], ['right', 'b', 'second', 'after', 'rightLabel'], ['leftValue', 'aValue', 'from', 'was', 'old'], ['rightValue', 'bValue', 'to', 'now', 'new'], ['title', 'heading', 'text']],
  mockup: [['text', 'headline', 'heading', 'content'], ['title', 'app', 'name'], ['button', 'cta', 'action'], ['lines', 'items', 'rows']],
  steps: [['items', 'steps', 'stages', 'points', 'labels', 'list'], ['title', 'heading', 'text'], ['active', 'current', 'step', 'at']],
  spotlight: [['label', 'text', 'title', 'caption']],
};
const filled = (v) => (Array.isArray(v) ? v.length > 0 : typeof v === 'number' ? isFinite(v) : typeof v === 'string' ? v.trim() !== '' : false);

const RESERVED = new Set(['kind', 'at', 'len', 'props', 'id', 'on']);
const KIND_ALSO = { 'step-bar': 'steps', 'timeline-bar': 'steps', 'progress-steps': 'steps', stepper: 'steps', 'light-sweep': 'sweep', shine: 'sweep', 'spot-light': 'spotlight', '3d-text': 'text3d', 'text-3d': 'text3d', '3d-title': 'text3d', 'depth-text': 'text3d', '3d-words': 'text3d' };
const MODES = { compare: ['vs', 'scale', 'bars', 'price'], mockup: ['window', 'phone', 'toast'], stat: ['plain', 'card', 'ring', 'roll'], list: ['panel', 'cards'], meter: ['bar', 'ring'], kinetic: ['pop', 'stack', 'slide', 'reveal', 'pills'], 'lower-third': ['bar', 'glass'], chapter: ['page', 'line'], caption: ['pop', 'karaoke', 'block', 'clean'], text3d: ['extrude', 'tilt', 'neon', 'pop'] };
function graphicFrom(rg, notes, where) {
  if (!rg || typeof rg !== 'object') return null;
  let kind = String(rg.kind || '').toLowerCase().replace(/[_ ]/g, '-');
  // (5.0: the words with depth, by the names people and models give them.)
  if (KIND_ALSO[kind]) kind = KIND_ALSO[kind];
  if (!GRAPHICS.includes(kind)) { if (rg.kind) notes.push(`"${rg.kind}"${where ? ` in "${where}"` : ''} is not a graphic in the kit.`); return null; }
  let props = rg.props && typeof rg.props === 'object' ? { ...rg.props } : {};
  for (const k of Object.keys(rg)) if (!RESERVED.has(k)) props[k] = rg[k];
  try { props = JSON.parse(JSON.stringify(props)); } catch { props = {}; }
  // "look" is the name of the video's own look (its colours and fonts), which every graphic is handed. An AI
  // that writes look: "card" means the graphic's variant, which the kit calls "mode".
  for (const k of ['look', 'variant', 'style']) { if (typeof props[k] === 'string' && props.mode == null && MODES[kind] && MODES[kind].includes(props[k])) props.mode = props[k]; if (k !== 'look') { if (typeof props[k] === 'string' && MODES[kind]) delete props[k]; } }
  delete props.look;
  const rows = ALIASES[kind] || [];
  const heads = new Set(rows.map((r) => r[0]));
  const used = new Set();
  for (const [field, ...also] of rows) {
    if (filled(props[field])) continue;
    const from = also.find((k) => !used.has(k) && !heads.has(k) && filled(props[k]));
    if (from) { props[field] = props[from]; used.add(from); }
  }
  for (const [, ...also] of rows) for (const k of also) if (!heads.has(k)) delete props[k];
  if (kind === 'list' && typeof props.items === 'string') props.items = props.items.split(/\n|;|•/).map((x) => x.trim()).filter(Boolean);
  if (kind === 'stat' && typeof props.value === 'string') {
    // "87%", "$1,200", "3x": the number is counted up, what stands around it is kept beside it.
    const m = /^([^\d+-]*)([+-]?\d[\d,]*(?:\.\d+)?)\s*(.*)$/.exec(props.value.trim());
    if (m) { props.value = Number(m[2].replace(/,/g, '')); if (m[1].trim() && !filled(props.prefix)) props.prefix = m[1].trim(); if (m[3].trim() && !filled(props.suffix)) props.suffix = m[3].trim().slice(0, 12); if (/\./.test(m[2]) && props.decimals == null) props.decimals = Math.min(2, m[2].split('.')[1].length); }
  }
  // Stand-in words ("Your title", "Caption text") are not words. A graphic left with nothing to say is not placed.
  const stand = placeholdersIn(kind, props);
  props = cleanProps(kind, props);
  if (isEmptyGraphic(kind, props)) {
    notes.push(stand.length ? `Left out a ${kind}${where ? ` in "${where}"` : ''} whose text was a stand-in ("${String(stand[0]).slice(0, 40)}").` : `Left out a ${kind}${where ? ` in "${where}"` : ''} that had no words.`);
    return null;
  }
  return { id: mkId('g'), kind, at: Math.max(0, r3(num(rg.at, 0))), len: rg.len == null ? null : clamp(r3(num(rg.len, 2)), 0.2, 600), by: 'ai', props };
}

/** One kit graphic from what an AI (or a quick prompt) wrote: cleaned, checked, or null when it has nothing to show. */
export function graphicOf(raw, notes = []) { return graphicFrom(raw, notes); }
/** A transition by name ("whip-left") as the timeline stores it, or null for a plain cut or an unknown name. */
export const transitionOf = (v) => transition(v);

// =====================================================================================================
// expandEdl: the two lines 3.2 changed that are known word for word (B-roll slot, AI sound)
// =====================================================================================================
//      const b = { id: mkId('b'), ...(m ? { media: m.id } : { find: want, by: 'ai' }), at: Math.max(0, r3(num(rb.at, 0))), len: clamp(r3(num(rb.len, m ? MIN_BROLL : MIN_BROLL + 1)), 0.3, 600), in: Math.max(0, r3(num(rb.in, 0))), speed: clamp(num(rb.speed, 1), 0.25, 4), fit: fitOf(rb.fit), motion: pick(MOTIONS, rb.motion, 'push'), layout: pick(LAYOUTS, rb.layout, 'full') };
//      const ti = transition(rb.t ?? rb.tIn); if (ti) b.tIn = ti;
//      const x = { id: mkId('x'), s: String(id), at: Math.max(0, r3(num(rx.at, 0))), gain: clamp(num(rx.gain, 0), -24, 12), by: 'ai' };
//   (sentenceSnap(m.words, a.in, end) is applied to each spoken scene of an AI cut, as in 3.1.)

/** The compact form of a timeline (or of some of its scenes) for sending to an AI. */
export function toEdl(tl, ctx, { only = null, keepAuto = false } = {}) {
  const keyOf = new Map((ctx.media || []).map((m) => [m.id, m.key || m.id]));
  const tr = (t) => (t ? (Math.abs(t.dur - (TRANSITION_SECONDS[t.type] || 0.3)) < 0.02 ? t.type : { type: t.type, dur: r2(t.dur) }) : undefined);
  const scenes = [];
  for (const s of tl.scenes) {
    if (only && !only.includes(s.id)) continue;
    const o = { name: s.name, len: r2(s.len) };
    if (s.a) {
      const a = s.a;
      o.a = { clip: keyOf.get(a.media) || a.media, in: r2(a.in) };
      if (a.speed && a.speed !== 1) o.a.speed = a.speed;
      if (a.motion && a.motion !== 'none') o.a.motion = a.motion;
      if (a.fit && a.fit !== 'cover') o.a.fit = a.fit;
      if (a.layout && a.layout !== 'full') o.a.layout = a.layout;
      if (a.focus) o.a.focus = a.focus;
      if (a.scale && a.scale !== 1 && !a.autoScale) o.a.scale = a.scale;
      const z = (a.zooms || []).filter((x) => keepAuto || !x.auto).map((x) => ({ at: x.at, len: x.len, scale: x.scale, ...(x.x != null ? { x: x.x } : {}), ...(x.y != null ? { y: x.y } : {}), ...(x.ease === 'drift' ? { ease: 'drift' } : {}), ...(!x.ai && !x.auto ? { keep: 1 } : {}) }));
      if (z.length) o.a.zooms = z;
      if (a.tIn) o.a.t = tr(a.tIn);
      if (a.mute) o.a.mute = true;
      if (a.lead) o.a.lead = a.lead;
      if (a.tail) o.a.tail = a.tail;
      if (a.keep) o.a.keep = true;
    }
    if (s.bg) o.bg = s.bg;
    if (s.hush) o.hush = s.hush;
    if ((s.b || []).length) o.b = s.b.map((b) => {
      // A slot (a picture asked for in words, not found yet) goes back as what was asked for.
      if (!b.media) return { find: b.find, at: r2(b.at), len: r2(b.len), ...(b.layout && b.layout !== 'full' ? { layout: b.layout } : {}) };
      const x = { clip: keyOf.get(b.media) || b.media, at: r2(b.at), len: r2(b.len) };
      if (b.in) x.in = r2(b.in);
      if (b.speed && b.speed !== 1) x.speed = b.speed;
      if (b.motion && b.motion !== 'push') x.motion = b.motion;
      if (b.layout && b.layout !== 'full') x.layout = b.layout;
      if (b.fit && b.fit !== 'cover') x.fit = b.fit;
      if (b.tIn) x.t = tr(b.tIn);
      if (b.tOut) x.out = tr(b.tOut);
      if (b.audio) x.sound = true;
      return x;
    });
    const gs = (s.g || []).filter((g) => keepAuto || !g.auto);
    if (gs.length) o.g = gs.map((g) => { const { words: _w, src: _s, ...props } = g.props || {}; return { kind: g.kind, at: r2(g.at), ...(g.len != null ? { len: r2(g.len) } : {}), ...props }; });
    const fx = (s.sfx || []).filter((x) => keepAuto || !x.auto);
    if (fx.length) o.sfx = fx.map((x) => ({ s: x.s, at: r2(x.at), ...(x.gain ? { gain: x.gain } : {}) }));
    scenes.push(o);
  }
  const out = { style: tl.style, scenes };
  if (!only) {
    out.look = { ink: tl.look.ink, accent: tl.look.accent, bg: tl.look.bg, heading: tl.look.heading, body: tl.look.body, captions: tl.look.captionMode };
    out.music = tl.noMusic ? 'none' : tl.music ? (tl.music.src.startsWith('bed:') ? { bed: tl.music.src.slice(4) } : { clip: keyOf.get(tl.music.src.slice(6)) || tl.music.src.slice(6) }) : null;
    if ((tl.overlays || []).length) out.overlays = tl.overlays.map((g) => ({ kind: g.kind, ...(g.props || {}) }));
  }
  return out;
}

// ---- the pass ----------------------------------------------------------------------------------

const TIGHT = { funny: [0.2, 0.25], energy: [0.2, 0.25], clean: [0.25, 0.35], formal: [0.4, 0.6], documentary: [0.45, 0.7], cinematic: [0.8, 1.2] };
/** The longest pause the cutter leaves between two words in a style, in seconds: anything longer is cut out. (5.1: the review of uncertain moments asks about the ones that were close to it.) */
export const pauseFor = (style) => { const st = styleOf(style); return TIGHT[style] ? TIGHT[style][1] + 0.1 : st.tight ? st.tight[1] + 0.1 : 0.45; };

function speechIn(m, a, b) {
  return ((m && m.speech) || []).filter((s) => s[1] > a + 0.02 && s[0] < b - 0.02);
}

function shiftItems(scene, delta) {
  // Keep everything inside the scene in step when its start moves by `delta` seconds.
  for (const key of ['b', 'g', 'sfx']) for (const it of scene[key] || []) it.at = Math.max(0, r3(it.at - delta));
  if (scene.a && scene.a.zooms) for (const z of scene.a.zooms) z.at = Math.max(0, r3(z.at - delta));
}

function starts(tl) {
  const out = [];
  let t = 0;
  for (const s of tl.scenes) { out.push(t); t += s.len; }
  out.push(t);
  return out;
}

function gridFor(tl, ctx, total) {
  if (tl.music && tl.music.src.startsWith('bed:')) return musicGrid(tl.music.src.slice(4), total, tl.music.variant || 0);
  if (tl.music && tl.music.src.startsWith('media:')) {
    const m = (ctx.media || []).find((x) => x.id === tl.music.src.slice(6));
    const off = tl.music.in || 0;
    if (m && m.bpm > 0) {
      const step = 60 / m.bpm;
      const beats = [];
      // Beats sit at beat0 + k * step in the track; the edit starts `off` seconds into it.
      const first = (m.beat0 || 0) + Math.ceil((off - (m.beat0 || 0)) / step - 1e-9) * step - off;
      for (let t = first; t <= total + 1e-6 && beats.length < 6000; t += step) beats.push(Math.max(0, Math.round(t * 1000) / 1000));
      return { bpm: m.bpm, beats, downbeats: beats.filter((_, i) => i % 4 === 0), endAt: total };
    }
  }
  return null;
}

function nearest(t, points, tol) {
  let best = t, d = tol;
  for (const p of points) { const e = Math.abs(p - t); if (e <= d) { d = e; best = p; } }
  return best;
}

/**
 * Enforce the mechanical craft rules. Returns { timeline, report } where report says in plain words what changed.
 * ctx: { media, style?, salt (stable per project), recent: { sfx: [], music: [] }, autoMusic }
 */
export function editorsPass(input, ctx = {}) {
  return withIds(input && input.seed, (input && input.idn) || 0, (ids) => { const r = editorsPass0(input, ctx); if (ids && r && r.timeline) r.timeline.idn = ids.n; return r; });
}
/**
 * A video made only of custom-code graphics: one scene with one (a template, a coded video), or, since 4.6, several
 * scenes that each show a custom graphic and nothing else (a template's demo: several of its moments in a row).
 */
function isCodeVideo(tl) {
  const sc = tl.scenes || [];
  if (sc.length === 1) return !sc[0].a && (sc[0].g || []).some((g) => g.kind === 'code');
  return sc.length > 1 && sc.every((s) => !s.a && !(s.b || []).length && (s.g || []).some((g) => g.kind === 'code'));
}
function editorsPass0(input, ctx = {}) {
  const tl = JSON.parse(JSON.stringify(input));
  // 5.1: what the take's intensity sets, the first time the take meets it (edit/intensity.js).
  // Its caption style is for a take whose editing style has plain captions (pop or clean). A style with a caption
  // design of its own, a direction an AI invented and a learned style keep theirs.
  if (tl.intensity) {
    const plain = (m) => !m || m === 'pop' || m === 'clean';
    const own = !!tl.custom || !STYLES[tl.style] || isCustom(tl.style) || isLearned(tl.style) || !plain(STYLES[tl.style] && STYLES[tl.style].captions) || !plain(tl.look && tl.look.captionMode);
    startIntensity(tl, own ? null : (look, id) => applyLook(look, presetLook(id)));
  }
  // 4.5: a take made with Auto carries the direction it was given (custom.js), which is made a style again here
  // (the take may come from a project opened since); a take of one of the 54 styles carries none.
  if (!STYLES[tl.style] && (isCustom(tl.style) || tl.style === AUTO) && tl.custom) { try { tl.style = registerDirection(tl.custom); } catch { /* falls back below */ } }
  if (!STYLES[tl.style] && (isCustom(tl.style) || tl.style === AUTO) && STYLES[ctx.style]) tl.style = ctx.style;
  if (isCustom(tl.style) && STYLES[tl.style] && STYLES[tl.style].direction) tl.custom = STYLES[tl.style].direction; else delete tl.custom;
  // 4.7: a take cut in a learned style carries a small copy of it the same way, so it is a style again wherever the
  // take is opened (another computer, or after the style was removed from the list).
  if (!STYLES[tl.style] && isLearned(tl.style) && tl.learned) { try { registerLearned(tl.learned); } catch { /* falls back below */ } }
  if (!STYLES[tl.style] && isLearned(tl.style)) tl.style = STYLES[ctx.style] ? ctx.style : 'clean';
  if (isLearned(tl.style) && STYLES[tl.style] && STYLES[tl.style].learned) tl.learned = STYLES[tl.style].learned; else delete tl.learned;
  const report = [];
  const count = {};
  const say = (k) => { count[k] = (count[k] || 0) + 1; };
  const media = new Map((ctx.media || []).map((m) => [m.id, m]));
  const styleId = STYLES[tl.style] ? tl.style : 'clean';
  const st = styleOf(styleId);
  // 5.0.1: what the person's own words allow that is not calm (a shake, a flash or a glitch by name): edit/calm.js.
  // The window reads it from the brief, the Director and the notes each time; a caller that says nothing leaves
  // what the take already carries.
  if (ctx.asked && typeof ctx.asked === 'object') {
    const a = {};
    if (ctx.asked.shake) a.shake = true;
    if (Array.isArray(ctx.asked.effects) && ctx.asked.effects.length) a.effects = ctx.asked.effects.filter((x) => typeof x === 'string').slice(0, 4);
    // 5.1: and a pan, a drift, a floating card or a hand-held feel, asked for by name.
    if (Array.isArray(ctx.asked.moves) && ctx.asked.moves.length) a.moves = ctx.asked.moves.filter((x) => typeof x === 'string').slice(0, 4);
    if (Object.keys(a).length) tl.asked = a; else delete tl.asked;
  }
  const kit = SOUND_KITS[st.kit] || SOUND_KITS.default;
  // A reference video sets the pace when there is one; otherwise the style and format do.
  if (!tl.pace && Array.isArray(ctx.pace)) tl.pace = [Number(ctx.pace[0]) || 1.5, Number(ctx.pace[1]) || 3.5];
  const [paceMin, paceMax] = tl.pace || paceFor(styleId, tl.width, tl.height);
  // Every choice the pass makes by itself is drawn from the take's seed (seed.js), so two takes differ and one
  // take never changes its mind. A take from before 4.0 has no seed: it draws from the project, as it always did.
  const salt = String(tl.seed || ctx.salt || 'rushes');
  tl.scenes = (tl.scenes || []).filter((s) => s && typeof s === 'object');
  if (!tl.look) tl.look = lookFor(styleId, ctx.brand, null);
  // The motion style: the one the person chose, else the seed's pick among those that suit the editing style.
  // It brings its own type, unless the brand kit or the person has named the fonts.
  if (tl.seed || isMotionStyle(tl.mstyle)) {
    // The seed's pick is among the motion styles the project's preset allows, else those that suit the editing style.
    const allowed = ctx.own && Array.isArray(ctx.own.motions) ? ctx.own.motions.filter(isMotionStyle) : [];
    const motion = isMotionStyle(tl.mstyle) ? tl.mstyle : seedPick(allowed.length ? allowed : MOTION_FOR[styleId] || MOTION_IDS, tl.seed, 'motion');
    const ms = motionStyle(motion);
    const branded = !!(ctx.brand && (ctx.brand.headingFont || ctx.brand.bodyFont));
    const free = !branded && !tl.look.ownFont && (!tl.look.autoFont || tl.look.heading === tl.look.autoFont || tl.look.heading === st.look.heading);
    // A 4.3 theme's font pairing is part of what it is: its motion style moves the words but does not change their face.
    const ownType = !FIRST_STYLES.includes(styleId);
    const type = free ? (ms.heading && !ownType ? { heading: ms.heading, body: ms.body, upper: !!ms.upper, autoFont: ms.heading } : { heading: st.look.heading, body: st.look.body, upper: st.look.upper, autoFont: st.look.heading }) : null;
    tl.look = { ...tl.look, motion, seed: String(tl.seed || salt), ...type };
  }
  const codeOnly = isCodeVideo(tl);

  // The sound each moment was given on an earlier pass. A moment keeps its sound, so a change in one place
  // never changes what is heard in another.
  const hadSound = new Map();
  for (const s of tl.scenes) for (const x of Array.isArray(s.sfx) ? s.sfx : []) if (x && x.auto && x.id && x.s) hadSound.set(x.id, x.s);

  // 1. Everything must exist and fit the footage it points at.
  for (const s of tl.scenes) {
    s.id = s.id || mkId('s');
    s.len = clamp(num(s.len, 3), 0.3, MAX_SCENE);
    s.b = Array.isArray(s.b) ? s.b : [];
    s.g = Array.isArray(s.g) ? s.g : [];
    s.sfx = (Array.isArray(s.sfx) ? s.sfx : []).filter((x) => x && !x.auto);
    if (s.a) {
      const m = media.get(s.a.media);
      const a = s.a;
      a.in = Math.max(0, num(a.in, 0));
      a.speed = clamp(num(a.speed, 1), 0.25, 4);
      if (a.zooms) a.zooms = a.zooms.filter((z) => z && !z.auto);
      if (m && m.kind === 'video' && m.duration > 0) {
        if (a.in > m.duration - 0.3) { a.in = Math.max(0, m.duration - Math.min(m.duration, s.len * a.speed)); say('fit'); }
        const room = (m.duration - a.in) / a.speed;
        if (s.len > room + 0.02) { s.len = Math.max(0.3, r3(room)); say('fit'); }
      }
    }
    // B-roll is a clip, or a slot: a picture asked for in words that is still to be found.
    s.b = s.b.filter((b) => b && (b.media || isWant(b)));
    for (const b of s.b) {
      b.id = b.id || mkId('b');
      b.at = Math.max(0, num(b.at, 0));
      b.len = Math.max(0.3, num(b.len, MIN_BROLL));
      b.in = Math.max(0, num(b.in, 0));
      b.speed = clamp(num(b.speed, 1), 0.25, 4);
    }
    for (const g of s.g) { g.id = g.id || mkId('g'); g.at = clamp(num(g.at, 0), 0, Math.max(0, s.len - 0.1)); }
    for (const x of s.sfx) { x.id = x.id || mkId('x'); x.at = clamp(num(x.at, 0), 0, s.len); }
  }
  tl.scenes = tl.scenes.filter((s) => s.len >= 0.3);

  // 1b. What the editing theme says about the camera on the speaker and the way its graphics sit (4.3): the
  //     handheld feel of UGC, the setup line at the top of a POV video, the newsroom's data cards. Only what the
  //     pass set itself is changed again when the style changes; a choice the person or the AI made stays.
  for (const s of tl.scenes) {
    const a = s.a;
    const m = a && media.get(a.media);
    if (a && m && m.kind === 'video') {
      // 4.4 put a style's camera (a slow drift, a slow push, a handheld feel) on every shot of the speaker. With a
      // cut every few seconds that is a frame that never holds still and a change of size at every cut, so 5.1
      // does it only where the person's own words ask for that move by name; otherwise the speaker's shot rests.
      const styleWant = st.aMotion || CAMERA_MOTION[cameraOf(styleId)] || '';
      const want = styleWant && tl.asked && Array.isArray(tl.asked.moves) && tl.asked.moves.includes(moveFamily(styleWant)) ? styleWant : '';
      if (want && (!a.motion || a.motion === 'none')) { a.motion = want; a.autoMo = true; }
      else if (a.autoMo && a.motion !== want) { a.motion = 'none'; delete a.autoMo; }
    }
    for (const g of s.g) {
      const gp = g.props || null;
      if (!gp) continue;
      if (g.kind === 'title') {
        if (st.titlePos && (!gp.position || g.autoPos) && gp.x == null) { gp.position = st.titlePos; g.autoPos = true; }
        else if (g.autoPos && !st.titlePos) { delete gp.position; delete g.autoPos; }
      } else if (g.kind === 'stat') {
        if (st.statMode && (!gp.mode || g.autoMode)) { gp.mode = st.statMode; g.autoMode = true; }
        else if (g.autoMode && !st.statMode) { delete gp.mode; delete g.autoMode; }
      }
    }
  }

  // 2. Radio edit: trim silence off both ends of a spoken scene, leaving 60 to 100 ms of air.
  const [headMax, tailMax] = TIGHT[styleId] || st.tight || TIGHT.clean;
  for (const s of tl.scenes) {
    const a = s.a;
    const m = a && media.get(a.media);
    if (!a || a.mute || a.keep || !m || !m.speech || !m.speech.length) continue;
    const srcEnd = a.in + s.len * a.speed;
    const ws = m.words && m.words.length ? wordsIn(m.words, a.in, srcEnd) : null;
    if (ws && ws.length) {
      // With a transcript the ends sit on words. A word cut in half is finished or dropped, whichever
      // moves the cut less; then silence beyond the first and last word is trimmed to a breath.
      const f = ws[0], l = ws[ws.length - 1];
      let from = a.in, to = srcEnd;
      if (f[0] < a.in - 0.03) from = a.in - f[0] <= f[1] - a.in && a.in - f[0] < 0.4 ? Math.max(0, f[0] - 0.04) : f[1];
      else if (f[0] - a.in > headMax * a.speed) from = Math.max(a.in, f[0] - 0.08);
      if (l[1] > srcEnd + 0.03) to = l[1] - srcEnd <= srcEnd - l[0] && l[1] - srcEnd < 0.4 ? Math.min(m.duration || Infinity, l[1] + 0.06) : l[0];
      else if (srcEnd - l[1] > tailMax * a.speed) to = Math.min(srcEnd, l[1] + 0.1);
      // By ear. Where the edge was just moved, or sits on sound (the start of a word, the end of the one
      // before), it goes to true silence beside the word it belongs to: at most a quarter of a second, never
      // into the next word. An edge already resting in the quiet is left exactly where it is.
      if (isEnv(m.env)) {
        const W = m.words;
        const fw = ws.find((w) => w[0] >= from - 0.05) || f, lw = [...ws].reverse().find((w) => w[1] <= to + 0.07) || l;
        const iF = W.indexOf(fw), iL = W.indexOf(lw);
        if (Math.abs(from - a.in) > 0.004 || isHot(m.env, from, fw[0], fw[0] + 0.35)) {
          const e = edgeIn(m.env, fw[0], iF > 0 ? W[iF - 1][1] + 0.02 : 0, 0.08);
          if (e != null) from = e;
        }
        if (Math.abs(to - srcEnd) > 0.004 || isHot(m.env, to, lw[1] - 0.35, lw[1])) {
          const e = edgeOut(m.env, lw[1], Math.min(m.duration || Infinity, iL >= 0 && iL + 1 < W.length ? W[iL + 1][0] - 0.02 : Infinity), 0.12);
          if (e != null) to = e;
        }
      }
      if (to - from < 0.3 * a.speed) continue;
      if (Math.abs(from - a.in) > 0.004 || Math.abs(to - srcEnd) > 0.004) {
        const cut = (from - a.in) / a.speed;
        a.in = r3(from); s.len = r3((to - from) / a.speed);
        if (Math.abs(cut) > 0.004) shiftItems(s, cut);
        say('tight');
        for (const key of ['g', 'sfx']) s[key] = s[key].filter((it) => it.at < s.len - 0.05);
      }
      continue;
    }
    const segs = speechIn(m, a.in, srcEnd);
    if (!segs.length) continue;
    const first = Math.max(a.in, segs[0][0] - 0.08);
    const last = Math.min(srcEnd, segs[segs.length - 1][1] + 0.1);
    if (first - a.in > headMax * a.speed) {
      const cut = (first - a.in) / a.speed;
      a.in = r3(first); s.len = r3(s.len - cut); shiftItems(s, cut); say('tight');
    }
    if (srcEnd - last > tailMax * a.speed) { s.len = r3(Math.max(0.3, s.len - (srcEnd - last) / a.speed)); say('tight'); }
    for (const key of ['b', 'g', 'sfx']) s[key] = s[key].filter((it) => it.at < s.len - 0.05 || key === 'b');
  }

  // 2c. A voice may run ahead of its picture, or on under the next one, only where that neighbour has no
  // voice of its own (a title card, a silent shot). Between two stretches of someone talking it would put
  // one sentence over another and words over the wrong lips, so there it is removed.
  {
    const voiced = (x) => {
      const b = x && x.a;
      if (!b || b.mute) return false;
      const m = media.get(b.media);
      if (!m || m.kind === 'image' || m.hasAudio === false) return false;
      const end = b.in + x.len * (b.speed || 1);
      return speechIn(m, b.in, end).length > 0 || (!!m.words && wordsIn(m.words, b.in, end).length > 0);
    };
    for (let i = 0; i < tl.scenes.length; i++) {
      const a = tl.scenes[i].a;
      if (!a) continue;
      if (a.lead) { const prev = tl.scenes[i - 1]; if (!prev || voiced(prev)) { delete a.lead; say('overlap'); } else a.lead = r3(Math.min(a.lead, prev.len, 1.5)); }
      if (a.tail) { const next = tl.scenes[i + 1]; if (!next || voiced(next)) { delete a.tail; say('overlap'); } else a.tail = r3(Math.min(a.tail, next.len, 1.5)); }
    }
  }

  // 3. The hook: the first frame is already the video. No slow fade-in, no quiet lead-in.
  //    6.0, the three-channel hook (edit/hook.js): the first word is heard within 100 ms of the first frame, and
  //    the picture changes for the first time between 1.0 and 2.0 s (on 16:9 within the first 8 s).
  if (tl.scenes.length) {
    const s0 = tl.scenes[0];
    if (s0.a && s0.a.tIn && ['fade', 'dip', 'blur', 'iris'].includes(s0.a.tIn.type)) { delete s0.a.tIn; say('hook'); }
    if (s0.hush) delete s0.hush;
    const m0 = s0.a ? media.get(s0.a.media) : null;
    let trim = s0.a && !s0.a.keep && m0 ? onsetTrim(m0.words, s0.a.in, s0.len, s0.a.speed || 1) : 0;
    // (A transcript can be late: where the sound itself is known, the trim stops 20 ms before the first real sound,
    // found by ear, never inside the word.)
    if (trim > 0 && isEnv(m0.env)) {
      const fw = m0.words.find((w) => w[1] > s0.a.in + 0.01);
      const e = fw ? edgeIn(m0.env, fw[0], s0.a.in, 0.02) : null;
      if (e != null) trim = r3(Math.max(0, Math.min(trim, (e - s0.a.in) / (s0.a.speed || 1))));
    }
    if (trim > 0) { s0.a.in = r3(s0.a.in + trim * (s0.a.speed || 1)); s0.len = r3(s0.len - trim); shiftItems(s0, trim); say('onset'); }
    // The hook's words are up on frame 0 in the upper safe band (y 288 to 720 on 1920): where a viewer looks first,
    // clear of the captions. Only words Rushes or an AI placed without a place of their own.
    if (tl.height > tl.width * 1.2) for (const g of s0.g || []) {
      if (!g || !['title', 'kinetic', 'text3d', 'highlight'].includes(g.kind) || (g.at || 0) > 0.1 || !g.props || g.props.position || g.props.y != null || (!g.auto && g.by !== 'ai')) continue;
      g.props.position = 'upper'; g.props.hook = true;
    }
    // The end: a call to action stops on its last word (the 150 to 200 ms after it), with nothing trailing, so a
    // 9:16 video loops back to frame 0 cleanly.
    const sl = tl.scenes[tl.scenes.length - 1], ml = sl && sl.a ? media.get(sl.a.media) : null;
    if (tl.height > tl.width * 1.2 && sl && sl.a && !sl.a.keep && !(sl.b || []).length && ml && Array.isArray(ml.words)) {
      const sp = sl.a.speed || 1, end = sl.a.in + sl.len * sp;
      const last = ml.words.filter((w) => w[0] < end && w[1] > sl.a.in).pop();
      if (last) {
        const keep = r3(Math.min(sl.len, (Math.min(end, last[1]) - sl.a.in) / sp + SILENCE.rightPaddingMs / 1000 + 0.04));
        if (sl.len - keep > 0.15 && keep > 0.6 && !(sl.g || []).some((g) => g.at + g.len > keep + 0.05 && !g.auto)) { sl.len = keep; for (const g of sl.g || []) if (g.at + g.len > keep) g.len = r3(Math.max(0.2, keep - g.at)); say('loop'); }
      }
    }
  }

  // 4. B-roll is held long enough to read, and never pans against the shot before it.
  const at0 = starts(tl);
  const total0 = at0[at0.length - 1];
  const rolls = [];
  tl.scenes.forEach((s, i) => { for (const b of s.b) rolls.push({ b, s, t: at0[i] + b.at }); });
  rolls.sort((x, y) => x.t - y.t);
  let lastPan = '';
  for (const r of rolls) {
    const { b } = r;
    const m = media.get(b.media);
    const left = total0 - r.t;
    // An animated GIF goes round: it has no end to run out at.
    if (m && isGif(m) && m.duration > 0.2) { if (!(b.loop > 0.2)) b.loop = r3(m.duration); } else if (b.loop) delete b.loop;
    let avail = m && m.kind === 'video' && m.duration > 0 && !b.loop ? (m.duration - b.in) / b.speed : Infinity;
    if (avail < MIN_BROLL && b.in > 0 && m) { b.in = Math.max(0, r3(m.duration - MIN_BROLL * b.speed)); avail = (m.duration - b.in) / b.speed; }
    const want = Math.min(Math.max(b.len, MIN_BROLL), avail, Math.max(0.3, left));
    if (Math.abs(want - b.len) > 0.02) { if (want > b.len) say('broll'); b.len = r3(want); }
    if ((b.motion === 'pan-left' && lastPan === 'pan-right') || (b.motion === 'pan-right' && lastPan === 'pan-left')) { b.motion = lastPan; say('pan'); }
    if (b.motion === 'pan-left' || b.motion === 'pan-right') lastPan = b.motion; else if (b.layout === 'full') lastPan = '';
  }

  // 4b. Aim. Where the speaker is in a shot is measured: the footage was looked at twice a second by a face
  // detector on this computer, and each shot gets a camera from that track (src/vision/faces.js). The crop keeps
  // the face across the middle and on the upper third for the whole shot, holds still while they stay put and
  // eases across when they shift. Footage that already has the shape of the frame has no spare picture to
  // move within: the speaker's own shots are then enlarged just enough to bring the face to its place (and left
  // as filmed when it is there already); B-roll that fits is left alone. Where nothing was measured, a look by
  // the AI is used as before. The place of the face travels with the clip so the checks can see that the crop
  // keeps it and no words land on it.
  // A subject point set by hand is never moved; one the AI guessed gives way to one that was measured.
  {
    const fa = tl.width / tl.height;
    const usual = new Map();
    const aim = (c, len, own) => {
      if (c.autoAim || c.autoFocus) { delete c.focus; delete c.autoAim; delete c.autoFocus; }
      if (c.autoFit) { delete c.fit; delete c.autoFit; }
      delete c.faces;
      delete c.facesBy;
      delete c.aim;
      delete c.cap;
      delete c.asset;
      delete c.tone;
      const m = media.get(c.media);
      // 5.1: what kind of thing the file is (media/classify.js). A logo or a graphic is never filled into a place and
      // cropped: it goes on a badge above the speaker (as B-roll) or on an end card (as a scene of its own), whole,
      // unless the person chose a place for it; and wherever it is, the engine draws it whole. A logo that is no
      // longer one (the person said so) goes back to being a picture.
      const what = m && m.kind !== 'audio' ? assetKind(m) : '';
      const guessed = own && m && m.kind === 'video' && m.asset && m.asset.by === 'pixels';
      if (what === 'logo_or_graphic' && !guessed) {
        c.asset = 'logo';
        c.tone = m.asset && m.asset.tone === 'light' ? 'light' : 'dark';
        if (c.layBy !== 'me' && !/^logo/.test(c.layout || '')) {
          c.layout = own ? 'logo-end' : 'logo'; c.autoLogo = true;
          // A badge comes and goes softly (a place made for footage would have cut to it).
          if (!own) { if (!c.tIn || c.tIn.auto) c.tIn = { type: 'fade', dur: 0.25 }; if (!c.tOut) c.tOut = { type: 'fade', dur: 0.2 }; }
        }
        if (c.autoLogo) { c.fit = 'contain'; c.motion = 'none'; delete c.zooms; }
        if (c.autoAim || c.autoFocus) { delete c.focus; delete c.autoAim; delete c.autoFocus; }
        return;
      }
      if (c.autoLogo) { delete c.autoLogo; if (/^logo/.test(c.layout || '')) c.layout = 'full'; if (c.fit === 'contain') delete c.fit; }
      if (what === 'screen_recording') c.asset = 'screen';
      if (!m || !(m.width > 0) || !(m.height > 0) || m.kind === 'audio') return;
      const sa = m.width / m.height;
      const full = (c.layout || 'full') === 'full';
      const ba = layoutAspect(c.layout || 'full', fa);
      // 5.1: the most Rushes itself enlarges this picture, the crop to the face and any zoom together: 115 % of a
      // file that has no pixels to spare at this size (edit/calm.js upscaleCap). The camera holds to it.
      const slotH = tl.height * (full ? 1 : 0.5);
      c.cap = upscaleCap(fitScale(m.height, slotH, sa, ba));
      const cropped = Math.abs(sa / fa - 1) > 0.04 && full;
      const byHand = c.focus && c.aimBy !== 'ai';
      const track = tl.follow !== false && isTrack(m.faceTrack) && m.kind === 'video' ? m.faceTrack : null;
      if (track) {
        const shape = { sa, fa: ba, crop: Math.abs(sa / ba - 1) > 0.04, center: !!own, cap: zoomCap(m.height, slotH, sa, ba) };
        const key = m.id + ':' + (c.layout || 'full') + (own ? '' : ':b');
        // 5.1: what every shot of this recording shares: one zoom, and the place its speaker usually is, so its
        // pieces are framed alike and a jump cut does not shift or resize the frame.
        if (!usual.has(key)) usual.set(key, { z: usualZoom(track, shape), ...(usualPlace(track) || {}) });
        const rf = reframe(track, { in: c.in || 0, len: len || 0, speed: c.speed || 1 }, shape, usual.get(key));
        if (rf) {
          const mid = (len || 0) / 2;
          c.faces = [boxAt(rf.box, mid)];
          if (byHand) return;
          if (rf.wide && cropped && (!c.fit || c.fit === 'cover')) { c.focus = camAt(rf.cam, mid).map(r3); c.autoAim = true; c.fit = 'contain'; c.autoFit = true; say('wide'); return; }
          c.aim = { to: rf.to, z: rf.z, cam: rf.cam, box: rf.box };
          // Where in the face the eyes were measured (a zoom keeps that line still), and whether the place is the
          // recording's usual one because nobody was found in this shot.
          if (rf.eye) c.aim.eye = rf.eye;
          if (rf.assumed) c.aim.assumed = true;
          c.focus = camAt(rf.cam, mid).map(r3); c.autoAim = true;
          if (shape.crop || rf.z > 1) say(rf.held === false ? 'follow' : 'aim');
          return;
        }
        // 5.1: nobody was found in this shot, and too rarely in the recording to frame by. Where its speaker was
        // found is still where words must not go: the face is taken to be where it usually is.
        const up = usual.get(key);
        if (up && up.size > 0) { const hw = (up.w || up.size * 0.75) / 2, hh = up.size / 2; c.faces = [[r3(clamp(up.x - hw, 0, 1)), r3(clamp(up.y - hh, 0, 1)), r3(clamp(up.x + hw, 0, 1)), r3(clamp(up.y + hh, 0, 1))]]; c.facesBy = 'usual'; }
      }
      const mid = (c.in || 0) + ((len || 0) * (c.speed || 1)) / 2;
      const seen = lookNear(m, mid);
      const people = seen ? seen.people || [] : [];
      if (people.length) c.faces = people;
      const boxes = people.length ? people : seen && seen.subject ? [seen.subject] : [];
      if (byHand) return;
      const a = boxes.length ? aimFor(boxes, sa, fa) : null;
      if (a) {
        c.focus = a.focus; c.autoAim = true;
        if (!a.fits && cropped && people.length > 1 && (!c.fit || c.fit === 'cover')) { c.fit = 'contain'; c.autoFit = true; say('wide'); }
        else if (cropped) say('aim');
      } else if (!c.focus && cropped && m.log && Array.isArray(m.log.focus)) { c.focus = [clamp(num(m.log.focus[0], 0.5), 0, 1), clamp(num(m.log.focus[1], 0.5), 0, 1)]; c.autoAim = true; }
      // 5.1: footage of someone speaking that has not been looked through for faces at all (the look is still
      // running, or could not be made). Until it has, words keep clear of where the head of a person talking to a
      // camera is: the middle, from under the top of the frame to half-way down. (A recording that WAS looked
      // through and has nobody in it gets no such guess.)
      if (!c.faces && own && full && m.kind === 'video' && !isTrack(m.faceTrack) && c.asset !== 'screen' && ((Array.isArray(m.speech) && m.speech.length) || (Array.isArray(m.words) && m.words.length))) {
        const hw = 0.2 * Math.min(1, ba / sa);
        c.faces = [[r3(0.5 - hw), 0.17, r3(0.5 + hw), 0.47]];
        c.facesBy = 'guess';
      }
    };
    for (const s of tl.scenes) { if (s.a) aim(s.a, s.len, true); for (const b of s.b) aim(b, b.len, false); }
  }

  // 4c. Transitions, by rule, for a take with a seed. Where the picture changes to something else (another
  // recording, a B-roll shot arriving), most changes get a transition from the motion style's own family,
  // which one being the seed's choice. A cut inside one recording stays a cut (it is reframed instead), a
  // reveal keeps its hard cut, and a transition the person or the AI chose is never replaced.
  if (tl.seed && tl.autoTrans !== false && !codeOnly) {
    // (5.0.1: a flash or a glitch in the family gives way to the calm transition beside it, unless it was asked for by name.)
    const family = [...new Set(motionStyle(tl.look.motion).trans.map((t) => calmTransition(t, (tl.asked && tl.asked.effects) || null)))].filter((t) => TRANSITIONS.includes(t));
    const auto = (key) => { const type = seedPick(family, tl.seed, 'tr:' + key); return type ? { type, dur: TRANSITION_SECONDS[type] || 0.3, auto: true } : null; };
    tl.scenes.forEach((s, i) => {
      const a = s.a, prev = tl.scenes[i - 1];
      if (a && a.tIn && a.tIn.auto) delete a.tIn;
      if (i > 0 && a && !a.tIn && !s.hush && (!prev.a || prev.a.media !== a.media) && seedFloat(tl.seed, 'tr?' + s.id) < 0.7) { const t = auto(s.id); if (t) { a.tIn = t; say('trans'); } }
      for (const b of s.b) {
        if (b.tIn && b.tIn.auto) delete b.tIn;
        if (!b.tIn && !isWant(b) && (b.layout || 'full') === 'full' && seedFloat(tl.seed, 'tr?' + b.id) < 0.7) { const t = auto(b.id); if (t) { b.tIn = t; say('trans'); } }
      }
    });
  }

  // 5. Jump cuts. Two pieces of the same shot back to back used to get a change of framing EVERY time: wide, tight,
  //    wide, tight, down the whole video, each one a jump in size of 8 to 15 %. That is the "zoom on every cut" look,
  //    and 5.1 stops it. A jump cut is now a plain cut. The framing of the speaker changes at one of them only where
  //    the calm rule has room for a zoom move (edit/calm.js calmOf): seven seconds or more from the change before
  //    it and from any zoom the person or an AI placed, and at least three cuts on. Between two changes the framing
  //    holds, so the cuts read wide, wide, wide, tight, tight, tight, wide: never back and forth. The closer framing
  //    is a punch at the most (112 %), is held to the clip's upscale cap by the camera, and closes in on the
  //    eye-line (engine/camera.js), so the speaker's eyes are on the same line on both sides of the cut. A join that
  //    B-roll covers is not a change (the framing carries on under it), and a scale set by hand is never touched.
  //
  //    What is decided for a scene stays decided (`framed`): a later pass keeps it, so a change to one moment of
  //    the video never re-frames another, and only a scene that is new (a first cut, a split, something added)
  //    is decided, to carry on from the scene before it. Framings an older version gave (every second cut closer,
  //    with no `framed` mark) are put back and decided again by this rule.
  let frameCuts = null;
  {
    const on = tl.autoPunch !== false && ctx.autoPunch !== false && !codeOnly;
    const sameShot = (p, a) => !!(p && p.a && a && p.a.media === a.media && (p.a.layout || 'full') === (a.layout || 'full') && !a.tIn);
    const tight = r3(clamp(num(st.punch, 1.08), 1.04, CALM.punch));
    const sizeOf = (a) => (a && a.scale != null ? num(a.scale, 1) : 1);
    for (const s of tl.scenes) {
      const a = s.a;
      if (!a) continue;
      if (!on || (a.autoScale && !a.framed)) { if (a.autoScale) { delete a.scale; delete a.autoScale; if (a.autoFocus) { delete a.focus; delete a.autoFocus; } } delete a.framed; }
    }
    // The deciding is done further down (5c), once the zooms of this pass are known: a zoom always comes first.
    if (on) frameCuts = () => {
      const rule = calmOf(tl);
      const at5 = starts(tl);
      // Every zoom there is now: the person's, an AI's, a stand-in for B-roll that was not found, Rushes' own.
      const keep = [];
      tl.scenes.forEach((s, i) => { for (const z of (s.a && s.a.zooms) || []) if (z && typeof z === 'object') keep.push([at5[i] + num(z.at, 0), at5[i] + num(z.at, 0) + num(z.len, 1), i]); });
      const nearZoom = (t, i) => keep.some(([a, b, k]) => (t > a - rule.cooldown + 1e-6 && t < b + rule.cooldown - 1e-6) || (Math.abs(k - i) >= 1 && Math.abs(k - i) < rule.apart));
      const changeAt = (k) => { const p = tl.scenes[k - 1], c = tl.scenes[k]; return !!(k > 0 && p && p.a && c && c.a && p.a.media === c.a.media && Math.abs(sizeOf(c.a) - sizeOf(p.a)) > 0.02); };
      tl.scenes.forEach((s, i) => {
        const a = s.a;
        if (!a) return;
        const m = media.get(a.media);
        const closer = () => { a.scale = tight; a.autoScale = true; if (!a.focus) { a.focus = [0.5, 0.36]; a.autoFocus = true; } };
        // Decided on an earlier pass: kept (at the size this style gives a closer framing).
        if (a.framed) { if (a.autoScale) closer(); return; }
        if (a.scale != null || !m || m.kind !== 'video') return;
        a.framed = true;
        const p = i > 0 ? tl.scenes[i - 1] : null;
        if (!sameShot(p, a)) return;                       // a new shot starts as it was filmed
        const prevTight = !!p.a.autoScale && sizeOf(p.a) > 1.02;
        const next = tl.scenes[i + 1];
        const nextDecided = !!(next && next.a && next.a.media === a.media && (next.a.framed || next.a.scale != null));
        const covered = shots(p).some((b) => b.layout === 'full' && b.at + b.len > p.len + 0.15) || shots(s).some((b) => b.layout === 'full' && b.at < 0.1);
        let lastT = -1e9, lastI = -99;
        for (let k = i - 1; k > 0; k--) if (changeAt(k)) { lastT = at5[k]; lastI = k; break; }
        // (A scene put between two that are already decided only carries on: it never starts a change of its own.)
        const may = !covered && !nextDecided && !nearZoom(at5[i], i) && at5[i] - lastT >= rule.cooldown - 1e-6 && i - lastI >= rule.apart;
        if (may ? !prevTight : prevTight) closer();
        if (may) say('jump');
      });
    };
  }

  // 5b. What is said, put on screen as it is said: a counter on a number, cards for "first, second, third", the
  //     line after "the secret is" as kinetic words, an icon for a thing that has one. From the transcript
  //     alone, the same way every time. What the person removed stays removed; what they changed is theirs.
  if (tl.autoMotion !== false && ctx.autoMotion !== false && !codeOnly) {
    const placed = motionPass(tl, { media });
    for (const k of ['number', 'list', 'kinetic', 'icon', 'compare']) for (let q = 0; q < placed[k]; q++) say('mo-' + k);
    // 5.1: fewer of them, or the key lines with depth, by the take's intensity (edit/intensity.js).
    intensityMotion(tl);
  } else for (const s of tl.scenes) s.g = s.g.filter((g) => !(g.auto && g.by === 'motion'));

  // 6. Music for the style when none was chosen.
  if (!tl.music && !tl.noMusic && ctx.autoMusic !== false && tl.scenes.length) {
    const recent = (ctx.recent && ctx.recent.music) || [];
    // The person's starred tracks come first: one that suits the style, else any of them.
    const liked = ((ctx.favorites && ctx.favorites.music) || []).filter((id) => musicInfo(id));
    const pool = liked.filter((id) => st.music.includes(id)).concat(liked.filter((id) => !st.music.includes(id)));
    // A take with a seed draws its music from the seed alone, so the same seed gives the same video again. A take
    // without one (made before 4.0) takes the first track the person's last videos did not use.
    const suit = liked.filter((id) => st.music.includes(id));
    const bed = tl.seed ? seedPick(suit.length ? suit : liked.length ? liked : st.music, tl.seed, 'music')
      : pool.find((id) => !recent.includes(id)) || pool[0] || st.music.find((id) => !recent.includes(id)) || st.music[hash(salt) % st.music.length];
    tl.music = { src: 'bed:' + bed, variant: 1 + (hash(salt + bed) % 7), gain: clamp(Number(ctx.own && ctx.own.musicGain) || 0, -18, 9), auto: true };
    say('music');
  }

  // (4.3: the captions, and what is on screen at once, are settled here, before the beat, the punch-ins and the
  // sound effects, which all read where the graphics are. Settled last, a graphic taken out for repeating the
  // captions would change the punch-ins of the next pass.)
  // 6b. Captions read two to four words at a time.
  for (const s of tl.scenes) for (const g of s.g) if (g.kind === 'caption' && g.props) { if (g.props.chunk != null) g.props.chunk = clamp(Math.round(num(g.props.chunk, 3)), 2, 4); }

  // 6c. Captions from the transcript: every spoken scene shows what is said, each word on its own time.
  // A caption the person typed is never touched; one of these is rebuilt only when its footage changes.
  // (6.1: a function, so the narration's captions can be made again after step 7 moves a cut onto the beat: the
  // narration keeps its seconds on the timeline, so a scene that grows moves the words that follow it)
  const captionSpeech = () => {
    if (tl.autoCaptions !== false) {
      const vstarts = voiceStarts(tl);
      for (let si = 0; si < tl.scenes.length; si++) {
        const s = tl.scenes[si];
        const a0 = s.a;
        const m = a0 && media.get(a0.media);
        // 6.1: a scene nobody speaks in is captioned from the narration over it (src/voice/track.js heardWords).
        const heard = s.capOff ? [] : heardWords(tl, s, si, m, vstarts);
        const narrated = heard.length > 0 && !(m && heard === m.words);
        if (!heard.length || (!narrated && (!a0 || a0.mute))) {
          // (a caption made from narration that is no longer there goes with it)
          s.g = s.g.filter((g) => !(g.kind === 'caption' && g.auto && g.props && String(g.props.src || '').startsWith('vo:')));
          continue;
        }
        const a = a0 || { in: 0, speed: 1, media: '' };
        const mine = s.g.find((g) => g.kind === 'caption' && g.auto);
        // A caption the person typed wins over the one made from the speech. One the AI wrote does not (4.3): with
        // the speech captioned, it would be a second caption over the first, so it is taken out below.
        if (s.g.some((g) => g.kind === 'caption' && !g.auto && g.by !== 'ai')) { if (mine) s.g = s.g.filter((g) => g !== mine); continue; }
        const theirs = s.g.filter((g) => g.kind === 'caption' && g.by === 'ai');
        if (theirs.length) { s.g = s.g.filter((g) => !theirs.includes(g)); for (let k = 0; k < theirs.length; k++) say('doubles'); }
        const c = captionFor(heard, a.in || 0, s.len, a.speed || 1);
        if (!c) { if (mine) s.g = s.g.filter((g) => g !== mine); continue; }
        const sig = narrated ? `${narrationSig(tl, vstarts[si], s.len)}:${r3(a.in || 0)}:${a.speed || 1}:${r3(s.len)}` : `${a.media}:${r3(a.in)}:${a.speed}:${r3(s.len)}`;
        if (mine) {
          if (mine.props && mine.props.src === sig) { mine.props.chunk = st.captionChunk || 3; continue; }
          mine.at = c.at; mine.len = c.len;
          mine.props = { ...(mine.props || {}), text: c.text, words: c.words, src: sig, chunk: st.captionChunk || 3 };
        } else {
          s.g.push({ id: 'cap' + hash(s.id + sig).toString(36), kind: 'caption', at: c.at, len: c.len, auto: true, props: { text: c.text, words: c.words, chunk: st.captionChunk || 3, src: sig } });
          say('caption');
        }
      }
      // A caption overlay the AI made runs over the whole video: with any scene captioned it is a second layer.
      if (tl.scenes.some((s) => s.g.some((g) => g.kind === 'caption' && g.auto)) && (tl.overlays || []).some((o) => o.kind === 'caption' && o.by === 'ai')) {
        const before = tl.overlays.length;
        tl.overlays = tl.overlays.filter((o) => !(o.kind === 'caption' && o.by === 'ai'));
        for (let k = tl.overlays.length; k < before; k++) say('doubles');
      }
    } else for (const s of tl.scenes) s.g = s.g.filter((g) => !(g.kind === 'caption' && g.auto));
  };
  captionSpeech();

  // 6d. What is on screen at once (engine/arrange.js), written into the edit so the edit says what is drawn:
  // a graphic that would sit on another, on a face or in the captions' place is moved, made smaller or retimed;
  // one the AI or a pass added that repeats the captions word for word, or that has no room, is taken out.
  {
    const r = settle(tl, ctx);
    for (let k = 0; k < r.moved; k++) say('arranged');
    for (let k = 0; k < r.held; k++) say('held');
    for (let k = 0; k < r.doubles; k++) say('doubles');
  }

  // 7. On the beat: B-roll, graphics and the ends of scenes without speech land on a beat when one is close.
  const lens7 = tl.scenes.map((x) => x.len);
  const total1 = starts(tl).pop();
  const grid = gridFor(tl, ctx, total1);
  if (grid && grid.beats.length > 2 && grid.bpm) {
    const beat = 60 / grid.bpm;
    const tol = Math.min(0.24, beat * 0.45);
    let t = 0;
    tl.scenes.forEach((s, i) => {
      const m = s.a && media.get(s.a.media);
      const spoken = s.a && !s.a.mute && m && m.kind === 'video' && m.hasAudio !== false && (!m.speech || speechIn(m, s.a.in, s.a.in + s.len * s.a.speed).length > 0);
      // What was put on a word stays on the word: the beat does not get to move it.
      // Nor may it uncover a join a picture was laid over (or cover one it was not): the jump-cut rule above
      // decided the framing on either side of the join by whether a picture hides it.
      const hides = (at, b) => (b.layout || 'full') === 'full' && (at + b.len > s.len + 0.15 || at < 0.1);
      for (const b of s.b) { if (b.sync) continue; const n = nearest(t + b.at, grid.beats, tol) - t; if (n >= 0 && Math.abs(n - b.at) > 0.004 && hides(n, b) === hides(b.at, b)) { b.at = r3(n); say('beat'); } }
      for (const g of s.g) { if (QUIET_GRAPHICS.has(g.kind) || g.at < 0.05 || g.sync) continue; const n = nearest(t + g.at, grid.beats, tol) - t; if (n >= 0 && n < s.len - 0.1 && Math.abs(n - g.at) > 0.004) { g.at = r3(n); say('beat'); } }
      if (!spoken && i < tl.scenes.length - 1 && !codeOnly) {
        const end = nearest(t + s.len, grid.beats, Math.min(0.4, beat * 0.5));
        const len = end - t;
        const m2 = s.a && media.get(s.a.media);
        const room = m2 && m2.kind === 'video' && m2.duration > 0 ? (m2.duration - s.a.in) / s.a.speed : Infinity;
        if (len >= 0.4 && len <= room + 0.01 && Math.abs(len - s.len) > 0.004) { s.len = r3(len); say('beat'); }
      }
      t += s.len;
    });
  }
  if (narrationWordsOn(tl) && tl.scenes.some((x, i) => x.len !== lens7[i])) captionSpeech();

  // 8. The picture changes before attention drops: where footage would hold longer than the style allows,
  //    add a 108 to 112 % punch-in. It starts with a sentence when the words are known (a move that begins
  //    mid-word reads as a glitch), otherwise on the beat.
  const at1 = starts(tl);
  // 4.4: the style's camera decides how: zooms on the beat (beat), snap zooms on key words as well (snap), the
  // gentle push-ins of a slow camera (drift, push), or none at all (static).
  //
  // 5.0.1: the zoom rule (edit/calm.js). What follows only proposes moments, as before: where a shot holds, on a
  // sentence, on the beat, on a stressed word for a camera that goes for those. Then calmZooms keeps of them
  // (and of an AI's own) only what the rule allows: at least seven seconds from the end of one zoom to the
  // start of the next, never on two cuts running, a fifth of the cuts at most. And every one of them eases:
  // a punch from 100 to at most 112 % that settles, or, for a slow camera, a drift to at most 106 %. Nothing
  // snaps. 5.0.0 kept every proposal, which was a punch-in every two to four seconds in most styles.
  const cam = cameraOf(styleId);
  const slowCam = cam === 'drift' || cam === 'push';
  // (6.0: an archetype's punch-in, up to its ceiling tl.punchCap: Hormozi 115-120 %, MrBeast to 125 %.)
  const punchTop = Math.min(1.25, Math.max(CALM.punch, Number(tl.punchCap) || CALM.punch));
  const scales = slowCam ? [1.05, CALM.drift] : cam === 'beat' ? [punchTop, 1.08] : st.punch >= 1.11 ? [punchTop, 1.1] : st.pace > 1.2 ? [1.08] : [1.08, 1.1];
  const holdFor = cam === 'beat' ? Math.max(0.6, paceMin) : slowCam ? paceMax * 1.5 : paceMax;
  // B-roll that was looked for and not found: the picture under the empty slot drifts in slowly instead (the
  // smooth-zoom stand-in). Proposed first, so Rushes' own zooms are placed around it; the rule below decides.
  brollFallback(tl, { still: cam === 'static' });
  tl.scenes.forEach((s, i) => {
    const a = s.a;
    const m = a && media.get(a.media);
    if (!a || !m || tl.autoPunch === false || cam === 'static') return;
    const t0 = at1[i];
    const said = heardWords(tl, s, i, m, at1);
    const phrases = said.length ? phraseStarts(a, s.len, said) : [];
    // Moments inside this scene when something already changes.
    const marks = [0, s.len];
    for (const b of shots(s)) { marks.push(b.at); if (b.layout === 'full') marks.push(Math.min(s.len, b.at + b.len)); }
    for (const z of a.zooms || []) marks.push(z.at);
    for (const g of s.g) if (!QUIET_GRAPHICS.has(g.kind)) marks.push(g.at);
    const covered = (t) => shots(s).some((b) => b.layout === 'full' && t >= b.at - 0.05 && t < b.at + b.len);
    // Stretches of the footage where the person took a punch-in away: none is put back there.
    const calm = (t) => (a.calm || []).some((c) => Array.isArray(c) && a.in + t * a.speed >= c[0] - 0.05 && a.in + t * a.speed <= c[1] + 0.05);
    // Which scale comes first depends on the scene alone, so a change in one scene leaves the others as they were.
    const z0 = hash(salt + s.id) % scales.length;
    const add = [];
    // 4.4: the snap zooms of a 'snap' camera come first, on the key words (numbers and the words people lean on),
    // one at most every 1.5 seconds; the punch-ins that keep the picture moving then fill the holds around them.
    if (cam === 'snap' && !a.mute && Array.isArray(m.words) && m.words.length) {
      const sp = a.speed || 1;
      let last = -9;
      for (const w of m.words) {
        const t = (w[0] - a.in) / sp;
        if (t < 0.3 || t > s.len - 0.6) continue;
        if (!KEY_WORD.test(String(w[2] || ''))) continue;
        if (t - last < 1.5 || covered(t) || calm(t)) continue;
        if ((a.zooms || []).some((z) => t >= z.at - 0.3 && t < z.at + (z.len || 1))) continue;
        const len = r3(Math.min(1.8, s.len - t - 0.1));
        if (len < CALM.minLen) continue;
        add.push({ at: r3(t), len, scale: CALM.punch, auto: true, ...(a.focus ? {} : { y: 0.4 }) });
        marks.push(t, t + len);
        last = t;
      }
    }
    marks.sort((x, y) => x - y);
    for (let k = 0; k + 1 < marks.length; k++) {
      let from = marks[k];
      const to = marks[k + 1];
      while (to - from > holdFor + 0.05) {
        let at = from + (cam === 'beat' ? holdFor : (paceMin + Math.min(paceMax, holdFor)) / 2);
        if (phrases.length || (phrases.words && phrases.words.length)) {
          // The start of a sentence if one is near; failing that, at least the start of a word.
          const p1 = nearest(at, phrases, Math.max(0.5, (paceMax - paceMin) / 2));
          at = p1 !== at ? p1 : nearest(at, phrases.words, 0.25);
        } else if (grid && grid.beats.length) at = nearest(t0 + at, grid.beats, 0.3) - t0;
        at = clamp(at, from + paceMin * 0.6, to - 0.8);
        if (at <= from + 0.2) break;
        if (!covered(at) && !calm(at)) {
          // A slow camera's move lasts (a drift needs its length to be slow); a punch holds for the pace.
          const len = clamp(Math.min(to - at, slowCam ? Math.max(paceMax, 4) : paceMax) - 0.1, CALM.minLen, 6);
          if (at + len <= s.len + 0.01) add.push({ at: r3(at), len: r3(len), scale: scales[(z0 + add.length) % scales.length], auto: true, ...(slowCam ? { ease: 'drift' } : {}), ...(a.focus ? {} : { y: 0.4 }) });
        }
        from = at;
      }
    }
    if (add.length) a.zooms = (a.zooms || []).concat(add).sort((x, y) => x.at - y.at);
  });
  // The rule itself. (Run whatever the settings say: an AI's zooms are held to it even where Rushes adds none.)
  {
    const z = calmZooms(tl);
    if (z.kept - z.standIns > 0) count.punch = z.kept - z.standIns;
    if (z.standIns) count.eased = z.standIns;
    if (z.removed && tl.scenes.some((s) => s.a && (s.a.zooms || []).some((x) => x.ai))) count.calmed = z.removed;
    tl.calm = { v: 1, zooms: z.kept + z.fixed, budget: z.budget };
  }
  // 5c. (5.1) The framing at jump cuts, for the scenes not yet decided (see 5): now that every zoom is in place.
  if (frameCuts) frameCuts();
  // 5d. (6.0) The hook's first visual change lands between 1.0 and 2.0 s (edit/hook.js). When nothing changes there,
  //     the speaker's shot punches in on the word nearest 1.5 s, eye-line held, if the calm rule allows a zoom there.
  if (ctx.autoMotion !== false && tl.autoMotion !== false && tl.scenes.length && tl.height > tl.width * 1.2) {
    const s0 = tl.scenes[0], a = s0.a;
    const m0 = a ? media.get(a.media) : null;
    const rep = pacingReport(tl);
    if (!rep.hookOk && a && !a.keep && m0 && m0.kind === 'video' && Array.isArray(m0.words) && s0.len >= 2.4 && !(rep.firstChange != null && rep.firstChange < HOOK.firstChange[0])) {
      const sp = a.speed || 1;
      let best = null;
      for (const w of m0.words) { const t = (w[0] - a.in) / sp; if (t >= HOOK.firstChange[0] && t <= HOOK.firstChange[1] && (!best || Math.abs(t - 1.5) < Math.abs(best - 1.5))) best = t; }
      const at = r3(best != null ? best : 1.5), len = r3(Math.min(CALM.maxLen, s0.len - at - 0.1));
      // (The one zoom the calm rule lets through early: the hook's first change is the spec's own rule. It is the
      // only move in its first 3 s, it eases, and the eye-line is held.)
      // The style's own camera decides the move: a slow camera drifts in (106 %), a static one is left still (its
      // first change has to come from a graphic), the rest punch in (112 %). The style's own zooms that would now
      // sit inside the calm rule's cooldown after it are given up for it: one move, not two, in the opening.
      const drop = (z) => z.auto && !z.ai && !z.hook && z.at < at + len + CALM.cooldown;
      // It also takes its place in the calm rule's budget (a fifth of the cuts): when that is full, the last of
      // Rushes' own zooms makes way for it. An AI's or a person's zooms never do: then there is no hook punch.
      const budget = (tl.calm && tl.calm.budget) || 1;
      // The zooms of the next scenes that the calm rule would put too close to it: within the cooldown after it, or
      // on the cuts beside it. Rushes' own give way; an AI's, a person's or a stand-in's mean no hook punch.
      const { cooldown: cd, apart } = calmOf(tl);
      const near = [];
      { let t = 0; tl.scenes.forEach((s, i) => { if (i > 0) for (const z of (s.a && s.a.zooms) || []) if (t + (Number(z.at) || 0) < at + len + cd - 1e-6 || i < apart) near.push({ s, z }); t += Number(s.len) || 0; }); }
      const blocked = near.some((x) => !(x.z.auto && !x.z.ai && !x.z.for));
      const others = () => tl.scenes.flatMap((s, i) => ((s.a && s.a.zooms) || []).filter((z) => isFreeZoom(z) && !(i === 0 && drop(z))).map((z) => ({ z, s })));
      let over = blocked ? Infinity : others().filter((x) => !near.some((y) => y.z === x.z)).length + 1 - budget;
      // (A stand-in for a B-roll shot that was not found, `for`, stays: it is holding a place.)
      for (const o of (blocked ? [] : others().filter((x) => x.z.auto && !x.z.ai && !x.z.for && !near.some((y) => y.z === x.z)).reverse())) { if (over <= 0) break; o.s.a.zooms = o.s.a.zooms.filter((z) => z !== o.z); if (!o.s.a.zooms.length) delete o.s.a.zooms; over--; }
      if (over <= 0 && cam !== 'static' && len >= CALM.minLen && !(a.zooms || []).some((z) => !drop(z) && z.at < at + len + 0.5 && z.at + (z.len || 1) > at - 0.5)) {
        const move = slowCam ? { scale: CALM.drift, ease: 'drift' } : { scale: CALM.punch };
        a.zooms = (a.zooms || []).filter((z) => !drop(z)).concat({ at, len, ...move, auto: true, hook: true, ...(a.focus ? {} : { y: 0.4 }) }).sort((x, y) => x.at - y.at);
        for (const { s, z } of near) { s.a.zooms = s.a.zooms.filter((x) => x !== z); if (!s.a.zooms.length) delete s.a.zooms; }
        say('first-change');
      }
    }
  }

  // 8b. (6.0) The eight intents (edit/intent.js): each sentence is read as a hook, a statistic, a story, a list, a
  //     comparison, an emotional peak, a punchline or a CTA/loop, with its phase in the five-act curve and the
  //     treatment its footage gets; kept on the timeline as its scene beats (the OTIO export carries them). A
  //     punchline that opens a scene gets its breath: 200-500 ms of quiet before it (the scene's hush: the bed and
  //     the effects drop out, a riser ends there, the line lands on a soft hit). Two at most, never the first scene.
  {
    const tall = tl.height > tl.width * 1.2;
    const total = tl.scenes.reduce((x, s) => x + (Number(s.len) || 0), 0);
    const vst = voiceStarts(tl);
    const beats = intentsOf(tl, media, { phaseAt: (t) => phaseAt(t, total, { tall }), heard: (s, i, m) => heardWords(tl, s, i, m, vst) });
    tl.beats = beats.map((b) => ({ ...b, text: String(b.text).slice(0, 160) }));
    if (ctx.autoSfx !== false && tl.autoSfx !== false && st.sound > 0) {
      let n = tl.scenes.filter((s) => s.hushBy === 'intent').length;
      let t0 = 0;
      const starts = tl.scenes.map((s) => { const v = t0; t0 += Number(s.len) || 0; return v; });
      for (const b of beats) {
        if (b.transcriptIntent !== 'punchline' || n >= 2) continue;
        const i = tl.scenes.findIndex((s) => s.id === b.sceneId);
        const s = tl.scenes[i];
        if (i <= 0 || s.hush || Math.abs(b.start - starts[i]) > 0.25) continue;
        s.hush = 0.35; s.hushBy = 'intent'; n++; say('punch-breath');
      }
    }
  }

  // 8c. (6.0) A wide video with a YouTube end screen (tl.endScreen, 5 to 20 s) keeps its last seconds clear: the
  //     graphics Rushes or an AI put there end before it (or go, when too little is left). A person's stay.
  if (tl.width > tl.height * 1.2 && Number(tl.endScreen) >= 5) {
    const keep = Math.min(20, Number(tl.endScreen));
    const total = tl.scenes.reduce((x, s) => x + (Number(s.len) || 0), 0);
    if (total >= 25) {
      let t0 = 0, n = 0;
      for (const s of tl.scenes) {
        const free = total - keep - t0;
        s.g = (s.g || []).filter((g) => {
          if (!(g.auto || g.by === 'ai') || g.kind === 'caption' || g.kind === 'end-card' || g.kind === 'progress') return true;
          const end = (Number(g.at) || 0) + (Number(g.len) || 0);
          if (end <= free + 1e-6) return true;
          n++;
          if (free - (Number(g.at) || 0) >= 0.8) { g.len = r3(free - (Number(g.at) || 0)); return true; }
          return false;
        });
        t0 += Number(s.len) || 0;
      }
      if (n) count['end-screen'] = n;
    }
  }

  // 9. Sound effects, by rule. Three kinds of moment get one, and nothing else does:
  //    a cut that moves (a transition, B-roll arriving): a whoosh or a swish on the cut frame;
  //    something appearing (a title, a number, a card, each point of a list): a pop, a click or a ding on that frame;
  //    a reveal (a scene with "hush"): a riser into the quiet, then a soft hit on the payoff.
  //    what is said: a price gets the till, "sold" the gavel, a number falling or climbing its own sound
  //    (src/edit/soundwords.js), on the word, and on the graphic that shows it when there is one.
  //    No two effects ever sound at once, a sound a person placed always wins, and every effect is placed by
  //    its peak (styles.js, SFX_LEVEL) so it is heard beside the voice and stays under it. A sound an AI put
  //    where nothing happens is removed.
  const fxOn = ctx.autoSfx !== false && tl.autoSfx !== false && st.sound > 0;
  const muted = new Set(tl.noAuto || []);
  {
    const at2 = starts(tl);
    const quietStyle = st.kit === 'formal';
    const LV = quietStyle ? SFX_LEVEL_QUIET : SFX_LEVEL;
    // The part of a sound that must not share its moment with another: all of a whoosh or a riser, the first
    // half second of anything that rings on.
    const body = (id, t) => {
      const d = sfxInfo(id);
      if (!d) return [t, t + 0.4];
      const whole = kindOfSound(d) === 'Transitions' || kindOfSound(d) === 'Build-ups';
      const from = t - (d.sync || 0);
      return [from, from + (whole ? d.len : Math.min(d.len, 0.45))];
    };
    const taken = [];
    const clash = (iv) => taken.some((o) => iv[0] < o[1] + 0.08 && iv[1] > o[0] - 0.08);

    // Every moment that may carry a sound: { s, i, at (in the scene), t (in the video), event, cls, key, weight }.
    const moments = [];
    let lastSaid = -Infinity;
    tl.scenes.forEach((s, i) => {
      const a = s.a;
      const w = (at, event, cls, key, weight) => { if (at >= -0.001 && at <= s.len + 0.001) moments.push({ s, i, at: clamp(at, 0, s.len), t: at2[i] + at, event, cls, key: s.id + key, weight }); };
      if (codeOnly) {
        // 4.2: a template that brings its own sound design gets it: each cue a kind of moment the style has
        // sounds for, or effects by name of which the seed picks one.
        if (Array.isArray(tl.sound) && tl.sound.length) {
          tl.sound.forEach((c, k) => {
            // (The cues are in seconds of the whole video: each scene takes the ones that fall inside it.)
            const T = num(c && c.t, -1);
            const t = T - at2[i];
            if (T < 0 || t < -0.001 || t > s.len - 0.05) return;
            const spec = String((c && c.s) || '');
            const event = kit[spec] ? spec : '';
            const list = event ? null : spec.split('|').map((x) => x.trim()).filter((id) => sfxInfo(id) && sfxInfo(id).group !== 'Ambience');
            if (!event && !list.length) return;
            const cls = event ? CUE_CLASS[event] || 'pop' : GROUP_CLASS[kindOfSound(sfxInfo(list[0]))] || 'pop';
            moments.push({ s, i, at: clamp(t, 0, s.len), t: at2[i] + clamp(t, 0, s.len), event: event || '@' + list.join('|'), cls, key: s.id + ':snd' + k, weight: num(c.w, 6), list });
          });
          return;
        }
        // A coded motion-graphics video: its scene changes (found by the checks) are the cuts.
        (tl.cues || []).forEach((t, k) => { if (t > 0.2 && t < s.len - 0.2) w(t, 'slide', 'cut', ':cue' + k, 5); });
        return;
      }
      const trans = (ty) => (TRANS_SOUND[ty] ?? (ty.startsWith('whip') ? 'whip' : ty.startsWith('slide') ? 'slide' : ty.startsWith('wipe') ? 'wipe' : ['zoom', 'flash', 'glitch', 'blur', 'iris'].includes(ty) ? ty : ''));
      if (i > 0 && a && a.tIn) { const ev = trans(a.tIn.type); if (ev) w(0, ev, 'cut', ':t', 6.5); }
      if (s.hush && i > 0) {
        // The riser ends where the quiet begins; the hit lands on the first frame of the scene.
        const h = clamp(num(s.hush, 0.6), 0.2, 1.5);
        const prev = tl.scenes[i - 1];
        if (prev.len - h > 0.15) moments.push({ s: prev, i: i - 1, at: r3(prev.len - h), t: at2[i] - h, event: 'rise', cls: 'rise', key: s.id + ':rise', weight: 9, fit: at2[i] - h });
        w(0, 'land', 'land', ':land', 9);
      }
      for (const b of shots(s)) w(b.at, (b.tIn && trans(b.tIn.type)) || 'broll', 'cut', ':' + b.id, b.tIn ? 4 : 3);
      let hook = i === 0;
      for (const g of s.g) {
        const p = g.props || {};
        if (QUIET_GRAPHICS.has(g.kind) || isEmptyGraphic(g.kind, p)) continue;
        if (g.kind === 'title') { const first = hook && g.at < 2; hook = false; w(g.at, first ? 'land' : 'pop', first ? 'land' : 'pop', ':' + g.id, first ? 7 : 6); }
        else if (g.kind === 'stat' || g.kind === 'meter') w(g.at, 'ding', 'ding', ':' + g.id, 7);
        else if (g.kind === 'list') {
          const items = Array.isArray(p.items) ? Math.min(6, p.items.length) : 0;
          const times = listTimes(p, tl.fps);
          for (let k = 0; k < items; k++) w(g.at + times[k] / tl.fps, 'click', 'click', ':' + g.id + k, 2);
        } else if (g.kind === 'steps') {
          // (5.0.1) A soft click as the bar reaches each step.
          const glen = g.len == null ? s.len - g.at : g.len;
          const times = stepTimes(p, glen);
          if (!(Number(p.active) >= 1)) for (let k = 1; k < times.length; k++) w(g.at + times[k] + 0.3, 'click', 'click', ':' + g.id + k, 2);
        } else if (g.kind === 'spotlight') { /* a spotlight arrives in quiet */ }
        else if (g.kind === 'chapter') w(g.at, 'chapter', 'cut', ':' + g.id, 6);
        else if (g.kind === 'lower-third') w(g.at, 'strap', 'cut', ':' + g.id, 3);
        else if (g.kind === 'end-card') w(g.at, 'end', 'end', ':' + g.id, 6);
        else if (g.kind === 'sticker') w(g.at, 'sticker', 'pop', ':' + g.id, 4);
        else if (g.kind === 'compare') {
          // The page arrives with a rush of air; the "VS" (or the new price, or the beam coming down) lands with a hit.
          w(g.at, 'whip', 'cut', ':' + g.id, 6.5);
          const mode = p.mode || 'vs';
          const hit = mode === 'price' ? 0.6 : mode === 'scale' ? 0.9 : mode === 'bars' ? 0.35 : 0.43;
          if ((g.len == null ? s.len - g.at : g.len) > hit + 0.6) w(g.at + hit, mode === 'price' || mode === 'bars' ? 'money' : 'slam', mode === 'price' || mode === 'bars' ? 'money' : 'land', ':' + g.id + 'v', 7);
        } else if (g.kind === 'mockup') w(g.at, p.mode === 'toast' ? 'ding' : 'pop', p.mode === 'toast' ? 'ding' : 'pop', ':' + g.id, 5);
        else if (g.kind === 'quote') { /* a quote is read in quiet */ }
        else w(g.at, 'pop', 'pop', ':' + g.id, g.kind === 'callout' || g.kind === 'arrow' ? 4 : 5);
      }
      // What is said. A graphic that appears as a price is said takes the price's sound in place of its own
      // (the till instead of a ding); a price or a sale with nothing on screen gets a sound of its own, less
      // often: the surest ones, and others only where the last such sound is a while back.
      // (6.1: what is said includes the narration over a scene nobody speaks in.)
      const said = a ? heardWords(tl, s, i, media.get(a.media), at2) : [];
      if (said.length) {
        const mine = moments.filter((mo) => mo.s === s && (mo.cls === 'pop' || mo.cls === 'ding'));
        for (const k of soundWords(sceneWords(a, s.len, said))) {
          if (!(kit[k.event] || []).length) continue;
          const cls = k.event === 'sold' ? 'sold' : 'money';
          const on = mine.find((mo) => Math.abs(mo.at - k.t) <= 0.5 && !mo.said);
          if (on) { on.event = k.event; on.cls = cls; on.said = true; on.weight = Math.max(on.weight, 7); continue; }
          const t = at2[i] + k.t;
          if (!k.strong && t - lastSaid < 20) continue;
          if (k.strong && t - lastSaid < 3) continue;
          lastSaid = t;
          moments.push({ s, i, at: clamp(k.t, 0, s.len), t, event: k.event, cls, key: s.id + ':say' + Math.round(k.s * 10), weight: k.strong ? 5.5 : 2.5, said: true });
        }
      }
    });

    // Sounds that are already there. A person's are never touched. An AI's must sit on a moment (it is moved onto
    // the exact frame) or on a word it was anchored to; one that sits on nothing is removed.
    let dropped = 0;
    tl.scenes.forEach((s, i) => {
      s.sfx = s.sfx.filter((x) => {
        const t = at2[i] + x.at;
        if (x.by === 'ai' && !x.sync) {
          let near = null;
          for (const mo of moments) { const d = Math.abs(mo.t - t); if (d <= 0.25 && (!near || d < Math.abs(near.t - t))) near = mo; }
          const onCut = i > 0 && x.at <= 0.25;
          if (!near && !onCut) { dropped++; return false; }
          if (near && near.s === s) x.at = r3(near.at); else if (onCut) x.at = 0;
        }
        return true;
      });
    });
    tl.scenes.forEach((s, i) => { for (const x of s.sfx) taken.push(body(x.s, at2[i] + x.at)); });
    // 6.0 (QA_SFX_01): at most 0.5 effects a second (5 in any 10 s, counting those already there) and never the
    // same sound twice within 10 s. The moments that matter most are placed first, so it is the lesser ones that
    // stay silent.
    const placed = [];
    tl.scenes.forEach((s, i) => { for (const x of s.sfx) placed.push({ t: at2[i] + x.at, id: x.s, v: x.v || 0 }); });
    // (6.0: an archetype's own budget, tl.sfxPerSec, under the ceiling of 0.5 a second.)
    const most = Math.max(1, Math.round(Math.min(SFX_BUDGET.perSecond, Number(tl.sfxPerSec) || SFX_BUDGET.perSecond) * 10));
    const crowded = (t) => placed.filter((p) => Math.abs(p.t - t) < 5).length >= most;
    // (The same sound again within 10 s is avoided when the moment's sound is chosen: another sound that suits, or
    // else another take of it. A sound kept from an earlier pass is never changed, so a second pass is the same.)
    const recentAt = (id, v, t) => placed.some((p) => p.id === id && (v == null || p.v === v) && Math.abs(p.t - t) < SFX_BUDGET.repeat);
    for (let q = 0; q < dropped; q++) say('sfx-stray');

    if (fxOn) {
      // Sounds used in the person's last videos are avoided where there is a choice. The list is kept with the edit so a later pass makes the same choices.
      // (A take with a seed has none to avoid: the seed already gives each video sounds of its own, and the same seed the same ones.)
      if (!Array.isArray(tl.avoid)) tl.avoid = tl.seed ? [] : ((ctx.recent && ctx.recent.sfx) || []).slice(-6);
      const recent = new Set(tl.avoid);
      const liked = new Set((ctx.favorites && ctx.favorites.sfx) || []);
      const idOf = (mo) => 'ax' + (hash(mo.key + mo.event) % 1e6).toString(36);
      const suits = (mo) => {
        const fits = (id) => { const d = sfxInfo(id); return !!d && (mo.fit == null || (d.sync || 0) <= mo.fit + 0.02); };
        const all = (mo.list || kit[mo.event] || []).filter(fits);
        // Among the sounds that suit this moment, the person's starred ones are the only ones used when there are any.
        // A starred sound suits when it is one of the style's for this kind of moment, or of the same family as
        // them: another impact where a hit lands, another whoosh on a transition, another pop where a graphic pops.
        const families = new Set(all.map((id) => sfxInfo(id).group));
        const mine = [...liked].filter((id) => fits(id) && (all.includes(id) || families.has(sfxInfo(id).group)));
        return mine.length ? mine : all;
      };
      // What is heard for each kind of moment, in order of time: the sounds kept from an earlier pass first, then each new one as it is placed.
      const heard = {};
      const note = (mo, id) => { const l = (heard[mo.event] = heard[mo.event] || []); let k = l.length; while (k > 0 && l[k - 1].t > mo.t) k--; l.splice(k, 0, { t: mo.t, id }); };
      for (const mo of moments) { const was = hadSound.get(idOf(mo)); if (was && suits(mo).includes(was)) { mo.keep = was; note(mo, was); } }
      const choose = (mo) => {
        const v = 1 + (hash((tl.seed ? salt : '') + mo.key) % 3);
        if (mo.keep) return { id: mo.keep, v };
        const list = suits(mo);
        if (!list.length) return null;
        // A moment that is new takes a sound of its own: not the one just before or after it for the same kind of
        // moment, and not one the person's last videos used. It never changes the sound of another moment.
        const l = heard[mo.event] || [];
        let k = 0;
        while (k < l.length && l[k].t <= mo.t) k++;
        const near = new Set([l[k - 1] && l[k - 1].id, l[k] && l[k].id]);
        const from = hash(salt + mo.event + mo.key) % list.length;
        let best = null, score = -1;
        for (let q = 0; q < list.length && score < 7; q++) { const id = list[(from + q) % list.length]; const sc = (recentAt(id, null, mo.t) ? 0 : 4) + (near.has(id) ? 0 : 2) + (recent.has(id) ? 0 : 1); if (sc > score) { best = id; score = sc; } }
        let w = v;
        for (let q = 0; q < 3 && recentAt(best, w, mo.t); q++) w = 1 + (w % 3);
        return { id: best, v: w };
      };
      // The moment that matters most takes its place first; a lesser one that would sound over it stays silent.
      moments.sort((x, y) => y.weight - x.weight || x.t - y.t);
      for (const mo of moments) {
        // A sound that is already on this moment (the person's, or one an AI placed) is its sound.
        if (taken.some((o) => mo.t >= o[0] - 0.12 && mo.t <= o[0] + 0.3) && clash([mo.t - 0.02, mo.t + 0.1])) continue;
        const c = choose(mo);
        if (!c) continue;
        const iv = body(c.id, mo.t);
        if (iv[0] < -0.05 || clash(iv)) continue;
        const fxId = idOf(mo);
        if (muted.has(fxId)) continue;
        if (!mo.keep && crowded(mo.t)) continue;
        if (!mo.keep) note(mo, c.id);
        taken.push(iv);
        placed.push({ t: mo.t, id: c.id, v: c.v });
        mo.s.sfx.push({ id: fxId, s: c.id, at: r3(mo.at), gain: 0, lv: LV[mo.cls] != null ? LV[mo.cls] : -18, v: c.v, auto: true });
        say(mo.said ? 'sfx-said' : mo.cls === 'cut' ? 'sfx-cut' : mo.cls === 'rise' || mo.cls === 'land' ? 'sfx-reveal' : 'sfx-pop');
      }
    }
    for (const s of tl.scenes) s.sfx.sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
  }

  // 10. (5.0.1) The camera keeps calm (edit/calm.js). Nothing shakes unless the person's words asked for it: then
  //     each hit that lands (an impact sound, Rushes' own or one the person placed) gets the one micro-shake there
  //     is, never two within four seconds, and a shake asked for at a time is always given. A shake a plan put
  //     in unasked is taken out, and a flash or glitch Rushes chose itself gives way to a smooth transition.
  {
    const wants = !!(tl.asked && tl.asked.shake);
    const at3 = starts(tl);
    let last = -1e9;
    tl.scenes.forEach((s, i) => {
      for (const c of [s.a, ...s.b]) if (c && Array.isArray(c.shakes)) { c.shakes = c.shakes.filter((k) => k && !k.auto); if (!c.shakes.length) delete c.shakes; }
      const a = s.a;
      if (!wants || !a || !media.get(a.media) || codeOnly) return;
      for (const x of s.sfx || []) {
        const d = sfxInfo(x.s || x.id);
        if (!d || d.group !== 'Impacts') continue;
        const t = at3[i] + x.at;
        if (t - last < CALM.shakeGap || x.at > s.len - 0.1) continue;
        a.shakes = [...(a.shakes || []), { at: r3(x.at), px: CALM.shakePx, auto: true }];
        last = t;
        say('shake');
      }
    });
    const sh = calmShakes(tl, wants);
    if (sh.removed) count['calm-shake'] = sh.removed;
    const tr = calmTransitions(tl, (tl.asked && tl.asked.effects) || null);
    if (tr) count['calm-trans'] = tr;
    // 6.0: an archetype's banned transitions (the lo-fi look bans whips, spins, swipes and glitches): a cut on the
    // speaker's shot, a dissolve on B-roll. A transition a person chose by hand is theirs and stays.
    const banned = new Set(Array.isArray(tl.bannedTransitions) ? tl.bannedTransitions : []);
    if (banned.size) {
      let n = 0;
      for (const s of tl.scenes) {
        if (s.a && s.a.tIn && banned.has(s.a.tIn.type) && s.a.tIn.by !== 'me') { delete s.a.tIn; n++; }
        for (const b of s.b || []) for (const k of ['tIn', 'tOut']) if (b[k] && banned.has(b[k].type) && b[k].by !== 'me') { b[k] = { ...b[k], type: 'fade', dur: 0.5 }; n++; }
      }
      if (n) count['arch-trans'] = n;
    }
    // 5.1: and nothing slides, drifts or bobs unless it was asked for: the speaker's shot holds still, a B-roll
    // shot keeps a slow push or pull at most.
    const mo = codeOnly ? 0 : calmMotions(tl);
    if (mo) count['calm-motion'] = mo;
  }

  const words = {
    aim: (n) => `Centred the crop on the person in ${n} shot${n === 1 ? '' : 's'}.`,
    trans: (n) => `Gave ${n} change${n === 1 ? '' : 's'} of picture a transition in this take's motion style.`,
    follow: (n) => `Followed the speaker as they moved in ${n} shot${n === 1 ? '' : 's'}, so they stay in the middle of the frame.`,
    wide: (n) => `Showed ${n} shot${n === 1 ? '' : 's'} whole, with blurred edges, because the people in ${n === 1 ? 'it' : 'them'} do not fit a crop of this shape.`,
    caption: (n) => `Captioned ${n} spoken scene${n === 1 ? '' : 's'} from the transcript, word by word.`,
    fit: (n) => `Shortened ${n} clip${n === 1 ? '' : 's'} that ran past the end of the footage.`,
    overlap: (n) => `Removed ${n} place${n === 1 ? '' : 's'} where one voice ran under another talking picture: the words would not match the lips.`,
    tight: (n) => `Trimmed ${n} silent start${n === 1 ? '' : 's'} or end${n === 1 ? '' : 's'}, leaving a breath of air.`,
    hook: () => 'Removed the slow fade at the start so the first frame is already the video.',
    onset: () => 'Started the video on the first word: it is heard within 100 ms of the first frame.',
    loop: () => 'Ended on the last word, so the video loops back to its first frame cleanly.',
    'punch-breath': (n) => `Left ${n === 1 ? 'a breath' : 'breaths'} of quiet (about 350 ms) before ${n === 1 ? 'a punchline' : `${n} punchlines`}, so ${n === 1 ? 'it lands' : 'they land'}.`,
    'end-screen': (n) => `Kept the last seconds clear for the YouTube end screen: ${n} graphic${n === 1 ? '' : 's'} end before it.`,
    'arch-trans': (n) => `Took out ${n} transition${n === 1 ? '' : 's'} the look does not use.`,
    'first-change': () => 'Punched in on the speaker at about 1.5 s: the picture changes for the first time inside the hook.',
    broll: (n) => `Held ${n} B-roll shot${n === 1 ? '' : 's'} for at least ${MIN_BROLL} seconds.`,
    pan: (n) => `Turned ${n} pan${n === 1 ? '' : 's'} to move the same way as the shot before.`,
    jump: (n) => `Changed the framing at ${n} jump cut${n === 1 ? '' : 's'} (never on cuts close together: the rest are left as plain cuts, so the picture does not go wide, tight, wide, tight).`,
    music: () => `Chose music that fits the ${st.name.toLowerCase()} style.`,
    beat: (n) => `Moved ${n} cut${n === 1 ? '' : 's'} and entrance${n === 1 ? '' : 's'} onto the beat.`,
    punch: (n) => `Added ${n} slow zoom${n === 1 ? '' : 's'} where the picture held longest, eased in and out and at least ${CALM.cooldown} seconds apart.`,
    eased: (n) => `${n} B-roll slot${n === 1 ? '' : 's'} stayed empty (nothing was found in time): the picture pushes in slowly there instead.`,
    calmed: (n) => `Left out ${n} zoom${n === 1 ? '' : 's'} that came too soon after another (one every ${CALM.cooldown} seconds at most, never on two cuts running).`,
    'calm-shake': (n) => `Took out ${n} camera shake${n === 1 ? '' : 's'} nobody asked for.`,
    'calm-trans': (n) => `Made ${n} flash or glitch transition${n === 1 ? '' : 's'} a smooth one.`,
    'calm-motion': (n) => `Held ${n} shot${n === 1 ? '' : 's'} steady: no pan, drift or hand-held movement unless it is asked for by name (B-roll keeps a slow push).`,
    shake: (n) => `Put ${n} small impact shake${n === 1 ? '' : 's'} where a hit lands, as asked (3 pixels, under a fifth of a second).`,
    'mo-number': (n) => `Put ${n} number${n === 1 ? '' : 's'} on screen as ${n === 1 ? 'a counter' : 'counters'}, on the word.`,
    'mo-list': (n) => `Turned ${n} spoken list${n === 1 ? '' : 's'} into cards that arrive as each point is said.`,
    'mo-kinetic': (n) => `Set ${n} key line${n === 1 ? '' : 's'} as kinetic words, landing as ${n === 1 ? 'it is' : 'they are'} said.`,
    'mo-compare': (n) => `Gave ${n === 1 ? 'a comparison' : n + ' comparisons'} that ${n === 1 ? 'is' : 'are'} said ${n === 1 ? 'a page of its own' : 'pages of their own'}: the video cuts away to it, then back.`,
    'mo-icon': (n) => `Added ${n === 1 ? 'an icon' : n + ' icons'} for ${n === 1 ? 'a thing that is' : 'things that are'} named.`,
    'sfx-cut': (n) => `Put a whoosh on ${n} transition${n === 1 ? '' : 's'} and B-roll entrance${n === 1 ? '' : 's'}, on the cut frame.`,
    'sfx-pop': (n) => `Put a pop, click or ding on ${n} graphic${n === 1 ? '' : 's'}, on the frame ${n === 1 ? 'it appears' : 'they appear'}.`,
    'sfx-said': (n) => `Put a sound on ${n} thing${n === 1 ? '' : 's'} that ${n === 1 ? 'is' : 'are'} said: the till on a price, the gavel on a sale.`,
    'sfx-reveal': (n) => `Scored reveals and hooks with ${n} sound${n === 1 ? '' : 's'}: riser into the quiet, soft hit on the payoff.`,
    'sfx-stray': (n) => `Removed ${n} sound effect${n === 1 ? '' : 's'} the AI had placed where nothing happens on screen.`,
    doubles: (n) => `Took out ${n} graphic${n === 1 ? '' : 's'} that repeated the captions word for word, so only one line of captions is ever on screen.`,
    arranged: (n) => `Kept ${n} graphic${n === 1 ? '' : 's'} clear of the others, of faces and of the captions: moved, made smaller or retimed.`,
    held: (n) => `Left out ${n} graphic${n === 1 ? '' : 's'} added for you where the frame was already full.`,
  };
  for (const k of Object.keys(words)) if (count[k]) report.push(words[k](count[k]));
  return { timeline: tl, report, counts: count };
}

/** What a look at the footage found nearest to a moment of a file: { t, people, subject, important, suggest, why } or null. */
/**
 * Step 6d of the pass: the derived tracks are arranged (engine/arrange.js) and what that changed is written
 * back: the place, size or times of a graphic it moved, marked `solved`; a graphic made by the AI or by a pass
 * that it held back (it repeats the captions, or there is no room for it) is taken out, with the sound placed
 * on its entrance. The person's own graphics are never taken out here: one with no room is left in the edit and
 * simply not drawn until there is. Returns what it did.
 */
export function settle(tl, ctx = {}) {
  const info = {};
  for (const m of ctx.media instanceof Map ? ctx.media.values() : ctx.media || []) {
    if (m && m.id) info[m.id] = { kind: m.kind, duration: m.duration || 0, hasAudio: m.kind === 'image' ? false : m.hasAudio !== false, width: m.width || 0, height: m.height || 0 };
  }
  const flat = flatten(tl, info);
  const fps = flat.fps;
  const spans = sceneSpans(tl);
  const where = new Map();
  tl.scenes.forEach((s, i) => { for (const g of s.g || []) where.set(g.id, { g, s, from: spans[i].from }); });
  const out = { moved: 0, held: 0, doubles: 0 };
  const near = (s, at) => (s.sfx || []).filter((x) => x && (x.auto || x.by === 'ai') && Math.abs((x.at || 0) - at) < 0.06);
  for (const c of flat.V3) {
    if (!c.arranged) continue;
    const hit = where.get(c.id);
    if (!hit) continue;
    const { g, s, from } = hit;
    // The props drawn are the edit's own with the place, size or nudge changed: they are written back whole.
    if (c.props && c.props !== g.props) g.props = { ...c.props };
    if (/later|shorter/.test(c.arranged)) {
      const at = r3((c.from - from) / fps), len = r3(c.dur / fps);
      for (const x of near(s, g.at || 0)) x.at = r3((x.at || 0) + at - (g.at || 0));
      g.at = at; g.len = len;
    }
    g.solved = true;
    out.moved++;
  }
  for (const o of flat.off || []) {
    const hit = where.get(o.id);
    if (hit) {
      const { g, s } = hit;
      if (!(g.by === 'ai' || g.by === 'motion' || g.auto)) continue;
      const gone = new Set(near(s, g.at || 0));
      s.g = s.g.filter((x) => x !== g);
      if (gone.size) s.sfx = s.sfx.filter((x) => !gone.has(x));
      if (o.why === 'double-caption' || o.why === 'same-as-caption') out.doubles++; else out.held++;
      continue;
    }
    const oi = (tl.overlays || []).findIndex((x) => x && x.id === o.id);
    if (oi >= 0 && tl.overlays[oi].by === 'ai') { tl.overlays.splice(oi, 1); if (o.why === 'double-caption' || o.why === 'same-as-caption') out.doubles++; else out.held++; }
  }
  return out;
}

export function lookNear(m, t) {
  const list = (m && Array.isArray(m.looks) ? m.looks : []).filter((x) => x && typeof x.t === 'number');
  if (!list.length) return null;
  let best = list[0];
  for (const x of list) if (Math.abs(x.t - t) < Math.abs(best.t - t)) best = x;
  return best;
}

/**
 * Move words off faces. `issues` are the frame checks' "text-over-face" findings: each names the graphic,
 * where the face is in the frame and how tall the words are. The graphic goes to the nearest place that is
 * clear of the face. Returns { timeline, moved: [names] }. Nothing is moved twice to the same place.
 */
export function clearFaces(tl, issues) {
  const next = JSON.parse(JSON.stringify(tl));
  const portrait = next.height > next.width * 1.2;
  const sz = safeFor({ width: next.width || 1080, height: next.height || 1920, safeZone: next.safeZone, rtl: next.rtl });
  const st = sz.top / (next.height || 1920), sb = sz.bottom / (next.height || 1920);
  void portrait;
  const moved = [];
  const seen = new Set();
  for (const i of issues || []) {
    if (!i || i.code !== 'text-over-face' || !i.clip || !Array.isArray(i.face) || seen.has(i.clip)) continue;
    seen.add(i.clip);
    let g = null, scene = null;
    for (const s of next.scenes) { const hit = (s.g || []).find((x) => x.id === i.clip); if (hit) { g = hit; scene = s; break; } }
    if (!g) continue;
    const p = (g.props = g.props || {});
    const th = clamp(num(i.tall, 0.08), 0.02, 0.5);
    const face = i.face;
    const atPoint = p.x != null && p.y != null && p.x !== '' && p.y !== '' && isFinite(Number(p.x)) && isFinite(Number(p.y));
    if (['title', 'quote', 'stat', 'list', 'caption', 'highlight', 'kinetic', 'badge', 'icon', 'meter'].includes(g.kind) && !atPoint) {
      const bandsFor = (h) => ({ top: [st, st + h], upper: [st + 0.1, st + 0.1 + h], center: [(st + 1 - sb) / 2 - h / 2, (st + 1 - sb) / 2 + h / 2], lower: [1 - sb - 0.08 - h, 1 - sb - 0.08], bottom: [1 - sb - h, 1 - sb] });
      const clear = (b) => b[1] <= face[1] - 0.012 || b[0] >= face[3] + 0.012;
      let band = bandsFor(th);
      const hasCaption = (scene.g || []).some((x) => x.kind === 'caption' && x !== g && ((x.props && x.props.position) || 'bottom') === 'bottom');
      const names = g.kind === 'caption' ? ['bottom', 'top', 'center'] : ['top', 'upper', 'center', 'lower', 'bottom'].filter((n) => !(n === 'bottom' && hasCaption));
      const tried = new Set(g.tried || []);
      const cur = p.position || (g.kind === 'caption' ? 'bottom' : 'center');
      tried.add(cur);
      let free = names.filter((n) => !tried.has(n) && clear(band[n]));
      // Too tall to clear the face anywhere (a big headline over a close-up, more so in the motion styles that
      // set type large): it is made smaller, as little as lets it fit somewhere.
      let shrink = 1;
      const sizeNow = clamp(num(p.size, 1), 0.3, 3);
      if (!free.length && ['title', 'stat', 'highlight', 'kinetic', 'badge', 'icon', 'meter', 'caption'].includes(g.kind)) {
        for (const k of [0.85, 0.72, 0.6]) {
          if (sizeNow * k < 0.45) break;
          const b2 = bandsFor(th * k);
          const f2 = names.filter((n) => clear(b2[n]));
          if (f2.length) { band = b2; free = f2; shrink = k; break; }
        }
      }
      if (!free.length) continue;
      const mid = (b) => (b[0] + b[1]) / 2;
      const at = band[cur] ? mid(band[cur]) : 0.5;
      const pick = g.kind === 'caption' ? free[0] : free.sort((a, b) => Math.abs(mid(band[a]) - at) - Math.abs(mid(band[b]) - at))[0];
      p.position = pick;
      if (shrink < 1) p.size = r3(sizeNow * shrink);
      g.tried = [...tried];
      moved.push(shrink < 1 ? `${g.kind} made smaller, at the ${pick === 'center' ? 'middle' : pick}` : `${g.kind} to the ${pick === 'center' ? 'middle' : pick}`);
    } else if (g.kind === 'callout' || g.kind === 'sticker' || (atPoint && ['stat', 'badge', 'icon', 'highlight', 'meter', 'list'].includes(g.kind))) {
      const above = face[1] - 0.09, below = face[3] + 0.09;
      p.y = r3(above > st ? above : Math.min(1 - sb, below));
      moved.push(`${g.kind} off the face`);
    } else if (g.kind === 'lower-third' && !p.low) { p.low = true; moved.push('name strap lower'); }
  }
  return { timeline: next, moved };
}

// ---- a cut without an AI -------------------------------------------------------------------------

/**
 * Build a first cut from the footage alone: pauses removed from anyone talking, B-roll laid over,
 * then the editor's pass. ctx as for editorsPass, plus { title }.
 */
export function roughCut(ctx, opts = {}) {
  return withIds(ctx && ctx.seed, 0, (ids) => { const r = roughCut0(ctx, opts); if (ids && r && r.timeline) r.timeline.idn = ids.n; return r; });
}
function roughCut0(ctx, { style = 'clean', title = '' } = {}) {
  const st = styleOf(style);
  const [paceMin, paceMax] = ctx.pace || paceFor(style, ctx.width, ctx.height);
  // Stock that Rushes fetched by itself for an earlier take was found for particular words: it is not one of the
  // person's "other shots" to be laid over wherever there is room. The search for B-roll puts it back on its words.
  const own = (ctx.media || []).filter((m) => !(m.stock && m.stock.auto));
  const vids = own.filter((m) => m.kind === 'video' && !m.problem);
  const pics = own.filter((m) => m.kind === 'image');
  const song = own.find((m) => m.kind === 'audio');
  const talk = vids.filter((m) => m.hasAudio && (m.speech || []).reduce((a, s) => a + (s[1] - s[0]), 0) > Math.max(1.5, m.duration * 0.2));
  const rest = vids.filter((m) => !talk.includes(m)).concat(pics);
  const tl = { v: 2, fps: ctx.fps || 30, width: ctx.width || 1080, height: ctx.height || 1920, style, ...seeded(ctx), look: lookWith(lookFor(style, ctx.brand, null), ctx, null), music: song ? { src: 'media:' + song.id, in: 0, gain: 0, fadeOut: 1.5 } : null, overlays: [], scenes: [], modules: {} };
  const gap = pauseFor(style);
  // The take's seed, for the choices of timing made here ('' for a cut made without one: those are as they were).
  const sd = tl.seed ? String(tl.seed) : '';
  const cut = { silence: 0, fillers: 0, retakes: 0, files: 0 };
  if (talk.length) {
    talk.forEach((m, mi) => {
      if (m.words && m.words.length) {
        // With a transcript the cut is made on the words: dead air, filler sounds and abandoned takes go.
        // 5.0.1: where the cut is made by the transcript's times (no sound envelope to place it by ear), how much
        // air is left before and after the words is the take's own, within what is safe: 60 to 100 ms before a
        // word, 100 to 150 ms after it. So two takes of one clip do not cut on the very same frames.
        // (6.0: the seed varies the air inside the spec's ranges: 15 to 45 ms before, 150 to 190 ms after.)
        const air = sd && !isEnv(m.env) ? { lead: r3(0.015 + 0.03 * seedFloat(sd, 'cut:lead:' + m.id)), tail: r3(0.15 + 0.04 * seedFloat(sd, 'cut:tail:' + m.id)) } : null;
        const plan = cutPlan(m.words, { duration: m.duration, maxPause: gap, env: m.env, ...air });
        plan.keeps.forEach((k, i) => {
          tl.scenes.push({ id: mkId('s'), name: nameFrom(k.text) || (talk.length > 1 ? `${mi + 1}.${i + 1}` : `Part ${i + 1}`), len: r3(k.end - k.start), a: { media: m.id, in: r3(k.start), speed: 1, fit: 'cover', motion: 'none', layout: 'full' }, b: [], g: [], sfx: [] });
        });
        cut.silence += plan.removed.silence; cut.fillers += plan.removed.fillers; cut.retakes += plan.removed.retakes; cut.files++;
        return;
      }
      // Join speech separated by less than a breath; each run becomes one scene.
      const runs = [];
      for (const s of m.speech) { const last = runs[runs.length - 1]; if (last && s[0] - last[1] < gap) last[1] = s[1]; else runs.push([s[0], s[1]]); }
      runs.filter((r) => r[1] - r[0] >= 0.35).forEach((r, i) => {
        const a = Math.max(0, r[0] - 0.08), b = Math.min(m.duration, r[1] + 0.1);
        tl.scenes.push({ id: mkId('s'), name: talk.length > 1 ? `${mi + 1}.${i + 1}` : `Part ${i + 1}`, len: r3(b - a), a: { media: m.id, in: r3(a), speed: 1, fit: 'cover', motion: 'none', layout: 'full' }, b: [], g: [], sfx: [] });
      });
    });
    // Lay B-roll over the talk: not in the first three seconds, then about once per pace window.
    // Clips too short to hold for 2.5 s are left out when there is anything longer; each use of a clip
    // takes a fresh stretch of it, so the same seconds are not shown twice.
    const long = rest.filter((m) => m.kind !== 'video' || m.duration >= MIN_BROLL + 0.2);
    const pool = long.length ? long : rest;
    const usedTo = new Map();
    const hold = MIN_BROLL + 0.5;
    // Walk the whole cut: a shot roughly once per pace window, wherever that falls inside a scene.
    const begin = starts(tl);
    const total = begin[begin.length - 1];
    // 5.0.1: which of the other shots comes first, when the first one arrives, which stretch of a clip is shown
    // and how they come in are the take's own (its seed), so the same footage cut again is not the same cut.
    const k0 = sd && pool.length ? seedInt(sd, 'own-broll:first', pool.length) : 0;
    let next = 3.2 + (sd ? r3(seedFloat(sd, 'own-broll:phase') * 1.6) : 0), k = 0;
    while (pool.length && next < total - hold - 1 && k < 80) {
      let i = 0;
      while (i + 1 < tl.scenes.length && begin[i + 1] <= next) i++;
      const s = tl.scenes[i];
      const m = pool[(k + k0) % pool.length];
      let from = 0;
      if (m.kind === 'video') {
        from = usedTo.has(m.id) ? usedTo.get(m.id) + 0.3 : Math.max(0, Math.min(m.duration - hold, m.duration * (sd ? 0.06 + 0.2 * seedFloat(sd, 'own-broll:from:' + m.id) : 0.12)));
        if (from + hold > m.duration) from = Math.max(0, m.duration - hold);
        usedTo.set(m.id, from + hold);
      }
      s.b.push({ id: mkId('b'), media: m.id, at: r3(next - begin[i]), len: hold, in: r3(from), speed: 1, fit: 'cover', motion: st.broll.motion[(k + k0) % st.broll.motion.length], layout: 'full', tIn: transition(calmTransition(st.broll.t[(k + k0) % st.broll.t.length])) || undefined, tOut: { type: 'fade', dur: 0.2 } });
      k++;
      next += hold + Math.max(2, paceMax) + (sd ? r3((seedFloat(sd, 'own-broll:gap:' + k) - 0.5) * 0.8) : 0);
    }
  } else {
    // A montage: every clip gets a few seconds from its middle.
    // (4.4: down to 0.8 s a shot, for the styles that cut faster than every second and a half.)
    const each = clamp((paceMin + paceMax) / 2, 0.8, 4);
    rest.forEach((m, i) => {
      const len = m.kind === 'video' ? Math.min(each, Math.max(0.6, m.duration - 0.1)) : each;
      const inn = m.kind === 'video' ? Math.max(0, (m.duration - len) * 0.35) : 0;
      tl.scenes.push({ id: mkId('s'), name: (m.name || `Shot ${i + 1}`).replace(/\.\w+$/, '').slice(0, 40), len: r3(len), a: { media: m.id, in: r3(inn), speed: 1, fit: 'cover', motion: st.broll.motion[i % st.broll.motion.length], layout: 'full', mute: true, ...(i > 0 ? { tIn: transition(calmTransition(st.cuts[i % st.cuts.length])) || undefined } : {}) }, b: [], g: [], sfx: [] });
    });
  }
  if (title && tl.scenes.length) tl.scenes[0].g.push({ id: mkId('g'), kind: 'title', at: 0.15, len: Math.min(2.6, Math.max(1.2, tl.scenes[0].len - 0.2)), props: { text: title, anim: st.title, position: talk.length ? 'upper' : 'center' } });
  const out = editorsPass(tl, ctx);
  if (cut.files) {
    const mins = (x) => (x >= 90 ? `${Math.floor(x / 60)} min ${Math.round(x % 60)} s` : `${Math.round(x)} s`);
    const bits = [`${mins(cut.silence)} of dead air`];
    if (cut.fillers) bits.push(`${cut.fillers} filler sound${cut.fillers === 1 ? '' : 's'} (um, uh)`);
    if (cut.retakes) bits.push(`${cut.retakes} take${cut.retakes === 1 ? '' : 's'} that ${cut.retakes === 1 ? 'was' : 'were'} started again`);
    out.report.unshift(`Cut on the words: removed ${bits.join(', ')}.`);
    out.cut = cut;
  }
  return out;
}

// ---- checks an editor would make ----------------------------------------------------------------

/**
 * Problems with the cut itself (as opposed to a single frame). `flat` is the derived tracks,
 * `mix` the mixer's stats (may be null), ctx has { media, loaded: Set of media ids on this device }.
 */
export function editChecks(tl, flat, mix, ctx = {}) {
  const issues = [];
  const fps = flat.fps;
  const total = flat.duration / fps;
  const media = new Map((ctx.media || []).map((m) => [m.id, m]));
  const [paceMin, paceMax] = tl.pace || paceFor(tl.style, flat.width, flat.height);
  const F = (sec) => Math.round(sec * fps);
  const add = (code, severity, title, detail, sec, hint) => issues.push({ code, severity, title, detail, frame: clamp(F(sec || 0), 0, Math.max(0, flat.duration - 1)), hint: hint || '', source: 'edit' });
  const codeOnly = isCodeVideo(tl);

  // Missing files.
  const missing = new Set();
  for (const c of flat.V1.concat(flat.V2)) if (ctx.loaded && !ctx.loaded.has(c.media) && !missing.has(c.media)) {
    missing.add(c.media);
    const m = media.get(c.media);
    add('media-missing', 'error', 'A file is not on this device', `${m ? `"${m.name}"` : 'A clip'} is used in the edit, but its file is not loaded here. Footage stays on the device it was added on.`, c.from / fps, 'Open Media and add the file again to relink it.');
  }
  for (const m of media.values()) if (m.problem && flat.V1.concat(flat.V2).some((c) => c.media === m.id)) add('media-codec', 'error', 'A clip cannot be played here', `"${m.name}": ${m.problem}`, 0, 'Convert it to H.264 MP4 and add it again.');

  if (!codeOnly) {
    // Pace: how long the picture goes without changing.
    const marks = new Set([0, flat.duration]);
    for (const c of flat.V1) { marks.add(c.from); for (const z of c.zooms || []) marks.add(c.from + F(z.at)); }
    for (const c of flat.V2) { marks.add(c.from); if (c.layout === 'full') marks.add(c.from + c.dur); }
    for (const c of flat.V3) if (!QUIET_GRAPHICS.has(c.kind) && !c.overlay) {
      marks.add(c.from);
      // What happens inside a graphic changes the picture too: each point of a list arriving, each word of a
      // kinetic line landing, a counter reaching its number, the two halves of a comparison and its verdict.
      const p = c.props || {};
      const inside = (sec) => { const f = c.from + F(sec); if (f > c.from && f < c.from + c.dur) marks.add(f); };
      if (c.kind === 'list') listTimes(p, fps).slice(0, Array.isArray(p.items) ? Math.min(6, p.items.length) : 0).forEach((t) => inside(t / fps));
      else if (c.kind === 'kinetic' && Array.isArray(p.words)) p.words.forEach((w) => inside(Number(w && w.t) || 0));
      else if (c.kind === 'stat') inside(0.7);
      else if (c.kind === 'compare') { inside(0.45); inside(Math.max(1.5, (c.dur / fps) * 0.56)); }
      else if (c.kind === 'mockup') inside((c.dur / fps) * 0.58);
    }
    const list = [...marks].sort((a, b) => a - b);
    // (5.0.1) Rushes' own zooms are at least a grid's length apart (edit/calm.js), so a hold up to that long is the
    // calm camera at work and not a fault: only a longer one is sent back to be fixed.
    const slowAfter = Math.max(paceMax * 1.3, CALM.grid);
    let slow = 0, worst = 0, worstAt = 0;
    for (let i = 0; i + 1 < list.length; i++) { const d = (list[i + 1] - list[i]) / fps; if (d > slowAfter) { slow++; if (d > worst) { worst = d; worstAt = list[i] / fps; } } }
    if (slow) add('pace-slow', 'warn', slow === 1 ? 'The picture holds too long once' : `The picture holds too long in ${slow} places`, `The longest stretch with no change is ${worst.toFixed(1)} s. For this format and style, something should change about every ${paceMin} to ${paceMax} s.`, worstAt, 'Add B-roll, a graphic there, or cut the scene shorter.');
    const first = list.find((f) => f > 0);
    if (flat.V1.length && first !== undefined && first / fps > 5 && total > 8) add('hook', 'warn', 'Nothing changes in the first 5 seconds', 'People decide in the first 3 to 5 seconds. Start with the strongest line or picture and put a title or a cut inside that window.', 0, 'Add a title to the first scene or shorten it.');
    for (const c of flat.V2) {
      const m = media.get(c.media);
      if (c.dur / fps < MIN_BROLL - 0.05 && c.from + c.dur < flat.duration) { add('broll-short', 'note', 'A B-roll shot is too short to read', `${m ? `"${m.name}"` : 'A shot'} is on screen for ${(c.dur / fps).toFixed(1)} s. Under ${MIN_BROLL} s it reads as a flicker.`, c.from / fps, 'Lengthen it or remove it.'); break; }
    }
    // The same stretch of footage used twice.
    const seen = [];
    let repeat = null;
    for (const c of flat.V1.concat(flat.V2)) {
      const m = media.get(c.media);
      if (!m || m.kind !== 'video') continue;
      const a = c.in, b = c.in + (c.dur / fps) * c.speed;
      for (const o of seen) if (o.media === c.media && Math.min(b, o.b) - Math.max(a, o.a) > 1) { repeat = { c, m }; break; }
      if (repeat) break;
      seen.push({ media: c.media, a, b });
    }
    if (repeat) add('repeat', 'note', 'The same footage appears twice', `More than a second of "${repeat.m.name}" is shown in two places.`, repeat.c.from / fps, 'Use a different part of the clip, or different B-roll.');
    // Graphics with nothing to say, and captions that do not say what is said.
    let at = 0;
    const empties = [], wrong = [], unheard = [];
    for (const s of tl.scenes) {
      const m = s.a && media.get(s.a.media);
      for (const g of s.g || []) {
        if (isEmptyGraphic(g.kind, g.props)) { empties.push({ g, t: at + (g.at || 0), stand: placeholdersIn(g.kind, g.props) }); continue; }
        if (g.kind !== 'caption' || g.auto || !s.a || !m || m.kind !== 'video' || m.hasAudio === false || s.a.mute) continue;
        const text = String((g.props && g.props.text) || '');
        if (Array.isArray(m.words) && m.words.length) {
          const from = s.a.in + (g.at || 0) * (s.a.speed || 1), to = s.a.in + (g.len == null ? s.len : Math.min(s.len, (g.at || 0) + g.len)) * (s.a.speed || 1);
          const heard = wordsIn(m.words, from - 0.4, to + 0.4).map((w) => w[2]);
          if (text && overlap(text, heard) < 0.5) wrong.push({ t: at + (g.at || 0), text, heard: heard.join(' ') });
        } else if (g.by === 'ai' && !(Array.isArray(m.speech) && !m.speech.length)) unheard.push({ t: at + (g.at || 0), text });
      }
      at += s.len;
    }
    for (const o of tl.overlays || []) if (isEmptyGraphic(o.kind, o.props)) empties.push({ g: o, t: 0, stand: placeholdersIn(o.kind, o.props) });
    for (const e of empties.slice(0, 3)) add('graphic-empty', 'warn', e.stand.length ? 'A graphic still has stand-in text' : 'A graphic has no words yet', e.stand.length ? `This ${e.g.kind} reads "${String(e.stand[0]).slice(0, 50)}", which is a stand-in, not real text. It is left off the video until it is changed.` : `This ${e.g.kind} has nothing written in it, so it is not shown.`, e.t, 'Click it on the timeline and type its words, or remove it.');
    for (const w of wrong.slice(0, 3)) add('caption-mismatch', 'warn', 'A caption does not match what is said', `The caption reads "${w.text.slice(0, 70)}". The transcript of that moment says "${w.heard.slice(0, 90) || 'nothing'}".`, w.t, 'Remove the caption to use the words from the transcript, or correct it.');
    if (unheard.length) add('caption-unheard', 'warn', unheard.length === 1 ? 'A caption was written without hearing the words' : `${unheard.length} captions were written without hearing the words`, `This footage has not been transcribed, so "${unheard[0].text.slice(0, 60)}" is a guess at what is said.`, unheard[0].t, 'Transcribe the footage (Media, then the clip), or check each caption by ear.');
    // What the picture check left for a person to decide.
    for (const fl of tl.lookFlags || []) if (fl && fl.text) add('look-flag', 'warn', 'The picture check found a problem', fl.text, (fl.frame || 0) / fps, 'Open the scene and adjust its framing, or move the words.');
    for (const note of (tl.lookNotes || []).slice(0, 3)) add('look-note', 'note', 'A shot may need another picture over it', String(note), 0, 'Add B-roll from Media or the stock library.');
    const voiced = flat.A1.filter((c) => c.kind === 'media' && !c.whole);
    if (voiced.length && !flat.V3.some((c) => c.kind === 'caption')) add('captions', 'note', 'No captions', (ctx.media || []).some((m) => m.tx) ? 'Most people watch short videos with the sound off. Captions from the transcript are switched off for this video.' : 'Most people watch short videos with the sound off. There is no transcript of this footage, so captions have to be typed or pasted.', 0, (ctx.media || []).some((m) => m.tx) ? 'Switch "Captions from what is said" back on in Look and sound.' : 'Transcribe the footage (Settings, Speech to text, in the desktop app), or add a Caption graphic where someone speaks.');
    if (flat.A1.some((c) => Math.abs(c.speed - 1) > 0.03)) add('speed-voice', 'note', 'A voice is sped up or slowed down', 'Changing the speed of a clip changes the pitch of its sound.', 0, 'Keep spoken clips at normal speed, or mute them.');
  }

  // Sound.
  if (!flat.A1.length && !flat.A3.length && !flat.A4.length) add('silent', 'note', 'This video has no sound', 'Sound is half of how a video feels.', 0, 'Pick music in Look and sound, or add effects.');
  if (mix) {
    if (isFinite(mix.lufs) && Math.abs(mix.lufs + 14) > 1.6 && (mix.hasVoice || mix.hasMusic)) add('loudness', 'warn', 'The mix is not at the usual loudness', `It measures ${mix.lufs.toFixed(1)} LUFS. Platforms expect about -14.`, 0);
    if (mix.limitedDb < -6) add('limiter', 'note', 'The loudest moments are being held back hard', `The limiter is taking off up to ${Math.abs(mix.limitedDb).toFixed(0)} dB.`, 0, 'Lower the music or the loudest effect.');
    for (const q of (mix.quiet || []).slice(0, 2)) if (q.at > 0.3 && q.at + q.len < total - 0.3) add('dead-air', 'warn', 'Dead air', `Nothing is heard for ${q.len.toFixed(1)} s. On a phone that reads as a mistake.`, q.at, 'Add music, room tone or trim the gap.');
    for (const p of mix.problems || []) if (p.code === 'audio-missing') { const m = media.get(p.media); add('audio-missing', 'warn', 'The sound of a clip could not be read', `${m ? `"${m.name}"` : 'A clip'} plays without sound.`, 0); }
  }
  return issues;
}
