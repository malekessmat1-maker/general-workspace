// The editing brain Rushes ships with (4.8): src/data/corpus_330.json, what was measured (FFmpeg) and, once the
// Vision trainer has been run, what was seen (Gemini Vision) in 330 finished short edits, one entry for each.
//   An entry is numbers and words from fixed lists about HOW an edit was made: when it cuts, how its shots get
// shorter or longer, how its captions are set and what they sit on, how its camera moves, which transitions it
// strings together, how busy its sound is, and three to five rules that say how to make an edit like it. It holds
// nothing that says WHAT the edit was or whose: no address, no name of a person or a channel, no id of a video,
// none of the words on its screen, no name of a brand, and no picture. cleanEntry() below is the gate every entry
// passes on its way into the file and on its way out of it, so that holds however an entry was made.
//   5.0: the same file also holds 222 edit timelines (learn/epoch.js), each tagged source "epoch" beside the 330
// tagged "gemini_vision". A timeline says WHEN things happen in a finished edit against its own speech (cuts, zooms,
// B-roll, words on screen, lower thirds) and nothing of how it looks: such an entry has no direction of its own
// (`d` is null), was never watched (`vision` is null), keeps only the part of the telemetry a timeline shows, and
// carries its timing in `x`. 552 learned edits in all; the same gate holds for every one of them.
//   Nothing here needs Node or a browser: the window (the prompt enhancer), the main process (the self-test) and
// the trainer all read the corpus through this file.
import { cleanStyleName, hasBrand } from './library.js';

export const CORPUS_VERSION = 1;
export const CORPUS_NAME = 'corpus_330';
/** How many edits the library holds: thirteen folders of ten (01 to 13) and ten of twenty (14 to 23). */
export const CORPUS_TOTAL = 330;
export const CORPUS_FOLDERS = 23;
/**
 * Where an entry came from. "gemini_vision": an edit of the library, measured with FFmpeg and watched by Gemini.
 * "ffmpeg": an edit of the library that has been measured and not watched yet. "epoch": an edit timeline.
 */
export const CORPUS_SOURCES = ['gemini_vision', 'ffmpeg', 'epoch'];
/** How many edit timelines ship in the corpus (5.0), and how many learned edits that makes with the library. */
export const EPOCH_TOTAL = 222;
export const BRAIN_TOTAL = CORPUS_TOTAL + EPOCH_TOTAL;

// ---- the fixed lists an entry's words come from --------------------------------------------------------------------
// (The first five hooks, the first seven transitions, the six plates after "none" and the first six caption motions
// are the ones the 4.8 brief names; the rest fill in what a library of real edits also shows.)
export const HOOK_MECHANICS = ['kinetic stat slam', 'split-screen contrast', 'pattern-interrupt b-roll', 'whip-zoom onto subject', 'annotated ui/proof card',
  'cold-open title card', 'bold claim to camera', 'question on screen', 'mid-action open', 'rapid montage burst', 'before/after reveal', 'visual gag', 'other'];
export const TRANSITION_KINDS = ['smash cut', 'whip pan', 'glitch slice', 'film flash', 'zoom-through', 'page turn', 'hard cut',
  'jump cut', 'match cut', 'blur cut', 'cross dissolve', 'dip to black', 'wipe', 'light leak', 'speed ramp'];
export const CAPTION_ZONES = ['top', 'upper', 'center', 'lower', 'bottom', 'none'];
export const FONT_WEIGHTS = ['light', 'regular', 'bold', 'heavy'];
export const FONT_VIBES = ['serif', 'sans', 'condensed', 'rounded', 'mono', 'handwritten', 'display', 'comic'];
export const PLATE_DESIGNS = ['none', 'brutalist', 'terminal', 'comic panel', 'hud', 'tape', 'glass/soft card', 'solid box', 'pill', 'paper', 'news banner'];
export const CAPTION_PHYSICS = ['slam', 'slide', 'highlighter', 'outline', 'speech bubble', 'fade', 'pop', 'bounce', 'typewriter', 'karaoke', 'cut'];
export const CASES = ['upper', 'sentence', 'mixed'];
/** The filter pills an entry (and every style, preset and template: edit/tags.js) can carry. */
export const CORPUS_TAGS = ['talking', 'fast', 'dark', 'explainer', 'retro'];

// What each of those is in Rushes' own engine (a seen edit steers a real cut through these).
export const TRANSITION_ENGINE = { 'smash cut': 'smash', 'whip pan': 'whip-left', 'glitch slice': 'slice', 'film flash': 'flash', 'zoom-through': 'zoom', 'page turn': 'page', 'hard cut': 'cut',
  'jump cut': 'cut', 'match cut': 'cut', 'blur cut': 'blur', 'cross dissolve': 'fade', 'dip to black': 'dip', wipe: 'wipe-left', 'light leak': 'light-leak', 'speed ramp': 'zoom-blur' };
