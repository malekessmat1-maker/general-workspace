// Editing styles. A style is not a filter: it decides how fast the cut is, how the captions look,
// which music fits, how busy the sound design is and which moves the camera makes.
// 4.4: thirty-six more in styles44.js (fifty-four in all), sorted into seven kinds of video, and signatureOf()
// below, which reads back the eleven parts of a style's editing signature.
import { CATEGORIES, CATEGORY_OF, GRADES_44, STYLES_44, kits44 } from './styles44.js';

export const GRADES = {
  none: { contrast: 1, saturation: 1, brightness: 1, warmth: 0, vignette: 0, grain: 0, letterbox: false },
  natural: { contrast: 1.04, saturation: 1.05, brightness: 1, warmth: 0.03, vignette: 0.12, grain: 0, letterbox: false },
  warm: { contrast: 1.05, saturation: 1.1, brightness: 1.01, warmth: 0.14, vignette: 0.2, grain: 0.03, letterbox: false },
  cool: { contrast: 1.06, saturation: 0.96, brightness: 1, warmth: -0.12, vignette: 0.22, grain: 0.02, letterbox: false },
  punchy: { contrast: 1.14, saturation: 1.24, brightness: 1.02, warmth: 0.04, vignette: 0.16, grain: 0, letterbox: false },
  film: { contrast: 1.08, saturation: 0.9, brightness: 0.99, warmth: 0.1, vignette: 0.38, grain: 0.09, letterbox: true },
  mono: { contrast: 1.12, saturation: 0, brightness: 1, warmth: 0, vignette: 0.3, grain: 0.1, letterbox: false },
  // 4.3, for the editing themes. `halation` is a warm glow round the highlights, `fade` lifts the blacks to a
  // matte grey, `scan` draws faint scan lines.
  archival: { contrast: 1.05, saturation: 0.84, brightness: 1, warmth: 0.07, vignette: 0.2, grain: 0.06, letterbox: false, fade: 0.05 },
  luxe: { contrast: 1.14, saturation: 0.76, brightness: 0.98, warmth: 0.05, vignette: 0.34, grain: 0.02, letterbox: false },
  crisp: { contrast: 1.07, saturation: 1.02, brightness: 1.01, warmth: -0.04, vignette: 0.08, grain: 0, letterbox: false },
  studio: { contrast: 1.06, saturation: 1.05, brightness: 1.01, warmth: 0.11, vignette: 0.24, grain: 0.02, letterbox: false },
  news: { contrast: 1.1, saturation: 1.04, brightness: 1.01, warmth: -0.07, vignette: 0.1, grain: 0, letterbox: false },
  analog: { contrast: 1.02, saturation: 0.8, brightness: 1.02, warmth: 0.18, vignette: 0.42, grain: 0.16, letterbox: false, halation: 0.22, fade: 0.07, scan: 0.06 },
  raw: { contrast: 1.01, saturation: 1.03, brightness: 1.01, warmth: 0.02, vignette: 0, grain: 0, letterbox: false },
  acid: { contrast: 1.2, saturation: 1.34, brightness: 1, warmth: -0.02, vignette: 0.12, grain: 0, letterbox: false },
  soft: { contrast: 0.94, saturation: 0.9, brightness: 1.03, warmth: 0.06, vignette: 0.06, grain: 0.02, letterbox: false, fade: 0.04 },
  // 4.4: teal-orange, noir, pastel, neon, golden hour, tape, bleach bypass, matte, clinical, cocoa, vivid, sepia,
  // terminal green, photocopy, halftone, chrome (styles44.js says what the new parameters do).
  ...GRADES_44,
};

