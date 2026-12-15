// The settings of a video's look that the person, the Caption Studio and an AI may change after a take is made,
// and what each may be set to. They live in ONE place, the timeline's own `look`, which the preview and the export
// are both drawn from (engine/kit.jsx reads it for every caption): nothing here is a setting of the screen only.
//
// cleanLook() is the gate every change to them goes through, wherever it comes from: a slider, a preset, or the
// "look" of an AI's reply. What is not a setting, or is not a value that setting takes, is left out.
//
// 5.1, the Caption Studio: six whole caption styles to choose with one click (CAPTION_PRESETS), and every part of a
// caption on a control of its own: the face and its weight, the size in pixels, the case, how many words to a line
// and how many lines, the colour of the words and the colours of the word being said, the outline, the shadow, a
// pill or a band behind the line, how high it sits (with the Face-Safe lock), how the words arrive, and whether it
// is set with depth behind the speaker.
import { safeFor } from '../engine/safezones.js';
import { LOOKS } from '../engine/grade.js';
import { CAPTION_MODES, CAPTION_ANIMS, capUnits, capWeight, capStroke, captionFace, captionTransform, DEFAULT_LOOK } from '../engine/kit-base.js';
import { FONT_LIST } from '../ai/guide.js';

export const CAPTION_PLACES = ['top', 'upper', 'center', 'lower', 'bottom'];
export const CAPTION_CASES = ['', 'upper', 'sentence', 'lower', 'title'];
export const CAPTION_CASE_LABELS = { '': 'As the look has it', upper: 'CAPITALS', sentence: 'As typed', lower: 'lower case', title: 'Each Word Capitalised' };
export const CAPTION_BG_SHAPES = ['pill', 'scrim'];
export const CAPTION_ALIGNS = ['center', 'left'];
const FONTS = FONT_LIST.split(',').map((s) => s.trim()).filter(Boolean);
export const CAPTION_FONTS = FONTS;
const hex = (v) => (typeof v === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim()) ? v.trim().toUpperCase() : null);
const num = (v, lo, hi, step = 0) => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; if (typeof n !== 'number' || !Number.isFinite(n)) return null; const c = Math.min(hi, Math.max(lo, n)); return step ? Math.round(c / step) * step : c; };
const r2 = (v) => Math.round(v * 100) / 100;
/** '' takes a setting off (the look's own is used again); anything else goes through `fix`. */
const orNone = (fix) => (v) => (v === '' ? '' : fix(v));
const bool = (v) => (v === true || v === 'true' || v === 'on' ? true : v === false || v === 'false' || v === 'off' ? false : null);

/**
 * Each setting: what it is called in the look, and how a value for it is made regular (null when it is not one).
 * `''` means "as the look has it": the setting is taken off.
 */
export const LOOK_SETTINGS = {
  captionMode: orNone((v) => (CAPTION_MODES.includes(v) ? v : null)),
  captionPos: orNone((v) => (v === 'middle' ? 'center' : CAPTION_PLACES.includes(v) ? v : null)),
  captionSize: orNone((v) => { const n = num(v, 0.4, 2.5); return n == null ? null : r2(n); }),
  captionCase: (v) => (v === 'as-typed' || v === 'none' ? 'sentence' : CAPTION_CASES.includes(v) ? v : null),
  captionChunk: (v) => { const n = num(v, 1, 5, 1); return n == null ? null : n; },
  captionFont: (v) => (v === '' ? '' : FONTS.find((f) => f.toLowerCase() === String(v || '').trim().toLowerCase()) || null),
  accent: hex,
  ink: hex,
  // ---- 5.1: the Caption Studio ----
  captionWeight: orNone((v) => num(v, 400, 900, 100)),
  captionPerLine: orNone((v) => num(v, 1, 8, 1)),
  captionLines: orNone((v) => num(v, 1, 2, 1)),
  // ---- 6.0: the caption ceilings: an archetype's letters-to-a-line, and the filler-free caption of QA_CAPT_01 ----
  captionCpl: orNone((v) => num(v, 10, 42, 1)),
  captionCondense: (v) => (v === true ? true : v === false ? false : null),
  // ---- 6.0: the colour pipeline (engine/grade.js) and the WCAG scrim fallback ----
  colorLook: orNone((v) => (LOOKS[String(v)] ? String(v) : null)),
  autoGrade: bool,
  autoLog: bool,
  scrimFallback: bool,
  captionColor: orNone(hex),
  captionActive: orNone(hex),
  captionActive2: orNone(hex),
  captionActive3: orNone(hex),
  captionStroke: orNone((v) => { const n = num(v, 0, 16, 0.5); return n == null ? null : n; }),
  captionStrokeColor: orNone(hex),
  captionShadow: orNone((v) => { const n = num(v, 0, 1); return n == null ? null : r2(n); }),
  captionBg: orNone((v) => { const n = num(v, 0, 1); return n == null ? null : r2(n); }),
  captionBgShape: orNone((v) => (CAPTION_BG_SHAPES.includes(v) ? v : null)),
  captionBgColor: orNone(hex),
  captionY: orNone((v) => { const n = num(v, 0.06, 0.94); return n == null ? null : Math.round(n * 1000) / 1000; }),
  captionSafe: bool,
  captionAlign: orNone((v) => (v === 'centre' ? 'center' : CAPTION_ALIGNS.includes(v) ? v : null)),
  captionAnim: orNone((v) => (CAPTION_ANIMS.includes(v) ? v : null)),
  captionBehind: bool,
  captionDepth: orNone((v) => { const n = num(v, 0, 2); return n == null ? null : r2(n); }),
  captionPreset: orNone((v) => (CAPTION_PRESETS.some((p) => p.id === v) ? v : null)),
};
/**
 * A change to the look as it was asked for, made whole: a preset named in it ("captionPreset") is every setting of
 * that preset, with whatever else was asked for on top of it. Resolves the change to give applyLook().
 */
