// 6.0: the ten GlobalStylePreset archetypes (spec section 1 and the values file). Each is a whole way of editing:
// cut pacing and silence, B-roll share, caption typography and its ceilings, how things move (curves, springs, a
// stepped frame rate), the colour look, the transitions it uses and the ones it bans, its audio signature (where the
// bed sits under the voice, how the sidechain breathes, how many effects a second), and its safe zone.
//
// Each archetype is registered as a style (styles.js STYLES, its grade and its sound kit), so the editor's pass, the
// preview and the export treat it like any style; applyArchetype() then lays its own settings on a timeline
// (`tl.archetype`): the caption look, the colour pipeline, the audio mix, the punch-in ceiling, the effect budget,
// the banned transitions. presetSchema() writes it as the schema's globalStylePreset (schemaVersion 1.0.0).
import { STYLES, GRADES, GRADE_LABELS, SOUND_KITS } from './styles.js';
import { cleanLook } from './captionlook.js';
import { MIX_PROFILE } from '../audio/buses.js';
import { SAFE_ZONES, DEFAULT_ZONE } from '../engine/safezones.js';
import { BEZIERS, SPRINGS } from '../engine/motionmath.js';
import { LOOKS } from '../engine/grade.js';

const T = (t) => t; // (a marker for the spec's own words in labels)

