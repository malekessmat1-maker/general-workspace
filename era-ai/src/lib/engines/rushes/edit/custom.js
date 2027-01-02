// Auto: "AI Custom Directs" (4.5). With no style picked, the edit is given a direction of its own instead of one of
// the 54: an AI invents it from the footage and the brief (src/ai/director.js asks with directionAsk() below), or,
// with no AI, Rushes makes one here from how the footage is paced and what the brief is about. A direction sets the
// same eleven parts a style does, but freely: any rhythm, camera, caption look and layout, pair of the bundled
// fonts, palette, grade (one of ours, warmed, cooled, saturated or not), plate, B-roll amount and framing,
// transitions, title entrance and sound, mixed in ways none of the 54 combine them.
//
// A direction becomes a style at run time (registerDirection): it is added to STYLES under an id of its own
// ("custom-…") with its own sound kit and grade, so everything that works with a style works with it. The
// project keeps the direction (project.custom) and every take keeps a copy (edit.custom), so it comes back when a
// project is opened again.
import { STYLES, STYLE_IDS, SOUND_KITS, GRADES, GRADE_LABELS, CAMERA_LABELS, paceFor, cameraOf } from './styles.js';
import { MOTION_FOR, MOTION_IDS } from '../engine/mstyle.js';
import { CAPTION_MODES, TEXT_MODES, CAPTION_LABELS, TEXT_LABELS } from '../engine/kit-base.js';
import { TRANSITIONS } from '../engine/timeline.js';
import { FONT_LIST } from '../ai/guide.js';

export const AUTO = 'auto';
export const isAuto = (id) => id === AUTO;
export const isCustom = (id) => typeof id === 'string' && id.startsWith('custom-');

