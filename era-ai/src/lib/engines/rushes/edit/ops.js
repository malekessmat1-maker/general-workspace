// Hand edits to a timeline. Every function takes the stored timeline and returns a changed copy,
// so undo is just keeping the previous one.
import { MIN_BROLL } from './pass.js';
import { isGif } from './broll.js';
import { applyLook, lookChange, SHAPING } from './captionlook.js';

const copy = (tl) => JSON.parse(JSON.stringify(tl));
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let seq = 0;
const mk = (p) => { seq = (seq + 1) % 1e6; return p + Date.now().toString(36).slice(-4) + 'h' + seq.toString(36); };

/** Start time in seconds of every scene, plus the end of the last. */
export function sceneStarts(tl) {
  const out = [];
  let t = 0;
  for (const s of tl.scenes) { out.push(t); t += s.len; }
  out.push(t);
  return out;
}

/** The scene under a time: { index, scene, start, at (seconds into it) }. */
export function sceneAt(tl, seconds) {
  const st = sceneStarts(tl);
  if (!tl.scenes.length) return null;
  let i = 0;
  while (i + 1 < tl.scenes.length && st[i + 1] <= seconds + 1e-6) i++;
  return { index: i, scene: tl.scenes[i], start: st[i], at: clamp(seconds - st[i], 0, tl.scenes[i].len) };
}

/** Find a clip by its id anywhere in the timeline: { scene, sceneIndex, key, list, index, item, start }. */
export function find(tl, id) {
  if (!id) return null;
  const st = sceneStarts(tl);
  for (let i = 0; i < tl.scenes.length; i++) {
    const s = tl.scenes[i];
    if (id === s.id) return { scene: s, sceneIndex: i, key: 'scene', item: s, start: st[i] };
    if (id === s.id + ':a' || id === s.id + ':a1') return { scene: s, sceneIndex: i, key: 'a', item: s.a, start: st[i] };
    for (const key of ['b', 'g', 'sfx']) {
      const list = s[key] || [];
      const k = list.findIndex((c) => c && c.id === id);
      if (k >= 0) return { scene: s, sceneIndex: i, key, list, index: k, item: list[k], start: st[i] };
    }
  }
  const o = (tl.overlays || []).findIndex((x) => x && x.id === id);
  if (o >= 0) return { scene: null, sceneIndex: -1, key: 'overlays', list: tl.overlays, index: o, item: tl.overlays[o], start: 0 };
  if (id === 'music' && tl.music) return { scene: null, sceneIndex: -1, key: 'music', item: tl.music, start: 0 };
  return null;
}

/**
 * A graphic or a B-roll shot that Rushes placed by itself becomes the person's the moment they change it: the
 * automatic passes leave it alone from then on, and it no longer follows the word or the beat it was put on.
 */
function adopt(item) {
  if (!item) return;
  if (item.by === 'motion' || item.by === 'auto') { delete item.auto; delete item.by; }
  delete item.sync;
}

