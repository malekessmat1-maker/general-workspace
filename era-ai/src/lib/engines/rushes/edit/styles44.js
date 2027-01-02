// 4.4: thirty-six more editing styles, bringing the library to fifty-four. Each is a whole editing system with
// all eleven parts of an editing signature set on purpose (signatureOf() in styles.js reads them back):
//
//    1. shot rhythm      paceRange: how long a shot may last before the picture changes, tall and wide [s, s]
//    2. camera           camera: beat (zooms on the beat), snap (snap zooms on key words), snap-hold (snap
//                        punch-ins where a shot holds), punch (smooth punch-ins where it holds), drift (slow Ken
//                        Burns), push (slow push-in), handheld, static (locked off)
//    3. caption layout   captionSize, captionCase, captionChunk (most words on screen at once), captionPos
//    4. caption motion   captions: one of the 18 caption looks of engine/kit-base.js
//    5. type             look.heading + look.body, from the bundled fonts
//    6. plate            text: what titles, numbers, lists and straps sit on (16 surfaces)
//    7. B-roll density   brollRate: none (the speaker throughout) to cover (pictures most of the time)
//    8. B-roll framing   frames: full, card, glass, tilt, blurfill, split, compare, pip, react, print,
//                        panel, screen
//    9. transitions      cuts (between scenes) and broll.t (onto pictures)
//   10. grade            grade: one of GRADES
//   11. sound            kit (which sound goes with which moment), sound (how busy), sfxGain, music
//
// The names are plain descriptions; none is a brand, a channel or a person. What each was built from is in the
// README (4.4 section), with the sources.

/** The seven kinds of video the picker sorts all fifty-four styles into. */
export const CATEGORIES = [
  { id: 'viral', label: 'Viral & Social' }, { id: 'docs', label: 'Documentary & Essay' }, { id: 'business', label: 'Business & Tech' },
  { id: 'cinema', label: 'Cinema & Film' }, { id: 'lifestyle', label: 'Lifestyle & UGC' }, { id: 'graphic', label: 'Graphic & Retro' },
  { id: 'ads', label: 'Ads & Commerce' },
];

/** Where the eighteen styles of 4.2 and 4.3 sit among the seven kinds. */
export const CATEGORY_OF = {
  clean: 'lifestyle', formal: 'business', funny: 'viral', cinematic: 'cinema', energy: 'viral', documentary: 'docs',
  essay: 'docs', creator: 'viral', ugc: 'lifestyle', luxury: 'ads', keynote: 'business', podcast: 'viral', pov: 'viral',
  newsroom: 'docs', retro: 'graphic', explainer: 'business', acid: 'graphic', calm: 'lifestyle',
};

/**
 * The grades the new styles asked for. `tint` is split toning: [colour into the shadows, colour into the
 * highlights, amount]; `bleed` ghosts the picture sideways (tape); `dots` lays a halftone screen over it.
 */
export const GRADES_44 = {
  tealorange: { contrast: 1.1, saturation: 1.08, brightness: 1, warmth: 0, vignette: 0.24, grain: 0.02, letterbox: false, tint: ['#0E6E7A', '#FF9A4A', 0.3] },
  scope: { contrast: 1.12, saturation: 1.02, brightness: 0.99, warmth: 0, vignette: 0.34, grain: 0.04, letterbox: true, tint: ['#0B5F70', '#FFA35C', 0.32], halation: 0.1 },
  noir: { contrast: 1.26, saturation: 0.18, brightness: 0.96, warmth: -0.04, vignette: 0.5, grain: 0.1, letterbox: false },
  pastel: { contrast: 0.9, saturation: 0.86, brightness: 1.05, warmth: 0.05, vignette: 0.04, grain: 0, letterbox: false, fade: 0.08, tint: ['#E8A6B8', '#BFE7E0', 0.18] },
  neon: { contrast: 1.18, saturation: 1.38, brightness: 0.98, warmth: 0, vignette: 0.3, grain: 0.02, letterbox: false, tint: ['#5B12A8', '#18E5FF', 0.3] },
  golden: { contrast: 1.04, saturation: 1.12, brightness: 1.03, warmth: 0.24, vignette: 0.18, grain: 0.03, letterbox: false, halation: 0.16, tint: ['#7A3E12', '#FFD08A', 0.2] },
  vhs: { contrast: 0.96, saturation: 1.16, brightness: 1.02, warmth: 0.06, vignette: 0.3, grain: 0.18, letterbox: false, fade: 0.06, scan: 0.1, bleed: 0.006 },
  bleach: { contrast: 1.22, saturation: 0.55, brightness: 0.98, warmth: 0.02, vignette: 0.28, grain: 0.08, letterbox: false },
  matte: { contrast: 0.98, saturation: 0.92, brightness: 1.01, warmth: 0.04, vignette: 0.16, grain: 0.04, letterbox: false, fade: 0.1 },
  clinical: { contrast: 1.08, saturation: 0.94, brightness: 1.03, warmth: -0.1, vignette: 0.04, grain: 0, letterbox: false },
  cocoa: { contrast: 0.98, saturation: 0.94, brightness: 1.01, warmth: 0.2, vignette: 0.26, grain: 0.07, letterbox: false, fade: 0.05 },
  vivid: { contrast: 1.16, saturation: 1.42, brightness: 1.03, warmth: 0.02, vignette: 0.1, grain: 0, letterbox: false },
  sepia: { contrast: 1.04, saturation: 0.42, brightness: 1, warmth: 0.26, vignette: 0.36, grain: 0.12, letterbox: false, fade: 0.06 },
  terminal: { contrast: 1.14, saturation: 0.9, brightness: 0.97, warmth: -0.06, vignette: 0.3, grain: 0.03, letterbox: false, tint: ['#063A1E', '#5CFFA8', 0.26] },
  xerox: { contrast: 1.4, saturation: 0, brightness: 1.04, warmth: 0, vignette: 0.12, grain: 0.2, letterbox: false, fade: 0.04 },
  halftone: { contrast: 1.16, saturation: 1.2, brightness: 1.02, warmth: 0.02, vignette: 0.08, grain: 0, letterbox: false, dots: 0.14 },
  chrome: { contrast: 1.12, saturation: 1.2, brightness: 1.04, warmth: -0.08, vignette: 0.14, grain: 0, letterbox: false, halation: 0.12, tint: ['#3A1C8C', '#BFF4FF', 0.24] },
};

const S = (def) => def;

