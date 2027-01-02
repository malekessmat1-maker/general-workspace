// The edit. A video is a list of scenes; each scene owns its footage, B-roll, graphics and
// sound effects with times relative to the scene. Tracks (V1 footage, V2 B-roll, V3 graphics,
// A1 dialogue, A2 room tone, A3 music, A4 effects) are derived from the scenes, never stored.
// Pure functions only: this file runs in the render worker and on the page.

import { arrange } from './arrange.js';
import { narrationClips, replacesSpeaker } from '../voice/track.js';

export const TRACK_NAMES = { V1: 'Footage', V2: 'B-roll', V3: 'Graphics', A1: 'Voice', A2: 'Room tone', A3: 'Music', A4: 'Effects' };

// 'float' and 'tilt' are for a picture on a card (the card and pip layouts): the card bobs, or sways in depth.
export const MOTIONS = ['none', 'push', 'pull', 'punch', 'punch-in', 'pan-left', 'pan-right', 'pan-up', 'pan-down', 'drift', 'handheld', 'float', 'tilt'];
/** 6.0: how far a J-cut brings the next shot's sound in early, and an L-cut carries a shot's sound past its cut (s). */
export const J_CUT = [0.2, 1.0], L_CUT = [0.3, 1.5];
export const TRANSITIONS = ['cut', 'fade', 'flash', 'dip', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'zoom', 'whip-left', 'whip-right', 'blur', 'glitch', 'wipe-left', 'wipe-right', 'iris',
  // 4.3
  'zoom-blur', 'slide-blur', 'light-leak', 'tape-stop', 'shutter', 'spin', 'snap',
  // 4.4: a smash cut, a glitch slice, a film burn, a page turn
  'smash', 'slice', 'burn', 'page',
  // 6.0: the rest of the spec's ten (whip pan, glitch, film burn and hard cut were there): a directional camera
  // blur, a crash zoom through, a luma fade, a masking wipe, a morph cut, a paper tear
  'camera-blur', 'zoom-through', 'luma-fade', 'mask-wipe', 'morph', 'paper-tear'];
/** The spec's ten transitions (by their names in the spec) and the engine's name for each. */
export const SPEC_TRANSITIONS = { hard_cut: 'cut', whip_pan: 'whip-right', directional_blur: 'camera-blur', zoom_through: 'zoom-through', luma_fade: 'luma-fade', masking_wipe: 'mask-wipe', morph_cut: 'morph', glitch_rgb_split: 'glitch', film_burn: 'burn', paper_tear: 'paper-tear' };
// 4.3: glass (a rounded card on a frosted panel), blurfill (the whole picture over a blurred copy of itself),
// split-left and split-right (a wide frame shared half and half, with a fine line between: the compare framing).
export const LAYOUTS = ['full', 'pip', 'split-top', 'split-bottom', 'card', 'glass', 'blurfill', 'split-left', 'split-right',
  // 4.4: react (the picture full, the speaker in a corner window), print, panel, screen
  'react', 'print', 'panel', 'screen',
  // 5.1: where a logo or a brand mark goes: a floating badge, a corner mark, a card at the lower third, an end card.
  // In each it is drawn whole, at a little over half of the place, with clear room round it (media/classify.js LOGO).
  'logo', 'logo-corner', 'logo-card', 'logo-end'];
export const LOGO_LAYOUTS = ['logo', 'logo-corner', 'logo-card', 'logo-end'];
/** How a picture is fitted, from whatever word was used for it. Nothing maps to stretching. */
export function fitOf(v) {
  const t = String(v || '').toLowerCase();
  return /contain|letterbox|fit|whole|all|pad|blur/.test(t) && !/cover/.test(t) ? 'contain' : 'cover';
}

let seq = 0;
export function newId(prefix = 'c') {
  seq = (seq + 1) % 1e6;
  return prefix + Date.now().toString(36).slice(-5) + seq.toString(36);
}

const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const even = (n) => Math.max(2, Math.round(n / 2) * 2);

