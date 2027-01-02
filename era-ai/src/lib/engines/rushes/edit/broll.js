// B-roll that is asked for by what it shows. A "slot" is a B-roll item with no file yet, only words to look
// for ("luxury dinner table"). This file decides where slots go when nobody said: it reads what is being talked
// about and asks for a picture of the things that can be filmed. Fetching is elsewhere (ui/broll.js).
import { cleanQuery, isSearchable, queryProblem, QUERY_RULE } from '../host/query.js';
import { wordsIn } from './transcript.js';
import { seedPick, seedFloat } from './seed.js';
import { styleOf } from './styles.js';
import { zoomFits } from './calm.js';

/** A B-roll shot shorter than this cannot be read. */
export const MIN_BROLL = 2.5;
/**
 * How much B-roll a cut asks for: seconds of talk for each shot on a wide and on a tall frame, and how long a
 * shot planned from the words stays. "light" is what 3.2 did; 4.0 asks for more unless told otherwise.
 */
export const BROLL_RATES = {
  light: { wide: 11, tall: 9, every: [9, 7], hold: MIN_BROLL + 1 },
  balanced: { wide: 8, tall: 6.5, every: [7.5, 6], hold: MIN_BROLL + 0.7 },
  rich: { wide: 6.5, tall: 5.5, every: [6, 5], hold: MIN_BROLL + 0.4 },
  // 4.3: the density of the faceless explainer and creator themes: a picture every three to four seconds of talk.
  max: { wide: 4.5, tall: 4, every: [4.2, 3.6], hold: MIN_BROLL + 0.2 },
  // 4.4: the two ends. 'none' keeps the speaker on screen (pictures only where the AI or the person asked for
  // one); 'cover' puts pictures over most of the talk, about four seconds in five.
  none: { wide: 600, tall: 600, every: [600, 600], hold: MIN_BROLL + 1 },
  cover: { wide: 3, tall: 2.6, every: [2.8, 2.4], hold: MIN_BROLL + 1.2 },
};
export const brollRate = (id) => BROLL_RATES[id] || BROLL_RATES.rich;
/**
 * What kind of picture a new slot asks for, in a take with a seed: mostly whatever is best (a video, else a
 * picture), now and then a photograph on purpose (it is framed and moved: a push across it, a card that sways
 * in depth), and in the lively styles the odd animated GIF. undefined means "whatever is best".
 */