/** The ten archetypes. Times in seconds, levels in dBFS (or LUFS where said), shares 0-1, sizes in px at 1080. */
export const ARCHETYPES = {
  hormozi: {
    label: T('Hormozi 9:16'), blurb: 'Dense captions, hard cuts every 1.2-2.5 s, bright accents, punchy sound.', aspect: '9:16', fps: [30, 60],
    cutSec: [1.2, 2.5], stripSilenceMs: 300, wordUpdateSec: [0.25, 0.6], brollShare: [0.25, 0.45], captionUptime: [0.95, 1],
    type: { font: 'Montserrat', alt: ['Poppins', 'Anton'], weight: 900, case: 'upper', tracking: [-0.02, 0], color: '#FFFFFF', accents: ['#22C55E', '#FACC15', '#06B6D4'], strokePx: [7, 10], shadow: { offsetPx: [0, 4], blurPx: [8, 12], alpha: [0.8, 0.9] }, wordsPerFrame: [1, 4], cpl: 15, lines: 2, captionY: 0.68, mode: 'pop' },
    motion: { enter: 'easeOutExpo', spring: 'captionPop', activeWordScale: [1.15, 1.25], activeWordFrames: [4, 6], punchIn: [1.15, 1.2], posterizeFps: null },
    color: { look: 'clean_high_contrast', grain: 0 },
    transitions: { use: ['cut', 'cut', 'cut', 'zoom-through', 'whip-left'], ban: [] },
    audio: { musicDbFS: [-30, -24], sidechainRatio: [6, 8], attackMs: [10, 20], releaseMs: [300, 400], sfxPerSec: [0.3, 0.5] },
    base: 'creator', kit: 'creator', camera: 'snap',
  },
  documentary: {
    label: T('Documentary'), blurb: 'Breathing room, archival B-roll and parallax, moody grade with 35 mm grain.', aspect: 'any', fps: [24, 30],
    cutSec: [2.5, 5], resetSec: [3, 6], brollShare: [0.55, 0.75],
    type: { font: 'Playfair Display', alt: ['Bebas Neue'], body: 'Montserrat', weight: 700, case: 'sentence', color: '#F4EFE6', accents: ['#E8B86D'], strokePx: [0, 0], shadow: { offsetPx: [0, 0], blurPx: [20, 40], alpha: [0.35, 0.5] }, wordsPerFrame: [3, 6], cpl: 25, lines: 2, captionY: 0.78, mode: 'clean' },
    motion: { enter: 'easeInOutCubic', alt: 'easeOutExpo', spring: 'docDrift', pushPerSec: [0.02, 0.04], posterizeFps: null },
    color: { look: 'moody_documentary', grain: [0.2, 0.35], vignette: 0.25, leaks: 'screen' },
    transitions: { use: ['cut', 'cut', 'cut', 'luma-fade', 'light-leak'], ban: ['glitch', 'smash', 'spin'] },
    audio: { musicDbFS: [-28, -22], visualBeatsDbFS: -12, sfxDbFS: [-20, -14], sidechainRatio: [6, 8], attackMs: [20, 40], releaseMs: [500, 800], sfxPerSec: [0.05, 0.2] },
    base: 'documentary', kit: 'formal', camera: 'drift',
  },
  essay: {
    requiresVoiceover: true, // 6.1: made for a voiceover (src/voice/resolver.js narrates it when nobody speaks)
    label: T('Video Essay 16:9'), blurb: 'Maps, documents and charts on scanned paper; 12 fps stepped graphics; highlighter swipes.', aspect: '16:9', fps: [24, 24],
    cutSec: [3, 6], revealSec: [1.5, 5], brollShare: [0.75, 0.95],
    type: { font: 'Montserrat', alt: ['Playfair Display'], weight: 800, case: 'upper', color: '#1C1917', accents: ['#FFE45C'], strokePx: [0, 0], shadow: { offsetPx: [0, 0], blurPx: [0, 0], alpha: [0, 0] }, wordsPerFrame: [2, 6], widthShare: [0.07, 0.08], cpl: 42, lines: 2, captionY: 0.84, mode: 'clean' },
    motion: { enter: 'easeOutCubic', spring: 'crispSettle', posterizeFps: 12, highlightFramesAt24: [6, 8], highlightHoldSec: 1.5, trimPathFramesAt24: [8, 15], chartBuildSec: [1, 2], docZoomSec: [2, 4], mapRouteSec: [2, 5], parallax: [0.05, 0.1], paperWiggle: 'wiggle(2,3)' },
    color: { look: null, paper: { colors: 2, highlightContrast: 13 }, textures: { count: [5, 6], cyclePerSec: [2, 3], blend: 'multiply' }, edgeBlurPx: 3.5 },
    transitions: { use: ['cut', 'cut', 'mask-wipe', 'paper-tear'], ban: ['glitch', 'zoom-through'] },
    audio: { voDbFS: [-12, -8], musicDbFS: [-30, -24], sidechainRatio: [6, 8], attackMs: [20, 30], releaseMs: [400, 600], sfxPerSec: [0.1, 0.3], foley: 'paper' },
    base: 'essay', kit: 'essay', camera: 'push',
  },
  tech: {
    label: T('Clean Tech'), blurb: 'Screen captures and UI callouts, chapter cards, MD3 motion, crisp and grain-free.', aspect: 'any', fps: [30, 60],
    cutSec: [2.5, 5], chapterEverySec: [60, 180], brollShare: [0.35, 0.55],
    type: { font: 'Inter', alt: ['Montserrat'], weight: 700, case: 'sentence', color: '#FFFFFF', accents: ['#3B82F6'], strokePx: [0, 0], shadow: { offsetPx: [0, 2], blurPx: [8, 12], alpha: [0.4, 0.5] }, wordsPerFrame: [3, 5], cpl: 25, lines: 2, captionY: 0.8, mode: 'clean' },
    motion: { enter: 'emphasizedDecelerate', enterMs: [250, 350], exit: 'emphasizedAccelerate', exitMs: [150, 200], spring: 'criticalUI', punchIn: [1.12, 1.18], zoomPerSec: [0.015, 0.025], posterizeFps: null },
    color: { look: 'clean_high_contrast', grain: 0 },
    transitions: { use: ['cut', 'cut', 'cut', 'morph', 'mask-wipe'], ban: ['glitch', 'burn', 'light-leak', 'paper-tear'] },
    audio: { dialogueHpfHz: 80, dialogueRatio: 3, musicDbFS: [-30, -24], uiClickDbFS: [-20, -16], sidechainRatio: [6, 8], attackMs: [10, 20], releaseMs: [400, 500], sfxPerSec: [0.1, 0.3] },
    base: 'explainer', kit: 'explainer', camera: 'punch',
  },
  collage: {
    label: T('Collage'), blurb: 'Cut-outs on paper, posterized stop motion, torn-paper transitions, boom-bap and Foley.', aspect: 'any', fps: [24, 30],
    cutSec: [1.5, 3.5], textureCyclesPerSec: [2, 3], brollShare: [0.65, 0.9],
    type: { font: 'Permanent Marker', alt: ['Bangers'], weight: 400, case: 'upper', color: '#1C1917', accents: ['#E5DEC9'], strokePx: [0, 0], shadow: { offsetPx: [3, 6], blurPx: [4, 8], alpha: [0.4, 0.6] }, wordsPerFrame: [1, 3], cpl: 20, lines: 2, captionY: 0.72, mode: 'pop' },
    motion: { enter: 'easeOutBack', spring: 'bouncy', posterizeFps: 12, shutterAngleDeg: 0, jitterDeg: [1, 3], jitterPx: [3, 8], paper: ['#F3EFE6', '#E5DEC9', '#1C1917'], videoOverPaper: { alpha: 0.85, blend: 'multiply' } },
    color: { look: 'vintage_film', grain: 0.28 },
    transitions: { use: ['cut', 'paper-tear', 'paper-tear', 'cut'], tearFramesAt30: [15, 30], ban: ['whip-left', 'whip-right', 'zoom-through', 'camera-blur'] },
    audio: { musicDbFS: [-16, -12], foleyDbFS: [-16, -12], sidechainRatio: [6, 8], attackMs: [10, 20], releaseMs: [300, 400], sfxPerSec: [0.3, 0.5] },
    base: 'zine', kit: 'zine', camera: 'static',
  },
  mrbeast: {
    label: T('MrBeast'), blurb: 'Stakes up front, counters and timers, punch-ins to 130 %, risers into impacts.', aspect: 'any', fps: [30, 60],
    cutSec: [1.5, 3.5], cutLaterSec: [4, 7], promiseBySec: [5, 30], stakesByMin: [1, 3], rehookSec: 180, exit: 'abrupt', brollShare: [0.4, 0.65],
    type: { font: 'Montserrat', alt: ['Anton'], weight: 900, case: 'upper', color: '#FFFFFF', accents: ['#22C55E', '#EF4444', '#FACC15'], strokePx: [6, 10], shadow: { offsetPx: [0, 4], blurPx: [8, 12], alpha: [0.8, 0.9] }, wordsPerFrame: [2, 4], cpl: 18, lines: 2, captionY: 0.68, mode: 'pop' },
    motion: { enter: 'easeOutExpo', spring: 'captionPop', enterFrames: [5, 10], punchIn: [1.15, 1.25], posterizeFps: null },
    color: { look: 'clean_high_contrast', satBoost: [0.1, 0.2], grain: 0 },
    transitions: { use: ['cut', 'cut', 'whip-left', 'whip-right', 'zoom-through', 'glitch'], ban: [] },
    audio: { musicDbFS: [-28, -24], riserSec: [1.5, 2.5], preImpactPocketFrames: [2, 4], sidechainRatio: [8, 10], attackMs: [10, 20], releaseMs: [300, 400], sfxPerSec: [0.3, 0.5] },
    base: 'energy', kit: 'energy', camera: 'beat',
  },
  talking: {
    label: T('Talking Head Plus'), blurb: '90 % hard cuts, punch-in every few cuts, clean lower thirds, proof B-roll, room tone.', aspect: 'any', fps: [24, 30],
    cutSec: [3, 7], trimSilenceSec: [0.3, 0.5], punchEveryCuts: [2, 4], brollShare: [0.15, 0.3], brollShotSec: [2.5, 4],
    lowerThird: { fadeMs: [200, 300], primaryPx: [52, 60], secondaryPx: [40, 48], widthShare: [0.6, 0.5], downShare: [0.7, 0.85], wideFontPx: [30, 48] },
    type: { font: 'Inter', alt: ['Montserrat', 'Helvetica Neue'], weight: 600, case: 'sentence', color: '#FFFFFF', accents: ['#FFD400'], strokePx: [0, 0], shadow: { offsetPx: [0, 2], blurPx: [6, 10], alpha: [0.5, 0.6] }, wordsPerFrame: [3, 5], cpl: 25, lines: 2, captionY: 0.78, mode: 'clean', bounce: false },
    motion: { enter: 'easeOutCubic', spring: 'criticalUI', punchIn: [1.08, 1.2], morphFrames: [10, 20], posterizeFps: null },
    color: { look: null, grain: 0 },
    transitions: { use: ['cut', 'cut', 'cut', 'cut', 'cut', 'cut', 'cut', 'cut', 'cut', 'morph'], hardCutShare: 0.9, ban: ['glitch', 'whip-left', 'whip-right', 'spin', 'paper-tear'] },
    audio: { dialogueDbFS: [-12, -6], roomToneLoopSec: [5, 30], musicDbFS: [-35, -28], sidechainRatio: [6, 8], attackMs: [20, 30], releaseMs: [500, 700], sfxPerSec: [0.05, 0.15] },
    base: 'podcast', kit: 'podcast', camera: 'punch',
  },
  cinematic: {
    label: T('Cinematic'), blurb: 'Motion B-roll, teal and orange or print film, wide-tracked titles, speed ramps, sub drops.', aspect: 'any', fps: [24, 60],
    cutSec: [1.5, 4.5], brollShare: [0.85, 1], textShare: [0, 0.1],
    type: { font: 'Bebas Neue', alt: ['Playfair Display'], weight: 400, case: 'upper', tracking: [0.2, 0.4], color: '#F4EFE6', accents: ['#E8B86D'], strokePx: [0, 0], shadow: { offsetPx: [0, 0], blurPx: [0, 0], alpha: [0, 0] }, fadeMs: [600, 1000], wordsPerFrame: [2, 5], cpl: 25, lines: 1, captionY: 0.82, mode: 'clean' },
    motion: { enter: 'easeInOutCubic', spring: 'docDrift', velocity: { slow: [0.2, 0.5], burst: [5, 40] }, shutterAngleDeg: 180, posterizeFps: null },
    color: { look: 'teal_orange', alt: 'vintage_film', shadowsHue: [185, 200], highlightsHue: [25, 40], grain: [0.2, 0.4] },
    transitions: { use: ['cut', 'camera-blur', 'zoom-through', 'luma-fade', 'burn'], ban: ['glitch', 'paper-tear', 'spin'] },
    audio: { droneDbFS: [-28, -22], whoosh: 'doppler', subDropHz: [55, 70], musicDbFS: [-28, -22], sidechainRatio: [6, 8], attackMs: [20, 40], releaseMs: [500, 800], sfxPerSec: [0.1, 0.3] },
    base: 'cinematic', kit: 'cinematic', camera: 'drift',
  },
  kinetic: {
    requiresVoiceover: true, // 6.1: made for a voiceover (src/voice/resolver.js narrates it when nobody speaks)
    label: T('Kinetic / Beat'), blurb: 'Music first: cuts a frame or two before the beat, procedural type, two or three colours.', aspect: 'any', fps: [30, 60],
    bpm: [100, 130], cutEarlyFrames: [0, 2], typeShare: [0.8, 1],
    type: { font: 'Unbounded', alt: ['Syne', 'Archivo Black'], weights: [400, 900], scaleRatio: 3, case: 'upper', color: '#FAFAFA', bg: '#0B0B0D', accents: ['#FF3B30'], minContrast: 7, strokePx: [0, 0], shadow: { offsetPx: [0, 0], blurPx: [0, 0], alpha: [0, 0] }, wordsPerFrame: [1, 3], cpl: 15, lines: 2, captionY: 0.5, mode: 'slam' },
    motion: { enter: 'easeOutExpo', alt: 'easeInOutExpo', enterFrames: [4, 10], beatSyncedLayersMax: 1, spring: 'crispSettle', posterizeFps: null },
    color: { look: null, grain: 0 },
    transitions: { use: ['cut', 'cut', 'whip-left', 'glitch', 'zoom-through'], ban: [] },
    audio: { musicFirst: true, musicLufs: [-14, -10], truePeakMax: -1, clicks: 'dry', sidechainRatio: [6, 6], attackMs: [10, 10], releaseMs: [300, 300], sfxPerSec: [0.2, 0.5] },
    base: 'hypercut', kit: 'hypercut', camera: 'beat',
  },
  lofi: {
    label: T('Lo-fi / Raw'), blurb: 'Natural pauses kept, cozy lifted blacks and grain, slow dissolves, no whips or glitches.', aspect: 'any', fps: [24, 30],
    cutSec: [3, 7], ugcCutSec: [4, 12], textShare: [0, 0.2], brollShare: [0, 0.4], keepPauses: true,
    type: { font: 'Caveat', alt: ['DM Sans'], weight: 400, case: 'lower', color: '#F4EFE6', accents: ['#E8B86D'], strokePx: [0, 0], shadow: { offsetPx: [0, 1], blurPx: [4, 8], alpha: [0.4, 0.5] }, wordsPerFrame: [3, 6], cpl: 25, lines: 2, captionY: 0.8, mode: 'clean' },
    motion: { enter: 'easeInOutCubic', spring: 'docDrift', dissolveFrames: [18, 30], posterizeFps: null },
    color: { look: 'vintage_film', grain: [0.2, 0.5], bloom: 'screen', liftedBlacks: true },
    transitions: { use: ['cut', 'cut', 'fade', 'luma-fade'], ban: ['whip-left', 'whip-right', 'spin', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'glitch', 'slide-blur', 'zoom-blur', 'smash'] },
    audio: { musicDbFS: [-26, -20], ambientFoley: true, sidechainRatio: [6, 6], attackMs: [30, 50], releaseMs: [600, 800], sfxPerSec: [0, 0.1] },
    base: 'lofi', kit: 'lofi', camera: 'static',
  },
};
export const ARCHETYPE_IDS = Object.keys(ARCHETYPES);
const mid = (r, d) => (Array.isArray(r) ? (r[0] + r[1]) / 2 : r != null ? r : d);
export const archetypeStyleId = (id) => `arch-${id}`;
export const isArchetypeStyle = (id) => typeof id === 'string' && id.startsWith('arch-') && !!ARCHETYPES[id.slice(5)];