export const PLATE_ENGINE = { none: 'plain', brutalist: 'brutal', terminal: 'terminal', 'comic panel': 'comic', hud: 'hud', tape: 'tape', 'glass/soft card': 'glass', 'solid box': 'plate', pill: 'pill', paper: 'paper', 'news banner': 'banner' };
export const PHYSICS_ENGINE = { slam: 'slam', slide: 'slide', highlighter: 'marker', outline: 'outline', 'speech bubble': 'bubble', fade: 'fade', pop: 'pop', bounce: 'bounce', typewriter: 'typewriter', karaoke: 'karaoke', cut: 'clean' };
export const VIBE_FONTS = {
  serif: [['Playfair Display', 'Inter'], ['Instrument Serif', 'Manrope'], ['Fraunces', 'Outfit'], ['Cormorant Garamond', 'Sora']], sans: [['Inter', 'Inter'], ['Manrope', 'Manrope'], ['Plus Jakarta Sans', 'Inter'], ['Montserrat', 'Inter']],
  condensed: [['Anton', 'Inter'], ['Bebas Neue', 'Inter'], ['Oswald', 'DM Sans']], rounded: [['Poppins', 'DM Sans'], ['Rubik', 'Inter'], ['Outfit', 'Inter']],
  mono: [['JetBrains Mono', 'Space Grotesk'], ['Space Mono', 'Inter'], ['DM Mono', 'Archivo']], handwritten: [['Permanent Marker', 'Inter'], ['Caveat', 'DM Sans']],
  display: [['Unbounded', 'DM Sans'], ['Syne', 'Inter'], ['Archivo Black', 'Inter'], ['Sora', 'Inter']], comic: [['Bangers', 'Outfit'], ['Rubik', 'Rubik']],
};

// ---- making anything said in words safe to keep --------------------------------------------------------------------
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const r2 = (v) => Math.round(num(v) * 100) / 100;
const one = (list, v, d) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return list.includes(s) ? s : d; };
const many = (list, v, max) => [...new Set((Array.isArray(v) ? v : []).map((x) => String(x == null ? '' : x).trim().toLowerCase()).filter((x) => list.includes(x)))].slice(0, max);
const HEX = /^#[0-9A-F]{6}$/;
const hexOf = (v) => { const s = String(v || '').trim().toUpperCase(); return HEX.test(s) ? s : ''; };

// A word with the name of a brand in it. A name joined to another word by a hyphen or a stroke counts ("X-style",
// "X/Y"): found in the first real run, where a model wrote of an edit as "<a streaming service>-style".
const bare = (w) => String(w).replace(/[^\p{L}\p{N}.']+/gu, '');
const brandIn = (w) => hasBrand(bare(w)) || String(w).split(/[-–—/]+/).some((part) => part && hasBrand(bare(part)));
/** The word with any brand in it taken out: the word itself becomes "a brand", a part of a joined word "brand". */
function unbrand(w) {
  if (hasBrand(bare(w))) return 'a brand';
  if (!brandIn(w)) return w;
  return String(w).split(/([-–—/]+)/).map((part) => (/^[-–—/]+$/.test(part) || !hasBrand(bare(part)) ? part : 'brand')).join('');
}
// Words after which a name was the thing itself ("<name> uses…", "by <name> and…"), not a word describing the next one.
const AFTER_A_NAME = new Set(['and', 'or', 'but', 'nor', 'is', 'are', 'was', 'were', 'be', 'does', 'do', 'did', 'has', 'have', 'had', 'uses', 'use', 'used', 'with', 'in', 'on', 'to', 'for', 'of',
  'at', 'by', 'as', 'than', 'that', 'which', 'who', 'while', 'when', 'before', 'after', 'then', 'so', 'will', 'would', 'can', 'could', 'should', 'may', 'might', 'makes', 'made', 'did', 'into', 'from']);
const BEFORE_A_NOUN = /^(a|an|the|this|that|its|their|our|his|her|my|your|every|each|one)$/i;
/**
 * The words of a sentence with every brand's name gone, and the sentence still a sentence. (4.8.1: the first real run
 * left "a slow cinematic a brand landscape" where a model had named a game.) A name that describes the next word
 * ("<name> landscape", "a <name> block") is dropped, and "a"/"an" before it is made to fit the word now after it; a
 * name that is the thing itself ("made by <name>.", "<name> uses…") becomes "a brand"; a name joined to another word
 * keeps the join ("brand-style").
 */
function withoutBrands(text) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!hasBrand(bare(w))) { out.push(brandIn(w) ? unbrand(w) : w); continue; }
    const head = (w.match(/^[(\[]+/) || [''])[0];
    const tail = (w.match(/[.,;:!?)\]]+$/) || [''])[0];
    const prev = out.length ? out[out.length - 1] : '';
    const next = words[i + 1] || '';
    const opens = !prev || /[.!?]$/.test(prev);
    const describing = !tail && !!bare(next) && !AFTER_A_NAME.has(bare(next).toLowerCase()) && !hasBrand(bare(next));
    if (describing) {
      // ("<name> and <name> titles": the first is "a brand" by now, and one is enough.)
      if (/^(and|or)$/i.test(prev) && /brand$/.test(out[out.length - 2] || '')) { out.pop(); continue; }
      if (/^an?$/i.test(prev)) out[out.length - 1] = (prev[0] === 'A' ? 'A' : 'a') + (/^[aeiou]/i.test(bare(next)) ? 'n' : '');
      words[i + 1] = head + (opens ? next.charAt(0).toUpperCase() + next.slice(1) : next);
      continue;
    }
    if (/^an$/i.test(prev)) out[out.length - 1] = prev[0] === 'A' ? 'A' : 'a';
    out.push(head + (opens ? 'A brand' : BEFORE_A_NOUN.test(prev) ? 'brand' : 'a brand') + tail);
  }
  return out.join(' ');
}

