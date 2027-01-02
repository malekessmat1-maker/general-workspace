// Comparisons that are said out loud, found with no AI: "posting daily versus posting weekly", "before and
// after", "the pros and cons", "it was $1,000, now it is $597", "short videos are better than long ones". Each
// becomes a page that takes the whole frame for a few seconds (engine/kit-pages.jsx, Compare) and then the
// video cuts back to the speaker. Deliberately cautious: a page over the speaker for words that were not a
// comparison is worse than no page.
import { norm } from './transcript.js';
import { numberSpans } from './numbers.js';

const PUNCT = /[.!?…,;:。！？]["')\]]?$/;
const plain = (w) => String(w || '').replace(/^[^\p{L}\p{N}$€£]+/u, '').replace(/[^\p{L}\p{N}%]+$/u, '');
// A name keeps the capitals it has ("iPhone"); a plain word gets one.
const cap = (s) => (s && !/[A-Z]/.test(s.slice(1, 4)) ? s[0].toUpperCase() + s.slice(1) : s);
/** Words that are never the name of a thing being compared. */
const STOP = new Set(('the a an and or but so if then than that this these those there here it its it\'s is are was were be been being am do does did have has had will would can could should not no yes of to in on at by for with from into about just only really actually basically literally very way much far lot like you we i they he she my your our their me us them what which who when where why how costs cost costing charge charges charged pay pays paying paid price priced around roughly nearly almost up down over under per each every now today instead rather compared versus vs against going go get got getting let\'s lets okay ok well right also because while though although still even ever never always maybe probably think know say said mean means look looks').split(' '));
const GOOD = new Set(['better', 'cheaper', 'faster', 'quicker', 'easier', 'stronger', 'safer', 'simpler', 'smarter', 'healthier', 'bigger', 'higher']);
const BAD = new Set(['worse', 'slower', 'harder', 'weaker', 'riskier', 'pricier']);
const WAS = new Set(['was', 'were', 'normally', 'usually', 'originally', 'regularly', 'used', 'retail', 'before']);
const NOW = new Set(['now', 'today', 'only', 'just', 'currently', 'tonight']);
const DOWN = new Set(['down', 'drop', 'drops', 'dropped', 'cut', 'slashed', 'reduced', 'lowered', 'fell', 'falls']);

/** Up to three words that name something, read backwards from just before word `i` (not past `min`). */
function nameBefore(ws, key, i, min = 0) {
  const out = [];
  let j = i - 1;
  while (j >= min && STOP.has(key[j]) && !PUNCT.test(ws[j][2])) j--;
  for (; j >= min && out.length < 3; j--) {
    if (out.length && PUNCT.test(ws[j][2])) break;
    if (STOP.has(key[j]) || !key[j] || /^\d/.test(key[j])) break;
    out.unshift(plain(ws[j][2]));
  }
  return { text: tidy(out), i0: j + 1 };
}
/** Up to three words that name something, read forwards from word `i` (not to `max` or beyond). */
function nameAfter(ws, key, i, max = ws.length) {
  const out = [];
  let j = i;
  while (j < max && STOP.has(key[j]) && !PUNCT.test(ws[j][2])) j++;
  for (; j < max && out.length < 3; j++) {
    if (STOP.has(key[j]) || !key[j] || /^\d/.test(key[j])) break;
    out.push(plain(ws[j][2]));
    if (PUNCT.test(ws[j][2])) { j++; break; }
  }
  return { text: tidy(out), i1: j };
}
function tidy(words) {
  let w = words.filter(Boolean);
  while (w.length > 1 && w.join(' ').length > 24) w = w.slice(0, -1);
  const t = w.join(' ');
  return t.length >= 2 && t.length <= 24 ? cap(t) : '';
}
const differ = (a, b) => a && b && a.toLowerCase() !== b.toLowerCase();

/**
 * The comparisons in a run of words. `ws`: [[start, end, word]] as in a transcript (one scene's worth).
 * Returns [{ i0, i1 (the words it covers, i1 exclusive), tag (what it was found by), numeric, props }] in order,
 * never two that overlap. `props` are the Compare graphic's, without its mode when either would do.
 */
export function comparisons(ws) {
  const key = ws.map((w) => norm(w[2]));
  const out = [];
  const taken = (i0, i1) => out.some((c) => i0 < c.i1 && i1 > c.i0);
  const add = (c) => { if (!taken(c.i0, c.i1)) out.push(c); };
  const between = (a, b) => key.slice(a, b);

  // ---- two numbers set against each other ------------------------------------------------------------------
  const nums = numberSpans(ws, { all: true }).filter((n) => n.kind !== 'times');
  for (let q = 0; q + 1 < nums.length; q++) {
    const a = nums[q], b = nums[q + 1];
    if (b.i0 - a.i1 > 7 || b.i0 < a.i1) continue;
    const same = a.kind === b.kind && (a.kind !== 'count' || !a.label || !b.label || a.label === b.label) && (a.kind !== 'money' || a.prefix === b.prefix);
    if (!same || a.amount === b.amount) continue;
    // A break between them (a full stop and a new sentence) is allowed only for "was ..., now ...".
    const mid = between(a.i1, b.i0), lead = between(Math.max(0, a.i0 - 4), a.i0);
    const has = (list, set) => list.some((w) => set.has(w));
    let old = null, now = null, versus = false, correction = false, grew = false;
    if (mid.some((w) => w === 'vs' || w === 'versus' || w === 'against') || (mid.includes('compared') && (mid.includes('to') || mid.includes('with')))) versus = true;
    else if (mid.includes('instead') || (mid.includes('rather') && mid.includes('than'))) { old = b; now = a; }
    else if (lead.includes('not') && mid.length <= 4) { old = a; now = b; correction = true; }
    else if (has(lead, WAS) && has(mid, NOW)) { old = a; now = b; }
    else if (a.kind === 'money' && b.amount < a.amount && mid.includes('to') && (lead.includes('from') || has(mid, DOWN) || has(lead, DOWN))) { old = a; now = b; }
    // "from 1,200 views to 48,000": a leap of three times or more is worth a page; a smaller change keeps its counter.
    else if (a.kind !== 'percent' && lead.includes('from') && mid.includes('to') && b.amount >= a.amount * 3 && a.amount > 0) { old = a; now = b; grew = true; }
    if (!versus && !old) continue;
    // Shown in the second number's unit when one was said in thousands and the other not ("one to five thousand").
    const unit = (n) => ({ prefix: n.prefix || '', suffix: n.kind === 'percent' ? '%' : n.suffix || '' });
    const first = versus ? a : old, second = versus ? b : now;
    const scale = (n) => (n.amount !== 0 && n.value !== 0 ? n.amount / n.value : 1);
    const k = scale(second) === scale(first) ? scale(second) : 1;
    const val = (n) => Math.round((n.amount / k) * 100) / 100;
    const u = k === 1 ? { prefix: second.prefix || first.prefix || '', suffix: second.kind === 'percent' ? '%' : '' } : unit(second);
    const la = nameBefore(ws, key, a.i0, q > 0 ? nums[q - 1].i1 : 0).text, lb = nameBefore(ws, key, b.i0, a.i1).text;
    const props = { leftValue: val(first), rightValue: val(second), ...(u.prefix ? { prefix: u.prefix } : null), ...(u.suffix ? { suffix: u.suffix } : null) };
    if (versus) {
      if (differ(la, lb)) { props.left = la; props.right = lb; }
      else if (a.label && b.label && a.label !== b.label) { props.left = cap(a.label); props.right = cap(b.label); }
    } else {
      const price = a.kind === 'money' && now.amount < old.amount;
      props.left = correction ? 'Not' : price ? 'Was' : 'Before';
      props.right = correction ? 'Actually' : price ? 'Now' : 'After';
      if (price && !correction) props.mode = 'price'; else props.winner = 'right';
      if (grew) props.mode = 'bars';
    }
    add({ i0: a.i0, i1: b.i1, tag: versus ? 'vs-num' : 'change', numeric: true, props });
    q++;
  }

  for (let i = 0; i < key.length; i++) {
    // ---- "the pros and cons" --------------------------------------------------------------------------------
    if ((key[i] === 'pros' && (key[i + 1] === 'and' || key[i + 1] === '') && key[i + 2] === 'cons') || (key[i] === 'advantages' && key[i + 1] === 'and' && key[i + 2] === 'disadvantages')) {
      add({ i0: i, i1: i + 3, tag: 'pros', numeric: false, props: { left: key[i] === 'pros' ? 'Pros' : 'Advantages', right: key[i] === 'pros' ? 'Cons' : 'Disadvantages' } });
      i += 2; continue;
    }
    // ---- "before and after", "before ..., after ..." ----------------------------------------------------------
    if (key[i] === 'before') {
      if (key[i + 1] === 'and' && key[i + 2] === 'after') { add({ i0: i, i1: i + 3, tag: 'before', numeric: false, props: { left: 'Before', right: 'After', winner: 'right' } }); i += 2; continue; }
      // "before" at the start of what is said, an "after" that answers it a little later, something named after each.
      const starts = i === 0 || PUNCT.test(ws[i - 1][2]) || key[i - 1] === 'and' || key[i - 1] === 'so';
      if (starts) {
        let j = -1;
        for (let q = i + 2; q < Math.min(key.length, i + 22); q++) if (key[q] === 'after' && (PUNCT.test(ws[q - 1][2]) || key[q - 1] === 'and' || key[q - 1] === 'but')) { j = q; break; }
        if (j > 0) {
          const l = nameAfter(ws, key, i + 1, j), r = nameAfter(ws, key, j + 1, Math.min(key.length, j + 12));
          if (differ(l.text, r.text)) { add({ i0: i, i1: r.i1, tag: 'before', numeric: false, props: { left: 'Before', leftSub: l.text, right: 'After', rightSub: r.text, winner: 'right' } }); i = r.i1 - 1; continue; }
        }
      }
    }
    // ---- "X versus Y" -----------------------------------------------------------------------------------------
    if (key[i] === 'vs' || key[i] === 'versus') {
      const l = nameBefore(ws, key, i), r = nameAfter(ws, key, i + 1);
      if (differ(l.text, r.text)) { add({ i0: l.i0, i1: r.i1, tag: 'vs', numeric: false, props: { left: l.text, right: r.text } }); i = r.i1 - 1; continue; }
    }
    // ---- "X is better than Y", "X beats Y" ---------------------------------------------------------------------
    if (key[i] === 'than' && i >= 2 && (GOOD.has(key[i - 1]) || BAD.has(key[i - 1]))) {
      let v = i - 2;
      while (v > 0 && ['way', 'much', 'far', 'so', 'lot', 'a', 'even', 'always', 'still'].includes(key[v])) v--;
      if (['is', 'are', 'was', 'were', "it's", "they're"].includes(key[v])) {
        const l = nameBefore(ws, key, v), r = nameAfter(ws, key, i + 1);
        if (differ(l.text, r.text)) { add({ i0: l.i0, i1: r.i1, tag: 'than', numeric: false, props: { left: l.text, right: r.text, winner: GOOD.has(key[i - 1]) ? 'left' : 'right' } }); i = r.i1 - 1; continue; }
      }
    }
    if ((key[i] === 'beats' || key[i] === 'beat') && i >= 1) {
      const l = nameBefore(ws, key, i), r = nameAfter(ws, key, i + 1);
      if (differ(l.text, r.text) && l.i0 < i) { add({ i0: l.i0, i1: r.i1, tag: 'than', numeric: false, props: { left: l.text, right: r.text, winner: 'left' } }); i = r.i1 - 1; continue; }
    }
  }
  return out.sort((x, y) => x.i0 - y.i0);
}
