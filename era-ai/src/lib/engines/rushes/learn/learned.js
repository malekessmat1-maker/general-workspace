// The Learned Styles (4.7): editing styles made from reference edits. A learned style is a blueprint (blueprint.js): a
// direction in the same eleven parts as any Rushes style, with a grade measured from the references. Once saved it is
// a style like the 54: it has its own tab in the style pickers, its own demo and frames (made on this computer), it
// can be chosen for a video, and what was learned also informs Auto when it invents a direction.
//   The saved ones are kept with the settings (and, in the desktop app, as memory\learned-styles.json, a file a
// person can read, back up and carry to another computer). A video cut in a learned style keeps a small copy of it,
// so the video opens the same wherever it is opened, and after the style itself has been removed from the list.
import { STYLES } from '../edit/styles.js';
import { registerDirectionAs, cleanDirection } from '../edit/custom.js';
import { cleanGrade, nearestGrade, BLUEPRINT_VERSION } from './blueprint.js';
import { cleanStyleName } from './library.js';

export const LEARNED_MAX = 48;
export const isLearned = (id) => typeof id === 'string' && /^learned-[a-z0-9]{3,14}$/.test(id);
const hashOf = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

/**
 * A blueprint made safe to keep and to use: its direction and its grade inside what the engine can do, its name
 * free of company and product names, its numbers numbers. Anything else in it is dropped. Null for what is not one.
 */
export function cleanBlueprint(raw) {
  if (!raw || typeof raw !== 'object' || !raw.direction || typeof raw.direction !== 'object') return null;
  const name = cleanStyleName(raw.name || raw.direction.name || 'Learned style');
  const direction = cleanDirection({ ...raw.direction, name });
  const grade = cleanGrade(raw.grade || {});
  direction.grade = { ...direction.grade, base: nearestGrade(grade), warmth: 0, saturation: 1, contrast: 1, grain: 0 };
  const src = raw.source && typeof raw.source === 'object' ? raw.source : {};
  const rules = raw.rules && typeof raw.rules === 'object' ? raw.rules : {};
  const conf = raw.confidence && typeof raw.confidence === 'object' ? raw.confidence : {};
  // What was measured is kept for showing, as it came (numbers and short words only).
  let measures = null;
  try { const text = JSON.stringify(raw.measures || null); if (text && text.length < 9000) measures = JSON.parse(text); } catch { measures = null; }
  return {
    v: BLUEPRINT_VERSION, id: isLearned(raw.id) ? raw.id : 'learned-' + hashOf(JSON.stringify(direction) + JSON.stringify(grade)),
    name: direction.name, summary: direction.summary, direction, grade,
    source: { title: str(src.title, 120), from: ['folder', 'drive', 'file', 'reference', 'starter'].includes(src.from) ? src.from : 'file', edits: Math.max(0, Math.round(num(src.edits))), files: Math.max(0, Math.round(num(src.files))), seconds: Math.max(0, Math.round(num(src.seconds))), noted: Math.max(0, Math.round(num(src.noted))) },
    measures, rules: { captionLayers: 1, collisions: 0, notes: (Array.isArray(rules.notes) ? rules.notes : []).map((n) => str(n, 240)).filter(Boolean).slice(0, 8) },
    confidence: { cuts: num(conf.cuts, 0.5), captions: num(conf.captions, 0.5), grade: num(conf.grade, 0.5), sound: num(conf.sound, 0.5) },
    ...(raw.looked && typeof raw.looked === 'object' ? { looked: { by: 'ai', notes: str(raw.looked.notes, 160) } } : null),
    ...(raw.starter ? { starter: true } : null), at: num(raw.at, 0) || 0,
  };
}

/** What a take keeps of the learned style it was cut in: enough to make it a style again anywhere. */
export const compactBlueprint = (bp) => ({ v: bp.v, id: bp.id, name: bp.name, direction: bp.direction, grade: bp.grade });

// The learned styles in the list, in the order shown. (A style a take carries is a style too, without being listed.)
let listed = [];