export function emptyTimeline(o = {}) {
  return {
    v: 2,
    fps: o.fps || 30,
    width: o.width || 1080,
    height: o.height || 1920,
    style: o.style || 'clean',
    look: o.look || null,
    music: null,
    overlays: [],
    scenes: [],
    modules: {},
  };
}

/** A whole-video code composition (a v1 take or a template) as a one-scene timeline. */
export function timelineFromCode(code, meta, props, moduleId = 'main') {
  const fps = meta.fps || 30;
  const tl = emptyTimeline({ fps, width: meta.width, height: meta.height });
  tl.modules[moduleId] = { code };
  tl.scenes.push({
    id: 's1', name: meta.title || 'Video', len: (meta.durationInFrames || fps * 5) / fps,
    a: null, b: [], sfx: [],
    g: [{ id: 'g1', kind: 'code', module: moduleId, at: 0, len: null, props: props || null }],
  });
  tl.poster = meta.poster;
  // 4.2: the composition's own sound design, in seconds: the editor's pass places these instead of a whoosh on
  // every change of scene.
  if (Array.isArray(meta.sound) && meta.sound.length) tl.sound = meta.sound.map(([f, s, w]) => ({ t: Math.round((f / fps) * 1000) / 1000, s, w: w == null ? 6 : w }));
  return tl;
}

/** True when the timeline is just one custom-code graphic (the v1 shape). */
export function isCodeOnly(tl) {
  return !!tl && tl.scenes.length === 1 && !tl.scenes[0].a && !(tl.scenes[0].b || []).length && (tl.scenes[0].g || []).length === 1 && tl.scenes[0].g[0].kind === 'code';
}

/** Start frame and length of every scene. */
export function sceneSpans(tl) {
  const fps = tl.fps || 30;
  const out = [];
  let at = 0;
  for (const s of tl.scenes || []) {
    const dur = Math.max(1, Math.round(num(s.len, 1) * fps));
    out.push({ id: s.id, name: s.name || '', from: at, dur });
    at += dur;
  }
  return out;
}

export function totalFrames(tl) {
  const spans = sceneSpans(tl);
  return spans.length ? spans[spans.length - 1].from + spans[spans.length - 1].dur : 1;
}

function tr(t) {
  if (!t || !t.type || t.type === 'cut') return null;
  return { type: String(t.type), dur: clamp(num(t.dur, 0.3), 0.04, 2) };
}

/**
 * Derive the tracks. Every clip gets absolute frames (`from`, `dur`), its owning scene and a stable id.
 * `media` maps media ids to { kind, duration, hasAudio } so stills and silent clips are handled.
 */