// ---- registered as styles --------------------------------------------------------------------------------------
for (const [id, a] of Object.entries(ARCHETYPES)) {
  const base = STYLES[a.base] || STYLES.clean;
  const sid = archetypeStyleId(id);
  const gid = `${sid}-grade`;
  // The colour look is the colour pipeline's (engine/grade.js): the style's own grade only adds texture.
  GRADES[gid] = { contrast: 1, saturation: 1, brightness: 1, warmth: 0, vignette: a.color.vignette || 0, grain: 0, letterbox: false };
  GRADE_LABELS[gid] = `${a.label} grade`;
  if (!SOUND_KITS[a.kit]) SOUND_KITS[a.kit] = SOUND_KITS.default;
  const [c0, c1] = a.cutSec || [3, 6];
  STYLES[sid] = {
    ...base,
    name: a.label, blurb: a.blurb, group: 'archetype', tags: `${c0}-${c1} s cuts · ${a.type.font} ${a.type.weight} · ${a.color.look ? LOOKS[a.color.look].label : 'natural colour'}`,
    paceRange: { tall: [c0, c1], wide: [c0 * 1.15, c1 * 1.15] }, pace: Math.round(((c0 + c1) / 5) * 100) / 100,
    camera: a.camera, captions: a.type.mode, captionChunk: Math.min(5, Math.max(1, Math.round(mid(a.type.wordsPerFrame, 3)))), captionCase: a.type.case === 'upper' ? 'upper' : 'sentence', captionFont: a.type.font,
    grade: gid, kit: a.kit, cuts: a.transitions.use.slice(), broll: { ...(base.broll || {}), t: a.transitions.use.filter((t) => t !== 'cut').slice(0, 3).concat('cut') },
    brollRate: mid(a.brollShare, 0.3) >= 0.7 ? 'max' : mid(a.brollShare, 0.3) >= 0.45 ? 'rich' : mid(a.brollShare, 0.3) >= 0.25 ? 'balanced' : 'light',
    sound: Math.min(1, Math.max(0.2, mid(a.audio.sfxPerSec, 0.3) * 2)),
    tight: a.keepPauses ? [0.3, 0.5] : c0 < 2 ? [0.08, 0.12] : c0 < 3 ? [0.14, 0.2] : [0.2, 0.3],
    punch: a.motion.punchIn ? a.motion.punchIn[0] : base.punch,
    archetype: id,
  };
}