export const STYLES = {
  clean: {
    name: 'Clean', blurb: 'Clear and modern. Works for most things.', group: 'everyday', tags: 'Pop captions · steady pace · natural grade',
    pace: 1, punch: 1.08, captions: 'pop', grade: 'natural',
    look: { ink: '#FFFFFF', accent: '#FFD400', bg: '#0C0D10', heading: 'Archivo', body: 'Inter', upper: false },
    music: ['corporate', 'lofi', 'acoustic', 'tech'], sound: 0.6, kit: 'default',
    cuts: ['cut', 'cut', 'fade'], broll: { t: ['fade', 'slide-left', 'zoom'], motion: ['push', 'pull', 'drift'] }, title: 'rise',
  },
  formal: {
    name: 'Formal', blurb: 'Measured and trustworthy: interviews, company updates, explainers.', group: 'brand', tags: 'Clean captions · serif titles · few sounds',
    pace: 1.3, punch: 1.06, captions: 'clean', grade: 'natural',
    look: { ink: '#FFFFFF', accent: '#8FB8FF', bg: '#0B1220', heading: 'Playfair Display', body: 'Inter', upper: false },
    music: ['corporate', 'docu', 'ambient'], sound: 0.3, kit: 'formal',
    cuts: ['cut', 'cut', 'fade', 'dip'], broll: { t: ['fade', 'cut'], motion: ['push', 'pull', 'drift'] }, title: 'fade',
  },
  funny: {
    name: 'Funny', blurb: 'Quick, loud captions, comic timing and sound gags.', group: 'short', tags: 'Loud captions · comic sounds · snap zooms',
    pace: 0.82, punch: 1.12, captions: 'pop', grade: 'punchy',
    look: { ink: '#FFFFFF', accent: '#FFE23F', bg: '#151019', heading: 'Anton', body: 'Outfit', upper: true },
    music: ['funny', 'upbeat', 'acoustic'], sound: 1, kit: 'funny',
    cuts: ['cut', 'cut', 'zoom', 'whip-left', 'slide-up'], broll: { t: ['zoom', 'whip-left', 'slide-up', 'whip-right'], motion: ['punch-in', 'punch', 'handheld'] }, title: 'slam',
  },
  cinematic: {
    name: 'Cinematic', blurb: 'Slow holds, film look, big low sound.', group: 'mood', tags: 'Long holds · film grade · deep hits',
    pace: 1.5, punch: 1.08, captions: 'clean', captionChunk: 4, grade: 'film',
    look: { ink: '#F4EFE6', accent: '#E8B86D', bg: '#07080A', heading: 'Playfair Display', body: 'DM Sans', upper: false },
    music: ['cinematic', 'ambient', 'docu'], sound: 0.55, kit: 'cinematic',
    cuts: ['cut', 'fade', 'dip', 'blur'], broll: { t: ['fade', 'blur', 'cut'], motion: ['push', 'pull', 'drift', 'pan-left', 'pan-right'] }, title: 'blur',
  },
  energy: {
    name: 'High energy', blurb: 'Fast cuts on the beat, whips and hits. Sport, launches, hype.', group: 'short', tags: 'Karaoke captions · whips & flashes · on the beat',
    pace: 0.7, punch: 1.12, captions: 'karaoke', captionChunk: 2, grade: 'punchy',
    look: { ink: '#FFFFFF', accent: '#38F2A8', bg: '#07090D', heading: 'Anton', body: 'Space Grotesk', upper: true },
    music: ['hype', 'upbeat', 'tech'], sound: 1, kit: 'energy',
    cuts: ['cut', 'cut', 'whip-left', 'whip-right', 'zoom', 'flash', 'glitch'], broll: { t: ['whip-left', 'whip-right', 'zoom', 'flash'], motion: ['punch-in', 'handheld', 'pan-left', 'pan-right', 'push'] }, title: 'slam',
  },
  documentary: {
    name: 'Documentary', blurb: 'Lets people speak. Gentle moves, honest sound.', group: 'long', tags: 'Block captions · warm grade · gentle moves',
    pace: 1.35, punch: 1.06, captions: 'block', grade: 'warm',
    look: { ink: '#FFFFFF', accent: '#F2C14E', bg: '#0D0C0A', heading: 'Fraunces', body: 'Inter', upper: false },
    music: ['docu', 'ambient', 'acoustic'], sound: 0.3, kit: 'formal',
    cuts: ['cut', 'cut', 'fade'], broll: { t: ['fade', 'cut'], motion: ['drift', 'push', 'pull'] }, title: 'fade',
  },

  // ---- 4.3: twelve editing themes ------------------------------------------------------------------------------
  // Each is a whole way of editing, not a colour: how fast it cuts and how much silence it keeps (pace, tight),
  // how its captions move (captions, captionPos, captionChunk, captionSize), its type (look), what its words sit on
  // (text), how much B-roll it asks for and how that is framed (brollRate in its preset, frames), its grade, its
  // transitions (cuts, broll.t), how busy and loud its sound is (sound, kit, sfxGain in its preset), the camera on
  // the speaker (aMotion) and which motion styles the seed may draw from (MOTION_FOR in engine/mstyle.js).
  essay: {
    name: 'Video Essay', blurb: 'Calm and authoritative: paper cards, archival grade, sans-serif lower thirds and charts.', group: 'long', tags: 'Paper cards · archival grade · 3–5 s shots',
    pace: 1.25, punch: 1.06, captions: 'clean', captionChunk: 4, grade: 'archival', text: 'paper',
    look: { ink: '#FFFFFF', accent: '#F2C14E', bg: '#15130F', heading: 'Plus Jakarta Sans', body: 'Plus Jakarta Sans', upper: false },
    brollRate: 'balanced', sfxGain: -3,
    music: ['docu', 'ambient', 'acoustic'], sound: 0.35, kit: 'essay', tight: [0.35, 0.5],
    cuts: ['cut', 'cut', 'wipe-left', 'fade'], broll: { t: ['wipe-left', 'fade', 'slide-up'], motion: ['push', 'pan-left', 'pan-right', 'drift'] }, title: 'pop',
    frames: ['card', 'full', 'card', 'full'],
  },
  creator: {
    name: 'Creator Pop', blurb: 'Retention first: a pattern interrupt every 1.5 to 2 seconds, word-box captions, B-roll cards and loud sounds.', group: 'short', tags: '1.5–2 s interrupts · word-box captions · loud SFX',
    pace: 0.62, punch: 1.14, captions: 'box', captionPos: 'lower', captionChunk: 2, grade: 'punchy', text: 'plain',
    look: { ink: '#FFFFFF', accent: '#FFE14D', bg: '#0A0A0C', heading: 'Montserrat', body: 'Inter', upper: true },
    brollRate: 'max', sfxGain: 2,
    music: ['hype', 'upbeat', 'tech'], sound: 1, kit: 'creator', tight: [0.12, 0.18], snappy: true, lively: true,
    cuts: ['cut', 'cut', 'zoom', 'snap', 'whip-left', 'whip-right'], broll: { t: ['snap', 'zoom', 'whip-left', 'slide-blur'], motion: ['punch-in', 'push', 'handheld'] }, title: 'slam',
    frames: ['card', 'glass', 'full', 'tilt'], framesVideo: true,
  },
  ugc: {
    name: 'UGC Raw', blurb: 'Feels filmed, not produced: app-style text, a handheld feel, natural colour and jump cuts.', group: 'short', tags: 'App-style text · handheld feel · natural colour',
    pace: 1.05, punch: 1.04, captions: 'native', captionPos: 'lower', captionChunk: 4, grade: 'raw', text: 'native',
    look: { ink: '#FFFFFF', accent: '#FF7A45', bg: '#111111', heading: 'Poppins', body: 'Poppins', upper: false },
    brollRate: 'light', sfxGain: -2,
    music: ['acoustic', 'lofi'], sound: 0.35, kit: 'ugc', tight: [0.16, 0.22], aMotion: 'handheld',
    cuts: ['cut', 'cut', 'cut'], broll: { t: ['cut', 'cut', 'slide-up'], motion: ['handheld', 'handheld', 'push'] }, title: 'pop',
    frames: ['full', 'full', 'blurfill'],
  },
  luxury: {
    name: 'Luxury Editorial', blurb: 'Quiet and expensive: a fine serif with a thin sans, slow pushes, gold on near-black, frosted plates.', group: 'brand', tags: 'Serif & thin sans · slow pushes · gold accent',
    pace: 1.6, punch: 1.04, captions: 'serif', captionChunk: 4, captionSize: 0.95, grade: 'luxe', text: 'editorial',
    look: { ink: '#F5F1EA', accent: '#C9A55A', bg: '#0A0A0A', heading: 'Cormorant Garamond', body: 'Manrope', upper: false },
    brollRate: 'balanced', sfxGain: -5,
    music: ['cinematic', 'ambient'], sound: 0.25, kit: 'luxury', tight: [0.6, 0.9], paceRange: { tall: [2.5, 5], wide: [4, 9] },
    cuts: ['fade', 'cut', 'blur', 'dip'], broll: { t: ['fade', 'blur'], motion: ['push', 'pull', 'drift'] }, title: 'blur',
    frames: ['full', 'glass', 'full'], framesVideo: true,
  },
  keynote: {
    name: 'SaaS Keynote', blurb: 'A product launch: frosted bento cards, crisp kinetic type, floating UI frames and slide-blur moves.', group: 'brand', tags: 'Glass cards · UI frames · slide-blur moves',
    pace: 0.95, punch: 1.06, captions: 'clean', captionChunk: 3, grade: 'crisp', text: 'glass',
    look: { ink: '#FFFFFF', accent: '#7C8CFF', bg: '#0B0D14', heading: 'Sora', body: 'Manrope', upper: false },
    brollRate: 'balanced', sfxGain: -1,
    music: ['tech', 'corporate'], sound: 0.55, kit: 'keynote', tight: [0.25, 0.35],
    cuts: ['cut', 'slide-blur', 'zoom-blur', 'fade'], broll: { t: ['slide-blur', 'zoom-blur', 'slide-left'], motion: ['push', 'float', 'tilt'] }, title: 'rise',
    frames: ['glass', 'tilt', 'card'], framesVideo: true,
  },
  podcast: {
    name: 'Podcast Clips', blurb: 'The speaker stays centred in a warm studio grade, with punchy bouncing captions mid-screen.', group: 'short', tags: 'Mid-screen bounce captions · warm grade · speaker stays',
    pace: 1.35, punch: 1.05, captions: 'bounce', captionPos: 'center', captionChunk: 3, captionSize: 1.05, grade: 'studio', text: 'glass',
    look: { ink: '#FFFFFF', accent: '#FF9F43', bg: '#120E0B', heading: 'Archivo Black', body: 'DM Sans', upper: true },
    brollRate: 'light', sfxGain: -1,
    music: ['lofi', 'ambient'], sound: 0.45, kit: 'podcast', tight: [0.3, 0.45],
    cuts: ['cut', 'cut', 'zoom'], broll: { t: ['fade', 'zoom'], motion: ['push', 'drift'] }, title: 'pop',
    frames: ['card', 'card', 'blurfill'], framesVideo: true,
  },
  pov: {
    name: 'POV Story', blurb: 'Immersive and emotional: the setup line at the top, full-frame footage, glowing captions, little else.', group: 'short', tags: 'Top-line setup · full-frame footage · glow captions',
    pace: 1.2, punch: 1.04, captions: 'glow', captionChunk: 3, grade: 'film', text: 'minimal', titlePos: 'top',
    look: { ink: '#FFFFFF', accent: '#9FD8FF', bg: '#08090B', heading: 'Inter', body: 'Inter', upper: false },
    brollRate: 'light', sfxGain: -2,
    music: ['cinematic', 'acoustic', 'ambient'], sound: 0.4, kit: 'pov', tight: [0.3, 0.45],
    cuts: ['cut', 'fade', 'cut'], broll: { t: ['fade', 'cut'], motion: ['handheld', 'push'] }, title: 'fade',
    frames: ['full'],
  },
  newsroom: {
    name: 'Newsroom Alert', blurb: 'Breaking-news authority: condensed banner headlines, snap cuts and hard data callouts.', group: 'long', tags: 'Condensed banners · snap cuts · data callouts',
    pace: 0.85, punch: 1.1, captions: 'condensed', captionChunk: 3, grade: 'news', text: 'banner', statMode: 'card',
    look: { ink: '#FFFFFF', accent: '#E5262E', bg: '#0A0C10', heading: 'Bebas Neue', body: 'Inter', upper: true },
    brollRate: 'rich', sfxGain: 0,
    music: ['tech', 'hype'], sound: 0.8, kit: 'news', tight: [0.18, 0.25], snappy: true,
    cuts: ['cut', 'flash', 'wipe-left', 'shutter'], broll: { t: ['wipe-left', 'shutter', 'flash'], motion: ['push', 'pan-left', 'pan-right'] }, title: 'rise',
    frames: ['full', 'compare', 'card'],
  },
  retro: {
    name: 'Retro Film', blurb: 'Nineties film: grain, halation and a warm fade, typed captions, vintage serif, tape-stop cuts.', group: 'mood', tags: 'Grain & halation · typed captions · tape-stop cuts',
    pace: 1.15, punch: 1.06, captions: 'typewriter', captionChunk: 3, captionSize: 1.15, grade: 'analog', text: 'mono',
    look: { ink: '#F4E9D8', accent: '#E8A33D', bg: '#120E09', heading: 'Instrument Serif', body: 'Space Mono', upper: false },
    brollRate: 'balanced', sfxGain: -1,
    music: ['lofi', 'acoustic'], sound: 0.5, kit: 'retro', tight: [0.3, 0.45],
    cuts: ['cut', 'tape-stop', 'light-leak', 'dip'], broll: { t: ['light-leak', 'fade', 'tape-stop'], motion: ['drift', 'handheld', 'push'] }, title: 'fade',
    frames: ['full', 'card', 'full'],
  },
  explainer: {
    name: 'Faceless Explainer', blurb: 'Dense and clear: B-roll every few seconds, animated numbers and comparisons, no dead air.', group: 'long', tags: 'B-roll every 3–4 s · animated stats · no dead air',
    pace: 0.8, punch: 1.08, captions: 'karaoke', captionChunk: 3, grade: 'crisp', text: 'plate', statMode: 'ring',
    look: { ink: '#FFFFFF', accent: '#22D3A6', bg: '#06100D', heading: 'Outfit', body: 'Inter', upper: false },
    brollRate: 'max', sfxGain: 0,
    music: ['tech', 'corporate', 'upbeat'], sound: 0.7, kit: 'explainer', tight: [0.1, 0.15],
    cuts: ['cut', 'cut', 'slide-left', 'zoom', 'wipe-left'], broll: { t: ['slide-left', 'zoom', 'cut'], motion: ['push', 'pan-left', 'pan-right', 'pull'] }, title: 'rise',
    frames: ['full', 'full', 'compare', 'card'],
  },
  acid: {
    name: 'Acid Pop', blurb: 'Loud and graphic: oversized display type, inverted pills, acid green, whip, spin and glitch cuts.', group: 'short', tags: 'Oversized type · inverted pills · whip & glitch',
    pace: 0.66, punch: 1.15, captions: 'block', captionPos: 'lower', captionChunk: 2, grade: 'acid', text: 'pill', back: true,
    look: { ink: '#FFFFFF', accent: '#C6FF3D', bg: '#0B0B0F', heading: 'Unbounded', body: 'Rubik', upper: true },
    brollRate: 'rich', sfxGain: 2,
    music: ['hype', 'tech'], sound: 1, kit: 'acid', tight: [0.12, 0.18], snappy: true, lively: true,
    cuts: ['cut', 'glitch', 'whip-left', 'whip-right', 'spin', 'snap'], broll: { t: ['glitch', 'whip-left', 'spin'], motion: ['punch-in', 'handheld', 'pan-left'] }, title: 'slam',
    frames: ['tilt', 'card', 'full'], framesVideo: true,
  },
  calm: {
    name: 'Calm Minimal', blurb: 'Room to breathe: generous negative space, translucent captions, soft fades and an ambient bed.', group: 'mood', tags: 'Negative space · glass-pill captions · soft fades',
    pace: 1.5, punch: 1.03, captions: 'pill', captionChunk: 4, captionSize: 0.9, grade: 'soft', text: 'minimal',
    look: { ink: '#FFFFFF', accent: '#BFD8D2', bg: '#0F1112', heading: 'Manrope', body: 'Manrope', upper: false },
    brollRate: 'light', sfxGain: -6,
    music: ['ambient', 'lofi'], sound: 0.15, kit: 'calm', tight: [0.5, 0.8], paceRange: { tall: [3, 6], wide: [4, 8] },
    cuts: ['fade', 'fade', 'cut', 'blur'], broll: { t: ['fade', 'blur'], motion: ['drift', 'push', 'pull'] }, title: 'fade',
    frames: ['glass', 'full'], framesVideo: true,
  },
};

