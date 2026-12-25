// 5.1: the one rule every B-roll search phrase goes through, wherever it comes from: an AI's plan, the person's
// own words to the Director, a note on a clip, the words of the transcript, a paste from a browser AI. Nothing
// reaches a stock library, the board or the timeline without passing it.
//
// A phrase worth searching for is a short visual noun phrase: two to five words that name something a camera can
// film ("luxury dinner table candlelight", "entrepreneur presenting stage", "gold membership card closeup"). So:
//   - quotes, punctuation and anything that is not a letter or a digit go;
//   - the little words go ("the", "of", "on", "with": STOP), and so do the words that only say it is footage;
//   - a fragment of one or two letters goes ("gc", "e", "t", "ui"): those are what a cut-off or badly split
//     phrase leaves behind, and a stock library answers them with whatever it has;
//   - what is left must be at least four letters in all;
//   - one word by itself is given the word that makes it a picture ("coffee" -> "coffee closeup",
//     "beach" -> "beach scenery"), so a search is never one bare noun;
//   - more than five words are cut to the first five.
// An empty string comes back for anything that cannot be made into such a phrase, and an empty string is never
// searched for (the slot is filled another way: the next phrase, a smooth framing cut, or nothing).
//
// This file is used by the app's window (src/edit/broll.js) and by the main process (desktop/stock.js), so it
// imports nothing.

const STOP = new Set(('the a an and or but so if then than that this these those there here it its is are was were be been being am do does did done have has had having will would can could should may might must shall ' +
  'i me my mine we us our ours you your yours he him his she her hers they them their theirs who whom whose which what when where why how ' +
  'of in on at to for from by with about as into onto over under up down out off through between among around near after before during without within against across behind beside beyond ' +
  'not no nor very just really quite too also only even still again ever never always some any each every all both few more most other such own same ' +
  'get got go going gone come came make made take took see saw say said tell told know knew think thought want like need let put thing things stuff way lot lots kind sort bit ' +
  'one two three four five six seven eight nine ten yes yeah okay ok oh um uh well right now today').split(/\s+/));
/** Words that say "this is footage", not what is in it. */
const BOILER = new Set('broll b-roll cutaway cutaways footage stock'.split(' '));
/** Two letters that stand for something filmable, said in full when they sit inside a longer phrase. */
const SPELLED = { ai: 'artificial intelligence', tv: 'television', pc: 'computer', vr: 'virtual reality', ui: 'app interface', ux: 'app interface', dj: 'disc jockey', hq: 'headquarters', '3d': 'three dimensional' };
/** Places and views: a lone one of these is a wide picture, not a close one. */
const VIEWS = new Set('city beach ocean sea mountain mountains forest office street streets sky sunset sunrise desert river lake skyline crowd traffic kitchen gym classroom stadium market factory warehouse farm garden park airport hospital restaurant hotel bedroom studio store shop mall bank church mosque school university library road highway bridge harbor harbour village town countryside jungle snow rain storm clouds stars space galaxy waves island valley field fields coast downtown suburb neighborhood neighbourhood house home building buildings skyscraper skyscrapers landscape nature night morning'.split(' '));
/** People by what they do: a lone one of these is shown at it. */
const ROLES = new Set('entrepreneur founder doctor nurse chef teacher student engineer developer programmer designer artist musician singer dancer athlete runner swimmer driver pilot farmer builder worker workers team lawyer judge scientist researcher writer author photographer filmmaker editor barista waiter cashier salesman saleswoman manager boss employee employees customer customers investor trader banker accountant mechanic electrician plumber carpenter soldier police firefighter coach trainer speaker presenter host influencer creator streamer gamer businessman businesswoman executive'.split(' '));

const isHan = (w) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u.test(w);
const ascii = (w) => /^[\x00-\x7f]+$/.test(w);

