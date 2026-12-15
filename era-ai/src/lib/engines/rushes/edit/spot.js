// One moment of a video. Click any second and this file says what is there (the words around it, what is on
// each track), what is wrong there, and applies a change that touches only that stretch. It is all arithmetic
// on the edit: an AI, when one is asked, answers with small additions that this file puts in place.
import { wordsIn, norm, FILLERS } from './transcript.js';
import { paceFor } from './styles.js';
import { findPhrase } from './sync.js';
import { phraseStarts } from './motion.js';
import { pictureWords, isWant, cleanQuery, MIN_BROLL } from './broll.js';
import { graphicOf, transitionOf, clearFaces } from './pass.js';
import { cutRange } from './ops.js';
import { sfxInfo, soundNamed } from '../audio/synth.js';
import { isEmptyGraphic } from './text.js';
import { CALM } from './calm.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hashOf = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const QUIET = new Set(['caption', 'progress', 'scrim', 'backdrop']);
const ENDS = /[.!?…。！？]["')\]]?$/;
/** Seconds either side of the moment that are looked at, and that a change may touch. */
export const SPOT_REACH = 5;
/** Findings of the frame checks that belong to one moment (the rest are about the whole video). */
const LOCAL = new Set(['text-over-face', 'face-cropped', 'text-clipped', 'text-truncated', 'safe-zone', 'text-small', 'too-brief', 'low-contrast', 'frozen', 'flashing', 'broll-short', 'caption-mismatch', 'dead-air', 'look-flag']);

const startsOf = (tl) => { const out = []; let t = 0; for (const s of tl.scenes) { out.push(t); t += s.len; } out.push(t); return out; };
const short = (s, n = 34) => { const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const textOf = (g) => { const p = g.props || {}; return short(p.text || p.title || p.name || p.label || (p.value != null && p.value !== '' ? `${p.prefix || ''}${p.value}${p.suffix || ''}` : '') || (Array.isArray(p.items) ? p.items.join(', ') : '') || ''); };
const mediaMap = (ctx) => new Map(((ctx && ctx.media) || []).map((m) => [m.id, m]));
const heard = (a, m) => !!a && !a.mute && !!m && m.kind !== 'image' && ((Array.isArray(m.words) && m.words.length > 0) || (Array.isArray(m.speech) && m.speech.length > 0));
/** The first word that ends after `t` (words are in order of time). */
function wordFrom(W, t) { let lo = 0, hi = W.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (W[mid][1] > t) hi = mid; else lo = mid + 1; } return lo; }

// ---- what is wrong, anywhere in the video --------------------------------------------------------------------

/** Stretches of footage where the picture does not change for much longer than the video's pace: [[from, to, pace]]. */
function staticRuns(tl, st) {
  const [, paceMax] = tl.pace || paceFor(tl.style, tl.width, tl.height);
  const total = st[st.length - 1];
  const marks = [0, total];
  const cover = [];
  tl.scenes.forEach((s, i) => {
    marks.push(st[i]);
    for (const b of s.b || []) if (b.media) { marks.push(st[i] + b.at); if ((b.layout || 'full') === 'full') { marks.push(Math.min(total, st[i] + b.at + b.len)); cover.push([st[i] + b.at, st[i] + b.at + b.len]); } }
    // A zoom is two changes: the push in, and the pull back when it ends.
    for (const z of (s.a && s.a.zooms) || []) { marks.push(st[i] + z.at); marks.push(Math.min(st[i + 1], st[i] + z.at + z.len)); }
    for (const g of s.g || []) if (!QUIET.has(g.kind)) marks.push(st[i] + (g.at || 0));
  });
  marks.sort((x, y) => x - y);
  const out = [];
  let si = 0;
  for (let k = 0; k + 1 < marks.length; k++) {
    const lo = marks[k], hi = marks[k + 1];
    // 5.0.1: with the zoom rule (edit/calm.js) a picture that holds for ten seconds is how a calm cut looks, not
    // a fault. It is said only where nothing at all changes for longer than a whole stretch of the zoom grid.
    if (hi - lo <= Math.max(paceMax * 1.3, CALM.grid)) continue;
    const mid = (lo + hi) / 2;
    while (si + 1 < tl.scenes.length && st[si + 1] <= mid) si++;
    const s = tl.scenes[si];
    // A photograph or a graphics-only scene is meant to hold; so is a shot the person told Rushes to leave still.
    if (!s || !s.a || cover.some((c) => mid >= c[0] && mid < c[1])) continue;
    const src = s.a.in + (mid - st[si]) * (s.a.speed || 1);
    if ((s.a.calm || []).some((c) => Array.isArray(c) && src >= c[0] && src <= c[1])) continue;
    out.push([r2(lo), r2(hi), paceMax]);
  }
  return out;
}

/**
 * Where a scene starts or stops inside a sentence that no other scene carries on. A scene the person cut by
 * hand is their choice and is left alone. Returns { head?: { to, words }, tail?: { to, words, seconds } } or null;
 * "to" is where the footage would have to start or end (seconds in the file) to take the whole sentence.
 */
function brokenEdges(tl, s, media) {
  const a = s.a, m = a && media.get(a.media);
  if (!a || a.mute || a.keep || !m || !Array.isArray(m.words) || !m.words.length) return null;
  const W = m.words, sp = a.speed || 1, end = a.in + s.len * sp;
  let fi = -1, li = -1;
  for (let i = wordFrom(W, a.in - 0.01); i < W.length && W[i][0] <= end; i++) { const mid = (W[i][0] + W[i][1]) / 2; if (mid >= a.in && mid <= end) { if (fi < 0) fi = i; li = i; } }
  if (fi < 0) return null;
  const used = (t) => tl.scenes.some((x) => x !== s && x.a && x.a.media === a.media && t >= x.a.in - 0.02 && t <= x.a.in + x.len * (x.a.speed || 1) + 0.02);
  const filler = (w) => FILLERS.has(norm(w[2])) || !norm(w[2]);
  const mid = (w) => (w[0] + w[1]) / 2;
  const out = {};
  // The end: the sentence carries on after the last word of the scene, and nothing shows the rest of it.
  if (!ENDS.test(W[li][2])) {
    let j = li + 1;
    while (j < W.length && j - li <= 40 && W[j][0] - W[j - 1][1] < 0.7) { j++; if (ENDS.test(W[j - 1][2])) break; }
    const rest = W.slice(li + 1, j).filter((w) => !filler(w));
    if (rest.length && !used(mid(rest[0]))) out.tail = { to: r3(Math.min(m.duration > 0 ? m.duration : Infinity, W[j - 1][1] + 0.1)), words: rest.length, seconds: r2(W[j - 1][1] - W[li][1]), text: short(rest.map((w) => w[2]).join(' '), 60) };
  }
  // The start: only a slip of a word or three. (More than that is usually a take that was started again and dropped.)
  if (fi > 0 && !ENDS.test(W[fi - 1][2]) && W[fi][0] - W[fi - 1][1] < 0.7) {
    let j = fi - 1;
    while (j > 0 && fi - j < 6 && !ENDS.test(W[j - 1][2]) && W[j][0] - W[j - 1][1] < 0.7) j--;
    const back = W.slice(j, fi), rest = back.filter((w) => !filler(w));
    const again = rest.length > 0 && rest.every((w, k) => W[fi + k] && norm(w[2]) === norm(W[fi + k][2]));
    if (rest.length && rest.length <= 3 && W[fi][0] - rest[0][0] <= 1.2 && !again && !used(mid(rest[rest.length - 1]))) out.head = { to: r3(Math.max(0, rest[0][0] - 0.06)), words: rest.length, text: short(rest.map((w) => w[2]).join(' '), 60) };
  }
  return out.head || out.tail ? out : null;
}

/** A moment is bare when someone talks there with nothing over them for five seconds either side of it. */
const isBare = (run, at, total) => at >= run[0] && at <= run[1] && (at - run[0] >= SPOT_REACH - 0.01 || run[0] <= 0.01) && (run[1] - at >= SPOT_REACH - 0.01 || run[1] >= total - 0.01);

/** Stretches of ten seconds or more where someone talks with nothing over them: no B-roll, no graphic. [[from, to]] */
function bareRuns(tl, st, media) {
  const talk = [], busy = [];
  tl.scenes.forEach((s, i) => {
    const m = s.a && media.get(s.a.media);
    if (heard(s.a, m) && m.kind === 'video') { const last = talk[talk.length - 1]; if (last && Math.abs(last[1] - st[i]) < 0.01) last[1] = st[i + 1]; else talk.push([st[i], st[i + 1]]); }
    for (const b of s.b || []) busy.push([st[i] + b.at, st[i] + b.at + b.len]);
    for (const g of s.g || []) if (!QUIET.has(g.kind)) busy.push([st[i] + (g.at || 0), st[i] + (g.at || 0) + (g.len == null ? s.len - (g.at || 0) : g.len)]);
  });
  busy.sort((x, y) => x[0] - y[0]);
  const out = [];
  let k = 0;
  for (const [from, to] of talk) {
    let at = from;
    while (k < busy.length && busy[k][1] <= from) k++;
    for (let q = k; q < busy.length && busy[q][0] < to; q++) {
      if (busy[q][0] - at >= 10) out.push([r2(at), r2(busy[q][0])]);
      at = Math.max(at, busy[q][1]);
    }
    if (to - at >= 10) out.push([r2(at), r2(to)]);
  }
  return out;
}

/**
 * Every place in the video with something to look at, for the small markers on the ruler:
 * [{ t, code, title }] in order of time. Arithmetic only, so it is run on every change.
 */
export function scanSpots(tl, ctx = {}) {
  if (!tl || !Array.isArray(tl.scenes) || !tl.scenes.length) return [];
  const media = mediaMap(ctx);
  const st = startsOf(tl);
  const out = [];
  for (const [lo, hi, pace] of staticRuns(tl, st)) out.push({ t: r2(Math.min(hi - 0.2, lo + pace)), code: 'static', title: `Nothing changes for ${(hi - lo).toFixed(1)} seconds` });
  tl.scenes.forEach((s, i) => {
    const e = brokenEdges(tl, s, media);
    if (e && e.head) out.push({ t: r2(st[i] + 0.05), code: 'mid-sentence', title: 'A scene starts inside a sentence' });
    if (e && e.tail) out.push({ t: r2(Math.max(st[i], st[i + 1] - 0.15)), code: 'mid-sentence', title: 'A sentence is cut off' });
    for (const b of s.b || []) if (isWant(b)) out.push({ t: r2(st[i] + b.at + 0.05), code: 'slot', title: b.miss ? `No B-roll was found for "${b.find}"` : `B-roll wanted: "${b.find}"` });
  });
  // One marker for every ten seconds of it, each on a moment that has nothing within five seconds either side.
  for (const [from, to] of bareRuns(tl, st, media)) for (let t = from + SPOT_REACH; t <= to - SPOT_REACH + 0.01; t += 2 * SPOT_REACH) out.push({ t: r2(t), code: 'bare', title: `Talking with nothing over it for ${(to - from).toFixed(0)} seconds` });
  return out.sort((x, y) => x.t - y.t).slice(0, 400);
}

// ---- one moment --------------------------------------------------------------------------------------------

/**
 * Everything about second `t` of a timeline.
 *   ctx: { media: [records, with words where transcribed], issues: the checks' findings (each with a frame) }
 * Returns {
 *   t, from, to (the stretch that is looked at and may change), total,
 *   scene: { index, id, name, start, at, len }, clip: { name, key, at } the footage under the moment,
 *   lines: [{ t, text, now }]  what is said around it, a phrase per line, in seconds of the video,
 *   word: the word being said at t, or '',  words: [[start, end, word]] in seconds of the video,
 *   items: [{ ref, id, type: graphic|broll|slot|sfx|zoom, label, from, to, scene }]  what is on screen or heard,
 *   cuts: [seconds] where a new scene starts inside the stretch,
 *   flags: [{ code, title, detail, fix?: { op, label, ... } }]
 * }
 */
export function spotAt(tl, t, ctx = {}) {
  const media = mediaMap(ctx);
  const fps = tl.fps || 30;
  const st = startsOf(tl);
  const total = st[st.length - 1];
  const at = clamp(Number(t) || 0, 0, Math.max(0, total - 0.001));
  const from = Math.max(0, at - SPOT_REACH), to = Math.min(total, at + SPOT_REACH);
  let si = 0;
  while (si + 1 < tl.scenes.length && st[si + 1] <= at + 1e-6) si++;
  const sc = tl.scenes[si];
  const out = { t: r3(at), from: r3(from), to: r3(to), total: r3(total), scene: sc ? { index: si, id: sc.id, name: sc.name, start: r3(st[si]), at: r3(at - st[si]), len: sc.len } : null, clip: null, lines: [], word: '', words: [], items: [], cuts: [], flags: [] };
  if (!sc) return out;
  if (sc.a) { const m = media.get(sc.a.media); out.clip = { name: m ? m.name : 'a missing file', key: m ? m.key : '', at: r2(sc.a.in + (at - st[si]) * (sc.a.speed || 1)), kind: m ? m.kind : '', what: m && m.log && m.log.what ? String(m.log.what) : '' }; }

  // ---- what is said: every word of the stretch, on the clock of the video ---------------------------------
  const said = [];
  tl.scenes.forEach((s, i) => {
    if (st[i + 1] <= from || st[i] >= to) return;
    if (i > 0 && st[i] > from + 0.01 && st[i] < to - 0.01) out.cuts.push(r2(st[i]));
    const a = s.a, m = a && media.get(a.media);
    if (!a || a.mute || !m || !Array.isArray(m.words) || !m.words.length) return;
    const sp = a.speed || 1;
    const lo = Math.max(st[i], from), hi = Math.min(st[i + 1], to);
    for (const w of wordsIn(m.words, a.in + (lo - st[i]) * sp, a.in + (hi - st[i]) * sp)) {
      if (w[0] < a.in - 0.02 || w[0] >= a.in + s.len * sp) continue;
      said.push({ w: w[2], t: st[i] + (w[0] - a.in) / sp, e: Math.min(st[i + 1], st[i] + (w[1] - a.in) / sp), scene: i });
    }
  });
  let cur = null;
  for (let i = 0; i < said.length; i++) {
    const w = said[i], prev = said[i - 1];
    const fresh = !prev || prev.scene !== w.scene || w.t - prev.e > 0.45 || ENDS.test(prev.w) || (cur && cur.n >= 12);
    if (fresh) { cur = { t: r2(w.t), text: w.w, now: false, n: 1 }; out.lines.push(cur); } else { cur.text += ' ' + w.w; cur.n++; }
    if (at >= w.t - 0.02 && at < w.e + 0.12) out.word = w.w;
    out.words.push([r3(w.t), r3(w.e), w.w]);
  }
  for (let i = 0; i < out.lines.length; i++) { const l = out.lines[i], nx = out.lines[i + 1]; if (at >= l.t - 0.05 && (!nx || at < nx.t - 0.05)) l.now = true; }
  if (out.lines.length && !out.lines.some((l) => l.now)) out.lines[0].now = true;
  for (const l of out.lines) delete l.n;

  // ---- what is on screen and heard in the stretch -------------------------------------------------------------
  const count = { g: 0, b: 0, x: 0, z: 0 };
  tl.scenes.forEach((s, i) => {
    if (st[i + 1] <= from || st[i] >= to) return;
    for (const b of s.b || []) {
      const a0 = st[i] + b.at, a1 = a0 + b.len;
      if (a1 <= from || a0 >= to) continue;
      const m = media.get(b.media);
      if (isWant(b)) out.items.push({ ref: 'b' + ++count.b, id: b.id, type: 'slot', label: `B-roll wanted: "${b.find}"${b.miss ? ' (nothing found yet)' : ''}`, from: r2(a0), to: r2(a1), scene: i, find: b.find, miss: !!b.miss });
      else out.items.push({ ref: 'b' + ++count.b, id: b.id, type: 'broll', label: `B-roll: ${m ? `"${short(m.name, 30)}"` : 'a missing file'}`, from: r2(a0), to: r2(a1), scene: i });
    }
    for (const g of s.g || []) {
      const a0 = st[i] + (g.at || 0), a1 = a0 + (g.len == null ? s.len - (g.at || 0) : g.len);
      if (a1 <= from || a0 >= to || (g.kind === 'caption' && g.auto) || g.kind === 'backdrop' || g.kind === 'progress') continue;
      out.items.push({ ref: 'g' + ++count.g, id: g.id, type: 'graphic', kind: g.kind, label: `${g.kind}${textOf(g) ? ` "${textOf(g)}"` : ''}${g.auto ? ' (placed by Rushes)' : ''}`, from: r2(a0), to: r2(a1), scene: i, empty: isEmptyGraphic(g.kind, g.props) });
    }
    for (const x of s.sfx || []) {
      const a0 = st[i] + x.at;
      if (a0 < from || a0 >= to) continue;
      const d = sfxInfo(x.s);
      out.items.push({ ref: 'x' + ++count.x, id: x.id, type: 'sfx', label: `sound: ${d ? d.name.toLowerCase() : x.s}${x.auto ? ' (placed by Rushes)' : ''}`, from: r2(a0), to: r2(a0), scene: i });
    }
    for (const z of (s.a && s.a.zooms) || []) {
      const a0 = st[i] + z.at, a1 = a0 + z.len;
      if (a1 <= from || a0 >= to) continue;
      out.items.push({ ref: 'z' + ++count.z, id: `${s.id}:z:${z.at}`, type: 'zoom', label: `zoom to ${z.scale}${z.auto ? ' (placed by Rushes)' : ''}`, from: r2(a0), to: r2(a1), scene: i, auto: !!z.auto });
    }
  });
  out.items.sort((x, y) => x.from - y.from || (x.ref < y.ref ? -1 : 1));

  // ---- what is wrong here -----------------------------------------------------------------------------------
  const flag = (code, title, detail, fix) => { if (!out.flags.some((f) => f.code === code)) out.flags.push({ code, title, detail, ...(fix ? { fix } : {}) }); };
  // 1. A static shot.
  // (A moment a few frames before the next change is not one where nothing changes.)
  const run = staticRuns(tl, st).find(([lo, hi]) => at >= lo && at <= hi - 0.25);
  if (run) flag('static', `Nothing changes for ${(run[1] - run[0]).toFixed(1)} seconds`, `The picture holds from ${run[0].toFixed(1)} s to ${run[1].toFixed(1)} s with no cut, picture, graphic or zoom. A slow zoom or a picture here would give it some movement.`, { op: 'punch', label: 'Add a slow zoom' });
  // 2. An awkward cut: a scene that starts or stops inside a sentence, or flashes by.
  tl.scenes.forEach((s, i) => {
    if (st[i + 1] < from - 0.01 || st[i] > to + 0.01) return;
    const e = brokenEdges(tl, s, media);
    const headIn = e && e.head && st[i] >= from - 0.01, tailIn = e && e.tail && st[i + 1] <= to + 0.01;
    if (headIn || tailIn) {
      const fixable = (headIn ? true : false) || (tailIn && e.tail.seconds <= 8);
      const extra = tailIn ? ` The rest of it is "${e.tail.text}".` : ` It starts after "${e.head.text}".`;
      flag('mid-sentence', tailIn ? 'A sentence is cut off' : 'A scene starts inside a sentence', `"${s.name}" ${headIn && tailIn ? 'starts and ends' : headIn ? 'starts' : 'ends'} inside a sentence (${(tailIn ? st[i + 1] : st[i]).toFixed(1)} s).${extra}`, fixable ? { op: 'finish', label: tailIn && e.tail.seconds > 1.5 ? `Finish the sentence (+${e.tail.seconds.toFixed(1)} s)` : 'Finish the sentence', scene: s.id } : null);
    }
    if (s.len < 0.55 && tl.scenes.length > 1 && st[i + 1] > from && st[i] < to) flag('flicker', 'A scene flashes by', `"${s.name}" is on screen for ${s.len.toFixed(2)} seconds (at ${st[i].toFixed(1)} s): too short to see.`);
  });
  // 3. What the frame checks found near here: words on a face, a head cut off, text that cannot be read.
  for (const is of ctx.issues || []) {
    if (!is || is.severity === 'note' || typeof is.frame !== 'number' || !LOCAL.has(is.code)) continue;
    const ti = is.frame / fps;
    if (ti < from || ti > to) continue;
    flag(is.code, is.title, is.detail, is.code === 'text-over-face' && is.clip && Array.isArray(is.face) ? { op: 'off-face', label: 'Move it off the face' } : null);
  }
  // 4. B-roll that is wanted and not there; talking with nothing over it.
  const slot = out.items.find((x) => x.type === 'slot');
  if (slot) flag('slot', slot.miss ? `No B-roll was found for "${slot.find}"` : `B-roll is wanted here: "${slot.find}"`, slot.miss ? 'Nothing suitable came back from the stock libraries. Try again, change the words in the slot, or search yourself.' : 'The slot is on V2 and has not been fetched yet.', { op: 'fill', label: slot.miss ? 'Look again' : 'Find it', id: slot.id });
  else {
    const bare = bareRuns(tl, st, media).find((run) => isBare(run, at, total));
    if (bare) flag('bare', 'Talking with nothing over it', `From ${bare[0].toFixed(0)} s to ${bare[1].toFixed(0)} s there is no B-roll and no graphic: only the speaker.`, out.words.length ? { op: 'broll', label: 'Find B-roll here' } : null);
  }
  for (const it of out.items) if (it.empty) flag('graphic-empty', 'A graphic has no words', `The ${it.kind} at ${it.from.toFixed(1)} s has nothing written in it, so it is not shown.`);
  return out;
}

/** The moment as an AI reads it: the words with their times, and what is on screen. */
export function spotText(spot) {
  const lines = spot.lines.map((l) => `${l.now ? '>' : ' '} ${l.t.toFixed(1)}  ${l.text}`);
  const items = spot.items.map((it) => `${it.ref}  ${it.label}  ${it.type === 'sfx' ? `at ${it.from.toFixed(1)}` : `${it.from.toFixed(1)} to ${it.to.toFixed(1)}`}`);
  for (const c of spot.cuts) items.push(`a cut at ${c.toFixed(1)} (a new scene starts)`);
  return { said: lines.length ? lines.join('\n') : '(nothing is said in this stretch, or it has not been transcribed)', screen: items.length ? items.join('\n') : '(only the footage: no B-roll, no graphics, no sound effects)' };
}

/** Where a time of the video falls: { scene, index, start, at }. */
function sceneOf(tl, t) {
  const st = startsOf(tl);
  let i = 0;
  while (i + 1 < tl.scenes.length && st[i + 1] <= t + 1e-6) i++;
  return { scene: tl.scenes[i], index: i, start: st[i], at: clamp(t - st[i], 0, tl.scenes[i].len) };
}

/**
 * Put an answer for one moment into the edit. Only the stretch of the spot can change: something placed outside
 * it is put at the moment itself, and ids that are not in the stretch are ignored.
 *   patch: { add: [{ type: graphic|broll|sfx|zoom|transition, on?, at?, len?, ... }], remove: [ids], change: [{ id, ... }], cut: [{ on } | { from, to }] }
 * Returns { timeline, done: [what was done, in words], notes: [what was refused, in words], slots: [ids of B-roll
 * to fetch], cut: seconds taken out }. Run the editor's pass on the result.
 */
export function applySpot(input, spot, patch, ctx = {}) {
  let tl = JSON.parse(JSON.stringify(input));
  const byKey = new Map();
  for (const m of ctx.media || []) if (m.key) byKey.set(String(m.key).toUpperCase(), m);
  const done = [], notes = [], slots = [];
  const byRef = new Map(spot.items.map((it) => [it.ref, it]));
  const p = patch && typeof patch === 'object' ? patch : {};
  const num = (v, d) => (v !== '' && v != null && isFinite(Number(v)) ? Number(v) : d);
  const list = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : typeof v === 'string' && v ? [v] : []);
  const W = spot.words || [];
  const plain = (label) => label.replace(/ \(placed by Rushes\)/, '').replace(/ \(nothing found yet\)/, '');

  /** When something starts: on its words when it names them, else where it says, else the moment itself. */
  const when = (item) => {
    const phrase = typeof item.on === 'string' ? item.on.trim() : '';
    if (phrase) {
      const hit = findPhrase(W, phrase, { near: spot.t });
      if (hit) return { t: hit.t0, sync: true, hit };
      notes.push(`"${short(phrase, 40)}" is not said in these ten seconds, so that went where you clicked.`);
    }
    const t = num(item.at, null);
    if (t != null && t >= spot.from - 0.01 && t <= spot.to + 0.01) return { t: clamp(t, spot.from, Math.max(spot.from, spot.to - 0.2)), sync: false };
    if (t != null && !phrase) notes.push(`Something was meant for ${t.toFixed(1)} s, outside this moment: it went where you clicked.`);
    return { t: spot.t, sync: false };
  };

  for (const ref of list(p.remove)) {
    const it = byRef.get(String(typeof ref === 'object' ? ref.id ?? ref.ref : ref));
    if (!it) { notes.push(`"${short(typeof ref === 'object' ? JSON.stringify(ref) : ref, 20)}" is not something in this stretch.`); continue; }
    const s = tl.scenes[it.scene];
    if (it.type === 'zoom') {
      const zat = Number(it.id.split(':z:')[1]);
      const z = (s.a.zooms || []).find((x) => x.at === zat);
      if (!z) continue;
      s.a.zooms = s.a.zooms.filter((x) => x !== z);
      // One that Rushes placed would come straight back: remember that this stretch of the footage stays still.
      if (z.auto) { const sp = s.a.speed || 1; s.a.calm = [...(s.a.calm || []), [r3(s.a.in + z.at * sp - 0.3), r3(s.a.in + (z.at + z.len) * sp + 0.3)]].slice(-40); }
    } else for (const key of ['b', 'g', 'sfx']) {
      const k = (s[key] || []).findIndex((x) => x.id === it.id);
      if (k < 0) continue;
      const gone = s[key][k];
      if (gone.auto) tl.noAuto = [...(tl.noAuto || []), gone.id].slice(-400);
      if (gone.kind === 'caption' && gone.auto) s.capOff = true;
      s[key].splice(k, 1);
    }
    done.push(`removed the ${plain(it.label)}`);
  }

  for (const ch of list(p.change)) {
    if (!ch || typeof ch !== 'object') continue;
    const it = byRef.get(String(ch.id ?? ch.ref));
    if (!it || it.type === 'zoom') { notes.push(it ? 'A zoom cannot be changed: remove it and add another.' : `"${short(ch.id ?? ch.ref ?? '?', 20)}" is not something in this stretch.`); continue; }
    const s = tl.scenes[it.scene];
    const key = it.type === 'graphic' ? 'g' : it.type === 'sfx' ? 'sfx' : 'b';
    const item = (s[key] || []).find((x) => x.id === it.id);
    if (!item) continue;
    const { id: _i, ref: _r, on, at, len, type: _t, kind: _k, ...rest } = ch;
    if (on || at != null) { const w = when({ on, at }); const so = sceneOf(tl, w.t); if (so.scene === s) { item.at = r3(Math.min(so.at, Math.max(0, s.len - 0.2))); if (w.sync) item.sync = true; else delete item.sync; } else notes.push('Something can only be moved inside its own scene here: drag it on the timeline to move it further.'); }
    if (len != null && key !== 'sfx') item.len = r3(clamp(num(len, 2), 0.3, 60));
    if (key === 'g' && Object.keys(rest).length) { const g2 = graphicOf({ kind: item.kind, ...(item.props || {}), ...rest }, notes); if (g2) item.props = g2.props; }
    if (key === 'b') {
      if (typeof rest.find === 'string' && cleanQuery(rest.find)) { item.find = cleanQuery(rest.find); delete item.media; delete item.miss; delete item.why; slots.push(item.id); }
      if (['full', 'pip', 'card', 'glass', 'blurfill', 'split-top', 'split-bottom', 'split-left', 'split-right', 'react', 'print', 'panel', 'screen', 'logo', 'logo-corner', 'logo-card', 'logo-end'].includes(rest.layout)) item.layout = rest.layout;
      if (rest.t !== undefined) { const tr = transitionOf(rest.t); if (tr) item.tIn = tr; else delete item.tIn; }
    }
    if (key === 'sfx') { const sid = soundNamed(rest.s || rest.sound || '', { loose: true }); if (sid) { item.s = sid; delete item.lv; delete item.v; } if (rest.gain != null) item.gain = clamp(num(rest.gain, 0), -24, 12); }
    // Changed at the person's request, so it is theirs now: the automatic passes leave it alone.
    delete item.auto; if (item.by === 'motion' || item.by === 'auto') delete item.by;
    done.push(`changed the ${plain(it.label)}`);
  }

  let k = 0;
  for (const add of list(p.add).slice(0, 8)) {
    if (!add || typeof add !== 'object') continue;
    const type = String(add.type || (add.kind ? 'graphic' : add.find || add.clip ? 'broll' : add.s || add.sound ? 'sfx' : add.scale ? 'zoom' : add.t ? 'transition' : '')).toLowerCase().replace(/[_ ]/g, '-');
    const w = when(add);
    const so = sceneOf(tl, w.t);
    const s = so.scene;
    const id = (prefix) => prefix + hashOf(`${s.id}:${Math.round(so.at * 100)}:${k++}:${JSON.stringify(add)}`).toString(36) + (done.length + notes.length).toString(36);
    if (type === 'graphic' || type === 'g') {
      const { type: _t, on: _o, at: _a, ...raw } = add;
      // Kinetic words with nothing typed show the words they were put on.
      if (String(raw.kind).toLowerCase() === 'kinetic' && w.hit && !['text', 'phrase', 'line', 'content', 'title'].some((f) => typeof raw[f] === 'string' && raw[f].trim())) raw.text = W.slice(w.hit.i0, w.hit.i1).map((x) => x[2]).join(' ').replace(/[.,;:!?…]+$/, '');
      const made = graphicOf(raw, notes);
      if (!made) continue;
      const { by: _b, ...g } = made;
      let len = g.len != null ? g.len : g.kind === 'list' ? 5 : g.kind === 'chart' ? 4 : 2.6;
      // Kinetic words land as each is said, and the points of a list arrive as each is said, when the words are there.
      if (g.kind === 'kinetic' && w.hit && !Array.isArray(g.props.words)) {
        const ws = W.slice(w.hit.i0, w.hit.i1);
        const typed = String(g.props.text || '').split(/\s+/).filter(Boolean);
        if (ws.length > 1 && (!typed.length || typed.length === ws.length)) {
          g.props.words = ws.map((x) => ({ w: String(x[2]).replace(/[.,;:!?…]+$/, ''), t: Math.max(0, r3(x[0] - w.t)) }));
          if (!typed.length) g.props.text = g.props.words.map((x) => x.w).join(' ');
          len = Math.max(len, r3(w.hit.t1 - w.hit.t0 + 1.1));
        }
      }
      if (g.kind === 'list' && w.hit && Array.isArray(g.props.items) && !Array.isArray(g.props.times)) {
        let after = w.hit.t0;
        const times = g.props.items.slice(0, 6).map((it) => { const h2 = findPhrase(W, String(it).split(/\s+/).slice(0, 4).join(' '), { from: after - 0.05, min: 0.5 }); if (!h2) return null; after = h2.t0 + 0.2; return Math.max(0, r3(h2.t0 - w.t)); });
        if (times.some((x) => x != null)) { g.props.times = times; len = Math.max(len, r3(Math.max(...times.filter((x) => x != null)) + 2.4)); }
      }
      s.g.push({ ...g, id: id('g'), at: r3(Math.min(so.at, Math.max(0, s.len - 0.3))), len: r3(clamp(len, 0.4, 30)), ...(w.sync ? { sync: true } : {}) });
      done.push(`added a ${g.kind}${textOf(g) ? ` "${textOf(g)}"` : ''} at ${w.t.toFixed(1)} s`);
    } else if (type === 'broll' || type === 'b-roll' || type === 'b') {
      const own = add.clip != null && add.clip !== '' ? byKey.get(String(add.clip).toUpperCase()) : null;
      const q = own ? '' : cleanQuery(add.find ?? add.search ?? add.query ?? '');
      if (!own && !q) { notes.push(add.clip != null ? `There is no clip "${short(add.clip, 12)}".` : 'A B-roll shot was asked for without saying what it should show.'); continue; }
      if (own && own.kind === 'audio') { notes.push(`Clip ${add.clip} is a sound file, not a picture.`); continue; }
      const at = r3(Math.min(so.at, Math.max(0, s.len - 0.5)));
      const len = r3(clamp(num(add.len, MIN_BROLL + 1), MIN_BROLL, 12));
      // It takes the place of whatever B-roll was there.
      s.b = (s.b || []).filter((b) => !(b.at < at + len - 0.05 && b.at + b.len > at + 0.05 && (b.layout || 'full') === 'full' && ['full', undefined, ''].includes(add.layout)));
      const bid = id('b');
      const tr = transitionOf(add.t ?? add.tIn);
      s.b.push({ id: bid, ...(own ? { media: own.id } : { find: q, ...(add.want === 'image' || add.want === 'video' ? { want: add.want } : {}) }), at, len, in: Math.max(0, r3(num(add.in, 0))), speed: 1, fit: 'cover', motion: 'push', layout: ['full', 'pip', 'card', 'split-top', 'split-bottom'].includes(add.layout) ? add.layout : 'full', ...(tr ? { tIn: tr } : {}), tOut: { type: 'fade', dur: 0.2 }, ...(w.sync ? { sync: true } : {}) });
      s.b.sort((x, y) => x.at - y.at);
      if (!own) slots.push(bid);
      done.push(own ? `laid "${short(own.name, 28)}" over ${w.t.toFixed(1)} s` : `asked for B-roll of "${q}" at ${w.t.toFixed(1)} s`);
    } else if (type === 'sfx' || type === 'sound' || type === 'x') {
      // The sound is named in plain words (no request carries the whole list); the nearest one is found here.
      const said = String(add.s || add.sound || add.id || '');
      const sid = soundNamed(said, { loose: true });
      if (!sid) { notes.push(`There is no sound effect called "${short(said, 20)}".`); continue; }
      // Asked for by the person at this moment, so it is theirs: it stays where it is and nothing is placed over it.
      s.sfx.push({ id: id('x'), s: sid, at: r3(so.at), gain: clamp(num(add.gain, 0), -24, 12), ...(w.sync ? { sync: true } : {}) });
      s.sfx.sort((x, y) => x.at - y.at);
      done.push(`put a ${sfxInfo(sid).name.toLowerCase()} at ${w.t.toFixed(1)} s`);
    } else if (type === 'zoom' || type === 'punch-in' || type === 'punch' || type === 'z') {
      if (!s.a) { notes.push('There is no footage here to zoom.'); continue; }
      const len = r3(clamp(num(add.len, 2.2), 0.4, Math.max(0.4, s.len - so.at)));
      const scale = r2(clamp(num(add.scale, 1.12), 1.02, 2.5));
      s.a.zooms = (s.a.zooms || []).filter((z) => !(z.at < so.at + len && z.at + z.len > so.at)).concat({ at: r3(so.at), len, scale, ...(add.x != null ? { x: clamp(num(add.x, 0.5), 0, 1) } : {}), ...(add.y != null ? { y: clamp(num(add.y, 0.5), 0, 1) } : {}), ...(add.ease === 'drift' ? { ease: 'drift' } : {}) }).sort((x, y) => x.at - y.at);
      done.push(`added a zoom to ${scale} at ${w.t.toFixed(1)} s`);
    } else if (type === 'shake') {
      // 5.0.1: an impact shake asked for at a moment. The one micro-shake there is (edit/calm.js), and it is the
      // person's own (`by: 'order'`), so the pass never takes it out.
      if (!s.a) { notes.push('There is no footage here to shake.'); continue; }
      s.a.shakes = [...(s.a.shakes || []).filter((k) => Math.abs((k.at || 0) - so.at) > 0.2), { at: r3(so.at), px: CALM.shakePx, by: 'order' }].sort((x, y) => x.at - y.at);
      done.push(`added a small impact shake at ${w.t.toFixed(1)} s`);
    } else if (type === 'transition' || type === 't') {
      // On the cut nearest to where it was asked for.
      const st = startsOf(tl);
      let best = -1;
      for (let i = 1; i < tl.scenes.length; i++) if (st[i] >= spot.from - 0.01 && st[i] <= spot.to + 0.01 && tl.scenes[i].a && (best < 0 || Math.abs(st[i] - w.t) < Math.abs(st[best] - w.t))) best = i;
      if (best < 0) { notes.push('There is no cut in these ten seconds to put a transition on.'); continue; }
      const tr = transitionOf(add.t ?? add.name ?? add.kind);
      if (tr) tl.scenes[best].a.tIn = tr; else delete tl.scenes[best].a.tIn;
      done.push(tr ? `set a ${tr.type} into "${short(tl.scenes[best].name, 24)}" at ${st[best].toFixed(1)} s` : `made the cut at ${st[best].toFixed(1)} s a plain cut`);
    } else notes.push(`"${short(add.type || JSON.stringify(add), 30)}" is not something that can be added.`);
  }

  // Taking words out comes last (it moves everything after it), from the end backwards.
  const cuts = [];
  for (const c of list(p.cut).slice(0, 4)) {
    if (!c || typeof c !== 'object') continue;
    let a = null, b = null;
    if (typeof c.on === 'string' && c.on.trim()) {
      const hit = findPhrase(W, c.on, { near: spot.t, min: 0.8 });
      if (!hit) { notes.push(`"${short(c.on, 40)}" is not said in these ten seconds, so nothing was cut.`); continue; }
      const nx = W[hit.i1], pv = W[hit.i0 - 1];
      a = pv && hit.t0 - pv[1] < 0.5 ? Math.max(pv[1] + 0.02, hit.t0 - 0.05) : hit.t0 - 0.05;
      b = nx && nx[0] - hit.t1 < 0.8 ? nx[0] - 0.04 : hit.t1 + 0.06;
    } else if (num(c.from, null) != null && num(c.to, null) != null) { a = Math.min(Number(c.from), Number(c.to)); b = Math.max(Number(c.from), Number(c.to)); }
    else continue;
    a = clamp(a, spot.from, spot.to); b = clamp(b, spot.from, spot.to);
    if (b - a < 0.08) { notes.push('A cut that was asked for is outside this moment or too short to make.'); continue; }
    cuts.push([a, b]);
  }
  cuts.sort((x, y) => y[0] - x[0]);
  let cut = 0;
  for (const [a, b] of cuts) {
    const next = cutRange(tl, a, b);
    if (next === tl) { notes.push(`Could not cut ${a.toFixed(1)} to ${b.toFixed(1)} s: it would leave nothing, or it is shorter than a fifth of a second from a cut.`); continue; }
    const before = startsOf(tl).pop(), after = startsOf(next).pop();
    tl = next; cut += before - after;
    done.push(`cut ${(before - after).toFixed(1)} s out at ${a.toFixed(1)} s`);
  }
  return { timeline: tl, done, notes, slots, cut: r3(cut) };
}

