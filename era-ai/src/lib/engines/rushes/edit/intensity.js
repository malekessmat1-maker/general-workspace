// 5.1: how much editing a take gets. Three intensities, chosen on three cards before a video is made and changeable
// afterwards (Styles). Each is a few plain decisions written into the take itself, so the preview and the export
// are the same thing:
//   - how much of the talk has B-roll over it (a share of the seconds, held inside the intensity's range where the
//     words give enough to show),
//   - the caption style a new take starts with (Caption Studio; the person's own choice is never replaced),
//   - how many animated graphics come from what is said, and whether key lines are set with depth behind the speaker,
//   - transitions, cut-away pages, split-screen B-roll, and how loud the sound effects sit.
// Whatever the intensity, the rules that keep a frame readable are the same: nothing covers a face, nothing sits on
// a caption, a logo is never cropped, the camera keeps calm (edit/calm.js, engine/arrange.js).
import { planBroll, MIN_BROLL } from './broll.js';

export const INTENSITIES = [
  { id: 'clean', name: 'Clean & Polished', broll: [0.15, 0.30], rate: { every: [15, 13], hold: MIN_BROLL + 0.7 }, captions: 'clean-block', sfxGain: -3,
    line: 'The speaker carries it. A little B-roll as proof, quiet cuts on the eye-line, clean captions.',
    has: ['B-roll over 15 to 30% of the talk', 'Clean phrase captions', 'Numbers and lists only', 'Cuts and soft fades', 'Sound effects kept low'] },
  { id: 'hybrid', name: 'High-Retention Hybrid', broll: [0.35, 0.55], rate: { every: [7.6, 6.8], hold: MIN_BROLL + 0.7 }, captions: 'hormozi', sfxGain: 0,
    line: 'A picture for what is said, captions that move with the voice, graphics and sound in balance.',
    has: ['B-roll over 35 to 55% of the talk', 'Kinetic captions', 'Counters, lists, icons, key lines', 'Transitions where the picture changes', 'Sound effects by rule'] },
  { id: 'max', name: 'Max Overload', broll: [0.65, 0.90], rate: { every: [4.6, 4.2], hold: MIN_BROLL + 0.9 }, captions: 'hormozi', sfxGain: 2,
    line: 'Something new every few seconds: heavy B-roll, split screens, words with depth behind the speaker, counters, rich sound.',
    has: ['B-roll over 65 to 90% of the talk', 'Kinetic captions, key lines in 3D behind the speaker', 'Animated counters and split screens', 'Stylized transitions and comparison pages', 'Rich sound effects', 'Still face-safe and readable'] },
];
export const DEFAULT_INTENSITY = 'hybrid';
export const isIntensity = (id) => INTENSITIES.some((x) => x.id === id);
export const intensityOf = (id) => INTENSITIES.find((x) => x.id === id) || null;

const r3 = (v) => Math.round(v * 1000) / 1000;
const copy = (v) => JSON.parse(JSON.stringify(v));
const autoShot = (b) => !!b && b.auto === true && b.by === 'auto';

/**
 * How much of the talk has B-roll over it: { talk, covered (seconds), share (0 to 1), shots }. The talk is every
 * scene of footage that is heard; a slot still waiting for its picture counts (it is where one is wanted).
 */
export function brollShare(tl, ctx = {}) {
  const media = new Map((ctx.media || []).map((m) => [m.id, m]));
  let talk = 0, covered = 0, shots = 0;
  for (const s of (tl && tl.scenes) || []) {
    const m = s.a && media.get(s.a.media);
    if (!s.a || s.a.mute || (ctx.media && (!m || m.kind !== 'video'))) continue;
    talk += s.len;
    const spans = (s.b || []).filter((b) => b && (b.media || b.find)).map((b) => [Math.max(0, b.at || 0), Math.min(s.len, (b.at || 0) + (b.len || 0))]).filter((x) => x[1] > x[0]).sort((x, y) => x[0] - y[0]);
    shots += spans.length;
    let end = 0;
    for (const [a, b] of spans) { if (b > end) { covered += b - Math.max(a, end); end = b; } }
  }
  return { talk: r3(talk), covered: r3(covered), share: talk > 0 ? r3(covered / talk) : 0, shots };
}

/**
 * Bring a take's B-roll to its intensity: ask for pictures at the intensity's pace, then hold the share of the talk
 * they cover inside its range. Over the range, the shots Rushes chose that crowd their neighbours most go first;
 * under it, the shots Rushes chose stay a little longer (never past six and a half seconds, never into the next
 * shot or the next scene), and then more are asked for. A shot the person or an AI put there is never removed or
 * changed. Resolves { timeline, share, added, dropped, stretched, short }: `short` when the words do not name
 * enough to show to reach the range (the share is then what could be had, and is not padded).
 */