export const STYLES_44 = {
  // ---- Viral & Social -----------------------------------------------------------------------------------
  hypercut: S({
    name: 'Hyper-Cut Dopamine', group: 'viral', blurb: 'Overload on purpose: the picture changes every 0.7 to 1.4 seconds, captions slam in one word at a time, zooms land on the beat, glitch slices and hard hits.',
    tags: '0.7–1.4 s cuts · slam captions · glitch slices', paceRange: { tall: [0.7, 1.4], wide: [0.9, 1.8] }, camera: 'beat',
    captions: 'slam', captionChunk: 1, captionPos: 'center', captionSize: 1.15, text: 'plate', grade: 'vivid',
    look: { ink: '#FFFFFF', accent: '#FF3B5C', bg: '#060608', heading: 'Anton', body: 'Rubik', upper: true },
    brollRate: 'cover', frames: ['full', 'tilt', 'full', 'card'], framesVideo: true,
    cuts: ['smash', 'slice', 'zoom', 'whip-left', 'snap'], broll: { t: ['slice', 'smash', 'snap'], motion: ['punch-in', 'handheld', 'push'] }, title: 'slam',
    music: ['hype', 'tech'], sound: 1, kit: 'hypercut', sfxGain: 3, tight: [0.08, 0.12], snappy: true, lively: true, punch: 1.14, pace: 0.5,
  }),
  splitscreen: S({
    name: 'Split-Screen Retention', group: 'viral', blurb: 'Two things at once: the speaker in one half, something satisfying in the other, captions riding the seam between them, a cut every 1 to 2 seconds.',
    tags: 'Always split · seam captions · 1–2 s cuts', paceRange: { tall: [1, 2], wide: [1.4, 2.8] }, camera: 'snap-hold',
    captions: 'karaoke', captionChunk: 2, captionPos: 'center', captionSize: 1, text: 'banner', grade: 'punchy',
    look: { ink: '#FFFFFF', accent: '#7CFF4F', bg: '#0A0B0F', heading: 'Montserrat', body: 'Space Grotesk', upper: true },
    brollRate: 'cover', frames: ['split', 'split', 'split', 'compare'], framesVideo: true,
    cuts: ['cut', 'snap', 'zoom'], broll: { t: ['cut', 'snap'], motion: ['push', 'drift'] }, title: 'pop',
    music: ['upbeat', 'hype'], sound: 0.8, kit: 'splitscreen', sfxGain: 1, tight: [0.12, 0.18], snappy: true, punch: 1.12, pace: 0.65,
  }),
  reaction: S({
    name: 'Reaction PiP Studio', group: 'viral', blurb: 'What is being reacted to fills the frame while the person reacting sits in a rounded corner window; speech-bubble captions, snap zooms on the big moments.',
    tags: 'Reactor in the corner · speech bubbles · snap zooms', paceRange: { tall: [1.4, 3], wide: [1.8, 3.8] }, camera: 'snap',
    captions: 'bubble', captionChunk: 3, captionPos: 'upper', captionSize: 1, text: 'pill', grade: 'studio',
    look: { ink: '#FFFFFF', accent: '#FFD23F', bg: '#101014', heading: 'Outfit', body: 'DM Sans', upper: false },
    brollRate: 'rich', frames: ['react', 'react', 'full'], framesVideo: true,
    cuts: ['cut', 'zoom', 'snap'], broll: { t: ['cut', 'zoom'], motion: ['push', 'punch-in'] }, title: 'pop',
    music: ['funny', 'upbeat'], sound: 0.85, kit: 'reaction', sfxGain: 1, tight: [0.14, 0.2], punch: 1.12, pace: 0.9,
  }),
  voxpop: S({
    name: 'Street Vox-Pop', group: 'viral', blurb: 'Questions asked on the street: handheld, a hard cut from answer to answer, outlined captions, a taped name tag for each voice and the city left in the sound.',
    tags: 'Handheld · outline captions · answer-to-answer cuts', paceRange: { tall: [1.6, 3.4], wide: [2, 4] }, camera: 'handheld',
    captions: 'outline', captionChunk: 3, captionPos: 'bottom', captionSize: 1.05, text: 'tape', grade: 'matte',
    look: { ink: '#FFFFFF', accent: '#FF5A36', bg: '#0E0E10', heading: 'Bebas Neue', body: 'DM Sans', upper: true },
    brollRate: 'light', frames: ['full', 'print'],
    cuts: ['cut', 'cut', 'smash', 'whip-left'], broll: { t: ['cut', 'whip-right'], motion: ['handheld'] }, title: 'slam',
    music: ['upbeat', 'acoustic'], sound: 0.6, kit: 'voxpop', sfxGain: 0, tight: [0.1, 0.16], aMotion: 'handheld', punch: 1.08, pace: 1,
  }),
  countdown: S({
    name: 'Countdown & Challenge', group: 'viral', blurb: 'Suspense and progress: big numbers count the steps, a clock ticks under the build, a drum roll before the reveal and a buzzer or a hit after it, a punch-in on every result.',
    tags: 'Ticking builds · big numbers · reveal hits', paceRange: { tall: [1.2, 2.6], wide: [1.6, 3.2] }, camera: 'snap-hold',
    captions: 'pop', captionChunk: 2, captionPos: 'lower', captionSize: 1.1, text: 'plain', grade: 'acid',
    look: { ink: '#FFFFFF', accent: '#FFB800', bg: '#0B0A10', heading: 'Unbounded', body: 'Inter', upper: true },
    brollRate: 'balanced', frames: ['card', 'full', 'split'],
    cuts: ['cut', 'zoom', 'flash', 'snap'], broll: { t: ['zoom', 'flash'], motion: ['punch-in', 'push'] }, title: 'slam',
    music: ['hype', 'tech'], sound: 0.95, kit: 'countdown', sfxGain: 2, tight: [0.12, 0.18], snappy: true, punch: 1.12, pace: 0.75,
  }),
  storytime: S({
    name: 'Storytime Cliffhanger', group: 'viral', blurb: 'One person telling a story to camera: slow push-ins as it builds, captions that fade in softly, a hard stop and a record scratch on the twist, tension under the ending.',
    tags: 'Slow push-ins · soft captions · twist stops', paceRange: { tall: [2.2, 4.6], wide: [2.8, 5.4] }, camera: 'push',
    captions: 'fade', captionChunk: 4, captionPos: 'lower', captionSize: 0.95, text: 'minimal', grade: 'film',
    look: { ink: '#FFFFFF', accent: '#FF8FB1', bg: '#0D0B0E', heading: 'Syne', body: 'Inter', upper: false },
    brollRate: 'none', frames: ['full'],
    cuts: ['cut', 'dip', 'tape-stop'], broll: { t: ['fade'], motion: ['push', 'drift'] }, title: 'fade',
    music: ['ambient', 'cinematic'], sound: 0.45, kit: 'storytime', sfxGain: -1, tight: [0.2, 0.3], aMotion: 'push', punch: 1.06, pace: 1.4,
  }),

  // ---- Documentary & Essay ------------------------------------------------------------------------------
  dossier: S({
    name: 'Archival Dossier', group: 'docs', blurb: 'A case file opening up: typed captions, stamped labels, clippings and photographs pinned into frame, archival grain and slow drifts over every still.',
    tags: 'Typed captions · case-file cards · archival grain', paceRange: { tall: [2.6, 5.2], wide: [3.2, 6] }, camera: 'drift',
    captions: 'typewriter', captionChunk: 4, captionPos: 'bottom', captionSize: 0.95, text: 'paper', grade: 'sepia',
    look: { ink: '#F3EADB', accent: '#C8372D', bg: '#14110D', heading: 'Space Mono', body: 'Fraunces', upper: true },
    brollRate: 'rich', frames: ['print', 'card', 'full'],
    cuts: ['cut', 'dip', 'page'], broll: { t: ['page', 'fade'], motion: ['drift', 'push', 'pan-left'] }, title: 'fade',
    music: ['docu', 'ambient'], sound: 0.4, kit: 'dossier', sfxGain: -2, tight: [0.3, 0.45], aMotion: 'drift', punch: 1.05, pace: 1.6,
  }),
  mapessay: S({
    name: 'Cartography & Map Essay', group: 'docs', blurb: 'Geography as the story: wide establishing shots, captions that slide in, drifts across maps and places, wipes that move the way the route does.',
    tags: 'Route wipes · slide captions · map drifts', paceRange: { tall: [2, 4.2], wide: [2.6, 5] }, camera: 'drift',
    captions: 'slide', captionChunk: 4, captionPos: 'bottom', captionSize: 1, text: 'glass', grade: 'tealorange',
    look: { ink: '#FFFFFF', accent: '#3FD0C9', bg: '#0B1416', heading: 'Oswald', body: 'DM Sans', upper: true },
    brollRate: 'max', frames: ['full', 'card', 'glass'],
    cuts: ['cut', 'wipe-left', 'wipe-right', 'zoom-blur'], broll: { t: ['wipe-left', 'zoom-blur'], motion: ['push', 'pan-left', 'pan-right'] }, title: 'rise',
    music: ['docu', 'cinematic'], sound: 0.5, kit: 'mapessay', sfxGain: -1, tight: [0.25, 0.4], aMotion: 'drift', punch: 1.06, pace: 1.3,
  }),
  noircrime: S({
    name: 'True Crime Noir', group: 'docs', blurb: 'Restrained and dark: desaturated, high contrast, slow pushes on the evidence, condensed captions, a heartbeat and low drones under the timeline, nothing flashy.',
    tags: 'Noir grade · slow pushes · heartbeat drones', paceRange: { tall: [2.8, 5.6], wide: [3.4, 6.5] }, camera: 'push',
    captions: 'condensed', captionChunk: 3, captionPos: 'bottom', captionSize: 0.95, text: 'mono', grade: 'noir',
    look: { ink: '#EDEDED', accent: '#B3121F', bg: '#050505', heading: 'Bebas Neue', body: 'JetBrains Mono', upper: true },
    brollRate: 'balanced', frames: ['full', 'card'],
    cuts: ['cut', 'dip', 'fade', 'flash'], broll: { t: ['dip', 'flash'], motion: ['push', 'drift'] }, title: 'blur',
    music: ['cinematic', 'ambient'], sound: 0.4, kit: 'noircrime', sfxGain: -2, tight: [0.3, 0.5], aMotion: 'push', punch: 1.05, pace: 1.7,
  }),
  investigate: S({
    name: 'Investigative Report', group: 'docs', blurb: 'Evidence on screen: documents shown side by side, a highlighter across the key words of the captions, a steady locked camera and clean wipes between findings.',
    tags: 'Highlighter captions · split evidence · locked camera', paceRange: { tall: [1.8, 3.8], wide: [2.4, 4.6] }, camera: 'static',
    captions: 'marker', captionChunk: 3, captionPos: 'bottom', captionSize: 1, text: 'plate', grade: 'clinical',
    look: { ink: '#FFFFFF', accent: '#FFE14D', bg: '#0E1014', heading: 'Archivo', body: 'DM Mono', upper: false },
    brollRate: 'rich', frames: ['compare', 'card', 'screen'],
    cuts: ['cut', 'wipe-left', 'slide-left'], broll: { t: ['wipe-left', 'slide-up'], motion: ['push', 'pan-down'] }, title: 'rise',
    music: ['docu', 'tech'], sound: 0.45, kit: 'investigate', sfxGain: -1, tight: [0.22, 0.35], punch: 1.06, pace: 1.2,
  }),
  portrait: S({
    name: 'Biographical Portrait', group: 'docs', blurb: 'A life told gently: long holds on faces, italic serif captions, soft dissolves and light leaks between the eras, a piano under it.',
    tags: '3–6 s holds · serif captions · era dissolves', paceRange: { tall: [3.2, 6], wide: [4, 7] }, camera: 'drift',
    captions: 'serif', captionChunk: 4, captionPos: 'lower', captionSize: 1, text: 'editorial', grade: 'warm',
    look: { ink: '#F7F1E8', accent: '#D9A55B', bg: '#100D0A', heading: 'Playfair Display', body: 'Manrope', upper: false },
    brollRate: 'light', frames: ['full', 'print'],
    cuts: ['fade', 'fade', 'light-leak', 'dip'], broll: { t: ['fade', 'light-leak'], motion: ['drift', 'push', 'pull'] }, title: 'fade',
    music: ['docu', 'acoustic'], sound: 0.25, kit: 'portrait', sfxGain: -4, tight: [0.35, 0.55], aMotion: 'drift', punch: 1.04, pace: 1.9,
  }),
  timeline: S({
    name: 'Historical Timeline', group: 'docs', blurb: 'History in order: a year as each title, archival panels with hard borders, everything moving left to right like a timeline, a steady march.',
    tags: 'Year banners · left-to-right wipes · archival panels', paceRange: { tall: [2.2, 4.4], wide: [2.8, 5.2] }, camera: 'punch',
    captions: 'clean', captionChunk: 4, captionPos: 'bottom', captionSize: 0.95, text: 'banner', grade: 'archival',
    look: { ink: '#FFFFFF', accent: '#E8A33D', bg: '#141210', heading: 'Fraunces', body: 'Plus Jakarta Sans', upper: false },
    brollRate: 'max', frames: ['panel', 'card', 'full'],
    cuts: ['wipe-left', 'slide-left', 'cut'], broll: { t: ['slide-left', 'wipe-left'], motion: ['pan-left', 'pan-right', 'drift'] }, title: 'rise',
    music: ['docu', 'cinematic'], sound: 0.45, kit: 'timeline', sfxGain: -2, tight: [0.25, 0.4], punch: 1.06, pace: 1.4,
  }),

  // ---- Business & Tech ----------------------------------------------------------------------------------
  boardroom: S({
    name: 'Executive Boardroom', group: 'business', blurb: 'Board-meeting calm: a locked-off camera, clean sentence captions on a frosted pill, a serif headline, a cool neutral grade and almost no sound effects.',
    tags: 'Locked camera · serif headlines · cool neutral', paceRange: { tall: [2.4, 4.8], wide: [3, 5.6] }, camera: 'static',
    captions: 'pill', captionChunk: 4, captionPos: 'lower', captionSize: 0.9, text: 'glass', grade: 'cool',
    look: { ink: '#FFFFFF', accent: '#9DB8D9', bg: '#0B0F16', heading: 'Instrument Serif', body: 'Inter', upper: false },
    brollRate: 'light', frames: ['card', 'full'],
    cuts: ['cut', 'fade', 'dip'], broll: { t: ['fade'], motion: ['drift', 'push'] }, title: 'fade',
    music: ['corporate', 'ambient'], sound: 0.2, kit: 'boardroom', sfxGain: -5, tight: [0.3, 0.45], punch: 1.04, pace: 1.6,
  }),
  market: S({
    name: 'Market Terminal', group: 'business', blurb: 'Numbers first: deep black with one neon accent, figures that tick up inside terminal windows, word-box captions and a data chirp on every number.',
    tags: 'Terminal windows · ticking numbers · neon on black', paceRange: { tall: [1.4, 3], wide: [1.8, 3.6] }, camera: 'snap',
    captions: 'box', captionChunk: 2, captionPos: 'lower', captionSize: 0.95, text: 'terminal', grade: 'terminal',
    look: { ink: '#E6FFF3', accent: '#2BFF88', bg: '#020403', heading: 'JetBrains Mono', body: 'Space Grotesk', upper: true },
    brollRate: 'max', frames: ['screen', 'card', 'full'],
    cuts: ['cut', 'snap', 'glitch', 'slice'], broll: { t: ['snap', 'slice'], motion: ['push', 'pan-up'] }, title: 'pop',
    music: ['tech', 'hype'], sound: 0.7, kit: 'market', sfxGain: 0, tight: [0.14, 0.2], punch: 1.1, pace: 0.9,
  }),
  demoday: S({
    name: 'Startup Demo Day', group: 'business', blurb: 'A launch on stage: big confident type, the product on glass cards and in a device frame, a riser into every reveal, a crisp grade and blurred slides between ideas.',
    tags: 'Glass product cards · reveal risers · crisp grade', paceRange: { tall: [1.5, 3], wide: [2, 3.8] }, camera: 'punch',
    captions: 'glow', captionChunk: 3, captionPos: 'bottom', captionSize: 1, text: 'card', grade: 'crisp',
    look: { ink: '#FFFFFF', accent: '#6C5CFF', bg: '#07070D', heading: 'Sora', body: 'Inter', upper: false },
    brollRate: 'rich', frames: ['glass', 'tilt', 'screen'], framesVideo: true,
    cuts: ['cut', 'zoom-blur', 'slide-blur'], broll: { t: ['zoom-blur', 'slide-blur'], motion: ['push', 'float'] }, title: 'pop',
    music: ['tech', 'upbeat'], sound: 0.6, kit: 'demoday', sfxGain: 0, tight: [0.16, 0.24], punch: 1.08, pace: 1,
  }),
  hardware: S({
    name: 'Tech Hardware Review', group: 'business', blurb: 'Close on the device: macro pictures in a device frame, spec callouts on dark plates, snap zooms on the details, shutter cuts and mechanical clicks.',
    tags: 'Macro details · spec plates · mechanical clicks', paceRange: { tall: [1.6, 3.2], wide: [2, 4] }, camera: 'snap',
    captions: 'block', captionChunk: 2, captionPos: 'bottom', captionSize: 1, text: 'plate', grade: 'crisp',
    look: { ink: '#FFFFFF', accent: '#FF6B2C', bg: '#0A0A0A', heading: 'Space Grotesk', body: 'Inter', upper: true },
    brollRate: 'max', frames: ['full', 'card', 'screen'],
    cuts: ['cut', 'zoom', 'shutter'], broll: { t: ['zoom', 'shutter'], motion: ['push', 'pan-left', 'punch-in'] }, title: 'slam',
    music: ['tech', 'corporate'], sound: 0.65, kit: 'hardware', sfxGain: 0, tight: [0.16, 0.22], punch: 1.1, pace: 1,
  }),
  walkthrough: S({
    name: 'UI Screen Walkthrough', group: 'business', blurb: 'Screens explained: the app in a window frame most of the time, step captions at the top in app-style boxes so the screen stays clear, UI clicks and nothing loud.',
    tags: 'Screen frames · top step captions · UI clicks', paceRange: { tall: [2, 4], wide: [2.6, 5] }, camera: 'push',
    captions: 'native', captionChunk: 4, captionPos: 'top', captionSize: 0.9, text: 'native', grade: 'natural',
    look: { ink: '#FFFFFF', accent: '#4C8DFF', bg: '#0C1018', heading: 'Manrope', body: 'Inter', upper: false },
    brollRate: 'cover', frames: ['screen', 'screen', 'glass'], framesVideo: true,
    cuts: ['cut', 'slide-left', 'slide-up'], broll: { t: ['slide-up', 'slide-left'], motion: ['push', 'pan-down'] }, title: 'rise',
    music: ['corporate', 'tech'], sound: 0.35, kit: 'walkthrough', sfxGain: -2, tight: [0.2, 0.3], aMotion: 'push', punch: 1.06, pace: 1.3,
  }),
  agency: S({
    name: 'Agency Pitch Dark', group: 'business', blurb: 'A pitch deck brought to life: black, big display type, frosted panels, shutter wipes and spins between ideas and a deep sub hit on every claim.',
    tags: 'Black deck · display type · shutter wipes', paceRange: { tall: [1.6, 3.2], wide: [2.2, 4] }, camera: 'drift',
    captions: 'slide', captionChunk: 2, captionPos: 'center', captionSize: 1.1, captionCase: 'upper', text: 'glass', grade: 'matte',
    look: { ink: '#FFFFFF', accent: '#E6FF4B', bg: '#000000', heading: 'Syne', body: 'Manrope', upper: true },
    brollRate: 'balanced', frames: ['glass', 'full', 'compare'],
    cuts: ['cut', 'shutter', 'dip', 'spin'], broll: { t: ['shutter', 'spin'], motion: ['drift', 'float'] }, title: 'blur',
    music: ['cinematic', 'tech'], sound: 0.55, kit: 'agency', sfxGain: -1, tight: [0.18, 0.26], aMotion: 'drift', punch: 1.06, pace: 1.1,
  }),

  // ---- Cinema & Film ------------------------------------------------------------------------------------
  anamorphic: S({
    name: 'Anamorphic Widescreen', group: 'cinema', blurb: 'Theatrical: letterbox bars, teal shadows and orange light, long slow holds, film-burn flares between scenes and deep booms only on the cuts that matter.',
    tags: 'Letterbox · teal-orange · film-burn flares', paceRange: { tall: [3, 6], wide: [4, 8] }, camera: 'drift',
    captions: 'fade', captionChunk: 5, captionPos: 'bottom', captionSize: 0.9, text: 'minimal', grade: 'scope',
    look: { ink: '#F5F2EC', accent: '#F2A65A', bg: '#05070A', heading: 'Cormorant Garamond', body: 'Inter', upper: true },
    brollRate: 'balanced', frames: ['full'],
    cuts: ['cut', 'fade', 'burn', 'dip'], broll: { t: ['burn', 'fade'], motion: ['drift', 'pan-left', 'pan-right'] }, title: 'blur',
    music: ['cinematic', 'ambient'], sound: 0.5, kit: 'anamorphic', sfxGain: -1, tight: [0.3, 0.5], aMotion: 'drift', punch: 1.04, pace: 2,
  }),
  pastel: S({
    name: 'Symmetrical Pastel', group: 'cinema', blurb: 'Composed like a storybook: centred and locked-off, a pastel grade, rounded cards, iris and whip transitions between symmetrical scenes and a light, plucky sound.',
    tags: 'Centred & locked · pastel grade · iris wipes', paceRange: { tall: [2, 4], wide: [2.6, 4.8] }, camera: 'static',
    captions: 'pop', captionChunk: 3, captionPos: 'upper', captionSize: 1, text: 'card', grade: 'pastel',
    look: { ink: '#FFFFFF', accent: '#E8798C', bg: '#2A1F28', heading: 'Fraunces', body: 'Outfit', upper: true },
    brollRate: 'light', frames: ['card', 'print'],
    cuts: ['cut', 'whip-left', 'whip-right', 'iris'], broll: { t: ['iris', 'whip-left'], motion: ['pan-left', 'pan-right'] }, title: 'pop',
    music: ['funny', 'acoustic'], sound: 0.55, kit: 'pastel', sfxGain: -1, tight: [0.2, 0.3], punch: 1.04, pace: 1.3,
  }),
  vhs: S({
    name: '90s Camcorder VHS', group: 'cinema', blurb: 'Home-video memory: tape grain, scan lines and colour bleed, a date-stamp mono font, tape stops and glitches as cuts, handheld zooms and a hiss under it.',
    tags: 'Tape grain · date-stamp type · tape stops', paceRange: { tall: [1.6, 3.4], wide: [2, 4.2] }, camera: 'handheld',
    captions: 'block', captionChunk: 3, captionPos: 'lower', captionSize: 1, text: 'mono', grade: 'vhs',
    look: { ink: '#F8F4E8', accent: '#FF4FD8', bg: '#0A0710', heading: 'DM Mono', body: 'Archivo', upper: true },
    brollRate: 'balanced', frames: ['full', 'blurfill'],
    cuts: ['cut', 'tape-stop', 'glitch', 'slice'], broll: { t: ['glitch', 'tape-stop'], motion: ['handheld', 'punch-in'] }, title: 'pop',
    music: ['lofi', 'upbeat'], sound: 0.6, kit: 'vhs', sfxGain: 0, tight: [0.18, 0.26], aMotion: 'handheld', punch: 1.1, pace: 1.1,
  }),
  indie: S({
    name: 'Gritty Handheld Indie', group: 'cinema', blurb: 'Close and imperfect: handheld, a bleach-bypass grade, smash cuts into silence, small captions in capitals and the room tone left in.',
    tags: 'Handheld · bleach bypass · smash to silence', paceRange: { tall: [2, 4.6], wide: [2.6, 5.4] }, camera: 'handheld',
    captions: 'clean', captionChunk: 4, captionPos: 'bottom', captionSize: 0.85, captionCase: 'upper', text: 'plain', grade: 'bleach',
    look: { ink: '#EDE8DF', accent: '#C9B27C', bg: '#0B0B09', heading: 'Oswald', body: 'Inter', upper: true },
    brollRate: 'light', frames: ['full'],
    cuts: ['cut', 'smash', 'cut', 'dip'], broll: { t: ['cut'], motion: ['handheld'] }, title: 'fade',
    music: ['ambient', 'acoustic'], sound: 0.3, kit: 'indie', sfxGain: -3, tight: [0.25, 0.4], aMotion: 'handheld', punch: 1.05, pace: 1.5,
  }),
  golden: S({
    name: 'Golden Hour Travel', group: 'cinema', blurb: 'Warm light and wide places: a golden grade with a soft glow, drifting moves, light-leak transitions, pictures most of the way and an acoustic lift under it.',
    tags: 'Golden grade · light leaks · pictures most of the way', paceRange: { tall: [1.8, 3.6], wide: [2.4, 4.6] }, camera: 'drift',
    captions: 'serif', captionChunk: 3, captionPos: 'lower', captionSize: 1, text: 'editorial', grade: 'golden',
    look: { ink: '#FFFFFF', accent: '#FFC46B', bg: '#130D07', heading: 'Playfair Display', body: 'Outfit', upper: false },
    brollRate: 'cover', frames: ['full', 'full', 'print'], framesVideo: true,
    cuts: ['cut', 'light-leak', 'fade', 'zoom-blur'], broll: { t: ['light-leak', 'zoom-blur'], motion: ['drift', 'push', 'pan-right'] }, title: 'blur',
    music: ['acoustic', 'cinematic'], sound: 0.4, kit: 'golden', sfxGain: -2, tight: [0.22, 0.34], aMotion: 'drift', punch: 1.05, pace: 1.2,
  }),

  // ---- Lifestyle & UGC ----------------------------------------------------------------------------------
  desk: S({
    name: 'Warm Desk Explainer', group: 'lifestyle', blurb: 'Sitting at a tidy desk: a warm cosy grade, soft rounded cards, key words swiped with a highlighter, gentle punch-ins and soft pops.',
    tags: 'Soft cards · highlighter captions · gentle punch-ins', paceRange: { tall: [1.8, 3.6], wide: [2.4, 4.4] }, camera: 'punch',
    captions: 'marker', captionChunk: 3, captionPos: 'lower', captionSize: 1, text: 'card', grade: 'warm',
    look: { ink: '#FFFFFF', accent: '#FFB86B', bg: '#14100C', heading: 'Rubik', body: 'Rubik', upper: false },
    brollRate: 'balanced', frames: ['card', 'print'],
    cuts: ['cut', 'fade', 'slide-up'], broll: { t: ['slide-up', 'fade'], motion: ['push', 'drift'] }, title: 'pop',
    music: ['acoustic', 'lofi'], sound: 0.45, kit: 'desk', sfxGain: -2, tight: [0.2, 0.3], punch: 1.06, pace: 1.2,
  }),
  lofi: S({
    name: 'Cozy Study Lo-Fi', group: 'lifestyle', blurb: 'A study session: soft warm grain, handwritten captions on a frosted pill, slow fades and page turns, vinyl crackle and long gentle holds.',
    tags: 'Handwritten · vinyl crackle · slow fades', paceRange: { tall: [2.6, 5.2], wide: [3.2, 6] }, camera: 'drift',
    captions: 'pill', captionChunk: 4, captionPos: 'bottom', captionSize: 1.05, captionFont: 'Caveat', text: 'tape', grade: 'cocoa',
    look: { ink: '#FFF7EC', accent: '#F3C6A5', bg: '#16120F', heading: 'Caveat', body: 'DM Sans', upper: false },
    brollRate: 'light', frames: ['print', 'blurfill'],
    cuts: ['fade', 'dip', 'page'], broll: { t: ['fade', 'page'], motion: ['drift', 'float'] }, title: 'fade',
    music: ['lofi', 'ambient'], sound: 0.3, kit: 'lofi', sfxGain: -3, tight: [0.3, 0.45], aMotion: 'drift', punch: 1.04, pace: 1.7,
  }),
  asmr: S({
    name: 'ASMR Macro Detail', group: 'lifestyle', blurb: 'Texture and sound first: macro close-ups most of the time, a locked camera, the quietest captions in the library, slow blurs and soft tactile sounds instead of whooshes.',
    tags: 'Macro & locked · whisper captions · tactile sound', paceRange: { tall: [3, 6], wide: [3.6, 7] }, camera: 'static',
    captions: 'fade', captionChunk: 5, captionPos: 'bottom', captionSize: 0.8, text: 'minimal', grade: 'soft',
    look: { ink: '#FFFFFF', accent: '#BFE3D0', bg: '#0A0C0B', heading: 'Instrument Serif', body: 'Manrope', upper: false },
    brollRate: 'cover', frames: ['full'], framesVideo: true,
    cuts: ['fade', 'blur', 'fade'], broll: { t: ['blur', 'fade'], motion: ['drift', 'none'] }, title: 'fade',
    music: ['ambient'], sound: 0.15, kit: 'asmr', sfxGain: -6, tight: [0.35, 0.6], punch: 1.03, pace: 2,
  }),
  fitness: S({
    name: 'Fitness High-BPM', group: 'lifestyle', blurb: 'Cut to the beat of a workout: zooms on every beat, big bouncing captions one word at a time, flash and smash cuts, bass pulses and clanking plates.',
    tags: 'Beat zooms · bounce captions · bass pulses', paceRange: { tall: [0.8, 1.6], wide: [1, 2] }, camera: 'beat',
    captions: 'bounce', captionChunk: 1, captionPos: 'center', captionSize: 1.2, text: 'plate', grade: 'punchy',
    look: { ink: '#FFFFFF', accent: '#C6FF00', bg: '#050607', heading: 'Archivo Black', body: 'Rubik', upper: true },
    brollRate: 'rich', frames: ['full', 'split'], framesVideo: true,
    cuts: ['cut', 'flash', 'smash', 'zoom'], broll: { t: ['flash', 'smash'], motion: ['punch-in', 'handheld'] }, title: 'slam',
    music: ['hype'], sound: 1, kit: 'fitness', sfxGain: 3, tight: [0.08, 0.12], snappy: true, lively: true, punch: 1.14, pace: 0.55,
  }),
  kitchen: S({
    name: 'Kitchen Overhead', group: 'lifestyle', blurb: 'Hands and ingredients from above: overhead pictures most of the way, short step captions at the top in app-style boxes, soft rounded labels, sizzles and chops.',
    tags: 'Overhead pictures · step captions up top · sizzle & chop', paceRange: { tall: [1.4, 3], wide: [1.8, 3.6] }, camera: 'snap-hold',
    captions: 'native', captionChunk: 3, captionPos: 'top', captionSize: 0.95, text: 'card', grade: 'cocoa',
    look: { ink: '#FFFFFF', accent: '#FF8A3D', bg: '#120E0A', heading: 'Poppins', body: 'Inter', upper: false },
    brollRate: 'cover', frames: ['full', 'card'], framesVideo: true,
    cuts: ['cut', 'slide-down', 'zoom'], broll: { t: ['slide-down', 'cut'], motion: ['push', 'none'] }, title: 'pop',
    music: ['acoustic', 'funny'], sound: 0.6, kit: 'kitchen', sfxGain: -1, tight: [0.16, 0.24], snappy: true, punch: 1.08, pace: 0.95,
  }),

  // ---- Graphic & Retro ----------------------------------------------------------------------------------
  zine: S({
    name: 'Brutalist Zine', group: 'graphic', blurb: 'Raw and loud on purpose: hard black borders with offset shadows, mono body type, a photocopy grade, smash cuts and page flips, no soft edge anywhere.',
    tags: 'Hard borders · photocopy grade · smash cuts', paceRange: { tall: [1.2, 2.6], wide: [1.6, 3.2] }, camera: 'snap',
    captions: 'block', captionChunk: 2, captionPos: 'upper', captionSize: 1.1, text: 'brutal', grade: 'xerox',
    look: { ink: '#FFFFFF', accent: '#FF3D00', bg: '#141414', heading: 'Archivo Black', body: 'Space Mono', upper: true },
    brollRate: 'rich', frames: ['panel', 'panel', 'full'],
    cuts: ['smash', 'page', 'cut', 'slice'], broll: { t: ['page', 'smash'], motion: ['none', 'punch'] }, title: 'slam',
    music: ['hype', 'upbeat'], sound: 0.8, kit: 'zine', sfxGain: 1, tight: [0.12, 0.18], punch: 1.1, pace: 0.85,
  }),
  comic: S({
    name: 'Manga & Comic Panel', group: 'graphic', blurb: 'Panels and balloons: pictures in comic panels with thick borders, speech-balloon captions in comic lettering, punch zooms, iris wipes, a halftone grade and onomatopoeia hits.',
    tags: 'Comic panels · speech balloons · impact hits', paceRange: { tall: [1.2, 2.4], wide: [1.6, 3] }, camera: 'snap',
    captions: 'bubble', captionChunk: 3, captionPos: 'top', captionSize: 1, text: 'comic', grade: 'halftone',
    look: { ink: '#111111', accent: '#FFDD00', bg: '#1A1A1A', heading: 'Bangers', body: 'Outfit', upper: true },
    brollRate: 'balanced', frames: ['panel', 'panel', 'compare'],
    cuts: ['cut', 'zoom', 'flash', 'iris'], broll: { t: ['zoom', 'iris'], motion: ['punch-in', 'punch'] }, title: 'slam',
    music: ['funny', 'hype'], sound: 0.9, kit: 'comic', sfxGain: 2, tight: [0.12, 0.18], snappy: true, punch: 1.12, pace: 0.85,
  }),
  cyber: S({
    name: 'Cyberpunk HUD', group: 'graphic', blurb: 'Night-city tech: neon magenta and cyan, HUD frames round every word, glowing captions, glitch slices, scanning beeps and a pulsing synth bed.',
    tags: 'HUD frames · neon grade · glitch slices', paceRange: { tall: [1, 2.2], wide: [1.4, 2.8] }, camera: 'beat',
    captions: 'glow', captionChunk: 2, captionPos: 'lower', captionSize: 1, text: 'hud', grade: 'neon',
    look: { ink: '#EFFFFF', accent: '#FF2BD6', bg: '#04020A', heading: 'Unbounded', body: 'JetBrains Mono', upper: true },
    brollRate: 'rich', frames: ['screen', 'glass', 'full'], framesVideo: true,
    cuts: ['glitch', 'slice', 'cut', 'zoom-blur'], broll: { t: ['slice', 'glitch'], motion: ['push', 'float'] }, title: 'blur',
    music: ['tech', 'hype'], sound: 0.85, kit: 'cyber', sfxGain: 1, tight: [0.12, 0.18], snappy: true, punch: 1.1, pace: 0.7,
  }),
  y2k: S({
    name: 'Y2K Streetwear Glitch', group: 'graphic', blurb: 'Early-2000s gloss with a street edge: a chrome-bright grade, bubbly outlined captions on the middle of the frame, tilted cards, RGB glitches and spins.',
    tags: 'Chrome gloss · outline captions · spin glitches', paceRange: { tall: [1, 2.2], wide: [1.4, 2.8] }, camera: 'snap-hold',
    captions: 'outline', captionChunk: 2, captionPos: 'center', captionSize: 1.1, text: 'pill', grade: 'chrome',
    look: { ink: '#FFFFFF', accent: '#9B7BFF', bg: '#0C0A14', heading: 'Syne', body: 'Space Grotesk', upper: true },
    brollRate: 'rich', frames: ['tilt', 'card', 'blurfill'], framesVideo: true,
    cuts: ['spin', 'glitch', 'whip-right', 'cut'], broll: { t: ['spin', 'glitch'], motion: ['tilt', 'float', 'punch-in'] }, title: 'pop',
    music: ['upbeat', 'hype'], sound: 0.85, kit: 'y2k', sfxGain: 1, tight: [0.12, 0.18], snappy: true, punch: 1.1, pace: 0.7,
  }),

  // ---- Ads & Commerce -----------------------------------------------------------------------------------
  offer: S({
    name: 'Direct-Response Offer', group: 'ads', blurb: 'Hook, problem, solution, offer: a bold claim in the first second, proof on screen, a price that lands with a till sound and a loud call to act at the end.',
    tags: 'Hook-to-offer · price hits · loud call to act', paceRange: { tall: [1, 2.2], wide: [1.4, 2.8] }, camera: 'snap-hold',
    captions: 'box', captionChunk: 2, captionPos: 'center', captionSize: 1.15, text: 'banner', grade: 'vivid',
    look: { ink: '#FFFFFF', accent: '#FF2E4D', bg: '#09090B', heading: 'Montserrat', body: 'Rubik', upper: true },
    brollRate: 'max', frames: ['card', 'split', 'full'], framesVideo: true,
    cuts: ['cut', 'snap', 'zoom', 'flash'], broll: { t: ['snap', 'zoom'], motion: ['punch-in', 'push'] }, title: 'slam',
    music: ['upbeat', 'hype'], sound: 0.9, kit: 'offer', sfxGain: 2, tight: [0.1, 0.15], snappy: true, punch: 1.12, pace: 0.7,
  }),
  monochrome: S({
    name: 'Luxury Monochrome Ad', group: 'ads', blurb: 'Black and white luxury: no colour at all, slow drifts, one word at a time in a thin serif in the middle of the frame, long silences and a single deep sound per scene.',
    tags: 'Black & white · one-word serif · single deep hits', paceRange: { tall: [2.6, 5.4], wide: [3.2, 6.2] }, camera: 'drift',
    captions: 'serif', captionChunk: 1, captionPos: 'center', captionSize: 1, captionCase: 'upper', text: 'editorial', grade: 'mono',
    look: { ink: '#FFFFFF', accent: '#D8D8D8', bg: '#000000', heading: 'Cormorant Garamond', body: 'Sora', upper: true },
    brollRate: 'balanced', frames: ['full', 'card'],
    cuts: ['fade', 'dip', 'blur'], broll: { t: ['blur', 'fade'], motion: ['drift', 'pull'] }, title: 'fade',
    music: ['cinematic', 'ambient'], sound: 0.2, kit: 'monochrome', sfxGain: -4, tight: [0.3, 0.5], aMotion: 'drift', punch: 1.04, pace: 1.7,
  }),
  proof: S({
    name: 'Social Proof Stack', group: 'ads', blurb: 'Reviews stacked up: testimonial cards one after another in app-style boxes, ratings and numbers that count up, a trustworthy natural grade and notification pings.',
    tags: 'Testimonial cards · count-ups · notification pings', paceRange: { tall: [1.4, 2.8], wide: [1.8, 3.4] }, camera: 'punch',
    captions: 'pop', captionChunk: 3, captionPos: 'lower', captionSize: 1, text: 'native', grade: 'natural',
    look: { ink: '#FFFFFF', accent: '#2FD18B', bg: '#0B0F0D', heading: 'Poppins', body: 'Plus Jakarta Sans', upper: false },
    brollRate: 'rich', frames: ['card', 'card', 'pip'],
    cuts: ['cut', 'slide-up', 'slide-left'], broll: { t: ['slide-up'], motion: ['push', 'float'] }, title: 'pop',
    music: ['upbeat', 'acoustic'], sound: 0.6, kit: 'proof', sfxGain: 0, tight: [0.14, 0.2], punch: 1.08, pace: 0.9,
  }),
  specs: S({
    name: 'Product Spec Breakdown', group: 'ads', blurb: 'Every feature called out: the product in a clean device frame, numbered spec plates, measured slides and shutters, typed technical labels and precise clicks.',
    tags: 'Spec plates · typed labels · precise clicks', paceRange: { tall: [1.6, 3.2], wide: [2, 4] }, camera: 'push',
    captions: 'typewriter', captionChunk: 3, captionPos: 'lower', captionSize: 0.9, text: 'plate', grade: 'clinical',
    look: { ink: '#FFFFFF', accent: '#00C2FF', bg: '#0A0D10', heading: 'Sora', body: 'JetBrains Mono', upper: true },
    brollRate: 'max', frames: ['screen', 'card', 'compare'],
    cuts: ['cut', 'slide-left', 'wipe-right', 'shutter'], broll: { t: ['slide-left', 'shutter'], motion: ['push', 'pan-left'] }, title: 'rise',
    music: ['tech', 'corporate'], sound: 0.55, kit: 'specs', sfxGain: -1, tight: [0.16, 0.24], aMotion: 'push', punch: 1.06, pace: 1,
  }),
};