/**
 * A fix that needs no AI, for one of the flags of spotAt: punch (a punch-in on the phrase being said), finish
 * (take the whole sentence), broll (a slot for the thing being talked about), off-face (move words off a face;
 * ctx.issues are the checks' findings). Returns { timeline, done, slots } or null when there is nothing to do.
 */
export function fixSpot(input, spot, fix, ctx = {}) {
  const tl = JSON.parse(JSON.stringify(input));
  const media = mediaMap(ctx);
  const so = sceneOf(tl, spot.t);
  const s = so.scene;
  if (fix.op === 'punch') {
    if (!s.a) return null;
    const m = media.get(s.a.media);
    // It starts with the phrase being said (a move that begins mid-word reads as a glitch), failing that with the
    // word being said, and runs on past the moment so the moment itself is inside it.
    const ph = m && Array.isArray(m.words) && !s.a.mute ? phraseStarts(s.a, s.len, m.words) : [];
    const back = (list, reach) => { let best = null; for (const x of list || []) if (x <= so.at + 0.05 && so.at - x <= reach) best = x; return best; };
    const ahead = (list, reach) => (list || []).find((x) => x > so.at + 0.05 && x - so.at <= reach) ?? null;
    // Clicked in a pause: the phrase about to start. Clicked in the middle of a long phrase: the word being said.
    const at0 = back(ph, 2) ?? ahead(ph, 0.6) ?? back(ph.words, 0.7) ?? ahead(ph.words, 0.4) ?? so.at;
    let at = at0;
    at = clamp(at, 0, Math.max(0, s.len - 0.6));
    const len = r3(clamp(Math.max(2.6, so.at - at + 1.4), 0.6, Math.max(0.6, s.len - at)));
    if ((s.a.zooms || []).some((z) => !z.auto && z.at < at + len && z.at + z.len > at)) return null;
    s.a.zooms = (s.a.zooms || []).filter((z) => !(z.at < at + len && z.at + z.len > at)).concat({ at: r3(at), len, scale: 1.1, ...(s.a.focus ? {} : { y: 0.4 }) }).sort((x, y) => x.at - y.at);
    return { timeline: tl, done: [`added a slow zoom at ${(so.start + at).toFixed(1)} s`], slots: [] };
  }
  if (fix.op === 'finish') {
    const sc = tl.scenes.find((x) => x.id === fix.scene) || s;
    const a = sc.a, e = brokenEdges(tl, sc, media);
    if (!a || !e) return null;
    const sp = a.speed || 1;
    const end = a.in + sc.len * sp;
    const from = e.head ? e.head.to : a.in;
    const to = e.tail && e.tail.seconds <= 8 ? e.tail.to : end;
    if (Math.abs(from - a.in) < 0.004 && Math.abs(to - end) < 0.004) return null;
    const moved = (a.in - from) / sp;
    a.in = r3(from); sc.len = r3((to - from) / sp);
    if (moved > 0.004) { for (const key of ['b', 'g', 'sfx']) for (const it of sc[key] || []) it.at = r3(it.at + moved); for (const z of a.zooms || []) z.at = r3(z.at + moved); }
    return { timeline: tl, done: [`finished the sentence in "${short(sc.name, 30)}"`], slots: [] };
  }
  if (fix.op === 'broll') {
    if (!s.a) return null;
    const m = media.get(s.a.media);
    if (!m || !Array.isArray(m.words)) return null;
    const sp = s.a.speed || 1;
    // The sentence under the moment first, then the ones after it, then the ones before: the first that names something to show.
    const ws = wordsIn(m.words, s.a.in, s.a.in + s.len * sp).filter((w) => w[0] >= s.a.in - 0.02);
    const sents = [];
    let cur = [];
    for (let i = 0; i < ws.length; i++) { cur.push(ws[i]); if (ENDS.test(ws[i][2]) || (ws[i + 1] && ws[i + 1][0] - ws[i][1] > 0.6) || i === ws.length - 1) { sents.push(cur); cur = []; } }
    const here = s.a.in + so.at * sp;
    // What is being said right around the moment comes first, so the picture lands within reach of it; then the
    // whole sentence, the ones after it, and the ones just before.
    const close = ws.filter((w) => w[0] >= here - 2 * sp && w[0] <= here + (SPOT_REACH - 0.6) * sp);
    const order = (close.length > 2 ? [close] : []).concat(sents.filter((x) => x[x.length - 1][1] >= here - 0.2 && x[0][0] <= here + SPOT_REACH * sp), sents.filter((x) => x[x.length - 1][1] < here - 0.2 && x[x.length - 1][1] >= here - (SPOT_REACH + 3) * sp).reverse());
    for (const sent of order) {
      const pw = pictureWords(sent);
      if (!pw) continue;
      // On the word that names it; near the end of a scene it comes in early enough to be seen.
      let at = Math.max(0, (sent[pw.at][0] - s.a.in) / sp);
      if (s.len - at < MIN_BROLL + 0.1) at = Math.max(0, s.len - MIN_BROLL - 0.6);
      at = r3(at);
      const len = r3(Math.min(MIN_BROLL + 1, s.len - at));
      if (len < MIN_BROLL - 0.5 || (s.b || []).some((b) => at < b.at + b.len && at + len > b.at)) continue;
      const id = 'bs' + hashOf(`${s.id}:${Math.round(at * 10)}:${pw.query}`).toString(36);
      s.b = (s.b || []).concat({ id, find: pw.query, at, len, in: 0, speed: 1, fit: 'cover', motion: 'push', layout: 'full', sync: true }).sort((x, y) => x.at - y.at);
      return { timeline: tl, done: [`asked for B-roll of "${pw.query}" at ${(so.start + at).toFixed(1)} s`], slots: [id] };
    }
    return null;
  }
  if (fix.op === 'off-face') {
    const fps = tl.fps || 30;
    const near = (ctx.issues || []).filter((i) => i && i.code === 'text-over-face' && typeof i.frame === 'number' && i.frame / fps >= spot.from && i.frame / fps <= spot.to);
    const r = clearFaces(tl, near);
    return r.moved.length ? { timeline: r.timeline, done: [`moved the ${r.moved.join(', the ')}`], slots: [] } : null;
  }
  return null;
}

