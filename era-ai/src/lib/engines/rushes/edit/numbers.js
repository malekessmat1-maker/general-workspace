// Numbers as people say them. "A thousand bucks", "$1,000", "fifty percent", "10x", "half a million views":
// this file finds them in a list of words and says what each one is, so a counter can be put on screen on the
// word, and so "$1,000" typed in a request can be found where someone says "a thousand bucks".
// Words are [start, end, text]. Nothing here knows about video.

const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES = { thousand: 1e3, million: 1e6, billion: 1e9 };
const CURRENCY = { dollars: '$', dollar: '$', bucks: '$', buck: '$', usd: '$', euros: '€', euro: '€', pounds: '£', pound: '£', quid: '£' };
const PER_UNITS = new Set(['second', 'minute', 'hour', 'day', 'week', 'month', 'year', 'video', 'post', 'client', 'customer', 'sale', 'person', 'view', 'click', 'order', 'user', 'subscriber', 'episode']);
const YEAR_LEAD = new Set(['in', 'since', 'by', 'from', 'until', 'till', 'during', 'of', 'around', 'before', 'after', 'early', 'late']);
const SURE = new Set(['sure', 'certain', 'positive', 'right', 'true', 'correct', 'honest', 'agree', 'committed', 'serious']);
const NOT_COUNTED = new Set(['is', 'was', 'this', 'its', 'has', 'does', 'yes', 'less', 'us', 'times', 'as', 'always', 'perhaps', 'things', 'guys', 'ways', 'unless', 'across', 'plus', 'minus', 'versus', 'thus', 'his', 'hers', 'yours', 'ours', 'theirs', 'besides', 'sometimes']);
const MORE = new Set(['more', 'less', 'faster', 'slower', 'better', 'worse', 'bigger', 'smaller', 'cheaper', 'higher', 'lower', 'longer', 'shorter', 'stronger', 'weaker', 'quicker', 'easier', 'harder', 'richer', 'larger', 'greater', 'fewer', 'further']);

/** A word without the punctuation around it, lower case. Signs that belong to a number stay. */
const bare = (w) => String(w == null ? '' : w).toLowerCase().replace(/^[^\p{L}\p{N}$€£]+/u, '').replace(/[^\p{L}\p{N}%×]+$/u, '');
const DIGITS = /^([$€£])?(\d[\d,]*(?:\.\d+)?)(%|x|×|k|m|bn|b)?$/i;

function group(n, decimals = 0) {
  const fixed = Math.abs(n).toFixed(decimals);
  const [a, b] = fixed.split('.');
  return (n < 0 ? '-' : '') + a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : '');
}
const places = (v) => { const s = String(Math.round(v * 100) / 100); const k = s.indexOf('.'); return k < 0 ? 0 : Math.min(2, s.length - k - 1); };

/** A number as it is written on screen: "$1,000", "50%", "10×", "$2.5M". */
export function showNumber(value, { prefix = '', suffix = '', decimals = null } = {}) {
  const v = Number(value);
  if (!isFinite(v)) return `${prefix}${value}${suffix}`;
  return `${prefix}${group(v, decimals == null ? places(v) : decimals)}${suffix}`;
}

/**
 * Every number in a run of words.
 *   all: also the ones not worth showing (a year, "two of them", a phone number). Used to compare numbers; the
 *        default leaves those out.
 * Returns [{ i0, i1 (word indexes; i1 exclusive, past the unit and what is being counted), t0, t1, kind:
 *   money | percent | times | count, amount (the number itself), value, prefix, suffix, decimals (for a counter:
 *   2.5 with suffix "M"), label ("a month", "subscribers", "faster"), text (as written on screen), raw (as said),
 *   worth (1 to 3: how much it deserves the screen) }].
 */
