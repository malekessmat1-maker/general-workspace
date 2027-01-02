// The narration in the timeline (6.1): one place, `tl.voice`, in the take's own JSON.
//
//   tl.voice = {
//     voice: { kind: 'library' | 'vault' | 'epoch', id },   the voice every line uses unless a line has its own
//     style, speed (0.7-1.4), pitch (semitones, -6..6), emotion (0-1), stability (0-1), language,
//     say: { word: 'how to say it' },                       pronunciations (the engine reads these; captions don't)
//     override: null | 'narrate' | 'replace',               the person's own override on a real speaker
//     lines: [{ id, text, at, voice?, style?, gain?,        at: seconds on the timeline
//               take: { media, seconds, words: [[start, end, word]] (seconds from the line's start), engine, model, key },
//               takes: [older takes] }]
//   }
//
// Every change to it is a change to the take (commitEdit), so Ctrl+Z / Ctrl+Y undo and redo a generated line, a
// regenerated one, a swapped voice or a setting like any edit. The preview and the export both read the line's take
// from here: its media is the synthesized WAV (48 kHz, 24-bit) as a file of the project, laid on A1, so it goes
// through the six buses (A1_dialogue's clean-up, the bed ducked under it with the 2.2 kHz carve) and the master.
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r3 = (v) => Math.round(v * 1000) / 1000;

export const VOICE_DEFAULTS = { voice: { kind: 'library', id: 'atlas' }, style: 'narration', speed: 1, pitch: 0, emotion: 0.5, stability: 0.5, language: 'en', say: {}, override: null, lines: [] };

/** The take's voice settings, filled in and in range (never null). */
export function voiceOf(tl) {
  const v = (tl && tl.voice && typeof tl.voice === 'object') ? tl.voice : {};
  return {
    ...VOICE_DEFAULTS, ...v,
    speed: clamp(num(v.speed, 1), 0.7, 1.4), pitch: clamp(num(v.pitch, 0), -6, 6),
    emotion: clamp(num(v.emotion, 0.5), 0, 1), stability: clamp(num(v.stability, 0.5), 0, 1),
    say: v.say && typeof v.say === 'object' ? v.say : {},
    lines: Array.isArray(v.lines) ? v.lines.filter((l) => l && typeof l === 'object' && typeof l.id === 'string') : [],
  };
}

/** Where each scene starts on the timeline, in seconds. */
export function sceneStarts(tl) {
  const out = [];
  let t = 0;
  for (const s of (tl && tl.scenes) || []) { out.push(t); t += num(s.len); }
  return out;
}
export const totalOf = (tl) => ((tl && tl.scenes) || []).reduce((t, s) => t + num(s.len), 0);

