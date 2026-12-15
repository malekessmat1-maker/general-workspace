// A Learned Style Blueprint (4.7): what a set of reference edits has in common, put as a Rushes editing style.
//
// The deep analyzer (deepAnalyzer.js) measures each reference: its cuts, what each cut is, what the camera does, the
// grade, the captions, the sound. This file puts the measures of a group of references together (the edits that did
// best count for more, where a master list says how each did) and writes the result in the parts a Rushes direction
// has: rhythm, camera, captions, fonts, palette, grade, plates, B-roll, transitions, titles and sound. The grade is
// kept as measured (contrast, saturation, warmth, lifted blacks, split toning, vignette, grain, letterbox), not as
// the nearest of the built-in ones.
//
// A blueprint is not a copy of the references. Rushes' own rules are applied to it as it is made: one caption layer
// (a reference that runs a headline and captions over each other gets one of them as its captions), sizes and word
// counts inside what stays readable, and nothing placed where the layout solver would have to move it. What was
// tidied is listed in `rules.notes`, so the person sees what was learned and what was cleaned up.
import { GRADES, STYLES, STYLE_IDS } from '../edit/styles.js';
import { cleanDirection, FONTS, CAMERAS, PLACES, DENSITIES, FRAMES, TITLE_ANIMS, MUSIC_BEDS, ENERGIES, FLAVORS, domainsOf } from '../edit/custom.js';
import { CAPTION_MODES, TEXT_MODES } from '../engine/kit-base.js';
import { TRANSITIONS } from '../engine/timeline.js';
import { cleanStyleName } from './library.js';
import { gradeOfColour } from './deepAnalyzer.js';

export const BLUEPRINT_VERSION = 1;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (v) => Math.round(v * 100) / 100;
const hashOf = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const rgbOf = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const hex2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
const hexOf = (c) => `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}`.toUpperCase();
const lumOf = (c) => (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114);
const satOf = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx > 20 ? (mx - mn) / mx : 0; };

/**
 * The colour of a set of captions' letters. Each file gives one reading, and a reading can be off (lettering over a
 * busy picture reads muddy): the readings are sorted into white, black, a colour, or unclear, and the kind most of
 * them are is taken, as the middle of that kind. Unclear readings never win: letters are white unless seen otherwise.
 */
function inkOf(pairs) {
  const kinds = { white: [], black: [], colour: [], unclear: [] };
  let total = 0;
  for (const [c, w] of pairs) { if (!c || !(w > 0)) continue; total += w; const l = lumOf(c), sa = satOf(c); kinds[l >= 190 && sa < 0.25 ? 'white' : l <= 60 ? 'black' : sa >= 0.4 && l >= 90 ? 'colour' : 'unclear'].push([c, w]); }
  const share = (k) => kinds[k].reduce((a, x) => a + x[1], 0) / (total || 1);
  const mid = (list) => [0, 1, 2].map((k) => wMedian(list.map(([c, w]) => [c[k], w])));
  let kind = 'white';
  if (share('colour') >= 0.5) kind = 'colour'; else if (share('black') >= 0.5) kind = 'black';
  return { ink: kinds[kind].length ? mid(kinds[kind]) : [255, 255, 255], inkKind: kind, inkSure: r2(share(kind)) };
}

/** The middle of a set of numbers, each counted by its weight. */
function wMedian(pairs) {
  const list = pairs.filter(([v, w]) => Number.isFinite(v) && w > 0).sort((a, b) => a[0] - b[0]);
  if (!list.length) return 0;
  const total = list.reduce((a, x) => a + x[1], 0);
  let acc = 0;
  for (const [v, w] of list) { acc += w; if (acc >= total / 2) return v; }
  return list[list.length - 1][0];
}
const wMean = (pairs) => { const list = pairs.filter(([v, w]) => Number.isFinite(v) && w > 0); const t = list.reduce((a, x) => a + x[1], 0); return t ? list.reduce((a, x) => a + x[0] * x[1], 0) / t : 0; };
/** Shares of each answer, by weight: { answer: share }, the largest first. */
function wVote(pairs) {
  const m = new Map();
  let total = 0;
  for (const [k, w] of pairs) { if (k == null || k === '' || !(w > 0)) continue; m.set(k, (m.get(k) || 0) + w); total += w; }
  return Object.fromEntries([...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r2(v / (total || 1))]));
}
const topOf = (votes, d = '') => Object.keys(votes)[0] ?? d;