/** The groups the theme picker shows, in order. */
// 4.4: the thirty-six new styles, and every style sorted into one of the seven kinds of video of the picker.
Object.assign(STYLES, STYLES_44);
for (const [id, g] of Object.entries(CATEGORY_OF)) if (STYLES[id]) STYLES[id].group = g;
export const STYLE_GROUPS = CATEGORIES;
export const groupLabel = (id) => (CATEGORIES.find((c) => c.id === id) || { label: '' }).label;
/** The editing styles there were before 4.3; the rest are the 4.3 themes. */
export const FIRST_STYLES = ['clean', 'formal', 'funny', 'cinematic', 'energy', 'documentary'];

export const STYLE_IDS = Object.keys(STYLES);
export const styleOf = (id) => STYLES[id] || STYLES.clean;

/**
 * How long the picture may stay the same before it should change, in seconds: [soonest, latest].
 * Vertical short-form wants a change every 1.5 to 3.5 s, landscape every 2 to 4 s; the style stretches or
 * tightens that. (Until 3.1 landscape was left alone for 4 to 8 s, which read as a still frame.)
 */
export function paceFor(styleId, width, height) {
  const st = styleOf(styleId);
  const wide = width > height * 1.2;
  if (styleId === 'cinematic') return wide ? [5, 15] : [2.5, 6];
  if (st.paceRange) return wide ? st.paceRange.wide : st.paceRange.tall;
  const base = wide ? [2, 4] : [1.5, 3.5];
  return [Math.round(base[0] * st.pace * 10) / 10, Math.round(base[1] * st.pace * 10) / 10];
}