export function flatten(tl, media = {}) {
  const fps = tl.fps || 30;
  const spans = sceneSpans(tl);
  const total = totalFrames(tl);
  const F = (sec) => Math.round(sec * fps);
  const out = { fps, width: even(tl.width || 1080), height: even(tl.height || 1920), duration: total, seed: typeof tl.seed === 'string' ? tl.seed : '', shake: !!(tl.asked && tl.asked.shake), sway: !!(tl.asked && Array.isArray(tl.asked.moves) && tl.asked.moves.includes('float')), style: tl.style || 'clean', look: tl.look || null, safeZone: typeof tl.safeZone === 'string' ? tl.safeZone : '', rtl: tl.rtl === true, audioMix: tl.audioMix && typeof tl.audioMix === 'object' ? tl.audioMix : null, sfxGain: clamp(num(tl.sfxGain, 0), -24, 12), scenes: spans, V1: [], V2: [], V3: [], A1: [], A2: [], A3: [], A4: [], hush: [] };
  (tl.scenes || []).forEach((s, i) => {
    const span = spans[i];
    const a = s.a;
    // A beat of quiet before a reveal: the music drops out just ahead of this scene.
    if (s.hush > 0 && span.from > 0) { const len = clamp(num(s.hush, 0.6), 0.2, 1.5); out.hush.push({ at: Math.max(0, span.from / fps - len), len }); }
    if (a && a.media) {
      const m = media[a.media] || {};
      out.V1.push({
        id: s.id + ':a', scene: s.id, track: 'V1', from: span.from, dur: span.dur, media: a.media, kind: m.kind || 'video',
        // 6.0: a match on action (a.match, 2 to 5 frames) starts the incoming shot that many frames earlier in the action, so the
        // movement carries across the cut instead of jumping.
        in: Math.max(0, num(a.in, 0) - (num(a.match, 0) >= 2 ? clamp(Math.round(num(a.match, 0)), 2, 5) / fps * clamp(num(a.speed, 1), 0.1, 8) : 0)), speed: clamp(num(a.speed, 1), 0.1, 8), fit: fitOf(a.fit), focus: a.focus || null,
        motion: a.motion || 'none', scale: num(a.scale, 1), zooms: a.zooms || null, shakes: a.shakes || null, layout: a.layout || 'full', tIn: tr(a.tIn), bg: s.bg || null, faces: a.faces || null, facesBy: a.facesBy || null, aim: a.aim || null, cap: num(a.cap, 0) || null, autoScale: !!a.autoScale, asset: a.asset || null, tone: a.tone || null,
      });
      // (6.1: Clone & Replace takes the speaker's own voice out; the narration speaks their lines instead.)
      if (m.kind !== 'image' && m.hasAudio !== false && !a.mute && !replacesSpeaker(tl)) {
        // 6.0: a J-cut lets the sound in 200 to 1000 ms early, an L-cut carries it 300 to 1500 ms past the cut.
        const jl = (v, lo, hi) => { const n = num(v, 0); return n <= 0.05 ? 0 : clamp(n, lo, hi); };
        const lead = jl(a.lead, J_CUT[0], J_CUT[1]), tail = jl(a.tail, L_CUT[0], L_CUT[1]);
        const speed = clamp(num(a.speed, 1), 0.1, 8);
        const srcIn = Math.max(0, num(a.in, 0) - lead * speed);
        const realLead = (num(a.in, 0) - srcIn) / speed;
        out.A1.push({
          id: s.id + ':a1', scene: s.id, track: 'A1', from: Math.max(0, span.from - F(realLead)), dur: span.dur + F(realLead) + F(tail),
          media: a.media, in: srcIn, speed, gain: num(a.gain, 0), kind: 'media',
        });
      }
    }
    for (const b of s.b || []) {
      if (!b || !b.media) continue;
      const m = media[b.media] || {};
      const from = clamp(span.from + F(num(b.at, 0)), 0, total - 1);
      const dur = clamp(F(num(b.len, 2.5)), 1, total - from);
      out.V2.push({
        id: b.id, scene: s.id, track: 'V2', from, dur, media: b.media, kind: m.kind || 'video',
        in: Math.max(0, num(b.in, 0)), speed: clamp(num(b.speed, 1), 0.1, 8), fit: fitOf(b.fit), focus: b.focus || null,
        motion: b.motion || 'push', scale: num(b.scale, 1), zooms: b.zooms || null, shakes: b.shakes || null, layout: b.layout || 'full', tIn: tr(b.tIn), tOut: tr(b.tOut), faces: b.faces || null, facesBy: b.facesBy || null, aim: b.aim || null, cap: num(b.cap, 0) || null, asset: b.asset || null, tone: b.tone || null, autoLogo: !!b.autoLogo, loop: num(b.loop, 0),
      });
      if (b.audio && m.kind !== 'image' && m.hasAudio !== false) {
        out.A2.push({ id: b.id + ':nat', scene: s.id, track: 'A2', from, dur, media: b.media, in: Math.max(0, num(b.in, 0)), speed: clamp(num(b.speed, 1), 0.1, 8), gain: num(b.gain, -22), kind: 'media' });
      }
    }
    for (const g of s.g || []) {
      if (!g || !g.kind) continue;
      const from = clamp(span.from + F(num(g.at, 0)), 0, total - 1);
      const dur = clamp(g.len == null ? span.dur - (from - span.from) : F(g.len), 1, total - from);
      // `under`: drawn beneath the pictures instead of over them (a moving backdrop behind a picture on a card).
      // Who made it (`auto`, `by`) and whether it keeps time with the voice (`sync`): arrange() decides by them which
      // graphic gives way when two would clash.
      // 4.6: `skip` (seconds) starts a custom graphic part of the way into itself: a template's demo shows several of its moments.
      // 5.1: captions set BEHIND the speaker by the look (the Caption Studio's "Behind-Subject 3D Depth"): each
      // caption is one of the words-behind-the-person, unless it says for itself that it is not.
      const capBehind = g.kind === 'caption' && tl.look && tl.look.captionBehind === true && !(g.props && (g.props.behind === false || g.props.mode));
      out.V3.push({ id: g.id, scene: s.id, track: 'V3', from, dur, kind: g.kind, module: g.module || null, props: capBehind ? { ...(g.props || {}), behind: true } : g.props || null, ...(g.kind === 'code' && num(g.skip, 0) > 0 ? { skip: F(num(g.skip, 0)) } : null), ...(g.kind === 'code' && g.cam && typeof g.cam === 'object' ? { cam: g.cam } : null), ...(g.under ? { under: true } : null), ...(g.auto ? { auto: true } : null), ...(g.by ? { by: String(g.by) } : null), ...(g.sync ? { sync: true } : null),
        // 5.0: `behind`: drawn between the picture and the person cut out of it (runtime.js): words behind the speaker.
        ...((g.props && g.props.behind === true) || capBehind ? { behind: true } : null) });
    }
    for (const x of s.sfx || []) {
      if (!x || !x.s) continue;
      const from = clamp(span.from + F(num(x.at, 0)), 0, total - 1);
      // `lv`: the level the effect's peak is brought to in the mix (dBFS), before its own gain. Absent: as it is made.
      out.A4.push({ id: x.id, scene: s.id, track: 'A4', from, dur: 0, s: String(x.s), gain: num(x.gain, 0), variant: num(x.v, 0), auto: !!x.auto, kind: 'sfx', ...(x.lv != null && isFinite(Number(x.lv)) ? { lv: Number(x.lv) } : {}) });
    }
    if (s.vo && s.vo.media) {
      const from = clamp(span.from + F(num(s.vo.at, 0)), 0, total - 1);
      out.A1.push({ id: s.id + ':vo', scene: s.id, track: 'A1', from, dur: total - from, media: s.vo.media, in: num(s.vo.in, 0), speed: 1, gain: num(s.vo.gain, 0), kind: 'media', whole: true });
    }
  });
  for (const o of tl.overlays || []) {
    if (!o || !o.kind) continue;
    out.V3.push({ id: o.id, scene: null, track: 'V3', from: 0, dur: total, kind: o.kind, module: o.module || null, props: o.props || null, overlay: true, ...(o.under ? { under: true } : null), ...(o.by ? { by: String(o.by) } : null) });
  }
  // 6.1: the narration (tl.voice, src/voice/track.js): each line's synthesized take on A1, where the voice is, so
  // it goes through A1_dialogue and the bed ducks under it exactly as under a person speaking.
  for (const c of narrationClips(tl)) {
    const from = clamp(F(c.at), 0, Math.max(0, total - 1));
    out.A1.push({ id: c.id, scene: null, track: 'A1', from, dur: Math.max(1, Math.min(F(c.seconds), total - from)), media: c.media, in: 0, speed: 1, gain: c.gain, kind: 'media', narration: true });
  }
  if (tl.music && tl.music.src) {
    out.A3.push({ id: 'music', scene: null, track: 'A3', from: 0, dur: total, src: String(tl.music.src), variant: num(tl.music.variant, 0), in: Math.max(0, num(tl.music.in, 0)), gain: num(tl.music.gain, 0), fadeOut: num(tl.music.fadeOut, 1.2), kind: 'music' });
  }
  // Room tone runs under everything so a cut never drops to digital silence.
  if (tl.roomTone !== false && (out.A1.length || out.A3.length || out.A4.length)) {
    out.A2.push({ id: 'roomtone', scene: null, track: 'A2', from: 0, dur: total, s: 'bed:' + (typeof tl.roomTone === 'string' ? tl.roomTone : 'room'), gain: num(tl.roomToneGain, 0), kind: 'tone' });
  }
  // Last: one layer of captions at every frame, and words clear of each other, of faces and of the captions
  // (engine/arrange.js). Every render path flattens, so every frame drawn anywhere has been through this.
  return arrange(out, media, { layout: tl.arrange !== false });
}

