// The last word on what is on screen at once, settled before anything is drawn. Two rules, kept at every frame:
//
//   1. One layer of captions. The captions made from what is said, a caption typed by the person, one an AI
//      wrote, a whole-video caption overlay, a custom graphic that types out timed words, and any title,
//      kinetic line, highlight or quote that repeats the words being said at that moment: only one of these
//      is ever visible (a repeat: a run of its words, in order, as they are said). Whose wins: the person's own words, then the captions made from the speech, then
//      anything an AI or an automatic pass made. A caption that loses is hidden for as long as the other is on
//      screen (its words stay in time); any other graphic that loses is held back.
//
//   2. Words never sit on words, on a face or in the captions' place. Every graphic with words is given the
//      band of the frame it takes at its place (top, upper, center, lower, bottom, or a point), worked out from
//      its words, its size, its fonts and the video's text style. Captions are placed first, then what the
//      person made, then what was made for them, each by when it starts. One that would meet another on screen,
//      run across a face, or crowd a frame that already shows two large graphics with words (or two and a small
//      one) is moved to the nearest clear place (another named place, the free rows between the others, or a
//      point beside the middle), made smaller (to 85%, 72%, then 60%; captions to 72%), brought in later or taken
//      off sooner, and held back only when none of that works.
//
// Pure arithmetic over the derived tracks: flatten() in timeline.js calls it last, so the preview, the export,
// the visual critic and the tests all draw the same frame. It never changes the timeline itself; what it did is
// in flat.arranged and flat.off, and on each graphic it moved (`arranged`). The sizes are estimates (no text is
// measured here), so they are kept on the generous side; the engine's check `text-overlap` measures the real
// boxes after drawing.
import { safeFor } from './safezones.js';
import { boxFor, motionAt } from './camera.js';
import { placePicture, boxToFrame } from './placement.js';
import { boxAt } from '../vision/faces.js';
import { DEFAULT_LOOK, CAPTION_MODES, TEXT_MODES, CAPTION_ANIMS, capUnits, captionFace, captionTransform, captionShape, captionChunks, captionRows, captionY, condenseWords } from './kit-base.js';

const ORDER = ['top', 'upper', 'center', 'lower', 'bottom'];
const RANK_Y = { top: 0, upper: 1, center: 2, middle: 2, lower: 3, bottom: 4 };
/** Graphics that take the whole frame. Nothing else with words is on screen with them but the captions. */
const PAGES = new Set(['chapter', 'end-card', 'compare', 'mockup']);
/** Graphics with no words of their own, or drawn beneath the pictures: not arranged. */
const QUIET = new Set(['progress', 'scrim', 'backdrop', 'arrow', 'code', 'spotlight', 'sweep']);
/** Graphics that can repeat, word for word, what is being said. */
const ECHO = new Set(['title', 'kinetic', 'highlight', 'quote']);
/**
 * 5.1: small graphics that are a few words on a pill, a card or a tag. One that shows exactly the words the caption
 * on screen is showing at that moment says the same thing twice in two places, so it is not drawn (rule 1 below).
 */
const PILL = new Set(['badge', 'callout', 'sticker', 'highlight', 'title', 'kinetic', 'quote']);
/**
 * 5.1: how much room a face is given beyond the box the detector drew round it: 15 % wider (half each side) and 20 %
 * taller (more of it above, for the forehead and hair; the rest below, for the chin). No word may enter that zone.
 */
export const FACE_PAD = { w: 0.15, up: 0.12, down: 0.08 };
/** The face zone for a detected box [x0, y0, x1, y1] (any units). */
export const faceZone = (b) => { const w = b[2] - b[0], h = b[3] - b[1]; return [b[0] - (w * FACE_PAD.w) / 2, b[1] - h * FACE_PAD.up, b[2] + (w * FACE_PAD.w) / 2, b[3] + h * FACE_PAD.down]; };
/**
 * 5.1: how far past the box measured for it a graphic's words are really drawn at their furthest: a word that pops
 * in is drawn larger for a few frames, a card that springs in overshoots its size and its place, a line that slams
 * in starts much larger, and a measured box is an estimate to begin with. The numbers are shares of the box
 * ([left, top, right, bottom]: of its width for the sides, of its height for top and bottom), measured on the
 * engine's own drawing of every specimen of every kind on a tall and a wide frame, on every frame in which the
 * words are at least half there (a graphic that is still fading in from a little way off is not yet in anyone's
 * way), with a little added (test/v51-clear.mjs draws them all again and holds this table to it). The room is kept when
 * a place is tried, so the words AT THEIR LARGEST clear a face and each other.
 */
const REACH = {
  caption: { pop: [0.05, 0, 0.04, 0.05], karaoke: [0.05, 0, 0.04, 0.05], block: [0.12, 0, 0.1, 0.03], box: [0.08, 0, 0.07, 0.03], bounce: [0.05, 0, 0.04, 0.18], glow: [0.05, 0, 0.05, 0.03], marker: [0.06, 0, 0.06, 0.03],
    condensed: [0.23, 0, 0.23, 0.03], slam: [0.35, 0.18, 0.44, 0.43], slide: [0.15, 0, 0.05, 0.03], outline: [0.2, 0, 0.2, 0.05], '': [0.02, 0, 0.02, 0.03] },
  // (5.1: the same, for the ways the Caption Studio can have the words arrive whatever the look: test/v51-captions.mjs holds the table to what is drawn.)
  anim: { none: [0.02, 0, 0.02, 0.03], pop: [0.06, 0.03, 0.06, 0.06], bounce: [0.05, 0, 0.04, 0.2], slam: [0.35, 0.18, 0.44, 0.43], fade: [0.02, 0, 0.02, 0.03], rise: [0.03, 0, 0.03, 0.26], karaoke: [0.02, 0, 0.02, 0.03], type: [0.02, 0, 0.02, 0.03] },
  badge: [0.03, 0.05, 0.06, 0.05], highlight: [0.05, 0.02, 0.05, 0.14], kinetic: [0.03, 0.52, 0.03, 0.24], text3d: [0.03, 0.05, 0.04, 0.3], stat: [0.16, 0.03, 0.16, 0.06], title: [0.2, 0.03, 0.2, 0.14],
  sticker: [0.17, 0.33, 0.17, 0.33], quote: [0.02, 0.02, 0.02, 0.17], 'lower-third': [0.02, 0.02, 0.02, 0.02], callout: [0.02, 0.02, 0.02, 0.02], meter: [0.02, 0.02, 0.05, 0.03], list: [0.06, 0.04, 0.03, 0.03],
  icon: [0.02, 0.02, 0.02, 0.03], chart: [0.02, 0.02, 0.02, 0.03],
  '': [0.05, 0.05, 0.05, 0.08],
};
/** The reach of a graphic past its measured box, in frame pixels: { l, t, r, b }. */
export function reachOf(c, m, look = null) {
  let r = REACH[c && c.kind] || REACH[''];
  if (c && c.kind === 'caption') {
    const mode = (c.props && c.props.mode) || (look && look.captionMode) || 'pop';
    r = REACH.caption[mode] || REACH.caption[''];
    // 5.1: how the words arrive can be chosen apart from the look: the room is that of the way they arrive (the
    // look's own room where that is larger: a tall condensed face reaches further whatever it does).
    const anim = !(c.props && c.props.mode) && look && CAPTION_ANIMS.includes(look.captionAnim) ? look.captionAnim : '';
    if (anim) { const a = REACH.anim[anim] || REACH.caption['']; const still = REACH.caption[mode === 'slam' || mode === 'bounce' ? '' : mode] || REACH.caption['']; r = [0, 1, 2, 3].map((i) => Math.max(a[i], Math.min(still[i], REACH.caption.condensed[i]))); }
  }
  const w = (m && m.w) || 0, h = (m && m.h) || 0;
  return { l: w * r[0], t: h * r[1], r: w * r[2], b: h * r[3] };
}
/** Graphics that take a size, so can be made smaller. */
const SIZED = new Set(['title', 'stat', 'kinetic', 'badge', 'highlight', 'icon', 'meter', 'caption', 'sticker']);
/** Graphics with no timings inside them: they can arrive later than asked without falling out of step. */
const LATER = new Set(['title', 'stat', 'badge', 'callout', 'sticker', 'highlight', 'icon', 'meter', 'quote', 'chart']);
/** At most this many graphics with words at once, captions apart: two large ones, and one small one with them. */
const MOST = 2, MOST_ALL = 3;
const SMALL = new Set(['callout', 'sticker', 'badge']);
/** Graphics that can also be put at a point (the kit's spot()): beside a speaker on a wide frame, say. */
const POINTABLE = new Set(['stat', 'badge', 'highlight', 'meter', 'icon']);