/**
 * The promise that a change to one moment touches nothing else: every scene that lies wholly outside the
 * stretch is put back exactly as it was. (The editor's pass is run on the whole edit, and is written so that a
 * change in one place stays there; this makes it certain.) Not for a change that takes time out of the video.
 */
export function keepRest(prev, next, spot) {
  const st = startsOf(prev);
  const outside = new Map();
  prev.scenes.forEach((s, i) => { if (st[i + 1] <= spot.from + 1e-6 || st[i] >= spot.to - 1e-6) outside.set(s.id, s); });
  return { ...next, scenes: next.scenes.map((s) => (outside.has(s.id) ? JSON.parse(JSON.stringify(outside.get(s.id))) : s)) };
}

/** A value written out the same way whatever order its keys were set in. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x));

/** Which scenes of two edits differ, as ids: what a change touched. */
export function touched(prev, next) {
  const old = new Map(prev.scenes.map((s) => [s.id, canon(s)]));
  const out = [];
  for (const s of next.scenes) { if (old.get(s.id) !== canon(s)) out.push(s.id); old.delete(s.id); }
  for (const id of old.keys()) out.push(id);
  return out;
}

// ---- the simplest requests, read without an AI --------------------------------------------------------------

const FILL = new Set(('add put insert place drop give show make me us it a an the some here there at on in to of for this that moment spot point second right now please pls animated animation pop up popup pop-up overlay graphic sound sfx effect with and plus also then too can could you i want would like need let s lets just when he she they says say said is').split(' '));
const KIND_WORDS = [['lower third', 'lower-third'], ['lower-third', 'lower-third'], ['name strap', 'lower-third'], ['title', 'title'], ['badge', 'badge'], ['callout', 'callout'], ['highlight', 'highlight'], ['kinetic', 'kinetic'], ['sticker', 'sticker'], ['quote', 'quote'], ['chapter', 'chapter'], ['text', 'title'], ['caption', 'highlight']];

