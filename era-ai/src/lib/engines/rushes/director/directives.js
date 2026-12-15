// 5.0: directing by the clock. A person writes what they want at exact moments, the way they would say it to an
// editor: "At 0:04 put 3D text behind me saying 'STOP SCROLLING' with a bass drop, cut dead air from 0:12-0:15, and
// zoom punch on 0:22". This file reads that: it finds every moment and stretch of time in the text, splits the text
// into what applies at a moment (an order) and what is about the whole video (the brief), reads each order into the
// same small additions one moment of a video already takes (edit/spot.js applySpot: a graphic, a zoom, a sound, a
// B-roll shot, a cut), and puts them into a cut. No AI reads any of it: an order is carried out here, exactly, or
// it is said plainly that it was not understood.
//   The times mean the raw footage while there is no take yet (the person is looking at what they filmed), and the
// take once there is one (they are looking at the edit). An order for a moment of the footage that the cut left out
// puts that moment back: someone who asks for words at 0:04 wants 0:04 in the video.
// No Node, no browser.
import { spotAt, applySpot } from '../edit/spot.js';
import { cutRange } from '../edit/ops.js';
import { soundNamed } from '../audio/synth.js';
import { cleanQuery } from '../edit/broll.js';
import { CALM, wantsShake } from '../edit/calm.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hashOf = (s) => { let h = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

