// Motion graphics that come from what is said, with no AI. A number that is spoken gets a counter on the word;
// "first, second, third" become cards that arrive as each point is made; the line after "the secret is" lands
// word by word; a thing with an icon gets its icon. One at a time, never over a graphic that is already there.
// Everything placed here is marked { auto: true, by: 'motion' } and is rebuilt on every pass from the transcript,
// so it follows the cut; what the person removes stays removed, what they change becomes theirs.
import { seedPick } from './seed.js';
import { wordsIn, norm } from './transcript.js';
import { numberSpans } from './numbers.js';
import { comparisons } from './compare.js';
import { iconName } from '../engine/icons.js';
import { placePicture, boxToFrame, boxJoin } from '../engine/placement.js';

const r3 = (v) => Math.round(v * 1000) / 1000;
const hashOf = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const QUIET = new Set(['caption', 'progress', 'scrim', 'backdrop']);
/** Graphics that take the whole frame: nothing is put over them. */
const BIG = new Set(['chapter', 'end-card', 'quote', 'chart', 'compare']);
// Graphics made of words large enough that a list does not come in over them: it waits until they have left.
const WORDY = new Set(['title', 'highlight', 'kinetic', 'stat', 'meter']);
const ENDS = /[.!?…。！？]["')\]]?$/;
const BREAK = /[.!?…:;。！？]["')\]]?$/;
const ORDINALS = { first: 1, firstly: 1, second: 2, secondly: 2, third: 3, thirdly: 3, fourth: 4, fifth: 5, sixth: 6 };
const COUNTED = new Set(['number', 'step', 'tip', 'rule', 'reason', 'lesson', 'mistake', 'point', 'thing', 'way', 'part', 'stage', 'habit']);
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
/** Words dropped from the front of a point: "you need to hook the viewer" is "Hook the viewer". */
const LEAD = new Set(['you', 'we', 'i', "you've", "we've", 'need', 'needs', 'have', 'has', 'got', 'gotta', 'should', 'must', 'want', 'wants', 'to', 'is', 'was', 'are', "it's", 'its', 'it', 'just', 'always', 'the', 'thing', 'one', 'step', 'tip', 'rule', 'of', 'all', 'off', 'up', 'that', 'this', 'a', 'an', 'and', 'so', 'then', 'please', 'make', 'sure']);
/** Words a point stops at once it has two words: "hook the viewer [in two seconds]". */
const TRAIL = new Set(['in', 'on', 'at', 'you', 'that', 'which', 'who', 'so', 'because', 'and', 'but', 'when', 'if', 'for', 'with', 'by', 'before', 'after', 'then', 'until', 'while', 'as', 'or', 'from', 'into', 'than', 'every', 'each']);
const LIST_NOUNS = new Set(['things', 'steps', 'tips', 'rules', 'reasons', 'ways', 'mistakes', 'lessons', 'ideas', 'habits', 'secrets', 'points', 'parts', 'stages', 'questions', 'tricks', 'tools', 'keys', 'principles', 'changes', 'signs', 'types', 'kinds', 'options']);
/** Words that only lead in to a point: "So number one, ...", "And then second, ...". */
const LEAD_IN = new Set(['so', 'and', 'then', 'now', 'okay', 'ok', 'well', 'alright', 'also', 'but', 'plus', 'next', 'right']);
/** After "first" these mean it is not the start of a list ("the first time", "first place"). */
const NOT_A_POINT = new Set(['time', 'place', 'week', 'day', 'month', 'year', 'video', 'half', 'quarter', 'person', 'attempt', 'try', 'one', 'ones', 'thing', 'line', 'job', 'few', 'couple', 'hand', 'class', 'floor', 'guess', 'rate', 'chance', 'language', 'nature', 'opinion', 'thought', 'thoughts']);
/** Words that announce the line that matters. What follows them is put on screen as it is said. */
const MARKERS = ['the secret is', 'the key is', 'the truth is', 'the point is', 'the lesson is', 'the trick is', 'the answer is', 'the rule is', 'the goal is', 'the reason is', 'the difference is', 'the takeaway is', 'the bottom line is', 'the big idea is', 'what matters is', 'my advice is', 'here is the thing', "here's the thing", 'remember this', 'the real problem is', 'the problem is'].map((p) => p.split(' '));
/** Things that have an icon. Kept short on purpose: an icon that does not mean the word is decoration. */
export const ICON_WORDS = { money: 'dollar', cash: 'dollar', email: 'mail', emails: 'mail', inbox: 'mail', newsletter: 'mail', camera: 'camera', cameras: 'camera', microphone: 'mic', mic: 'mic', phone: 'phone', idea: 'bulb', ideas: 'bulb', deadline: 'clock', clock: 'clock', calendar: 'calendar', schedule: 'calendar', rocket: 'rocket', launch: 'rocket', trophy: 'trophy', award: 'trophy', goal: 'target', goals: 'target', target: 'target', password: 'lock', security: 'shield', gift: 'gift', bonus: 'gift', book: 'book', books: 'book', chart: 'chart', graph: 'chart', analytics: 'chart', google: 'search', search: 'search', house: 'home', world: 'globe', internet: 'globe', website: 'globe', audience: 'users', community: 'users', followers: 'users', team: 'users', warning: 'warning', danger: 'warning', question: 'question', questions: 'question', music: 'music', song: 'music', budget: 'wallet', savings: 'wallet', wallet: 'wallet', link: 'link', notification: 'bell', notifications: 'bell', growth: 'trend-up', lightning: 'bolt', electricity: 'bolt' };

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Where the people in a shot are in the frame, as fractions of it [x0, y0, x1, y1], or null when not known. */
function facesInFrame(a, m, tl) {
  const boxes = Array.isArray(a.faces) ? a.faces.filter((b) => Array.isArray(b) && b.length >= 4) : [];
  if (!boxes.length || !m || !(m.width > 0) || !(m.height > 0) || (a.layout || 'full') !== 'full') return null;
  const fa = tl.width / tl.height;
  const at = placePicture(m.width / m.height, { x: 0, y: 0, w: fa, h: 1 }, a.fit, { s: (Number(a.scale) || 1) * (a.aim && a.aim.z ? Number(a.aim.z) || 1 : 1), fx: Array.isArray(a.focus) ? a.focus[0] : 0.5, fy: Array.isArray(a.focus) ? a.focus[1] : 0.5, ax: a.aim && a.aim.to ? a.aim.to[0] : undefined, ay: a.aim && a.aim.to ? a.aim.to[1] : undefined });
  const b = boxToFrame(boxJoin(boxes), at);
  return [b[0] / fa, b[1], b[2] / fa, b[3]];
}

/**
 * Where a graphic goes so it is not on the speaker: beside them on a wide frame (on the side they are not),
 * above them on a tall one, or below when their face is near the top. Uses the faces found by a look at the
 * footage when there are any, else the point the crop is aimed at.
 */
export function freeSide(a, m, tl) {
  const tall = tl.height > tl.width * 1.2;
  const square = !tall && tl.width <= tl.height * 1.2;
  const face = facesInFrame(a, m, tl);
  if (tall || square) {
    const high = tall ? 0.2 : 0.18;
    // A face that reaches into the top of the frame leaves no room above it: the graphic goes under the chin.
    if (face && face[1] < high + 0.09 && face[3] < 0.5) return { x: 0.5, y: r3(Math.min(0.62, Math.max(0.5, face[3] + 0.12))) };
    return { x: 0.5, y: high };
  }
  const cx = face ? (face[0] + face[2]) / 2 : Array.isArray(a.focus) ? Number(a.focus[0]) : 0.5;
  return { x: cx > 0.56 ? 0.2 : 0.8, y: 0.36 };
}
const plain = (w) => String(w || '').replace(/^[^\p{L}\p{N}$€£]+/u, '').replace(/[^\p{L}\p{N}%]+$/u, '');

/**
 * Where the phrases of a scene start, in seconds from the start of the scene: after a full stop or a pause.
 * A move that begins there looks meant. The list also carries `.words`: where every word starts.
 */
export function phraseStarts(a, len, words) {
  const speed = a.speed || 1;
  const ws = wordsIn(words || [], a.in, a.in + len * speed);
  const out = [], every = [];
  for (let i = 0; i < ws.length; i++) {
    if (ws[i][0] < a.in) continue;
    const t = r3((ws[i][0] - a.in) / speed);
    every.push(t);
    if (i === 0 || BREAK.test(ws[i - 1][2]) || ws[i][0] - ws[i - 1][1] >= 0.28) out.push(t);
  }
  out.words = every;
  return out;
}

/** Numbers that a graphic already shows: its value, and any digits written in its words. */
function shownNumbers(g) {
  const out = [];
  const p = g.props || {};
  if (p.value != null && isFinite(Number(p.value))) { const v = Number(p.value); out.push(v); const sx = String(p.suffix || '').toUpperCase(); if (sx.startsWith('K')) out.push(v * 1e3); if (sx.startsWith('M')) out.push(v * 1e6); if (sx.startsWith('B')) out.push(v * 1e9); }
  for (const k of ['text', 'title', 'label', 'name']) for (const m of String(p[k] || '').matchAll(/\d[\d,]*(?:\.\d+)?/g)) out.push(Number(m[0].replace(/,/g, '')));
  return out;
}

/**
 * Place the automatic motion graphics of a timeline (it is changed in place). `media`: Map of id to record, with
 * words where a file is transcribed. Returns how many of each were placed: { number, list, kinetic, icon }.
 */
export function motionPass(tl, { media }) {
  const count = { number: 0, list: 0, kinetic: 0, icon: 0, compare: 0 };
  for (const s of tl.scenes) s.g = (s.g || []).filter((g) => !(g.auto && g.by === 'motion'));
  const gone = new Set(tl.noAuto || []);
  let lastIcon = -99, lastPage = -99, T = 0;
  for (const s of tl.scenes) {
    const T0 = T; // the scene's own start: `T` moves on at the end of the loop
    T += s.len;
    const a = s.a;
    const m = a && media.get(a.media);
    if (!a || a.mute || !m || !Array.isArray(m.words) || !m.words.length) continue;
    const sp = a.speed || 1;
    const ws = wordsIn(m.words, a.in, a.in + s.len * sp).filter((w) => w[0] >= a.in - 0.02 && w[0] < a.in + s.len * sp - 0.05);
    if (ws.length < 2) continue;
    const at = (w) => Math.max(0, r3((w[0] - a.in) / sp));
    const key = ws.map((w) => norm(w[2]));
    const starts = ws.map((w, i) => i === 0 || BREAK.test(ws[i - 1][2]) || w[0] - ws[i - 1][1] >= 0.45);
    // Beside the speaker on a wide frame (on the side away from where they are), above them on a tall one.
    const where = freeSide(a, m, tl);
    const mine = [];
    // What is on screen already, and when. A graphic with no length stays to the end of the scene.
    const busy = s.g.filter((g) => !QUIET.has(g.kind)).map((g) => ({ from: g.at || 0, to: g.len == null ? s.len : (g.at || 0) + g.len, big: BIG.has(g.kind), list: g.kind === 'list', wordy: WORDY.has(g.kind) }));
    // A list may run under a line that comes later; only another list or a full-screen graphic blocks it.
    const free = (from, len, forList = false) => !busy.some((b) => (forList ? b.big || b.list : true) && from < b.to + 0.25 && from + len > b.from - 0.25);
    const taken = new Set(s.g.map((g) => g.id));
    const put = (kind, srcT, tag, t, len, props, what, big = false) => {
      const id = 'mo' + hashOf(`${a.media}:${tag}:${Math.round(srcT * 20)}`).toString(36);
      // Removed by the person, or changed by them (then it is theirs and still there under the same id).
      if (gone.has(id) || taken.has(id)) return false;
      mine.push({ id, auto: true, by: 'motion', sync: true, kind, props, at: r3(t), len: r3(len) });
      busy.push({ from: t, to: t + len, big, list: kind === 'list', wordy: WORDY.has(kind) });
      taken.add(id);
      count[what]++;
      return true;
    };

    // ---- comparisons: a page of its own, then back to the speaker -------------------------------------------
    // Only in a take with a seed (4.0 on): an older take is not given pages it never had. Not over the hook,
    // not twice in twenty seconds, never where B-roll or another graphic already is.
    if (tl.seed && tl.pages !== false) {
      for (const c of comparisons(ws)) {
        const t = Math.max(0, r3(at(ws[c.i0]) - 0.12));
        const end = Math.max(0, (ws[c.i1 - 1][1] - a.in) / sp);
        let len = Math.min(4.8, Math.max(3, end - t + 1.3));
        if (t + len > s.len) len = s.len - t;
        if (len < 2.6 || T0 + t < 2.5 || T0 + t - lastPage < 20 || !free(t, len)) continue;
        if ((s.b || []).some((b) => b && t < (b.at || 0) + (b.len || 0) + 0.2 && t + len > (b.at || 0) - 0.2)) continue;
        const mode = c.props.mode || seedPick(c.numeric ? ['bars', 'scale', 'bars', 'vs'] : ['vs', 'vs', 'scale'], tl.seed, 'cmp' + Math.round(ws[c.i0][0] * 10));
        if (put('compare', ws[c.i0][0], 'cmp', t, len, { ...c.props, mode }, 'compare', true)) lastPage = T0 + t;
      }
    }

    // ---- lists: "first ..., second ..., third ..." ---------------------------------------------------------
    const marks = [];
    for (let i = 0; i < ws.length; i++) {
      // At the start of a phrase, or after a word or two that only lead in to it.
      if (!(starts[i] || (LEAD_IN.has(key[i - 1]) && (starts[i - 1] || (LEAD_IN.has(key[i - 2]) && starts[i - 2]))))) continue;
      let n = 0, from = i + 1;
      if (ORDINALS[key[i]] && !NOT_A_POINT.has(key[i + 1] || '')) n = ORDINALS[key[i]];
      else if (COUNTED.has(key[i]) && (NUM[key[i + 1]] || /^\d$/.test(key[i + 1] || ''))) { n = NUM[key[i + 1]] || Number(key[i + 1]); from = i + 2; }
      if (n) marks.push({ n, i, from });
    }
    for (let q = 0; q < marks.length; q++) {
      if (marks[q].n !== 1) continue;
      const run = [marks[q]];
      for (let r = q + 1; r < marks.length && marks[r].n === run.length + 1 && run.length < 6; r++) run.push(marks[r]);
      if (run.length < 2) continue;
      const items = run.map((mk, k) => {
        // The point is what follows the marker, up to the end of its sentence or the next marker.
        const stop = k + 1 < run.length ? run[k + 1].i : ws.length;
        let j = mk.from;
        while (j < stop && LEAD.has(key[j])) j++;
        const out = [];
        for (; j < stop && out.length < 5; j++) {
          if (out.length >= 2 && TRAIL.has(key[j])) break;
          out.push(plain(ws[j][2]));
          if (ENDS.test(ws[j][2]) || /[,;:]$/.test(ws[j][2])) break;
        }
        return cap(out.join(' ').trim());
      });
      if (items.some((x) => !x)) continue;
      // A sentence shortly before that says how many: "there are three things you need".
      let title = '';
      for (let j = run[0].i - 1; j >= 1 && ws[run[0].i][0] - ws[j][0] < 12; j--) {
        if (LIST_NOUNS.has(key[j]) && (NUM[key[j - 1]] || /^\d+$/.test(key[j - 1]))) { title = `${cap(key[j - 1])} ${key[j]}`; break; }
      }
      // A headline or a card that is up when the first point is said is read first: the list comes in as it
      // leaves, and the points said by then arrive together.
      const said = run.map((mk) => at(ws[mk.i]));
      let t0 = said[0];
      for (const b of busy) if (b.wordy && !b.big && !b.list && t0 > b.from - 0.25 && t0 < b.to + 0.25) t0 = Math.max(t0, r3(b.to + 0.25));
      if (t0 > said[said.length - 1] + 1.5) continue;
      const times = said.map((t) => r3(Math.max(0, t - t0)));
      const len = Math.min(s.len - t0, times[times.length - 1] + 2.6);
      if (len < 2 || !free(t0, len, true)) continue;
      if (put('list', ws[run[0].i][0], 'list', t0, len, { mode: 'cards', title, items, times, icon: tl.seed ? seedPick(['number', 'check', 'number', 'dot'], tl.seed, 'list' + Math.round(ws[run[0].i][0] * 10)) : 'number' }, 'list')) q += run.length - 1;
    }

    // ---- numbers: a counter on the word -------------------------------------------------------------------
    const shown = new Set(s.g.flatMap(shownNumbers));
    const every = numberSpans(ws, { all: true });
    const paired = new Set();
    for (const n of numberSpans(ws)) {
      if (shown.has(n.amount) || shown.has(n.value) || paired.has(n.i0)) continue;
      // "from 32 percent to 58 percent", "from two hundred to five thousand dollars": one counter, from the
      // first number to the second, starting as the first is said.
      const nx = every.find((x) => x.i0 > n.i1 - 1 && x.i0 - n.i1 <= 1 && key[x.i0 - 1] === 'to' && x.i0 >= n.i1 + 1);
      const pv = every.find((x) => x.i1 <= n.i0 && n.i0 - x.i1 === 1 && key[n.i0 - 1] === 'to');
      let first = null, second = n;
      if (nx && n.kind !== 'times' && (nx.kind === n.kind || n.kind === 'count') && nx.kind !== 'times') { first = n; second = nx; }
      else if (pv && n.kind !== 'times' && (pv.kind === n.kind || pv.kind === 'count')) { first = pv; }
      if (first) {
        const t = at(ws[first.i0]);
        const len = Math.min(2.8, s.len - t);
        // Both in the second number's unit: "two hundred to five thousand dollars" is $200 to $5,000.
        const scale = second.amount !== 0 && second.value !== 0 ? second.value / second.amount : 1;
        // "from two to five million": a bare small number before a scaled one is in the same unit.
        const fromV = scale < 1 && first.amount * scale < 1 && first.amount < 1000 ? first.amount : Math.round(first.amount * scale * 1000) / 1000;
        const p10 = Math.pow(10, second.decimals || 0);
        const whole = Math.abs(fromV * p10 - Math.round(fromV * p10)) < 1e-6;
        if (whole && len >= 1.4 && free(t, len) && fromV !== second.value) {
          const ring = second.kind === 'percent' && second.value > 0 && second.value <= 100 && fromV >= 0 && fromV <= 100;
          if (put('stat', first.t0, 'num', t, len, { value: second.value, from: fromV, ...(second.prefix ? { prefix: second.prefix } : {}), ...(second.suffix ? { suffix: second.suffix } : ring ? { suffix: '%' } : {}), decimals: second.decimals, ...(second.label && !ring ? { label: second.label } : {}), mode: ring ? 'ring' : 'card', ...(ring ? { max: 100 } : {}), ...where }, 'number')) { paired.add(first.i0); paired.add(second.i0); continue; }
        }
      }
      const t = at(ws[n.i0]);
      const len = Math.min(n.kind === 'times' ? 2.2 : 2.4, s.len - t);
      if (len < 1.2 || !free(t, len)) continue;
      if (n.kind === 'times') put('badge', n.t0, 'num', t, len, { text: `${n.text}${n.label ? ' ' + n.label : ''}`, ...where }, 'number');
      else if (n.kind === 'percent' && n.value > 0 && n.value <= 100) put('stat', n.t0, 'num', t, len, { value: n.value, suffix: '%', decimals: n.decimals, mode: 'ring', max: 100, ...where }, 'number');
      else put('stat', n.t0, 'num', t, len, { value: n.value, ...(n.prefix ? { prefix: n.prefix } : {}), ...(n.suffix ? { suffix: n.suffix } : {}), decimals: n.decimals, ...(n.label ? { label: n.label } : {}), mode: 'card', ...where }, 'number');
    }

    // ---- the line that matters: what follows "the secret is" ---------------------------------------------
    // 4.3: only where the scene is not captioned. Over captions the line would be said on screen twice, word
    // for word, in two places at once (the captions already show it as it is said).
    const captioned = (tl.autoCaptions !== false && !s.capOff) || s.g.some((g) => g.kind === 'caption' && !g.auto && g.by !== 'ai');
    for (let i = 0; i < (captioned ? 0 : ws.length); i++) {
      const mk = MARKERS.find((p) => p.every((w, k) => key[i + k] === norm(w)));
      if (!mk) continue;
      let j = i + mk.length;
      if (key[j] === 'that' || key[j] === 'this' || key[j] === 'simple') j++;
      const said = [];
      for (; j < ws.length && said.length < 6; j++) {
        if (said.length >= 3 && TRAIL.has(key[j]) && key[j] !== 'every' && key[j] !== 'each') {
          // "... to stay or leave [before ...]": a pair joined by "or" or "and" is taken whole.
          const pair = (key[j] === 'or' || key[j] === 'and') && said.length <= 4 && j + 1 < ws.length && !TRAIL.has(key[j + 1]) && (j + 2 >= ws.length || TRAIL.has(key[j + 2]) || ENDS.test(ws[j + 1][2]) || /[,;:]$/.test(ws[j + 1][2]));
          if (pair) { said.push(ws[j], ws[j + 1]); j++; }
          break;
        }
        said.push(ws[j]);
        if (ENDS.test(ws[j][2])) break;
      }
      if (said.length < 2) continue;
      const t = at(said[0]);
      const len = Math.min(s.len - t, Math.max(1.4, r3((said[said.length - 1][1] - said[0][0]) / sp + 1.1)));
      if (len < 1.2 || !free(t, len)) continue;
      const wordsOn = said.map((w) => ({ w: plain(w[2]), t: Math.max(0, r3((w[0] - said[0][0]) / sp)) }));
      // Which way the words arrive is the take's own (its seed): one take pops them, another stacks or slides them.
      put('kinetic', said[0][0], 'kin', t, len, { text: wordsOn.map((w) => w.w).join(' '), words: wordsOn, mode: tl.seed ? seedPick(['pop', 'stack', 'slide'], tl.seed, 'kin' + Math.round(said[0][0] * 10)) : 'pop', position: 'top' }, 'kinetic');
      i = j;
    }

    // ---- a thing with an icon: sparingly --------------------------------------------------------------------
    const hasIcon = new Set(s.g.filter((g) => g.kind === 'icon').map((g) => iconName(g.props && g.props.name)));
    for (let i = 0; i < ws.length; i++) {
      const name = ICON_WORDS[key[i]];
      if (!name || hasIcon.has(name) || (key[i + 1] === 'is' && key[i] === 'key')) continue;
      const t = at(ws[i]);
      if (T0 + t < 2 || T0 + t - lastIcon < 8) continue;
      const len = Math.min(2.2, s.len - t);
      if (len < 1.4 || !free(t, len)) continue;
      // Where B-roll fills the frame (or is wanted there), the picture is the illustration: an icon of the same thing over it is one too many.
      if ((s.b || []).some((b) => b && (b.layout || 'full') === 'full' && t < (b.at || 0) + (b.len || 0) + 0.25 && t + len > (b.at || 0) - 0.25)) continue;
      if (put('icon', ws[i][0], 'icon:' + name, t, len, { name, label: cap(plain(ws[i][2])), ...where }, 'icon')) { lastIcon = T0 + t; hasIcon.add(name); }
    }

    // In a fixed order, so a second pass writes the same thing: the others, these by time, then the captions.
    if (mine.length) {
      mine.sort((x, y) => (x.at || 0) - (y.at || 0) || (x.id < y.id ? -1 : 1));
      const caps = s.g.filter((g) => g.auto && g.kind === 'caption');
      s.g = s.g.filter((g) => !(g.auto && (g.by === 'motion' || g.kind === 'caption'))).concat(mine, caps);
    }
  }
  return count;
}