export function lookChange(patch) {
  if (!patch || typeof patch !== 'object') return {};
  const p = typeof patch.captionPreset === 'string' && patch.captionPreset ? captionPreset(patch.captionPreset) : null;
  if (!p) return cleanLook(patch);
  const { captionPreset: _id, ...rest } = patch;
  return { ...presetLook(p.id), ...cleanLook(rest) };
}

/** A change to the captions in a few words, for the note of what was done: "Hormozi Pop, y 0.6". */
export function describeLook(asked) {
  if (!asked || typeof asked !== 'object') return '';
  const p = typeof asked.captionPreset === 'string' ? captionPreset(asked.captionPreset) : null;
  const rest = Object.entries(cleanLook(asked)).filter(([k]) => k !== 'captionPreset').map(([k, v]) => `${k.replace(/^caption/, '').toLowerCase() || k} ${v === '' ? 'as the look has it' : v}`);
  return [p ? p.name : '', ...rest].filter(Boolean).join(', ');
}

/** The settings that are the Caption Studio's own: a preset sets or clears every one of them. */
export const STUDIO_KEYS = ['captionMode', 'captionPos', 'captionSize', 'captionCase', 'captionFont', 'captionWeight', 'captionPerLine', 'captionLines', 'captionColor', 'captionActive', 'captionActive2', 'captionActive3',
  'captionStroke', 'captionStrokeColor', 'captionShadow', 'captionBg', 'captionBgShape', 'captionBgColor', 'captionY', 'captionSafe', 'captionAlign', 'captionAnim', 'captionBehind', 'captionDepth', 'captionPreset'];
/** Settings that change where a caption is or how much room it takes: captions the arranger placed are placed again after one of these. */
export const SHAPING = new Set(['captionMode', 'captionPos', 'captionSize', 'captionCase', 'captionFont', 'captionWeight', 'captionPerLine', 'captionLines', 'captionChunk', 'captionStroke', 'captionBg', 'captionBgShape', 'captionY', 'captionSafe', 'captionAlign', 'captionAnim', 'captionBehind', 'captionDepth']);

/** A change to the look with only real settings and real values in it: {} when there is nothing to change. */
export function cleanLook(patch) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  for (const [k, fix] of Object.entries(LOOK_SETTINGS)) {
    if (patch[k] === undefined || patch[k] === null) continue;
    const v = fix(patch[k]);
    if (v !== null) out[k] = v;
  }
  return out;
}

/**
 * A look with a change made to it (the change goes through cleanLook). A setting given as '' is taken off: the key is
 * removed, so the look says nothing about it and the caption look's own is drawn. Resolves a new look; the one
 * given is not touched.
 */
export function applyLook(look, patch) {
  const next = { ...(look || {}) };
  const clean = cleanLook(patch);
  for (const [k, v] of Object.entries(clean)) {
    if (v === '' && k !== 'captionCase') delete next[k]; else next[k] = v;
  }
  // (Face-Safe is on unless it was turned off: "on" is not written down.)
  if (next.captionSafe === true) delete next.captionSafe;
  if (next.captionBehind === false) delete next.captionBehind;
  return next;
}