/** Which motion styles (engine/mstyle.js) the seed may draw from, for each new style. */
export const MOTION_FOR_44 = {
  hypercut: ['electric', 'velocity', 'flipboard'], splitscreen: ['launch', 'velocity'], reaction: ['collage', 'launch', 'electric'], voxpop: ['collage', 'flipboard'],
  countdown: ['launch', 'flipboard', 'velocity'], storytime: ['editorial', 'tilt'], dossier: ['collage', 'editorial'], mapessay: ['isometric', 'editorial', 'tilt'],
  noircrime: ['editorial', 'velocity'], investigate: ['editorial', 'mockup'], portrait: ['editorial', 'tilt'], timeline: ['collage', 'editorial', 'flipboard'],
  boardroom: ['editorial', 'mockup'], market: ['isometric', 'velocity', 'flipboard'], demoday: ['mockup', 'launch', 'tilt'], hardware: ['mockup', 'isometric', 'launch'],
  walkthrough: ['mockup', 'isometric'], agency: ['editorial', 'velocity', 'tilt'], anamorphic: ['editorial', 'velocity'], pastel: ['collage', 'tilt'],
  vhs: ['collage', 'flipboard', 'electric'], indie: ['editorial'], golden: ['editorial', 'tilt', 'launch'], desk: ['mockup', 'collage', 'tilt'],
  lofi: ['collage', 'editorial'], asmr: ['editorial', 'tilt'], fitness: ['electric', 'velocity', 'launch'], kitchen: ['collage', 'launch'],
  zine: ['collage', 'flipboard', 'electric'], comic: ['collage', 'electric', 'launch'], cyber: ['electric', 'isometric', 'velocity'], y2k: ['electric', 'flipboard', 'tilt'],
  offer: ['launch', 'velocity', 'electric'], monochrome: ['editorial'], proof: ['mockup', 'launch', 'collage'], specs: ['isometric', 'mockup', 'velocity'],
};