/** Every narrated word on the timeline: [start, end, word] in timeline seconds, in order. */
export function narrationWords(tl) {
  const out = [];
  for (const l of voiceOf(tl).lines) {
    const tk = l.take;
    if (!tk || !Array.isArray(tk.words)) continue;
    const at = num(l.at);
    for (const w of tk.words) if (Array.isArray(w) && w.length >= 3) out.push([r3(at + num(w[0])), r3(at + num(w[1])), String(w[2])]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** The lines that have audio, as the clips the mix and the export lay on A1 (seconds). */
export function narrationClips(tl) {
  return voiceOf(tl).lines.filter((l) => l.take && l.take.media && num(l.take.seconds) > 0).map((l) => ({ id: 'vo:' + l.id, line: l.id, media: l.take.media, at: Math.max(0, num(l.at)), seconds: num(l.take.seconds), gain: clamp(num(l.gain, 0), -24, 12) }));
}

/** Is the real speaker's own voice taken out (Clone & Replace)? */
export const replacesSpeaker = (tl) => voiceOf(tl).override === 'replace';

/**
 * The words heard in a scene, in its footage's own time (what the captions, the intents, the sound effects and the
 * motion sync read). The footage's own words when someone speaks in it (and the speaker is not replaced); else
 * the narration over the scene, placed into the footage's time so the same code reads both.
 */
export function heardWords(tl, s, i, m, starts = null) {
  if (!s) return [];
  const a = s.a || {};
  const sp = num(a.speed, 1) || 1, inn = num(a.in), len = num(s.len);
  const own = !replacesSpeaker(tl) && !a.mute && m && Array.isArray(m.words) ? m.words.filter((w) => w[1] > inn && w[0] < inn + len * sp) : [];
  if (own.length) return m.words;
  const t0 = (starts || sceneStarts(tl))[i] || 0;
  // (a narrated word belongs to the scene it starts in: its times are exact, so it is captioned there once, on its
  // own time, and never pulled into the next scene as the first word a transcript put early would be)
  return narrationWords(tl).filter((w) => w[0] >= t0 - 1e-6 && w[0] < t0 + len).map((w) => [r3(inn + (w[0] - t0) * sp), r3(inn + (w[1] - t0) * sp), w[2]]);
}

/** A short signature of the narration over [t0, t0 + len): a caption made from it is remade when it changes. */
export function narrationSig(tl, t0, len) {
  const ws = narrationWords(tl).filter((w) => w[1] > t0 && w[0] < t0 + len);
  let h = 2166136261 >>> 0;
  for (const w of ws) for (const c of `${w[0]}|${w[1]}|${w[2]};`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return `vo:${h.toString(36)}`;
}

/** Stretches of the timeline where nobody speaks and no narration is (seconds), at least `min` long. */
export function silentStretches(tl, media, { min = 1.5 } = {}) {
  const byId = media && media.get ? media : new Map((media || []).map((m) => [m.id, m]));
  const starts = sceneStarts(tl), total = totalOf(tl);
  const busy = [];
  (tl.scenes || []).forEach((s, i) => {
    const a = s.a, m = a && byId.get(a.media);
    if (!a || a.mute || !m || !Array.isArray(m.words) || replacesSpeaker(tl)) return;
    const sp = num(a.speed, 1) || 1, inn = num(a.in);
    for (const w of m.words) { const x = starts[i] + (w[0] - inn) / sp, y = starts[i] + (w[1] - inn) / sp; if (y > starts[i] && x < starts[i] + num(s.len)) busy.push([Math.max(starts[i], x - 0.15), Math.min(starts[i] + num(s.len), y + 0.15)]); }
  });
  for (const c of narrationClips(tl)) busy.push([c.at - 0.1, c.at + c.seconds + 0.1]);
  busy.sort((a, b) => a[0] - b[0]);
  const out = [];
  let t = 0;
  for (const [a, b] of busy) { if (a - t >= min) out.push([r3(t), r3(a)]); t = Math.max(t, b); }
  if (total - t >= min) out.push([r3(t), r3(total)]);
  return out;
}

let seq = 0;
export const lineId = () => `ln${Date.now().toString(36)}${(seq++).toString(36)}`;

// ── changes (each returns a new timeline; the caller commits it as one step) ──

const withVoice = (tl, fn) => { const v = voiceOf(tl); const next = fn({ ...v, lines: v.lines.map((l) => ({ ...l })) }); return { ...tl, voice: next }; };

/** New settings for the whole narration (voice, style, speed, pitch, emotion, stability, language, say, override). */
export const setVoice = (tl, patch) => withVoice(tl, (v) => ({ ...v, ...patch }));

/** Lines added (text and where they start); each gets an id. */
export const addLines = (tl, lines) => withVoice(tl, (v) => ({ ...v, lines: [...v.lines, ...lines.map((l) => ({ id: l.id || lineId(), text: String(l.text || ''), at: r3(Math.max(0, num(l.at))), ...(l.voice ? { voice: l.voice } : {}), ...(l.style ? { style: l.style } : {}), ...(l.fit ? { fit: l.fit } : {}) }))].sort((a, b) => a.at - b.at) }));

/** One line changed (its text, its place, its own voice or style). A changed text keeps its take until regenerated. */
export const setLine = (tl, id, patch) => withVoice(tl, (v) => ({ ...v, lines: v.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));

export const removeLine = (tl, id) => withVoice(tl, (v) => ({ ...v, lines: v.lines.filter((l) => l.id !== id) }));

/** A new take for a line (the old one kept in its history, the last eight). */
export const setTake = (tl, id, take) => withVoice(tl, (v) => ({ ...v, lines: v.lines.map((l) => (l.id === id ? { ...l, take, takes: [...(l.takes || []), ...(l.take ? [l.take] : [])].slice(-8) } : l)) }));

/** The voice swapped: for every line (`ids` empty) or the lines named. Cuts and timing are not touched. */
export const swapVoice = (tl, voice, ids = null) => withVoice(tl, (v) => (ids && ids.length ? { ...v, lines: v.lines.map((l) => (ids.includes(l.id) ? { ...l, voice } : l)) } : { ...v, voice, lines: v.lines.map((l) => { const { voice: _, ...rest } = l; return rest; }) }));

/** The line's voice and delivery as the engine is to be asked for them. */
export function lineSpec(tl, line) {
  const v = voiceOf(tl);
  return { text: line.text, voice: line.voice || v.voice, style: line.style || v.style, speed: v.speed, pitch: v.pitch, emotion: v.emotion, stability: v.stability, language: v.language, say: v.say, ...(line.fit ? { fit: line.fit } : {}) };
}

/** Is the line's take what its text and voice now ask for? (A stale take is marked in the Voice Studio.) */
export function takeKey(tl, line) {
  const s = lineSpec(tl, line);
  return JSON.stringify([s.text, s.voice && s.voice.kind, s.voice && s.voice.id, s.style, s.speed, s.pitch, s.emotion, s.stability, s.language, s.say, s.fit || null]);
}
export const isFresh = (tl, line) => !!(line.take && line.take.key === takeKey(tl, line));
