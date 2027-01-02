// Words that stand in for words. A graphic whose text was never written, or still reads like a
// template ("Your title", "Text here"), is never drawn: not in the preview, not in an export.
// Pure (its one import is the list of icon names): the render engine, the editor's pass and the forms all use it.
import { iconName } from '../engine/icons.js';

/** The text fields of each kit graphic, in the order a person would fill them in. */
export const TEXT_FIELDS = {
  title: ['text', 'kicker', 'sub'],
  caption: ['text'],
  'lower-third': ['name', 'role'],
  callout: ['text', 'emoji'],
  stat: ['label', 'prefix', 'suffix'],
  list: ['title'],
  quote: ['text', 'by'],
  chapter: ['title', 'index'],
  'end-card': ['title', 'button', 'handle', 'note'],
  sticker: ['emoji', 'text'],
  badge: ['text'],
  highlight: ['text', 'label', 'sub'],
  kinetic: ['text', 'emphasis'],
  text3d: ['text', 'emphasis'],
  icon: ['label'],
  arrow: ['label'],
  chart: ['title'],
  meter: ['label'],
  compare: ['title', 'left', 'right', 'leftSub', 'rightSub'],
  mockup: ['text', 'title', 'button'],
  steps: ['title'],
  spotlight: ['label'],
};

// What Rushes 3.0 put into a graphic added by hand. Projects made then still carry these words.
const OLD_DEFAULTS = {
  title: { text: 'Your title' },
  caption: { text: 'Type what is said here' },
  'lower-third': { name: 'Name', role: 'What they do' },
  callout: { text: 'Look here' },
  stat: { label: 'what the number means' },
  list: { title: 'Three things', items: ['First', 'Second', 'Third'] },
  quote: { text: 'A line worth quoting', by: 'Who said it' },
  chapter: { index: '01', title: 'Chapter' },
};

const flat = (v) => String(v == null ? '' : v).normalize('NFKC').toLowerCase().replace(/[\s ]+/g, ' ').trim();
const bare = (v) => flat(v).replace(/^[\s"'“”‘’«»(\[{<*_-]+|[\s"'“”‘’«»)\]}>*_.!?:…-]+$/g, '');

const EXACT = new Set([
  'placeholder', 'placeholder text', 'lorem ipsum', 'tbd', 'todo', 'to do', 'n/a', 'xxx', 'xxxx', 'text', 'title', 'caption', 'captions', 'headline', 'heading',
  'subtitle', 'sub title', 'untitled', 'sample', 'sample text', 'example', 'example text', 'dummy text', 'default text', 'your title', 'type what is said here',
  'what they do', 'what the number means', 'a line worth quoting', 'who said it', 'name', 'full name', 'job title', 'label', 'string', 'undefined', 'null', 'nan',
  'caption text', 'title text', 'headline text', 'text goes here', 'title goes here', 'caption goes here', 'the full sentence', '3-5 words', '2-3 words',
]);

/** True when `text` reads like a stand-in for words nobody has written yet. An empty string is not one. */
export function looksPlaceholder(text) {
  const raw = String(text == null ? '' : text).trim();
  if (!raw) return false;
  const t = bare(raw);
  if (!t) return false;
  if (EXACT.has(t)) return true;
  // [Title], <caption>, {name}, {{headline}}
  if (/^(\[[^\]]{0,60}\]|<[^>]{0,60}>|\{\{?[^}]{0,60}\}?\})$/.test(raw)) return true;
  if (/lorem ipsum|dolor sit amet/.test(t)) return true;
  if (/^(your|add|insert|enter|type|put|write)( (your|a|an|the|some))?( own)? (title|headline|heading|text|caption|captions|name|subtitle|label|quote|words|line|message|handle|role|job title|cta|call to action)( (here|goes here|text))?$/.test(t)) return true;
  if (/^(title|headline|heading|text|caption|subtitle|name|label|quote|scene|line|item|point) (here|goes here|text|placeholder|\d{1,2})$/.test(t)) return true;
  if (/(goes here|text here|title here|caption here|name here|headline here|words here)$/.test(t)) return true;
  if (/^(sample|example|dummy|default|placeholder) (title|caption|headline|name|quote|label|text)$/.test(t)) return true;
  return false;
}

const same = (a, b) => flat(a) === flat(b);

/** True when a graphic still holds exactly what Rushes 3.0 filled in for the person. */
function untouched(kind, props) {
  const d = OLD_DEFAULTS[kind];
  if (!d) return false;
  for (const [k, v] of Object.entries(d)) {
    if (Array.isArray(v)) { const got = Array.isArray(props[k]) ? props[k] : []; if (got.length !== v.length || got.some((x, i) => !same(x, v[i]))) return false; }
    else if (!same(props[k], v)) return false;
  }
  return true;
}

/**
 * The props a graphic is drawn with: stand-in text blanked, list points that are stand-ins removed.
 * Returns the same object when nothing needed changing.
 */