/** Default length of a transition, in seconds. */
export const TRANSITION_SECONDS = { fade: 0.4, dip: 0.5, flash: 0.2, 'slide-left': 0.3, 'slide-right': 0.3, 'slide-up': 0.3, 'slide-down': 0.3, zoom: 0.28, 'whip-left': 0.4, 'whip-right': 0.4, blur: 0.35, glitch: 0.25, 'wipe-left': 0.35, 'wipe-right': 0.35, iris: 0.45,
  // 4.3
  'zoom-blur': 0.32, 'slide-blur': 0.34, 'light-leak': 0.55, 'tape-stop': 0.42, shutter: 0.3, spin: 0.32, snap: 0.14,
  // 4.4
  smash: 0.12, slice: 0.3, burn: 0.6, page: 0.45,
  // 6.0: the spec's timings: a morph cut 10 to 20 frames, a paper tear 15 to 30, a crash zoom on easeInOutExpo
  // (333 to 500 ms).
  'camera-blur': 0.35, 'zoom-through': 0.4, 'luma-fade': 0.5, 'mask-wipe': 0.45, morph: 0.5, 'paper-tear': 0.6 };

// Which sounds go with which moment. Each list is rotated through so the same one is not heard twice running.
const BASE = {
  whip: ['whoosh', 'whoosh-fast', 'whip', 'whip-whoosh', 'swish'], slide: ['swish', 'swipe', 'slide-in'], zoom: ['whoosh-fast', 'zoom-in', 'whoosh'], flash: ['camera', 'hit', 'cut-snap'],
  glitch: ['glitch', 'static', 'warp'], blur: ['whoosh-deep', 'air-rise', 'light-leak'], wipe: ['swipe', 'swish', 'page-turn'], iris: ['whoosh', 'zoom-out'],
  broll: ['swish', 'swipe', 'whoosh-fast', 'whip'], title: ['thump', 'whoosh-deep', 'sub-hit'], slam: ['hit', 'punch', 'slam', 'stomp'], pop: ['pop', 'pop-in', 'bubble-pop', 'pop-soft', 'bubble', 'notify', 'blip'],
  stat: ['ding', 'success', 'coin'], list: ['tick', 'pop-soft', 'tap', 'ui-tap'], sticker: ['pop', 'pop-soft', 'bubble'], end: ['chime', 'success', 'ui-done'], chapter: ['whoosh-deep', 'thump', 'sub-swoosh'],
  callout: ['blip', 'pop-soft', 'ui-select'], strap: ['swipe', 'swish', 'slide-in'], quote: ['air-rise', 'light-leak'], punch: ['thump', 'drop-thud'], rise: ['riser-dramatic', 'riser', 'air-rise', 'reverse-cymbal', 'riser-short'], land: ['deep-boom', 'sub-drop', 'bass-drop', 'sub-hit', 'impact-deep', 'hit'],
  // Since 3.2 the pass asks for these by what happens on screen: a number lands (ding), a point of a list arrives (click).
  ding: ['ding', 'coin', 'success', 'notify'], click: ['tick', 'pop-soft', 'tap', 'ui-tap'],
  // Since 4.0, what is said picks the sound too (src/edit/soundwords.js): a price is the till, a sale the gavel.
  money: ['ka-ching', 'coin-drop', 'buy-chime', 'coins', 'cash'], sold: ['sold', 'gavel'], drop: ['price-drop', 'slide-down'], up: ['price-up', 'level-up'],
  // 4.3: the sounds of the new transitions.
  leak: ['light-leak', 'shimmer-sweep', 'air-rise'], tape: ['tape-stop', 'tape-wow', 'tape-rewind'], shutter: ['shutter', 'camera', 'film-click'], snap: ['cut-snap', 'whoosh-hit', 'pshew'],
  // 4.4: the sounds of the new transitions.
  smash: ['hit', 'whoosh-hit', 'cut-snap'], slice: ['glitch-zap', 'glitch', 'cut-snap'], burn: ['light-leak', 'whoosh-deep', 'air-rise'], page: ['page-turn', 'paper-slide', 'swish'],
};
// 5.0.1: the studio pack (audio/synth-studio.js) is in every kit, for the moments it was made for: where a kit
// has sounds for one of these, the studio ones are added to its choice; a kit that left one empty on purpose
// (a formal video has no "punch") keeps it empty.
const STUDIO = { broll: ['air-whoosh'], whip: ['air-whoosh'], slide: ['card-slide'], blur: ['air-whoosh'], page: ['page-slide'], strap: ['card-slide'], chapter: ['sub-whoosh'], title: ['bass-thump'], pop: ['warm-pop', 'warm-bubble'],
  sticker: ['warm-pop'], list: ['crisp-tick'], click: ['crisp-tick', 'soft-click'], callout: ['soft-click'], ding: ['glass-chime', 'ping'], stat: ['ping'], rise: ['riser-1s', 'riser-2s'], land: ['bass-thump', 'reveal-hit'], end: ['glass-chime', 'reveal-hit'], shutter: ['shutter-soft'] };