/** Source time (seconds) shown by a media clip at a timeline frame. */
export function sourceTime(clip, frame, fps) {
  const t = clip.in + ((frame - clip.from) / fps) * clip.speed;
  // A clip that loops (an animated GIF) starts again when it runs out.
  return clip.loop > 0.2 ? t % clip.loop : t;
}

/** Find where a clip lives in the stored timeline: { scene, list, index, item }. */
export function locate(tl, id) {
  if (!id) return null;
  for (const s of tl.scenes || []) {
    if (id === s.id + ':a' || id === s.id + ':a1') return { scene: s, key: 'a', item: s.a };
    for (const key of ['b', 'g', 'sfx']) {
      const list = s[key] || [];
      const i = list.findIndex((c) => c && c.id === id);
      if (i >= 0) return { scene: s, key, list, index: i, item: list[i] };
    }
  }
  const oi = (tl.overlays || []).findIndex((o) => o && o.id === id);
  if (oi >= 0) return { scene: null, key: 'overlays', list: tl.overlays, index: oi, item: tl.overlays[oi] };
  if (id === 'music') return { scene: null, key: 'music', item: tl.music };
  return null;
}

/** Scenes that overlap a time range given in seconds. */
export function scenesInRange(tl, t0, t1) {
  const fps = tl.fps || 30;
  return sceneSpans(tl).filter((s) => s.from / fps < t1 && (s.from + s.dur) / fps > t0).map((s) => s.id);
}