export function numberSpans(words, { all = false } = {}) {
  const W = words || [];
  const n = W.length;
  const out = [];
  const tok = W.map((w) => bare(w[2]));
  const parts = tok.map((t) => (/^[a-z]+(?:-[a-z]+)+$/.test(t) ? t.split('-') : [t]));
  const isNum = (p) => p in UNITS || p in TENS;
  for (let i = 0; i < n; i++) {
    let j = i; // the word after the number itself
    let amount = null, digits = false, comma = false, prefix = '', suffixChar = '', grand = false;
    const d = DIGITS.exec(tok[i]);
    if (d) {
      amount = Number(d[2].replace(/,/g, ''));
      digits = true; comma = d[2].includes(',');
      prefix = d[1] || '';
      const sx = (d[3] || '').toLowerCase();
      if (sx === 'k') amount *= 1e3; else if (sx === 'm') amount *= 1e6; else if (sx === 'b' || sx === 'bn') amount *= 1e9; else suffixChar = sx === 'x' ? '×' : sx;
      j = i + 1;
      // "2.5 million", "10 thousand", "5 grand"
      if (!suffixChar && j < n && tok[j] in SCALES) { amount *= SCALES[tok[j]]; j++; } else if (!suffixChar && j < n && tok[j] === 'grand') { amount *= 1e3; grand = true; j++; }
    } else {
      // Spoken: units, tens, hundred, thousand, million; "a thousand", "half a million", "two point five".
      let total = 0, cur = 0, any = false, last = '', k = i, frac = null, ok = true;
      const head = parts[i][0];
      if ((head === 'a' || head === 'an') && parts[i].length === 1 && i + 1 < n && (tok[i + 1] === 'hundred' || tok[i + 1] in SCALES || tok[i + 1] === 'grand')) { cur = 1; any = true; last = 'a'; k = i + 1; } else if (head === 'half' && parts[i].length === 1 && i + 2 < n && (tok[i + 1] === 'a' || tok[i + 1] === 'of') && tok[i + 2] in SCALES) { total = 0.5 * SCALES[tok[i + 2]]; any = true; last = 'done'; k = i + 3; } else if (!isNum(head)) continue;
      for (; ok && k < n && last !== 'done'; k++) {
        const ps = parts[k];
        // A hyphenated word counts only when every part of it is a number ("twenty-five", not "one-off").
        if (ps.length > 1 && !ps.every(isNum)) break;
        let took = false;
        for (const p of ps) {
          const two = cur % 100;
          if (p in UNITS) {
            const u = UNITS[p];
            // After "twenty" a unit from one to nine; never a unit after a unit ("twenty five three" is two numbers).
            if (last === 'unit' || (last === 'tens' && (u < 1 || u > 9)) || (last === 'a')) { ok = false; break; }
            if (last === 'tens' && two % 10 !== 0) { ok = false; break; }
            cur += u; last = 'unit'; any = true; took = true;
          } else if (p in TENS) {
            if (last === 'unit' || last === 'tens' || last === 'a') { ok = false; break; }
            cur += TENS[p]; last = 'tens'; any = true; took = true;
          } else if (p === 'hundred') {
            if (!(cur >= 1 && cur <= 99) || last === 'hundred') { ok = false; break; }
            cur *= 100; last = 'hundred'; took = true;
          } else if (p in SCALES) {
            if (cur <= 0 && frac == null) { ok = false; break; }
            total += (cur + (frac || 0)) * SCALES[p]; cur = 0; frac = null; last = 'scale'; took = true;
          } else if (p === 'grand') {
            if (cur <= 0 && frac == null) { ok = false; break; }
            total += (cur + (frac || 0)) * 1e3; cur = 0; frac = null; grand = true; last = 'done'; took = true;
          } else if (p === 'and') {
            if (!(last === 'hundred' || last === 'scale') || !(k + 1 < n && isNum(parts[k + 1][0]))) { ok = false; break; }
            last = 'and'; took = true;
          } else if (p === 'point') {
            // "two point five", "one point two five": each word after it is one digit.
            if (!any || frac != null || !(k + 1 < n && parts[k + 1].length === 1 && parts[k + 1][0] in UNITS && UNITS[parts[k + 1][0]] <= 9)) { ok = false; break; }
            let s = '', q = k + 1;
            while (q < n && parts[q].length === 1 && parts[q][0] in UNITS && UNITS[parts[q][0]] <= 9 && s.length < 3) { s += UNITS[parts[q][0]]; q++; }
            frac = Number('0.' + s); k = q - 1; last = 'frac'; took = true;
          } else { ok = false; break; }
        }
        if (!took) break;
        if (!ok) { break; }
      }
      // `k` stopped on the first word that is not part of the number (or one past a word that ended it).
      if (!any) continue;
      amount = total + cur + (frac || 0);
      j = last === 'done' ? k : k;
      // A dangling "and" is not part of the number.
      if (last === 'and') j = Math.max(i + 1, j - 1);
      if (!(amount > 0) && !(tok[i] === 'zero')) continue;
    }
    if (amount == null || !isFinite(amount)) continue;

    // What kind of number: what stands around it says.
    let kind = 'count', label = '', end = j, suffix = '';
    const at = (q) => (q < n ? tok[q] : '');
    if (suffixChar === '%' || at(j) === 'percent' || at(j) === 'pct' || (at(j) === 'per' && at(j + 1) === 'cent')) {
      kind = 'percent'; suffix = '%';
      end = suffixChar === '%' ? j : at(j) === 'per' ? j + 2 : j + 1;
    } else if (prefix || grand || at(j) in CURRENCY) {
      kind = 'money';
      if (!prefix) prefix = at(j) in CURRENCY ? CURRENCY[at(j)] : '$';
      end = at(j) in CURRENCY ? j + 1 : j;
    } else if (suffixChar === '×' || (at(j) === 'times' && (MORE.has(at(j + 1)) || at(j + 1) === 'as' || at(j + 1) === 'the'))) {
      kind = 'times'; suffix = '×';
      end = suffixChar === '×' ? j : j + 1;
      if (MORE.has(at(end))) { label = at(end); end++; }
    }
    // What it is counted per, or what is counted.
    if (kind === 'money' || kind === 'count') {
      const a0 = at(end), a1 = at(end + 1);
      if ((a0 === 'a' || a0 === 'an' || a0 === 'per' || a0 === 'each' || a0 === 'every') && PER_UNITS.has(a1)) { label = `${a0} ${a1}`; end += 2; } else if (kind === 'count' && /^[a-z][a-z'-]{2,}s$/.test(a0) && !NOT_COUNTED.has(a0) && !(a0 in CURRENCY)) { label = a0; end += 1; }
    }
    const span = { i0: i, i1: Math.min(n, Math.max(i + 1, end)), kind, amount };
    // Not worth the screen: a year, a count of a few, a figure of speech, a phone number.
    if (!all) {
      const whole = Number.isInteger(amount);
      const prev = i > 0 ? tok[i - 1] : '';
      if (kind === 'count' && whole && amount >= 1900 && amount <= 2099 && !comma && (!label || YEAR_LEAD.has(prev))) { i = span.i1 - 1; continue; }
      if (kind === 'count' && (amount < 100 || (amount < 1000 && !label))) { i = Math.max(i, j - 1); continue; }
      if (kind === 'count' && digits && !comma && !label && String(Math.round(amount)).length >= 5) { i = span.i1 - 1; continue; }
      if (kind === 'percent' && amount === 100 && SURE.has(at(span.i1))) { i = span.i1 - 1; continue; }
      if (kind === 'times' && amount < 2) { i = span.i1 - 1; continue; }
    }
    // How it is written, and the parts a counter needs.
    let value = amount, unit = '';
    if (kind === 'money' || kind === 'count') {
      if (amount >= 1e9) { value = amount / 1e9; unit = 'B'; } else if (amount >= 1e6) { value = amount / 1e6; unit = 'M'; }
    }
    value = Math.round(value * 100) / 100;
    const decimals = places(value);
    const sfx = unit + suffix;
    out.push({
      ...span, t0: W[span.i0][0], t1: W[span.i1 - 1][1], value, prefix: kind === 'money' ? prefix : '', suffix: sfx, decimals, label,
      text: showNumber(value, { prefix: kind === 'money' ? prefix : '', suffix: sfx, decimals }),
      raw: W.slice(span.i0, span.i1).map((w) => w[2]).join(' '),
      worth: kind === 'money' || kind === 'percent' ? 3 : kind === 'times' ? 3 : amount >= 10000 ? 2 : 1,
    });
    i = span.i1 - 1;
  }
  return out;
}
