// What every graphic of the kit shares: the clock, the unit of size, the look of the video, where a graphic
// sits and how it arrives. Nothing here draws. kit.jsx and kit-motion.jsx both build on it.
import { safeFor } from './safezones.js';
import { useCurrentFrame, useVideoConfig } from './jsx.js';
import { Easing, random } from './anim.js';
import { interpolate, springConfig, framesOf, exitFor, easing as curveOf, spring } from './motionmath.js';
import { shakeAt, CALM } from '../edit/calm.js';

/** The look a graphic is drawn in when the video does not give one. */
export const DEFAULT_LOOK = { ink: '#FFFFFF', accent: '#FFD400', bg: '#0B0C0E', heading: 'Anton', body: 'Inter', upper: false, captionMode: 'pop', text: 'plain' };

export const num = (v, d = 0) => {
  if (v === '' || v == null || typeof v === 'boolean') return d;
  const n = Number(v);
  return isFinite(n) ? n : d;
};
export const lim = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * What a graphic needs to draw one frame: `frame` counts from the frame it appears on, `u` is a hundredth of the
 * frame's shorter side (so sizes hold on wide and tall video alike), `out` falls from 1 to 0 over its last frames.
 */
export function useKit(props) {
  const real = useCurrentFrame();
  const cfg = useVideoConfig();
  const { width, height, fps, durationInFrames } = cfg;
  const u = Math.min(width, height) / 100;
  const portrait = height > width * 1.2;
  const look = { ...DEFAULT_LOOK, ...(props.look || {}) };
  // The motion style of the video (mstyle.js): how things arrive, what a card and a headline look like.
  const motion = typeof look.motion === 'string' && FX[look.motion] ? look.motion : 'classic';
  const fx = FX[motion];
  // A cut-out moves on twos: it holds each pose for two or three frames, like stop motion.
  // 6.0: an archetype's stepped graphics (look.posterizeFps: 12 in the video essay and the collage) hold too.
  const step = num(look.posterizeFps, 0) > 0 ? num(look.posterizeFps, 0) : fx.step;
  const hold = step ? Math.max(1, Math.round(fps / step)) : 1;
  const frame = hold > 1 ? Math.floor(real / hold) * hold : real;
  // Each graphic differs a little from the next in the same video: which way it leans, which side it comes from.
  const vary = (key) => random(String(look.seed || 'rushes') + ':' + String(props.id || props.text || props.title || props.value || '') + ':' + key);
  // Keep clear of what the apps draw over a vertical video: the bottom fifth and the right-hand buttons.
  // 6.0: the take's safe-zone profile (engine/safezones.js): Universal Organic unless another is chosen.
  const safe = safeFor({ width, height, safeZone: cfg.safeZone, rtl: cfg.rtl });
  // 6.0 asymmetry rule: it leaves in half the time it took to arrive, on the accelerating curve (MD3 Emphasized
  // Accelerate); never linear.
  const exitLen = Math.min(exitFor(framesOf('emphasizedDecelerate', fps)).frames, durationInFrames / 3);
  const out = interpolate(frame, [durationInFrames - 1 - exitLen, durationInFrames - 1], [1, 0], { easing: curveOf('emphasizedAccelerate') });
  // 4.3: `lift` moves a graphic at a named place up (or, below zero, down) by that share of the frame's height:
  // how engine/arrange.js fits it into the room left between a face, other words and the captions.
  const lift = lim(num(props.lift, 0), -0.6, 0.6);
  // 5.0: while the layer BEHIND a person is drawn, where that person's face is in the frame ([x0, y0, x1, y1] in
  // the frame's own units), so words set behind them can be put where the head only passes in front of their foot.
  const subject = Array.isArray(cfg.subject) && cfg.subject.length === 4 ? cfg.subject : null;
  return { frame, real, fps, width, height, dur: durationInFrames, t: frame / fps, u, portrait, look, safe, out, motion, fx, vary, lift, subject, shake: !!cfg.shake, sway: !!cfg.sway };
}

export const POS = { top: 'flex-start', upper: 'flex-start', center: 'center', middle: 'center', lower: 'flex-end', bottom: 'flex-end' };
/** The style of a full-frame box whose one child sits at a named place, inside the safe zones. */
export function place(k, position, extra = 0) {
  const p = position || 'center';
  let top = k.safe.top + (p === 'upper' ? k.height * 0.1 : 0);
  let bottom = k.safe.bottom + (p === 'lower' ? k.height * 0.08 : 0) + extra;
  // Lifted (k.lift, a share of the height, up when above zero): from the top, less room above; from the bottom,
  // more room below; in the middle, twice the move on one side, so the middle itself moves by it.
  const d = (k.lift || 0) * k.height;
  if (d) {
    const just = POS[p] || 'center';
    if (just === 'flex-start') top = Math.max(0, top - d);
    else if (just === 'flex-end') bottom = Math.max(0, bottom + d);
    else if (d > 0) bottom += 2 * d; else top -= 2 * d;
  }
  return { justifyContent: POS[p] || 'center', paddingTop: top, paddingBottom: bottom, paddingLeft: k.safe.left, paddingRight: k.safe.right };
}
/** The shadow that lifts words off the picture. */
// 6.0 (spec 6): dual-stage shadows: a tight contact shadow that holds the edge of every letter, under a soft ambient
// one that lifts the word off the picture.
export const dualShadow = (u, a = 1) => `0 ${u * 0.12}px ${u * 0.3}px rgba(0,0,0,${(0.6 * a).toFixed(2)}), 0 ${u * 0.5}px ${u * 2.2}px rgba(0,0,0,${(0.38 * a).toFixed(2)})`;
export const shadow = (u) => dualShadow(u);
/** 6.0: a glow ladder: three rungs of the same colour, each wider and fainter (tight 0.25 em, mid 0.6, wide 1.2). */
export const glowLadder = (color, fs, a = 1) => [[0.25, 0.9], [0.6, 0.55], [1.2, 0.3]].map(([r, o]) => `0 0 ${fs * r}px ${alpha(color, o * a)}`).join(', ');
/** A softer, wider shadow: enough to read on a busy picture without the hard edge of the usual one. */
export const softShadow = (u) => `0 ${u * 0.3}px ${u * 3.4}px rgba(0,0,0,0.42), 0 0 ${u * 1.2}px rgba(0,0,0,0.25)`;