/** Every media id the timeline uses. */
export function usedMedia(tl) {
  const ids = new Set();
  for (const s of tl.scenes || []) {
    if (s.a && s.a.media) ids.add(s.a.media);
    for (const b of s.b || []) if (b && b.media) ids.add(b.media);
    if (s.vo && s.vo.media) ids.add(s.vo.media);
  }
  for (const c of narrationClips(tl)) ids.add(c.media);
  if (tl.music && typeof tl.music.src === 'string' && tl.music.src.startsWith('media:')) ids.add(tl.music.src.slice(6));
  return [...ids];
}

// 4.4: the faces the kit picks by itself for a surface (kit-base surface()) or a caption mode (kit.jsx faceFor()),
// which the look does not name: a newsroom bar sets its words in Bebas Neue whatever the video's heading is.
const SURFACE_FONTS = { banner: ['Bebas Neue'], mono: ['Space Mono'], terminal: ['JetBrains Mono'], comic: ['Bangers'], tape: ['Permanent Marker'] };
const CAPTION_FONTS = { condensed: ['Bebas Neue'], serif: ['Instrument Serif'], typewriter: ['Space Mono'], bubble: ['Bangers'] };

/** All the words on screen, for loading the right fonts (and the faces the look's surface and captions call for). */
export function timelineText(tl) {
  const L = tl.look || {};
  const parts = [JSON.stringify(L)];
  const modes = new Set([L.captionMode]);
  const texts = new Set([L.text]);
  const note = (g) => { const p = g.props || {}; parts.push(JSON.stringify(p)); if (g.kind === 'caption' && p.mode) modes.add(p.mode); if (p.surface) texts.add(p.surface); };
  for (const s of tl.scenes || []) for (const g of s.g || []) note(g);
  for (const o of tl.overlays || []) note(o);
  for (const m of Object.values(tl.modules || {})) parts.push(m.code || '');
  parts.push([...[...texts].flatMap((t) => SURFACE_FONTS[t] || []), ...[...modes].flatMap((m) => CAPTION_FONTS[m] || [])].join(', '));
  return parts.join('\n');
}