/** An archetype by id (also accepted: its style id "arch-…"), or null. */
export function archetypeOf(id) {
  const k = typeof id === 'string' && id.startsWith('arch-') ? id.slice(5) : id;
  return ARCHETYPES[k] ? { id: k, ...ARCHETYPES[k] } : null;
}

/** The look keys an archetype sets (through the look's own gate, captionlook.js cleanLook). */
export function archetypeLook(a, { width = 1080, height = 1920 } = {}) {
  const t = a.type;
  return {
    ...cleanLook({
      captionMode: t.mode, captionFont: t.font, captionWeight: Math.round(t.weight / 100) * 100, captionCase: t.case === 'lower' ? 'lower' : t.case === 'upper' ? 'upper' : 'sentence',
      captionPerLine: Math.max(1, Math.min(8, Math.round(mid(t.wordsPerFrame, 3) / Math.max(1, t.lines === 1 ? 1 : 1)))), captionLines: Math.min(2, t.lines || 2),
      captionCpl: Math.min(t.cpl || 25, width > height * 1.2 ? 42 : 25), captionColor: t.color, captionActive: t.accents[0], ...(t.accents[1] ? { captionActive2: t.accents[1] } : {}), ...(t.accents[2] ? { captionActive3: t.accents[2] } : {}),
      captionStroke: mid(t.strokePx, 0), captionStrokeColor: '#000000', captionShadow: mid(t.shadow.alpha, 0), captionY: t.captionY,
      colorLook: a.color.look || '', autoGrade: true, scrimFallback: true,
    }),
    accent: t.accents[0], ink: t.color, heading: t.font, body: t.body || t.font, upper: t.case === 'upper',
    ...(a.motion.posterizeFps ? { posterizeFps: a.motion.posterizeFps } : {}),
  };
}