/**
 * Read a request that needs no AI to understand: "a B-roll of a luxury dinner with a whoosh", "an animated
 * '$1,000' stat pop-up here with a ding", "zoom in", 'a badge "3x faster"'. Returns a patch for applySpot, or
 * null when the request says anything this cannot be sure of (then it is a question for an AI).
 */
export function readAsk(text) {
  let rest = ' ' + String(text || '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim() + ' ';
  if (rest.trim().length < 3 || rest.length > 220) return null;
  // Words that ask for more than adding one thing here (read outside anything in quotes, which is text for the screen).
  if (/\b(remove|delete|cut|trim|move|change|replace|swap|instead|without|shorter|longer|slower|faster|bigger|smaller|but|not|don'?t|no|undo|fix|why|what|how|every|all|each|before|after|until|while|rest)\b/i.test(rest.replace(/(["'])(.{1,80}?)\1/g, ' '))) return null;
  const add = [];
  const take = (re, fn) => { const m = re.exec(rest); if (!m) return false; if (fn(m) === false) return false; rest = rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length); return true; };
  // A sound: "with a ding", "and a soft whoosh", "ding sound".
  // After "with a ..." only a name that is one of the sounds counts ("with a button" is not asking for a click).
  const soundId = (w) => soundNamed(w);
  const SOUND = '([a-z]+(?:[ -][a-z]+)?)';
  let sound = null;
  take(new RegExp(`\\b(?:with|and|plus)\\s+(?:an?\\s+|the\\s+)?(?:soft\\s+|subtle\\s+|little\\s+|quick\\s+|small\\s+)?${SOUND}(?:\\s+(?:sound effect|sound|sfx|effect))?(?=\\s*(?:$|[.,;!]|\\bhere\\b|\\bon\\b|\\bat\\b))`, 'i'), (m) => { sound = soundId(m[1]); return !!sound; })
    || take(new RegExp(`\\b${SOUND}\\s+(?:sound effect|sound|sfx)\\b`, 'i'), (m) => { sound = soundNamed(m[1], { loose: true }); return !!sound; });
  // B-roll: "b-roll of a luxury dinner", "a photo of a sunset".
  take(/\b(b[- ]?roll|footage|clips?|shots?|video|pictures?|photos?|images?)\s+(?:of|showing)\s+(.+?)\s*(?=$|[.;!]|,|\bhere\b|\bat this\b|\bat that\b|\bright (?:here|now)\b)/i, (m) => {
    const q = cleanQuery(m[2].replace(/^(?:an?|the|some)\s+/i, ''));
    if (!q || q.split(' ').length > 6) return false;
    add.push({ type: 'broll', find: q, ...(/^(pic|photo|image)/i.test(m[1]) ? { want: 'image' } : {}) });
    return true;
  });
  // A number: "a '$1,000' stat pop-up", "50% counter", "a badge '3x faster'".
  const quoted = /(["'])(.{1,80}?)\1/.exec(rest);
  const kindOf = () => { const low = rest.toLowerCase(); const hit = KIND_WORDS.find(([w]) => new RegExp(`\\b${w}\\b`).test(low)); return hit ? hit : null; };
  const NUM = /(?:[$€£]\s?\d[\d,]*(?:\.\d+)?\s?(?:k|m|bn|b)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:%|percent\b|x\b|k\b|m\b))/i;
  if (/\b(stat|number|counter|count|figure|pop-?up)\b/i.test(rest) && NUM.test(rest)) {
    take(new RegExp(`(["']?)(${NUM.source})\\1`, 'i'), (m) => { add.push({ type: 'graphic', kind: 'stat', value: m[2].replace(/\s+/g, ''), mode: /%|percent/i.test(m[2]) ? 'ring' : 'card', on: m[2].trim() }); return true; });
    rest = rest.replace(/\b(stat|number|counter|count|figure)\b/gi, ' ');
  } else if (quoted && kindOf()) {
    const [word, kind] = kindOf();
    add.push({ type: 'graphic', kind, ...(kind === 'lower-third' ? { name: quoted[2] } : { text: quoted[2] }) });
    rest = rest.replace(quoted[0], ' ').replace(new RegExp(`\\b${word}\\b`, 'i'), ' ');
  }
  // (5.0.1) A spotlight on this place, a light sweep.
  take(/\b(?:a |the )?spot ?light\b/i, () => { add.push({ type: 'graphic', kind: 'spotlight' }); return true; });
  take(/\b(?:a |the )?(?:light sweep|sweep of light|light glint)\b/i, () => { add.push({ type: 'graphic', kind: 'sweep', len: 1.4 }); return true; });
  // A zoom: "zoom in", "punch in here".
  take(/\b(?:zoom|punch)(?:[- ]?in)?\b/i, () => { add.push({ type: 'zoom', scale: 1.12, len: 2.5 }); return true; });
  if (sound) { const lead = add.find((x) => x.on); add.push({ type: 'sfx', s: sound, ...(lead ? { on: lead.on } : {}) }); }
  if (!add.length) return null;
  // Anything left that is not a filler word means the request said more than was understood.
  const left = rest.toLowerCase().replace(/[^a-z0-9$%' -]+/g, ' ').split(/[\s]+/).filter((w) => w && !FILL.has(w.replace(/^'|'$/g, '')) && !FILL.has(w));
  return left.length ? null : { add, remove: [], change: [], cut: [], notes: '', local: true };
}