// ---- words in notes ------------------------------------------------------------------------------------------------
// What someone wrote about an edit ("bold condensed caps with a yellow keyword box") read for the few things the
// frames cannot tell: the kind of typeface, and plates the eye sees that a measure may not (frosted glass).
const FONT_WORDS = [
  [/\b(serif|italic|editorial|didone|garamond|bodoni)\b/i, [['Playfair Display', 'Inter'], ['Instrument Serif', 'Manrope'], ['Fraunces', 'Outfit'], ['Cormorant Garamond', 'Sora']]],
  [/\b(condensed|tall|impact|compressed|narrow)\b/i, [['Anton', 'Inter'], ['Bebas Neue', 'Inter'], ['Oswald', 'DM Sans']]],
  [/\b(mono|monospace|typewriter|typed|terminal|code)\b/i, [['JetBrains Mono', 'Space Grotesk'], ['Space Mono', 'Inter'], ['DM Mono', 'Archivo']]],
  [/\b(hand|handwritten|marker|script|scribble|brush)\b/i, [['Permanent Marker', 'Inter'], ['Caveat', 'DM Sans']]],
  [/\b(comic|cartoon|bubble)\b/i, [['Bangers', 'Outfit'], ['Rubik', 'Rubik']]],
  [/\b(rounded|playful|friendly|soft)\b/i, [['Poppins', 'DM Sans'], ['Rubik', 'Inter'], ['Outfit', 'Inter']]],
  [/\b(tech|geometric|futur|ui|product|saas|display)\b/i, [['Sora', 'Inter'], ['Space Grotesk', 'Manrope'], ['Unbounded', 'DM Sans']]],
  [/\b(heavy|black|ultra|bold|chunky|thick)\b/i, [['Archivo Black', 'Inter'], ['Montserrat', 'Inter'], ['Anton', 'Outfit']]],
  [/\b(grotesk|grotesque|sans|clean|minimal|neutral|helvetic)\b/i, [['Inter', 'Inter'], ['Manrope', 'Manrope'], ['Plus Jakarta Sans', 'Inter']]],
];
const PLATE_WORDS = [[/\b(frosted|glass|blur(red)? (strip|plate|panel))\b/i, 'glass'], [/\b(terminal|console)\b/i, 'terminal'], [/\b(comic|speech bubble|balloon)\b/i, 'comic'], [/\b(tape|label)\b/i, 'tape'], [/\bhud\b/i, 'hud'], [/\b(brutal|hard border)\b/i, 'brutal'], [/\b(news|banner|ticker|lower[- ]third)\b/i, 'banner'], [/\b(paper|card stock|clipping)\b/i, 'paper'], [/\b(pill|capsule)\b/i, 'pill'], [/\b(card|rounded panel)\b/i, 'card']];
const LOOK_WORDS = [[/\b(karaoke|word[- ]by[- ]word highlight|highlighted word)\b/i, 'karaoke'], [/\b(typewriter|typed on|types on)\b/i, 'typewriter'], [/\b(outline(d)?( fill)?|stroke only)\b/i, 'outline'], [/\b(glow|neon)\b/i, 'glow'], [/\b(highlighter|marker swipe|underline swipe)\b/i, 'marker'], [/\b(speech bubble|balloon)\b/i, 'bubble'], [/\b(serif|italic)\b/i, 'serif'], [/\b(condensed)\b/i, 'condensed']];

/** The first of `table` whose words are in `text`, or null. */
const wordHit = (table, text) => { for (const [re, val] of table) if (re.test(text)) return val; return null; };
/**
 * What most of a set of notes say: each note names at most one of `table` (its first hit); the answer named by the
 * most notes, when a fair share of them name it (one note in twenty mentioning a serif does not make a serif style).
 */
function wordVote(table, texts, share = 0.3) {
  const list = texts.filter((t) => t && t.trim());
  if (!list.length) return null;
  const votes = new Map();
  for (const t of list) { const i = table.findIndex(([re]) => re.test(t)); if (i >= 0) votes.set(i, (votes.get(i) || 0) + 1); }
  const top = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return top && top[1] >= Math.max(1, Math.ceil(list.length * share)) ? table[top[0]][1] : null;
}

// ---- putting the measures together -----------------------------------------------------------------------------------
/**
 * The measures of a group of edits as one set of numbers: `edits` are [{ analyses: [analysis], weight }]. Each
 * file counts by its edit's weight and its own length (a long edit kept as several files is one edit).
 */