const withStudio = (kit) => Object.fromEntries(Object.entries(kit).map(([k, list]) => [k, Array.isArray(list) && list.length && STUDIO[k] ? [...list, ...STUDIO[k].filter((id) => !list.includes(id))] : list]));
const KITS_BEFORE_STUDIO = {
  default: BASE,
  formal: { ...BASE, money: ['buy-chime'], sold: [], drop: [], up: [], whip: ['swish'], zoom: ['swish'], flash: [], glitch: [], broll: ['swish', 'swipe'], slam: ['thump'], pop: ['pop-soft', 'bubble'], sticker: ['pop-soft'], punch: [], strap: [], callout: [], rise: ['air-rise'], land: ['thump', 'sub-hit'], ding: ['ding', 'notify'], click: ['tick', 'tap'] },
  funny: { ...BASE, money: ['ka-ching', 'jackpot', 'coins', 'coin-drop'], sticker: ['boing', 'pop', 'honk', 'squeak', 'spring'], pop: ['pop', 'boing', 'blip', 'cork-pop'], slam: ['punch', 'hit', 'bonk', 'slam'], punch: ['punch', 'thump', 'bonk'], end: ['tada', 'success', 'ta-da-small'], stat: ['ding', 'cash', 'coin'], rise: ['slide-up', 'drumroll', 'riser', 'whistle-up'], land: ['rimshot', 'hit', 'big-boom'], ding: ['ding', 'cash', 'coin'], click: ['pop', 'blip', 'tap', 'cork-pop'] },
  cinematic: { ...BASE, whip: ['whoosh-deep'], zoom: ['whoosh-deep'], flash: ['camera'], broll: ['air-rise', 'whoosh-deep'], title: ['boom', 'thud-big', 'impact-deep'], slam: ['thud-big', 'boom', 'braam'], chapter: ['downlifter', 'whoosh-deep', 'sub-swoosh'], pop: ['pop-soft'], punch: [], rise: ['riser-long', 'tension', 'reverse-cymbal', 'swell'], land: ['boom', 'thud-big', 'impact-deep'], end: ['chime', 'bell-low'], ding: ['chime', 'ding', 'bell-low'], click: ['tick', 'tap'] },
  energy: { ...BASE, broll: ['whoosh-fast', 'whip-whoosh', 'swish', 'whoosh'], slam: ['hit', 'slam', 'punch'], punch: ['thump', 'punch'], rise: ['riser-dramatic', 'riser', 'reverse-cymbal'], land: ['deep-boom', 'hit', 'boom', 'sub-drop'], flash: ['shutter', 'camera', 'hit'] },
  // ---- 4.3: a kit for each theme ----
  essay: { ...BASE, whip: ['paper-slide', 'swish'], slide: ['paper-slide', 'page-turn'], wipe: ['page-turn', 'paper-slide'], zoom: ['swish'], flash: [], glitch: [], broll: ['paper-slide', 'page-turn', 'swish'], pop: ['paper-snap', 'pop-soft'], sticker: ['paper-snap'], slam: ['thump', 'knock'], title: ['paper-snap', 'thump'], stat: ['ding', 'typing'], list: ['paper-snap', 'tick'], click: ['paper-snap', 'tick'], callout: ['paper-snap'], rise: ['air-rise', 'swell'], land: ['thump', 'sub-hit'], end: ['chime', 'bell-low'], money: ['coin', 'buy-chime'], ding: ['ding', 'chime'] },
  creator: { ...BASE, whip: ['whip-whoosh', 'whoosh-fast', 'pshew', 'whip'], broll: ['swipe-ui', 'whoosh-fast', 'pshew', 'whip-whoosh'], pop: ['pop-in', 'bubble-pop', 'pop', 'blip'], slam: ['whoosh-hit', 'hit', 'slam', 'punch'], title: ['whoosh-hit', 'sub-hit', 'thump'], rise: ['riser-dramatic', 'riser-short', 'stutter-rise'], land: ['deep-boom', 'sub-drop', 'bass-drop'], ding: ['ding-bright', 'ding', 'coin'], click: ['pop-in', 'tap', 'blip'], snap: ['cut-snap', 'pshew', 'whoosh-hit'] },
  ugc: { ...BASE, whip: ['swish'], slide: ['swipe', 'swipe-ui'], zoom: ['swish'], flash: ['shutter', 'camera'], glitch: [], broll: ['swipe-ui', 'swish'], pop: ['pop-soft', 'tap', 'bubble'], slam: ['tap', 'knock'], title: ['pop-soft', 'tap'], punch: [], rise: ['riser-short'], land: ['thump'], stat: ['ding', 'notify'], ding: ['notify', 'ding'], click: ['tap', 'ui-tap', 'pop-soft'], end: ['ui-done', 'success'] },
  luxury: { ...BASE, whip: ['whoosh-soft', 'whoosh-deep'], slide: ['whoosh-soft'], zoom: ['whoosh-soft'], flash: [], glitch: [], blur: ['whoosh-soft', 'air-rise', 'shimmer-sweep'], broll: ['whoosh-soft', 'air-rise'], pop: ['glass-tap', 'pop-glass'], sticker: ['glass-tap'], slam: ['sub-hit', 'thud-big'], title: ['shimmer-sweep', 'sub-hit'], punch: [], rise: ['soft-swell', 'swell', 'riser-long'], land: ['sub-hit', 'impact-deep'], ding: ['glass-tap', 'bell-low', 'chime'], click: ['glass-tap', 'tick'], end: ['bell-low', 'chime'], money: ['buy-chime', 'glass-tap'], stat: ['glass-tap', 'chime'] },
  keynote: { ...BASE, whip: ['swipe-ui', 'whoosh-soft'], slide: ['swipe-ui', 'slide-in'], zoom: ['zoom-in', 'whoosh-soft'], blur: ['whoosh-soft', 'air-rise'], broll: ['swipe-ui', 'slide-in', 'whoosh-soft'], pop: ['pop-glass', 'ui-on', 'pop-soft'], slam: ['sub-hit', 'thump'], title: ['pop-glass', 'sub-hit'], stat: ['ui-done', 'glass-tap', 'ding'], list: ['ui-tap', 'pop-glass'], click: ['ui-tap', 'glass-tap', 'ui-click'], callout: ['ui-select', 'pop-glass'], rise: ['riser-tonal', 'air-rise'], land: ['sub-hit', 'impact-deep'], end: ['ui-done', 'success', 'chime'], ding: ['glass-tap', 'ui-done'] },
  podcast: { ...BASE, whip: ['swish', 'whoosh'], broll: ['swish', 'whoosh-soft'], pop: ['pop', 'pop-soft', 'bubble-pop'], slam: ['thump', 'punch'], title: ['thump', 'pop'], rise: ['riser-short', 'air-rise'], land: ['thump', 'sub-hit'], ding: ['ding', 'notify'], click: ['tap', 'pop-soft'], end: ['chime', 'success'] },
  pov: { ...BASE, whip: ['whoosh-soft', 'whoosh-deep'], slide: ['whoosh-soft'], zoom: ['whoosh-deep'], flash: ['camera'], glitch: [], broll: ['whoosh-soft', 'air-rise'], pop: ['pop-soft'], slam: ['heart-thump', 'thump'], title: ['air-rise', 'whoosh-soft'], punch: [], rise: ['tension', 'swell', 'riser-long'], land: ['heart-thump', 'sub-hit', 'impact-deep'], ding: ['chime'], click: ['tick'], end: ['bell-low', 'chime'] },
  news: { ...BASE, whip: ['cut-snap', 'whoosh-fast'], slide: ['swipe', 'cut-snap'], wipe: ['cut-snap', 'swipe'], zoom: ['whoosh-fast'], flash: ['camera', 'shutter', 'cut-snap'], broll: ['cut-snap', 'whoosh-fast', 'swipe'], pop: ['ticker-tick', 'blip'], slam: ['news-sting', 'hit'], title: ['news-sting', 'sub-hit', 'hit'], stat: ['ticker-tick', 'beep-double', 'ding'], list: ['ticker-tick', 'tick'], click: ['tick', 'ticker-tick'], callout: ['beep', 'blip'], rise: ['tension', 'riser-short'], land: ['news-sting', 'hit', 'impact-deep'], end: ['news-sting', 'success'], ding: ['beep-double', 'ding'], shutter: ['shutter', 'camera', 'cut-snap'] },
  retro: { ...BASE, whip: ['tape-wow', 'whoosh'], slide: ['film-click', 'swish'], zoom: ['tape-rewind', 'whoosh'], flash: ['film-click', 'camera'], glitch: ['static', 'tape-wow'], blur: ['light-leak', 'tape-wow'], broll: ['film-click', 'swish', 'light-leak'], pop: ['film-click', 'pop-soft'], slam: ['knock', 'thump'], title: ['film-click', 'thump'], stat: ['typing', 'ding'], list: ['typing', 'tick'], click: ['film-click', 'tick', 'typing'], callout: ['film-click'], rise: ['tape-rewind', 'riser-short'], land: ['thump', 'drop-thud'], end: ['music-box', 'chime'], ding: ['ding', 'music-box'] },
  explainer: { ...BASE, whip: ['whoosh-fast', 'swish'], slide: ['swipe', 'swish'], zoom: ['zoom-in', 'whoosh-fast'], broll: ['whoosh-fast', 'swish', 'swipe'], pop: ['pop', 'blip', 'pop-soft'], slam: ['sub-hit', 'thump'], title: ['whoosh-hit', 'sub-hit'], stat: ['ding', 'coin', 'success'], list: ['tick', 'tap', 'blip'], click: ['tick', 'tap'], callout: ['blip', 'ui-select'], rise: ['riser', 'riser-short'], land: ['sub-hit', 'deep-boom'], ding: ['ding', 'coin', 'ding-bright'], money: ['ka-ching', 'coins', 'cash'] },
  acid: { ...BASE, whip: ['whip-whoosh', 'pshew', 'whip'], zoom: ['whoosh-fast', 'warp'], flash: ['shutter', 'hit-acid'], glitch: ['glitch-zap', 'glitch', 'warp'], broll: ['glitch-zap', 'whip-whoosh', 'pshew'], pop: ['pop-in', 'bubble-pop', 'blip'], slam: ['hit-acid', 'stomp', 'slam'], title: ['hit-acid', 'whoosh-hit'], punch: ['hit-acid', 'punch'], rise: ['stutter-rise', 'riser-dramatic'], land: ['hit-acid', 'bass-drop', 'sub-drop'], ding: ['ding-bright', 'blip'], click: ['blip', 'pop-in'], snap: ['cut-snap', 'glitch-zap', 'pshew'] },
  calm: { ...BASE, whip: ['whoosh-soft'], slide: ['whoosh-soft'], zoom: ['whoosh-soft'], flash: [], glitch: [], blur: ['whoosh-soft', 'air-rise'], wipe: ['whoosh-soft'], iris: ['whoosh-soft'], broll: ['whoosh-soft'], pop: ['pop-soft'], sticker: ['pop-soft'], slam: ['sub-hit'], title: ['soft-swell', 'air-rise'], punch: [], strap: [], callout: [], rise: ['soft-swell', 'swell'], land: ['sub-hit'], ding: ['glass-tap', 'chime'], click: ['tick'], end: ['bell-low', 'chime'], money: ['buy-chime'], sold: [], drop: [], up: [] },
  // ---- 4.4: a kit for each new style (styles44.js) ----
  ...kits44(BASE),
};
export const SOUND_KITS = Object.fromEntries(Object.entries(KITS_BEFORE_STUDIO).map(([id, kit]) => [id, withStudio(kit)]));