/**
 * How spoken captions can look. The first four are the looks of 3.x; the rest came with the 4.3 editing themes:
 * box (the word being said gets a box of colour that moves with the voice), bounce (each word lands with a small
 * bounce as it is said), glow (karaoke in which the word being said glows), pill (the line on a frosted-glass pill,
 * sentence case), condensed (tall condensed capitals), native (the white boxes of an app's own text tool),
 * serif (italic editorial serif) and typewriter (a mono line that types itself).
 */
export const CAPTION_MODES = ['pop', 'karaoke', 'block', 'clean', 'box', 'bounce', 'glow', 'pill', 'condensed', 'native', 'serif', 'typewriter',
  // 4.4
  'slam', 'slide', 'fade', 'marker', 'outline', 'bubble'];
export const CAPTION_LABELS = { pop: 'Pop', karaoke: 'Karaoke', block: 'Block', clean: 'Clean', box: 'Word box', bounce: 'Bounce', glow: 'Glow', pill: 'Glass pill', condensed: 'Condensed', native: 'App text', serif: 'Serif', typewriter: 'Typewriter',
  slam: 'Slam', slide: 'Slide in', fade: 'Soft fade', marker: 'Highlighter', outline: 'Outline fill', bubble: 'Speech bubble' };
export const isCaptionMode = (m) => CAPTION_MODES.includes(m);

// ---- 5.1: what a caption is made of, in ONE place ---------------------------------------------------------------------
// The kit draws captions and the arranger measures them to keep them off faces and off other words. Each had its own
// copy of the letter heights, of which looks are sentence case, of the face a look is set in and of how words are
// grouped, and a change to one was a caption measured as something other than what was drawn. Both read these now,
// and so does the Caption Studio, which shows the same values it sets.
/** The letter height of each caption look, in units (a unit is a hundredth of the frame's short side). */
export const CAP_SIZE = { clean: 5.2, pill: 5.1, native: 4.7, serif: 6.6, typewriter: 4.6, condensed: 9.8, box: 7.0, bounce: 7.2, glow: 7.2,
  // 4.4
  slam: 8.4, slide: 6.0, fade: 5.6, marker: 6.2, outline: 8.0, bubble: 6.2 };
export const capUnits = (mode) => CAP_SIZE[mode] || 7.4;
/** Looks that are sentence case unless told otherwise (the rest are capitals). */
export const CAP_SENTENCE = new Set(['clean', 'pill', 'native', 'serif', 'typewriter', 'slide', 'fade', 'marker']);
/** Looks whose letters have an outline of their own (a share of the letter height). */
const CAP_STROKE = { pop: 0.11, karaoke: 0.11, bounce: 0.11, slam: 0.11, condensed: 0.07, outline: 0.08 };
export const capStroke = (mode) => CAP_STROKE[mode] || 0;
/** The weight each look is set in. */
export const capWeight = (mode) => (mode === 'serif' || mode === 'typewriter' || mode === 'bubble' ? 400 : mode === 'pill' || mode === 'native' ? 650 : mode === 'condensed' ? 400 : mode === 'fade' ? 500 : mode === 'slide' || mode === 'marker' ? 700 : mode === 'slam' || mode === 'outline' ? 900 : 800);
const CONDENSED = ['Bebas Neue', 'Anton', 'Oswald'];
const SERIFS = ['Instrument Serif', 'Cormorant Garamond', 'Playfair Display', 'Fraunces'];
const MONOS = ['Space Mono', 'JetBrains Mono', 'DM Mono'];
const COMICS = ['Bangers'];
/**
 * The face a caption look is set in: the one chosen for captions (look.captionFont) when there is one; else the
 * faces a look asks for when the video's own would not do (tall condensed capitals, an editorial serif, a
 * typewriter mono), keeping the video's own when it is already of that kind.
 */
export function captionFace(mode, L) {
  if (L.captionFont) return L.captionFont;
  if (mode === 'condensed') return CONDENSED.includes(L.heading) ? L.heading : 'Bebas Neue';
  if (mode === 'serif') return SERIFS.includes(L.heading) ? L.heading : 'Instrument Serif';
  if (mode === 'typewriter') return MONOS.includes(L.body) ? L.body : 'Space Mono';
  if (mode === 'bubble') return COMICS.includes(L.heading) ? L.heading : 'Bangers';
  return mode === 'clean' || mode === 'pill' || mode === 'native' || mode === 'slide' || mode === 'fade' || mode === 'marker' ? L.body : L.heading;
}
/** Whether a caption is in capitals, lower case, with each word capitalised, or as it was typed. */
export function captionTransform(mode, L, own) {
  if (own === true) return 'uppercase';
  if (own === false) return 'none';
  const c = L.captionCase;
  return c === 'upper' ? 'uppercase' : c === 'sentence' ? 'none' : c === 'lower' ? 'lowercase' : c === 'title' ? 'capitalize' : CAP_SENTENCE.has(mode) ? 'none' : 'uppercase';
}
/**
 * How many words a caption shows at a time and how they break into lines.
 * With "words per line" set in the Caption Studio (look.captionPerLine, and look.captionLines for how many lines):
 * { max, perLine, lines, chars } where each line is cut after `perLine` words. Without: the caption's own `chunk`
 * (or look.captionChunk, or three) in one line that wraps, and no more than 22 letters.
 */