/** A moment as people write it, "0:04" or "1:02.5" (an hour only when there is one). */
export function clock(seconds, { ms = false } = {}) {
  const t = Math.max(0, Number(seconds) || 0);
  const whole = Math.floor(t + (ms ? 0 : 1e-6));
  const h = Math.floor(whole / 3600), m = Math.floor((whole % 3600) / 60), s = whole % 60;
  const frac = ms ? `.${String(Math.round((t - Math.floor(t)) * 10))}`.replace('.10', '.9') : '';
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}${frac === '.0' ? '' : frac}`;
}

// ---- finding the times ------------------------------------------------------------------------------------------------
const CLOCK = '(?:\\d{1,2}:)?\\d{1,3}:\\d{2}(?:[.,]\\d{1,3})?';
const SECS = '\\d+(?:[.,]\\d+)?\\s*(?:s|sec|secs|seconds?)\\b';
const ANY = `(?:${CLOCK}|${SECS})`;
const secondsOf = (tok) => {
  const s = String(tok).trim().replace(',', '.');
  if (/:/.test(s)) { const p = s.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }
  return parseFloat(s);
};
const RANGE = new RegExp(`(?:\\b(?:from|between)\\s+)?(${ANY})\\s*(?:-|–|—|\\bto\\b|\\buntil\\b|\\btill\\b|\\bthrough\\b|\\band\\b)\\s*(${ANY})`, 'i');
// A moment: a clock time wherever it stands, or a count of seconds after a word that makes it a moment ("at 4s",
// "around 12 seconds"). "for 3 seconds" is a length and "a 30 second video" a target: neither is a moment.
const POINT = new RegExp(`(?:\\b(?:at|on|around|about|near|by|from|after)\\s+(?:the\\s+)?|@\\s*)(${ANY})(?:\\s*(?:mark|in)\\b)?|(${CLOCK})`, 'i');

/**
 * Every moment and stretch in a piece of text, in order: [{ index, length, t } | { index, length, from, to }].
 * A stretch whose two ends are the wrong way round is put right; one whose ends are the same is a moment.
 */
export function timesIn(text) {
  const out = [];
  let rest = String(text || ''), base = 0;
  for (let guard = 0; guard < 40; guard++) {
    const r = RANGE.exec(rest), p = POINT.exec(rest);
    // (A stretch is read first where both start at the same place: "0:12-0:15" is one stretch, not two moments.)
    const useRange = r && (!p || r.index <= p.index + (p[0].length - (p[1] || p[2]).length));
    const m = useRange ? r : p;
    if (!m) break;
    if (useRange) {
      const a = secondsOf(m[1]), b = secondsOf(m[2]);
      if (Number.isFinite(a) && Number.isFinite(b)) out.push(Math.abs(a - b) < 0.05 ? { index: base + m.index, length: m[0].length, t: r3(a) } : { index: base + m.index, length: m[0].length, from: r3(Math.min(a, b)), to: r3(Math.max(a, b)) });
    } else {
      const t = secondsOf(m[1] || m[2]);
      if (Number.isFinite(t)) out.push({ index: base + m.index, length: m[0].length, t: r3(t) });
    }
    base += m.index + m[0].length;
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

// ---- reading one order ------------------------------------------------------------------------------------------------
const COLOURS = { red: '#FF3B30', yellow: '#FFD60A', gold: '#FFC83D', white: '#FFFFFF', black: '#0B0C0E', blue: '#2F7BFF', green: '#30D158', orange: '#FF9F0A', pink: '#FF4FA3', purple: '#A855F7', cyan: '#22D3EE', magenta: '#FF00FF' };
const PLACES = [['top', 'top'], ['upper', 'upper'], ['above', 'upper'], ['centre', 'center'], ['center', 'center'], ['middle', 'center'], ['lower', 'lower'], ['bottom', 'bottom']];
const KINDS = [['lower third', 'lower-third'], ['lower-third', 'lower-third'], ['name strap', 'lower-third'], ['name tag', 'lower-third'], ['badge', 'badge'], ['callout', 'callout'], ['highlight', 'highlight'], ['kinetic', 'kinetic'], ['sticker', 'sticker'], ['quote', 'quote'], ['chapter', 'chapter'], ['spotlight', 'spotlight']];
// Sounds a person names without calling them sounds. (Other names count only beside "sound", "sfx" or "with a ...".)
const SURE_SOUNDS = ['bass hit', 'bass thump', 'air whoosh', 'sub whoosh', 'riser swell', 'glass chime', 'reveal hit', 'tension hit', 'card slide', 'page slide', 'bass drop', 'record scratch', 'air horn', 'ka-ching', 'ka ching', 'sad trombone', 'drum roll', 'whoosh', 'swoosh', 'riser', 'ding', 'boom', 'chime', 'thud', 'drumroll', 'tada', 'rimshot', 'honk', 'boing', 'crickets', 'glitch sound', 'camera shutter', 'heartbeat'];
const FILLER = new Set(('a an the and then also plus with to of on in at for me my us our i we it its this that these those here there please pls can you could would want need like just some put add insert place drop give show make do have get let lets be is are was will should ' +
  'text title words word caption captions saying says say that reads reading written 3d three d dimensional extruded extrude depth perspective big huge large bold giant behind front over above under subject speaker person head him her them ' +
  'zoom zooms punch punchin in push pushin hard quick fast slow slowly snap crash slight subtle small gentle sound sfx effect effects noise drop b roll broll cutaway footage clip clips shot shots picture pictures photo image stock video showing ' +
  'cut cuts remove delete trim take out lose skip get rid dead air silence silent pause pauses gap gaps um ums filler fillers part section bit moment second seconds sec secs s mark from until till through between around about near by after when where right now ' +
  'neon glow glowing tilt tilted tilting pop popping bounce bouncy colour color coloured colored animated animation kinetic style in out up down too so very really ' +
  // (5.0.1: the words of a smooth zoom and of a shake that is asked for.)
  'smooth smoothly drift drifting gradual gradually shake shakes shaking shaky impact earthquake quake rumble camera screen hit hits').split(/\s+/));

/**
 * Read one order (its times already taken out) into additions for one moment: the patch applySpot() takes.
 * Resolves { add: [...], cut: false | 'range' | 'pause', says: [what was understood, in words], unknown: [words left over] }.
 * `unknown` not empty and nothing understood: the order needs someone (an AI, or the person) to say what it means.
 */
export function readOrder(clause) {
  const text = String(clause || '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  const add = [], says = [];
  // What is in quotation marks is for the screen, never an instruction.
  const quoted = [];
  let plain = text.replace(/"([^"]{1,120})"|'([^']{2,120})'(?=[\s.,;:!?)]|$)/g, (_m, a, b) => { quoted.push((a || b).trim()); return ' \u0001 '; });
  const low = ` ${plain.toLowerCase()} `;
  const has = (re) => re.test(low);
  const lenM = /\bfor\s+(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)\b/.exec(low);
  const len = lenM ? clamp(parseFloat(lenM[1]), 0.3, 30) : null;
  if (lenM) plain = plain.replace(new RegExp(lenM[0].trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ');
  const place = (PLACES.find(([w]) => new RegExp(`\\b(?:at|in|on|to|near)\\s+the\\s+${w}\\b|\\b${w}\\s+(?:of|third|half|left|right|centre|center)\\b`).test(low)) || [])[1] || '';
  const colour = Object.keys(COLOURS).find((c) => new RegExp(`\\b(?:in\\s+)?${c}\\b(?!\\s+(?:screen|light))`).test(low)) || '';

  // B-roll first: "cut to a shot of ..." is a picture, not a cut.
  const broll = /\b(?:b[- ]?roll|cutaway|stock (?:footage|clip|video)|footage|clip|shot|picture|photo|image|video)s?\s+(?:of|showing)\s+(.+?)\s*(?=$|[.;!]|,|\bwith\b|\bfor\s+\d)/i.exec(plain)
    || /\b(?:show|overlay|cut to|cutaway to|switch to)\s+(?:me\s+)?(?:an?\s+|the\s+|some\s+)?(.+?)\s*(?=$|[.;!]|,|\bwith\b|\bfor\s+\d)/i.exec(plain);
  let isBroll = false;
  if (broll && !quoted.length) {
    const q = cleanQuery(broll[1].replace(/\u0001/g, ' ').replace(/^(?:an?|the|some)\s+/i, '').replace(/\b(?:b[- ]?roll|cutaway|footage|clip|shot|picture|photo|image|video)s?\s+(?:of|showing)\s+/i, ''));
    if (q && q.split(' ').length <= 6) { add.push({ type: 'broll', find: q, ...(len ? { len } : {}) }); says.push(`B-roll of "${q}"`); isBroll = true; plain = plain.replace(broll[0], ' '); }
  }
  // Words on screen.
  const wantsText = quoted.length > 0 || has(/\b(text|title|words?|headline|caption|lower[- ]third|name (?:strap|tag)|badge|callout|kinetic)\b[^.]*\b(saying|says|that says|reading|reads|of)\b/);
  const behind = has(/\bbehind\s+(?:me|him|her|them|us|my\s+\w+|the\s+\w+|\w+'s\s+\w+)\b/) || has(/\bbehind[- ](?:subject|speaker|person)\b/);
  const three = has(/\b3[- ]?d\b|\bthree[- ]?d(?:imensional)?\b|\bextrud\w*|\bdepth\b|\bperspective\b/);
  if (wantsText && !isBroll) {
    let words = quoted[0] || '';
    if (!words) { const m = /\b(?:saying|says|that says|reading|reads)\s+(.+?)\s*(?=$|[.;!]|,|\bwith\b|\bfor\s+\d|\bbehind\b)/i.exec(plain); if (m) words = m[1].replace(/\u0001/g, '').trim(); }
    if (words) {
      const kindHit = KINDS.find(([w]) => low.includes(` ${w} `) || low.includes(` ${w},`));
      const mode = has(/\b(neon|glow\w*)\b/) ? 'neon' : has(/\b(tilt\w*|perspective)\b/) ? 'tilt' : has(/\b(pop\w*|bounc\w*)\b/) ? 'pop' : 'extrude';
      if (three || behind) {
        add.push({ type: 'graphic', kind: 'text3d', text: words, mode, ...(behind ? { behind: true } : {}), ...(place ? { position: place } : {}), ...(colour ? { color: COLOURS[colour] } : {}), ...(len ? { len } : {}) });
        says.push(`${three ? '3D ' : ''}words "${words}"${behind ? ' behind the person' : ''}`);
      } else if (kindHit) {
        add.push({ type: 'graphic', kind: kindHit[1], ...(kindHit[1] === 'lower-third' ? { name: words } : { text: words }), ...(place && kindHit[1] !== 'lower-third' ? { position: place } : {}), ...(len ? { len } : {}) });
        says.push(`a ${kindHit[0]} "${words}"`);
      } else {
        add.push({ type: 'graphic', kind: 'title', text: words, ...(place ? { position: place } : {}), ...(len ? { len } : {}) });
        says.push(`the words "${words}"`);
      }
    }
  }
  // A zoom.
  if (has(/\b(zoom(?:s|ed|ing)?|punch(?:es|ed)?(?:[- ]?in)?|push(?:es|ed)?[- ]?in|crash zoom|snap zoom)\b/) && !has(/\bzoom(?:s|ed|ing)?\s+out\b/)) {
    // 5.0.1: a zoom that is asked for is the person's, so it is always given, and the zoom rule (edit/calm.js)
    // works around it. It is a smooth one: a punch to 112 % that eases out (it was 116 %, and a "crash" or "snap"
    // one jumped), 120 % when it is asked for hard, and a slow one is a drift that takes its whole length.
    const slow = has(/\b(slow\w*|push(?:es|ed)?[- ]?in|gradual\w*|smooth\w*|drift\w*)\b/);
    const hard = has(/\b(hard|big|huge|strong|crash|heavy|dramatic|tight)\b/), soft = has(/\b(slight|subtle|small|gentle|light|soft|little)\b/);
    const scale = hard ? 1.2 : slow ? (soft ? 1.04 : CALM.drift) : soft ? 1.08 : CALM.punch;
    add.push({ type: 'zoom', scale, len: len || (slow ? 3.2 : 1.6), ...(slow && !hard ? { ease: 'drift' } : {}) });
    says.push(`a ${slow ? 'slow ' : 'smooth '}zoom to ${scale}`);
  }
  // 5.0.1: a shake, when it is asked for in so many words ("impact shake at 0:10", "earthquake on the bass hit"). The
  // one micro-shake there is: 3 pixels, under a fifth of a second (edit/calm.js). Nothing else ever shakes.
  if (wantsShake(plain.replace(/\u0001/g, ' '))) {
    add.push({ type: 'shake' });
    says.push('a small impact shake');
  }
  // A sound.
  let sound = '';
  for (const s of SURE_SOUNDS) if (!sound && low.includes(` ${s}`)) sound = soundNamed(s, { loose: true }) || '';
  if (!sound) {
    const m = /\b(?:with|and|plus)\s+(?:an?\s+|the\s+)?(?:soft\s+|subtle\s+|loud\s+|big\s+|little\s+|quick\s+)?([a-z]+(?:[ -][a-z]+)?)(?:\s+(?:sound effect|sound|sfx|effect))?\s*(?=$|[.,;!])/.exec(low.trim())
      || /\b([a-z]+(?:[ -][a-z]+)?)\s+(?:sound effect|sound|sfx)\b/.exec(low);
    if (m) sound = soundNamed(m[1]) || (/(sound effect|sound|sfx)/.test(m[0]) ? soundNamed(m[1], { loose: true }) : '') || '';
  }
  if (sound) { add.push({ type: 'sfx', s: sound }); says.push(`a ${sound.replace(/-/g, ' ')} sound`); }
  // Taking something out.
  let cut = false;
  if (!isBroll && has(/\b(cut|remove|delete|trim|take out|lose|skip|get rid of|drop)\b/) && !(add.length && !has(/\b(dead air|silence|pause|gap|part|section|bit)\b/))) {
    cut = has(/\b(dead air|silence|silent|pauses?|gaps?|ums?|fillers?)\b/) ? 'pause' : 'range';
    says.push(cut === 'pause' ? 'the dead air cut out' : 'that stretch cut out');
  }
  // What was said that none of the above accounts for.
  const unknown = plain.toLowerCase().replace(/\u0001/g, ' ').replace(/[^a-z0-9' -]+/g, ' ').split(/[\s-]+/).filter((w) => w && !FILLER.has(w) && !FILLER.has(w.replace(/'s$|s$/, '')) && !(sound && sound.split('-').includes(w)) && !COLOURS[w] && !PLACES.some((p) => p[0] === w) && !/^\d+$/.test(w)
    && !add.some((a) => a.find && a.find.split(' ').includes(w)));
  return { add, cut, says, unknown: add.length || cut ? [] : unknown, loose: add.length || cut ? unknown : [] };
}

// ---- reading what a person wrote ---------------------------------------------------------------------------------------
const ACTION = '(?:at|@|from|between|on|around|cut|zoom|punch|put|add|remove|trim|show|delete|drop|insert|place|then)\\b';
/**
 * What a person wrote, split into orders for exact moments and the rest (the brief).
 * Resolves { orders: [{ id, raw, t | from, to, clip?, add, cut, says, unknown }], rest, times }.
 *   clip   the letter of a clip named in the order ("in clip B at 0:04"), '' for the main one
 */
export function parseOrders(text) {
  const src = String(text || '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'");
  // Quotations are kept whole: a comma inside the words for the screen does not end the order.
  const held = [];
  const safe = src.replace(/"[^"\n]{1,160}"|'[^'\n]{2,160}'(?=[\s.,;:!?)]|$)/g, (m) => { held.push(m); return `\u0002${held.length - 1}\u0003`; });
  const back = (s) => s.replace(/\u0002(\d+)\u0003/g, (_m, i) => held[Number(i)]);
  const parts = safe.split(new RegExp(`([;\\n]+|\\.(?=\\s|$)|,\\s*(?:and\\s+)?(?:then\\s+)?|\\s+and\\s+(?:then\\s+)?(?=${ACTION}|${CLOCK})|\\s+then\\s+)`, 'i'));
  const orders = [];
  let rest = '', last = null, lastRead = null;
  for (let k = 0; k < parts.length; k += 2) {
    const piece = back(parts[k] || '').trim();
    if (!piece) continue;
    const joiner = k > 0 ? parts[k - 1] : '';
    const times = timesIn(piece);
    if (!times.length) {
      // "with a bass drop" after an order belongs to it, and so does "for 3 seconds"; anything else is about the whole video.
      if (last && /^(?:with|plus|and with|and a|and an)\b/i.test(piece)) {
        const more = readOrder(piece);
        if (more.add.length) { last.add.push(...more.add); last.says.push(...more.says); last.raw += `, ${piece}`; continue; }
      }
      const dur = last ? /^for\s+(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)$/i.exec(piece) : null;
      if (dur) { for (const a of last.add) if (a.type !== 'sfx') a.len = clamp(parseFloat(dur[1]), 0.3, 30); last.raw += `, ${piece}`; continue; }
      rest += `${rest ? (/[.;\n]/.test(joiner) ? `${joiner.trim() || '.'} ` : /,/.test(joiner) ? ', ' : ' ') : ''}${piece}`;
      last = null; lastRead = null;
      continue;
    }
    // The order without its times, and without the little words that only held them.
    let ask = piece;
    for (const t of times.slice().sort((a, b) => b.index - a.index)) ask = ask.slice(0, t.index) + ' ' + ask.slice(t.index + t.length);
    const clipM = /\b(?:in|of|on)?\s*clip\s+([A-Za-z])\b/.exec(ask);
    if (clipM) ask = ask.replace(clipM[0], ' ');
    let read = readOrder(ask);
    // "zoom at 0:05 and 0:09": a moment with nothing said of it is the same thing again.
    if (!read.add.length && !read.cut && !read.unknown.length && lastRead) read = lastRead;
    const made = [];
    for (const tm of times) {
      // One stretch is one thing to take out; a moment is where something is put. A stretch with things to add
      // puts them at its start and holds them for its length.
      const isRange = tm.from != null;
      const o = { id: `o${hashOf(`${piece}:${tm.index}:${orders.length + made.length}`)}`, raw: piece, ...(isRange ? { from: tm.from, to: tm.to } : { t: tm.t }), clip: clipM ? clipM[1].toUpperCase() : '',
        add: read.add.map((a) => ({ ...a, ...(isRange && a.type !== 'sfx' && a.len == null ? { len: clamp(r2(tm.to - tm.from), 0.4, 30) } : {}) })), cut: read.cut && (isRange ? 'range' : read.cut === 'pause' ? 'pause' : false), says: read.says.slice(), unknown: read.unknown.slice() };
      if (read.cut === 'range' && !isRange && !o.add.length) { o.unknown = ['cut']; o.says = []; }
      made.push(o);
    }
    orders.push(...made);
    last = made[made.length - 1] || null;
    lastRead = read.add.length || read.cut ? read : null;
  }
  return { orders, rest: rest.trim(), times: orders.length };
}

/** One order as a line a person (or an AI) reads: "0:04: 3D words "STOP SCROLLING" behind the person, a bass drop sound". */
export function orderLine(o) {
  const when = o.from != null ? `${clock(o.from)} to ${clock(o.to)}` : clock(o.t, { ms: o.t % 1 !== 0 });
  return `${o.clip ? `clip ${o.clip}, ` : ''}${when}: ${o.says.length ? o.says.join(', ') : `(not understood: "${String(o.raw).slice(0, 80)}")`}`;
}
/** Whether an order was understood well enough to carry out here. */
export const understood = (o) => !!o && ((Array.isArray(o.add) && o.add.length > 0) || !!o.cut);

// ---- carrying orders out ------------------------------------------------------------------------------------------------
const startsOf = (tl) => { const out = []; let t = 0; for (const s of tl.scenes) { out.push(t); t += s.len; } out.push(t); return out; };

/** Where a moment of a file is in a cut, in seconds of the cut: null when the cut does not show that moment. */
export function sourceToTake(tl, mediaId, t) {
  const st = startsOf(tl);
  for (let i = 0; i < tl.scenes.length; i++) {
    const a = tl.scenes[i].a;
    if (!a || a.media !== mediaId) continue;
    const sp = a.speed || 1, end = a.in + tl.scenes[i].len * sp;
    if (t >= a.in - 0.001 && t < end - 0.001) return r3(st[i] + (t - a.in) / sp);
  }
  return null;
}

/**
 * Put a moment of the footage back into a cut that left it out: a new scene from a little before it to a little
 * after what is put there, in the place the footage's own order gives it (or joined to the scene beside it when
 * that scene ends or starts within a second and a half). Resolves the new timeline, or the same one when the file
 * is not long enough.
 */
export function restoreMoment(tl, media, t, hold = 2.6) {
  if (!media || !(media.duration > 0) || t >= media.duration) return tl;
  const next = JSON.parse(JSON.stringify(tl));
  const from = Math.max(0, t - 0.6), to = Math.min(media.duration, t + hold + 0.4);
  const mine = next.scenes.map((s, i) => ({ s, i })).filter((x) => x.s.a && x.s.a.media === media.id && (x.s.a.speed || 1) === 1);
  // Joined to a neighbour that nearly reaches it.
  for (const { s } of mine) {
    const end = s.a.in + s.len;
    if (from >= s.a.in && from <= end + 1.5 && to > end) { s.len = r3(to - s.a.in); return next; }
    if (to <= end && to >= s.a.in - 1.5 && from < s.a.in) { const grow = s.a.in - from; s.a.in = r3(from); s.len = r3(s.len + grow); for (const key of ['b', 'g', 'sfx']) for (const it of s[key] || []) it.at = r3((it.at || 0) + grow); for (const z of s.a.zooms || []) z.at = r3(z.at + grow); return next; }
  }
  const after = mine.filter((x) => x.s.a.in > t).sort((a, b) => a.s.a.in - b.s.a.in)[0];
  const before = mine.filter((x) => x.s.a.in <= t).sort((a, b) => b.s.a.in - a.s.a.in)[0];
  const at = after ? after.i : before ? before.i + 1 : 0;
  const like = (after || before || { s: next.scenes[0] }).s;
  next.scenes.splice(at, 0, { id: `s${hashOf(`${media.id}:${from}:${to}`)}`, name: `Kept for ${clock(t)}`, len: r3(to - from), a: { media: media.id, in: r3(from), speed: 1, fit: (like && like.a && like.a.fit) || 'cover', motion: 'none', layout: 'full', keep: true }, b: [], g: [], sfx: [] });
  return next;
}

/** The quiet between words nearest a moment of a cut, in seconds of the cut: [from, to], or null when there is none within a second. */
function pauseNear(tl, t, ctx) {
  const spot = spotAt(tl, t, ctx);
  const W = spot.words || [];
  let best = null;
  const gaps = [];
  for (let i = 0; i + 1 < W.length; i++) if (W[i + 1][0] - W[i][1] >= 0.35) gaps.push([W[i][1], W[i + 1][0]]);
  if (W.length && W[0][0] - spot.from >= 0.5) gaps.push([spot.from, W[0][0]]);
  if (W.length && spot.to - W[W.length - 1][1] >= 0.5) gaps.push([W[W.length - 1][1], spot.to]);
  for (const g of gaps) { const d = t < g[0] ? g[0] - t : t > g[1] ? t - g[1] : 0; if (d <= 1 && (!best || d < best.d || (d === best.d && g[1] - g[0] > best.g[1] - best.g[0]))) best = { g, d }; }
  // (A breath is left: a cut that takes every bit of quiet makes two words run together.)
  return best ? [r3(best.g[0] + 0.1), r3(best.g[1] - 0.08)] : null;
}

/**
 * Carry orders out on a cut.
 *   tl      the timeline (not changed: a new one is returned)
 *   orders  from parseOrders()
 *   ctx     { media: [{ id, key, kind, duration, words? }], ... } as the editor's pass is given it
 *   base    'take': the times are seconds of this cut. 'source': seconds of a file (`mediaId`, or the clip an order names)
 * Resolves { timeline, done: [what was done, in words], notes: [what could not be done, and why], slots: [B-roll to
 * look for], applied: [order ids], restored: how many moments of the footage were put back }.
 */
export function applyOrders(tl, orders, ctx = {}, { base = 'take', mediaId = '' } = {}) {
  let cur = JSON.parse(JSON.stringify(tl));
  const done = [], notes = [], slots = [], applied = [];
  let restored = 0;
  const media = ctx.media || [];
  const fileOf = (o) => media.find((m) => (o.clip && String(m.key).toUpperCase() === o.clip) || (!o.clip && m.id === mediaId)) || null;
  const list = (orders || []).filter((o) => o && (o.t != null || o.from != null));
  // Things put in first, in the order of the clock; things taken out after, from the end backwards, so that
  // nothing taken out moves a moment something else is still to be put at.
  const adds = list.filter((o) => o.add && o.add.length).sort((a, b) => (a.t ?? a.from) - (b.t ?? b.from));
  const cuts = list.filter((o) => o.cut && !(o.add && o.add.length)).sort((a, b) => (b.t ?? b.from) - (a.t ?? a.from));
  for (const o of list) if (!understood(o)) notes.push(`${o.from != null ? `${clock(o.from)} to ${clock(o.to)}` : clock(o.t)}: "${String(o.raw).slice(0, 70)}" was not understood, so nothing was done there. Say it another way, or ask your AI.`);

  for (const o of adds) {
    const srcT = o.t ?? o.from;
    let at = srcT;
    if (base === 'source') {
      const m = fileOf(o);
      if (!m) { notes.push(`${clock(srcT)}: there is no ${o.clip ? `clip ${o.clip}` : 'footage'} to put that in.`); continue; }
      if (m.duration > 0 && srcT >= m.duration) { notes.push(`${clock(srcT)} is past the end of "${String(m.name || '').slice(0, 40)}" (${clock(m.duration)}), so nothing was put there.`); continue; }
      let t2 = sourceToTake(cur, m.id, srcT);
      if (t2 == null) {
        const hold = Math.max(...o.add.map((a) => Number(a.len) || (a.type === 'zoom' ? 1.6 : 2.6)));
        const next = restoreMoment(cur, m, srcT, hold);
        t2 = sourceToTake(next, m.id, srcT);
        if (t2 == null) { notes.push(`${clock(srcT)} of the footage is not in this cut and could not be put back.`); continue; }
        cur = next; restored++;
        done.push(`put ${clock(srcT)} of the footage back into the cut (it had been left out)`);
      }
      at = t2;
    } else {
      const total = startsOf(cur).pop();
      if (srcT >= total) { notes.push(`${clock(srcT)} is past the end of the video (${clock(total)}), so nothing was put there.`); continue; }
    }
    const spot = spotAt(cur, at, ctx);
    const r = applySpot(cur, spot, { add: o.add.map((a) => ({ ...a, at })) }, ctx);
    cur = r.timeline;
    // (Asked for by the person at that moment, so it is theirs: the automatic passes leave it alone.)
    for (const d of r.done) done.push(d.replace(/ at [\d.]+ s$/, '') + ` at ${clock(srcT, { ms: srcT % 1 !== 0 })}`);
    for (const n of r.notes) notes.push(`${clock(srcT)}: ${n}`);
    slots.push(...r.slots);
    if (r.done.length) applied.push(o.id);
  }

  for (const o of cuts) {
    // The stretch to take out, in seconds of the cut: one or more pieces when the footage's stretch is shown in several scenes.
    const pieces = [];
    if (base === 'source') {
      const m = fileOf(o);
      if (!m) { notes.push(`${clock(o.from ?? o.t)}: there is no ${o.clip ? `clip ${o.clip}` : 'footage'} to cut that from.`); continue; }
      const a = o.from != null ? o.from : o.t - 0.05, b = o.from != null ? o.to : o.t + 0.05;
      const st = startsOf(cur);
      cur.scenes.forEach((s, i) => {
        if (!s.a || s.a.media !== m.id) return;
        const sp = s.a.speed || 1, lo = Math.max(a, s.a.in), hi = Math.min(b, s.a.in + s.len * sp);
        if (hi - lo > 0.04) pieces.push([st[i] + (lo - s.a.in) / sp, st[i] + (hi - s.a.in) / sp]);
      });
      if (o.cut === 'pause' && o.from == null) {
        const t2 = sourceToTake(cur, m.id, o.t);
        pieces.length = 0;
        if (t2 != null) { const g = pauseNear(cur, t2, ctx); if (g) pieces.push(g); }
        if (!pieces.length) { notes.push(t2 == null ? `${clock(o.t)} of the footage is already out of the cut.` : `There is no pause to cut within a second of ${clock(o.t)}.`); continue; }
      } else if (!pieces.length) { done.push(`${clock(a)} to ${clock(b)} of the footage was already out of the cut`); applied.push(o.id); continue; }
    } else if (o.from != null) pieces.push([o.from, o.to]);
    else if (o.cut === 'pause') { const g = pauseNear(cur, o.t, ctx); if (g) pieces.push(g); else { notes.push(`There is no pause to cut within a second of ${clock(o.t)}.`); continue; } }
    let took = 0;
    for (const [a, b] of pieces.sort((x, y) => y[0] - x[0])) {
      const before = startsOf(cur).pop();
      const next = cutRange(cur, a, b);
      if (next === cur) continue;
      cur = next;
      took += before - startsOf(cur).pop();
    }
    if (took > 0.04) { done.push(`cut ${r2(took)} s out at ${o.from != null ? `${clock(o.from)} to ${clock(o.to)}` : clock(o.t)}`); applied.push(o.id); }
    else notes.push(`${o.from != null ? `${clock(o.from)} to ${clock(o.to)}` : clock(o.t)} could not be cut: it would leave nothing, or it is shorter than a fifth of a second from a cut.`);
  }
  return { timeline: cur, done, notes, slots, applied, restored };
}