/**
 * A timeline with an archetype laid on it: its style, its caption look, its colour pipeline, its audio mix, its
 * punch-in ceiling, its effect budget, its banned transitions and its safe zone. Returns a new timeline; the one
 * given is not touched. Applying another archetype replaces this one's settings (one click, and back again).
 */
export function applyArchetype(tl, id) {
  const a = archetypeOf(id);
  if (!a || !tl) return tl;
  const W = tl.width || 1080, H = tl.height || 1920;
  const look = { ...(tl.look || {}) };
  // The settings an archetype owns are taken off first, so switching from one to another leaves nothing behind.
  for (const k of ['captionMode', 'captionFont', 'captionWeight', 'captionCase', 'captionPerLine', 'captionLines', 'captionCpl', 'captionColor', 'captionActive', 'captionActive2', 'captionActive3', 'captionStroke', 'captionStrokeColor', 'captionShadow', 'captionY', 'colorLook', 'autoGrade', 'scrimFallback', 'posterizeFps', 'captionPreset']) delete look[k];
  const own = archetypeLook(a, { width: W, height: H });
  const next = { ...tl, style: archetypeStyleId(a.id), archetype: a.id, look: { ...look, ...own } };
  const tall = H > W * 1.2;
  if (tall && !(tl.safeZone && SAFE_ZONES[tl.safeZone])) next.safeZone = DEFAULT_ZONE['9:16'];
  // Audio: the bed's level under the voice (as loudness), the sidechain, the effect budget.
  const music = a.audio.musicLufs ? mid(a.audio.musicLufs) : mid(a.audio.musicDbFS, -25) + 1;
  next.audioMix = {
    loudness: (tl.audioMix && tl.audioMix.loudness) || 'standard',
    musicLufs: Math.round(music * 10) / 10,
    buses: { A2_music: { sidechain: { ratio: mid(a.audio.sidechainRatio, 8), attackMs: mid(a.audio.attackMs, 20), releaseMs: mid(a.audio.releaseMs, 500) } } },
  };
  next.sfxPerSec = a.audio.sfxPerSec ? a.audio.sfxPerSec[1] : 0.5;
  next.punchCap = a.motion.punchIn ? Math.min(1.25, a.motion.punchIn[1]) : undefined;
  if (next.punchCap === undefined) delete next.punchCap;
  next.bannedTransitions = (a.transitions.ban || []).slice();
  return next;
}