/**
 * Make a blueprint a style that works everywhere a style does. Returns its id ("learned-..."); registering the
 * same id again replaces it (a learned style renamed, or learned again from more references).
 */
export function registerLearned(raw) {
  const bp = raw && raw.v && raw.direction && isLearned(raw.id) && raw.grade ? raw : cleanBlueprint(raw);
  if (!bp) return '';
  const d = cleanDirection(bp.direction);
  registerDirectionAs(bp.id, d, { grade: cleanGrade(bp.grade), group: 'learned', gradeLabel: 'Learned grade', more: { name: bp.name, blurb: bp.summary || d.summary, learned: compactBlueprint({ ...bp, direction: d }) } });
  return bp.id;
}

/** The learned styles the person has, set from what the settings hold (in order). Returns their ids. */
export function syncLearned(list) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) { const id = registerLearned(raw); if (id && !out.includes(id)) out.push(id); }
  listed = out;
  return out.slice();
}
export const learnedIds = () => listed.filter((id) => STYLES[id]);
/** The small copy of the blueprint behind a style id, or null for a style that was not learned. */
export const learnedOf = (id) => (isLearned(id) && STYLES[id] && STYLES[id].learned) || null;

/** A list of blueprints as it is kept: each made safe, none twice, the newest first, no more than LEARNED_MAX. */
export function cleanLearnedList(list) {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) { const bp = cleanBlueprint(raw); if (bp && !seen.has(bp.id)) { seen.add(bp.id); out.push(bp); } }
  return out.slice(0, LEARNED_MAX);
}

/** A name not already used by another learned style in `list` ("Fast Hooks", "Fast Hooks 2"...). */
export function freeName(name, list, exceptId = '') {
  const taken = new Set((list || []).filter((x) => x && x.id !== exceptId).map((x) => String(x.name).toLowerCase()));
  const base = cleanStyleName(name);
  if (!taken.has(base.toLowerCase())) return base;
  for (let k = 2; k < 99; k++) { const n = `${base.slice(0, 44)} ${k}`; if (!taken.has(n.toLowerCase())) return n; }
  return base;
}

// ---- what was learned, for Auto --------------------------------------------------------------------------------------
/**
 * The learned styles nearest a kind of video and an energy, for Auto to borrow from when it makes a direction with
 * no AI: [{ bp, score }] best first. `kinds`: the kinds of video the brief is about (domainsOf ids); `energy`: -1..1.
 */
export function learnedFor(list, { kinds = [], energy = 0 } = {}) {
  const out = [];
  for (const bp of Array.isArray(list) ? list : []) {
    if (!bp || !bp.direction) continue;
    const d = bp.direction;
    const mid = (d.pace[0] + d.pace[1]) / 2;
    const e = mid < 1.2 ? 0.8 : mid < 1.9 ? 0.35 : mid < 3 ? -0.1 : -0.7;
    let score = 1 - Math.min(1, Math.abs(e - energy));
    const k = kinds.indexOf(d.kind);
    if (k === 0) score += 1.2; else if (k > 0) score += 0.6;
    score += Math.min(0.4, ((bp.source && bp.source.edits) || 1) / 50);
    out.push({ bp, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** What was learned, in two or three short lines for an AI inventing a direction (few tokens: names and numbers only). */
export function learnedHint(list, max = 3) {
  const pick = (Array.isArray(list) ? list : []).filter((bp) => bp && bp.direction).slice(0, max);
  if (!pick.length) return '';
  const line = (bp) => { const d = bp.direction; return `- "${bp.name}": shots ${d.pace[0]}-${d.pace[1]} s, ${d.camera} camera, ${d.captions.look} captions (${d.captions.words} word${d.captions.words === 1 ? '' : 's'}, ${d.captions.place}), ${d.transitions.join('/')} cuts, ${d.sound.energy} sound`; };
  return `Patterns learned from the person's own reference edits (borrow what suits this video; do not copy one whole):\n${pick.map(line).join('\n')}`;
}