/**
 * How loud an effect placed by rule is: the level its peak is brought to in the mix, in dBFS, by what it is for.
 * Until 4.0 everything sat between -16 and -20, which was felt more than heard and often not heard at all on a
 * phone. Now a whoosh peaks around -11, a pop or a ding around -9 and the hit that lands a reveal at -6: plainly
 * audible beside a voice mixed to -14 LUFS, and still under it. The mix's limiter keeps the whole below its
 * ceiling whatever is added, and the person's "Sound effects" slider moves all of them together.
 */
export const SFX_LEVEL = { cut: -11, pop: -9, click: -10, ding: -9, rise: -11, land: -6, end: -9, money: -8, sold: -7 };
/** For a formal video: the same sounds, five steps back. */
export const SFX_LEVEL_QUIET = { cut: -16, pop: -15, click: -15, ding: -14, rise: -16, land: -12, end: -14, money: -14, sold: -13 };
/** The same for an effect a person or an AI chose by name, by the group it belongs to. */
export const SFX_GROUP_LEVEL = { Studio: -10, Transitions: -11, 'Build-ups': -11, Impacts: -6, 'Clicks and pops': -9, Bells: -9, Tech: -10, Comedy: -8, Tension: -11, Interface: -10, Money: -8, Viral: -7, Ambience: -22 };
/** How far the "Sound effects" slider goes either way, in dB. */
export const SFX_TRIM = 12;
export const sfxLevel = (group) => (SFX_GROUP_LEVEL[group] != null ? SFX_GROUP_LEVEL[group] : -9);