export function cleanProps(kind, props) {
  const p = props && typeof props === 'object' ? props : {};
  const fields = TEXT_FIELDS[kind];
  if (!fields) return p;
  let out = p;
  const set = (k, v) => { if (out === p) out = { ...p }; out[k] = v; };
  if (untouched(kind, p)) {
    for (const k of Object.keys(OLD_DEFAULTS[kind])) set(k, Array.isArray(OLD_DEFAULTS[kind][k]) ? [] : '');
    if (kind === 'stat') set('value', '');
  }
  for (const k of fields) if (typeof out[k] === 'string' && out[k] && looksPlaceholder(out[k])) set(k, '');
  if (kind === 'list' && Array.isArray(out.items)) {
    const items = out.items.filter((it) => String(it == null ? '' : it).trim() && !looksPlaceholder(it));
    if (items.length !== out.items.length) set('items', items);
  }
  if (kind === 'caption' && Array.isArray(out.words) && !String(out.text || '').trim() && out.words.every((w) => !w || !String(w.w || '').trim())) set('words', []);
  return out;
}

const has = (v) => typeof v === 'number' ? isFinite(v) : String(v == null ? '' : v).trim() !== '';
const isNumber = (v) => v !== '' && v != null && typeof v !== 'boolean' && isFinite(Number(v));
/** A number as written ("$1,000", "45%") as the number it is; anything else as it is. */
const amount = (v) => (typeof v === 'string' ? v.replace(/[,$€£%\s]/g, '') : v);

/** True when there is nothing to show: draw nothing, and say so in the checks. */
export function isEmptyGraphic(kind, props) {
  if (!TEXT_FIELDS[kind]) return false;
  const p = cleanProps(kind, props);
  switch (kind) {
    case 'title': return !has(p.text) && !has(p.kicker) && !has(p.sub);
    case 'caption': return !has(p.text) && !(Array.isArray(p.words) && p.words.some((w) => w && has(w.w)));
    case 'lower-third': return !has(p.name) && !has(p.role);
    case 'callout': return !has(p.text) && !has(p.emoji);
    case 'stat': return p.value === '' || p.value == null || !isFinite(Number(p.value));
    case 'list': return !has(p.title) && !(Array.isArray(p.items) && p.items.some(has));
    case 'quote': return !has(p.text);
    case 'chapter': return !has(p.title) && !has(p.index);
    case 'end-card': return !has(p.title) && !has(p.button) && !has(p.handle) && !has(p.note);
    case 'sticker': return !has(p.emoji) && !has(p.text);
    case 'badge': return !has(p.text);
    case 'highlight': return !has(p.text);
    case 'kinetic': case 'text3d': return !has(p.text) && !(Array.isArray(p.words) && p.words.some((w) => w && has(w.w ?? w.text)));
    case 'icon': return !iconName(p.name);
    case 'arrow': return !(Array.isArray(p.to) && p.to.length >= 2 && isNumber(p.to[0]) && isNumber(p.to[1]));
    case 'chart': return !(Array.isArray(p.values) && p.values.filter((v) => isNumber(typeof v === 'string' ? v.replace(/[,$€£%\s]/g, '') : v)).length >= 2);
    case 'meter': return !isNumber(p.value);
    case 'compare': return !has(p.left) && !has(p.right) && !(isNumber(amount(p.leftValue)) && isNumber(amount(p.rightValue)));
    case 'mockup': return !has(p.text) && !has(p.title) && !(Array.isArray(p.lines) && p.lines.some(has));
    case 'steps': return !(Array.isArray(p.items) && p.items.filter(has).length >= 2);
    case 'spotlight': return false;
    default: return false;
  }
}

/** The stand-in words a graphic still carries, for telling the person which ones. */
export function placeholdersIn(kind, props) {
  const p = props && typeof props === 'object' ? props : {};
  const out = [];
  if (untouched(kind, p)) { for (const [k, v] of Object.entries(OLD_DEFAULTS[kind])) if (!Array.isArray(v)) out.push(String(p[k])); return out; }
  for (const k of TEXT_FIELDS[kind] || []) if (typeof p[k] === 'string' && looksPlaceholder(p[k])) out.push(p[k]);
  if (kind === 'list' && Array.isArray(p.items)) for (const it of p.items) if (looksPlaceholder(it)) out.push(String(it));
  return out;
}

// ---- whose words are these ------------------------------------------------------------------------

const wordsOf = (text) => flat(text).replace(/[^\p{L}\p{N}' ]+/gu, ' ').split(' ').map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);

/**
 * How much of `text` is found, in order, in `source` (0 to 1). Used to tell a caption that repeats what
 * was really said, or what the person wrote, from one an AI made up.
 */
export function overlap(text, source) {
  const a = wordsOf(text);
  if (!a.length) return 0;
  const b = Array.isArray(source) ? source.map((w) => bare(w).replace(/[^\p{L}\p{N}']+/gu, '')).filter(Boolean) : wordsOf(source);
  if (!b.length) return 0;
  // Longest common run of words in order, looked for inside one stretch of the source about as long as the
  // text itself: a few missing or extra words do not matter, but common words scattered over a long
  // script do not add up to a match.
  const win = Math.min(b.length, Math.ceil(a.length * 1.6) + 2);
  const step = Math.max(1, Math.floor(a.length / 2));
  let best = 0;
  let prev = new Uint16Array(win + 1), cur = new Uint16Array(win + 1);
  for (let s = 0; s < b.length; s += step) {
    const from = Math.min(s, b.length - win);
    prev.fill(0); cur.fill(0);
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= win; j++) cur[j] = a[i - 1] === b[from + j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
      [prev, cur] = [cur, prev];
      cur.fill(0);
    }
    if (prev[win] > best) best = prev[win];
    if (from + win >= b.length) break;
  }
  return best / a.length;
}