/**
 * The sound kit of each new style: which sounds go with which moment, built on the shared base (passed in, as
 * it lives in styles.js). Each changes what its kind of video needs and leaves the rest.
 */
export function kits44(BASE) {
  const quiet = { flash: [], glitch: [], sticker: ['pop-soft'], money: ['buy-chime'], sold: [], drop: [], up: [] };
  return {
    hypercut: { ...BASE, whip: ['whip-whoosh', 'pshew', 'whoosh-fast'], broll: ['pshew', 'whip-whoosh', 'cut-snap'], smash: ['hit', 'whoosh-hit', 'stomp'], slice: ['glitch-zap', 'glitch', 'cut-snap'], pop: ['pop-in', 'blip', 'bubble-pop'], slam: ['stomp', 'hit', 'punch'], title: ['bass-pulse', 'whoosh-hit', 'sub-hit'], rise: ['riser-short', 'riser-dramatic'], land: ['bass-drop', 'sub-drop', 'hit'], punch: ['bass-pulse', 'thump'] },
    splitscreen: { ...BASE, broll: ['swipe-ui', 'swish', 'whoosh-fast'], snap: ['cut-snap', 'pshew'], pop: ['pop', 'blip', 'bubble'], slam: ['thump', 'hit'], title: ['pop-in', 'thump'], click: ['tap', 'ui-tap'], rise: ['riser-short'], land: ['thump', 'sub-hit'] },
    reaction: { ...BASE, whip: ['swish', 'whoosh'], zoom: ['zoom-in', 'record-scratch'], pop: ['boing', 'pop', 'bubble-pop'], sticker: ['boing', 'squeak', 'pop'], slam: ['comic-pow', 'bonk', 'hit'], title: ['record-scratch', 'pop'], rise: ['drumroll', 'riser-short'], land: ['comic-pow', 'thump'] },
    voxpop: { ...BASE, ...quiet, whip: ['swish'], smash: ['mic-pop', 'cut-snap'], broll: ['swish', 'swipe'], pop: ['mic-pop', 'pop-soft'], slam: ['mic-pop', 'thump'], title: ['mic-pop', 'tap'], strap: ['swipe', 'slide-in'], rise: ['air-rise'], land: ['thump'] },
    countdown: { ...BASE, zoom: ['whoosh-fast', 'zoom-in'], flash: ['camera', 'hit'], pop: ['clock', 'blip'], stat: ['ding', 'success', 'level-up'], list: ['clock', 'tick'], click: ['clock', 'tick'], slam: ['wrong', 'hit', 'slam'], title: ['drumroll', 'whoosh-hit'], rise: ['drumroll', 'riser-dramatic'], land: ['wrong', 'deep-boom', 'hit'], end: ['tada', 'success'] },
    storytime: { ...BASE, ...quiet, whip: ['whoosh-soft'], tape: ['record-scratch', 'tape-stop'], broll: ['whoosh-soft'], pop: ['pop-soft'], slam: ['record-scratch', 'heart-thump'], title: ['air-rise', 'whoosh-soft'], punch: [], rise: ['suspense-sting', 'tension', 'air-rise'], land: ['record-scratch', 'sub-hit'] },
    dossier: { ...BASE, ...quiet, whip: ['paper-slide'], slide: ['paper-slide', 'page-turn'], wipe: ['page-turn'], page: ['page-turn', 'paper-slide'], broll: ['paper-slide', 'page-turn'], pop: ['stamp', 'paper-snap'], slam: ['stamp', 'knock'], title: ['typewriter-key', 'stamp'], list: ['typewriter-key'], click: ['typewriter-key', 'paper-snap'], rise: ['air-rise'], land: ['stamp', 'thump'], punch: [] },
    mapessay: { ...BASE, ...quiet, wipe: ['map-pin', 'swipe'], zoom: ['whoosh-deep', 'zoom-in'], broll: ['swish', 'map-pin', 'whoosh-soft'], pop: ['map-pin', 'pop-soft'], slam: ['thump'], title: ['map-pin', 'whoosh-deep'], click: ['map-pin', 'tick'], rise: ['air-rise', 'swell'], land: ['sub-hit', 'thump'] },
    noircrime: { ...BASE, ...quiet, whip: ['whoosh-deep'], zoom: ['whoosh-deep'], flash: ['camera'], broll: ['whoosh-deep', 'air-rise'], pop: ['heart-thump', 'pop-soft'], slam: ['heart-thump', 'sub-hit'], title: ['suspense-sting', 'sub-hit'], punch: [], rise: ['tension', 'suspense-sting'], land: ['deep-boom', 'heart-thump'], click: ['tick'] },
    investigate: { ...BASE, ...quiet, wipe: ['swipe', 'page-turn'], slide: ['swipe', 'paper-slide'], broll: ['swipe', 'swish'], pop: ['pop-soft', 'data-chirp'], slam: ['thump'], title: ['sub-hit', 'swipe'], click: ['typing', 'tick'], list: ['typing', 'tick'], rise: ['tension', 'air-rise'], land: ['thump', 'sub-hit'] },
    portrait: { ...BASE, ...quiet, whip: ['whoosh-soft'], leak: ['light-leak', 'shimmer-sweep'], broll: ['whoosh-soft', 'air-rise'], pop: ['pop-soft'], slam: ['sub-hit'], title: ['soft-swell', 'air-rise'], punch: [], rise: ['soft-swell', 'swell'], land: ['sub-hit'], click: ['pop-soft'] },
    timeline: { ...BASE, ...quiet, wipe: ['swipe', 'page-turn'], slide: ['swipe', 'paper-slide'], broll: ['swipe', 'page-turn'], pop: ['stamp', 'pop-soft'], slam: ['stamp', 'thump'], title: ['drumroll', 'whoosh-deep'], click: ['tick'], rise: ['riser', 'air-rise'], land: ['deep-boom', 'thump'] },
    boardroom: { ...BASE, ...quiet, whip: ['swish'], zoom: ['swish'], broll: ['swish'], pop: ['pop-soft'], slam: ['thump'], title: ['pop-soft'], punch: [], strap: [], callout: [], rise: ['air-rise'], land: ['thump'], stat: ['ding'], click: ['tap'] },
    market: { ...BASE, snap: ['data-chirp', 'cut-snap'], slice: ['glitch-zap', 'data-chirp'], glitch: ['glitch-zap', 'static'], broll: ['data-chirp', 'swipe-ui'], pop: ['data-chirp', 'blip'], stat: ['data-chirp', 'coin', 'level-up'], click: ['typing', 'data-chirp'], list: ['typing'], slam: ['sub-hit', 'bass-pulse'], title: ['hud-beep', 'sub-hit'], rise: ['riser-short', 'hud-scan'], land: ['sub-drop', 'bass-pulse'], money: ['coin-drop', 'ka-ching'] },
    demoday: { ...BASE, zoom: ['zoom-in', 'whoosh-soft'], slide: ['swipe-ui', 'slide-in'], broll: ['swipe-ui', 'whoosh-soft'], pop: ['pop-glass', 'ui-on'], slam: ['sub-hit', 'bass-pulse'], title: ['riser-short', 'pop-glass'], rise: ['riser-dramatic', 'riser'], land: ['deep-boom', 'sub-hit'], stat: ['success', 'ding'] },
    hardware: { ...BASE, zoom: ['zoom-in', 'whoosh-fast'], shutter: ['shutter', 'clank'], broll: ['shutter', 'whoosh-fast'], pop: ['typing', 'blip'], slam: ['clank', 'thump'], title: ['clank', 'sub-hit'], click: ['typing', 'tick'], list: ['typing'], stat: ['ding', 'data-chirp'], rise: ['riser-short'], land: ['thump', 'clank'] },
    walkthrough: { ...BASE, ...quiet, slide: ['swipe-ui', 'slide-in'], broll: ['swipe-ui'], pop: ['ui-tap', 'ui-on'], click: ['ui-tap', 'typing'], list: ['ui-tap'], slam: ['ui-select', 'thump'], title: ['ui-on', 'pop-soft'], punch: [], rise: ['air-rise'], land: ['thump'], end: ['ui-done'] },
    agency: { ...BASE, shutter: ['shutter', 'whoosh-hit'], whip: ['whoosh-deep', 'whoosh-hit'], broll: ['whoosh-soft', 'shutter'], pop: ['pop-glass', 'pop-soft'], slam: ['sub-hit', 'braam'], title: ['sub-hit', 'whoosh-deep'], rise: ['riser-dramatic', 'air-rise'], land: ['sub-drop', 'deep-boom'] },
    anamorphic: { ...BASE, ...quiet, whip: ['whoosh-deep'], burn: ['light-leak', 'whoosh-deep'], broll: ['whoosh-deep', 'air-rise'], pop: ['pop-soft'], slam: ['braam', 'thud-big'], title: ['boom', 'impact-deep'], punch: [], rise: ['riser-dramatic', 'swell'], land: ['boom', 'deep-boom'], chapter: ['downlifter', 'whoosh-deep'] },
    pastel: { ...BASE, whip: ['swish', 'whip'], iris: ['zoom-out', 'swish'], broll: ['swish'], pop: ['pop', 'cork-pop', 'bubble'], sticker: ['boing', 'pop'], slam: ['knock', 'thump'], title: ['music-box', 'pop'], click: ['tap'], rise: ['air-rise'], land: ['thump'], end: ['chime', 'ta-da-small'] },
    vhs: { ...BASE, tape: ['tape-stop', 'tape-wow', 'tape-rewind'], glitch: ['static', 'tape-wow'], slice: ['static', 'glitch'], broll: ['tape-rewind', 'film-click'], pop: ['film-click', 'blip'], slam: ['tape-stop', 'thump'], title: ['tape-rewind', 'film-click'], click: ['film-click'], rise: ['tape-wow', 'riser-short'], land: ['thump', 'static'] },
    indie: { ...BASE, ...quiet, smash: ['cut-snap', 'thump'], whip: ['swish'], broll: ['swish'], pop: ['pop-soft'], slam: ['thump'], title: ['air-rise'], punch: [], rise: ['tension', 'air-rise'], land: ['sub-hit'], click: ['tap'] },
    golden: { ...BASE, ...quiet, leak: ['light-leak', 'shimmer-sweep', 'air-rise'], zoom: ['whoosh-soft'], broll: ['whoosh-soft', 'shimmer-sweep'], pop: ['pop-soft', 'chime'], slam: ['sub-hit'], title: ['shimmer-sweep', 'soft-swell'], rise: ['swell', 'air-rise'], land: ['sub-hit'], end: ['chime'] },
    desk: { ...BASE, ...quiet, slide: ['paper-slide', 'swish'], broll: ['swish', 'paper-slide'], pop: ['pop-soft', 'bubble', 'paper-snap'], slam: ['knock', 'thump'], title: ['pop-soft', 'paper-snap'], click: ['tap', 'typing'], rise: ['air-rise'], land: ['thump'] },
    lofi: { ...BASE, ...quiet, whip: ['whoosh-soft'], page: ['page-turn', 'paper-slide'], broll: ['page-turn', 'whoosh-soft'], pop: ['vinyl-crackle', 'pop-soft'], slam: ['vinyl-crackle', 'thump'], title: ['vinyl-crackle', 'soft-swell'], click: ['pop-soft'], punch: [], rise: ['soft-swell'], land: ['sub-hit'] },
    asmr: { ...BASE, ...quiet, whip: [], slide: [], zoom: [], blur: ['air-rise'], wipe: [], broll: ['air-rise'], pop: ['tap'], slam: ['tap'], title: ['air-rise'], click: ['tap'], list: ['tap'], punch: [], rise: [], land: [], stat: ['tap'], end: [] },
    fitness: { ...BASE, flash: ['hit', 'shutter'], smash: ['clank', 'hit', 'stomp'], broll: ['whoosh-fast', 'whip-whoosh'], pop: ['bass-pulse', 'pop-in'], slam: ['clank', 'stomp', 'hit'], title: ['bass-pulse', 'whoosh-hit'], click: ['clank', 'tick'], stat: ['level-up', 'ding'], rise: ['riser-dramatic', 'riser-short'], land: ['bass-drop', 'bass-pulse'], punch: ['bass-pulse', 'thump'] },
    kitchen: { ...BASE, slide: ['swish', 'chop'], broll: ['sizzle', 'swish', 'chop'], pop: ['chop', 'pop'], sticker: ['pop', 'bubble'], slam: ['chop', 'knock'], title: ['sizzle', 'pop'], click: ['chop', 'tap'], list: ['chop', 'tick'], rise: ['sizzle', 'air-rise'], land: ['thump'], end: ['ding', 'chime'] },
    zine: { ...BASE, smash: ['stamp', 'hit', 'slam'], page: ['page-turn', 'paper-slide'], slice: ['cut-snap', 'glitch'], broll: ['page-turn', 'cut-snap'], pop: ['stamp', 'paper-snap'], slam: ['stamp', 'slam', 'stomp'], title: ['stamp', 'hit'], click: ['typewriter-key', 'tick'], rise: ['riser-short'], land: ['slam', 'stamp'] },
    comic: { ...BASE, zoom: ['whoosh-fast', 'pshew'], iris: ['zoom-out', 'boing'], flash: ['comic-pow', 'hit'], broll: ['pshew', 'whoosh-fast'], pop: ['comic-pow', 'boing', 'pop'], sticker: ['boing', 'comic-pow'], slam: ['comic-pow', 'bonk', 'punch'], title: ['comic-pow', 'whoosh-hit'], punch: ['comic-pow', 'punch'], rise: ['riser-short'], land: ['comic-pow', 'boom'] },
    cyber: { ...BASE, glitch: ['glitch-zap', 'static', 'warp'], slice: ['glitch-zap', 'hud-scan'], zoom: ['warp', 'whoosh-fast'], broll: ['hud-scan', 'glitch-zap'], pop: ['hud-beep', 'blip'], slam: ['bass-pulse', 'hit-acid'], title: ['hud-scan', 'sub-hit'], click: ['hud-beep', 'data-chirp'], list: ['hud-beep'], stat: ['data-chirp', 'level-up'], rise: ['hud-scan', 'riser-dramatic'], land: ['sub-drop', 'bass-pulse'] },
    y2k: { ...BASE, glitch: ['glitch', 'warp'], whip: ['whip-whoosh', 'pshew'], broll: ['pshew', 'glitch'], pop: ['bubble-pop', 'pop-in', 'blip'], sticker: ['bubble-pop', 'boing'], slam: ['hit-acid', 'slam'], title: ['shimmer-sweep', 'whoosh-hit'], click: ['blip', 'tap'], rise: ['shimmer-sweep', 'riser-short'], land: ['hit-acid', 'sub-hit'] },
    offer: { ...BASE, zoom: ['whoosh-fast', 'zoom-in'], flash: ['camera', 'hit'], broll: ['whoosh-fast', 'swipe'], pop: ['pop-in', 'notify'], slam: ['whoosh-hit', 'hit'], title: ['whoosh-hit', 'sub-hit'], stat: ['ka-ching', 'coin'], money: ['ka-ching', 'cash', 'coin-drop'], click: ['tap', 'notify'], rise: ['riser-short'], land: ['ka-ching', 'hit'], end: ['buy-chime', 'success'] },
    monochrome: { ...BASE, ...quiet, whip: ['whoosh-soft'], blur: ['whoosh-soft', 'air-rise'], broll: ['whoosh-soft'], pop: [], slam: ['sub-hit'], title: ['impact-deep', 'sub-hit'], click: [], list: [], punch: [], rise: ['air-rise'], land: ['impact-deep'], end: [] },
    proof: { ...BASE, slide: ['swipe-ui', 'slide-in'], broll: ['swipe-ui', 'swish'], pop: ['notify', 'pop-soft', 'ui-on'], stat: ['success', 'ding', 'coin'], click: ['notify', 'tap'], list: ['notify'], slam: ['thump'], title: ['notify', 'pop'], rise: ['riser-short'], land: ['thump', 'success'], end: ['success', 'ui-done'] },
    specs: { ...BASE, ...quiet, slide: ['swipe-ui', 'slide-in'], wipe: ['swipe'], shutter: ['shutter', 'typing'], broll: ['swipe-ui', 'shutter'], pop: ['typing', 'blip'], slam: ['clank', 'thump'], title: ['typewriter-key', 'sub-hit'], click: ['typing', 'tick'], list: ['typing'], stat: ['data-chirp', 'ding'], rise: ['riser-short'], land: ['thump'] },
  };
}