export function patchItem(tl, id, patch) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f || !f.item) return tl;
  if (f.key === 'music') next.music = { ...next.music, ...patch, auto: false };
  else {
    Object.assign(f.item, patch);
    // A hand edit takes the clip out of the automatic passes that would otherwise overwrite it.
    // A sound that is edited is the person's: it no longer follows a moment, and takes the level of its kind.
    if (f.key === 'sfx') { delete f.item.auto; delete f.item.by; delete f.item.sync; delete f.item.lv; }
    if (f.key === 'a' && patch.scale !== undefined) { delete f.item.autoScale; delete f.item.autoFocus; delete f.item.framed; }
    // A subject point or a fit set by hand is the person's: the automatic aim leaves it alone from then on.
    // The camera that followed the speaker goes with it: the frame is where the person put it.
    if (patch.focus !== undefined) { delete f.item.autoAim; delete f.item.autoFocus; delete f.item.aimBy; delete f.item.aim; if (!patch.focus) delete f.item.focus; }
    if (patch.fit !== undefined) delete f.item.autoFit;
    // 5.1: a layout chosen by hand is the person's: the rule that puts a logo on a badge leaves it where it was put
    // (the logo is still drawn whole there: nothing crops a logo).
    if ((f.key === 'a' || f.key === 'b') && patch.layout !== undefined) { f.item.layBy = 'me'; delete f.item.autoLogo; }
    // 4.3: a place, a face or a camera move the person chose is theirs: the theme stops setting it.
    // 5.1: and it is marked as theirs (`moBy`), so the calm rule (edit/calm.js calmMotions), which takes a pan or a
    // drift nobody asked for off a shot, leaves this one exactly as it was set.
    if ((f.key === 'a' || f.key === 'b') && patch.motion !== undefined) { delete f.item.autoMo; if (patch.motion && patch.motion !== 'none') f.item.moBy = 'me'; else delete f.item.moBy; }
    if (f.key === 'g' && patch.props && patch.props.position !== undefined) { delete f.item.autoPos; delete f.item.solved; if (f.item.props && patch.props.lift === undefined) delete f.item.props.lift; }
    if (f.key === 'g' && patch.props && patch.props.mode !== undefined) delete f.item.autoMode;
    if (f.key === 'g' && patch.props !== undefined && f.item.by === 'ai') delete f.item.by;
    if ((f.key === 'g' && !(f.item.kind === 'caption' && f.item.auto)) || f.key === 'b') adopt(f.item);
    if (f.key === 'a' && patch.in !== undefined) f.item.keep = true;
  }
  return next;
}

export function patchProps(tl, id, path, value) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f || !f.item) return tl;
  let o = (f.item.props = f.item.props || {});
  for (let i = 0; i < path.length - 1; i++) { if (o[path[i]] === undefined || o[path[i]] === null || typeof o[path[i]] !== 'object') o[path[i]] = typeof path[i + 1] === 'number' ? [] : {}; o = o[path[i]]; }
  o[path[path.length - 1]] = value;
  // A place the person chooses is theirs: the nudge Rushes gave it to fit (lift) goes with the old place.
  if (f.key === 'g' && path.length === 1 && ['position', 'x', 'y', 'low'].includes(path[0])) { delete f.item.solved; delete f.item.autoPos; delete f.item.props.lift; }
  // Once a person has changed its words, a graphic the AI wrote is theirs.
  if (f.item.by === 'ai') delete f.item.by;
  if ((f.key === 'g' && !(f.item.kind === 'caption' && f.item.auto)) || f.key === 'b') adopt(f.item);
  return next;
}

export function removeItem(tl, id) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f) return tl;
  if (f.key === 'scene') { if (next.scenes.length > 1) next.scenes.splice(f.sceneIndex, 1); }
  else if (f.key === 'a') f.scene.a = null;
  else if (f.key === 'music') { next.music = null; next.noMusic = true; }
  else {
    const it = f.list[f.index];
    if (it && it.kind === 'caption' && it.auto && f.scene) f.scene.capOff = true;
    f.list.splice(f.index, 1);
  }
  return next;
}

/** Move a clip so it starts at an absolute time. It is re-homed to the scene under that time. */
export function moveItem(tl, id, seconds) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f || !['b', 'g', 'sfx'].includes(f.key)) return tl;
  const total = sceneStarts(next).pop();
  const to = sceneAt(next, clamp(seconds, 0, Math.max(0, total - 0.05)));
  if (!to) return tl;
  const item = f.item;
  f.list.splice(f.index, 1);
  item.at = r3(to.at);
  if (f.key === 'sfx') { delete item.auto; delete item.sync; delete item.by; }
  else if (!(f.key === 'g' && item.kind === 'caption')) adopt(item);
  (to.scene[f.key] = to.scene[f.key] || []).push(item);
  to.scene[f.key].sort((a, b) => a.at - b.at);
  return next;
}

/** Change how long a clip lasts (B-roll, graphics), or a scene. */
export function resizeItem(tl, id, seconds) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f) return tl;
  if (f.key === 'scene' || f.key === 'a') { f.scene.len = r3(clamp(seconds, 0.3, 10800)); if (f.scene.a) f.scene.a.keep = true; }
  else if (f.key === 'b' || f.key === 'g') { f.item.len = r3(clamp(seconds, 0.2, 1200)); if (!(f.key === 'g' && f.item.kind === 'caption')) { const sy = f.item.sync; adopt(f.item); if (sy) f.item.sync = sy; } }
  return next;
}

