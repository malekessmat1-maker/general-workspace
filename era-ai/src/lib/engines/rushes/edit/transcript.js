// What was said, and what to do with it. Words arrive as [start, end, text] in source seconds (from
// Whisper on the desktop). Everything here is plain arithmetic on that list: where to cut, which
// takes to drop, and the captions for a stretch of footage. No AI is involved.

import { SILENCE, pads } from './silence.js';
import { isEnv, edgeIn, edgeOut, beat } from './edges.js';

export const FILLERS = new Set(['um', 'uh', 'uhm', 'umm', 'uhh', 'er', 'erm', 'ah', 'eh', 'hmm', 'hm', 'mm', 'mmm', 'mhm']);

/** A word reduced to what is compared: lower case, letters and digits only. */
export const norm = (w) => String(w || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}']/gu, '');
const r3 = (n) => Math.round(n * 1000) / 1000;
const ENDS = /[.!?…。！？]["')\]]?$/;

/** Words that overlap a stretch of the source. */
export function wordsIn(words, a, b) {
  const out = [];
  for (const w of words || []) { if (w[1] <= a + 0.01) continue; if (w[0] >= b - 0.01) break; out.push(w); }
  return out;
}

/**
 * Group words into things said in one breath: a new one starts after a pause, or after a sentence ends.
 * Resolves [{ i0, i1, start, end, text }] with i1 exclusive.
 */
export function utterances(words, { pause = 0.55, softPause = 0.22 } = {}) {
  const out = [];
  let i0 = 0;
  const push = (i1) => { if (i1 > i0) out.push({ i0, i1, start: words[i0][0], end: words[i1 - 1][1], text: words.slice(i0, i1).map((w) => w[2]).join(' ') }); i0 = i1; };
  for (let i = 1; i < (words || []).length; i++) {
    const gap = words[i][0] - words[i - 1][1];
    if (gap >= pause || (ENDS.test(words[i - 1][2]) && gap >= softPause) || (ENDS.test(words[i - 1][2]) && i - i0 >= 18)) push(i);
  }
  if (words && words.length) push(words.length);
  return out;
}

/**
 * Where a cut lands a few words inside a sentence, move it out to the edge of the sentence.
 * Resolves [from, to] when either end should move, else null. Only small moves are made: a cut deep inside
 * a long sentence is a choice, and is left alone.
 */
export function sentenceSnap(words, from, to, { maxWords = 3, maxSeconds = 1.2 } = {}) {
  const W = words || [];
  let fi = -1, li = -1;
  for (let i = 0; i < W.length; i++) {
    if (W[i][0] > to) break;
    const mid = (W[i][0] + W[i][1]) / 2;
    if (mid >= from && mid <= to) { if (fi < 0) fi = i; li = i; }
  }
  if (fi < 0) return null;
  const us = utterances(W, { pause: 0.7 });
  const u0 = us.find((u) => fi >= u.i0 && fi < u.i1), u1 = us.find((u) => li >= u.i0 && li < u.i1);
  let a = from, b = to, moved = false;
  if (u0 && fi > u0.i0 && fi - u0.i0 <= maxWords && W[fi][0] - u0.start <= maxSeconds) { a = Math.max(0, u0.start - 0.06); moved = true; }
  if (u1 && li < u1.i1 - 1 && u1.i1 - 1 - li <= maxWords && u1.end - W[li][1] <= maxSeconds) { b = u1.end + 0.1; moved = true; }
  return moved ? [r3(a), r3(b)] : null;
}

/** How many leading words two utterances share. */
export function sharedStart(words, a, b) {
  let n = 0;
  while (a.i0 + n < a.i1 && b.i0 + n < b.i1 && norm(words[a.i0 + n][2]) && norm(words[a.i0 + n][2]) === norm(words[b.i0 + n][2])) n++;
  return n;
}

/**
 * Decide what to keep of someone talking.
 * Removes: dead air longer than `maxPause`, filler sounds (um, uh), and takes that were started again
 * (when two takes in a row open with the same words, the earlier one goes: the last take is the keeper).
 * Resolves { keeps: [{ start, end, text, i0, i1 }], removed: { silence, fillers, retakes, retakeSeconds }, dropped: [{ start, end, why, text }] }.
 */
export function cutPlan(words, { duration = 0, maxPause = 0.45, lead = SILENCE.leftPaddingMs / 1000, tail = SILENCE.rightPaddingMs / 1000, dropFillers = true, dropRetakes = true, minKeep = 0.3, env = null } = {}) {
  // 6.0: the room kept round speech is held to the spec (edit/silence.js): 10 to 50 ms before, 150 to 200 ms after.
  ({ left: lead, right: tail } = pads({ left: lead * 1000, right: tail * 1000 }));
  maxPause = Math.max(maxPause, lead + tail + 0.02);
  // With the file's sound envelope the edges are placed by ear (src/edit/edges.js): on true silence, with a
  // beat of the room that suits where in the sentence the cut falls. Without it, by the transcript's times.
  const byEar = isEnv(env);
  const W = words || [];
  const drop = new Array(W.length).fill('');
  const dropped = [];
  let fillers = 0, retakes = 0, retakeSeconds = 0;

  if (dropRetakes) {
    const us = utterances(W);
    for (let i = 0; i + 1 < us.length; i++) {
      const a = us[i];
      // Look at the next two things said: a restart often comes after a short aside ("sorry").
      for (let j = i + 1; j <= Math.min(us.length - 1, i + 2); j++) {
        const b = us[j];
        if (b.start - a.end > 12) break;
        const n = sharedStart(W, a, b);
        const lenA = a.i1 - a.i0, lenB = b.i1 - b.i0;
        // Same opening words, and the first take either stops short or is said again in full.
        const restarted = n >= 3 && (lenA <= n + 2 || lenB >= lenA * 0.8);
        const stub = n >= 2 && lenA === n && !ENDS.test(W[a.i1 - 1][2]);
        if (restarted || stub) {
          for (let k = a.i0; k < (j === i + 1 ? a.i1 : us[j - 1].i1); k++) drop[k] = 'retake';
          retakes++; retakeSeconds += (j === i + 1 ? a.end : us[j - 1].end) - a.start;
          dropped.push({ start: r3(a.start), end: r3(j === i + 1 ? a.end : us[j - 1].end), why: 'retake', text: a.text.slice(0, 90) });
          break;
        }
      }
    }
  }
  if (dropFillers) {
    for (let i = 0; i < W.length; i++) {
      if (drop[i] || !FILLERS.has(norm(W[i][2]))) continue;
      const before = i ? W[i][0] - W[i - 1][1] : 1, after = i + 1 < W.length ? W[i + 1][0] - W[i][1] : 1;
      // Only where a clean cut is possible: the sound stands a little apart, or is long enough to be a pause in itself.
      if (W[i][1] - W[i][0] >= 0.18 || before >= 0.08 || after >= 0.08) { drop[i] = 'filler'; fillers++; dropped.push({ start: r3(W[i][0]), end: r3(W[i][1]), why: 'filler', text: W[i][2] }); }
    }
  }

  const runs = [];
  let cur = null;
  for (let i = 0; i < W.length; i++) {
    if (drop[i]) { cur = null; continue; }
    if (cur && W[i][0] - W[cur.i1 - 1][1] <= maxPause && cur.i1 === i) cur.i1 = i + 1;
    else { cur = { i0: i, i1: i + 1 }; runs.push(cur); }
  }
  const total = duration || (W.length ? W[W.length - 1][1] + tail : 0);
  let silence = 0, at = 0;
  const keeps = [];
  for (let k = 0; k < runs.length; k++) {
    const r = runs[k];
    const first = W[r.i0], last = W[r.i1 - 1];
    // Air before and after, but never into the neighbouring word.
    const prevEnd = r.i0 ? W[r.i0 - 1][1] : 0, nextStart = r.i1 < W.length ? W[r.i1][0] : total;
    // Air before and after: all of `tail` after the last word (a pause is only cut when it is longer than both),
    // and `lead` before the first, never reaching into the word before.
    let start = Math.max(0, first[0] - Math.min(lead, Math.max(0, first[0] - prevEnd - tail)));
    let end = Math.min(total || Infinity, last[1] + Math.min(tail, Math.max(0.02, nextStart - last[1] - Math.min(lead, 0.01))));
    if (byEar) {
      const before = r.i0 ? beat(W[r.i0 - 1][2])[1] : 0.1, after = beat(last[2])[0];
      const a = edgeIn(env, first[0], r.i0 ? prevEnd + 0.02 : 0, before), b = edgeOut(env, last[1], Math.min(total || Infinity, nextStart - 0.02), after);
      if (a != null && b != null && b - a >= Math.min(minKeep, last[1] - first[0])) { start = a; end = b; }
    }
    const spoken = last[1] - first[0];
    if (end - start < minKeep && spoken < 0.15) continue;
    const prev = keeps[keeps.length - 1];
    if (prev && start - prev.end < 0.12 && prev.i1 === r.i0) { prev.end = r3(end); prev.i1 = r.i1; prev.text = W.slice(prev.i0, prev.i1).map((w) => w[2]).join(' '); continue; }
    keeps.push({ start: r3(start), end: r3(end), i0: r.i0, i1: r.i1, text: W.slice(r.i0, r.i1).map((w) => w[2]).join(' ') });
  }
  for (const k of keeps) { silence += Math.max(0, k.start - at); at = k.end; }
  if (total > at) silence += total - at;
  silence = Math.max(0, silence - retakeSeconds - dropped.filter((d) => d.why === 'filler').reduce((a, d) => a + (d.end - d.start), 0));
  return { keeps, removed: { silence: r3(silence), fillers, retakes, retakeSeconds: r3(retakeSeconds) }, dropped };
}

/**
 * The caption for footage playing from `inn` (source seconds) for `len` seconds at `speed`.
 * Resolves { text, words: [{ w, t, d }], at, len } in seconds from the start of the scene, or null when nothing is said.
 */
export function captionFor(words, inn, len, speed = 1) {
  const end = inn + len * speed;
  const list = [];
  const here = wordsIn(words, inn, end);
  // (6.0: when the transcript put a phrase's first word early, the cut found its real first sound later, by ear:
  // on paper the word ends just before the scene starts, though it is heard in it. Such a word, starting at most
  // 0.4 s before the cut and starting its phrase (0.25 s or more after the word before), is the scene's first word.)
  let lead = null;
  if (words && words.length) {
    let k = -1;
    for (let j = 0; j < words.length && words[j][0] < inn; j++) k = j;
    const w = k >= 0 ? words[k] : null;
    if (w && inn - w[0] <= 0.4 && (k === 0 || w[0] - words[k - 1][1] >= 0.25) && !FILLERS.has(norm(w[2]))) {
      if (here[0] === w) lead = w;
      else if (w[1] <= inn + 0.01 && (here.length === 0 || here[0][0] - w[1] < 0.4)) { lead = [inn, Math.min(end, inn + Math.max(0.06, Math.min(w[1] - w[0], here.length ? here[0][0] - inn - 0.01 : Infinity))), w[2]]; here.unshift(lead); }
    }
  }
  for (const w of here) {
    // A word counts when most of it is inside the scene.
    const a = Math.max(inn, w[0]), b = Math.min(end, w[1]);
    // (6.0: the cut sits 10-50 ms from the first real sound, found by ear; a transcript that puts a word's start
    // early would leave most of it outside the scene on paper. A word that runs 80 ms or more into the scene at its
    // start or its end is said in it.)
    const edge = w === lead || (w[0] < inn && w[1] - inn >= 0.08) || (w[1] > end && end - w[0] >= 0.08);
    if ((b - a < (w[1] - w[0]) * 0.5 && !edge) || FILLERS.has(norm(w[2]))) continue;
    const t = (a - inn) / speed;
    list.push({ w: w[2], t: r3(t), d: r3(Math.max(0.06, (b - a) / speed)) });
  }
  if (!list.length) return null;
  const at = Math.max(0, list[0].t - 0.04);
  const until = Math.min(len, list[list.length - 1].t + list[list.length - 1].d + 0.25);
  return { text: list.map((x) => x.w).join(' '), words: list.map((x) => ({ w: x.w, t: r3(x.t - at), d: x.d })), at: r3(at), len: r3(Math.max(0.3, until - at)) };
}

/**
 * The transcript as lines an AI can read and cut on: "12.4-15.9  So today I want to show you".
 * A long recording is shortened to fit `maxChars`: first by trimming the middle of each line, then by
 * sampling lines, so the timings stay exact for whatever is shown.
 */
export function transcriptLines(words, { from = 0, to = Infinity, maxChars = 9000 } = {}) {
  const us = utterances(wordsIn(words, from, to), { pause: 0.7 });
  const full = us.map((u) => ({ a: u.start, b: u.end, text: u.text }));
  const size = (list) => list.reduce((n, l) => n + l.text.length + 14, 0);
  let list = full;
  if (size(list) > maxChars) {
    list = full.map((l) => { const w = l.text.split(' '); return w.length > 14 ? { ...l, text: w.slice(0, 8).join(' ') + ' … ' + w.slice(-4).join(' ') } : l; });
  }
  let sampled = false;
  if (size(list) > maxChars) {
    const step = Math.ceil(size(list) / maxChars);
    list = list.filter((_, i) => i % step === 0);
    sampled = true;
  }
  return { lines: list.map((l) => `${l.a.toFixed(1)}-${l.b.toFixed(1)}  ${l.text}`), count: full.length, shortened: list !== full, sampled };
}

/** A short name for a scene from what is said in it. */
export function nameFrom(text, max = 5) {
  const w = String(text || '').replace(/["“”]/g, '').split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  const s = w.slice(0, max).join(' ').replace(/[,;:.!?…]+$/, '');
  return (w.length > max ? s + '…' : s).slice(0, 44);
}
