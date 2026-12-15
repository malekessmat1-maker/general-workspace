// Putting things on the words they belong to. An AI (or a person) says "on": "a thousand bucks"; this file finds
// where that is said and gives the frame. Numbers are compared as numbers, so "$1,000" finds "a thousand bucks"
// and "ten times faster" finds "10x faster". Small slips are forgiven; words that are not said are not found.
import { wordsIn, norm } from './transcript.js';
import { numberSpans } from './numbers.js';

const r3 = (v) => Math.round(v * 1000) / 1000;

/** Words as they are compared: lower case, no punctuation, every number as its digits. Each: { k, i0, i1 }. */
function tokens(words, lo = 0, hi = (words || []).length) {
  const W = words || [];
  const part = lo === 0 && hi === W.length ? W : W.slice(lo, hi);
  const spans = numberSpans(part, { all: true });
  const out = [];
  let s = 0;
  for (let i = 0; i < part.length; i++) {
    while (s < spans.length && spans[s].i1 <= i) s++;
    if (s < spans.length && spans[s].i0 === i) { out.push({ k: String(spans[s].amount), i0: lo + i, i1: lo + spans[s].i1, num: true }); i = spans[s].i1 - 1; continue; }
    const k = norm(part[i][2]);
    if (k) out.push({ k, i0: lo + i, i1: lo + i + 1, num: false });
  }
  return out;
}

/** A phrase as the words it is compared by: phraseTokens('$1,000 a month') is ['1000']. */
export function phraseTokens(phrase) {
  const ws = String(phrase == null ? '' : phrase).split(/\s+/).filter(Boolean).map((w, i) => [i, i + 1, w]);
  return tokens(ws).map((t) => t.k);
}

/** Two words that are the same word: equal, or a plural or a letter apart. Numbers must be equal. */
function same(a, b, num) {
  if (a === b) return true;
  if (num || /^\d/.test(a) || /^\d/.test(b)) return false;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (s.length < 4) return false;
  if (l.startsWith(s) && l.length - s.length <= 2) return true;
  if (l.length - s.length > 1) return false;
  // One letter different, added or missing.
  let i = 0, j = 0, slips = 0;
  while (i < s.length && j < l.length) { if (s[i] === l[j]) { i++; j++; } else { if (++slips > 1) return false; if (s.length === l.length) i++; j++; } }
  return slips + (l.length - j) + (s.length - i) <= 1;
}

/**
 * Where a phrase is said in a list of words.
 *   from, to: only words that start in this stretch (seconds); near: among equally good places, the one nearest
 *   this time; min: the share of the phrase's words that must be found (0.6 by default).
 * Returns { i0, i1 (word indexes, i1 exclusive), t0, t1, score } or null. The first words of the phrase may be
 * missing (a scene that starts a word late); the place still begins on a word that is said.
 */
export function findPhrase(words, phrase, { from = 0, to = Infinity, near = null, min = 0.6 } = {}) {
  const W = words || [];
  if (!W.length) return null;
  const P = phraseTokens(phrase);
  if (!P.length) return null;
  let lo = 0, hi = W.length;
  if (from > 0 || to < Infinity) {
    while (lo < W.length && W[lo][0] < from - 1e-6) lo++;
    hi = lo;
    while (hi < W.length && W[hi][0] <= to + 1e-6) hi++;
    if (hi <= lo) return null;
  }
  const match = (P, T) => {
    const m = P.length;
    if (!m) return null;
    let best = null;
    const maxSkip = m >= 3 ? Math.min(2, m - 2) : 0;
    for (let s = 0; s < T.length; s++) {
      for (let skip = 0; skip <= maxSkip; skip++) {
        if (!same(P[skip], T[s].k, T[s].num)) continue;
        let hit = 0, lastHit = s;
        for (let k = 0; k + skip < m && s + k < T.length; k++) if (same(P[skip + k], T[s + k].k, T[s + k].num)) { hit++; lastHit = s + k; }
        const score = hit / m;
        if (score + 1e-9 < min) continue;
        const t0 = W[T[s].i0][0];
        const d = near == null ? t0 : Math.abs(t0 - near);
        if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) <= 1e-9 && d < best.d - 1e-9)) best = { i0: T[s].i0, i1: T[lastHit].i1, score, d };
      }
    }
    return best;
  };
  // Numbers compared as numbers first. A number takes the word it counts with it ("10x faster" is one thing), so
  // a phrase that is only that word ("faster") is looked for again among the plain words.
  let best = match(P, tokens(W, lo, hi));
  if (!best) {
    const plain = [];
    for (let i = lo; i < hi; i++) { const k = norm(W[i][2]); if (k) plain.push({ k, i0: i, i1: i + 1, num: false }); }
    best = match(String(phrase == null ? '' : phrase).split(/\s+/).map(norm).filter(Boolean), plain);
  }
  if (!best) return null;
  return { i0: best.i0, i1: best.i1, t0: W[best.i0][0], t1: W[best.i1 - 1][1], score: Math.round(best.score * 1000) / 1000 };
}

/**
 * Time a kit graphic to the words it shows. Given the scene's footage (`a`: { in, speed }), its length and the
 * words of its file, sets where the graphic starts and, for the kinds that move with speech, when each part lands.
 * Returns { at, found } where `at` is seconds from the start of the scene; `found` is false when the words
 * are not said in this scene.
 */
export function syncGraphic(g, phrase, a, len, words, min = 0.6) {
  const speed = a.speed || 1;
  const from = a.in - 0.25, to = a.in + len * speed + 0.25;
  const near = g.at != null && g.at > 0 ? a.in + g.at * speed : null;
  const hit = findPhrase(words, phrase, { from, to, near, min });
  if (!hit) return { at: g.at, found: false };
  const at = Math.max(0, r3((hit.t0 - a.in) / speed));
  const p = g.props || (g.props = {});
  if (g.kind === 'kinetic') {
    const said = words.slice(hit.i0, hit.i1);
    p.words = said.map((w) => ({ w: String(w[2]).replace(/[.,;:!?…]+$/, ''), t: Math.max(0, r3((w[0] - hit.t0) / speed)) }));
    if (!String(p.text || '').trim()) p.text = p.words.map((w) => w.w).join(' ');
    // Long enough to read after the last word has landed.
    const need = r3((hit.t1 - hit.t0) / speed + 1.1);
    if (g.len == null || g.len < need) g.len = Math.max(1.4, need);
  }
  if (g.kind === 'list' && Array.isArray(p.items)) {
    // Each point comes in when it is said, as far as it can be found after the one before.
    let after = hit.t0;
    const times = [];
    for (const it of p.items.slice(0, 6)) {
      const h2 = findPhrase(words, String(it).split(/\s+/).slice(0, 4).join(' '), { from: after - 0.05, to: to + 60, min: 0.5 });
      if (h2) { times.push(Math.max(0, r3((h2.t0 - hit.t0) / speed))); after = h2.t0 + 0.2; } else times.push(null);
    }
    if (times.some((t) => t != null)) {
      p.times = times;
      const lastAt = Math.max(...times.filter((t) => t != null));
      if (g.len == null || g.len < lastAt + 2) g.len = r3(lastAt + 2.4);
    }
  }
  return { at, found: true, hit };
}

/** The words spoken in a scene, with their times in the scene. */
export function sceneWords(a, len, words) {
  const speed = a.speed || 1;
  return wordsIn(words || [], a.in, a.in + len * speed).map((w) => ({ w: w[2], t: Math.max(0, r3((w[0] - a.in) / speed)), d: r3((w[1] - w[0]) / speed), s: w[0] }));
}