/** The words of a phrase that count: lower case, no punctuation, no little words, no fragments. `upper` remembers which were written in capitals. */
function tokens(v) {
  // ("close up" and "top down" are one idea each: kept as one word, or their little word would be dropped as filler.)
  const raw = String(v == null ? '' : v).replace(/["“”‘’`]/g, '').replace(/\bclose[\s-]?up(s?)\b/gi, 'closeup$1').replace(/\btop[\s-]?down\b/gi, 'overhead').replace(/\bb[\s-]?roll\b/gi, ' ').replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  const words = raw.split(' ').map((w) => w.replace(/^['-]+|['-]+$/g, '').replace(/'s$/i, '')).filter(Boolean);
  // (Whether there is anything besides one- and two-letter pieces: only then is a short form spelled out.)
  const solid = words.some((w) => isHan(w) || (w.replace(/[^\p{L}]/gu, '').length >= 3 && !STOP.has(w.toLowerCase())));
  const out = [];
  for (const w0 of words) {
    const lw = w0.toLowerCase();
    if (BOILER.has(lw)) continue;
    if (SPELLED[lw] && solid) { out.push(...SPELLED[lw].split(' ')); continue; }
    if (STOP.has(lw)) continue;
    const letters = lw.replace(/[^\p{L}]/gu, '');
    if (isHan(lw)) { out.push(lw); continue; }
    // A number by itself shows nothing; a word with a digit in it ("iphone15", "1990s") is a word.
    if (!letters.length) continue;
    if (lw.length <= 2) continue;
    // Three letters: a word ("car", "dog", "sun") or an abbreviation written in capitals ("VIP", "CEO"), not a scrap ("xqz").
    if (lw.length === 3 && ascii(lw) && !/[aeiouy]/.test(lw) && !(w0 === w0.toUpperCase() && /^[A-Z]+$/.test(w0))) continue;
    out.push(lw);
  }
  return out;
}

/**
 * The search phrase for `v`, or '' when it cannot be one. The same phrase comes back when a phrase this function
 * made is put through it again.
 */
export function cleanQuery(v) {
  let words = tokens(v);
  if (!words.length) return '';
  // No word twice.
  words = words.filter((w, i) => words.indexOf(w) === i);
  const han = words.some(isHan);
  if (!han && words.join('').replace(/[^\p{L}]/gu, '').length < 4 && words.length < 2) {
    // One short word ("car", "dog"): still a thing to show, once it is a phrase (below). Anything shorter is not.
    if (words[0].replace(/[^\p{L}]/gu, '').length < 3) return '';
  }
  // One bare noun is made a picture. (Scripts written without spaces between words are left as they are.)
  if (words.length === 1 && !han) {
    const w = words[0], one = w.replace(/s$/, '');
    words = [w, VIEWS.has(w) || VIEWS.has(one) ? 'scenery' : ROLES.has(w) || ROLES.has(one) ? 'working' : 'closeup'];
  }
  words = words.slice(0, 5);
  let out = words.join(' ');
  while (out.length > 60 && words.length > 2) { words.pop(); out = words.join(' '); }
  out = out.slice(0, 60).trim();
  return isSearchable(out) ? out : '';
}

/**
 * Whether `q` is a phrase that may be sent to a stock library exactly as it is: two to five words, none of them a
 * one- or two-letter fragment, at least four letters in all, no little words. The last gate before a request
 * (desktop/stock.js asks this of every phrase, whoever made it).
 */
export function isSearchable(q) {
  const t = String(q == null ? '' : q).trim();
  if (!t || t.length > 60) return false;
  const words = t.split(/\s+/);
  if (words.some(isHan)) return words.length <= 5 && t.replace(/[^\p{L}]/gu, '').length >= 2;
  if (words.length < 2 || words.length > 5) return false;
  if (words.some((w) => w.length <= 2 || STOP.has(w.toLowerCase()) || !/\p{L}/u.test(w) || /[^\p{L}\p{N}'-]/u.test(w))) return false;
  return t.replace(/[^\p{L}]/gu, '').length >= 4;
}

/** Why a phrase was refused, in plain words (for the notes of a plan and the timeline's slot). */
export function queryProblem(v) {
  const t = String(v == null ? '' : v).trim();
  if (!t) return 'no search phrase was given';
  if (cleanQuery(t)) return '';
  return `"${t.slice(0, 40)}" is not something to search for (a search needs two to five words that name a picture)`;
}

export const QUERY_RULE = 'a clean visual noun phrase of two to five words that names what a camera would show (for example "luxury dinner table candlelight", "entrepreneur presenting stage", "gold membership card closeup"); never a single letter, an abbreviation of one or two letters, a filler word or a sentence';