// ---- what a direction may say ---------------------------------------------------------------------------------
export const CAMERAS = ['beat', 'snap', 'snap-hold', 'punch', 'drift', 'push', 'handheld', 'static'];
export const DENSITIES = ['none', 'light', 'balanced', 'rich', 'max', 'cover'];
export const FRAMES = ['full', 'card', 'glass', 'tilt', 'blurfill', 'split', 'compare', 'pip', 'react', 'print', 'panel', 'screen'];
export const ENERGIES = { minimal: -5, light: -2, medium: 0, high: 2 };
export const PLACES = ['top', 'upper', 'center', 'lower', 'bottom'];
export const CASES = ['upper', 'sentence'];
// The fonts the person cannot read as Latin text are left out of what a direction may pick.
export const FONTS = FONT_LIST.split(',').map((s) => s.trim()).filter((f) => f && f !== 'Noto Sans Arabic' && f !== 'Cairo');
export const TITLE_ANIMS = [...new Set(STYLE_IDS.map((id) => STYLES[id].title).filter(Boolean))];
export const MUSIC_BEDS = [...new Set(STYLE_IDS.flatMap((id) => STYLES[id].music || []))];
/** Where a direction's sound comes from: the kits of the styles that already sound that way. */
export const FLAVORS = {
  soft: ['calm', 'luxury', 'portrait'], paper: ['essay', 'dossier', 'timeline'], digital: ['market', 'cyber', 'walkthrough'],
  cinematic: ['cinematic', 'anamorphic', 'golden'], hype: ['hypercut', 'energy', 'creator'], comedy: ['funny', 'reaction', 'comic'],
  tape: ['vhs', 'retro', 'lofi'], news: ['news', 'investigate', 'noircrime'], kitchen: ['kitchen', 'asmr', 'desk'],
  metal: ['fitness', 'hardware', 'specs'], street: ['voxpop', 'indie', 'ugc'], studio: ['podcast', 'keynote', 'boardroom'],
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => { const n = Number(v); return isFinite(n) ? n : d; };
const r2 = (v) => Math.round(v * 100) / 100;
const pick = (list, v, d) => (list.includes(v) ? v : d);
const hex = (v, d) => (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v.trim()) ? '#' + v.trim().replace(/^#/, '').toUpperCase() : d);
const hashOf = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
function rng(seed) {
  let x = parseInt(hashOf(seed), 36) || 1;
  return () => { x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const fontOf = (v, d) => { const f = FONTS.find((x) => x.toLowerCase() === String(v || '').trim().toLowerCase()); return f || d; };
const listOf = (v, allowed, max) => [...new Set((Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,|]/) : []).map((x) => String(x).trim()).filter((x) => allowed.includes(x)))].slice(0, max);

/** The plain base a direction is filled from where it says nothing: a clean, steady edit. */
export const BASE_DIRECTION = Object.freeze({
  name: 'Custom direction', summary: 'An edit made for this video.', pace: [1.6, 3.4], camera: 'punch',
  captions: { look: 'pop', words: 3, size: 1, case: 'upper', place: 'bottom' }, fonts: { heading: 'Archivo', body: 'Inter' },
  palette: { background: '#0D0F14', text: '#FFFFFF', accent: '#FFC83D' }, grade: { base: 'natural', warmth: 0, saturation: 1, contrast: 1, grain: 0 },
  plate: 'plain', broll: { amount: 'balanced', framing: ['full', 'card'] }, transitions: ['cut', 'fade'], titles: 'rise',
  sound: { energy: 'medium', flavour: 'studio' }, music: 'corporate', kind: '',
});

/**
 * A direction made safe: every part within what the engine can do, anything missing or not understood taken from
 * `base`. Accepts what an AI writes (with its own names for things: "look", "background", "amount"...).
 */
export function cleanDirection(raw, base = BASE_DIRECTION) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const b = base || BASE_DIRECTION;
  const cap = r.captions && typeof r.captions === 'object' ? r.captions : {};
  const fonts = r.fonts && typeof r.fonts === 'object' ? r.fonts : {};
  const pal = r.palette && typeof r.palette === 'object' ? r.palette : {};
  const gr = typeof r.grade === 'string' ? { base: r.grade } : r.grade && typeof r.grade === 'object' ? r.grade : {};
  const br = r.broll && typeof r.broll === 'object' ? r.broll : {};
  const snd = typeof r.sound === 'string' ? { energy: r.sound } : r.sound && typeof r.sound === 'object' ? r.sound : {};
  const pace = Array.isArray(r.pace) ? r.pace : typeof r.pace === 'number' ? [r.pace * 0.7, r.pace * 1.4] : b.pace;
  const p0 = clamp(num(pace[0], b.pace[0]), 0.6, 6), p1 = clamp(num(pace[1], b.pace[1]), p0 + 0.3, 8);
  const heading = fontOf(fonts.heading, b.fonts.heading), body = fontOf(fonts.body, b.fonts.body);
  const transitions = listOf(r.transitions, TRANSITIONS, 5);
  const framing = listOf(br.framing ?? br.frames, FRAMES, 4);
  const flavour = Object.keys(FLAVORS).includes(snd.flavour ?? snd.flavor) ? (snd.flavour ?? snd.flavor) : b.sound.flavour;
  return {
    name: String(r.name || b.name).replace(/\s+/g, ' ').trim().slice(0, 48) || b.name,
    summary: String(r.summary || b.summary).replace(/\s+/g, ' ').trim().slice(0, 200) || b.summary,
    pace: [r2(p0), r2(p1)],
    camera: pick(CAMERAS, r.camera, b.camera),
    captions: {
      look: pick(CAPTION_MODES, cap.look ?? cap.mode ?? cap.motion, b.captions.look),
      words: clamp(Math.round(num(cap.words ?? cap.chunk, b.captions.words)), 1, 5),
      size: r2(clamp(num(cap.size, b.captions.size), 0.75, 1.25)),
      case: pick(CASES, cap.case, b.captions.case),
      place: pick(PLACES, cap.place ?? cap.position, b.captions.place),
      ...(cap.font && fontOf(cap.font, '') ? { font: fontOf(cap.font, '') } : {}),
    },
    fonts: { heading, body },
    palette: { background: hex(pal.background ?? pal.bg, b.palette.background), text: hex(pal.text ?? pal.ink, b.palette.text), accent: hex(pal.accent, b.palette.accent) },
    grade: {
      base: pick(Object.keys(GRADES).filter((g) => !g.startsWith('custom-')), gr.base ?? gr.name, b.grade.base),
      warmth: r2(clamp(num(gr.warmth, b.grade.warmth), -0.3, 0.3)),
      saturation: r2(clamp(num(gr.saturation, b.grade.saturation), 0, 1.6)),
      contrast: r2(clamp(num(gr.contrast, b.grade.contrast), 0.8, 1.35)),
      grain: r2(clamp(num(gr.grain, b.grade.grain), 0, 0.35)),
    },
    plate: pick(TEXT_MODES, r.plate, b.plate),
    broll: { amount: pick(DENSITIES, br.amount ?? br.density, b.broll.amount), framing: framing.length ? framing : [...b.broll.framing] },
    transitions: transitions.length ? transitions : [...b.transitions],
    titles: pick(TITLE_ANIMS, r.titles ?? r.title, b.titles),
    sound: { energy: pick(Object.keys(ENERGIES), snd.energy, b.sound.energy), flavour },
    music: r.music === 'none' ? 'none' : pick(MUSIC_BEDS, r.music, b.music),
    // The kind of video it was made for (one of DOMAINS, below): what its preview is filmed with.
    kind: Object.keys(DOMAINS).includes(r.kind) ? r.kind : Object.keys(DOMAINS).includes(b.kind) ? b.kind : '',
  };
}

/** The pause a direction lets stand between two sentences of a long recording, in seconds (edit/blocks.js pauseFor). */
export const pauseOfDirection = (d) => { const a = (d && d.pace && d.pace[0]) || 2; return a < 1.2 ? 0.45 : a < 2 ? 0.6 : a < 3 ? 0.8 : 1; };

// ---- a direction as a style -------------------------------------------------------------------------------------
const MOTIONS_FOR_CAMERA = { beat: ['punch-in', 'push', 'handheld'], snap: ['punch-in', 'push'], 'snap-hold': ['push', 'punch-in'], punch: ['push', 'pull', 'drift'], drift: ['drift', 'push', 'pull'], push: ['push', 'drift'], handheld: ['handheld', 'push'], static: ['push', 'pull'] };

/** The sound kit of a direction: each moment's sounds from one of the kits of its flavour, chosen by the direction itself. */
function kitOf(d) {
  const from = FLAVORS[d.sound.flavour].map((id) => SOUND_KITS[STYLES[id] ? STYLES[id].kit || id : id] || SOUND_KITS[id]).filter(Boolean);
  const base = SOUND_KITS.default;
  const r = rng(JSON.stringify(d.sound) + d.name);
  const kit = {};
  for (const ev of Object.keys(base)) {
    const src = from.length ? from[Math.floor(r() * from.length)] : base;
    kit[ev] = [...(src[ev] || base[ev] || [])];
  }
  // A quiet direction keeps its quiet: no gags, no glitches, no tills.
  if (d.sound.energy === 'minimal' || d.sound.energy === 'light') for (const ev of ['glitch', 'flash', 'sticker', 'money', 'sold', 'drop', 'up', 'punch']) kit[ev] = d.sound.energy === 'minimal' ? [] : kit[ev].slice(0, 1);
  return kit;
}

/** The grade of a direction: one of ours, turned warmer or cooler, richer or plainer, harder or softer. */
function gradeOf(d) {
  const g = { ...(GRADES[d.grade.base] || GRADES.natural) };
  g.warmth = r2(clamp((g.warmth || 0) + d.grade.warmth, -0.4, 0.4));
  g.saturation = r2(clamp((g.saturation ?? 1) * d.grade.saturation, 0, 1.7));
  g.contrast = r2(clamp((g.contrast ?? 1) * d.grade.contrast, 0.75, 1.4));
  g.grain = r2(clamp(Math.max(g.grain || 0, d.grade.grain), 0, 0.4));
  return g;
}

/** The style a direction stands for (the same fields as the styles of styles.js and styles44.js). */
export function styleOfDirection(d, id) {
  const energy = d.sound.energy;
  const [a, b] = d.pace;
  const chips = describeDirection(d).chips;
  return {
    name: d.name, group: 'auto', blurb: d.summary, tags: chips.slice(0, 3).join(' · '),
    paceRange: { tall: [a, b], wide: [r2(a * 1.25), r2(b * 1.25)] }, camera: d.camera,
    captions: d.captions.look, captionChunk: d.captions.words, captionPos: d.captions.place, captionSize: d.captions.size, captionCase: d.captions.case,
    ...(d.captions.font ? { captionFont: d.captions.font } : {}),
    text: d.plate, grade: `${id}-grade`,
    look: { ink: d.palette.text, accent: d.palette.accent, bg: d.palette.background, heading: d.fonts.heading, body: d.fonts.body, upper: d.captions.case === 'upper' },
    brollRate: d.broll.amount, frames: [...d.broll.framing], framesVideo: true,
    cuts: [...d.transitions], broll: { t: d.transitions.filter((t) => t !== 'cut').slice(0, 3).concat(d.transitions.includes('cut') ? ['cut'] : []).slice(0, 3), motion: MOTIONS_FOR_CAMERA[d.camera] || ['push', 'drift'] },
    title: d.titles, music: d.music === 'none' ? [] : [d.music], sound: { minimal: 0.3, light: 0.5, medium: 0.75, high: 1 }[energy], kit: id, sfxGain: ENERGIES[energy],
    tight: a < 1.1 ? [0.08, 0.12] : a < 1.8 ? [0.14, 0.2] : [0.2, 0.3], snappy: ['beat', 'snap', 'snap-hold'].includes(d.camera), lively: energy === 'high',
    punch: d.camera === 'beat' || d.camera === 'snap' ? 1.14 : 1.1, pace: r2((a + b) / 5),
    ...(['drift', 'push', 'handheld'].includes(d.camera) ? { aMotion: d.camera } : {}),
    direction: d,
  };
}

/** Make a direction a style that works everywhere a style does. Returns its id ("custom-…"); the same direction always gets the same id. */
export function registerDirection(raw) {
  const d = cleanDirection(raw);
  const id = 'custom-' + hashOf(JSON.stringify(d));
  if (!STYLES[id]) {
    GRADES[`${id}-grade`] = gradeOf(d);
    GRADE_LABELS[`${id}-grade`] = 'Custom grade';
    SOUND_KITS[id] = kitOf(d);
    STYLES[id] = styleOfDirection(d, id);
    MOTION_FOR[id] = motionsFor(d);
  }
  return id;
}

/**
 * Make a direction a style under an id of the caller's choosing (4.7: a style learned from reference edits is a
 * direction with a grade measured from them). `grade`: the whole grade, in place of one of ours turned; `group`: where
 * the pickers show it; `more`: anything else the style should carry. The same id is made again each time (a learned
 * style that was renamed or relearned takes its new parts).
 */
export function registerDirectionAs(id, raw, { grade = null, group = 'auto', gradeLabel = 'Custom grade', more = null } = {}) {
  const d = cleanDirection(raw);
  // (Under a "custom-" name, like the grade of a direction Auto made: not one of the grades a person or an AI is offered by name.)
  const gradeId = `custom-${id}-grade`;
  GRADES[gradeId] = grade ? { ...grade } : gradeOf(d);
  GRADE_LABELS[gradeId] = gradeLabel;
  SOUND_KITS[id] = kitOf(d);
  STYLES[id] = { ...styleOfDirection(d, id), grade: gradeId, group, ...(more || {}) };
  MOTION_FOR[id] = motionsFor(d);
  return id;
}

/** The motion styles a direction's graphics are drawn from: by how fast and how bold it is. */
function motionsFor(d) {
  const fast = d.pace[0] < 1.3, calm = d.sound.energy === 'minimal' || d.pace[0] > 2.4;
  const list = fast ? ['electric', 'velocity', 'launch', 'flipboard'] : calm ? ['editorial', 'tilt'] : ['launch', 'tilt', 'editorial', 'mockup'];
  return list.filter((m) => MOTION_IDS.includes(m));
}

/** The direction behind a style id, or null for one of the 54. */
export const directionOf = (id) => (isCustom(id) && STYLES[id] && STYLES[id].direction) || null;

/** Register every direction a project or its takes carry (on opening it). */
export function registerProjectStyles(p) {
  if (!p) return;
  const all = [p.custom, ...((p.takes || []).map((t) => t && t.edit && t.edit.custom))].filter(Boolean);
  for (const d of all) { try { registerDirection(d); } catch { /* a damaged copy: the take falls back to the plain style */ } }
}

const PLATE_SHORT = { plain: 'Bare', glass: 'Frosted glass', plate: 'Dark', editorial: 'Editorial', banner: 'News banner', native: 'App-style', pill: 'Pill', paper: 'Paper', mono: 'Typed', minimal: 'Minimal', brutal: 'Brutalist', terminal: 'Terminal', comic: 'Comic', hud: 'HUD', tape: 'Tape', card: 'Soft card' };
/** What a direction is, in a line: "Fast investigative breakdown • 1.3s cuts • Sora + Space Mono • Frosted glass plates". */
export function describeDirection(raw) {
  const d = raw && raw.pace ? raw : cleanDirection(raw);
  const cut = r2((d.pace[0] + d.pace[1]) / 2);
  const chips = [
    `${cut.toFixed(1)}s cuts`,
    d.fonts.heading === d.fonts.body ? d.fonts.heading : `${d.fonts.heading} + ${d.fonts.body}`,
    `${PLATE_SHORT[d.plate] || TEXT_LABELS[d.plate] || d.plate} plates`,
    `${CAPTION_LABELS[d.captions.look] || d.captions.look} captions`,
    CAMERA_LABELS[d.camera] || d.camera,
    `${GRADE_LABELS[d.grade.base] || d.grade.base.charAt(0).toUpperCase() + d.grade.base.slice(1)} grade${d.grade.warmth > 0.05 ? ', warmer' : d.grade.warmth < -0.05 ? ', cooler' : ''}`,
  ];
  return { name: d.name, chips, line: [d.name, ...chips.slice(0, 3)].join(' • ') };
}

// ---- how far a direction is from the 54 -------------------------------------------------------------------------
/** The eleven parts of a direction, read the way signatureOf() in styles.js reads a style. */
export function signatureOfDirection(raw) {
  const d = raw && raw.pace ? raw : cleanDirection(raw);
  const uniq = (list) => [...new Set((list || []).filter(Boolean))].sort().join('+');
  return {
    cuts: `${d.pace[0]}-${d.pace[1]}s`, camera: d.camera,
    captionLayout: `${d.captions.size}x ${d.captions.case} ${d.captions.words}w ${d.captions.place}`, captionMotion: d.captions.look,
    fonts: `${d.fonts.heading}/${d.fonts.body}`, plate: d.plate, brollDensity: d.broll.amount, brollFraming: uniq(d.broll.framing) || 'full',
    transitions: uniq(d.transitions), grade: `${d.grade.base}:${d.grade.warmth}:${d.grade.saturation}:${d.grade.contrast}`, sound: `${d.sound.flavour}:${d.sound.energy}`,
  };
}
function styleSignature(id) {
  const st = STYLES[id];
  const [a, b] = paceFor(id, 1080, 1920);
  const uniq = (list) => [...new Set((list || []).filter(Boolean))].sort().join('+');
  const SENT = new Set(['clean', 'pill', 'native', 'serif', 'typewriter', 'slide', 'fade', 'marker']);
  const mode = st.captions || 'pop';
  return {
    cuts: `${a}-${b}s`, camera: cameraOf(id), captionLayout: `${st.captionSize || 1}x ${st.captionCase || (SENT.has(mode) ? 'sentence' : 'upper')} ${st.captionChunk || 3}w ${st.captionPos || 'bottom'}`,
    captionMotion: mode, fonts: `${st.look.heading}/${st.look.body}`, plate: st.text || 'plain', brollDensity: st.brollRate || 'by setting',
    brollFraming: uniq(st.frames) || 'full', transitions: uniq([...(st.cuts || []), ...((st.broll && st.broll.t) || [])]), grade: st.grade || 'natural', sound: st.kit || 'default',
  };
}
/** The styles of the 54 nearest a direction: [{ id, same }] where `same` is how many of the eleven parts match. */
export function nearestStyles(raw, n = 3) {
  const sig = signatureOfDirection(raw);
  const d = raw && raw.pace ? raw : cleanDirection(raw);
  const out = STYLE_IDS.map((id) => {
    const s = styleSignature(id);
    let same = 0;
    for (const k of Object.keys(s)) {
      if (k === 'grade') { if (s.grade === d.grade.base && Math.abs(d.grade.warmth) < 0.05 && Math.abs(d.grade.saturation - 1) < 0.05 && Math.abs(d.grade.contrast - 1) < 0.05) same++; }
      else if (k === 'sound') { /* a direction's sound kit is its own mix of several: never one style's kit */ }
      else if (s[k] === sig[k]) same++;
    }
    return { id, same };
  });
  return out.sort((x, y) => y.same - x.same).slice(0, n);
}

// ---- what the footage is like -----------------------------------------------------------------------------------
/**
 * What can be measured about the footage without an AI: how many clips and how long, how much of it is talk, how
 * fast the talk is and how much of it is pauses, where the faces are, the shape, and the words that recur.
 * `media` are project media records (words: [[t0, t1, word]], speech: [[a, b]], faces, log); `format` { width, height }.
 */
export function analyseFootage({ media = [], format = { width: 1080, height: 1920 } } = {}) {
  const vids = media.filter((m) => m && (m.kind === 'video' || m.kind === 'audio'));
  const pics = media.filter((m) => m && m.kind === 'image');
  const total = vids.reduce((a, m) => a + (Number(m.duration) || 0), 0);
  let talk = 0, words = 0, gapTime = 0;
  const said = [], faceSizes = [], levels = [], moves = [], varies = [];
  let faces = 0;
  for (const m of vids) {
    const sp = Array.isArray(m.speech) ? m.speech : [];
    const w = Array.isArray(m.words) ? m.words : [];
    talk += sp.length ? sp.reduce((a, s) => a + Math.max(0, (s[1] || 0) - (s[0] || 0)), 0) : w.length ? Math.max(0, w[w.length - 1][1] - w[0][0]) : 0;
    words += w.length;
    for (let i = 1; i < w.length; i++) { const g = (w[i][0] || 0) - (w[i - 1][1] || 0); if (g > 0.25 && g < 3) gapTime += g; }
    if (w.length) said.push(w.map((x) => x[2]).join(' '));
    // Faces: from the face track the desktop app makes (boxes in thousandths), or a plain list.
    const tr = m.faceTrack;
    if (tr && Array.isArray(tr.boxes)) {
      const seen = tr.boxes.filter((b) => Array.isArray(b) && b.length >= 5);
      if (seen.length > tr.boxes.length * 0.3) faces++;
      for (const b of seen.slice(0, 400)) faceSizes.push(Math.abs(b[3] - b[1]) / 1000);
    } else if (Array.isArray(m.faces) && m.faces.length) faces++;
    // How much the picture moves (measured from pairs of frames: media/library.js movementOf).
    if (m.movement && m.movement.motion >= 0) { moves.push(m.movement.motion); varies.push(m.movement.variety || 0); }
    // How much the sound level moves (from the loudness envelope): a lively voice, or an even one.
    const env = m.env;
    if (env && env.step > 0 && env.db && env.db.length > 4) for (let i = 0; i < env.db.length; i += 2) { const db = env.db[i] / 2.5 - 96; if (db > -55) levels.push(db); }
  }
  const wpm = talk > 3 ? Math.round((words / talk) * 60) : 0;
  const median = (list) => { if (!list.length) return 0; const s = [...list].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const face = median(faceSizes);
  const mean = levels.length ? levels.reduce((a, v) => a + v, 0) / levels.length : 0;
  const spread = levels.length > 20 ? Math.sqrt(levels.reduce((a, v) => a + (v - mean) * (v - mean), 0) / levels.length) : 0;
  const logs = media.map((m) => (m && m.log && m.log.what) || '').filter(Boolean);
  const text = said.join(' ');
  const counts = {};
  for (const w of text.toLowerCase().match(/[a-z']{4,}/g) || []) if (!STOP.has(w)) counts[w] = (counts[w] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]);
  const shortClips = vids.filter((m) => (Number(m.duration) || 0) > 0 && m.duration < 8).length;
  return {
    clips: vids.length, pictures: pics.length, seconds: Math.round(total), talk: Math.round(talk), words, wpm,
    pauses: talk > 0 ? r2(gapTime / talk) : 0, faces, framing: !faceSizes.length ? '' : face > 0.32 ? 'close' : face > 0.16 ? 'medium' : 'wide',
    sound: spread > 7 ? 'lively' : spread > 0 ? 'even' : '', shortClips,
    picture: !moves.length ? '' : (moves.reduce((x, y) => x + y, 0) / moves.length) > 0.09 ? 'busy' : (moves.reduce((x, y) => x + y, 0) / moves.length) > 0.03 ? 'moving' : 'still',
    variety: varies.length ? (varies.reduce((x, y) => x + y, 0) / varies.length > 0.12 ? 'varied' : 'one place') : '',
    shape: format.width > format.height * 1.2 ? 'wide' : format.height > format.width * 1.2 ? 'tall' : 'square',
    topWords: top, logs: logs.slice(0, 8), opening: text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').slice(0, 280),
  };
}
const STOP = new Set('this that with have from they them then than there their what when where which while will would could should about into your yours just like really very much more most some something because been being were also only even well over back here know think going want right okay yeah thing things people make made does doing done said says gonna kind actually'.split(' '));

/** The analysis in words, for an AI. */
export function analysisText(a) {
  if (!a) return '';
  const lines = [];
  if (a.clips || a.pictures) lines.push(`- ${a.clips} clip${a.clips === 1 ? '' : 's'}${a.pictures ? ` and ${a.pictures} picture${a.pictures === 1 ? '' : 's'}` : ''}, ${a.seconds} s of footage in all, ${a.talk} s of it talking${a.shortClips ? `; ${a.shortClips} short clip${a.shortClips === 1 ? '' : 's'} (under 8 s)` : ''}.`);
  else lines.push('- No footage: the video is made from the brief alone (stock pictures and motion graphics).');
  if (a.wpm) lines.push(`- Speech: ${a.wpm} words a minute (${a.wpm > 170 ? 'fast and energetic' : a.wpm < 125 ? 'slow and deliberate' : 'conversational'}), pauses ${Math.round(a.pauses * 100)}% of the talk.`);
  if (a.faces) lines.push(`- A face is on screen in ${a.faces} clip${a.faces === 1 ? '' : 's'} (someone talking to camera)${a.framing ? `, framed ${a.framing === 'close' ? 'close (head and shoulders)' : a.framing === 'medium' ? 'at mid-shot' : 'wide (small in the frame)'}` : ''}.`);
  if (a.sound) lines.push(`- Sound: ${a.sound === 'lively' ? 'lively (the level rises and falls a lot)' : 'even (a steady level)'}.`);
  if (a.picture) lines.push(`- Picture: ${a.picture === 'busy' ? 'busy (fast movement in the frame)' : a.picture === 'moving' ? 'moving (the camera or the subject moves)' : 'mostly still (a steady, locked-off shot)'}${a.variety ? `, ${a.variety === 'varied' ? 'with very different shots through each clip' : 'each clip mostly in one place'}` : ''}.`);
  lines.push(`- Shape: ${a.shape === 'tall' ? 'vertical (9:16)' : a.shape === 'wide' ? 'wide (16:9)' : 'square'}.`);
  if (a.logs.length) lines.push(`- What the clips show: ${a.logs.join('; ').slice(0, 600)}`);
  if (a.topWords.length) lines.push(`- Words that recur in what is said: ${a.topWords.join(', ')}.`);
  if (a.opening) lines.push(`- It opens: "${a.opening}"`);
  return lines.join('\n');
}

// ---- what an AI is asked --------------------------------------------------------------------------------------
/** The part of a plan request that asks for a direction (Auto). `analysis` comes from analyseFootage(). */
export function directionAsk(analysis, { plan = false, images = false } = {}) {
  return `## Direction (no style was picked: invent the edit's whole manner for this video)
What Rushes measured in the footage:
${analysisText(analysis)}${images ? '\nThe attached images are contact sheets of the clips: frames in reading order, each stamped with its time. Look at the light, the colours, how much moves and how the people are framed.' : ''}

${plan ? 'Add "direction" to your JSON, and use its fonts and palette for "fonts" and "palette" too.' : 'Write "direction".'} Invent it from the footage and the brief: do not copy a familiar preset; mix parts that suit this video, even ones that are not usually seen together.
"direction": {"name": "2-5 words naming its feel", "summary": "one sentence", "pace": [shortest, longest seconds a shot holds, 0.6 to 7],
 "camera": "${CAMERAS.join('|')}",
 "captions": {"look": "${CAPTION_MODES.join('|')}", "words": 1-5, "size": 0.75-1.25, "case": "upper|sentence", "place": "${PLACES.join('|')}"},
 "fonts": {"heading": "a font", "body": "a font"}, "palette": {"background": "#hex", "text": "#hex", "accent": "#hex"},
 "grade": {"base": "${Object.keys(GRADES).filter((g) => !g.startsWith('custom-')).join('|')}", "warmth": -0.3 to 0.3, "saturation": 0 to 1.6, "contrast": 0.8 to 1.35, "grain": 0 to 0.35},
 "plate": "${TEXT_MODES.join('|')}", "broll": {"amount": "${DENSITIES.join('|')}", "framing": [up to 4 of ${FRAMES.join(', ')}]},
 "transitions": [1 to 5 of ${TRANSITIONS.join(', ')}], "titles": "${TITLE_ANIMS.join('|')}",
 "sound": {"energy": "${Object.keys(ENERGIES).join('|')}", "flavour": "${Object.keys(FLAVORS).join('|')}"}, "music": "${MUSIC_BEDS.join('|')}|none"}
Fonts allowed: ${FONTS.join(', ')}. Keep text readable on the background.${analysis && analysis.learned ? `\n${String(analysis.learned).slice(0, 900)}` : ''}`;
}

// ---- a direction made here, with no AI ----------------------------------------------------------------------------
/**
 * The Learned Style a direction should borrow its cutting from, if any: `learned` are blueprints (learn/blueprint.js);
 * `kinds` the kinds of video this one is (the main first), `energy` -1..1. A style of the main kind is borrowed
 * from two times in three; one that only shares the second kind or the speed, one time in four.
 */
export function borrowLearned(learned, { kinds = [], energy = 0, seed = 'auto' } = {}) {
  const list = (Array.isArray(learned) ? learned : []).filter((b) => b && b.direction && Array.isArray(b.direction.pace));
  if (!list.length) return null;
  const draw = rng(`${seed}:learned`);
  let best = null;
  for (const b of list) {
    const d = b.direction, mid = (d.pace[0] + d.pace[1]) / 2;
    const speed = mid < 1.2 ? 0.8 : mid < 1.9 ? 0.35 : mid < 3 ? -0.1 : -0.7;
    const k = kinds.indexOf(d.kind);
    const score = (k === 0 ? 1.2 : k > 0 ? 0.5 : 0) + (1 - Math.min(1, Math.abs(speed - energy))) * 0.6 + draw() * 0.15;
    if (!best || score > best.score) best = { b, score, main: k === 0, near: k >= 0 || Math.abs(speed - energy) < 0.3 };
  }
  const roll = draw(), jitter = draw() * 2 - 1;
  if (!best || !(best.main ? roll < 0.67 : best.near && roll < 0.25)) return null;
  return { direction: cleanDirection(best.b.direction), name: best.b.name || best.b.direction.name || 'a learned style', id: best.b.id || '', jitter };
}

const DOMAINS = {
  finance: { video: 'a money video', touch: 'market-screen graphics', words: 'money stock stocks market markets invest investing crypto trading trade budget price prices revenue profit bank saving savings finance financial income dollar', noun: 'market', fonts: [['JetBrains Mono', 'Space Grotesk'], ['Sora', 'Space Mono'], ['Archivo Black', 'DM Mono']], palettes: [['#05080D', '#E8FFF4', '#2BFF88'], ['#0A0E1A', '#FFFFFF', '#4DA3FF']], grades: ['terminal', 'cool', 'crisp'], plates: ['terminal', 'plate', 'hud'], caps: ['box', 'karaoke', 'marker'], trans: ['snap', 'slice', 'glitch', 'wipe-left'], frames: ['screen', 'card', 'compare'], flavour: 'digital', music: ['tech', 'corporate'] },
  tech: { video: 'a product video', touch: 'product-launch polish', words: 'app apps software startup saas code coding product launch device gadget review tech technology feature features update laptop phone robot', noun: 'product', fonts: [['Sora', 'Inter'], ['Space Grotesk', 'Manrope'], ['Unbounded', 'DM Sans']], palettes: [['#0B0D14', '#FFFFFF', '#7C5CFF'], ['#F2F4F8', '#11131A', '#2F6BFF']], grades: ['crisp', 'clinical', 'cool'], plates: ['glass', 'card', 'plate'], caps: ['glow', 'slide', 'box'], trans: ['zoom-blur', 'slide-blur', 'shutter', 'zoom'], frames: ['screen', 'glass', 'tilt'], flavour: 'digital', music: ['tech', 'upbeat'] },
  food: { video: 'a food video', touch: 'kitchen warmth', words: 'recipe cook cooking kitchen food bake baking bakery restaurant coffee meal eat eating dinner lunch breakfast taste delicious garlic noodles bread croissant cake', noun: 'recipe', fonts: [['Poppins', 'Inter'], ['Fraunces', 'Outfit'], ['Rubik', 'DM Sans']], palettes: [['#1A120B', '#FFF8EE', '#FF8A3D'], ['#FFF6EA', '#2A1A10', '#E2552B']], grades: ['cocoa', 'warm', 'golden'], plates: ['card', 'native', 'tape'], caps: ['pop', 'bounce', 'native'], trans: ['slide-up', 'zoom', 'slide-down'], frames: ['full', 'card', 'print'], flavour: 'kitchen', music: ['acoustic', 'upbeat'] },
  travel: { video: 'a travel video', touch: 'travel-film light', words: 'travel trip coast sea beach city country countries hotel flight adventure road island mountain sunset journey explore vacation holiday', noun: 'travel', fonts: [['Playfair Display', 'Outfit'], ['Oswald', 'DM Sans'], ['Cormorant Garamond', 'Manrope']], palettes: [['#10141A', '#FFF7EC', '#FFB347'], ['#0B1720', '#FFFFFF', '#3ED0C8']], grades: ['golden', 'tealorange', 'film'], plates: ['editorial', 'minimal', 'print'].filter((x) => TEXT_MODES.includes(x)), caps: ['serif', 'fade', 'slide'], trans: ['light-leak', 'fade', 'zoom-blur', 'whip-left'], frames: ['full', 'print', 'blurfill'], flavour: 'cinematic', music: ['cinematic', 'acoustic'] },
  fitness: { video: 'a training video', touch: 'gym punch', words: 'gym workout fitness run running training reps muscle yoga health exercise strength cardio squat lift', noun: 'workout', fonts: [['Archivo Black', 'Rubik'], ['Anton', 'Inter'], ['Bebas Neue', 'Space Grotesk']], palettes: [['#08090B', '#FFFFFF', '#C6FF2E'], ['#0E0E10', '#FFFFFF', '#FF3D3D']], grades: ['punchy', 'vivid', 'bleach'], plates: ['plate', 'brutal', 'banner'], caps: ['slam', 'bounce', 'block'], trans: ['smash', 'flash', 'zoom', 'whip-right'], frames: ['full', 'split', 'tilt'], flavour: 'metal', music: ['hype', 'upbeat'] },
  crime: { video: 'an investigation', touch: 'case-file grit', words: 'crime case murder mystery detective investigation investigative investigate police unsolved suspect evidence victim trial killer missing scam scams fraud heist conspiracy exposed', noun: 'investigative', fonts: [['Bebas Neue', 'JetBrains Mono'], ['Space Mono', 'Fraunces'], ['Oswald', 'DM Mono']], palettes: [['#07080A', '#ECECEC', '#D7263D'], ['#0C0B0A', '#F2E8D5', '#C9A227']], grades: ['noir', 'bleach', 'sepia'], plates: ['mono', 'paper', 'terminal'], caps: ['typewriter', 'condensed', 'marker'], trans: ['dip', 'fade', 'flash', 'burn'], frames: ['card', 'print', 'screen'], flavour: 'news', music: ['ambient', 'docu'] },
  history: { video: 'a history piece', touch: 'archive texture', words: 'history historic historical century centuries war ancient documentary biography empire king queen medieval archive archives', noun: 'history', fonts: [['Fraunces', 'Plus Jakarta Sans'], ['Playfair Display', 'Inter'], ['Cormorant Garamond', 'Sora']], palettes: [['#15110C', '#F4EAD8', '#C89B3C'], ['#101318', '#F5F1E8', '#8FB3C9']], grades: ['archival', 'sepia', 'film'], plates: ['paper', 'editorial', 'banner'], caps: ['serif', 'clean', 'typewriter'], trans: ['page', 'fade', 'dip', 'wipe-left'], frames: ['print', 'card', 'panel'], flavour: 'paper', music: ['docu', 'cinematic'] },
  education: { video: 'an explainer', touch: 'explainer clarity', words: 'how learn explain tutorial guide tips study lesson steps step understand why simple easy beginner course teach', noun: 'explainer', fonts: [['Outfit', 'Inter'], ['Rubik', 'Rubik'], ['Plus Jakarta Sans', 'DM Sans']], palettes: [['#0E1116', '#FFFFFF', '#FFD23F'], ['#F7F7F2', '#15171C', '#3A86FF']], grades: ['crisp', 'natural', 'warm'], plates: ['card', 'plate', 'glass'], caps: ['karaoke', 'marker', 'box'], trans: ['slide-left', 'zoom', 'wipe-left', 'slide-up'], frames: ['card', 'screen', 'compare'], flavour: 'studio', music: ['corporate', 'lofi'] },
  beauty: { video: 'a beauty video', touch: 'beauty-feed softness', words: 'skin makeup beauty fashion outfit style serum hair glow routine skincare look wear', noun: 'beauty', fonts: [['Syne', 'Inter'], ['Cormorant Garamond', 'Manrope'], ['Poppins', 'Poppins']], palettes: [['#1A1216', '#FFF4F7', '#FF7AB6'], ['#F8EDEB', '#2B1D22', '#C9707D']], grades: ['soft', 'pastel', 'luxe'], plates: ['native', 'pill', 'card'], caps: ['native', 'fade', 'glow'], trans: ['fade', 'blur', 'slide-up'], frames: ['full', 'card', 'pip'], flavour: 'street', music: ['upbeat', 'lofi'] },
  comedy: { video: 'a comedy clip', touch: 'comic timing', words: 'funny comedy prank joke jokes laugh meme hilarious fail weird crazy lol', noun: 'comedy', fonts: [['Bangers', 'Outfit'], ['Anton', 'Outfit'], ['Archivo Black', 'DM Sans']], palettes: [['#101014', '#FFFFFF', '#FFD23F'], ['#140E1C', '#FFFFFF', '#FF5DA2']], grades: ['punchy', 'vivid', 'studio'], plates: ['comic', 'pill', 'native'], caps: ['bubble', 'pop', 'bounce'], trans: ['zoom', 'whip-left', 'snap', 'iris'], frames: ['full', 'react', 'card'], flavour: 'comedy', music: ['funny', 'upbeat'] },
  business: { video: 'a business update', touch: 'boardroom calm', words: 'company team quarterly results strategy client clients corporate meeting business growth sales brand customers partners hire', noun: 'business', fonts: [['Instrument Serif', 'Inter'], ['Sora', 'Manrope'], ['Playfair Display', 'DM Sans']], palettes: [['#0C0F14', '#FFFFFF', '#5B8CFF'], ['#F4F5F7', '#11141A', '#0F9D7A']], grades: ['cool', 'crisp', 'matte'], plates: ['glass', 'editorial', 'card'], caps: ['clean', 'pill', 'slide'], trans: ['fade', 'dip', 'slide-left'], frames: ['card', 'glass', 'screen'], flavour: 'studio', music: ['corporate', 'tech'] },
  music: { video: 'a music video', touch: 'club energy', words: 'music song songs album dance party festival dj beat drop concert band tour', noun: 'music', fonts: [['Unbounded', 'Rubik'], ['Syne', 'Space Grotesk'], ['Bebas Neue', 'Outfit']], palettes: [['#0A0420', '#FFFFFF', '#FF3CC7'], ['#05050A', '#FFFFFF', '#00E5FF']], grades: ['neon', 'acid', 'chrome'], plates: ['pill', 'hud', 'plain'], caps: ['outline', 'glow', 'slam'], trans: ['glitch', 'spin', 'flash', 'slice'], frames: ['full', 'tilt', 'blurfill'], flavour: 'hype', music: ['hype', 'upbeat'] },
  luxury: { video: 'a luxury film', touch: 'luxury restraint', words: 'luxury premium watch watches jewelry jewellery perfume exclusive crafted elegant gold leather couture', noun: 'luxury', fonts: [['Cormorant Garamond', 'Sora'], ['Instrument Serif', 'Manrope'], ['Playfair Display', 'Manrope']], palettes: [['#0B0B0B', '#F5F2EA', '#C8A96A'], ['#F3F0EA', '#141414', '#8C6A3F']], grades: ['mono', 'luxe', 'matte'], plates: ['editorial', 'minimal', 'plain'], caps: ['serif', 'fade', 'clean'], trans: ['fade', 'blur', 'dip'], frames: ['full', 'card'], flavour: 'soft', music: ['ambient', 'cinematic'] },
  home: { video: 'a home tour', touch: 'home-tour warmth', words: 'house home apartment property estate room rooms tour interior kitchen bedroom garden renovation', noun: 'home tour', fonts: [['Fraunces', 'Outfit'], ['Manrope', 'Manrope'], ['Plus Jakarta Sans', 'Inter']], palettes: [['#12110F', '#FFFFFF', '#E9C46A'], ['#F6F3EE', '#1F1D1A', '#2A9D8F']], grades: ['warm', 'natural', 'soft'], plates: ['card', 'glass', 'editorial'], caps: ['clean', 'slide', 'pill'], trans: ['slide-left', 'fade', 'zoom-blur'], frames: ['full', 'card', 'glass'], flavour: 'soft', music: ['acoustic', 'corporate'] },
  calm: { video: 'a calm video', touch: 'quiet pacing', words: 'calm relax relaxing meditation sleep slow breathe peace quiet nature asmr gentle cozy cosy rain', noun: 'calm', fonts: [['Instrument Serif', 'Manrope'], ['Caveat', 'DM Sans'], ['Manrope', 'Manrope']], palettes: [['#0F1612', '#EFF6EE', '#9ED9A0'], ['#14121A', '#F3EEFA', '#B9A3FF']], grades: ['soft', 'cocoa', 'pastel'], plates: ['minimal', 'plain', 'tape'], caps: ['fade', 'pill', 'clean'], trans: ['fade', 'blur', 'dip'], frames: ['full', 'blurfill', 'print'], flavour: 'soft', music: ['ambient', 'lofi'] },
  retro: { video: 'a retro piece', touch: 'tape nostalgia', words: 'retro vintage nostalgia nostalgic vhs analog film camcorder eighties nineties throwback old-school', noun: 'retro', fonts: [['DM Mono', 'Archivo'], ['Instrument Serif', 'Space Mono'], ['Permanent Marker', 'Inter']], palettes: [['#1B140E', '#FFF1DC', '#FFB347'], ['#0F0D12', '#F6E7FF', '#FF6F91']], grades: ['vhs', 'analog', 'sepia'], plates: ['mono', 'tape', 'paper'], caps: ['typewriter', 'block', 'outline'], trans: ['tape-stop', 'light-leak', 'glitch'], frames: ['full', 'blurfill', 'print'], flavour: 'tape', music: ['lofi', 'upbeat'] },
  gaming: { video: 'a gaming video', touch: 'neon HUD styling', words: 'game games gaming gamer esports cyber hacker neon future futuristic level boss stream', noun: 'gaming', fonts: [['Unbounded', 'JetBrains Mono'], ['Syne', 'Space Grotesk'], ['Archivo Black', 'Space Mono']], palettes: [['#07041A', '#E9F6FF', '#00F0FF'], ['#0A0A12', '#FFFFFF', '#B6FF00']], grades: ['neon', 'chrome', 'acid'], plates: ['hud', 'terminal', 'pill'], caps: ['glow', 'outline', 'block'], trans: ['glitch', 'slice', 'zoom-blur', 'spin'], frames: ['screen', 'tilt', 'full'], flavour: 'digital', music: ['hype', 'tech'] },
  creator: { video: 'a creator video', touch: 'creator energy', words: 'subscribers subscribe channel youtube youtuber views followers creator content posting viral tiktok reel reels shorts vlog vlogger audience', noun: 'creator', fonts: [['Montserrat', 'Inter'], ['Poppins', 'DM Sans'], ['Archivo Black', 'Outfit']], palettes: [['#0F1020', '#FFFFFF', '#FF4D6D'], ['#0B0F14', '#FFFFFF', '#2EE6A8']], grades: ['punchy', 'vivid', 'studio'], plates: ['pill', 'native', 'plate'], caps: ['box', 'karaoke', 'pop'], trans: ['whip-left', 'zoom', 'snap', 'slide-blur'], frames: ['full', 'react', 'split'], flavour: 'hype', music: ['upbeat', 'hype'] },
  news: { video: 'a news update', touch: 'newsroom urgency', words: 'breaking news update report reported announced announcement official officials today tonight latest', noun: 'news', fonts: [['Bebas Neue', 'Inter'], ['Oswald', 'Inter'], ['Archivo', 'DM Mono']], palettes: [['#0B0D12', '#FFFFFF', '#E63946'], ['#0A1220', '#FFFFFF', '#FFC300']], grades: ['news', 'crisp', 'cool'], plates: ['banner', 'plate', 'mono'], caps: ['condensed', 'block', 'clean'], trans: ['flash', 'wipe-left', 'shutter'], frames: ['compare', 'card', 'full'], flavour: 'news', music: ['docu', 'tech'] },
};
const ENERGY_WORDS = { up: 'fast quick energetic energy hype viral punchy loud exciting excited bold dynamic tiktok reel reels shorts intense crazy insane wow', down: 'calm slow relaxing gentle quiet soft cozy cosy cinematic elegant thoughtful peaceful minimal serene' };
const FORMAT_NOUNS = { high: ['reel', 'cut', 'blitz', 'rundown'], mid: ['breakdown', 'story', 'feature', 'edit'], low: ['story', 'diary', 'portrait', 'study'] };
const ENERGY_ADJ = { high: ['Fast', 'Punchy', 'High-voltage', 'Rapid', 'Bold'], mid: ['Clear', 'Confident', 'Bright', 'Steady', 'Crisp'], low: ['Calm', 'Slow', 'Gentle', 'Quiet', 'Measured'] };

/** The kind of video the brief and the words are about, by keywords: [{ id, score }] best first. */
export function domainsOf(text) {
  const words = String(text || '').toLowerCase().match(/[a-z][a-z'-]+/g) || [];
  const bag = new Map(), first = new Map();
  words.forEach((w, i) => { bag.set(w, (bag.get(w) || 0) + 1); if (!first.has(w)) first.set(w, i); });
  const out = Object.entries(DOMAINS).map(([id, d]) => {
    const keys = d.words.split(' ');
    const score = keys.reduce((n, k) => n + (bag.get(k) || 0) + (bag.get(k + 's') || 0), 0);
    const at = Math.min(...keys.map((k) => Math.min(first.has(k) ? first.get(k) : 1e9, first.has(k + 's') ? first.get(k + 's') : 1e9)));
    return { id, score, at };
  }).filter((x) => x.score > 0);
  // The kind named first leads where two are named as often: what a brief is about tends to come first.
  return out.sort((a, b) => b.score - a.score || a.at - b.at).map(({ id, score }) => ({ id, score }));
}

/**
 * A direction made here, from the footage and the brief, with no AI. `seed` makes it repeatable (another seed,
 * another direction); `avoid` is a direction to differ from (a re-roll). The result always differs from every one
 * of the 54 styles in most of its parts.
 */
export function localDirection({ brief = '', media = [], format = { width: 1080, height: 1920 }, seed = 'auto', avoid = null, learned = null, steer = null } = {}) {
  const a = analyseFootage({ media, format });
  const said = media.flatMap((m) => (Array.isArray(m && m.words) ? m.words.map((w) => w[2]) : [])).join(' ');
  const names = media.map((m) => `${(m && m.name) || ''} ${(m && m.log && m.log.what) || ''}`).join(' ');
  // What the person asked for leads; what the footage is about comes second (and leads when there is no brief).
  const fromBrief = domainsOf(brief), fromFootage = domainsOf(`${said} ${names}`);
  const found = [...fromBrief, ...fromFootage.filter((x) => !fromBrief.some((y) => y.id === x.id))];
  const r = rng(`${seed}:${a.wpm}:${a.clips}:${found.map((x) => x.id).join(',')}`);
  const choose = (list) => list[Math.floor(r() * list.length) % list.length];
  // The main kind of video, and a second one to borrow from: a direction is a mix, not a copy.
  const mainId = (found[0] && found[0].id) || choose(['education', 'business', 'tech', 'travel']);
  const secondId = (found[1] && found[1].id) || choose(Object.keys(DOMAINS).filter((k) => k !== mainId));
  const main = DOMAINS[mainId], second = DOMAINS[secondId];
  // Energy, from -1 (calm) to 1 (fast): the brief's own words, how fast they talk, the shape, how many short clips.
  const said2 = new Set(String(brief).toLowerCase().match(/[a-z]+/g) || []);
  let e = 0;
  for (const w of ENERGY_WORDS.up.split(' ')) if (said2.has(w)) e += 0.35;
  for (const w of ENERGY_WORDS.down.split(' ')) if (said2.has(w)) e -= 0.35;
  if (a.wpm > 170) e += 0.35; else if (a.wpm && a.wpm < 125) e -= 0.3;
  if (a.shape === 'tall') e += 0.12; else if (a.shape === 'wide') e -= 0.08;
  if (a.shortClips >= 4) e += 0.2;
  if (a.sound === 'lively') e += 0.12; else if (a.sound === 'even') e -= 0.06;
  if (a.picture === 'busy') e += 0.2; else if (a.picture === 'still') e -= 0.08;
  if (a.pauses > 0.25) e -= 0.12;
  if (['fitness', 'music', 'comedy', 'gaming'].includes(mainId)) e += 0.25;
  if (['calm', 'luxury', 'history'].includes(mainId)) e -= 0.3;
  e = clamp(e + (r() - 0.5) * 0.3, -1, 1);
  const band = e > 0.3 ? 'high' : e < -0.25 ? 'low' : 'mid';
  const base = band === 'high' ? [0.8 + r() * 0.5, 1.6 + r() * 0.7] : band === 'low' ? [2.4 + r() * 0.9, 4.4 + r() * 1.6] : [1.4 + r() * 0.5, 2.8 + r() * 0.8];
  const cameras = band === 'high' ? ['beat', 'snap', 'snap-hold'] : band === 'low' ? ['drift', 'push', 'static'] : ['punch', 'snap-hold', 'handheld', 'push'];
  const energy = band === 'high' ? 'high' : band === 'low' ? (r() > 0.5 ? 'minimal' : 'light') : r() > 0.5 ? 'medium' : 'light';
  // A headline face from one pairing and, as often as not, the text face of another: pairs no style has.
  const pairA = choose([...main.fonts, ...main.fonts, ...second.fonts]), pairB = choose([...second.fonts, ...main.fonts]);
  let fonts = r() < 0.55 ? [pairA[0], pairB[1]] : pairA;
  if (fonts[0] === fonts[1] && pairA[0] !== pairA[1]) fonts = pairA;
  const palette = choose([...main.palettes, ...second.palettes]);
  const capLook = choose([...main.caps, ...main.caps, ...second.caps]);
  const sentence = ['clean', 'pill', 'native', 'serif', 'typewriter', 'slide', 'fade', 'marker'].includes(capLook);
  const words = band === 'high' ? choose([1, 2, 2, 3]) : band === 'low' ? choose([4, 5, 4]) : choose([2, 3, 3, 4]);
  // Over a face, captions stay low; with no one on screen they may go anywhere.
  const place = a.faces ? choose(['lower', 'bottom', 'lower']) : choose(['bottom', 'lower', 'upper', 'top', 'center']);
  const trans = [...new Set([choose(main.trans), choose(main.trans), choose(second.trans), ...(band === 'low' ? [] : ['cut'])])].filter((x) => TRANSITIONS.includes(x)).slice(0, 4);
  const frames = [...new Set([choose(main.frames), choose(second.frames), choose(main.frames)])].filter((x) => FRAMES.includes(x)).slice(0, 3);
  const amount = !a.clips ? choose(['rich', 'max']) : a.talk > a.seconds * 0.6 ? (band === 'high' ? choose(['rich', 'max', 'cover']) : choose(['light', 'balanced', 'rich'])) : choose(['balanced', 'rich']);
  const gradeBase = choose([...main.grades, ...main.grades, ...second.grades]).replace(/^print$/, 'film');
  const noun = main.noun, adj = choose(ENERGY_ADJ[band]), form = mainId === 'education' ? 'breakdown' : choose(FORMAT_NOUNS[band]);
  const raw = {
    name: `${adj} ${noun} ${form}`.replace(/\s+/g, ' '),
    summary: `${band === 'high' ? 'Quick cuts and bold type' : band === 'low' ? 'Long holds and quiet type' : 'A steady rhythm and clear type'} for ${main.video}, with ${second.touch}${a.wpm ? `, cut to talk at ${a.wpm} words a minute` : ''}.`,
    pace: base.map((v) => r2(v)),
    // A speaker framed wide wants punch-ins to get closer; one framed close wants the camera left calmer.
    camera: a.framing === 'wide' && band !== 'low' ? choose(['snap', 'snap-hold', 'punch']) : a.framing === 'close' && band !== 'high' ? choose(['drift', 'handheld', 'push']) : a.faces && band !== 'low' ? choose([...cameras, 'snap']) : choose(cameras),
    captions: { look: capLook, words, size: r2(band === 'high' ? 1.05 + r() * 0.15 : band === 'low' ? 0.82 + r() * 0.12 : 0.92 + r() * 0.16), case: sentence ? 'sentence' : r() > 0.2 ? 'upper' : 'sentence', place },
    fonts: { heading: fonts[0], body: fonts[1] },
    palette: { background: palette[0], text: palette[1], accent: palette[2] },
    grade: { base: GRADES[gradeBase] ? gradeBase : 'natural', warmth: r2((r() - 0.5) * 0.24 + (['food', 'travel', 'home', 'retro'].includes(mainId) ? 0.08 : ['tech', 'finance', 'gaming'].includes(mainId) ? -0.06 : 0)), saturation: r2(band === 'high' ? 1.05 + r() * 0.2 : band === 'low' ? 0.82 + r() * 0.15 : 0.95 + r() * 0.12), contrast: r2(band === 'high' ? 1.05 + r() * 0.12 : 0.94 + r() * 0.1), grain: r2(['retro', 'history', 'crime'].includes(mainId) ? 0.08 + r() * 0.12 : r() * 0.05) },
    plate: choose([...main.plates, ...main.plates, ...second.plates].filter((x) => TEXT_MODES.includes(x))),
    broll: { amount, framing: frames.length ? frames : ['full', 'card'] },
    transitions: trans.length ? trans : ['cut', 'fade'],
    titles: band === 'high' ? choose(['slam', 'pop']) : band === 'low' ? choose(['fade', 'blur', 'rise']) : choose(['rise', 'pop', 'blur']),
    sound: { energy, flavour: r() > 0.3 ? main.flavour : second.flavour },
    music: choose([...main.music, ...second.music]),
    kind: mainId,
  };
  // 4.7: what was learned from reference edits informs Auto. When a Learned Style is of this kind of video and
  // about this fast, the direction borrows how it is cut (its rhythm, its camera, how its captions are set, its
  // transitions and how busy its sound is) and keeps a face, colours, plates and framing of its own. Decided by a
  // draw of its own, so a seed gives the same direction with or without anything learned in every other part.
  // (A re-roll does not borrow from the Learned Style the direction before it was cut like: it would come back with
  // the same rhythm, camera, captions and transitions, and a re-roll is asked for to get something else.)
  const cutLike = (b) => !!(avoid && b && b.direction && avoid.captions && b.direction.captions && b.direction.camera === avoid.camera && b.direction.captions.look === avoid.captions.look
    && (b.direction.transitions || []).join() === (avoid.transitions || []).join());
  const lent = steer ? null : borrowLearned(avoid && Array.isArray(learned) ? learned.filter((b) => !cutLike(b)) : learned, { kinds: [mainId, secondId], energy: e, seed });
  if (lent) {
    const L = lent.direction;
    const j = lent.jitter;
    raw.pace = [r2(clamp(L.pace[0] * (1 + j * 0.08), 0.6, 6)), r2(clamp(L.pace[1] * (1 + j * 0.08), 0.9, 8))];
    raw.camera = L.camera;
    raw.captions = { ...raw.captions, look: L.captions.look, words: L.captions.words, case: L.captions.case, place: a.faces && L.captions.place === 'center' ? 'lower' : L.captions.place };
    raw.transitions = L.transitions.slice();
    raw.sound = { ...raw.sound, energy: L.sound.energy };
    raw.summary = `${raw.summary.replace(/\.$/, '')}; cut the way "${String(lent.name).slice(0, 40)}" was learned.`.slice(0, 200);
  }
  // 4.8: a weak brief was expanded (director/promptEnhancer.js) from the footage and three or four of the edits in
  // the corpus. What the expansion says of rhythm, camera, captions, type, plates, transitions and sound is the
  // direction's; colours, grade and framing stay the direction's own, and captions never sit across a face.
  if (steer && typeof steer === 'object') {
    if (Array.isArray(steer.pace) && steer.pace.length === 2) raw.pace = steer.pace.slice();
    if (steer.camera) raw.camera = steer.camera;
    if (steer.captions && typeof steer.captions === 'object') raw.captions = { ...raw.captions, ...steer.captions, place: a.faces && steer.captions.place === 'center' ? 'lower' : steer.captions.place || raw.captions.place };
    if (steer.fonts && typeof steer.fonts === 'object') raw.fonts = { heading: steer.fonts.heading || raw.fonts.heading, body: steer.fonts.body || raw.fonts.body };
    if (steer.plate) raw.plate = steer.plate;
    if (Array.isArray(steer.transitions) && steer.transitions.length) raw.transitions = steer.transitions.slice();
    if (steer.titles) raw.titles = steer.titles;
    if (steer.sound && typeof steer.sound === 'object') raw.sound = { ...raw.sound, ...steer.sound };
    if (steer.music) raw.music = steer.music;
    // (Its name and its line say how it is cut now, not how it would have been.)
    const sb = raw.pace[0] < 1.3 ? 'high' : raw.pace[0] < 2.4 ? 'mid' : 'low';
    if (sb !== band) {
      raw.name = `${choose(ENERGY_ADJ[sb])} ${noun} ${mainId === 'education' ? 'breakdown' : choose(FORMAT_NOUNS[sb])}`.replace(/\s+/g, ' ');
      raw.summary = raw.summary.replace(/^(Quick cuts and bold type|Long holds and quiet type|A steady rhythm and clear type)/, sb === 'high' ? 'Quick cuts and bold type' : sb === 'low' ? 'Long holds and quiet type' : 'A steady rhythm and clear type');
    }
    raw.summary = `${raw.summary.replace(/; cut the way .*$/, '').replace(/\.$/, '')}; directed from a short brief and edits Rushes has studied.`.slice(0, 200);
  }
  let d = cleanDirection(raw);
  // Never the same as a style of the 54 in most parts, and never the direction it is re-rolled from.
  for (let tries = 0; tries < 6; tries++) {
    const near = nearestStyles(d, 1)[0];
    const twin = avoid && JSON.stringify(signatureOfDirection(avoid)) === JSON.stringify(signatureOfDirection(d));
    // (Nor one that reads the same on screen: the same two fonts, caption look and plate.)
    const alike = !!(avoid && avoid.fonts && avoid.captions && d.fonts.heading === avoid.fonts.heading && d.fonts.body === avoid.fonts.body && d.captions.look === avoid.captions.look && d.plate === avoid.plate);
    if (near.same <= 6 && !twin && !alike) break;
    d = cleanDirection({ ...d, captions: { ...d.captions, place: choose(PLACES.filter((x) => x !== d.captions.place)), words: clamp(d.captions.words + (r() > 0.5 ? 1 : -1), 1, 5) }, fonts: { heading: choose(FONTS), body: d.fonts.body }, plate: choose(TEXT_MODES.filter((x) => x !== d.plate)) });
  }
  return d;
}