/** The schema's globalStylePreset (1.0.0) for an archetype on a canvas. */
export function presetSchema(id, { width = 1080, height = 1920, fps = 30, safeZone = '' } = {}) {
  const a = archetypeOf(id) || archetypeOf('hormozi');
  const t = a.type;
  const tall = height > width * 1.2;
  const zoneId = safeZone && SAFE_ZONES[safeZone] ? safeZone : tall ? DEFAULT_ZONE['9:16'] : DEFAULT_ZONE['16:9'];
  const z = SAFE_ZONES[zoneId];
  const enter = BEZIERS[a.motion.enter] || BEZIERS.easeOutExpo;
  const sp = SPRINGS[a.motion.spring] || SPRINGS.captionPop;
  return {
    presetId: a.id,
    canvas: { width, height, aspectRatio: tall ? '9:16' : width > height * 1.2 ? '16:9' : '1:1', fps, timebase: fps },
    safeZoneProfile: { target: zoneId, marginsPx: { top: z.top, bottom: z.bottom, left: z.left, right: z.right }, paidAdStrictMode: !!z.paid, faceOcclusionIoUMax: 0 },
    colorPipeline: {
      workingSpace: 'Rec.709', autoLogCST: true, skinToneGuardrail: { vectorscopeAngleDeg: 123, toleranceDeg: 8, labBMinusAMax: 15 },
      lookPreset: a.color.look || 'none',
      textureOverlays: mid(a.color.grain, 0) > 0 ? [{ assetId: 'grain_35mm_prores', blendMode: 'SoftLight', opacity: Math.round(mid(a.color.grain, 0) * 100) / 100, enabled: true }] : [],
    },
    typographyTokens: {
      primaryFont: t.font, weight: t.weight, casing: t.case === 'upper' ? 'uppercase' : t.case === 'lower' ? 'lowercase' : 'sentence', sizePx: Math.round(84 * (tall ? 1 : 0.75)),
      maxWordsPerFrame: Array.isArray(t.wordsPerFrame) ? t.wordsPerFrame[1] : 3, maxLines: Math.min(2, t.lines || 2), maxCharsPerLine: t.cpl, maxCPS: 20,
      baseColor: t.color, accentColors: t.accents.slice(), stroke: { color: '#000000', widthPx: mid(t.strokePx, 0) },
      dropShadow: { offsetX: 0, offsetY: mid(t.shadow.offsetPx, 0), blurPx: mid(t.shadow.blurPx, 0), color: `rgba(0,0,0,${mid(t.shadow.alpha, 0).toFixed(2)})` },
      scrimFallback: { enabled: true, minContrastRatio: 4.5, blackAlphaFloor: 0.56 },
    },
    motionTokens: {
      shutterAngleDeg: a.motion.shutterAngleDeg != null ? a.motion.shutterAngleDeg : 180, motionBlurSamples: 10, disableBlurOnSmallTextPx: 60, posterizeFps: a.motion.posterizeFps || null,
      enterCurve: { type: 'cubic-bezier', points: enter.points.slice() }, exitCurve: { type: 'cubic-bezier', points: BEZIERS.emphasizedAccelerate.points.slice(), durationRatio: 0.5 },
      captionPopSpring: { mass: sp.m, stiffness: sp.k, damping: sp.c, overshootClamping: false },
    },
    pacingBudget: {
      silenceRemoval: { thresholdDb: -35, sliceWindowMs: 40, minSilenceMs: a.stripSilenceMs || 350, minSpeechBlipMs: 500, leftPaddingMs: 20, rightPaddingMs: 160, zeroCrossingSnapMs: 5, edgeFadeMs: 12 },
      targetAslSec: (a.cutSec || [3, 6]).slice(), maxStaticStretchSec: 4.5, maxPunchInScale: a.motion.punchIn ? Math.min(1.25, a.motion.punchIn[1]) : 1.12, maxSfxPerSec: a.audio.sfxPerSec ? a.audio.sfxPerSec[1] : 0.5,
    },
    audioMixProfile: {
      targetIntegratedLUFS: MIX_PROFILE.targetIntegratedLUFS, maxTruePeakDbTP: MIX_PROFILE.maxTruePeakDbTP, targetLRA: MIX_PROFILE.targetLRA.slice(),
      buses: {
        A1_dialogue: { targetAvgDbFS: (a.audio.dialogueDbFS || [-12, -6]).slice(), highpassHz: a.audio.dialogueHpfHz || 80, compThresholdDb: -18, compRatio: a.audio.dialogueRatio || 3 },
        A2_music: { duckUnderDialogueDbFS: (a.audio.musicDbFS || [-28, -22]).slice(), sidechain: { keyBus: 'A1_dialogue', thresholdLinear: 0.03, ratio: mid(a.audio.sidechainRatio, 8), attackMs: mid(a.audio.attackMs, 20), releaseMs: mid(a.audio.releaseMs, 500) }, vocalCarveEQ: { freqHz: 2200, q: 1.2, gainDb: -3.5, midSideMode: 'mid_only' } },
        A3_roomTone: { targetDbFS: -38, loopContinuous: true },
        A5_whooshes: { highpassHz: 120, targetDbFS: [-18, -12] },
        A6_impacts: { lowShelfHz: 65, lowShelfGainDb: 2.5, targetDbFS: [-12, -8] },
      },
    },
    transitions: { use: [...new Set(a.transitions.use)], ban: (a.transitions.ban || []).slice() },
  };
}