export function summarize(edits) {
  const items = [];
  for (const ed of edits || []) {
    const list = (ed.analyses || []).filter((a) => a && a.cuts);
    const total = list.reduce((a, x) => a + (x.file.read.seconds || 0), 0) || 1;
    for (const a of list) items.push({ a, w: (ed.weight || 1) * ((a.file.read.seconds || 0) / total) });
  }
  if (!items.length) return null;
  const P = (fn) => items.map(({ a, w }) => [fn(a), w]);
  const seconds = items.reduce((s, x) => s + (x.a.file.read.seconds || 0), 0);
  const withCuts = items.filter((x) => x.a.cuts.count >= 2);
  const PC = (fn) => (withCuts.length ? withCuts : items).map(({ a, w }) => [fn(a), w]);
  // What the cuts are, over all the cuts of the group.
  const trans = new Map();
  let transN = 0;
  for (const { a, w } of items) for (const [k, v] of Object.entries(a.transitions.counts || {})) { trans.set(k, (trans.get(k) || 0) + v * w); transN += v * w; }
  const transitions = Object.fromEntries([...trans.entries()].sort((x, y) => y[1] - x[1]).map(([k, v]) => [k, r2(v / (transN || 1))]));
  const dirs = { left: 0, right: 0, up: 0, down: 0 };
  for (const { a, w } of items) for (const t of a.transitions.list || []) if (t.dir && (t.type === 'whip-pan' || t.type === 'wipe')) dirs[t.dir] += w;
  // The camera: shares of the shots.
  const cam = { static: 0, drift: 0, push: 0, handheld: 0, whip: 0 };
  let camN = 0;
  for (const { a, w } of items) for (const k of Object.keys(cam)) { const v = ((a.camera.kinds || {})[k] || 0) * w; cam[k] += v; camN += v; }
  for (const k of Object.keys(cam)) cam[k] = r2(cam[k] / (camN || 1));
  // Captions: among the edits that have them.
  const capped = items.filter((x) => x.a.captions && x.a.captions.on);
  const capShare = items.length ? capped.reduce((s, x) => s + x.w, 0) / items.reduce((s, x) => s + x.w, 0) : 0;
  const C = (fn) => capped.map(({ a, w }) => [fn(a.captions), w]);
  const medRgb = (pairs) => { const list = pairs.filter(([c]) => c); return list.length ? [0, 1, 2].map((k) => wMedian(list.map(([c, w]) => [c[k], w]))) : null; };
  const captions = capped.length ? {
    share: r2(capShare), zone: topOf(wVote(C((c) => c.zone)), 'lower'), zones: wVote(C((c) => c.zone)), y: r2(wMedian(C((c) => c.y))),
    lines: r2(wMedian(C((c) => c.lines))), words: r2(wMedian(C((c) => c.words))), wordsPerLine: r2(wMedian(C((c) => c.wordsPerLine))), chunkSeconds: r2(wMedian(C((c) => c.chunkSeconds))),
    size: r2(wMedian(C((c) => c.sizeRel))), upper: wMean(C((c) => (c.upper ? 1 : 0))) >= 0.55, plated: r2(wMean(C((c) => (c.plate ? 1 : 0)))), plateTone: topOf(wVote(C((c) => (c.plate ? c.plate.tone : '')))),
    plate: medRgb(C((c) => (c.plate ? rgbOf(c.plate.hex) : null))), ...inkOf(C((c) => rgbOf(c.ink))), accent: medRgb(C((c) => { const x = c.accent ? rgbOf(c.accent) : null; return x && satOf(x) >= 0.4 && lumOf(x) >= 90 ? x : null; })),
    accented: r2(wMean(C((c) => { const x = c.accent ? rgbOf(c.accent) : null; return x && satOf(x) >= 0.4 && lumOf(x) >= 90 ? 1 : 0; }))),
    entry: topOf(wVote(C((c) => c.entry && c.entry.type)), 'cut'), entries: wVote(C((c) => c.entry && c.entry.type)), onScreen: r2(wMedian(C((c) => c.share))), second: r2(wMean(C((c) => (c.second && c.second.events >= Math.max(4, (c.events || 0) * 0.25) ? 1 : 0)))),
  } : { share: r2(capShare) };
  // The grade: each part's middle value.
  // (Worked out again from the colour as measured: the measures outlive a change to how they are read.)
  for (const x of items) x.g = x.a.colour ? gradeOfColour(x.a.colour) : null;
  const G = (k, d = 0) => r2(wMedian(items.map(({ g, w }) => [g && g[k] != null ? Number(g[k]) : d, w])));
  const tints = items.filter((x) => x.g && x.g.tint);
  const tintShare = tints.reduce((s, x) => s + x.w, 0) / items.reduce((s, x) => s + x.w, 0);
  const grade = {
    contrast: G('contrast', 1), saturation: G('saturation', 1), brightness: G('brightness', 1), warmth: G('warmth', 0), vignette: G('vignette', 0), grain: G('grain', 0),
    letterbox: wMean(items.map(({ g, w }) => [g && g.letterbox ? 1 : 0, w])) >= 0.5,
    fade: r2(wMean(items.map(({ g, w }) => [(g && g.fade) || 0, w]))),
    ...(tintShare >= 0.5 ? { tint: [hexOf(medRgb(tints.map(({ g, w }) => [rgbOf(g.tint[0]), w]))), hexOf(medRgb(tints.map(({ g, w }) => [rgbOf(g.tint[1]), w]))), r2(wMedian(tints.map(({ g, w }) => [g.tint[2], w])))] } : null),
  };
  // The colours that fill the most of the pictures, across the group.
  const pal = new Map();
  for (const { a, w } of items) for (const p of (a.colour && a.colour.palette) || []) { const c = rgbOf(p.hex); if (!c) continue; const key = c.map((v) => v >> 5).join(','); const e = pal.get(key) || [0, 0, 0, 0]; e[0] += c[0] * p.share * w; e[1] += c[1] * p.share * w; e[2] += c[2] * p.share * w; e[3] += p.share * w; pal.set(key, e); }
  const palette = [...pal.values()].sort((x, y) => y[3] - x[3]).slice(0, 8).map((e) => [e[0] / e[3], e[1] / e[3], e[2] / e[3]]);
  const sounded = items.filter((x) => x.a.audio && !x.a.audio.silent);
  const S = (fn) => sounded.map(({ a, w }) => [fn(a.audio), w]);
  const tempos = sounded.filter((x) => x.a.audio.bpm > 0);
  return {
    edits: (edits || []).length, files: items.length, seconds: Math.round(seconds),
    shape: topOf(wVote(P((a) => a.file.shape)), 'vertical'),
    cuts: {
      shot: r2(wMedian(PC((a) => a.cuts.shots.median))), short: r2(wMedian(PC((a) => a.cuts.shots.p10))), long: r2(wMedian(PC((a) => a.cuts.shots.p90))), perMin: r2(wMedian(P((a) => a.cuts.perMin))),
      hookRate: r2(wMean(P((a) => a.cuts.hook.rate))), bodyRate: r2(wMean(P((a) => a.cuts.body.rate))), accel: r2((wMean(P((a) => a.cuts.hook.rate)) + 0.02) / (wMean(P((a) => a.cuts.body.rate)) + 0.02)),
      onBeat: r2(wMedian(tempos.map(({ a, w }) => [a.audio.onBeat, w]))), onHit: r2(wMedian(S((x) => x.onHit))),
    },
    transitions, dirs, camera: {
      ...cam, punchPerMin: r2(wMean(P((a) => a.camera.punchPerMin || 0))), snapPerMin: r2(wMean(P((a) => a.camera.snapPerMin || 0))), punchScale: r2(wMedian(items.filter((x) => x.a.camera.punchScale > 0).map(({ a, w }) => [a.camera.punchScale, w]))) || 0,
      zoomRate: r2(wMedian(P((a) => a.camera.zoomRate || 0))), jolts: r2(wMean(P((a) => ((a.effects || []).filter((e) => e.type === 'jolt' || e.type === 'flash' || e.type === 'glitch').length / Math.max(1, a.file.read.seconds)) * 60))),
    },
    captions, grade, palette: palette.map(hexOf),
    layout: { split: r2(wMean(P((a) => (a.layout && a.layout.split ? 1 : 0)))), cardsPerMin: r2(wMean(P((a) => (a.layout && a.layout.cards ? a.layout.cards.perMin : 0)))), cardKind: topOf(wVote(P((a) => (a.layout && a.layout.cards && a.layout.cards.count ? a.layout.cards.kind : '')))), away: r2(wMedian(P((a) => (a.shots ? a.shots.away : 1)))), talking: r2(wMean(P((a) => (a.shots && a.shots.talking ? 1 : 0)))) },
    sound: sounded.length ? {
      share: r2(sounded.length / items.length), bpm: Math.round(wMedian(tempos.map(({ a, w }) => [a.audio.bpm, w]))) || 0, steady: r2(tempos.reduce((s, x) => s + x.w, 0) / sounded.reduce((s, x) => s + x.w, 0)),
      bassPerMin: r2(wMedian(S((x) => x.bassHitsPerMin || 0))), sfxPerMin: r2(wMedian(S((x) => x.sfxPerMin || 0))), risersPerMin: r2(wMean(S((x) => ((x.risers || 0) / Math.max(1, x.seconds)) * 60))), whooshOnCuts: r2(wMean(S((x) => x.whooshOnCuts || 0))),
      speech: r2(wMedian(S((x) => x.speechShare || 0))), duckDb: r2(wMedian(sounded.filter((x) => x.a.audio.duckDb != null).map(({ a, w }) => [a.audio.duckDb, w]))), lufs: r2(wMedian(sounded.filter((x) => x.a.audio.lufs != null).map(({ a, w }) => [a.audio.lufs, w]))), hookLift: r2(wMedian(sounded.filter((x) => x.a.audio.hookLift != null).map(({ a, w }) => [a.audio.hookLift, w]))),
    } : null,
  };
}