/**
 * A sentence about craft with everything taken out that could say whose edit it was or what it said: addresses,
 * @names, #tags, anything in quotation marks (words that were on the screen), names of brands, long runs of
 * digits (ids). What is left is tidied and cut to `max` letters at the end of a word.
 */
export function cleanText(text, max = 180) {
  let s = String(text == null ? '' : text).replace(/[\u0000-\u001f]+/g, ' ');
  s = s.replace(/\bhttps?:\/\/\S+/gi, ' ').replace(/\bwww\.\S+/gi, ' ').replace(/\b[\w.-]+\.(com|net|org|io|tv|co|app|ly)\b\S*/gi, ' ');
  s = s.replace(/(^|[\s(])[@#][\w.]{2,}/g, '$1').replace(/\b\d{9,}\b/g, ' ');
  // (Words that were on the screen come quoted: the quotation goes, what was said about it stays.)
  s = s.replace(/"[^"\n]{0,160}"/g, 'the line').replace(/[“][^”\n]{0,160}[”]/g, 'the line').replace(/(^|[\s(])'[^'\n]{2,160}'(?=[\s).,;:!?]|$)/g, '$1the line').replace(/["“”]/g, '');
  s = withoutBrands(s);
  s = s.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
  if (s.length > max) { s = s.slice(0, max); const k = s.lastIndexOf(' '); if (k > max * 0.6) s = s.slice(0, k); s = s.replace(/[\s,;:(-]+$/, '') + '.'; }
  return s;
}

/** Three to five rules, each a sentence a person could follow; fewer than three usable ones is none at all. */
export function cleanRules(list, { min = 3, max = 5, len = 200 } = {}) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    const raw = typeof x === 'string' ? x : x && typeof x === 'object' ? x.rule || x.text || '' : '';
    // (A rule that points at someone or somewhere is not a rule about craft: it is dropped whole, not tidied.)
    if (/https?:\/\/|\bwww\.|(^|[\s(])@[\w.]{2,}/i.test(String(raw))) continue;
    const s = cleanText(raw, len);
    if (s.split(' ').length < 4 || out.some((y) => y.toLowerCase() === s.toLowerCase())) continue;
    out.push(/[.!?]$/.test(s) ? s : s + '.');
    if (out.length >= max) break;
  }
  return out.length >= min ? out : [];
}

/** The id of an edit in the library: its folder's number and its own, "14-07". '' when either is missing. */
export function entryId(folder, num) {
  const f = Math.round(num0(folder)), n = Math.round(num0(num));
  return f >= 1 && f <= 99 && n >= 1 && n <= 999 ? `${String(f).padStart(2, '0')}-${String(n).padStart(2, '0')}` : '';
}
function num0(v) { const m = /\d+/.exec(String(v == null ? '' : v)); return m ? Number(m[0]) : 0; }
export const isEntryId = (id) => typeof id === 'string' && /^\d{2}-\d{2,3}$/.test(id);

const list3 = (v) => (Array.isArray(v) && v.length >= 3 ? [0, 1, 2].map((k) => clamp(Math.round(num(v[k])), 0, 255)) : null);
const shares = (o, keys) => Object.fromEntries(keys.filter((k) => o && num(o[k]) > 0).map((k) => [k, r2(clamp(num(o[k]), 0, 1))]));
const ANALYZER_TRANS = ['hard-cut', 'jump-cut', 'smash-cut', 'whip-pan', 'glitch', 'flash', 'burn', 'zoom-through', 'blur-cut', 'dissolve', 'dip', 'page-turn', 'wipe', 'iris'];
const CAMS = ['static', 'drift', 'push', 'handheld', 'whip'];
const ENTRIES = ['cut', 'pop', 'bounce', 'slide', 'slam', 'fade'];

/**
 * What was measured, made safe: only numbers and words from fixed lists come through. null when there is none.
 * `source` "epoch": an edit timeline shows its cuts, its zooms and how much of the time the picture is away from the
 * speaker, and nothing of colour, sound or transitions. Only what it shows is kept: no number is made up for the rest.
 */
export function cleanTelemetry(t, source = '') {
  if (!t || typeof t !== 'object' || !t.cuts) return null;
  const c = t.cuts || {}, cam = t.camera || {}, col = t.colour || {}, cap = t.captions || {}, au = t.audio || {}, lay = t.layout || {};
  const times = (Array.isArray(c.times) ? c.times : []).map((x) => r2(x)).filter((x) => x > 0 && x < 1200).slice(0, 48);
  const grade = col.grade && typeof col.grade === 'object' ? col.grade : {};
  if (source === 'epoch') return {
    seconds: r2(clamp(num(t.seconds), 0, 1200)), shape: one(['vertical', 'landscape', 'square'], t.shape, 'landscape'), fps: r2(clamp(num(t.fps, 30), 1, 240)),
    cuts: {
      n: Math.round(clamp(num(c.n), 0, 5000)), perMin: r2(clamp(num(c.perMin), 0, 600)), times,
      shot: { median: r2(num(c.shot && c.shot.median)), short: r2(num(c.shot && c.shot.short)), long: r2(num(c.shot && c.shot.long)) },
      curve: (Array.isArray(c.curve) ? c.curve : []).slice(0, 10).map((x) => r2(clamp(num(x), 0, 60))),
      hook: { cuts: Math.round(clamp(num(c.hook && c.hook.cuts), 0, 60)), first: r2(clamp(num(c.hook && c.hook.first), 0, 1200)), rate: r2(clamp(num(c.hook && c.hook.rate), 0, 30)) },
      accel: r2(clamp(num(c.accel, 1), 0, 30)),
    },
    camera: { punchPerMin: r2(clamp(num(cam.punchPerMin), 0, 200)), pushPerMin: r2(clamp(num(cam.pushPerMin), 0, 200)) },
    layout: { talking: !!lay.talking, away: r2(clamp(num(lay.away), 0, 1)) },
  };
  const out = {
    seconds: r2(clamp(num(t.seconds), 0, 1200)), shape: one(['vertical', 'landscape', 'square'], t.shape, 'vertical'), fps: r2(clamp(num(t.fps, 30), 1, 240)),
    cuts: {
      n: Math.round(clamp(num(c.n), 0, 5000)), perMin: r2(clamp(num(c.perMin), 0, 600)), times,
      shot: { median: r2(num(c.shot && c.shot.median)), short: r2(num(c.shot && c.shot.short)), long: r2(num(c.shot && c.shot.long)) },
      curve: (Array.isArray(c.curve) ? c.curve : []).slice(0, 10).map((x) => r2(clamp(num(x), 0, 60))),
      hook: { cuts: Math.round(clamp(num(c.hook && c.hook.cuts), 0, 60)), first: r2(clamp(num(c.hook && c.hook.first), 0, 1200)), rate: r2(clamp(num(c.hook && c.hook.rate), 0, 30)) },
      accel: r2(clamp(num(c.accel, 1), 0, 30)), onBeat: r2(clamp(num(c.onBeat), 0, 1)),
    },
    trans: shares(t.trans, ANALYZER_TRANS), seq: many(ANALYZER_TRANS, t.seq, 16),
    camera: { ...shares(cam, CAMS), punchPerMin: r2(clamp(num(cam.punchPerMin), 0, 200)), snapPerMin: r2(clamp(num(cam.snapPerMin), 0, 200)), shake: r2(clamp(num(cam.shake), 0, 100)) },
    colour: {
      curve: { shadows: list3(col.curve && col.curve.shadows) || [20, 20, 20], mids: list3(col.curve && col.curve.mids) || [120, 120, 120], highs: list3(col.curve && col.curve.highs) || [230, 230, 230] },
      black: Math.round(clamp(num(col.black), 0, 255)), white: Math.round(clamp(num(col.white, 255), 0, 255)), median: Math.round(clamp(num(col.median, 120), 0, 255)),
      saturation: r2(clamp(num(col.saturation), 0, 1)), warmth: r2(clamp(num(col.warmth), -1, 1)), spread: r2(clamp(num(col.spread), 0, 1)),
      grade: { contrast: r2(clamp(num(grade.contrast, 1), 0.5, 2)), saturation: r2(clamp(num(grade.saturation, 1), 0, 2)), brightness: r2(clamp(num(grade.brightness, 1), 0.5, 1.5)), warmth: r2(clamp(num(grade.warmth), -0.5, 0.5)),
        vignette: r2(clamp(num(grade.vignette), 0, 1)), grain: r2(clamp(num(grade.grain), 0, 1)), letterbox: !!grade.letterbox, ...(num(grade.fade) > 0 ? { fade: r2(clamp(num(grade.fade), 0, 0.5)) } : null) },
      palette: (Array.isArray(col.palette) ? col.palette : []).map(hexOf).filter(Boolean).slice(0, 5),
    },
    captions: cap.on ? {
      on: true, zone: one(CAPTION_ZONES, cap.zone, 'lower'), y: r2(clamp(num(cap.y, 0.8), 0, 1)), words: r2(clamp(num(cap.words, 2), 0.5, 12)), lines: r2(clamp(num(cap.lines, 1), 1, 6)),
      size: r2(clamp(num(cap.size, 1), 0.2, 4)), upper: !!cap.upper, plate: one(['dark', 'light', 'colour'], cap.plate, ''), ink: hexOf(cap.ink), accent: hexOf(cap.accent),
      entry: one(ENTRIES, cap.entry, 'cut'), perMin: r2(clamp(num(cap.perMin), 0, 600)), share: r2(clamp(num(cap.share), 0, 1)), chunk: r2(clamp(num(cap.chunk), 0, 30)), second: !!cap.second,
    } : { on: false },
    audio: au.silent ? { silent: true } : {
      lufs: r2(clamp(num(au.lufs, -20), -70, 0)), lra: r2(clamp(num(au.lra), 0, 40)), peak: r2(clamp(num(au.peak, -1), -60, 6)), bpm: Math.round(clamp(num(au.bpm), 0, 260)),
      hitsPerMin: r2(clamp(num(au.hitsPerMin), 0, 600)), bassPerMin: r2(clamp(num(au.bassPerMin), 0, 600)), sfxPerMin: r2(clamp(num(au.sfxPerMin), 0, 600)), risersPerMin: r2(clamp(num(au.risersPerMin), 0, 120)),
      whooshOnCuts: r2(clamp(num(au.whooshOnCuts), 0, 1)), onHit: r2(clamp(num(au.onHit), 0, 1)), speech: r2(clamp(num(au.speech), 0, 1)), hookLift: r2(clamp(num(au.hookLift), -40, 40)),
      loud: (Array.isArray(au.loud) ? au.loud : []).slice(0, 10).map((x) => r2(clamp(num(x, -30), -70, 0))),
    },
    layout: { split: !!lay.split, cardsPerMin: r2(clamp(num(lay.cardsPerMin), 0, 120)), talking: !!lay.talking, away: r2(clamp(num(lay.away), 0, 1)) },
  };
  return out;
}

const DIR_CAMERAS = ['beat', 'snap', 'snap-hold', 'punch', 'drift', 'push', 'handheld', 'static'];
const DIR_PLACES = ['top', 'upper', 'center', 'lower', 'bottom'];
const DIR_ENERGY = ['minimal', 'light', 'medium', 'high'];
const word = (v, max = 24) => String(v == null ? '' : v).replace(/[^\p{L}\p{N} -]+/gu, '').trim().slice(0, max);

/**
 * The direction an entry lends a cut (how Rushes itself would set this edit: edit/custom.js cleanDirection made
 * it, and makes it safe again wherever it is used). Kept here to its plain parts.
 */
export function cleanSeedDirection(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.pace)) return null;
  const cap = d.captions || {}, f = d.fonts || {}, s = d.sound || {}, b = d.broll || {};
  const p0 = r2(clamp(num(d.pace[0], 1.6), 0.6, 6));
  return {
    pace: [p0, r2(clamp(num(d.pace[1], 3.4), p0 + 0.3, 8))], camera: one(DIR_CAMERAS, d.camera, 'punch'),
    captions: { look: word(cap.look) || 'pop', words: Math.round(clamp(num(cap.words, 3), 1, 5)), size: r2(clamp(num(cap.size, 1), 0.75, 1.25)), case: cap.case === 'sentence' ? 'sentence' : 'upper', place: one(DIR_PLACES, cap.place, 'lower') },
    fonts: { heading: word(f.heading, 32) || 'Archivo', body: word(f.body, 32) || 'Inter' }, plate: word(d.plate) || 'plain',
    transitions: (Array.isArray(d.transitions) ? d.transitions : []).map((x) => word(x)).filter(Boolean).slice(0, 5), titles: word(d.titles) || 'rise',
    sound: { energy: one(DIR_ENERGY, s.energy, 'medium'), flavour: word(s.flavour) || 'studio' }, music: word(d.music) || 'corporate', kind: word(d.kind),
    broll: { amount: word(b.amount) || 'balanced', framing: (Array.isArray(b.framing) ? b.framing : []).map((x) => word(x)).filter(Boolean).slice(0, 4) },
    grade: word(d.grade && typeof d.grade === 'object' ? d.grade.base : d.grade) || 'natural',
    palette: { background: hexOf(d.palette && d.palette.background) || '#0D0F14', text: hexOf(d.palette && d.palette.text) || '#FFFFFF', accent: hexOf(d.palette && d.palette.accent) || '#FFC83D' },
  };
}