export function fitBroll(input, ctx = {}, id, { plan = true } = {}) {
  const it = intensityOf(id);
  let tl = copy(input);
  if (!it) return { timeline: tl, ...brollShare(tl, ctx), added: 0, dropped: 0, stretched: 0, short: false };
  const [lo, hi] = it.broll;
  const wide = tl.width > tl.height * 1.2;
  let added = 0, dropped = 0, stretched = 0;
  const ask = (every) => { const r = planBroll(tl, ctx, { every, hold: it.rate.hold, max: 80 }); tl = r.timeline; added += r.added; };
  const stretch = () => {
    for (const s of tl.scenes) {
      const list = (s.b || []).slice().sort((x, y) => x.at - y.at);
      for (let i = 0; i < list.length; i++) {
        if (brollShare(tl, ctx).share >= (lo + hi) / 2) return;
        const b = list[i];
        if (!autoShot(b)) continue;
        const room = Math.min(i + 1 < list.length ? list[i + 1].at - 0.05 : s.len, s.len) - b.at;
        const len = r3(Math.min(6.5, room));
        if (len > b.len + 0.05) { b.len = len; stretched++; }
      }
    }
  };
  // Under the range: more are asked for first (closer together, then back to back), and only then do the shots
  // Rushes chose stay longer. A picture for what is said comes before a picture held for the sake of the number.
  const pace = wide ? it.rate.every[0] : it.rate.every[1];
  if (plan) { ask(pace); for (const k of [0.75, 0.55]) if (brollShare(tl, ctx).share < (lo + hi) / 2) ask(Math.max(MIN_BROLL + 0.2, pace * k)); }
  if (brollShare(tl, ctx).share < lo) stretch();
  // Over the range: the automatic shot nearest to the one before it goes, until the share is inside.
  for (let guard = 0; guard < 200 && brollShare(tl, ctx).share > hi; guard++) {
    let best = null, t0 = 0, last = -99;
    for (const s of tl.scenes) {
      for (const b of (s.b || []).slice().sort((x, y) => x.at - y.at)) {
        const at = t0 + b.at;
        if (autoShot(b) && (!best || at - last < best.gap)) best = { gap: at - last, s, id: b.id };
        last = at + (b.len || 0);
      }
      t0 += s.len;
    }
    if (!best) break;
    best.s.b = best.s.b.filter((b) => b.id !== best.id);
    dropped++;
  }
  // (And if what is left is still over, the automatic shots give back the time they were stretched by.)
  for (let guard = 0; guard < 400 && brollShare(tl, ctx).share > hi; guard++) {
    let cut = false;
    for (const s of tl.scenes) for (const b of s.b || []) if (autoShot(b) && b.len > MIN_BROLL + 0.25 && brollShare(tl, ctx).share > hi) { b.len = r3(b.len - 0.25); cut = true; }
    if (!cut) break;
  }
  // Max Overload: one automatic shot in three shares the frame with the speaker instead of covering them.
  if (it.id === 'max') {
    let n = 0;
    for (const s of tl.scenes) for (const b of s.b || []) {
      if (!autoShot(b) || (b.layout && b.layout !== 'full' && b.by2 !== 'intensity')) continue;
      n++;
      if (n % 3 === 0) { b.layout = wide ? 'split-left' : 'split-top'; b.by2 = 'intensity'; }
    }
  } else for (const s of tl.scenes) for (const b of s.b || []) if (b && b.by2 === 'intensity') { b.layout = 'full'; delete b.by2; }
  const now = brollShare(tl, ctx);
  return { timeline: tl, ...now, added, dropped, stretched, short: now.talk >= 8 && now.share < lo - 0.005 };
}

const STUDIO_SET = ['captionPreset', 'captionFont', 'captionWeight', 'captionPerLine', 'captionColor', 'captionActive', 'captionStroke', 'captionBg', 'captionY', 'captionAnim', 'captionBehind'];
/**
 * What an intensity sets on a take the first time the take meets it (and again when the intensity is changed):
 * how loud the effects sit, whether comparison pages and transitions are used, and the caption style, unless the
 * person chose a caption style of their own. `preset(look, id)` applies a Caption Studio style to a look.
 * Changes `tl` in place; true when something was set.
 */
export function startIntensity(tl, preset) {
  const it = intensityOf(tl && tl.intensity);
  if (!it || tl.intensityOn === it.id) return false;
  const was = intensityOf(tl.intensityOn);
  // Loudness: the intensity's own, on top of what the style or a preset asked for (taking the last intensity's back).
  const base = (Number(tl.sfxGain) || 0) - (was ? was.sfxGain : 0);
  const gain = Math.max(-12, Math.min(12, base + it.sfxGain));
  if (gain) tl.sfxGain = gain; else delete tl.sfxGain;
  if (it.id === 'clean') { tl.pages = false; tl.autoTrans = false; }
  else if (was && was.id === 'clean') { delete tl.pages; delete tl.autoTrans; }
  const L = tl.look || {};
  const own = STUDIO_SET.some((k) => L[k] !== undefined && L[k] !== '') && L.captionBy !== 'intensity';
  if (!own && typeof preset === 'function') { tl.look = { ...preset(L, it.captions), captionBy: 'intensity' }; }
  tl.intensityOn = it.id;
  return true;
}

/**
 * The animated graphics that come from what is said, at this take's intensity. Clean & Polished keeps the ones
 * that are proof (a number, a list, a comparison) and keeps them well apart; Max Overload sets the key lines with
 * depth behind the speaker. Only graphics Rushes placed itself are touched. Changes `tl` in place; resolves how
 * many were left out.
 */
export function intensityMotion(tl) {
  const it = intensityOf(tl && tl.intensity);
  if (!it) return 0;
  let out = 0, T = 0, last = -99;
  for (const s of tl.scenes) {
    const mine = (g) => g && g.auto && g.by === 'motion';
    if (it.id === 'clean') {
      s.g = (s.g || []).filter((g) => {
        if (!mine(g)) return true;
        const at = T + (g.at || 0);
        if (g.kind === 'kinetic' || g.kind === 'icon' || g.kind === 'sticker' || at - last < 12) { out++; return false; }
        last = at;
        return true;
      });
    } else if (it.id === 'max') {
      for (const g of s.g || []) if (mine(g) && g.kind === 'kinetic' && s.a && !(g.props && g.props.behind === false)) g.props = { ...(g.props || {}), behind: true, depth: (g.props && g.props.depth) || 1 };
    }
    T += s.len;
  }
  return out;
}