// ---- measures as a direction -----------------------------------------------------------------------------------------
const TRANS_OF = { 'hard-cut': 'cut', 'jump-cut': 'cut', 'smash-cut': 'smash', 'whip-pan': 'whip-left', glitch: 'glitch', flash: 'flash', burn: 'burn', 'zoom-through': 'zoom', 'blur-cut': 'blur', dissolve: 'fade', dip: 'dip', 'page-turn': 'page', wipe: 'wipe-left', iris: 'iris' };
const FLAVOUR_WORDS = [[/\b(comic|meme|gag|funny|cartoon|sitcom|parody)\b/i, 'comedy'], [/\b(vhs|tape|retro|analog|camcorder|crt)\b/i, 'tape'], [/\b(news|report|investigat\w*|dossier|crime|documentary)\b/i, 'news'],
  [/\b(paper|archive|collage|scrapbook|clipping|zine)\b/i, 'paper'], [/\b(ui|saas|terminal|data|tech|hud|app|dashboard|product)\b/i, 'digital'], [/\b(kitchen|food|recipe|asmr|macro)\b/i, 'kitchen'],
  [/\b(gym|car|cars|metal|sport|sports|speed|velocity|engine)\b/i, 'metal'], [/\b(street|handheld|vox pop|ugc|vlog)\b/i, 'street'], [/\b(cinema|cinematic|film|luxury|editorial)\b/i, 'cinematic'],
  [/\b(hype|trap|drill|phonk|beat[- ]sync\w*|lyric)\b/i, 'hype'], [/\b(calm|soft|minimal|ambient|lo-?fi)\b/i, 'soft'], [/\b(podcast|interview|studio|talk)\b/i, 'studio']];
const KIND_WORDS = [[/podcast|interview|talk|monologue|creator|hook|viral|retention|vlog|ugc/i, 'creator'], [/lyric|music|song|beat|dance/i, 'music'], [/explainer|motion[- ]graphic|infograph|education|tutorial|lesson/i, 'education'], [/luxury|editorial|fashion|premium|jewel|watch/i, 'luxury'], [/saas|ui\b|product|launch|app\b|tech|software|demo/i, 'tech'], [/documentary|true crime|dossier|investigat|case file|mystery/i, 'crime'], [/histor|archive|biograph/i, 'history'], [/car|sport|speed|velocity|athlete|gym|fitness|workout/i, 'fitness'], [/collage|brutalis|retro|vhs|film|analog|zine/i, 'retro'], [/ad\b|ads\b|direct[- ]response|persuasion|offer|sales|business|finance/i, 'business'], [/food|cook|kitchen|recipe/i, 'food'], [/travel|cinematic|landscape/i, 'travel'], [/game|gaming|esport/i, 'gaming'], [/news|report|breaking/i, 'news'], [/calm|asmr|lo-?fi|study|minimal/i, 'calm']];