/** What Gemini Vision said of an edit's contact sheet, held to the fixed lists. null when it says too little to keep. */
export function cleanVision(v) {
  if (!v || typeof v !== 'object') return null;
  const h = v.hook && typeof v.hook === 'object' ? v.hook : {}, tr = v.transitions && typeof v.transitions === 'object' ? v.transitions : {}, ty = v.type || v.typography || v.captions || {};
  const rules = cleanRules(v.rules || v.director_rules || v.directorRules);
  const mechanic = one(HOOK_MECHANICS, h.mechanic, '');
  const sequence = many(TRANSITION_KINDS, tr.sequence, 8);
  if (!mechanic || !rules.length) return null;
  const zone = one(CAPTION_ZONES, ty.zone || ty.placement, 'none');
  return {
    model: String(v.model || '').replace(/[^\w.:-]+/g, '').slice(0, 48), at: /^\d{4}-\d{2}-\d{2}$/.test(String(v.at || '')) ? String(v.at) : '',
    hook: { mechanic, detail: cleanText(h.detail || h.description || '', 160) },
    transitions: { sequence: sequence.length ? sequence : ['hard cut'], signature: one(TRANSITION_KINDS, tr.signature, sequence[0] || 'hard cut') },
    type: {
      zone, words: zone === 'none' ? 0 : Math.round(clamp(num(ty.words ?? ty.wordsPerChunk ?? ty.words_per_chunk, 2), 1, 8)), weight: one(FONT_WEIGHTS, ty.weight, 'bold'), vibe: one(FONT_VIBES, ty.vibe || ty.typeface, 'sans'),
      pairing: one(['', ...FONT_VIBES], ty.pairing, ''), plate: one(PLATE_DESIGNS, ty.plate, 'none'), physics: one(CAPTION_PHYSICS, ty.physics || ty.animation, 'cut'), case: one(CASES, ty.case, 'mixed'),
      accent: hexOf(ty.accent),
    },
    rules, why: cleanText(v.why || '', 200),
    // (4.8.1: how it was seen. Left out for a contact sheet, which is how every edit was seen before.)
    ...(v.saw === 'video' ? { saw: 'video' } : {}),
  };
}