// ---- size in pixels ---------------------------------------------------------------------------------------------------
/** The height of a caption's letters in pixels of the video (its short side `side` pixels), for a look. */
export const captionPx = (look, side = 1080) => Math.round((side / 100) * capUnits((look && look.captionMode) || 'pop') * (Number(look && look.captionSize) || 1));
/** The size setting that makes the letters `px` pixels high in a caption look, on a video whose short side is `side`. */
export const sizeForPx = (px, mode, side = 1080) => r2(Math.min(2.5, Math.max(0.4, px / ((side / 100) * capUnits(mode || 'pop')))));

// ---- the six styles ---------------------------------------------------------------------------------------------------
// Each is a whole caption style: every Caption Studio setting is set or cleared by it, so choosing one never leaves a
// trace of the one before. Sizes are in pixels of a 1080-wide (or 1080-high) frame.
export const CAPTION_PRESETS = [
  { id: 'hormozi', name: 'Hormozi Pop', line: 'Heavy capitals, three words at a time; the word being said pops in colour.',
    look: { captionMode: 'pop', captionFont: 'Montserrat', captionWeight: 900, captionCase: 'upper', captionPerLine: 3, captionLines: 1, captionColor: '#FFFFFF', captionActive: '#FFD400', captionActive2: '#2BE07F', captionActive3: '#FF5A4D', captionStroke: 9, captionStrokeColor: '#000000', captionShadow: 0.7, captionAnim: 'pop', captionPos: 'lower' }, px: 84 },
  { id: 'karaoke-pill', name: 'Karaoke Word Pill', line: 'The phrase stays up, and a pill of colour jumps to each word as it is said.',
    look: { captionMode: 'box', captionFont: 'Inter', captionWeight: 800, captionCase: 'sentence', captionPerLine: 4, captionLines: 2, captionColor: '#FFFFFF', captionActive: '#7C8CFF', captionShadow: 0.6, captionPos: 'bottom' }, px: 60 },
  { id: 'clean-block', name: 'Clean Phrase Block', line: 'A calm phrase on a soft dark block, in sentence case. Nothing jumps.',
    look: { captionMode: 'clean', captionFont: 'Inter', captionWeight: 600, captionCase: 'sentence', captionPerLine: 5, captionLines: 2, captionColor: '#FFFFFF', captionStroke: 0, captionShadow: 0.15, captionBg: 0.62, captionBgShape: 'pill', captionBgColor: '#0B0C0E', captionAnim: 'fade', captionPos: 'bottom' }, px: 50 },
  { id: 'depth', name: 'Behind-Subject 3D Depth', line: 'Big words with depth, set behind the speaker: the head passes in front of them.',
    look: { captionMode: 'pop', captionFont: 'Anton', captionCase: 'upper', captionPerLine: 2, captionLines: 1, captionColor: '#FFFFFF', captionStroke: 0, captionShadow: 0, captionBehind: true, captionDepth: 1, captionAnim: 'rise', captionPos: 'upper' }, px: 178 },
  { id: 'vox', name: 'Vox Highlighter', line: 'Sentence case, with a highlighter drawn across each word as it is said.',
    look: { captionMode: 'marker', captionFont: 'Archivo', captionWeight: 700, captionCase: 'sentence', captionPerLine: 5, captionLines: 2, captionColor: '#FFFFFF', captionActive: '#FFE14D', captionShadow: 0.5, captionPos: 'lower' }, px: 58 },
  { id: 'minimal', name: 'Minimalist Lower-Third', line: 'Small, quiet text at the lower left, like the subtitles of a documentary.',
    look: { captionMode: 'fade', captionFont: 'Inter', captionWeight: 500, captionCase: 'sentence', captionPerLine: 7, captionLines: 2, captionColor: '#FFFFFF', captionStroke: 0, captionShadow: 0.5, captionAlign: 'left', captionAnim: 'fade', captionPos: 'bottom' }, px: 40 },
];
export const captionPreset = (id) => CAPTION_PRESETS.find((p) => p.id === id) || null;
/**
 * The change to a look that makes it a preset, whole: what the preset sets, and '' (off) for every Caption Studio
 * setting it does not. `side`: the short side of the video in pixels (its size is given in pixels of 1080).
 */
export function presetLook(id) {
  const p = captionPreset(id);
  if (!p) return {};
  const out = {};
  for (const k of STUDIO_KEYS) out[k] = '';
  Object.assign(out, p.look, { captionSize: sizeForPx(p.px, p.look.captionMode), captionPreset: p.id, captionSafe: true });
  if (out.captionCase === '') delete out.captionCase;
  return out;
}

/**
 * What a look's captions are, with nothing left unsaid: every Caption Studio setting as it is in effect (the look's
 * own where the Studio set nothing), for the controls to show. `side`: the short side of the video in pixels.
 */