export function wantFor(tl, id) {
  if (!tl || !tl.seed) return undefined;
  const st = styleOf(tl.style);
  const lively = st.lively != null ? !!st.lively : tl.style === 'funny' || tl.style === 'energy';
  // 'photo' and 'gif' are wishes: when the libraries have none that fits, a video takes the slot. ('image', which
  // a person chooses in a slot's form, means a picture and nothing else.)
  const pick = seedPick(['any', 'any', 'any', 'photo', 'any', 'any', lively ? 'gif' : 'photo', 'any'], tl.seed, 'want:' + id);
  return pick === 'any' ? undefined : pick;
}
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hashOf = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const ENDS = /[.!?…。！？]["')\]]?$/;

/** A B-roll item that still wants a file: it says what to look for. */
export const isWant = (b) => !!b && !b.media && typeof b.find === 'string' && b.find.trim() !== '';
/** True for a record that is an animated GIF: a short moving picture made to go round and round. */
export const isGif = (m) => !!m && m.kind === 'video' && (String(m.codec || '').toLowerCase() === 'gif' || /\.gif$/i.test(String(m.name || '')) || /\.gif$/i.test(String(m.path || '')));
/** The B-roll of a scene that has a file (what is actually shown). */
export const shots = (s) => ((s && s.b) || []).filter((b) => b && b.media);

/** Every slot of a timeline: [{ scene, item, start (seconds of the video) }]. */
export function wantsOf(tl) {
  const out = [];
  let t = 0;
  for (const s of (tl && tl.scenes) || []) { for (const b of s.b || []) if (isWant(b)) out.push({ scene: s, item: b, start: t + (b.at || 0) }); t += s.len; }
  return out;
}

/**
 * 5.0.1: the smooth-zoom stand-in for B-roll that was not found. Where a slot was looked for and nothing came
 * (`miss`: nothing fitted, the library did not answer in time, the step was skipped), the slot keeps its place
 * on V2 and the picture under it is given a slow drift to 106 % for as long as the clip would have been up (the
 * drift of `src/edit/calm.js`), marked `for` the slot. This only proposes. The zoom rule (calmZooms) then keeps
 * the ones there is room for, so a video where nothing at all was found (no connection) has no more zooms than
 * any other, and none within seven seconds of another. A stand-in whose slot has since been filled, or is gone,
 * is taken out here. The editor's pass calls this before it places its own zooms, and so does the B-roll run
 * when it ends, so the two agree.
 *   still   propose none and take out the ones there are (a locked-off camera, or automatic zooms turned off)
 *   fit     add one only where it fits the rule beside the zooms that are there now (calm.js zoomFits). For the
 *           end of a B-roll search, where the rule is not run again and nothing else is to be moved.
 *   giveWay with fit, the ids of the slots that search looked for: a hook punch-in may give way to their stand-ins.
 * Changes `tl`; returns how many stand-ins there are now.
 */
export function brollFallback(tl, { still = false, fit = false, giveWay = null } = {}) {
  let n = 0;
  if (!tl || !Array.isArray(tl.scenes)) return 0;
  const off = still || tl.autoPunch === false;
  for (let si = 0; si < tl.scenes.length; si++) {
    const s = tl.scenes[si];
    const a = s && s.a;
    if (!a) continue;
    const open = new Map();
    for (const b of s.b || []) if (b && b.id && b.miss && !b.media) open.set(b.id, b);
    if (Array.isArray(a.zooms)) {
      a.zooms = a.zooms.filter((z) => !(z && z.for) || (!off && open.has(z.for)));
      if (!a.zooms.length) delete a.zooms;
    }
    if (off || !a.media) continue;
    for (const [id, b] of open) {
      if ((a.zooms || []).some((z) => z.for === id)) { n++; continue; }
      const at = clamp(Number(b.at) || 0, 0, Math.max(0, s.len - 1.5));
      const len = r3(clamp(Number(b.len) || 3, 1.5, Math.min(6, s.len - at)));
      if (!(len >= 1.5)) continue;
      // Not over a zoom the person made or an AI chose (those stay); one of Rushes' own gives way in the rule.
      if ((a.zooms || []).some((z) => !z.auto && at < (z.at || 0) + (z.len || 1) + 0.3 && at + len > (z.at || 0) - 0.3)) continue;
      if (fit && !zoomFits(tl, si, at, len)) {
        // (6.0: the hook's punch-in gives way to a stand-in, as the editor's pass decides when it meets one: the
        // stand-in holds the place of a picture that was meant to be there, and is a change of its own.)
        // (Only for a slot of this search, `giveWay`: a scene nobody asked about is not changed by it.)
        if (!giveWay || !giveWay.has(id)) continue;
        const hooks = [];
        tl.scenes.forEach((sc) => { for (const z of (sc.a && sc.a.zooms) || []) if (z && z.hook && z.auto && !z.ai) hooks.push([sc, z]); });
        if (!hooks.length) continue;
        const saved = hooks.map(([sc]) => sc.a.zooms);
        for (const [sc, z] of hooks) sc.a.zooms = sc.a.zooms.filter((x) => x !== z);
        if (!zoomFits(tl, si, at, len)) { hooks.forEach(([sc], k) => { sc.a.zooms = saved[k]; }); continue; }
        for (const [sc] of hooks) if (sc !== s && sc.a.zooms && !sc.a.zooms.length) delete sc.a.zooms;
      }
      a.zooms = [...(a.zooms || []), { at: r3(at), len, scale: 1.06, auto: true, ease: 'drift', for: id }].sort((x, y) => x.at - y.at);
      n++;
    }
  }
  return n;
}

/** True when a full-frame page (a comparison) is up in that stretch of the scene: a picture put there would not be seen. */
const underPage = (s, at, len) => (s.g || []).some((g) => g && g.kind === 'compare' && (g.props || {}).fill !== false && at < (g.at || 0) + (g.len == null ? s.len : g.len) + 0.2 && at + len > (g.at || 0) - 0.2);

/** Search words as a stock library wants them: no punctuation, at most six words. '' when there is nothing to search. */
export { cleanQuery, isSearchable, queryProblem, QUERY_RULE };

// Things a camera can film. A sentence that names one of these gets a picture of it.
const CONCRETE = new Set(('camera cameras microphone mic lights light laptop computer phone phones screen keyboard desk office kitchen coffee food dinner lunch breakfast restaurant table car cars truck bike bicycle train plane airport road street city skyline building buildings house home apartment room bedroom garden park beach ocean sea river lake mountain mountains forest trees snow rain sunset sunrise sky clouds money cash dollars coins wallet bank chart charts graph stocks crowd audience stage team meeting handshake classroom school students teacher doctor hospital gym weights runner running football basketball soccer dog dogs cat cats baby family kids children wedding party concert guitar piano book books notebook pen paper newspaper mail email package boxes warehouse factory robot robots server servers code website store shop supermarket market shopping clothes shoes watch clock calendar hands face eyes smile studio podcast headphones speaker television tv video videos film movie photo photos picture pictures painting museum church bridge boat ship farm field cow horse bird birds fish fire water ice bottle glass cup plate pizza burger bread fruit vegetables salad gold diamond ring key keys lock door window stairs elevator hotel pool bar wine beer cocktail doctor nurse medicine pills lab scientist rocket space moon earth map globe passport suitcase luggage taxi bus subway traffic highway tools hammer drill construction engine battery solar wind turbine tractor').split(' '));
// Words that say nothing a camera can show.
const STOP = new Set(('the a an and or but so if then than that this these those there here it its is are was were be been being am do does did done have has had having will would can could should shall may might must not no yes of to in on at by for with from into onto over under about after before again once more most some any each every all both few many much very really just only even still also too either neither one two three thing things stuff way ways lot lots kind sort bit time times day days week weeks month months year years today tomorrow yesterday now never always often sometimes people person someone anyone everyone nobody something anything everything nothing what which who whom whose when where why how i you he she we they me him her us them my your his our their mine yours ours theirs myself yourself because while during through between against without within around across along behind beyond like such same other another next last first second third new old good bad big small little great best better worse right wrong true real whole part point fact idea reason question answer problem number percent sure okay ok well yeah actually basically literally honestly probably maybe perhaps going gonna want wanted need needed know knew think thought said says say tell told get got getting make made making take took taking give gave come came see saw look looked use used using work worked working start started try tried keep kept let put feel felt seem seemed become became').split(' '));

/**
 * From the words of a sentence, something to show: { query, at (index of the word it starts on) } or null when
 * the sentence names nothing a camera can film. `seen` holds searches already used, so no picture comes twice.
 */
export function pictureWords(ws, seen = null) {
  const list = ws || [];
  let best = null;
  for (let i = 0; i < list.length; i++) {
    const w = String(list[i][2] || '').toLowerCase().replace(/[^\p{L}\p{N}'-]+/gu, '').replace(/'s$/, '');
    if (w.length < 3 || STOP.has(w) || /^\d/.test(w)) continue;
    const single = w.replace(/s$/, '');
    const known = CONCRETE.has(w) || CONCRETE.has(single);
    // A thing that is known to be filmable; failing that a long plain noun-like word (not "-ly", "-ing", "-ed").
    let score = known ? 10 + Math.min(4, w.length / 3) : /(?:ly|ing|ed|ous|ful|ive|able|ible|ness|ment|tion|sion|ity)$/.test(w) ? 0 : w.length >= 6 ? w.length - 2 : 0;
    if (score < 5) continue;
    // The word before it often says which kind ("luxury dinner", "stock chart").
    const pw = i > 0 ? String(list[i - 1][2] || '').toLowerCase().replace(/[^\p{L}\p{N}'-]+/gu, '') : '';
    const lead = pw.length >= 4 && !STOP.has(pw) && !/(?:ly|ed)$/.test(pw) && !/[.!?,;:]$/.test(String(list[i - 1][2])) ? pw : '';
    const query = cleanQuery(lead ? `${lead} ${w}` : w);
    if (!query || (seen && (seen.has(query) || seen.has(w)))) continue;
    if (lead) score += 1;
    if (!best || score > best.score) best = { query, at: lead ? i - 1 : i, score };
  }
  return best ? { query: best.query, at: best.at } : null;
}

/** The sentences said in a scene: [[words]], each word as in the transcript. */
function sentencesOf(s, m) {
  const a = s.a;
  if (!a || a.mute || !m || !Array.isArray(m.words) || !m.words.length) return [];
  const sp = a.speed || 1;
  const ws = wordsIn(m.words, a.in, a.in + s.len * sp).filter((w) => w[0] >= a.in - 0.02 && w[0] < a.in + s.len * sp);
  const out = [];
  let cur = [];
  for (let i = 0; i < ws.length; i++) {
    cur.push(ws[i]);
    if (ENDS.test(ws[i][2]) || (ws[i + 1] && ws[i + 1][0] - ws[i][1] > 0.6) || i === ws.length - 1 || cur.length >= 28) { out.push(cur); cur = []; }
  }
  return out;
}

/**
 * Put slots where someone talks about something that can be shown and nothing is over them.
 *   every: seconds between shots (9 for a wide video, 7 for a tall one, when 0); hold: seconds each stays;
 *   max: most slots to add. Returns { timeline, added }. Running it again adds nothing more.
 */
export function planBroll(input, ctx = {}, { every = 0, hold = MIN_BROLL + 1, max = 60 } = {}) {
  const tl = JSON.parse(JSON.stringify(input));
  const media = new Map((ctx.media || []).map((m) => [m.id, m]));
  const step = every > 0 ? every : tl.width > tl.height * 1.2 ? 9 : 7;
  // What is there already, shots and slots alike: new ones keep their distance from it and do not repeat it.
  const there = [];
  const used = new Set();
  let t0 = 0;
  for (const s of tl.scenes) { for (const b of s.b || []) { there.push(t0 + (b.at || 0)); if (b.find) used.add(String(b.find).toLowerCase()); } t0 += s.len; }
  // 5.0.1: the earliest a first slot may fall is the take's own (its seed: 3.2 s, up to six tenths of a step
  // later). The slots keep a step apart, so that moves which lines get a picture: another take, other moments.
  const first = 3.2 + (tl.seed ? seedFloat(tl.seed, 'plan-broll:first') * step * 0.6 : 0);
  let added = 0, start = 0;
  for (const s of tl.scenes) {
    const m = s.a && media.get(s.a.media);
    if (s.a && m && m.kind === 'video' && added < max) {
      const sp = s.a.speed || 1;
      for (const sent of sentencesOf(s, m)) {
        if (added >= max) break;
        const pw = pictureWords(sent, used);
        if (!pw) continue;
        // On the word that names it; near the end of a scene it comes in early enough to be read.
        let at = Math.max(0, (sent[pw.at][0] - s.a.in) / sp);
        if (s.len - at < MIN_BROLL + 0.1) at = s.len - MIN_BROLL - 0.3;
        if (at < 0) continue;
        const abs = start + at;
        const len = r3(Math.min(hold, s.len - at));
        if (abs < (there.length ? 3.2 : first) || len < MIN_BROLL - 0.05) continue;
        // (And about one line in five that could have a picture is passed over, a different fifth for each take:
        // the next line that names something takes its place, so there are as many pictures, at other moments.)
        if (tl.seed && seedFloat(tl.seed, `plan-broll:skip:${s.id}:${Math.round(at * 10)}`) < 0.2) continue;
        if (there.some((x) => Math.abs(x - abs) < step)) continue;
        if ((s.b || []).some((b) => at < (b.at || 0) + (b.len || 0) && at + len > (b.at || 0))) continue;
        if (underPage(s, at, len)) continue;
        const id = 'bw' + hashOf(`${s.id}:${pw.query}:${Math.round(at * 10)}`).toString(36);
        const want = wantFor(tl, id);
        s.b = (s.b || []).concat({ id, find: pw.query, ...(want ? { want } : null), at: r3(at), len, in: 0, speed: 1, fit: 'cover', motion: 'push', layout: 'full', auto: true, by: 'auto', sync: true }).sort((x, y) => x.at - y.at);
        there.push(abs);
        used.add(pw.query.toLowerCase());
        for (const w of pw.query.toLowerCase().split(' ')) used.add(w);
        added++;
      }
    }
    start += s.len;
  }
  return { timeline: tl, added };
}

/**
 * Everything said in the finished cut, one numbered line per sentence:
 * [{ n, scene (index), at, end (seconds in the scene), t (seconds of the video), text, covered (B-roll is over it) }].
 */
export function cutLines(tl, ctx = {}, { maxLines = 400 } = {}) {
  const media = new Map((ctx.media || []).map((m) => [m.id, m]));
  const out = [];
  let start = 0;
  tl.scenes.forEach((s, i) => {
    const m = s.a && media.get(s.a.media);
    if (s.a && m) {
      const sp = s.a.speed || 1;
      for (const sent of sentencesOf(s, m)) {
        if (out.length >= maxLines) break;
        const at = Math.max(0, (sent[0][0] - s.a.in) / sp), end = Math.min(s.len, (sent[sent.length - 1][1] - s.a.in) / sp);
        // Over the line for a second of it, or for most of a short one: a shot that only brushes its end does not count.
        const covered = (s.b || []).some((b) => Math.min(end, (b.at || 0) + (b.len || 0)) - Math.max(at, b.at || 0) >= Math.min(1, (end - at) * 0.4));
        out.push({ n: out.length + 1, scene: i, at: r3(at), end: r3(end), t: r3(start + at), text: sent.map((w) => w[2]).join(' '), covered });
      }
    }
    start += s.len;
  });
  return out;
}

/**
 * Put an AI's choices into the cut. `ideas`: [{ line, on, find, len }] against the lines of cutLines.
 *   findWords(scene, phrase) -> seconds in the scene where the phrase is said, or null (then the line's start).
 * Returns { timeline, added }.
 */
export function applyBrollIdeas(input, lines, ideas, { max = 60, findWords = null } = {}) {
  const tl = JSON.parse(JSON.stringify(input));
  const byN = new Map((lines || []).map((l) => [l.n, l]));
  let added = 0;
  const used = new Set();
  for (const s of tl.scenes) for (const b of s.b || []) if (b.find) used.add(String(b.find).toLowerCase());
  for (const idea of ideas || []) {
    if (added >= max) break;
    const l = idea && byN.get(Number(idea.line));
    const q = cleanQuery(idea && (idea.find ?? idea.search ?? idea.query));
    if (!l || !q || l.covered || used.has(q.toLowerCase())) continue;
    const s = tl.scenes[l.scene];
    if (!s) continue;
    let at = l.at;
    if (findWords && typeof idea.on === 'string' && idea.on.trim()) { const w = findWords(s, idea.on); if (w != null && w >= l.at - 0.3 && w <= l.end + 0.3) at = w; }
    if (s.len - at < MIN_BROLL) at = Math.max(0, s.len - MIN_BROLL - 0.2);
    const len = clamp(Number(idea.len) > 0 ? Number(idea.len) : 3.5, MIN_BROLL, 6);
    if (l.t - l.at + at < 3) continue; // not over the hook
    if ((s.b || []).some((b) => at < (b.at || 0) + (b.len || 0) && at + len > (b.at || 0))) continue;
    if (underPage(s, at, len)) continue;
    const id = 'bi' + hashOf(`${s.id}:${q}:${Math.round(at * 10)}`).toString(36);
    const asked = ['video', 'image', 'gif'].includes(idea.want) ? idea.want : wantFor(tl, id);
    s.b = (s.b || []).concat({ id, find: q, ...(asked ? { want: asked } : null), at: r3(at), len: r3(Math.min(len, Math.max(MIN_BROLL, s.len - at))), in: 0, speed: 1, fit: 'cover', motion: 'push', layout: 'full', by: 'ai', sync: true }).sort((x, y) => x.at - y.at);
    used.add(q.toLowerCase());
    added++;
  }
  return { timeline: tl, added };
}