const sh = (v) => r2(clamp(num(v), 0, 1));
const int = (v, hi) => Math.round(clamp(num(v), 0, hi));
const TEXT_ZONES = ['top', 'upper', 'center', 'lower', 'bottom'];
/**
 * How an edit timeline is timed against its own speech (learn/epoch.js measureEpoch), made safe: numbers, yes or
 * no, and two colours. A thing the timeline does not have (no zoom, no B-roll, no words on screen, no lower third)
 * is { n: 0 }, never a guess. null when it is not such a block.
 */
export function cleanTiming(x) {
  if (!x || typeof x !== 'object' || !x.cuts || !x.speech) return null;
  const sp = x.speech || {}, b = x.base || {}, c = x.cuts || {}, z = x.zoom || {}, br = x.broll || {}, tx = x.text || {}, lo = x.lower || {}, cap = x.captions || {}, mu = x.music, hk = x.hook || {};
  const kinds = num(c.hard) + num(c.jump) + num(c.zoom) > 0;
  const zones = tx.zones && typeof tx.zones === 'object' ? tx.zones : {};
  return {
    v: 1,
    speech: { share: sh(sp.share), wpm: int(sp.wpm, 400), pause: r2(clamp(num(sp.pause), 0, 30)) },
    faces: sh(x.faces),
    base: { pause: sh(b.pause), boundary: sh(b.boundary), start: sh(b.start) },
    cuts: { ...(kinds ? { hard: sh(c.hard), jump: sh(c.jump), zoom: sh(c.zoom) } : {}), inPause: sh(c.inPause), onSentence: sh(c.onSentence) },
    zoom: num(z.n) > 0 ? {
      n: int(z.n, 5000), cut: int(z.cut, 5000), perMin: r2(clamp(num(z.perMin), 0, 600)), amount: r2(clamp(num(z.amount), 0, 4)), hold: r2(clamp(num(z.hold), 0, 1200)), push: sh(z.push),
      ...(z.onSentence != null ? { onSentence: sh(z.onSentence) } : {}), ...(z.inPause != null ? { inPause: sh(z.inPause) } : {}), firstAt: r2(clamp(num(z.firstAt), 0, 1200)),
    } : { n: 0 },
    broll: num(br.n) > 0 ? {
      n: int(br.n, 5000), perMin: r2(clamp(num(br.perMin), 0, 600)), share: sh(br.share), len: r2(clamp(num(br.len), 0, 1200)), firstAt: r2(clamp(num(br.firstAt), 0, 1200)),
      runs: int(br.runs, 5000), onSentence: sh(br.onSentence), inPause: sh(br.inPause),
    } : { n: 0 },
    text: num(tx.n) > 0 ? {
      n: int(tx.n, 5000), perMin: r2(clamp(num(tx.perMin), 0, 600)), len: r2(clamp(num(tx.len), 0, 1200)), words: r2(clamp(num(tx.words, 1), 1, 40)), upper: sh(tx.upper), spoken: sh(tx.spoken), firstAt: r2(clamp(num(tx.firstAt), 0, 1200)),
      zones: Object.fromEntries(TEXT_ZONES.filter((k) => num(zones[k]) > 0).map((k) => [k, sh(zones[k])])),
    } : { n: 0 },
    lower: num(lo.n) > 0 ? { n: int(lo.n, 5000), firstAt: r2(clamp(num(lo.firstAt), 0, 1200)), len: r2(clamp(num(lo.len), 0, 1200)), y: sh(lo.y) } : { n: 0 },
    captions: cap.on ? { on: true, share: sh(cap.share), words: int(cap.words, 12), y: sh(cap.y), size: Math.round(clamp(num(cap.size), 0, 0.5) * 1000) / 1000, emphasis: sh(cap.emphasis), ink: hexOf(cap.ink), accent: hexOf(cap.accent) } : { on: false },
    ...(mu && typeof mu === 'object' ? { music: { on: !!mu.on, share: sh(mu.share), ...(mu.gainDb != null && Number.isFinite(Number(mu.gainDb)) ? { gainDb: r2(clamp(num(mu.gainDb), -60, 12)) } : {}) } } : {}),
    hook: { marker: !!hk.marker, cuts: int(hk.cuts, 60), text: !!hk.text, broll: !!hk.broll, zoom: !!hk.zoom, talk: !!hk.talk },
  };
}