/** The grade of the built-in ones nearest a measured one (for the name shown beside it; the measured grade is what is used). */
export function nearestGrade(g) {
  let best = 'natural', bd = Infinity;
  for (const [id, x] of Object.entries(GRADES)) {
    if (id === 'none' || id.includes('-')) continue;
    const d = Math.abs((x.contrast ?? 1) - g.contrast) * 2 + Math.abs((x.saturation ?? 1) - g.saturation) * 1.4 + Math.abs((x.warmth || 0) - g.warmth) * 3 + Math.abs((x.vignette || 0) - g.vignette) * 0.6 + Math.abs((x.grain || 0) - g.grain) * 1.5 + (!!x.letterbox !== !!g.letterbox ? 0.15 : 0) + Math.abs((x.fade || 0) - (g.fade || 0)) * 2 + (!!x.tint !== !!g.tint ? 0.12 : 0);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}

/** A measured grade made safe to use: every part inside what the engine draws well. */
export function cleanGrade(g = {}) {
  const tint = Array.isArray(g.tint) && g.tint.length >= 3 && rgbOf(g.tint[0]) && rgbOf(g.tint[1]) ? [hexOf(rgbOf(g.tint[0])), hexOf(rgbOf(g.tint[1])), r2(clamp(Number(g.tint[2]) || 0.2, 0.08, 0.4))] : null;
  const fade = r2(clamp(Number(g.fade) || 0, 0, 0.2));
  return {
    contrast: r2(clamp(Number(g.contrast) || 1, 0.85, 1.32)), saturation: r2(clamp(g.saturation == null ? 1 : Number(g.saturation), 0, 1.45)), brightness: r2(clamp(Number(g.brightness) || 1, 0.92, 1.08)),
    warmth: r2(clamp(Number(g.warmth) || 0, -0.28, 0.28)), vignette: r2(clamp(Number(g.vignette) || 0, 0, 0.5)), grain: r2(clamp(Number(g.grain) || 0, 0, 0.3)), letterbox: !!g.letterbox,
    ...(fade >= 0.03 ? { fade } : null), ...(tint ? { tint } : null),
  };
}

/**
 * The blueprint of a group of edits. group: { title, edits: [{ title, weight, row, note, analyses }], from }.
 * Resolves { v, id, name, summary, source, measures, direction, grade, rules, confidence }, or null when nothing
 * in the group could be measured.
 */
export function blueprintOf(group, { name = '' } = {}) {
  const edits = (group && group.edits) || [];
  const m = summarize(edits);
  if (!m) return null;
  const notes = edits.map((e) => e.note).filter(Boolean);
  const texts = (...keys) => notes.map((n) => keys.map((k) => n[k] || '').join(' . '));
  const titles0 = edits.map((e) => e.title || '');
  const titleText = `${group.title || ''} ${titles0.join(' ')}`;
  const pickBy = (list, salt) => list[parseInt(hashOf(`${group.title}|${salt}`), 36) % list.length];
  const tidy = [];
  // ---- rhythm
  const shot = m.cuts.shot || 2;
  const a = clamp(r2((m.cuts.short + shot) / 2 || shot * 0.7), 0.6, 6), b = clamp(r2((shot + m.cuts.long) / 2 || shot * 1.4), a + 0.3, 8);
  // ---- camera
  // (Snap zooms and punch-ins for each shot there is: a hit on one shot in four is the style's camera; fewer is an accent.)
  const hits = m.camera.punchPerMin + m.camera.snapPerMin;
  const perShot = hits / Math.max(4, m.cuts.perMin + 1);
  let camera = 'punch';
  if (perShot >= 0.25 && m.cuts.onBeat >= 0.6 && m.sound && m.sound.bpm) camera = 'beat';
  else if (perShot >= 0.25) camera = 'snap';
  else if (m.camera.handheld >= 0.4) camera = 'handheld';
  else if (perShot >= 0.12) camera = 'snap-hold';
  else if (m.camera.push >= 0.3) camera = 'push';
  else if (m.camera.drift >= 0.36) camera = 'drift';
  else if (m.camera.static >= 0.55) camera = 'static';
  else if (m.camera.handheld >= 0.28) camera = 'handheld';
  // ---- captions
  const c = m.captions;
  const has = c.share >= 0.4 && c.zone;
  const capTexts = texts('captions'), typeTexts = texts('type', 'captions');
  let look = 'clean', capWords = 3, size = 0.9, upper = false, place = 'lower', plate = 'plain';
  if (has) {
    capWords = clamp(Math.round(c.words || 2), 1, 5);
    if (c.words > 5) tidy.push(`The references show up to ${Math.round(c.words)} words at once; the style shows 5 at most, so each stays readable.`);
    size = r2(clamp(0.75 + (c.size - 0.7) * 0.42, 0.75, 1.25));
    if (c.size > 1.9) tidy.push('The references set their captions very large; the style keeps them at the largest size that leaves the picture clear.');
    upper = !!c.upper;
    place = PLACES.includes(c.zone) ? c.zone : 'lower';
    const entry = c.entry;
    look = wordVote(LOOK_WORDS, capTexts, 0.4) || (entry === 'slam' ? 'slam' : entry === 'bounce' ? 'bounce' : entry === 'pop' ? (c.plated >= 0.5 && capWords <= 2 ? 'box' : 'pop') : entry === 'fade' ? 'fade' : entry === 'slide' ? 'slide'
      : c.plated >= 0.5 ? (capWords <= 2 ? 'box' : c.plateTone === 'light' ? 'pill' : 'native') : c.accented >= 0.5 && capWords >= 3 ? 'karaoke' : upper ? (capWords <= 2 ? 'block' : 'pop') : 'clean');
    plate = wordVote(PLATE_WORDS, capTexts, 0.4) || (c.plated >= 0.5 ? (c.plateTone === 'light' ? (capWords <= 3 ? 'pill' : 'paper') : c.plateTone === 'colour' ? 'banner' : 'plate') : upper ? 'plain' : 'minimal');
    if (c.second >= 0.4) tidy.push('The references run two layers of words at once (a headline and captions). The style keeps one caption layer; the headline has its own place, and the layout keeps them apart.');
    // (In the middle of the frame captions sit on the speaker: with a talking head, they go below the face.)
    if (place === 'center' && m.layout.talking >= 0.5 && !m.layout.split) { place = 'lower'; tidy.push('The references put captions across the middle of the frame, over the speaker; the style sets them lower, clear of the face.'); }
  } else tidy.push('The references carry few captions or none; the style uses a small, quiet caption for what is said.');
  if (!CAPTION_MODES.includes(look)) look = 'pop';
  if (!TEXT_MODES.includes(plate)) plate = 'plain';
  // ---- type
  const fontPair = wordVote(FONT_WORDS, typeTexts, 0.3);
  const fast = shot < 1.3, calm = shot > 2.6;
  const fonts = fontPair ? pickBy(fontPair, 'font') : pickBy(fast && upper ? [['Montserrat', 'Inter'], ['Archivo Black', 'Inter'], ['Anton', 'Inter']] : calm ? [['Manrope', 'Manrope'], ['Instrument Serif', 'Manrope'], ['Plus Jakarta Sans', 'Inter']] : [['Outfit', 'Inter'], ['Poppins', 'DM Sans'], ['Space Grotesk', 'Inter']], 'font');
  // ---- colours
  const pal = (m.palette || []).map(rgbOf).filter(Boolean);
  const dark = pal.filter((p) => lumOf(p) < 60).sort((x, y) => lumOf(x) - lumOf(y))[0];
  let background = dark ? dark.map((v) => clamp(v * 0.8, 4, 40)) : [13, 15, 20];
  // (Letters that are white in the references are white here; a colour they are set in is kept when most of them
  // agree on it and it shows against the background.)
  let text = has && c.ink && c.inkKind === 'colour' && c.inkSure >= 0.5 ? c.ink : has && c.ink && c.inkKind === 'white' ? c.ink.map((v) => Math.max(v, 238)) : [255, 255, 255];
  if (Math.abs(lumOf(text) - lumOf(background)) < 110) text = lumOf(background) < 128 ? [255, 255, 255] : [16, 17, 20];
  const vivid = pal.filter((p) => satOf(p) > 0.45 && lumOf(p) > 80).sort((x, y) => satOf(y) * lumOf(y) - satOf(x) * lumOf(x))[0];
  let accent = has && c.accent && c.accented >= 0.25 ? c.accent : has && c.inkKind === 'colour' ? c.ink : vivid ? vivid.map((v) => clamp(v * 1.08, 0, 255)) : [255, 200, 61];
  if (Math.abs(lumOf(accent) - lumOf(background)) < 70 || satOf(accent) < 0.3) accent = [255, 200, 61];
  // ---- grade
  const grade = cleanGrade(m.grade);
  const base = nearestGrade(grade);
  // ---- B-roll and framing
  const away = m.layout.away;
  const amount = m.layout.talking < 0.3 ? (shot < 1.6 ? 'cover' : 'max') : away < 0.08 ? 'none' : away < 0.2 ? 'light' : away < 0.4 ? 'balanced' : away < 0.6 ? 'rich' : 'max';
  const framing = ['full'];
  if (m.layout.split >= 0.3) framing.unshift('split');
  if (m.layout.cardsPerMin >= 1.5) framing.push(m.layout.cardKind === 'pip' ? 'pip' : 'card');
  if (grade.letterbox && m.shape === 'vertical') framing.push('blurfill');
  // ---- transitions
  const tr = [];
  const cutShare = (m.transitions['hard-cut'] || 0) + (m.transitions['jump-cut'] || 0);
  if (cutShare >= 0.12 || !Object.keys(m.transitions).length) tr.push('cut');
  for (const [k, share] of Object.entries(m.transitions)) {
    if (k === 'hard-cut' || k === 'jump-cut' || share < 0.025 || tr.length >= 4) continue;
    let t = TRANS_OF[k];
    if (k === 'whip-pan') t = m.dirs.right > m.dirs.left ? 'whip-right' : 'whip-left';
    if (k === 'wipe') t = m.dirs.right > m.dirs.left ? 'wipe-right' : 'wipe-left';
    if (t && TRANSITIONS.includes(t) && !tr.includes(t)) tr.push(t);
  }
  if (!tr.length) tr.push('cut');
  // ---- sound
  const s = m.sound;
  let energy = 'medium', flavour = 'studio', music = 'corporate';
  if (s) {
    const busy = s.sfxPerMin / 30 + s.whooshOnCuts * 2.2 + s.risersPerMin / 4 + m.camera.jolts / 12;
    energy = busy < 0.35 ? 'minimal' : busy < 0.9 ? 'light' : busy < 1.9 ? 'medium' : 'high';
    // What the sound is like, from what most of the notes and titles say; where they say nothing, from the measures.
    flavour = wordVote(FLAVOUR_WORDS, [group.title || '', group.title || '', ...titles0, ...texts('overlays', 'grade', 'sfx')], 0.22)
      || (grade.grain >= 0.12 && (grade.fade || 0) >= 0.04 ? 'tape' : camera === 'handheld' ? 'street' : grade.letterbox && shot > 2.2 ? 'cinematic'
        : energy === 'high' || (s.bassPerMin > 60 && shot < 1.4) ? 'hype' : energy === 'minimal' ? 'soft' : 'studio');
    const beds = { high: ['hype', 'upbeat', 'tech', 'funny'], medium: ['upbeat', 'corporate', 'tech', 'acoustic'], light: ['corporate', 'acoustic', 'lofi', 'docu'], minimal: ['ambient', 'docu', 'lofi', 'cinematic'] }[energy];
    const BPM = { upbeat: 120, corporate: 108, lofi: 78, cinematic: 72, funny: 126, ambient: 60, hype: 140, acoustic: 96, tech: 122, docu: 84 };
    music = s.bpm ? beds.slice().sort((x, y) => Math.abs(BPM[x] - s.bpm) - Math.abs(BPM[y] - s.bpm))[0] : beds[0];
    if (!MUSIC_BEDS.includes(music)) music = 'corporate';
  }
  if (!Object.keys(FLAVORS).includes(flavour)) flavour = 'studio';
  const titles = has ? (c.entry === 'slam' ? 'slam' : c.entry === 'bounce' || c.entry === 'pop' ? 'pop' : c.entry === 'fade' ? 'fade' : fast ? 'pop' : 'rise') : calm ? 'fade' : 'rise';
  // The kind of video: what the folder is called counts for most, then what most of its edits are called.
  const kind = wordHit(KIND_WORDS, group.title || '') || wordVote(KIND_WORDS, titles0, 0.25) || (domainsOf(titleText)[0] || {}).id || '';
  // ---- its name and what it is, in a sentence
  const styleName = cleanStyleName(name || group.title || 'Learned style');
  const beat = m.cuts.onBeat >= 0.6 && s && s.bpm ? ', on the beat' : '';
  const hookWord = m.cuts.accel >= 1.5 ? ', faster in the opening seconds' : m.cuts.accel <= 0.6 ? ', after an opening that is held' : '';
  const trWords = tr.filter((t) => t !== 'cut').slice(0, 2).map((t) => t.replace(/-(left|right)$/, '').replace('-', ' '));
  const summary = [
    `A change of picture about every ${shot.toFixed(1)} s${beat}${hookWord}`,
    has ? `${capWords === 1 ? 'one word' : `${capWords} words`} at a time ${place === 'center' ? 'mid-frame' : place === 'lower' || place === 'bottom' ? 'low in the frame' : 'high in the frame'}${plate !== 'plain' && plate !== 'minimal' ? ' on a plate' : ''}` : 'quiet captions',
    trWords.length ? `${trWords.join(' and ')} cuts` : 'hard cuts',
  ].join('; ') + '.';
  const direction = cleanDirection({
    name: styleName, summary: summary.slice(0, 200), pace: [a, b], camera,
    captions: { look, words: capWords, size, case: upper ? 'upper' : 'sentence', place },
    fonts: { heading: fonts[0], body: fonts[1] }, palette: { background: hexOf(background), text: hexOf(text), accent: hexOf(accent) },
    grade: { base, warmth: 0, saturation: 1, contrast: 1, grain: 0 }, plate, broll: { amount, framing: framing.slice(0, 4) }, transitions: tr.slice(0, 5), titles,
    sound: { energy, flavour }, music, kind,
  });
  const n = m.files;
  const confidence = {
    cuts: r2(clamp(n / 6, 0.2, 1) * (m.cuts.perMin > 0 ? 1 : 0.4)), captions: has ? r2(clamp(c.share, 0.3, 1) * clamp(n / 5, 0.3, 1)) : 0.2,
    grade: r2(clamp(n / 5, 0.3, 1)), sound: s ? r2(clamp(n / 6, 0.2, 1) * s.share) : 0,
  };
  const id = 'learned-' + hashOf(JSON.stringify(direction) + JSON.stringify(grade));
  return {
    v: BLUEPRINT_VERSION, id, name: direction.name, summary: direction.summary,
    source: { title: String(group.title || '').slice(0, 120), from: group.from || 'folder', edits: m.edits, files: m.files, seconds: m.seconds, noted: notes.length },
    measures: m, direction, grade, rules: { captionLayers: 1, collisions: 0, notes: tidy }, confidence,
  };
}

/** One blueprint for each folder of a measured library (learnFolder's result), the folders with the most edits first. */
export function blueprintsOf(library, { from = 'folder' } = {}) {
  const out = [];
  for (const g of (library && library.groups) || []) { const bp = blueprintOf({ ...g, from }); if (bp) out.push(bp); }
  return out;
}

/**
 * A style learned the old way (4.0 to 4.6: one file, measured in the window, kept as a "reference style") as a
 * blueprint, so it can be saved as a full editing style too. Less was measured then, so more of it comes from the
 * style it was nearest to.
 */
export function blueprintFromRef(ref) {
  if (!ref || typeof ref !== 'object') return null;
  const st = STYLES[ref.style] && STYLE_IDS.includes(ref.style) ? STYLES[ref.style] : STYLES.clean;
  const pace = Array.isArray(ref.pace) && ref.pace.length === 2 ? ref.pace : ref.rhythm && ref.rhythm.avgShot ? [ref.rhythm.avgShot * 0.7, ref.rhythm.avgShot * 1.4] : [1.6, 3.4];
  const g = ref.grade && typeof ref.grade === 'object' ? ref.grade : {};
  const grade = cleanGrade({ contrast: g.contrast ?? 1, saturation: g.saturation ?? 1, brightness: g.brightness ?? 1, warmth: g.warmth ?? 0, vignette: g.vignette ?? 0, grain: g.grain ?? 0, letterbox: !!g.letterbox });
  const cap = ref.captions && typeof ref.captions === 'object' ? ref.captions : {};
  const direction = cleanDirection({
    name: cleanStyleName(ref.name || 'Learned style'), summary: ((ref.lines || [])[0] || 'Learned from a reference video.').slice(0, 200), pace,
    camera: st.camera || 'punch', captions: { look: cap.mode || st.captions || 'pop', words: cap.chunk || st.captionChunk || 3, size: cap.size === 'large' ? 1.15 : cap.size === 'small' ? 0.85 : 1, case: cap.upper === false ? 'sentence' : 'upper', place: cap.position || st.captionPos || 'lower' },
    fonts: { heading: st.look.heading, body: st.look.body }, palette: { background: ref.bg || st.look.bg, text: st.look.ink, accent: ref.accent || st.look.accent },
    grade: { base: nearestGrade(grade) }, plate: st.text || 'plain', broll: { amount: DENSITIES.includes(ref.brollRate) ? ref.brollRate : 'balanced', framing: (st.frames || ['full']).filter((f) => FRAMES.includes(f)) },
    transitions: (st.cuts || ['cut']).filter((t) => TRANSITIONS.includes(t)), titles: TITLE_ANIMS.includes(st.title) ? st.title : 'rise',
    sound: { energy: (ref.sfxGain || 0) >= 2 ? 'high' : (ref.sfxGain || 0) <= -4 ? 'minimal' : (ref.sfxGain || 0) < 0 ? 'light' : 'medium', flavour: 'studio' }, music: (st.music || [])[0] || 'corporate',
  });
  const id = 'learned-' + hashOf(JSON.stringify(direction) + JSON.stringify(grade));
  return { v: BLUEPRINT_VERSION, id, name: direction.name, summary: direction.summary, source: { title: String(ref.name || ''), from: 'reference', edits: 1, files: 1, seconds: Math.round(ref.seconds || 0), noted: 0 }, measures: null, direction, grade, rules: { captionLayers: 1, collisions: 0, notes: [] }, confidence: { cuts: 0.5, captions: 0.3, grade: 0.5, sound: 0.3 } };
}

// ---- a vision model's look at the references (optional) ----------------------------------------------------------------
/**
 * What a vision model is asked about the contact sheets of a group's references: only what frames measured on this
 * computer cannot say (the kind of typeface, how the captions are dressed). Short on purpose: a few hundred tokens.
 */
export function sheetAsk(bp) {
  const m = bp.measures || {};
  const c = m.captions || {};
  return `These contact sheets show frames of ${bp.source.edits} finished short video edit${bp.source.edits === 1 ? '' : 's'} of one kind ("${bp.source.title}"), taken just before and after cuts. Rushes measured them: a shot about every ${m.cuts ? m.cuts.shot : '?'} s${c.zone ? `, captions ${c.zone} in the frame, about ${c.words} word(s) at a time` : ', few captions'}.
Look only at how the words on screen are dressed and answer with JSON, nothing else:
{"captions": {"look": "${CAPTION_MODES.join('|')}", "case": "upper|sentence", "words": 1-5, "place": "${PLACES.join('|')}"},
 "typeface": "serif|sans|condensed|rounded|mono|handwritten|display|comic", "weight": "light|regular|bold|heavy",
 "plate": "${TEXT_MODES.join('|')}", "accent": "#hex of the colour used to pick out words, or empty", "notes": "one short sentence on the lettering"}`;
}

const FEEL_FONTS = { serif: [['Playfair Display', 'Inter'], ['Instrument Serif', 'Manrope']], sans: [['Inter', 'Inter'], ['Manrope', 'Manrope']], condensed: [['Anton', 'Inter'], ['Bebas Neue', 'Inter']], rounded: [['Poppins', 'DM Sans'], ['Rubik', 'Inter']], mono: [['JetBrains Mono', 'Space Grotesk'], ['Space Mono', 'Inter']], handwritten: [['Permanent Marker', 'Inter'], ['Caveat', 'DM Sans']], display: [['Unbounded', 'DM Sans'], ['Syne', 'Inter']], comic: [['Bangers', 'Outfit']] };

/** Put a vision model's answer (sheetAsk) into a blueprint. What it says is kept inside what the engine can do; resolves the new blueprint. */
export function applySheetAnswer(bp, answer) {
  let a = answer;
  if (typeof a === 'string') { const m = /\{[\s\S]*\}/.exec(a); try { a = m ? JSON.parse(m[0]) : null; } catch { a = null; } }
  if (!a || typeof a !== 'object') return bp;
  const d = JSON.parse(JSON.stringify(bp.direction));
  const cap = a.captions && typeof a.captions === 'object' ? a.captions : {};
  if (CAPTION_MODES.includes(cap.look)) d.captions.look = cap.look;
  if (cap.case === 'upper' || cap.case === 'sentence') d.captions.case = cap.case;
  if (Number(cap.words) >= 1) d.captions.words = clamp(Math.round(Number(cap.words)), 1, 5);
  if (PLACES.includes(cap.place) && !(cap.place === 'center' && d.captions.place === 'lower' && (bp.rules.notes || []).some((n) => /clear of the face/.test(n)))) d.captions.place = cap.place;
  if (TEXT_MODES.includes(a.plate)) d.plate = a.plate;
  const feel = FEEL_FONTS[String(a.typeface || '').toLowerCase()];
  if (feel) { const heavy = /bold|heavy/i.test(a.weight || ''); const pair = feel[parseInt(hashOf(bp.source.title + 'ai'), 36) % feel.length]; d.fonts = { heading: heavy && a.typeface === 'sans' ? 'Archivo Black' : pair[0], body: pair[1] }; }
  const acc = rgbOf(a.accent);
  if (acc && satOf(acc) > 0.3) d.palette.accent = hexOf(acc);
  const direction = cleanDirection(d);
  // (It stays the blueprint it was: the same set of references, read a little better.)
  return { ...bp, direction, name: direction.name, looked: { by: 'ai', notes: String(a.notes || '').slice(0, 160) } };
}

/** What a learned style is, in the short lines a card and a prompt can carry. */
export function blueprintLines(bp) {
  const d = bp.direction, m = bp.measures;
  const out = [`${((d.pace[0] + d.pace[1]) / 2).toFixed(1)}s cuts`, `${d.captions.look} captions, ${d.captions.words} word${d.captions.words === 1 ? '' : 's'}, ${d.captions.place}`, d.transitions.join(' + ')];
  if (m && m.cuts && m.cuts.onBeat >= 0.6) out.push('cuts on the beat');
  if (m && m.camera && m.camera.punchPerMin + m.camera.snapPerMin >= 2.5) out.push(`${Math.round(m.camera.punchPerMin + m.camera.snapPerMin)} punch-ins a minute`);
  return out;
}

export { CAMERAS, FONTS, ENERGIES };