/** Trim the start of a scene: later start in the source, shorter scene, everything inside stays in sync. */
export function trimHead(tl, sceneId, delta) {
  const next = copy(tl);
  const f = find(next, sceneId);
  if (!f || !f.scene) return tl;
  const s = f.scene;
  const speed = s.a ? s.a.speed || 1 : 1;
  let d = clamp(delta, -(s.a ? s.a.in / speed : 0), s.len - 0.3);
  if (!s.a && d < 0) d = 0;
  if (s.a) { s.a.in = r3(Math.max(0, s.a.in + d * speed)); s.a.keep = true; }
  s.len = r3(s.len - d);
  for (const key of ['b', 'g', 'sfx']) for (const it of s[key] || []) it.at = r3(Math.max(0, it.at - d));
  if (s.a && s.a.zooms) for (const z of s.a.zooms) z.at = r3(Math.max(0, z.at - d));
  return next;
}

/** Cut a scene in two at `at` seconds into it. */
export function splitScene(tl, sceneId, at) {
  const next = copy(tl);
  const f = find(next, sceneId);
  if (!f || !f.scene) return tl;
  const s = f.scene;
  const t = r3(clamp(at, 0.2, s.len - 0.2));
  if (!(t > 0.19 && t < s.len - 0.19)) return tl;
  const b = { id: mk('s'), name: s.name, len: r3(s.len - t), a: s.a ? { ...s.a, in: r3(s.a.in + t * (s.a.speed || 1)), keep: true } : null, b: [], g: [], sfx: [] };
  if (b.a) { delete b.a.tIn; delete b.a.autoScale; delete b.a.autoFocus; delete b.a.framed; if (s.a.autoScale) delete b.a.scale; b.a.zooms = (s.a.zooms || []).filter((z) => !z.auto && z.at >= t).map((z) => ({ ...z, at: r3(z.at - t) })); }
  if (s.bg) b.bg = s.bg;
  if (s.a) { s.a.keep = true; if (s.a.zooms) s.a.zooms = s.a.zooms.filter((z) => z.at < t); }
  for (const key of ['b', 'g', 'sfx']) {
    const stay = [], go = [];
    for (const it of s[key] || []) {
      if (it.at >= t) go.push({ ...it, at: r3(it.at - t) });
      else {
        stay.push(it);
        // A graphic that runs to the end of the scene carries on over the cut.
        if (key === 'g' && (it.len == null || it.at + it.len > t + 0.05) && it.kind !== 'title') { go.push({ ...it, id: mk('g'), at: 0, len: it.len == null ? null : r3(it.at + it.len - t), props: it.kind === 'caption' ? { ...(it.props || {}) } : it.props }); if (it.len != null) it.len = r3(t - it.at); }
      }
    }
    s[key] = stay; b[key] = go;
  }
  s.len = t;
  next.scenes.splice(f.sceneIndex + 1, 0, b);
  return next;
}

/**
 * Take a stretch of the video out: what comes after it closes up. A scene it crosses is cut at the edge,
 * scenes wholly inside it go. Edges within a fifth of a second of a cut snap to that cut.      (new in 3.2)
 */
export function cutRange(tl, from, to) {
  let next = copy(tl);
  const total = sceneStarts(next).pop();
  const a = clamp(Math.min(from, to), 0, total), b = clamp(Math.max(from, to), 0, total);
  if (b - a < 0.05) return tl;
  for (const t of [b, a]) {
    const at = sceneAt(next, t);
    if (at && at.at > 0.2 && at.at < at.scene.len - 0.2) next = splitScene(next, at.scene.id, at.at);
  }
  const st = sceneStarts(next);
  const keep = next.scenes.filter((s, i) => { const mid = (st[i] + st[i + 1]) / 2; return !(mid > a && mid < b); });
  if (!keep.length || keep.length === next.scenes.length) return tl;
  next.scenes = keep;
  return next;
}

export function moveScene(tl, sceneId, toIndex) {
  const next = copy(tl);
  const i = next.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) return tl;
  const [s] = next.scenes.splice(i, 1);
  next.scenes.splice(clamp(toIndex, 0, next.scenes.length), 0, s);
  return next;
}