/**
 * 5.0.1: where an effect sits in the mix is said against the dialogue, not as a peak. The voice is at -14 LUFS;
 * an effect is 12 to 16 dB under it, the kind deciding where (the hit that lands a reveal 12 under, a whoosh 14,
 * a tick 16), measured the way the ear hears a short sound (its loudest tenth of a second, audio/dsp.js).
 *   min, max   the range, in dB against the dialogue
 *   speech     how much further down it goes while someone is talking (never below `min`): the ducking
 *   bed        an ambience bed is a background, not an effect: this far under
 *   peak       and whatever its loudness, no effect's peak is above this many dBFS in the mix
 * Nothing takes an effect above `max`: not a style's own level, not the "Sound effects" slider, not the effect's
 * own gain. Those turn effects down as far as is wanted, and up to 12 dB under the voice and no further.
 * (Until 5.0.0 an effect was placed by its peak alone, between -11 and -6 dBFS: a bass hit landed as loud as the
 * voice it was under.)
 */
export const SFX_REL = { min: -16, max: -12, speech: -2, bed: -24, peak: -9 };
/**
 * How far under the dialogue an effect goes, in dB, before ducking and the person's trims. `lv` is the level the
 * editor's pass chose for what the sound is for (SFX_LEVEL, kept on the timeline as it always was: -16 to -6);
 * with none, the sound's own (`def.rel`, the studio pack) or its group's. The old scale is laid over the new
 * range: -6 is 12 under, -11 is 14 under, -16 is 16 under.
 */