export function captionState(look, { side = 1080, styleCaptions = 'pop' } = {}) {
  const L = { ...DEFAULT_LOOK, ...(look || {}) };
  const mode = CAPTION_MODES.includes(L.captionMode) ? L.captionMode : CAPTION_MODES.includes(styleCaptions) ? styleCaptions : 'pop';
  const set = (k) => L[k] !== undefined && L[k] !== '' && L[k] !== null;
  const tr = captionTransform(mode, L, undefined);
  const ownBg = mode === 'pill' ? 0.46 : mode === 'native' ? 1 : mode === 'typewriter' ? 0.66 : mode === 'bubble' ? 1 : 0;
  return {
    mode, preset: L.captionPreset || '',
    font: captionFace(mode, L), fontSet: !!L.captionFont,
    weight: set('captionWeight') ? Number(L.captionWeight) : capWeight(mode),
    px: Math.round((side / 100) * capUnits(mode) * (Number(L.captionSize) || 1)), size: Number(L.captionSize) || 1,
    case: tr === 'uppercase' ? 'upper' : tr === 'lowercase' ? 'lower' : tr === 'capitalize' ? 'title' : 'sentence',
    perLine: set('captionPerLine') ? Number(L.captionPerLine) : Number(L.captionChunk) || 3, lines: set('captionPerLine') ? Number(L.captionLines) || 1 : 1, wraps: !set('captionPerLine'),
    color: L.captionColor || (mode === 'native' ? '#0B0C0E' : mode === 'bubble' ? '#111111' : mode === 'typewriter' ? '#F4ECDD' : '#FFFFFF'),
    actives: [L.captionActive, L.captionActive2, L.captionActive3].filter((c) => typeof c === 'string' && c).length ? [L.captionActive || '', L.captionActive2 || '', L.captionActive3 || ''] : [L.accent, '', ''],
    stroke: set('captionStroke') ? Number(L.captionStroke) : Math.round(capStroke(mode) * capUnits(mode) * (Number(L.captionSize) || 1) * 10.8 * 2) / 2, strokeColor: L.captionStrokeColor || '#000000',
    shadow: set('captionShadow') ? Number(L.captionShadow) : mode === 'native' || mode === 'bubble' || mode === 'block' ? 0 : 0.6,
    bg: set('captionBg') ? Number(L.captionBg) : ownBg, bgShape: L.captionBgShape || 'pill', bgColor: L.captionBgColor || (mode === 'native' || mode === 'bubble' ? '#FFFFFF' : '#0B0C0E'),
    y: set('captionY') ? Number(L.captionY) : null, pos: L.captionPos || 'bottom', safe: L.captionSafe !== false, align: L.captionAlign === 'left' ? 'left' : 'center',
    anim: CAPTION_ANIMS.includes(L.captionAnim) ? L.captionAnim : '', behind: L.captionBehind === true, depth: set('captionDepth') ? Number(L.captionDepth) : 0,
  };
}
/** The middle of a named caption place as a share of the frame's height (what the Y control shows before it is moved). */
export function placeY(pos, { width = 1080, height = 1920, safeZone = '', rtl = false } = {}) {
  const sz = safeFor({ width, height, safeZone, rtl });
  const top = sz.top / height, bottom = 1 - sz.bottom / height;
  const half = 0.035;
  return pos === 'top' ? r2(top + half) : pos === 'upper' ? r2(top + 0.1 + half) : pos === 'lower' ? r2(bottom - 0.08 - half) : pos === 'center' ? r2((top + bottom) / 2) : r2(bottom - 0.02 - half);
}

/** The look of a take's captions in a few words, for a prompt: "pop, at the bottom, size 1.2". */
export function captionsLine(look, styleCaptions = 'pop') {
  const L = look || {};
  const preset = captionPreset(L.captionPreset);
  return [preset ? `${preset.name} (${L.captionMode || styleCaptions || 'pop'})` : L.captionMode || styleCaptions || 'pop', L.captionY ? `at ${Math.round(L.captionY * 100)} % of the way down` : `at the ${L.captionPos === 'center' ? 'middle' : L.captionPos || 'bottom'}`, L.captionSize && L.captionSize !== 1 ? `size ${L.captionSize}` : '', L.captionCase === 'upper' ? 'in capitals' : L.captionCase === 'sentence' ? 'in sentence case' : L.captionCase === 'lower' ? 'in lower case' : '', L.captionFont ? `set in ${L.captionFont}` : '', L.captionPerLine ? `${L.captionPerLine} word${L.captionPerLine === 1 ? '' : 's'} to a line` : L.captionChunk ? `${L.captionChunk} word${L.captionChunk === 1 ? '' : 's'} at a time` : ''].filter(Boolean).join(', ');
}