export function duplicateScene(tl, sceneId) {
  const next = copy(tl);
  const i = next.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) return tl;
  const c = copy(next.scenes[i]);
  c.id = mk('s');
  for (const key of ['b', 'g', 'sfx']) for (const it of c[key] || []) it.id = mk(key[0]);
  next.scenes.splice(i + 1, 0, c);
  return next;
}

export function addFootage(tl, media, { seconds = null, inn = 0, len = null } = {}) {
  const next = copy(tl);
  const dur = media.kind === 'video' ? Math.max(0.5, Math.min(len || media.duration, media.duration - inn)) : len || 3;
  const s = { id: mk('s'), name: String(media.name || 'Clip').replace(/\.\w+$/, '').slice(0, 40), len: r3(dur), a: { media: media.id, in: r3(inn), speed: 1, fit: 'cover', motion: media.kind === 'image' ? 'push' : 'none', layout: 'full' }, b: [], g: [], sfx: [] };
  const at = seconds == null ? null : sceneAt(next, seconds);
  // A coded video with no footage: put the first clip in its only scene instead of adding a second one.
  if (next.scenes.length === 1 && !next.scenes[0].a && !(next.scenes[0].g || []).length) { next.scenes[0] = { ...s, id: next.scenes[0].id }; return next; }
  next.scenes.splice(at ? at.index + 1 : next.scenes.length, 0, s);
  return next;
}

/** Lay a clip over the footage as B-roll starting at an absolute time. */
export function addBroll(tl, media, seconds, { len = MIN_BROLL + 0.5, layout = 'full' } = {}) {
  const next = copy(tl);
  const to = sceneAt(next, seconds);
  if (!to) return tl;
  const id = mk('b');
  // An animated GIF is short and made to go round: it loops for the length of the shot, on a card that floats.
  const gif = isGif(media);
  to.scene.b = (to.scene.b || []).concat({ id, media: media.id, at: r3(to.at), len: r3(media.kind === 'video' && !gif ? Math.min(len, Math.max(0.5, media.duration)) : len), in: 0, speed: 1, fit: 'cover', motion: gif ? 'float' : 'push', layout: gif && layout === 'full' ? 'card' : layout, ...(gif ? { loop: r3(media.duration) } : null), tOut: { type: 'fade', dur: 0.2 } }).sort((a, b) => a.at - b.at);
  next.lastAdded = id;
  return next;
}

export function addGraphic(tl, kind, seconds, props = {}, len = 2.5) {
  const next = copy(tl);
  const to = sceneAt(next, seconds);
  if (!to) return tl;
  const id = mk('g');
  const whole = kind === 'caption' || kind === 'backdrop' || kind === 'scrim';
  to.scene.g = (to.scene.g || []).concat({ id, kind, at: whole ? 0 : r3(Math.min(to.at, Math.max(0, to.scene.len - 0.4))), len: whole ? null : r3(len), props });
  if (kind === 'backdrop') to.scene.g.sort((a, b) => (a.kind === 'backdrop' ? -1 : 0) - (b.kind === 'backdrop' ? -1 : 0));
  next.lastAdded = id;
  return next;
}

export function addOverlay(tl, kind, props = {}) {
  const next = copy(tl);
  const id = mk('o');
  next.overlays = (next.overlays || []).concat({ id, kind, props });
  next.lastAdded = id;
  return next;
}

export function addSfx(tl, sound, seconds) {
  const next = copy(tl);
  const to = sceneAt(next, seconds);
  if (!to) return tl;
  const id = mk('x');
  to.scene.sfx = (to.scene.sfx || []).concat({ id, s: sound, at: r3(to.at), gain: 0 }).sort((a, b) => a.at - b.at);
  next.lastAdded = id;
  return next;
}

export function setMusic(tl, src, extra = {}) {
  const next = copy(tl);
  if (!src) { next.music = null; next.noMusic = true; }
  else { next.music = { gain: 0, ...(next.music && next.music.src === src ? next.music : {}), src, ...extra, auto: false }; delete next.noMusic; }
  return next;
}

export function setLook(tl, patch) {
  const next = copy(tl);
  next.look = { ...(next.look || {}), ...patch, grade: { ...((next.look && next.look.grade) || {}), ...(patch.grade || {}) } };
  return next;
}