export function sfxRel(lv, def = null) {
  if (def && def.group === 'Ambience') return SFX_REL.bed;
  const fit = (v) => Math.max(SFX_REL.min, Math.min(SFX_REL.max, v));
  if (lv == null || lv === '' || !isFinite(Number(lv))) {
    if (def && typeof def.rel === 'number') return fit(def.rel);
    lv = sfxLevel(def && def.group);
  }
  return fit(Math.round((-16 + (Number(lv) + 16) * 0.4) * 10) / 10);
}

// ---- 4.4: the editing signature -------------------------------------------------------------------------
/** The eleven parts of an editing signature, in the order the picker and the tests name them. */
export const SIGNATURE_PARTS = ['cuts', 'camera', 'captionLayout', 'captionMotion', 'fonts', 'plate', 'brollDensity', 'brollFraming', 'transitions', 'grade', 'sound'];
export const SIGNATURE_LABELS = {
  cuts: 'Shot rhythm', camera: 'Camera', captionLayout: 'Caption layout', captionMotion: 'Caption motion', fonts: 'Fonts', plate: 'Graphic plate',
  brollDensity: 'B-roll density', brollFraming: 'B-roll framing', transitions: 'Transitions', grade: 'Grade', sound: 'Sound kit',
};
// (5.0.1: named for what they do now. A camera decides where a style's few zooms land; none snaps, and a hand-held
// one holds steady. The ids are as they were, so a take, a saved style and a learned one still say the same thing.)
export const CAMERA_LABELS = { beat: 'Slow zooms on the beat', snap: 'Slow zooms on key words', 'snap-hold': 'Punch-in and hold', punch: 'Smooth punch-ins', drift: 'Slow drift', push: 'Slow push-in', handheld: 'Steady hand-held', static: 'Locked off' };
const SENTENCE_CAPS = new Set(['clean', 'pill', 'native', 'serif', 'typewriter', 'slide', 'fade', 'marker']);

/** How a style moves the camera on the speaker: its own `camera`, or what the styles before 4.4 do. */
export function cameraOf(id) {
  const st = styleOf(id);
  if (st.camera) return st.camera;
  if (st.aMotion === 'handheld') return 'handheld';
  const snappy = st.snappy != null ? !!st.snappy : id === 'funny' || id === 'energy';
  return snappy ? 'snap-hold' : 'punch';
}

/**
 * A style's editing signature: the eleven parts, each as a plain value two styles can be compared on. Read back
 * from what the editor's pass and the engine use, so two styles that differ here edit differently.
 */
export function signatureOf(id) {
  const st = styleOf(id);
  const L = st.look || {};
  const [a, b] = paceFor(id, 1080, 1920);
  const mode = st.captions || 'pop';
  const caps = st.captionCase || (SENTENCE_CAPS.has(mode) ? 'sentence' : 'upper');
  const uniq = (list) => [...new Set((list || []).filter(Boolean))].sort().join('+');
  return {
    cuts: `${a}-${b}s`,
    camera: cameraOf(id),
    captionLayout: `${st.captionSize || 1}x ${caps} ${st.captionChunk || 3}w ${st.captionPos || 'bottom'}`,
    captionMotion: mode,
    fonts: `${L.heading}/${L.body}`,
    plate: st.text || 'plain',
    brollDensity: st.brollRate || 'by setting',
    brollFraming: uniq(st.frames) || 'full',
    transitions: uniq([...(st.cuts || []), ...((st.broll && st.broll.t) || [])]),
    grade: st.grade || 'natural',
    sound: st.kit || 'default',
  };
}

/** In how many of the eleven parts two styles differ. */
export function signatureDistance(a, b) {
  const x = signatureOf(a), y = signatureOf(b);
  return SIGNATURE_PARTS.filter((k) => x[k] !== y[k]).length;
}

/** Names for the grades where the id is not one (4.4). */
export const GRADE_LABELS = { tealorange: 'Teal & orange', scope: 'Widescreen teal & orange', vhs: 'VHS tape', xerox: 'Photocopy', bleach: 'Bleach bypass', golden: 'Golden hour', cocoa: 'Cosy warm', terminal: 'Terminal green', halftone: 'Halftone', chrome: 'Chrome gloss', clinical: 'Clinical', archival: 'Archival', luxe: 'Luxe', news: 'Newsroom', analog: 'Analog film', raw: 'Raw phone' };