/** One entry of the corpus, made safe. null when it is not an entry at all (no id, or nothing measured). */
export function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const id = isEntryId(e.id) ? e.id : entryId(e.f, e.n);
  // (5.0) An edit timeline: it says when things happen, and nothing of how the edit looks. It is kept only whole:
  // without its timing it has nothing to say.
  const x = e.source === 'epoch' ? cleanTiming(e.x) : null;
  if (e.source === 'epoch' && !x) return null;
  const t = cleanTelemetry(e.t, x ? 'epoch' : '');
  if (!id || !t) return null;
  const vision = x ? null : cleanVision(e.vision);
  const hook = e.hook && typeof e.hook === 'object' ? e.hook : {};
  return {
    id, f: Number(id.slice(0, 2)), n: Number(id.slice(3)), source: x ? 'epoch' : vision ? 'gemini_vision' : 'ffmpeg',
    arch: cleanStyleName(e.arch, 'Reference edits'), kind: word(e.kind), tags: many(CORPUS_TAGS, e.tags, 5), w: r2(clamp(num(e.w, 1), 0.2, 4)), parts: Math.round(clamp(num(e.parts, 1), 1, 12)),
    t, d: x ? null : cleanSeedDirection(e.d),
    hook: vision ? { mechanic: vision.hook.mechanic, by: 'vision' } : { mechanic: one(HOOK_MECHANICS, hook.mechanic, 'other'), by: 'rule' },
    rules: cleanRules(e.rules, { len: 160 }), vision,
    ...(x ? { x } : {}),
  };
}