// (5.1: the letter height of each caption look, which are sentence case, the face each is set in and how words are
// grouped were copied here from the kit. They are read from kit-base.js now, where the kit reads them too.)
// How wide a face sets, as a share of its size per letter. Generous: a guess that is too wide only moves a
// graphic that might have fitted; one that is too narrow lets two touch.
const EM = { anton: 0.46, 'bebas neue': 0.42, oswald: 0.5, 'archivo black': 0.7, unbounded: 0.74, syne: 0.64, montserrat: 0.66, poppins: 0.64, 'plus jakarta sans': 0.6, sora: 0.64, rubik: 0.6, manrope: 0.6, bangers: 0.54, 'cormorant garamond': 0.48, 'instrument serif': 0.46, 'space mono': 0.64, 'jetbrains mono': 0.64, 'dm mono': 0.64, inter: 0.59, archivo: 0.6, 'space grotesk': 0.6, outfit: 0.58, 'dm sans': 0.59, 'playfair display': 0.56, fraunces: 0.56, caveat: 0.46, 'permanent marker': 0.62 };
const emOf = (f) => EM[String(f || '').toLowerCase().split(',')[0].replace(/["']/g, '').trim()] || 0.62;
// 4.4: a face whose bold is much wider than its regular, measured at the weight headlines are drawn in (800). Syne's
// extra-bold is half as wide again as its regular; the others in the build stay within a tenth of EM.
const HEAD_EM = { syne: 1.03 };
const emHead = (f) => HEAD_EM[String(f || '').toLowerCase().split(',')[0].replace(/["']/g, '').trim()] || emOf(f);

const num = (v, d) => { if (v === '' || v == null || typeof v === 'boolean') return d; const n = Number(v); return isFinite(n) ? n : d; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
/** The word of an entry in a `words` list, whatever was put there (an AI or a file can put anything). */
const wordOf = (w) => (w && typeof w === 'object' ? String(w.w ?? w.text ?? '') : w == null ? '' : String(w));

/** Words in reading order, plain: lower case, no punctuation. */
export const plainWords = (s) => String(s || '').toLowerCase().replace(/[‘’]/g, "'").split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')).filter(Boolean);

/** The timed words of a caption or kinetic graphic, seconds from its start (the same reading as the kit's). */
function timedWords(props, seconds) {
  if (Array.isArray(props.words) && props.words.length) {
    return props.words.map((w) => ({ w: wordOf(w), t: num(w && w.t, 0), d: Math.max(0.05, num(w && w.d, 0.25)) })).filter((w) => w.w);
  }
  const list = String(props.text || '').split(/\s+/).filter(Boolean);
  if (!list.length) return [];
  const span = Math.max(0.2, seconds * 0.85);
  const each = span / list.length;
  return list.map((w, i) => ({ w, t: seconds * 0.05 + i * each, d: each }));
}

/**
 * The largest block a caption shows: its words grouped as the kit groups them (the same function), and of those
 * groups the one that sets widest. Resolves { line (its longest line, as text), lines (how many lines it is set in
 * when the words are cut into lines of their own; 0 when the line just wraps) }.
 */
function largestChunk(words, shape) {
  let line = '', lines = 0;
  for (const c of captionChunks(words, shape.max, shape.chars)) {
    const rows = captionRows(c.words, shape);
    for (const r of rows) { const s = r.map((w) => w.w).join(' '); if (s.length > line.length) line = s; }
    if (shape.perLine) lines = Math.max(lines, rows.length);
  }
  return { line, lines };
}

/** Lines a text breaks into at a width, and the width of its widest line. */
function wrap(text, fs, em, maxW, maxLines = 99) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: 0, w: 0 };
  const space = fs * 0.28;
  let lines = 1, cur = 0, widest = 0;
  for (const w of words) {
    const ww = w.length * fs * em;
    if (cur > 0 && cur + space + ww > maxW) { widest = Math.max(widest, cur); lines++; cur = ww; } else cur = cur > 0 ? cur + space + ww : ww;
  }
  widest = Math.max(widest, cur);
  return { lines: Math.min(lines, maxLines), w: Math.min(widest, maxW) };
}

export function envOf(flat) {
  const W = flat.width, H = flat.height;
  const portrait = H > W * 1.2;
  // 6.0: the take's safe-zone profile (engine/safezones.js), with the TikTok ad's L and the caption floor.
  // (The profile's rectangle, with the caption floor: engine/safezones.js safeFor, the same as the kit draws in.)
  const safe = safeFor({ width: W, height: H, safeZone: flat.safeZone, rtl: flat.rtl });
  const u = Math.min(W, H) / 100;
  return { W, H, u, portrait, safe, fps: flat.fps || 30, room: W - safe.left - safe.right, gap: u * 1.4 };
}

/** The rows of the frame a graphic at a named place takes, for a height h (the kit's place()). */
function bandAt(pos, h, env, extra = 0) {
  const top = env.safe.top, bottom = env.H - env.safe.bottom - extra;
  switch (pos) {
    case 'top': return [top, top + h];
    case 'upper': return [top + env.H * 0.1, top + env.H * 0.1 + h];
    case 'lower': return [bottom - env.H * 0.08 - h, bottom - env.H * 0.08];
    case 'bottom': return [bottom - h, bottom];
    default: { const mid = (top + bottom) / 2; return [mid - h / 2, mid + h / 2]; }
  }
}

const pointOf = (p) => {
  const x = num(p.x, NaN), y = num(p.y, NaN);
  return isFinite(x) && isFinite(y) ? { x: clamp(x, 0.05, 0.95), y: clamp(y, 0.05, 0.95) } : null;
};

/**
 * How much of the frame a graphic takes: `h` and `w` in frame pixels, and how it is placed: `at` is 'band'
 * (a named place, across the room between the safe margins), 'point' (centred on x, y), 'strap' (a name strap
 * above the captions' place) or 'page' (the whole frame). `scale` is a size factor being tried.
 */
export function measure(c, look, env, scale = 1) {
  const p = c.props || {};
  const u = env.u, room = env.room;
  const L = look;
  const mode = TEXT_MODES.includes(L.text) ? L.text : 'plain';
  const boxed = !['plain', 'minimal', 'editorial'].includes(mode);
  // A slab with a heavy border and a hard shadow (brutal, comic) or a window's title bar (terminal) takes more.
  const pad = boxed ? u * (mode === 'brutal' || mode === 'comic' ? 7 : mode === 'terminal' ? 7.4 : 5.4) : mode === 'editorial' ? u * 1.8 : 0;
  const padX = boxed ? u * 6.8 : 0;
  const size = clamp(num(p.size, 1), 0.3, 3) * scale;
  const heading = mode === 'banner' ? 'Bebas Neue' : mode === 'mono' ? 'Space Mono' : mode === 'comic' ? 'Bangers' : mode === 'tape' ? 'Permanent Marker' : L.heading;
  const upHead = !!L.upper || mode === 'banner' || mode === 'pill';
  const point = pointOf(p);
  const band = (h, pos, w = room) => ({ at: point ? 'point' : 'band', h: h * 1.06, w: Math.min(room, w), pos: point ? '' : (RANK_Y[pos] != null ? (pos === 'middle' ? 'center' : pos) : 'center'), point });
  switch (c.kind) {
    case 'title': {
      const fs = u * 11.5 * size * (mode === 'banner' ? 1.1 : mode === 'native' || mode === 'mono' ? 0.78 : 1);
      const t = wrap(p.text, fs, emHead(heading) * (upHead ? 1.12 : 1), room - padX, 3);
      let h = Math.max(1, t.lines) * fs * 1.04, w = t.w;
      if (p.kicker) { h += u * 3.6 * size * 1.3 + u * 1.6; w = Math.max(w, wrap(p.kicker, u * 3.6 * size, emOf(L.body) * 1.1, room).w); }
      if (p.sub) { const s = wrap(p.sub, u * 4.3 * size, emOf(L.body), room - padX, 4); h += s.lines * u * 4.3 * size * 1.25 + u * 1.6; w = Math.max(w, s.w); }
      h += p.plate ? u * 6.4 : pad;
      return band(h, p.position || 'center', w + padX);
    }
    case 'caption': {
      const cm = CAPTION_MODES.includes(p.mode) ? p.mode : CAPTION_MODES.includes(L.captionMode) ? L.captionMode : 'pop';
      const fs = u * capUnits(cm) * clamp(num(p.size, num(L.captionSize, 1)), 0.3, 3) * scale;
      const upper = captionTransform(cm, L, p.uppercase) === 'uppercase';
      const face = p.font || captionFace(cm, L);
      const shape = captionShape(L, p, { width: env.W, height: env.H });
      const big = largestChunk(L.captionCondense ? condenseWords(timedWords(p, c.dur / env.fps)) : timedWords(p, c.dur / env.fps), shape);
      // (A heavier weight sets wider: a tenth for the heaviest against the weight the look is drawn in.)
      const heavy = 1 + Math.max(0, clamp(num(L.captionWeight, 0), 0, 1000) - 800) / 1000;
      const t = wrap(big.line || 'Words', fs, (face === L.heading ? emHead(face) : emOf(face)) * (upper ? 1.12 : 1) * heavy, room - fs * 1.4, 3);
      const nLines = Math.max(1, t.lines) * Math.max(1, big.lines);
      // 5.1: the pill or the band the Caption Studio puts behind the line, and the sides its letters are given in depth.
      const bg = clamp(num(L.captionBg, 0), 0, 1) > 0 && !p.mode;
      const h = nLines * fs * 1.12 + (big.lines > 1 ? (nLines - 1) * fs * 0.08 : 0) + fs * 0.7 + (cm === 'bounce' || cm === 'box' ? fs * 0.2 : 0) + (cm === 'bubble' ? fs * 0.7 : 0) + (cm === 'slam' ? fs * 0.3 : 0) + (bg ? fs * (L.captionBgShape === 'scrim' ? 0.84 : 0.52) : 0);
      const w = Math.min(room, t.w + fs * 1.4 + (bg ? fs * 1.2 : 0));
      const pos = p.position || L.captionPos || 'bottom';
      const named = RANK_Y[pos] != null ? (pos === 'middle' ? 'center' : pos) : 'bottom';
      // At a height of its own (the Caption Studio's Y position, or where it was moved to), or set against the left
      // margin: it is a block at a point, as a badge is. The point is the middle of the room between the margins
      // (where a caption at a named place is centred), or far enough left that its edge is on the margin.
      const y = captionY(L, p);
      const left = L.captionAlign === 'left' && !p.mode;
      if (Number.isFinite(y) || left) {
        const yy = Number.isFinite(y) ? y : (() => { const b0 = bandAt(named, h * 1.06, env, named === 'bottom' ? env.H * 0.02 : 0); return (b0[0] + b0[1]) / 2 / env.H; })();
        return { at: 'point', h: h * 1.06, w, point: { x: left ? 0 : (env.safe.left + env.room / 2) / env.W, y: yy }, pos: '', cap: true, asked: Number.isFinite(num(p.y, NaN)) ? null : yy };
      }
      return { at: 'band', h: h * 1.06, w, pos: named, point: null, extra: pos === 'bottom' ? env.H * 0.02 : 0, capExtra: env.H * 0.02 };
    }
    case 'lower-third': {
      const nm = wrap(p.name, u * 5.2, emHead(L.heading), room, 1), rl = wrap(p.role, u * 3.2, emOf(L.body), room, 1);
      const h = u * 5.2 * 1.25 + (p.role ? u * 3.2 * 1.3 + u * 0.6 : 0) + u * 2.8;
      return { at: 'strap', h: h * 1.06, w: Math.min(room, Math.max(nm.w, rl.w) + u * 6), right: p.side === 'right', low: !!p.low, point: null, pos: '' };
    }
    case 'callout': {
      const t = wrap(p.text, u * 4.2, emOf(L.body), env.W, 1);
      return { at: 'point', h: u * 7.9 * 1.06, w: t.w + u * 5.2 + (p.emoji ? u * 5.8 : 0), point: { x: clamp(num(p.x, 0.5), 0, 1), y: clamp(num(p.y, 0.4), 0, 1) }, pos: '' };
    }
    case 'sticker': {
      const big = p.emoji ? u * 16 * size : 0;
      const t = p.text ? wrap(p.text, u * 7 * size, emHead(L.heading), env.W, 1) : { w: 0 };
      return { at: 'point', h: Math.max(big, p.text ? u * 9.5 * size : 0), w: Math.max(big, t.w + u * 3), point: { x: clamp(num(p.x, 0.5), 0, 1), y: clamp(num(p.y, 0.3), 0, 1) }, pos: '' };
    }
    case 'stat': {
      let h;
      if (p.mode === 'ring') h = u * 30 * size + (p.label ? u * 3.1 * 1.4 * size : 0);
      else if (p.mode === 'card') h = u * (13 + 5.6 + 1.5) * size + (p.label ? u * 3.8 * 1.3 * size : 0);
      else h = u * (boxed ? 19 : 24) * size + (p.label ? u * (4.6 * 1.3 + 1.5) * size : 0) + (boxed ? u * 5.4 : 0);
      const fs = u * (p.mode === 'card' ? 13 : p.mode === 'ring' ? 9 : boxed ? 19 : 24) * size;
      const digits = String(p.prefix || '') + Number(num(String(p.value ?? '').replace(/[,$\u20AC\u00A3%\s]/g, ''), 0)).toLocaleString('en-US') + String(p.suffix || '');
      const w = Math.max(digits.length * emHead(heading) * fs * 1.08, p.label ? String(p.label).length * emOf(L.body) * u * 4.6 * size : 0, p.mode === 'ring' ? u * 30 * size : 0) + (boxed || p.mode === 'card' ? u * 8 : u * 2);
      return band(h, p.position || 'center', w);
    }
    case 'list': {
      const items = (Array.isArray(p.items) ? p.items : []).slice(0, 6);
      const cards = p.mode === 'cards';
      const inner = room - u * 8 - u * 7.4;
      let h = cards ? 0 : u * 8;
      if (p.title) h += wrap(p.title, u * 6.4, emHead(heading), room - u * 8, 3).lines * u * 6.4 * 1.08 + u * 2.4;
      for (const it of items) h += Math.max(u * 5, wrap(it, u * 4.3, emOf(L.body), inner, 3).lines * u * 4.3 * 1.3) + (cards ? u * 5.2 : u * 2.4);
      return band(h, p.position || (cards ? (env.portrait ? 'top' : 'center') : 'center'));
    }
    case 'quote': {
      const t = wrap(p.text, u * 7.4, emHead(L.heading), room, 6);
      return band(u * 12 + t.lines * u * 7.4 * 1.2 + (p.by ? u * 3.8 * 1.3 + u * 2 : 0), p.position || 'center');
    }
    case 'badge': {
      const fs = u * 6 * size;
      return band(fs * 1.05 + u * 3.6 * size, p.position || 'upper', wrap(p.text, fs, emHead(L.heading) * 1.12, room, 1).w + u * 6 * size);
    }
    case 'highlight': {
      const two = wrap(p.text, u * 6.6 * size, emHead(L.heading) * (p.uppercase !== false ? 1.12 : 1), room - u * 7, 9).lines > 1;
      const fs = u * (two ? 5.6 : 6.6) * size;
      const tw = wrap(p.text, fs, emHead(L.heading) * (p.uppercase !== false ? 1.12 : 1), room - u * 7, 2).w;
      return band((two ? 2 : 1) * fs * 1.2 + u * 5.2 * size + (p.label ? u * 2.9 * 1.4 * size : 0) + (p.sub ? u * 3.1 * 1.3 * size : 0), p.position || 'upper', tw + u * 7 * size);
    }
    case 'kinetic': {
      const ws = (Array.isArray(p.words) && p.words.length ? p.words.map(wordOf) : String(p.text || '').split(/\s+/)).filter(Boolean).slice(0, 14);
      const n = ws.length || 1;
      const base = u * (n <= 3 ? 12 : n <= 5 ? 9.6 : n <= 8 ? 7.6 : 6.2) * size;
      const lines = p.mode === 'stack' ? n : wrap(ws.join(' '), base, emHead(L.heading) * (p.uppercase !== false ? 1.12 : 1), room * 0.93, 14).lines; // (a little short of the room: the estimate of a word's width is not exact, and a line too many is worse than one too few)
      return band(Math.max(1, lines) * base * 1.1, p.position || 'center');
    }
    case 'text3d': {
      const ws = (Array.isArray(p.words) && p.words.length ? p.words.map(wordOf) : String(p.text || '').split(/\s+/)).filter(Boolean).slice(0, 10);
      const n = ws.length || 1;
      const base = u * (n <= 2 ? 21 : n <= 4 ? 16.5 : n <= 6 ? 12.5 : 10) * size;
      const lines = wrap(ws.join(' '), base, emHead(L.heading) * (p.uppercase !== false ? 1.12 : 1), room, 10).lines;
      return band(Math.max(1, lines) * base * 1.06, p.position || (env.portrait ? 'upper' : 'center'));
    }
    case 'icon': return band(u * (24 + 6) * size, p.position || 'upper', Math.max(u * 26, wrap(p.label, u * 4, emOf(L.body), room, 1).w + u * 4) * size);
    case 'meter': return band(u * (p.mode === 'ring' ? 32 : 18) * size, p.position || 'upper', u * (p.mode === 'ring' ? 30 : env.portrait ? 82 : 72) * size);
    case 'chart': return band(u * (env.portrait ? 66 : 52), p.position || 'center');
    case 'steps': return band(u * (p.title ? 20 : 14) * size, p.position || 'top');
    default:
      if (PAGES.has(c.kind)) return { at: 'page', h: env.H - env.safe.top - env.safe.bottom, w: room, point: null, pos: 'center' };
      return null;
  }
}

const has = (v) => v != null && String(v).trim() !== '';
/** A graphic with nothing written in it is not drawn (the kit shows nothing until there is), so takes no room. */
export function blank(c) {
  const p = c.props || {};
  const words = Array.isArray(p.words) && p.words.some((w) => has(wordOf(w)));
  switch (c.kind) {
    case 'title': return !has(p.text) && !has(p.kicker) && !has(p.sub);
    case 'caption': case 'kinetic': case 'text3d': return !has(p.text) && !words;
    case 'lower-third': return !has(p.name) && !has(p.role);
    case 'callout': return !has(p.text) && !has(p.emoji);
    case 'stat': return !has(p.value) || !isFinite(Number(String(p.value).replace(/[,$\u20AC\u00A3%\s]/g, '')));
    case 'list': return !has(p.title) && !(Array.isArray(p.items) && p.items.some(has));
    case 'quote': case 'badge': case 'highlight': return !has(p.text);
    case 'sticker': return !has(p.emoji) && !has(p.text);
    default: return false;
  }
}

/**
 * The room left under a graphic at a named place. Captions at the very bottom sit a little higher than the band's
 * foot, and only there: so a caption that is tried at another place (5.1: they are, to keep them off a face) is
 * measured where the kit will really draw it, not 2 % of the frame lower.
 */
const extraAt = (m, where) => (m.capExtra != null ? (where === 'bottom' ? m.capExtra : 0) : m.extra || 0);

/**
 * The box a measured graphic takes at a place: a named one (raised by `lift`, a share of the height), a point's
 * height, or for a strap whether it sits low (raised by `lift` too).
 */
export function boxIn(m, env, where, lift = 0) {
  if (m.at === 'page') return [env.safe.left, env.safe.top, env.W - env.safe.right, env.H - env.safe.bottom];
  if (m.at === 'strap') {
    const y1 = env.H - env.safe.bottom - (where ? env.H * 0.02 : env.u * 21) - lift * env.H;
    const x0 = m.right ? env.W - env.safe.right - m.w : env.safe.left;
    return [x0, y1 - m.h, x0 + m.w, y1];
  }
  if (m.at === 'point') {
    const x = m.point.x * env.W, y = where * env.H;
    // (5.1: inside the safe margins at the sides, as the kit's spot() now places it.)
    const half = Math.min(m.w, env.room) / 2;
    const cx = clamp(x, env.safe.left + half, Math.max(env.safe.left + half, env.W - env.safe.right - half));
    return [cx - half, y - m.h / 2, cx + half, y + m.h / 2];
  }
  const b = bandAt(where, m.h, env, extraAt(m, where));
  // Words in a band are centred across the room between the margins (most graphics are; a list stretches).
  const half = m.w / 2, mid = env.safe.left + env.room / 2, dy = lift * env.H;
  return [mid - half, b[0] - dy, mid + half, b[1] - dy];
}

const meets = (a, b, m) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
const overlaps = (a, b) => a[0] < b[1] && b[0] < a[1];
const anyOverlap = (as, bs) => as.some((a) => bs.some((b) => overlaps(a, b)));

/** Intervals [from, to) minus the ranges in `hide`. */
function minus(iv, hide) {
  let out = [iv];
  for (const h of hide || []) {
    const next = [];
    for (const [a, b] of out) {
      if (h[1] <= a || h[0] >= b) { next.push([a, b]); continue; }
      if (h[0] > a) next.push([a, h[0]]);
      if (h[1] < b) next.push([h[1], b]);
    }
    out = next;
  }
  return out;
}

/** Who made a graphic: 3 the person, 2 the captions made from the speech, 1 an AI or an automatic pass. */
function authorOf(c) {
  if (c.by === 'ai' || c.by === 'motion' || (c.auto && c.kind !== 'caption')) return 1;
  if (c.overlay && !c.by && c.kind === 'caption') return 1;
  if (c.auto) return 2;
  return 3;
}

/**
 * Rule 1: one layer of captions at every frame. Returns { hidden, off } and changes `v3` in place: a caption
 * that loses gets `hide` (frame ranges in which it is not drawn), anything else that loses is removed.
 */
export function oneCaptionLayer(v3, fps) {
  const report = { hidden: 0, off: [] };
  const caps = v3.filter((c) => c.kind === 'caption' && !c.under);
  // What is being said, frame by frame, from every caption: the words an echo would repeat.
  const spoken = [];
  for (const c of caps) {
    const list = [];
    for (const w of timedWords(c.props || {}, c.dur / fps)) {
      const a = c.from + Math.round(w.t * fps), b = c.from + Math.round((w.t + w.d) * fps);
      for (const pw of plainWords(w.w)) list.push({ w: pw, a, b });
    }
    if (list.length) spoken.push(list);
  }
  const layer = [];
  for (const c of v3) {
    // (5.0: words drawn behind the person are part of the picture, not a line of captions.)
    if (c.under || c.behind) continue;
    const p = c.props || {};
    const iv = [c.from, c.from + c.dur];
    if (c.kind === 'caption') { layer.push({ c, iv, trim: true, rank: authorOf(c) }); continue; }
    // A custom graphic that types out timed words is a caption layer of its own.
    if (c.kind === 'code' && Array.isArray(p.words) && p.words.length >= 3) { layer.push({ c, iv, trim: false, rank: authorOf(c) }); continue; }
    if (!(ECHO.has(c.kind) || PILL.has(c.kind)) || !spoken.length) continue;
    const said = plainWords([p.text, p.title].filter(Boolean).join(' ') || (Array.isArray(p.words) ? p.words.map(wordOf).join(' ') : ''));
    if (!said.length) continue;
    // 5.1: a pill, a badge, a callout or a short headline that an AI or a pass made, showing exactly the words the
    // caption on screen is showing while it is up (all of its words, in a row, in what is being said then). The
    // same phrase in two places at once is one of them too many, and the caption is the one that stays. (One the
    // person put there themselves is theirs, and is left alone unless it is a caption's worth of words, below.)
    if (PILL.has(c.kind) && authorOf(c) !== 3) {
      let same = 0;
      for (const list of spoken) same = Math.max(same, longestRun(said, list.filter((s) => s.b > iv[0] - fps * 0.3 && s.a < iv[1] + fps * 0.3).map((s) => s.w)));
      if (same === said.length) { layer.push({ c, iv, trim: false, rank: 1, echo: true, same: true }); continue; }
    }
    if (!ECHO.has(c.kind) || said.length < 3) continue;
    // What is said within a second of it being on screen (words are often put up just before or after they are
    // said), in the order it is said.
    // Word for word: a run of its words, in order, as one caption says them, that is most of it. A kinetic line is
    // speech set as type, so three words in a row are enough; a headline, highlight or quote has to repeat four or
    // more, most of it (a headline that shares a few words with a sentence is not a second caption).
    let run = 0;
    for (const list of spoken) run = Math.max(run, longestRun(said, list.filter((s) => s.b > iv[0] - fps && s.a < iv[1] + fps).map((s) => s.w)));
    const kin = c.kind === 'kinetic';
    if (run >= (kin ? 3 : 4) && run / said.length >= (kin ? 0.7 : 0.8)) {
      // The person's own graphic wins over a caption (they put it there on purpose); one an AI or a pass made
      // gives way to the captions.
      layer.push({ c, iv, trim: false, rank: authorOf(c) === 3 ? 3.5 : 1, echo: true });
    }
  }
  if (layer.length < 2) return report;
  // Whose first; among captions of one maker the later one first (a caption that runs on past its scene gives way
  // to the next scene's, which is what is being said now); anything else in the order it comes.
  layer.sort((a, b) => b.rank - a.rank || (a.trim === b.trim ? 0 : a.trim ? -1 : 1) || (a.trim ? b.iv[0] - a.iv[0] : a.iv[0] - b.iv[0]) || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
  const kept = [];
  const drop = new Set();
  const least = Math.round(fps * 0.4);
  for (const it of layer) {
    const clash = kept.filter((k) => overlaps(k.iv, it.iv) && anyOverlap(k.vis, [it.iv]));
    if (!clash.length) { it.vis = [it.iv]; kept.push(it); continue; }
    if (!it.trim) { drop.add(it.c); report.off.push({ id: it.c.id, kind: it.c.kind, why: it.same ? 'same-as-caption' : 'double-caption', with: clash[0].c.id }); continue; }
    const hide = [];
    for (const k of clash) for (const v of k.vis) if (overlaps(v, it.iv)) hide.push([Math.max(v[0], it.iv[0]), Math.min(v[1], it.iv[1])]);
    hide.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const h of hide) { const last = merged[merged.length - 1]; if (last && h[0] <= last[1]) last[1] = Math.max(last[1], h[1]); else merged.push([...h]); }
    const vis = minus(it.iv, merged).filter(([a, b]) => b - a >= least);
    if (!vis.length) { drop.add(it.c); report.off.push({ id: it.c.id, kind: it.c.kind, why: 'double-caption', with: clash[0].c.id }); continue; }
    // What is left of it is all that is drawn; bits of it too short to read are hidden with the rest.
    it.c.hide = complement(it.iv, vis);
    it.vis = vis;
    report.hidden++;
    kept.push(it);
  }
  if (drop.size) for (let i = v3.length - 1; i >= 0; i--) if (drop.has(v3[i])) v3.splice(i, 1);
  return report;
}

/** The longest run of words of `a`, in order, found in a row in `b`. */
function longestRun(a, b) {
  let best = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      let k = 0;
      while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++;
      if (k > best) best = k;
    }
  }
  return best;
}

/** The parts of [a, b) not in the sorted, disjoint list `vis`. */
function complement(iv, vis) {
  const out = [];
  let at = iv[0];
  for (const [a, b] of vis) { if (a > at) out.push([at, a]); at = Math.max(at, b); }
  if (at < iv[1]) out.push([at, iv[1]]);
  return out;
}

/** The frames at which a graphic is drawn: its span, less any hidden ranges. */
export const visibleSpans = (c) => minus([c.from, c.from + c.dur], c.hide);

/** Where the faces in view are at a frame, in frame pixels: those of the top-most picture that fills the frame and of anything drawn over it. */
function facesAt(flat, f, env, media, logos = true) {
  const W = env.W, H = env.H, fps = env.fps;
  const over = flat.V2.filter((c) => f >= c.from && f < c.from + c.dur);
  const pair = over.find((c) => /^split-/.test(c.layout || ''));
  let out = [];
  const add = (clip, box) => {
    const local = f - clip.from;
    const seen = clip.aim && clip.aim.box ? [boxAt(clip.aim.box, local / fps)].filter(Boolean) : clip.faces;
    if (!Array.isArray(seen) || !seen.length) return;
    const m = (media && media[clip.media]) || {};
    const sa = m.width > 0 && m.height > 0 ? m.width / m.height : box.w / box.h;
    const mv = motionAt(clip, local, fps);
    const at = placePicture(sa, box, box.fill || clip.fit, { s: mv.s, fx: mv.fx, fy: mv.fy, ax: mv.ax, ay: mv.ay, ox: mv.ox, oy: mv.oy, lock: mv.lock });
    // 5.1: each face with its zone round it (FACE_PAD), not the bare box of the detector. A zone that is only a guess
    // (footage that has not been looked through yet: the pass's `facesBy: 'guess'`) is marked `soft`.
    const soft = clip.facesBy === 'guess' && !(clip.aim && clip.aim.box);
    for (const b of seen) if (Array.isArray(b) && b.length >= 4) { const z = faceZone(boxToFrame(b, at)); if (soft) z.soft = true; out.push(z); }
  };
  const v1 = flat.V1.find((c) => f >= c.from && f < c.from + c.dur);
  if (v1) add(v1, boxFor(v1.layout, W, H, pair ? pair.layout : null));
  for (const c of over) {
    const box = boxFor(c.layout, W, H, null);
    // 5.1: a logo on its badge, mark or card is kept clear like a face is: no caption or graphic is put across it.
    if (box.logo) { if (!box.page && logos) out.push([box.x, box.y, box.x + box.w, box.y + box.h]); continue; }
    if (box.x <= 0.5 && box.y <= 0.5 && box.x + box.w >= W - 0.5 && box.y + box.h >= H - 0.5) out = [];
    add(c, box);
  }
  return out;
}

/**
 * Rule 0 (5.1). A logo that Rushes placed itself (`autoLogo`) goes where the speaker's face is not: the floating
 * badge above their head; if their head is in the way there, the corner mark; then the card at the lower third.
 * (One the person put somewhere is theirs and stays.) Changes the layout of those clips in place; returns how many moved.
 */
export function placeLogos(flat, media = {}) {
  const env = envOf(flat);
  let moved = 0;
  for (const c of flat.V2 || []) {
    if (!c.autoLogo || !/^logo/.test(c.layout || '') || c.layout === 'logo-end') continue;
    const frames = [];
    for (let f = c.from; f < c.from + c.dur; f += Math.max(3, Math.round(env.fps / 6))) frames.push(f);
    frames.push(c.from + c.dur - 1);
    const zones = frames.flatMap((f) => facesAt(flat, f, env, media, false));
    const clear = (layout) => { const b = boxFor(layout, env.W, env.H, null); const box = [b.x, b.y, b.x + b.w, b.y + b.h]; return !zones.some((z) => meets(box, z, env.u)); };
    const pick = ['logo', 'logo-corner', 'logo-card'].find(clear);
    if (pick && pick !== c.layout) { c.layout = pick; moved++; }
  }
  return moved;
}

/** Places to try for a graphic, nearest first: named places for a band, heights for a point, low or not for a strap. */
function placesFor(m, c, env) {
  if (m.at === 'page') return ['center'];
  if (m.at === 'strap') return [m.low, !m.low];
  if (m.at === 'point') {
    const y0 = m.point.y;
    const lo = (env.safe.top + m.h / 2) / env.H, hi = (env.H - env.safe.bottom - m.h / 2) / env.H;
    // (5.1: a caption at a height of its own stays there, inside the safe box; where else it may go is the free row
    // nearest to it, which arrangeText looks for when a face or other words are in the way.)
    if (c.kind === 'caption') return [clamp(y0, lo, Math.max(lo, hi))];
    // (5.1: where it is now is tried exactly as it is. It used to be rounded to a hundredth first, so a graphic the
    // arranger had put at 0.329 was "moved" to 0.33 by the next pass: a pass run twice must change nothing.)
    const cur = clamp(y0, lo, Math.max(lo, hi));
    const ys = [cur, ...[0.22, 0.32, 0.42, 0.52, 0.62].map((y) => r2(clamp(y, lo, Math.max(lo, hi))))];
    return [...new Set(ys)].sort((a, b) => (a === cur ? -1 : b === cur ? 1 : Math.abs(a - cur) - Math.abs(b - cur)));
  }
  const cur = m.pos;
  const names = ORDER.slice().sort((a, b) => Math.abs(RANK_Y[a] - RANK_Y[cur]) - Math.abs(RANK_Y[b] - RANK_Y[cur]) || RANK_Y[a] - RANK_Y[b]);
  // Captions moved from where they were asked to be go low or high before the middle of the picture (where the
  // person usually is). Captions asked for the middle (a theme's mid-screen captions) stay there when they can.
  if (c.kind === 'caption') return [cur, ...names.filter((n) => n !== cur && n !== 'center'), ...(cur === 'center' ? [] : ['center'])];
  return names;
}

/**
 * Rule 2. Changes `v3` in place (props, from, dur of graphics that had to move; graphics that cannot be placed
 * are removed) and returns what it did.
 */
export function arrangeText(flat, media = {}) {
  const env = envOf(flat);
  const look = { ...DEFAULT_LOOK, ...(flat.look || {}) };
  const fps = env.fps;
  const report = { moved: 0, smaller: 0, later: 0, shorter: 0, off: [] };
  const faceCache = new Map();
  // 5.1: where a head is only guessed at (footage not yet looked through for faces), words keep clear of it when
  // that takes no more than moving them. A guess never makes anything smaller, later, shorter or left out, and
  // never counts as "on a face": with `guesses` off, only what was measured is in the way.
  let guesses = true;
  const hard = new Map();
  const faces = (f) => {
    if (!faceCache.has(f)) faceCache.set(f, facesAt(flat, f, env, media));
    if (guesses) return faceCache.get(f);
    if (!hard.has(f)) hard.set(f, faceCache.get(f).filter((z) => !z.soft));
    return hard.get(f);
  };
  const anyGuess = flat.V1.some((c) => c.facesBy === 'guess' && c.faces && c.faces.length) || flat.V2.some((c) => c.facesBy === 'guess' && c.faces && c.faces.length);
  const anyFaces = flat.V1.some((c) => (c.faces && c.faces.length) || (c.aim && c.aim.box)) || flat.V2.some((c) => (c.faces && c.faces.length) || (c.aim && c.aim.box) || /^logo/.test(c.layout || ''));
  // 5.1: the Caption Studio's Face-Safe lock. On (as it is unless it was turned off), captions are kept off faces
  // wherever they were asked to be. Off, a caption is left exactly where the person put it, face or no face: it is
  // still kept clear of other words, and the checks still say when it is on a face.
  const lockOff = look.captionSafe === false;
  const items = [];
  for (const c of flat.V3) {
    // (5.0: words meant to sit BEHIND the person are not moved off their face: being half hidden by them is the point.)
    if (c.under || c.behind || QUIET.has(c.kind) || blank(c)) continue;
    const m = measure(c, look, env);
    if (!m) continue;
    items.push({ c, m, rank: c.kind === 'caption' ? 0 : authorOf(c) === 3 ? 1 : 2 });
  }
  items.sort((a, b) => a.rank - b.rank || a.c.from - b.c.from || b.c.dur - a.c.dur || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
  const placed = [];
  const off = new Set();
  const gap = env.gap;
  const faceGap = env.u * 0.8;
  const top = env.safe.top, bottom = env.H - env.safe.bottom;

  // The frames of `spans` at which faces are looked at: just after it arrives, every third of a second, the last.
  const samples = (spans) => {
    const out = [];
    for (const [a, b] of spans) {
      // (5.1: from its first frame, six times a second, to its last: where a face is at any of them is kept clear
      // for the whole time the words are up, which is the union of the face over the cue.)
      const step = Math.max(3, Math.round(fps / 6));
      for (let f = a; f < b; f += step) out.push(f);
      out.push(b - 1);
    }
    return out;
  };
  const faceClear = (box, spans) => {
    if (!anyFaces) return true;
    for (const f of samples(spans)) for (const fb of faces(f)) if (meets(box, fb, faceGap)) return false;
    return true;
  };
  /** How much of `box` (grown by `m`) lies on a face zone at any moment of `spans`, in square pixels: 0 when it is clear. */
  const faceArea = (box, spans, m = 0) => {
    if (!anyFaces) return 0;
    let worst = 0;
    for (const f of samples(spans)) for (const fb of faces(f)) {
      const w = Math.min(box[2] + m, fb[2]) - Math.max(box[0] - m, fb[0]), h = Math.min(box[3] + m, fb[3]) - Math.max(box[1] - m, fb[1]);
      if (w > 0 && h > 0) worst = Math.max(worst, w * h);
    }
    return worst;
  };
  /** `box` with the room its words reach into at their largest (reachOf). */
  const grown = (box, m, c) => { const o = reachOf(c, m, look); return [box[0] - o.l, box[1] - o.t, box[2] + o.r, box[3] + o.b]; };
  // How many graphics with words (captions apart) are on screen at once within `spans`, with this one.
  const crowd = (spans, near, small) => {
    let big = 0, all = 0;
    for (const [a, b] of spans) {
      const ev = [];
      for (const p of near) if (!p.cap) for (const v of p.spans) { const x = Math.max(a, v[0]), y = Math.min(b, v[1]); if (x < y) ev.push([x, 1, p.small], [y, -1, p.small]); }
      ev.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      let nb = 0, na = 0;
      for (const e of ev) { na += e[1]; if (!e[2]) nb += e[1]; big = Math.max(big, nb); all = Math.max(all, na); }
    }
    return (small ? false : big + 1 > MOST) || all + 1 > MOST_ALL;
  };
  const fits = (it, m0, cand, spans, near) => {
    const m = cand.m || m0;
    const box = boxIn(m, env, cand.where, cand.lift);
    const cap = it.c.kind === 'caption';
    const big = m.at === 'page' ? box : grown(box, m, it.c);
    // Inside the safe area: a graphic too tall for the room left at a place is not put there.
    if (!cap && (box[1] < top - env.u * 0.5 || box[3] > bottom + env.u * 0.5)) return null;
    // (5.1: captions too, when they are moved from where they were asked to be: never out of the safe box.)
    if (cap && (cand.lift || (m.at === 'point' && cand.moved)) && (box[1] < top - 0.5 || box[3] > bottom + 0.5)) return null;
    for (const p of near) {
      if (!anyOverlap(p.spans, spans)) continue;
      if (cap && p.cap) continue;
      if (!cap && (p.page || m.at === 'page') && !p.cap) return null;
      if ((m.at === 'page' && p.cap) || (p.page && cap)) continue;
      // (5.1: at its largest as it arrives, against the other at its largest.)
      if (meets(big, p.big || p.box, gap)) return null;
    }
    if (!cap && m.at !== 'page' && crowd(spans, near, SMALL.has(it.c.kind))) return null;
    if (m.at !== 'page' && !(cap && lockOff) && !faceClear(big, spans)) return null;
    return box;
  };
  // The rows left free in `spans` across the width a graphic takes: the safe area less the other graphics on
  // screen then, the faces and the gaps kept round them. Nearest first to where the graphic would like to be.
  const slots = (m, it, spans, near, want) => {
    const cap = it.c.kind === 'caption';
    const x0 = m.at === 'point' ? boxIn(m, env, m.point.y)[0] : m.at === 'strap' ? boxIn(m, env, false)[0] : env.safe.left + env.room / 2 - m.w / 2;
    const x1 = m.at === 'point' ? boxIn(m, env, m.point.y)[2] : m.at === 'strap' ? boxIn(m, env, false)[2] : env.safe.left + env.room / 2 + m.w / 2;
    const busy = [];
    for (const p of near) {
      if (!anyOverlap(p.spans, spans) || (cap && p.cap) || p.page) continue;
      const pb = p.big || p.box;
      if (pb[0] < x1 + gap && x0 < pb[2] + gap) busy.push([pb[1] - gap, pb[3] + gap]);
    }
    if (anyFaces) for (const f of samples(spans)) for (const fb of faces(f)) if (fb[0] < x1 + faceGap && x0 < fb[2] + faceGap) busy.push([fb[1] - faceGap, fb[3] + faceGap]);
    busy.sort((a, b) => a[0] - b[0]);
    const free = [];
    let at = top;
    for (const [a, b] of busy) { if (a > at) free.push([at, Math.min(a, bottom)]); at = Math.max(at, b); if (at >= bottom) break; }
    if (at < bottom) free.push([at, bottom]);
    const ys = [];
    // A pixel to spare at each end, so rounding the place to a share of the height cannot make it touch; and the
    // room the words reach into as they arrive (5.1).
    const o = reachOf(it.c, m, look);
    for (const [a, b] of free) if (b - a >= m.h + 2 + o.t + o.b) ys.push(clamp(want, a + 1 + o.t, b - m.h - 1 - o.b));
    return ys.sort((p, q) => Math.abs(p - want) - Math.abs(q - want));
  };
  // Where to try, in order: the place it was asked for and the other named places nearest it, then the free
  // rows nearest it (a named place raised or lowered to fit, or a point moved up or down).
  const candidates = (m, it, spans, near) => {
    const out = placesFor(m, it.c, env).map((where) => ({ where, lift: 0 }));
    if (m.at === 'page') return out;
    if (it.c.kind === 'caption') {
      // 5.1: captions used to try the five named places and then stay where they were asked, face or no face.
      // Now, like every other graphic, they take the free row nearest to where they were asked to be: below the
      // face first (under the chin is where a caption reads best), then above it.
      if ((m.at !== 'band' && m.at !== 'point') || !anyFaces || lockOff) return out;
      const home = m.at === 'point' ? m.point.y * env.H - m.h / 2 : bandAt(m.pos, m.h, env, extraAt(m, m.pos))[0];
      const fs = samples(spans).flatMap((f) => faces(f));
      const chin = fs.length ? Math.max(...fs.map((b) => b[3])) : 0;
      const rows = slots(m, it, spans, near, home);
      rows.sort((a, b) => (a >= chin ? 0 : 1) - (b >= chin ? 0 : 1) || Math.abs(a - home) - Math.abs(b - home));
      // (5.1: a caption at a height of its own moves to the free row nearest that height, and says so as a height.)
      if (m.at === 'point') { for (const y0 of rows) out.push({ where: Math.round(((y0 + m.h / 2) / env.H) * 10000) / 10000, lift: 0, moved: true }); return out; }
      for (const y0 of rows) {
        let where = m.pos, best = Infinity;
        for (const n of ORDER) { const d = Math.abs(bandAt(n, m.h, env, extraAt(m, n))[0] - y0); if (d < best - 0.5) { best = d; where = n; } }
        out.push({ where, lift: Math.round(((bandAt(where, m.h, env, extraAt(m, where))[0] - y0) / env.H) * 10000) / 10000 });
      }
      return out;
    }
    if (m.at === 'band') {
      const home = bandAt(m.pos, m.h, env, extraAt(m, m.pos))[0];
      // Said as the named place nearest to where it lands, raised or lowered from there: the place the inspector
      // shows is then the part of the frame it is really in.
      for (const y0 of slots(m, it, spans, near, home)) {
        let where = m.pos, best = Infinity;
        for (const n of ORDER) { const d = Math.abs(bandAt(n, m.h, env, extraAt(m, n))[0] - y0); if (d < best - 0.5) { best = d; where = n; } }
        out.push({ where, lift: Math.round(((bandAt(where, m.h, env, extraAt(m, where))[0] - y0) / env.H) * 10000) / 10000 });
      }
    } else if (m.at === 'point') {
      for (const y0 of slots(m, it, spans, near, m.point.y * env.H - m.h / 2)) out.push({ where: Math.round(((y0 + m.h / 2) / env.H) * 10000) / 10000, lift: 0 });
    } else if (m.at === 'strap') {
      const home = env.H - env.safe.bottom - env.u * 21 - m.h;
      for (const y0 of slots(m, it, spans, near, home)) if (y0 <= home) out.push({ where: false, lift: Math.round(((home - y0) / env.H) * 10000) / 10000 });
    }
    // Beside: a graphic that can stand at a point is tried to the left and right of the middle (the side away
    // from a face first), at the free row nearest the height it would have had.
    if (POINTABLE.has(it.c.kind) && (m.at === 'band' || m.at === 'point') && m.w <= env.W * (env.portrait ? 0.46 : 0.48)) {
      const fy = m.at === 'point' ? m.point.y * env.H : (() => { const b = bandAt(m.pos, m.h, env, extraAt(m, m.pos)); return (b[0] + b[1]) / 2; })();
      // (5.1: and hard against each margin, which is often the only place beside a face that is wide in the frame.)
      const edge = (m.w / 2 + env.u) / env.W;
      const sides = [...(env.portrait ? [0.29, 0.71] : [0.25, 0.75]), env.safe.left / env.W + edge, 1 - env.safe.right / env.W - edge];
      const fx = anyFaces ? samples(spans).flatMap((f) => faces(f)).map((b) => (b[0] + b[2]) / 2 / env.W) : [];
      const away = (x) => (fx.length ? -Math.min(...fx.map((v) => Math.abs(v - x))) : 0);
      for (const x of sides.slice().sort((a, b) => away(a) - away(b))) {
        const pm = { ...m, at: 'point', point: { x, y: fy / env.H }, pos: '' };
        for (const y0 of slots(pm, it, spans, near, fy - m.h / 2)) out.push({ where: Math.round(((y0 + m.h / 2) / env.H) * 10000) / 10000, lift: 0, m: pm, x });
      }
    }
    return out;
  };

  for (const it of items) {
    const c = it.c;
    const cap = c.kind === 'caption';
    const spans0 = visibleSpans(c);
    if (!spans0.length) continue;
    const lo = spans0[0][0], hi = spans0[spans0.length - 1][1];
    const near = placed.filter((p) => p.spans.some((v) => v[1] > lo - fps * 4 && v[0] < hi + fps * 4));
    // Smaller, as far as stays easy to read: captions to 72%, other words to 60%.
    // (5.1: a graphic the person put there themselves goes to half size before it is left out: the room kept
    // round a face and round words as they arrive is larger than it was, and theirs should still be seen.)
    const sizes = SIZED.has(c.kind) && it.m.at !== 'page' ? (cap ? [1, 0.85, 0.72] : authorOf(c) === 3 ? [1, 0.85, 0.72, 0.6, 0.5] : [1, 0.85, 0.72, 0.6]) : [1];
    const tryAll = (spans) => {
      try {
        for (const s of sizes) {
          const m = s === 1 ? it.m : measure(c, look, env, s);
          // At each size: clear of every head, guessed ones too; then clear of the measured ones only.
          for (const withGuesses of anyGuess ? [true, false] : [true]) {
            guesses = withGuesses;
            for (const cand of candidates(m, it, spans, near)) {
              const box = fits(it, m, cand, spans, near);
              if (box) return { m, cand, box, s };
            }
          }
        }
        return null;
      } finally { guesses = true; }
    };
    let got = tryAll(spans0);
    let spans = spans0;
    let timing = '';
    if (!got && !cap) {
      // Brought in later (once what is in the way has gone) or taken off sooner (before the next one comes).
      const len = hi - lo;
      const least = Math.max(Math.round(fps * 0.9), Math.round(len * 0.45));
      const ends = [...new Set(near.flatMap((p) => p.spans.map((v) => v[1])))].filter((e) => e > lo && hi - (e + 2) >= least).sort((a, b) => a - b);
      if (LATER.has(c.kind) && !c.sync) for (const e of ends) { const sp = [[e + 2, hi]]; const g = tryAll(sp); if (g) { got = g; spans = sp; timing = 'later'; break; } }
      if (!got) {
        const starts = [...new Set(near.flatMap((p) => p.spans.map((v) => v[0])))].filter((v) => v > lo && v - 2 - lo >= least).sort((a, b) => b - a);
        for (const v of starts) { const sp = [[lo, v - 2]]; const g = tryAll(sp); if (g) { got = g; spans = sp; timing = 'shorter'; break; } }
      }
    }
    if (!got) {
      if (cap) {
        // Captions are never held back. 5.1: but they no longer stay on a face because that is where they were
        // asked to be. With no clear row anywhere (a face that fills the frame), they take, at their smallest, the
        // named place where the least of them is on the face, low before high; and the checks say so.
        const m = SIZED.has(c.kind) ? measure(c, look, env, 0.72) || it.m : it.m;
        let best = null;
        guesses = false; // (only a measured face makes a caption "on a face")
        const mid = (n) => { const b0 = bandAt(n, m.h, env, n === 'bottom' ? env.H * 0.02 : 0); return Math.round(((b0[0] + b0[1]) / 2 / env.H) * 10000) / 10000; };
        const tries = m.at === 'band' ? ['bottom', 'lower', 'top', 'upper', 'center'] : m.at === 'point' ? [placesFor(m, c, env)[0], ...['bottom', 'lower', 'top', 'upper', 'center'].map(mid)] : [m.pos];
        for (const where of tries) {
          const box = boxIn(m, env, where);
          const area = faceArea(grown(box, m, c), spans0, faceGap);
          if (!best || area < best.area - 1) best = { where, box, area };
        }
        if (best && (m.at === 'band' || m.at === 'point') && anyFaces) {
          const p = { ...(c.props || {}) };
          if (m.at === 'point') { if (best.where !== it.m.point.y) { p.y = best.where; report.moved++; c.arranged = 'moved'; } }
          else if (best.where !== it.m.pos) { p.position = best.where; delete p.lift; report.moved++; c.arranged = 'moved'; }
          if (m !== it.m) { p.size = r2(clamp(num(p.size, num(look.captionSize, 1)), 0.3, 3) * 0.72); report.smaller++; c.arranged = c.arranged ? c.arranged + '+smaller' : 'smaller'; }
          c.props = p;
          if (best.area > 0) { c.onFace = true; (report.onFace = report.onFace || []).push({ id: c.id, kind: c.kind, area: Math.round(best.area) }); }
          placed.push({ id: c.id, cap: true, page: false, small: false, spans: spans0, box: best.box, big: grown(best.box, m, c) });
          guesses = true;
          continue;
        }
        guesses = true;
        placed.push({ id: c.id, cap: true, page: false, small: false, spans: spans0, box: boxIn(it.m, env, it.m.at === 'point' ? it.m.point.y : it.m.pos) });
        continue;
      }
      off.add(c);
      report.off.push({ id: c.id, kind: c.kind, why: 'crowded' });
      continue;
    }
    const p = { ...(c.props || {}) };
    let changed = false;
    const { where, lift, x } = got.cand;
    const was = it.m.at === 'point' ? it.m.point.y : it.m.at === 'strap' ? it.m.low : it.m.pos;
    if (where !== was || lift || x != null) {
      if (x != null) { p.x = x; p.y = where; delete p.position; }
      else if (got.m.at === 'band') p.position = where;
      else if (got.m.at === 'point') p.y = where;
      else if (got.m.at === 'strap') p.low = where;
      if (lift) p.lift = lift; else delete p.lift;
      changed = true; report.moved++; c.arranged = 'moved';
    }
    if (got.s !== 1) {
      if (cap) p.size = r2(clamp(num(p.size, num(look.captionSize, 1)), 0.3, 3) * got.s);
      else p.size = r2(clamp(num(p.size, 1), 0.3, 3) * got.s);
      changed = true; report.smaller++; c.arranged = c.arranged ? c.arranged + '+smaller' : 'smaller';
    }
    if (timing) {
      c.from = spans[0][0]; c.dur = spans[0][1] - spans[0][0];
      report[timing]++; c.arranged = c.arranged ? c.arranged + '+' + timing : timing;
    }
    if (changed) c.props = p;
    placed.push({ id: c.id, cap, page: (got.cand.m || got.m).at === 'page', small: SMALL.has(c.kind), spans, box: got.box, big: (got.cand.m || got.m).at === 'page' ? got.box : grown(got.box, got.cand.m || got.m, c) });
  }
  if (off.size) for (let i = flat.V3.length - 1; i >= 0; i--) if (off.has(flat.V3[i])) flat.V3.splice(i, 1);
  return report;
}

/**
 * Both rules, in order, on the derived tracks of flatten(). `media` maps media ids to what is known of each file
 * (its width and height place a face in the frame). With tl.arrange === false only the first rule runs: the
 * second can be turned off for a test of the checks that come after it, the first never.
 */
export function arrange(flat, media = {}, opts = {}) {
  if (opts.layout !== false) placeLogos(flat, media);
  const one = oneCaptionLayer(flat.V3, flat.fps || 30);
  const two = opts.layout === false ? { moved: 0, smaller: 0, later: 0, shorter: 0, off: [] } : arrangeText(flat, media);
  flat.off = one.off.concat(two.off);
  flat.arranged = { captionsHidden: one.hidden, doubles: one.off.length, moved: two.moved, smaller: two.smaller, later: two.later, shorter: two.shorter, held: two.off.length };
  return flat;
}