/**
 * 5.1, the Caption Studio: change how the captions of the whole video are set. The change is written to the
 * timeline's own `look`, which the preview and the export are both drawn from; a setting given as '' is taken off.
 * Where the change moves the captions or the room they take (their place, size, face, how many words to a line...),
 * the captions that Rushes had moved or made smaller to keep them off a face are let go of: they are placed again,
 * from the new look, the next time the video is drawn. A caption the person placed by hand stays where they put it.
 */
export function setCaptionLook(tl, patch) {
  const change = lookChange(patch);
  if (!Object.keys(change).length) return tl;
  const next = copy(tl);
  next.look = applyLook(next.look, change);
  // (A caption style set here is the person's own: a change of intensity leaves it alone from now on.)
  delete next.look.captionBy;
  if (Object.keys(change).some((k) => SHAPING.has(k))) {
    for (const s of next.scenes) for (const g of s.g || []) {
      if (!g || g.kind !== 'caption' || !g.solved || !g.props) continue;
      for (const k of ['position', 'lift', 'x', 'y', 'size']) delete g.props[k];
      delete g.solved;
    }
  }
  return next;
}

/** Replace some scenes (by id) with others, in place. Used when an AI changes one part of the video. */
export function replaceScenes(tl, ids, scenes) {
  const next = copy(tl);
  const first = next.scenes.findIndex((s) => ids.includes(s.id));
  if (first < 0) return tl;
  next.scenes = next.scenes.filter((s) => !ids.includes(s.id));
  next.scenes.splice(Math.min(first, next.scenes.length), 0, ...scenes);
  return next;
}

// ---- 5.1: swapping one element for another ------------------------------------------------------------------------
/** Put another file in a B-roll shot: the shot keeps its place, its length and how it comes and goes. */
export function swapBrollMedia(tl, id, media) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f || f.key !== 'b' || !media || !media.id) return tl;
  const b = f.item;
  b.media = media.id; b.in = 0; b.auto = false;
  for (const k of ['find', 'miss', 'why', 'was', 'want', 'asset', 'framed', 'by2', 'sync']) delete b[k];
  if (media.kind === 'video' && Number(media.duration) > 0) b.len = r3(Math.min(b.len, Math.max(0.5, media.duration)));
  return next;
}
/**
 * Ask for another picture in a B-roll shot: the shot becomes a slot that says what to show (`words`), and remembers
 * the file it had (`was`), which is put back if nothing else is found.
 */
export function researchBroll(tl, id, words) {
  const next = copy(tl);
  const f = find(next, id);
  const q = String(words || '').trim();
  if (!f || f.key !== 'b' || !q) return tl;
  const b = f.item;
  if (b.media) b.was = b.media;
  delete b.media; delete b.miss; delete b.why; delete b.asset; delete b.framed;
  b.find = q;
  return next;
}
/**
 * A B-roll shot made a graphic: the shot goes, and an icon for what it showed (`icon`, one of the engine's own) with
 * a word or two under it (`label`) stands in its place for as long. It is drawn over the speaker, on no panel.
 */
export function brollToGraphic(tl, id, { icon = 'sparkle', label = '' } = {}) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f || f.key !== 'b') return tl;
  const b = f.item;
  f.scene.b = f.scene.b.filter((x) => x.id !== id);
  const gid = mk('g');
  f.scene.g = (f.scene.g || []).concat({ id: gid, kind: 'icon', at: r3(b.at), len: r3(Math.max(1.2, Math.min(b.len, 4))), props: { name: icon, label: String(label || '').slice(0, 40), position: 'upper' } });
  next.lastAdded = gid;
  return next;
}
/** A graphic made another kind of graphic, at the same moment and for as long: `props` are the new kind's. */
export function swapGraphic(tl, id, kind, props) {
  const next = copy(tl);
  const f = find(next, id);
  if (!f || (f.key !== 'g' && f.key !== 'overlays') || !kind || f.item.kind === kind) return tl;
  const g = f.item;
  g.kind = kind; g.props = { ...(props || {}) };
  for (const k of ['auto', 'by', 'sync', 'solved', 'module']) delete g[k];
  return next;
}