/**
 * A corpus made safe, its entries in the order of the library (01-01 to 23-20). Anything that is not a corpus gives
 * an empty one, so nothing that reads it has to check twice.
 */
export function cleanCorpus(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const seenIds = new Set(), entries = [];
  for (const x of Array.isArray(r.entries) ? r.entries : []) { const e = cleanEntry(x); if (e && !seenIds.has(e.id)) { seenIds.add(e.id); entries.push(e); } }
  entries.sort((a, b) => a.f - b.f || a.n - b.n);
  const seen = entries.filter((e) => e.vision).length;
  const sources = {};
  for (const k of CORPUS_SOURCES) { const n = entries.filter((e) => e.source === k).length; if (n) sources[k] = n; }
  return {
    v: CORPUS_VERSION, name: CORPUS_NAME, made: /^\d{4}-\d{2}-\d{2}$/.test(String(r.made || '')) ? r.made : '', analyzer: Math.round(num(r.analyzer)), trainer: Math.round(num(r.trainer)),
    total: entries.length, seen, sources, models: [...new Set(entries.map((e) => e.vision && e.vision.model).filter(Boolean))], entries,
  };
}

/** The corpus as it is kept: one entry to a line, so two versions of it can be told apart line by line. */
export function corpusText(corpus) {
  const { entries, ...head } = corpus;
  return `${JSON.stringify(head).slice(0, -1)},"entries":[\n${entries.map((e) => JSON.stringify(e)).join(',\n')}\n]}\n`;
}

