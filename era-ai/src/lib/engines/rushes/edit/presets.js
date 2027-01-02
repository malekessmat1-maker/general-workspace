// Style presets: one choice that sets everything a video's manner is made of. The shape, the editing style
// (pace, cuts, captions, grade, music), which motion styles the seed may draw from, how much B-roll is asked
// for and how loud the effects sit. A reference style learned from a finished video (edit/refstyle.js) is a
// preset too, and is offered beside these. Every part can still be changed afterwards in the Studio.
import { MOTION_STYLES, MOTION_FOR } from '../engine/mstyle.js';
import { STYLES } from './styles.js';
import { STYLES_44 } from './styles44.js';

export const PRESETS = {
  viral: {
    name: 'Viral Shorts', blurb: 'Vertical, fast and loud: big captions, quick cuts, B-roll every few seconds, sounds on everything.',
    format: 'vertical', style: 'energy', motions: ['electric', 'velocity', 'launch', 'flipboard'], brollRate: 'rich', sfxGain: 2, seconds: 30,
  },
  business: {
    name: 'Clean Business', blurb: 'Calm and clear: tidy type, soft moves, few sounds. For explainers, updates and offers.',
    format: '', style: 'formal', motions: ['editorial', 'tilt', 'mockup', 'isometric'], brollRate: 'balanced', sfxGain: -3, seconds: 45,
  },
  youtube: {
    name: 'High-Energy YouTube', blurb: 'Wide screen and punchy: zooms, whooshes, pictures over the talking, chapters on a long one.',
    format: 'landscape', style: 'energy', motions: ['electric', 'velocity', 'tilt', 'isometric'], brollRate: 'rich', sfxGain: 1, seconds: 60,
  },
  documentary: {
    name: 'Documentary', blurb: 'Unhurried: longer shots, a natural grade, quiet music, words that read like print.',
    format: 'landscape', style: 'documentary', motions: ['editorial', 'collage', 'tilt'], brollRate: 'balanced', sfxGain: -4, seconds: 90,
  },
  // ---- 4.4: the three first styles no preset stood for, so every one of the 54 is one click away ----
  clean: { name: 'Clean Talking Head', blurb: STYLES.clean.blurb, format: '', style: 'clean', motions: ['tilt', 'editorial', 'mockup', 'launch'], brollRate: 'balanced', sfxGain: 0, seconds: 45 },
  funny: { name: 'Funny Shorts', blurb: STYLES.funny.blurb, format: 'vertical', style: 'funny', motions: MOTION_FOR.funny, brollRate: 'rich', sfxGain: 2, seconds: 30 },
  cinematic: { name: 'Cinematic Story', blurb: STYLES.cinematic.blurb, format: 'landscape', style: 'cinematic', motions: MOTION_FOR.cinematic, brollRate: 'balanced', sfxGain: -1, seconds: 60 },
  // ---- 4.3: one preset for each editing theme (src/edit/styles.js has what each theme does) ----
  essay: { name: 'Video Essay', blurb: STYLES.essay.blurb, format: 'landscape', style: 'essay', motions: MOTION_FOR.essay, brollRate: 'balanced', sfxGain: -3, seconds: 90 },
  creator: { name: 'Creator Pop', blurb: STYLES.creator.blurb, format: 'vertical', style: 'creator', motions: MOTION_FOR.creator, brollRate: 'max', sfxGain: 2, seconds: 30 },
  ugc: { name: 'UGC Raw', blurb: STYLES.ugc.blurb, format: 'vertical', style: 'ugc', motions: MOTION_FOR.ugc, brollRate: 'light', sfxGain: -2, seconds: 30 },
  luxury: { name: 'Luxury Editorial', blurb: STYLES.luxury.blurb, format: 'vertical', style: 'luxury', motions: MOTION_FOR.luxury, brollRate: 'balanced', sfxGain: -5, seconds: 30 },
  keynote: { name: 'SaaS Keynote', blurb: STYLES.keynote.blurb, format: '', style: 'keynote', motions: MOTION_FOR.keynote, brollRate: 'balanced', sfxGain: -1, seconds: 45 },
  podcast: { name: 'Podcast Clips', blurb: STYLES.podcast.blurb, format: 'vertical', style: 'podcast', motions: MOTION_FOR.podcast, brollRate: 'light', sfxGain: -1, seconds: 45 },
  pov: { name: 'POV Story', blurb: STYLES.pov.blurb, format: 'vertical', style: 'pov', motions: MOTION_FOR.pov, brollRate: 'light', sfxGain: -2, seconds: 20 },
  newsroom: { name: 'Newsroom Alert', blurb: STYLES.newsroom.blurb, format: 'vertical', style: 'newsroom', motions: MOTION_FOR.newsroom, brollRate: 'rich', sfxGain: 0, seconds: 40 },
  retro: { name: 'Retro Film', blurb: STYLES.retro.blurb, format: '', style: 'retro', motions: MOTION_FOR.retro, brollRate: 'balanced', sfxGain: -1, seconds: 30 },
  explainer: { name: 'Faceless Explainer', blurb: STYLES.explainer.blurb, format: 'landscape', style: 'explainer', motions: MOTION_FOR.explainer, brollRate: 'max', sfxGain: 0, seconds: 75 },
  acid: { name: 'Acid Pop', blurb: STYLES.acid.blurb, format: 'vertical', style: 'acid', motions: MOTION_FOR.acid, brollRate: 'rich', sfxGain: 2, seconds: 20 },
  calm: { name: 'Calm Minimal', blurb: STYLES.calm.blurb, format: '', style: 'calm', motions: MOTION_FOR.calm, brollRate: 'light', sfxGain: -6, seconds: 30 },
};
// ---- 4.4: one preset for each of the thirty-six new styles: its shape (vertical for social and lifestyle, wide
// for documentary, cinema and most business), its B-roll density and loudness, and a length that suits it ----
const SHAPE_44 = { viral: 'vertical', docs: 'landscape', business: 'landscape', cinema: 'landscape', lifestyle: 'vertical', graphic: 'vertical', ads: 'vertical' };
const SECONDS_44 = { viral: 30, docs: 90, business: 60, cinema: 45, lifestyle: 40, graphic: 25, ads: 25 };
const SHAPE_OWN = { reaction: 'vertical', walkthrough: '', demoday: '', market: 'vertical', storytime: 'vertical', vhs: 'vertical', pastel: '', golden: '', proof: 'vertical', monochrome: '' };
for (const id of Object.keys(STYLES_44)) {
  const st = STYLES_44[id];
  PRESETS[id] = { name: st.name, blurb: st.blurb, format: SHAPE_OWN[id] ?? SHAPE_44[st.group] ?? '', style: id, motions: MOTION_FOR[id] || [], brollRate: st.brollRate, sfxGain: st.sfxGain || 0, seconds: SECONDS_44[st.group] || 30 };
}
export const PRESET_IDS = Object.keys(PRESETS);
export const isPreset = (id) => typeof id === 'string' && !!PRESETS[id];

/**
 * What a preset means for a project: { format, style, seconds, own: { motions, brollRate, sfxGain } }.
 * `id` is one of PRESET_IDS. Null for anything else.
 */
export function presetOf(id) {
  const p = PRESETS[id];
  if (!p) return null;
  return {
    id, name: p.name, format: p.format, style: STYLES[p.style] ? p.style : 'clean', seconds: p.seconds,
    own: { motions: p.motions.filter((m) => MOTION_STYLES[m]), brollRate: p.brollRate, sfxGain: p.sfxGain },
  };
}