export function captionShape(L, p = {}, frame = {}) {
  // 6.0 ceilings: at most two lines, and no line longer than the frame allows (25 letters on a vertical video, 15 in
  // the Hormozi look, 42 on a wide one).
  const cpl = captionCpl(L, frame);
  const perLine = Math.round(lim(num(L.captionPerLine, 0), 0, 8));
  if (perLine >= 1) { const lines = Math.round(lim(num(L.captionLines, 1), 1, CAPTION_LIMITS.lines)); return { max: perLine * lines, perLine, lines, cpl, chars: Math.min(cpl, Math.max(22, perLine * 9)) * lines }; }
  return { max: lim(Number(p.chunk) || Number(L.captionChunk) || 3, 1, 5), perLine: 0, lines: 0, cpl, chars: Math.min(22, cpl) };
}
/** 6.0 caption ceilings (spec 3): reading speed, letters to a line by frame, lines. */
export const CAPTION_LIMITS = { cps: 20, cpl: { tall: 25, hormozi: 15, wide: 42 }, lines: 2 };
/** Letters a caption line may hold: the look's own ceiling (an archetype's), else by the frame's shape. */
export function captionCpl(L, { width = 1080, height = 1920 } = {}) {
  const own = num(L && L.captionCpl, 0);
  const wide = width > height * 1.2;
  const base = wide ? CAPTION_LIMITS.cpl.wide : CAPTION_LIMITS.cpl.tall;
  return own > 0 ? Math.min(base, Math.round(own)) : base;
}
/** Words a caption should not end a line or a group on when it can help it: articles, prepositions, conjunctions. */
export const WEAK_WORDS = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'but', 'or', 'nor', 'with', 'from', 'by', 'as', 'my', 'your', 'our', 'their', 'his', 'her', 'its', 'this', 'that', 'is', 'are', 'was', 'i', "i'm", 'if', 'so', 'than', 'into', 'onto', 'about']);
const weak = (w) => WEAK_WORDS.has(String(w || '').toLowerCase().replace(/[^a-z']/g, ''));
/** Filler words a condensed caption leaves out (QA_CAPT_01's fix): what is said stays in the sound. */
export const FILLERS = new Set(['um', 'uh', 'erm', 'er', 'ah', 'hmm', 'like', 'basically', 'actually', 'literally', 'just', 'really', 'so', 'okay', 'ok', 'right']);
export function condenseWords(words) {
  const out = words.filter((w) => !FILLERS.has(String(w.w).toLowerCase().replace(/[^a-z]/g, '')));
  return out.length ? out : words;
}
/** Reading speed, longest line and most lines of a caption's groups as they are set: what QA_CAPT_01 measures. */
export function captionStats(words, shape) {
  const chunks = captionChunks(words, shape.max, shape.chars);
  let cps = 0, cpl = 0, lines = 0;
  // Reading speed is taken over two seconds of captions at a time (what a viewer reads in a glance), not per group:
  // a one-word group of a fast talker would otherwise read as over 20 a second while the line runs at 14.
  // (Characters of the words said in each two seconds, spaces included, over two seconds.)
  const all = chunks.flatMap((c) => c.words);
  all.forEach((w, i) => { let chars = -1; for (let j = i; j < all.length && all[j].t < w.t + 2; j++) chars += all[j].w.length + 1; cps = Math.max(cps, chars / 2); });
  chunks.forEach((c) => {
    const rows = captionRows(c.words, shape);
    lines = Math.max(lines, rows.length);
    for (const r of rows) cpl = Math.max(cpl, r.map((w) => w.w).join(' ').length);
  });
  return { cps: Math.round(cps * 10) / 10, cpl, lines, groups: chunks.length };
}
/** Group timed words ([{ w, t, d }]) into what is shown at a time: [{ words, t, end }]. */
export function captionChunks(words, max = 3, chars = 22) {
  const chunks = [];
  let cur = [];
  let n = 0;
  const flush = () => { if (cur.length) { chunks.push(cur); cur = []; n = 0; } };
  for (const w of words) {
    const gap = cur.length ? w.t - (cur[cur.length - 1].t + cur[cur.length - 1].d) : 0;
    if (cur.length >= max || n + w.w.length > chars || gap > 0.45) {
      // 6.0 phrase-safe: a group that would end on "the", "of", "and" hands that word on to the next group.
      // (A run of them, "is that", goes on together, as long as one word stays behind and the run fits.)
      const carry = [];
      if (gap <= 0.45) {
        let i = cur.length - 1;
        while (i >= 1 && weak(cur[i].w)) i--;
        const run = cur.slice(i + 1);
        const left = cur.slice(0, i + 1), shownFor = run.length ? run[0].t - left[0].t : 0;
        const readable = shownFor > 0 && left.map((x) => x.w).join(' ').length / shownFor <= CAPTION_LIMITS.cps;
        if (run.length && readable && run.length + 1 <= max && run.reduce((a, x) => a + x.w.length + 1, 0) + w.w.length <= chars) carry.push(...cur.splice(i + 1));
      }
      flush();
      for (const c of carry) { cur.push(c); n += c.w.length + 1; }
    }
    cur.push(w);
    n += w.w.length + 1;
    if (/[.!?]$/.test(w.w) || (cur.length >= 2 && /[,;:]$/.test(w.w))) flush();
  }
  flush();
  return chunks.map((c) => ({ words: c, t: c[0].t, end: c[c.length - 1].t + c[c.length - 1].d }));
}
/** The words of one chunk as the lines they are set in: one line, or lines of `perLine` words (the last two evened out). */
export function captionRows(words, shape) {
  if (!shape || !shape.perLine || words.length <= shape.perLine) return [words];
  const n = Math.min(shape.lines, Math.ceil(words.length / shape.perLine));
  const per = Math.ceil(words.length / n);
  if (n === 2) {
    // 6.0 phrase-safe: of the breaks near the middle, the one after punctuation, else one that does not leave a
    // weak word at the end of the first line, and the two lines as even as they can be.
    let best = per, score = -Infinity;
    for (let i = Math.max(1, per - 1); i <= Math.min(words.length - 1, per + 1); i++) {
      const last = words[i - 1].w;
      const a = words.slice(0, i).map((w) => w.w).join(' ').length, b = words.slice(i).map((w) => w.w).join(' ').length;
      const s = (/[,.;:!?]$/.test(last) ? 3 : 0) - (weak(last) ? 2 : 0) - Math.abs(a - b) / 12 - (i - 1 > shape.perLine - 1 || words.length - i > shape.perLine ? 5 : 0);
      if (s > score) { score = s; best = i; }
    }
    return [words.slice(0, best), words.slice(best)];
  }
  const rows = [];
  for (let i = 0; i < words.length; i += per) rows.push(words.slice(i, i + per));
  return rows;
}
/** How the words of a caption can arrive, whatever it looks like ('' in the look: as the look itself does it). */
export const CAPTION_ANIMS = ['none', 'pop', 'bounce', 'slam', 'fade', 'rise', 'karaoke', 'type'];
export const CAPTION_ANIM_LABELS = { none: 'Still', pop: 'Pop on the word', bounce: 'Bounce in', slam: 'Slam in', fade: 'Fade in', rise: 'Rise in', karaoke: 'Fill with colour', type: 'Type itself' };
/** The colours the word being said takes, one chunk after another: the look's own highlight colours, else its accent. */
export const captionActives = (L, own) => { const list = [L.captionActive, L.captionActive2, L.captionActive3].filter((c) => typeof c === 'string' && c); return own ? [own] : list.length ? list : [L.accent]; };
/** Where a caption sits when it is given a height of its own: the middle of its block, as a share of the frame's height; NaN when it has a named place. */
export const captionY = (L, p = {}) => { const y = num(p.y, num(L.captionY, NaN)); return Number.isFinite(y) ? lim(y, 0.03, 0.97) : NaN; };

/**
 * How titles, numbers, lists, quotes and straps sit on the picture: plain (words with a shadow, as before 4.3),
 * glass (a frosted dark pill), plate (a solid dark plate), editorial (no plate: a fine rule and a soft shadow),
 * banner (a newsroom bar in the accent colour, condensed capitals), native (an app's white text box), pill (an
 * inverted pill in the accent colour), paper (a cut piece of paper), mono (a typed label on a dark tab) and
 * minimal (thin type with a soft shadow and nothing else).
 */
export const TEXT_MODES = ['plain', 'glass', 'plate', 'editorial', 'banner', 'native', 'pill', 'paper', 'mono', 'minimal',
  // 4.4
  'brutal', 'terminal', 'comic', 'hud', 'tape', 'card'];
export const TEXT_LABELS = { plain: 'Plain', glass: 'Frosted glass', plate: 'Dark plate', editorial: 'Editorial', banner: 'News banner', native: 'App text', pill: 'Inverted pill', paper: 'Paper', mono: 'Typed tab', minimal: 'Minimal',
  brutal: 'Brutalist border', terminal: 'Terminal window', comic: 'Comic panel', hud: 'HUD frame', tape: 'Tape label', card: 'Soft card' };
/** Surfaces light enough that the words on them are dark, whatever colour was asked for. */
export const LIGHT_SURFACES = new Set(['native', 'paper', 'brutal', 'comic', 'tape', 'card']);

/**
 * The surface a graphic's words sit on, for the video's text mode (look.text): `box` is the style of the
 * container that holds the words, `ink` and `accent` the colours on it, `shadow` the text shadow to use (or
 * undefined for none), `upper` whether headings are in capitals, `font` a heading face the mode asks for (or '').
 * `role`: 'title' | 'stat' | 'list' | 'quote' | 'strap' | 'tag'.
 */
const MONO_FACES = ['JetBrains Mono', 'DM Mono', 'Space Mono'];
export function surface(k, role = 'title') {
  const L = k.look;
  const mode = TEXT_MODES.includes(L.text) ? L.text : 'plain';
  const u = k.u;
  const ink = L.ink, accent = L.accent;
  const pad = role === 'tag' ? [u * 1.2, u * 2.4] : role === 'strap' ? [u * 1.4, u * 2.4] : [u * 2.6, u * 3.4];
  const base = { paddingVertical: pad[0], paddingHorizontal: pad[1] };
  switch (mode) {
    case 'glass':
      return { mode, ink: '#FFFFFF', accent, shadow: softShadow(u), upper: L.upper, font: '',
        box: { ...base, backgroundColor: 'rgba(14,15,19,0.42)', backdropFilter: `blur(${u * 1.8}px)`, borderRadius: u * (role === 'tag' ? 3 : 2.4), borderWidth: Math.max(1, u * 0.12), borderColor: 'rgba(255,255,255,0.18)', boxShadow: `0 ${u * 0.8}px ${u * 3}px rgba(0,0,0,0.28)` } };
    case 'plate':
      return { mode, ink: '#FFFFFF', accent, shadow: undefined, upper: L.upper, font: '', box: { ...base, backgroundColor: 'rgba(8,9,11,0.74)', borderRadius: u * 1.8 } };
    case 'editorial':
      return { mode, ink, accent, shadow: softShadow(u), upper: false, font: '', box: { paddingVertical: u * 0.6, borderTopWidth: Math.max(2, u * 0.28), borderTopColor: accent, paddingTop: u * 1.6 } };
    case 'banner':
      return { mode, ink: inkOn(accent), accent: '#FFFFFF', shadow: undefined, upper: true, font: 'Bebas Neue', box: { ...base, paddingVertical: pad[0] * 0.7, backgroundColor: accent, borderRadius: u * 0.3, borderLeftWidth: u * 1.1, borderLeftColor: '#FFFFFF' } };
    case 'native':
      return { mode, ink: '#0B0C0E', accent: '#0B0C0E', shadow: undefined, upper: false, font: L.body, box: { ...base, paddingVertical: pad[0] * 0.6, paddingHorizontal: pad[1] * 0.7, backgroundColor: '#FFFFFF', borderRadius: u * 1.4 } };
    case 'pill':
      return { mode, ink: inkOn(accent), accent: inkOn(accent), shadow: undefined, upper: true, font: '', box: { ...base, paddingVertical: pad[0] * 0.7, backgroundColor: accent, borderRadius: u * 9 } };
    case 'paper':
      return { mode, ink: '#151412', accent: mix(accent, '#151412', 0.25), shadow: undefined, upper: false, font: '', box: { ...base, backgroundColor: '#F3EEE2', borderRadius: u * 0.3, boxShadow: `0 ${u * 0.5}px ${u * 1.6}px rgba(0,0,0,0.35)`, transform: [{ rotate: `${(k.vary('paper') - 0.5) * 3}deg` }] } };
    case 'mono':
      return { mode, ink: '#F4ECDD', accent, shadow: undefined, upper: true, font: 'Space Mono', box: { ...base, paddingVertical: pad[0] * 0.7, backgroundColor: 'rgba(24,19,12,0.62)', borderRadius: u * 0.4, borderLeftWidth: u * 0.6, borderLeftColor: accent } };
    case 'minimal':
      return { mode, ink, accent, shadow: softShadow(u), upper: false, font: '', box: {} };
    // ---- 4.4 ----
    case 'brutal':
      // Raw: a white slab, a heavy black border and a hard offset shadow, no rounding.
      return { mode, ink: '#0A0A0A', accent: '#0A0A0A', shadow: undefined, upper: true, font: '', box: { ...base, backgroundColor: '#FFFFFF', borderWidth: Math.max(2, u * 0.55), borderColor: '#0A0A0A', borderRadius: 0, boxShadow: `${u * 1.1}px ${u * 1.1}px 0 ${accent}` } };
    case 'terminal':
      // A terminal window: near-black, a title bar along the top, a fine edge in the accent, monospaced words.
      return { mode, ink: mix('#FFFFFF', accent, 0.35), accent, shadow: undefined, upper: false, font: MONO_FACES.includes(L.heading) ? L.heading : 'JetBrains Mono',
        box: { ...base, paddingTop: pad[0] * 0.9, backgroundColor: 'rgba(4,8,6,0.88)', borderRadius: u * 0.8, borderWidth: Math.max(1, u * 0.14), borderColor: alpha(accent, 0.55), borderTopWidth: u * 2.2, borderTopColor: 'rgba(255,255,255,0.12)' } };
    case 'comic':
      // A comic panel: white, a thick black line, a solid shadow, comic lettering, set slightly off true.
      return { mode, ink: '#111111', accent: '#111111', shadow: undefined, upper: true, font: 'Bangers', box: { ...base, backgroundColor: '#FFFFFF', borderWidth: Math.max(2, u * 0.5), borderColor: '#111111', borderRadius: u * 0.5, boxShadow: `${u * 0.8}px ${u * 0.8}px 0 #111111`, transform: [{ rotate: `${(k.vary('tilt') - 0.5) * 3}deg` }] } };
    case 'hud':
      // A HUD frame: dark glass, a glowing edge in the accent, spaced capitals.
      return { mode, ink: '#EFFFFF', accent, shadow: undefined, upper: true, font: '', box: { ...base, backgroundColor: 'rgba(3,10,18,0.58)', borderWidth: Math.max(1, u * 0.16), borderColor: alpha(accent, 0.9), borderRadius: 0, boxShadow: `0 0 ${u * 1.8}px ${alpha(accent, 0.55)}` } };
    case 'tape':
      // A strip of masking tape with the words written on it.
      return { mode, ink: '#2A2418', accent: '#2A2418', shadow: undefined, upper: false, font: 'Permanent Marker', box: { ...base, paddingVertical: pad[0] * 0.7, backgroundColor: 'rgba(244,231,186,0.94)', borderRadius: u * 0.2, boxShadow: `0 ${u * 0.4}px ${u * 1.2}px rgba(0,0,0,0.3)`, transform: [{ rotate: `${(k.vary('tilt') - 0.5) * 5}deg` }] } };
    case 'card':
      // A soft white card with a large radius and a gentle shadow.
      return { mode, ink: '#16161A', accent: mix(accent, '#16161A', 0.2), shadow: undefined, upper: false, font: '', box: { ...base, backgroundColor: '#FFFFFF', borderRadius: u * 3, boxShadow: `0 ${u * 1}px ${u * 3.6}px rgba(0,0,0,0.32)` } };
    default:
      return { mode: 'plain', ink, accent, shadow: shadow(u), upper: L.upper, font: '', box: {} };
  }
}
/** The soft shadow under a card. */
export const cardShadow = (u) => `0 ${u * 0.9}px ${u * 3.2}px rgba(0,0,0,0.42), 0 ${u * 0.2}px ${u * 0.6}px rgba(0,0,0,0.3)`;

/** Words that come in together, with one of five entrances. A motion style may have its own way of doing each. */
export function enter(k, kind, delay = 0) {
  const f = k.frame - delay;
  if (k.fx && k.fx.enter) { const own = k.fx.enter(k, kind, f); if (own) return own; }
  // 6.0: the five named springs only (engine/motionmath.js): words settle on the crisp UI spring.
  const s = spring({ frame: f, fps: k.fps, config: springConfig('crispSettle') });
  switch (kind) {
    case 'slam': {
      const p = interpolate(f, [0, 7], [0, 1], { easing: Easing.out(Easing.cubic) });
      return { opacity: interpolate(f, [0, 3], [0, 1]), transform: [{ scale: 1.7 - 0.7 * p + 0.04 * Math.sin(Math.min(1, f / 14) * Math.PI) }] };
    }
    case 'blur': {
      const p = interpolate(f, [0, 14], [0, 1], { easing: Easing.out(Easing.quad) });
      return { opacity: p, filter: `blur(${(1 - p) * k.u * 2.4}px)`, transform: [{ scale: 1.06 - 0.06 * p }] };
    }
    case 'pop':
      return { opacity: interpolate(f, [0, 3], [0, 1]), transform: [{ scale: 0.6 + 0.4 * s }] };
    // (6.0: a fade, and the fade of a rise, run on easeInOutCubic, so the words are not seen before they are nearly
    // in place: half-visible on the same frame as before, never linear.)
    case 'fade':
      return { opacity: f < 0 ? 0 : interpolate(f, [-1, 10], [0, 1], { easing: curveOf('easeInOutCubic') }) };
    default: // rise
      return { opacity: f < 0 ? 0 : interpolate(f, [-1, 8], [0, 1], { easing: curveOf('easeInOutCubic') }), transform: [{ translateY: (1 - s) * k.u * 5 }] };
  }
}

// ---- colour ---------------------------------------------------------------------------------------------
function rgbOf(color) {
  const s = String(color || '').trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let x = m[1];
    if (x.length === 3 || x.length === 4) x = x.split('').map((c) => c + c).join('');
    if (x.length !== 6 && x.length !== 8) return null;
    return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16), x.length === 8 ? parseInt(x.slice(6, 8), 16) / 255 : 1];
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.length >= 3 && p.slice(0, 3).every(isFinite)) return [p[0], p[1], p[2], isFinite(p[3]) ? p[3] : 1];
  }
  return null;
}
/** A colour with its opacity set: alpha('#FFD400', 0.3). A colour that cannot be read is returned as it is. */
export function alpha(color, a) {
  const c = rgbOf(color);
  return c ? `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.round(lim(a, 0, 1) * c[3] * 1000) / 1000})` : color;
}
/** Two colours mixed: mix(a, b, 0.25) is a quarter of the way from a to b. A colour that cannot be read gives the other. */
export function mix(a, b, t) {
  const x = rgbOf(a), y = rgbOf(b);
  if (!x || !y) return x ? a : b;
  const f = lim(t, 0, 1);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * f)},${Math.round(x[1] + (y[1] - x[1]) * f)},${Math.round(x[2] + (y[2] - x[2]) * f)})`;
}
/** A colour turned round the colour wheel by `deg` degrees, keeping how light and how strong it is: its neighbours for a backdrop. */
export function spin(color, deg) {
  const c = rgbOf(color);
  if (!c) return color;
  const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return color;
  const sat = d / (1 - Math.abs(2 * l - 1));
  let hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = (((hue * 60 + deg) % 360) + 360) % 360;
  const ch = (1 - Math.abs(2 * l - 1)) * sat, x = ch * (1 - Math.abs(((hue / 60) % 2) - 1)), m = l - ch / 2;
  const [r1, g1, b1] = hue < 60 ? [ch, x, 0] : hue < 120 ? [x, ch, 0] : hue < 180 ? [0, ch, x] : hue < 240 ? [0, x, ch] : hue < 300 ? [x, 0, ch] : [ch, 0, x];
  return `rgb(${Math.round((r1 + m) * 255)},${Math.round((g1 + m) * 255)},${Math.round((b1 + m) * 255)})`;
}
/** The ink that reads on a fill of this colour: near black on a light one, white on a dark one. */
export function inkOn(color) {
  const c = rgbOf(color);
  if (!c) return '#FFFFFF';
  const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) > 0.36 ? '#0B0C0E' : '#FFFFFF';
}

// ---- where it sits ---------------------------------------------------------------------------------------
/**
 * A graphic is either put at a point (x and y from 0 to 1, the point being its middle) or at a named place.
 * `outer` is the style of the full-frame box, `inner` of the box inside it that holds the graphic, `room` the
 * most width the graphic may take there. `need` is the width it would like: near a side of the frame, a graphic
 * wider than fits there is slid towards the middle until it does (words that can be read, a little off the
 * spot, beat words too small to read on it).
 */
export function spot(k, props, fallback = 'center', need = 0) {
  const x = num(props.x, NaN), y = num(props.y, NaN);
  if (!isFinite(x) || !isFinite(y)) {
    const position = POS[props.position] ? props.position : fallback;
    return { free: false, position, outer: place(k, position), inner: { alignItems: 'center', maxWidth: '100%' }, room: k.width - k.safe.left - k.safe.right };
  }
  let cx = lim(x, 0.05, 0.95);
  const cy = lim(y, 0.05, 0.95);
  // 5.1: a graphic at a point stays inside the safe margins at the sides as well (it was kept a little way from
  // the edge of the frame, which on a tall video let it run under the platform's buttons on the right).
  const span = k.width - k.safe.left - k.safe.right;
  if (need > 0) {
    const w = Math.min(need, span);
    const lo = (k.safe.left + w / 2) / k.width, hi = 1 - (k.safe.right + w / 2) / k.width;
    cx = lo <= hi ? lim(cx, lo, hi) : (lo + hi) / 2;
  }
  // As wide as fits between its middle and the nearer safe margin.
  const room = Math.max(k.u * 12, 2 * Math.min(cx * k.width - k.safe.left, (1 - cx) * k.width - k.safe.right));
  return { free: true, position: '', outer: {}, inner: { position: 'absolute', left: cx * k.width - room / 2, top: cy * k.height, width: room, alignItems: 'center' }, room };
}
/** The transform of the inner box: a graphic put at a point is centred on it. */
export const centred = (free, more = []) => (free ? [{ translateY: '-50%' }, ...more] : more);

// ---- how it arrives -----------------------------------------------------------------------------------------
/** A spring from 0 to 1 that overshoots a little, from `delay` frames in. Before that it is 0. */
export function pop(k, delay = 0, config) {
  const f = k.frame - delay;
  return f < 0 ? 0 : spring({ frame: f, fps: k.fps, config: { ...springConfig('crispSettle'), ...(config || {}), ...((k.fx && k.fx.spring) || {}) } });
}

// ---- the motion styles -------------------------------------------------------------------------------------
// Each style says how words arrive (enter), how its springs behave (spring), what a card looks like and how it
// sits while on screen (card), and what a headline looks like (head). `step` is poses a second for stop motion.
const ease = (f, a, b, e = curveOf('easeOutCubic')) => interpolate(f, [a, b], [0, 1], { easing: e });
const FX = {
  classic: {},
  electric: {
    spring: springConfig('captionPop'),
    enter(k, kind, f) {
      // 5.0.1: a fade here is a fade (it used to flicker: on, nearly off, on again, in four frames).
      if (kind === 'fade') return { opacity: f < 0 ? 0 : ease(f, 0, 5) };
      // In hard and large, and it settles. It used to shake for a third of a second after it landed (15 pixels
      // each way at 1080); now it shakes only when a shake was asked for, and then by the one micro-shake there
      // is (edit/calm.js): 3 pixels, 180 ms.
      const p = ease(f, 0, 6, Easing.out(Easing.poly(4)));
      const j = k.shake && f >= 0 ? shakeAt(f / k.fps, CALM.shakePx, 0) : null;
      return { opacity: f < 0 ? 0 : 1, transform: [{ translateX: j ? (j.x * k.width) / 1080 : 0 }, { scale: 2.3 - 1.3 * p }, { skewX: `${-7 + 7 * ease(f, 4, 16)}deg` }] };
    },
    card: (k) => ({ borderRadius: k.u * 0.4, boxShadow: `${k.u * 0.9}px ${k.u * 0.9}px 0 ${k.look.accent}`, transform: [{ skewX: '-3deg' }] }),
    head: () => ({ fontStyle: 'italic' }),
  },
  editorial: {
    spring: springConfig('docDrift'),
    enter(k, kind, f) {
      const p = ease(f, 0, 18, Easing.out(Easing.quad));
      return { opacity: p, transform: [{ translateY: (1 - p) * k.u * 2.2 }], ...(kind === 'blur' || kind === 'slam' ? { filter: `blur(${(1 - p) * k.u * 0.8}px)` } : null) };
    },
    card: (k) => ({ borderRadius: 0, boxShadow: 'none', borderTopWidth: Math.max(2, k.u * 0.3), borderTopColor: k.look.accent, borderBottomWidth: 1, borderBottomColor: alpha(k.look.ink, 0.3) }),
    head: () => ({ letterSpacing: -0.5 }),
  },
  isometric: {
    spring: springConfig('crispSettle'),
    enter(k, kind, f) {
      // Along the diagonal, lying back, and it stands up as it lands.
      const s = f < 0 ? 0 : spring({ frame: f, fps: k.fps, config: springConfig('crispSettle') });
      return { opacity: ease(f, 0, 4), transform: [{ translateX: (s - 1) * k.u * 26 }, { translateY: (1 - s) * k.u * 15 }, { skewY: `${-18 * (1 - s)}deg` }, { scaleY: 0.82 + 0.18 * s }] };
    },
    card: (k) => ({ borderRadius: k.u * 1.2, boxShadow: `${k.u * 0.5}px ${k.u * 0.5}px 0 ${alpha(k.look.accent, 0.95)}, ${k.u}px ${k.u}px 0 ${alpha(k.look.accent, 0.55)}, ${k.u * 1.5}px ${k.u * 1.5}px 0 ${alpha(k.look.accent, 0.25)}`, transform: [{ skewY: '-3deg' }] }),
    head: () => ({}),
  },
  collage: {
    step: 12,
    spring: springConfig('bouncy'),
    enter(k, kind, f) {
      // Dropped onto the table: there at once, a little crooked, and it settles.
      const p = ease(f, 0, 6, Easing.out(Easing.back(2.2)));
      const lean = (k.vary('lean') - 0.5) * 9;
      return { opacity: f < 0 ? 0 : 1, transform: [{ translateY: (p - 1) * k.u * 9 }, { rotate: `${lean + (1 - p) * -14}deg` }, { scale: 1.25 - 0.25 * p }] };
    },
    card: (k) => ({ borderRadius: k.u * 0.25, borderWidth: k.u * 0.7, borderColor: '#F4F0E6', boxShadow: `${k.u * 0.5}px ${k.u * 0.9}px ${k.u * 1.6}px rgba(0,0,0,0.5)`, transform: [{ rotate: `${(k.vary('card') - 0.5) * 7}deg` }] }),
    head: () => ({}),
  },
  flipboard: {
    spring: springConfig('captionPop'),
    enter(k, kind, f) {
      // Hinged at the top, it falls shut and ticks once past flat.
      const s = f < 0 ? 0 : spring({ frame: f, fps: k.fps, config: springConfig('captionPop') });
      return { opacity: f < 0 ? 0 : 1, tilt: [-92 * (1 - s), 0], tiltDepth: 1.6 };
    },
    card: (k) => ({ borderRadius: k.u * 0.6, backgroundColor: '#101114', boxShadow: `0 ${k.u * 0.5}px ${k.u * 1.4}px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.08)` }),
    head: () => ({ letterSpacing: 1 }),
  },
  velocity: {
    spring: springConfig('criticalUI'),
    enter(k, kind, f) {
      // From the side at speed: stretched and slanted until it stops.
      const side = k.vary('side') < 0.5 ? -1 : 1;
      const p = ease(f, 0, 7, Easing.out(Easing.poly(5)));
      return { opacity: ease(f, 0, 2), transform: [{ translateX: side * (1 - p) * k.u * 70 }, { skewX: `${side * 22 * (1 - p)}deg` }, { scaleX: 1.5 - 0.5 * p }], ...(p < 0.98 ? { filter: `blur(${(1 - p) * k.u * 1.2}px)` } : null) };
    },
    card: (k) => ({ borderRadius: k.u * 0.3, borderLeftWidth: k.u * 0.9, borderLeftColor: k.look.accent, transform: [{ skewX: '-8deg' }] }),
    head: () => ({ fontStyle: 'italic', fontStretch: '75%' }),
  },
  launch: {
    spring: springConfig('bouncy'),
    enter(k, kind, f) {
      // Up from below, small to large, past its place and back.
      const s = f < 0 ? 0 : spring({ frame: f, fps: k.fps, config: springConfig('bouncy') });
      return { opacity: ease(f, 0, 3), transform: [{ translateY: (1 - s) * k.u * 34 }, { scale: 0.35 + 0.65 * s }, { rotate: `${(k.vary('turn') - 0.5) * 10 * (1 - s)}deg` }] };
    },
    card: (k) => ({ borderRadius: k.u * 3.4 }),
    head: () => ({ fontWeight: 800 }),
  },
  tilt: {
    spring: springConfig('crispSettle'),
    enter(k, kind, f) {
      // Swings round from edge-on and rests there. (It kept a slow sway for as long as it was up; 5.1 gives it
      // that only when floating was asked for by name: `k.sway`.)
      const sw = k.sway ? 1 : 0;
      const s = f < 0 ? 0 : spring({ frame: f, fps: k.fps, config: springConfig('crispSettle') });
      const side = k.vary('side') < 0.5 ? -1 : 1;
      return { opacity: ease(f, 0, 5), tilt: [Math.sin(k.real / 31) * 2.2 * s * sw, side * 74 * (1 - s) + Math.sin(k.real / 23) * 3.2 * s * sw], transform: [{ translateX: side * (s - 1) * k.u * 8 }] };
    },
    card: (k) => ({ borderRadius: k.u * 2.4, backgroundColor: alpha(k.look.bg, 0.74), borderWidth: 1, borderColor: alpha(k.look.ink, 0.28), boxShadow: `0 ${k.u * 2}px ${k.u * 6}px rgba(0,0,0,0.5)` }),
    head: () => ({}),
  },
  mockup: {
    spring: springConfig('criticalUI'),
    enter(k, kind, f) {
      const s = f < 0 ? 0 : spring({ frame: f, fps: k.fps, config: springConfig('criticalUI') });
      return { opacity: ease(f, 0, 6), transform: [{ translateY: (1 - s) * k.u * 8 + (k.sway ? Math.sin(k.real / 19) * k.u * 0.5 : 0) }, { scale: 0.9 + 0.1 * s }] };
    },
    card: (k) => ({ borderRadius: k.u * 1.6, backgroundColor: alpha(k.look.bg, 0.94), borderWidth: 1, borderColor: alpha(k.look.ink, 0.16), boxShadow: `0 ${k.u * 2.4}px ${k.u * 7}px rgba(0,0,0,0.55)`, tilt: k.sway ? [5 + Math.sin(k.real / 27) * 1.5, -9 + Math.sin(k.real / 21) * 2.5] : [5, -9], chrome: true }),
    head: () => ({ letterSpacing: -0.3 }),
  },
};

/**
 * What the video's motion style adds to a card: its corners, edge and shadow, and how it sits (leaning, slanted,
 * turned in depth). Spread over the card's own style; `transform` is returned apart so a card that already
 * moves can add it to its own.
 */
export function cardLook(k) {
  const c = k.fx && k.fx.card ? k.fx.card(k) : null;
  if (!c) return { style: {}, transform: [], chrome: false };
  const { transform = [], chrome = false, ...style } = c;
  return { style, transform, chrome };
}
/**
 * How a card arrives, when the motion style has its own way (turning round in depth, falling shut like a tile,
 * flying in on the diagonal): the style of the box that carries the card. Null for the classic look, where each
 * card keeps the small spring it always had.
 */
export function cardIn(k, delay = 0) {
  return k.fx && k.fx.enter ? k.fx.enter(k, 'card', k.frame - delay) || null : null;
}
/** What it adds to a headline. */
export const headLook = (k) => (k.fx && k.fx.head ? k.fx.head(k) : {});
/** 0 to 1, eased in and out, over `frames` frames from `delay`: for strokes that draw themselves and bars that fill. */
export function draw(k, delay = 0, frames = 12) {
  return interpolate(k.frame - delay, [0, Math.max(1, frames)], [0, 1], { easing: Easing.inOut(Easing.cubic) });
}
/** 0 to 1 that starts fast and settles, for counters. */
export function settle(k, delay = 0, frames = 20) {
  return interpolate(k.frame - delay, [0, Math.max(1, frames)], [0, 1], { easing: Easing.out(Easing.poly(4)) });
}

// ---- numbers ---------------------------------------------------------------------------------------------
/** 1234567.5 with one decimal is "1,234,567.5". */
export function formatNumber(v, decimals = 0) {
  const d = lim(Math.round(num(decimals, 0)), 0, 4);
  const n = num(v, 0);
  const fixed = Math.abs(n).toFixed(d);
  const [whole, frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const zero = Number(fixed) === 0;
  return (n < 0 && !zero ? '-' : '') + grouped + (frac ? '.' + frac : '');
}
/** The number a counter shows on this frame: it runs from `from` to `value` and is exactly `value` at the end. */
/** 6.0: a counter counts on easeOutExpo for about 1.2 s and then holds its final value for at least 1.0 s. */
export const COUNTER = { curve: 'easeOutExpo', countSec: 1.2, minHoldSec: 1.0, minFrames: 12 };
/** How many frames a counter on screen for k.dur frames counts for, so it still holds 1 s before it leaves. */
export function countFrames(k, delay = 0) {
  const exit = exitFor(framesOf('emphasizedDecelerate', k.fps)).frames;
  return Math.round(Math.max(COUNTER.minFrames, Math.min(k.fps * COUNTER.countSec, k.dur - delay - k.fps * COUNTER.minHoldSec - exit)));
}
export function countUp(k, value, { delay = 0, frames = 20, from = 0, decimals = 0 } = {}) {
  const t = interpolate(k.frame - delay, [0, Math.max(1, frames)], [0, 1], { easing: curveOf(COUNTER.curve) });
  if (t >= 1) return value;
  const v = from + (value - from) * t;
  const step = Math.pow(10, -lim(decimals, 0, 4));
  return Math.round(v / step) * step;
}