/** Put a newly made entry into a corpus (in place of the one with its id, or added). Resolves the new corpus. */
export function mergeEntry(corpus, entry, { made = '' } = {}) {
  const e = cleanEntry(entry);
  const base = cleanCorpus(corpus);
  if (!e) return base;
  return cleanCorpus({ ...base, made: made || base.made, analyzer: (corpus && corpus.analyzer) || base.analyzer, trainer: (corpus && corpus.trainer) || base.trainer, entries: [...base.entries.filter((x) => x.id !== e.id), e] });
}

/** What a corpus holds, in numbers: for the self-test, the trainer's last line and the window. */
export function corpusStats(corpus) {
  const c = corpus && Array.isArray(corpus.entries) ? corpus : { entries: [] };
  const folders = new Map();
  for (const e of c.entries) { const g = folders.get(e.f) || { f: e.f, arch: e.arch, edits: 0, seen: 0 }; g.edits++; if (e.vision) g.seen++; folders.set(e.f, g); }
  const seen = c.entries.filter((e) => e.vision).length;
  // (5.0) `library`: the edits of the library (measured with FFmpeg, watched or not); `epoch`: the edit timelines.
  // `measured`: edits of the library that have not been watched yet (a timeline is never watched and is not counted).
  const epoch = c.entries.filter((e) => e.source === 'epoch').length, library = c.entries.length - epoch;
  // (4.8.1: `video`: how many of those seen were watched whole, as video with sound, and not as a contact sheet.)
  return { total: c.entries.length, library, epoch, seen, video: c.entries.filter((e) => e.vision && e.vision.saw === 'video').length, measured: library - seen, folders: [...folders.values()].sort((a, b) => a.f - b.f), full: library >= CORPUS_TOTAL, models: c.models || [], made: c.made || '' };
}

/**
 * Whether anything in a corpus says whose an edit was or what it said: an address, an @name, a long id, a brand.
 * Resolves the list of what was found (empty when it is clean): a check for the tests and for the trainer before
 * it writes.
 */
export function corpusLeaks(corpus) {
  const text = JSON.stringify(corpus || {});
  const found = [];
  const say = (re, what) => { const m = re.exec(text); if (m) found.push(`${what}: ${m[0].slice(0, 60)}`); };
  say(/https?:\/\//i, 'an address'); say(/\b(tiktok|youtube|instagram|youtu\.be)\b/i, 'a site'); say(/(^|[^\w#])@[A-Za-z][\w.]{2,}/, 'an @name'); say(/\b\d{12,}\b/, 'an id');
  say(/\.(mp4|mov|m4v|webm|mkv)\b/i, 'a file name');
  for (const e of (corpus && corpus.entries) || []) {
    for (const s of [e.arch, ...(e.rules || []), ...(e.vision ? [e.vision.hook.detail, e.vision.why, ...e.vision.rules] : [])]) if (s && s.split(/\s+/).some(brandIn)) { found.push(`a brand in ${e.id}: ${String(s).slice(0, 60)}`); break; }
  }
  return found;
}
