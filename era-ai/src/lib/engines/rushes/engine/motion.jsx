// The motion-design primitives a composition can import from 'rushes' (4.2). The starter templates are built
// from these, so seventy-odd templates share one set of parts instead of carrying seventy copies of them:
// words that slam or rise, letters that flap or scramble, typing, counters, rings, lines that draw, marker
// scribbles, paper, tape, grain, scanlines, halftone, rays, speed lines, confetti, phones, windows, cursors,
// chat bubbles, stars, avatars, starbursts, marquees, reels, grids and aurora light. Each is a pure function of
// the frame, sized by the caller, and every word it draws comes from what it is given.
import { h, useCurrentFrame, useVideoConfig } from './jsx.js';
import { shakeAt, CALM } from '../edit/calm.js';
import { Easing, random, spring } from './anim.js';
import { interpolate, easing as curveOf, springConfig, minJerk } from './motionmath.js';
import { safeFor } from './safezones.js';
import { measureText } from './text.js';
import { ICONS, iconName } from './icons.js';

const View = 'View', Text = 'Text', Svg = 'Svg', Path = 'Path', Rect = 'Rect', Circle = 'Circle', Polygon = 'Polygon', Line = 'Line';

const n = (v, d = 0) => { const x = Number(v); return Number.isFinite(x) ? x : d; };
const lim = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const str = (v) => (v == null ? '' : String(v));
const hashOf = (s) => { let x = 2166136261; const t = String(s); for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };

// ---- time, feel and the stage ------------------------------------------------------------------------------

/** One of `list`, picked by the take's seed. With no seed (the template as designed) the first. */
export function vary(seed, key, list) {
  if (!Array.isArray(list) || !list.length) return undefined;
  if (!seed) return list[0];
  // (Mixed after hashing: seeds that differ in a letter or two must not land on the same choice.)
  let h = hashOf(String(seed) + ':' + key);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return list[(h >>> 0) % list.length];
}
/** A number in [0, 1) from the seed and a key: the same on every frame. */
export const chance = (seed, key) => random(String(seed || 'rushes') + ':' + key);

// ---- colour ------------------------------------------------------------------------------------------------

const hex6 = (c) => {
  const h = str(c).trim().replace('#', '');
  const v = h.length === 3 || h.length === 4 ? h.slice(0, 3).split('').map((x) => x + x).join('') : h.slice(0, 6);
  return /^[0-9a-fA-F]{6}$/.test(v) ? v : '888888';
};
/** A colour see-through: tint('#FF0000', 0.2) -> '#FF000033'. */
export const tint = (c, a = 0.5) => '#' + hex6(c) + Math.round(lim(n(a, 0.5), 0, 1) * 255).toString(16).padStart(2, '0');
/** A colour mixed towards black (k < 0) or white (k > 0): shade('#3366FF', -0.3) is 30% darker. */
export function shade(c, k = -0.2) {
  const v = hex6(c), t = lim(n(k, 0), -1, 1);
  const ch = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)).map((x) => Math.round(t < 0 ? x * (1 + t) : x + (255 - x) * t));
  return '#' + ch.map((x) => x.toString(16).padStart(2, '0')).join('');
}

// How a spring feels, by name. Each template picks the physics that suits it.
const FEEL = {
  // 6.0: each feel is one of the spec's five springs (a template's seed still picks between different ones).
  snappy: { damping: 14, stiffness: 190 }, bouncy: { damping: 8, stiffness: 150 }, heavy: { damping: 13, stiffness: 250, mass: 1.5 },
  soft: { damping: 22, stiffness: 80 }, elastic: { damping: 5.5, stiffness: 130 }, stiff: { damping: 30, stiffness: 320 }, lazy: { damping: 18, stiffness: 46 },
  punch: { damping: 10, stiffness: 320, mass: 0.8 },
  // 6.0: the five named springs of the spec (engine/motionmath.js). (A template's own feels above are kept as they
  // were written: a template is code someone wrote, its seed picks between them, and Rushes' own graphics in
  // engine/kit*.jsx use only the five.)
  criticalUI: springConfig('criticalUI'), crispSettle: springConfig('crispSettle'), captionPop: springConfig('captionPop'), bouncyDefault: springConfig('bouncy'), docDrift: springConfig('docDrift'),
};
/** A spring from 0 to 1 that starts at frame `at`. feel: snappy, bouncy, heavy, soft, elastic, stiff, lazy, punch (or a config). */
export function pop(frame, at = 0, feel = 'snappy') {
  const { fps } = useVideoConfig();
  return spring({ frame, fps, delay: at, config: typeof feel === 'object' ? feel : FEEL[feel] || FEEL.snappy });
}
const EASE = {
  // 6.0: the named curves are the curves the spec's Béziers stand for (easeOutCubic, easeOutExpo, easeInOutCubic,
  // easeInOutExpo, easeOutBack), drawn exactly as templates were written against them; the spec's own (decelerate,
  // accelerate, the strong overshoot, the anticipation, minimum jerk) are here by name too. "linear" stays straight:
  // templates use it for what the spec allows to run straight, a progress or timer bar and a steady drift.
  out: Easing.out(Easing.cubic), in: Easing.cubic, inOut: Easing.inOut(Easing.cubic), expo: Easing.out(Easing.exp), expoIn: Easing.exp,
  expoInOut: Easing.inOut(Easing.exp), back: Easing.out(Easing.back(1.7)), sine: Easing.inOut(Easing.sin), linear: Easing.linear,
  backStrong: curveOf('easeOutBackStrong'), inBack: curveOf('easeInBack'),
  decelerate: curveOf('emphasizedDecelerate'), accelerate: curveOf('emphasizedAccelerate'), minJerk: (t) => minJerk(0, 1, t, 1),
  bounce: Easing.bounce, quart: Easing.out(Easing.poly(4)), circ: Easing.out(Easing.circle),
};
/** From `from` to `to` between frames a and b, with an easing by name (out, in, inOut, expo, back, sine, bounce, linear...). */
export function ease(frame, a, b, kind = 'out', from = 0, to = 1) {
  if (!(b > a)) return frame >= a ? to : from;
  return interpolate(frame, [a, b], [from, to], { easing: EASE[kind] || EASE.out });
}
/**
 * A jolt that dies away: { x, y, r } in pixels and degrees, from frame `at`.
 *
 * 5.0.1: nothing, unless the person's words asked for a shake (the video's config says so: `shake`). Then it is
 * the one micro-shake Rushes has (edit/calm.js): at most 3 pixels of a frame 1080 wide, for at most 180 ms,
 * dying away exponentially, the same every time a frame is drawn, and it never turns anything. `dur` and `amp`
 * are still taken, so a template written for the old jolt (twelve of them call this: up to 24 pixels of noise,
 * new on every frame, for up to half a second) needs no change; they can only make it shorter or weaker.
 */
export function shake(frame, at, dur, amp, key = 's') {
  const t = frame - at;
  const cfg = useVideoConfig();
  if (!cfg.shake || t < 0 || t > dur) return { x: 0, y: 0, r: 0 };
  const k = (cfg.width || 1080) / 1080;
  const d = shakeAt(t / (cfg.fps || 30), Math.min(CALM.shakePx, Math.abs(Number(amp) || 0) / k), random(String(key)) * 6.283);
  return { x: d.x * k, y: d.y * k, r: 0 };
}
/**
 * A slow, endless sway: sin at `speed` turns per second, scaled to `amount`.
 *
 * 5.1: nothing, unless the person's words asked for things to float (the video's config says so: `sway`). Forty-
 * eight of the built-in templates move a title, a card or a whole layer up and down or side to side with this for
 * as long as they are on screen; with captions and a speaker under them that read as a picture that never holds
 * still. They now come in and rest. A template needs no change: it gets 0 back and its transform is a no-op.
 */
export function drift(frame, speed = 0.2, amount = 1, phase = 0) {
  const cfg = useVideoConfig();
  if (!cfg.sway) return 0;
  return Math.sin(((frame / cfg.fps) * speed + phase) * Math.PI * 2) * amount;
}
/** Frames held in steps of `every`, for the jerky charm of stop motion. */
export const stepped = (frame, every = 2) => Math.floor(frame / every) * every;

/**
 * The frame and where things may go: { f, fps, N, W, H, u (a hundredth of the short side), portrait, wide,
 * square, seed, safe: { t, r, b, l } (margins kept clear: in a tall video the parts the apps cover), box: the
 * rest { x, y, w, h }, vary(key, list) }.
 */
export function useStage() {
  const f = useCurrentFrame();
  const c = useVideoConfig();
  const W = c.width, H = c.height;
  const u = Math.min(W, H) / 100;
  const portrait = H > W * 1.2, wide = W > H * 1.2;
  // 6.0: the take's safe-zone profile, as everything else places by it (engine/safezones.js).
  // (It keeps clear of both: the take's profile and the margins templates have always kept, so a template made
  // before 6.0 still passes the checks of where the apps' buttons are.)
  const sz = safeFor({ width: W, height: H, safeZone: c.safeZone, rtl: c.rtl });
  const old = portrait ? { t: H * 0.12, r: W * 0.13, b: H * 0.19, l: W * 0.08 } : wide ? { t: H * 0.08, r: W * 0.065, b: H * 0.09, l: W * 0.065 } : { t: H * 0.075, r: W * 0.075, b: H * 0.075, l: W * 0.075 };
  // (With no profile chosen, a template keeps the box it was written for, which is within a few pixels of Universal
  // Organic; with one chosen, it keeps clear of that profile as well.)
  const z = c.safeZone ? sz.raw : { top: 0, right: 0, bottom: 0, left: 0 };
  const safe = { t: Math.max(old.t, z.top), r: Math.max(old.r, z.right), b: Math.max(old.b, z.bottom), l: Math.max(old.l, z.left) };
  const seed = str(c.seed);
  return {
    f, fps: c.fps, N: c.durationInFrames, W, H, u, portrait, wide, square: !portrait && !wide, seed, safe,
    // 5.1: true only when the person asked for things to float; a template's endless sway reads it (see drift).
    sway: !!c.sway,
    box: { x: safe.l, y: safe.t, w: W - safe.l - safe.r, h: H - safe.t - safe.b },
    vary: (key, list) => vary(seed, key, list),
  };
}

/**
 * The safe box as a flex column: what is put in it stays clear of the parts the apps cover. props: justify,
 * align, gap, style (added last), children.
 */
export function Content(p) {
  const { box } = useStage();
  return <View style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, justifyContent: p.justify || 'center', alignItems: p.align || 'stretch', ...(p.gap != null ? { gap: p.gap } : {}), ...(p.style || {}) }}>{p.children}</View>;
}

// ---- words -------------------------------------------------------------------------------------------------

/**
 * Lines of words; words between *stars* are marked. A mark can span several words (*like this one*) and
 * ends at the word that closes it.
 */
function parse(text, upper) {
  const out = [];
  let k = 0;
  let open = false;
  for (const raw of str(text).split('\n')) {
    const words = [];
    for (const w of raw.split(/\s+/).filter(Boolean)) {
      const clean = w.replace(/\*/g, '');
      if (!clean) continue;
      const starts = w.startsWith('*');
      if (starts) open = true;
      const marked = open;
      if (open && /\*[.,!?:;'")\]]*$/.test(w) && (!starts || w.replace(/[.,!?:;'")\]]*$/, '').length > 1)) open = false;
      words.push({ text: upper ? clean.toUpperCase() : clean, marked, k: k++ });
    }
    if (words.length) out.push(words);
  }
  return { lines: out, count: k };
}
/** For each word of a text, whether it is marked with *stars* (as Words reads them). */
export const markedWords = (text) => parse(text).lines.flat().map((w) => w.marked);
/** The words without their marks, as one line each. */
export const plain = (text) => str(text).replace(/\*/g, '');

/**
 * The largest font size (at most `max`) at which `text` fits `width` in `lines` lines with no word broken.
 * opts: { font, weight, spacing, upper, lh, min }
 */
export function fitSize(text, width, max, lines = 2, opts = {}) {
  const t = plain(text).trim();
  if (!t || !(width > 0)) return max;
  const base = { fontFamily: opts.font || 'Inter', fontWeight: opts.weight || 700, letterSpacing: opts.spacing || 0, textTransform: opts.upper ? 'uppercase' : 'none', lineHeight: opts.lh || 1.05 };
  const words = t.split(/\s+/);
  const ok = (s) => {
    const st = { ...base, fontSize: s, letterSpacing: (opts.spacing || 0) * (s / 100) };
    for (const w of words) if (measureText(w, st).width > width) return false;
    let count = 0;
    for (const line of t.split('\n')) count += measureText(line, { ...st, maxWidth: width }).lines || 1;
    return count <= lines;
  };
  let lo = opts.min || 8, hi = max;
  if (ok(hi)) return hi;
  for (let i = 0; i < 14 && hi - lo > 0.5; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return Math.floor(lo);
}

/**
 * Words that arrive one after another. props: text (a word between *stars* is marked; \n breaks a line),
 * size, font, weight, color, upper, spacing (px), lh, align (left, center, right), start, stagger (frames),
 * fx (rise, drop, slam, pop, fade, blur, slide, stretch, flip, wave, type, none), feel (a spring by name),
 * accent (colour of a marked word), mark (color, bg, underline, box), markInk (text on a bg mark), italic,
 * shadow (textShadow), stroke ([width, colour]), exitAt + exitFx (fade, drop, slide), maxWidth, style, gap.
 */
export function Words(p) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = n(p.size, 60);
  const { lines } = parse(p.text, p.upper);
  const fx = p.fx || 'rise';
  const stagger = n(p.stagger, 4);
  const start = n(p.start, 0);
  const align = p.align || 'left';
  const justify = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
  const feel = p.feel || (fx === 'slam' ? 'punch' : fx === 'pop' ? 'bouncy' : 'snappy');
  const lh = n(p.lh, 1.05);
  const gap = p.gap != null ? n(p.gap) : size * 0.26;
  const exitAt = p.exitAt != null ? n(p.exitAt) : null;
  const textStyle = {
    fontFamily: p.font || 'Inter', fontSize: size, fontWeight: p.weight || 800, color: p.color || '#FFFFFF', lineHeight: lh,
    letterSpacing: n(p.spacing, 0), fontStyle: p.italic ? 'italic' : 'normal',
    ...(p.shadow ? { textShadow: p.shadow } : {}), ...(Array.isArray(p.stroke) ? { strokeWidth: p.stroke[0], strokeColor: p.stroke[1] } : {}),
  };
  const word = (w) => {
    const at = start + w.k * stagger;
    const s = fx === 'none' ? 1 : fx === 'fade' || fx === 'blur' || fx === 'type' ? interpolate(f, [at, at + (fx === 'type' ? 1 : 10)], [0, 1], { easing: EASE.out }) : spring({ frame: f, fps, delay: at, config: FEEL[feel] || FEEL.snappy });
    const o = Math.min(1, s * 1.6);
    let ex = 0;
    if (exitAt != null) ex = interpolate(f, [exitAt + w.k * 2, exitAt + w.k * 2 + 10], [0, 1], { easing: EASE.in });
    const tf = [];
    let opacity = 1, clip = false, filter;
    if (fx === 'rise') { tf.push({ translateY: (1 - s) * size * 1.08 }); clip = true; }
    else if (fx === 'drop') { tf.push({ translateY: -(1 - s) * size * 1.08 }); clip = true; }
    else if (fx === 'slam') { tf.push({ scale: 1 + (1 - s) * 1.4 }); opacity = o; }
    else if (fx === 'pop') { tf.push({ scale: Math.max(0, s) }); opacity = o; }
    else if (fx === 'fade') { tf.push({ translateY: (1 - s) * size * 0.25 }); opacity = s; }
    else if (fx === 'blur') { filter = s < 0.995 ? `blur(${(1 - s) * size * 0.18}px)` : undefined; opacity = s; tf.push({ scale: 1.08 - 0.08 * s }); }
    else if (fx === 'slide') { tf.push({ translateX: (1 - s) * -size * 1.2 }); opacity = o; }
    else if (fx === 'stretch') { tf.push({ scaleY: Math.max(0.001, s) }); opacity = o; }
    else if (fx === 'flip') { opacity = o; }
    else if (fx === 'type') { opacity = f >= at ? 1 : 0; }
    // 5.1: a wave is one ripple as the word lands (it dies away in about half a second); it used to keep every
    // word bobbing for as long as the line was up.
    if (fx === 'wave') { const since = Math.max(0, (f - at) / fps); tf.push({ translateY: (1 - s) * size * 0.9 + Math.sin(since * 9) * size * 0.06 * Math.exp(-since * 5) }); opacity = o; }
    if (ex > 0) {
      const xf = p.exitFx || 'fade';
      if (xf === 'drop') tf.push({ translateY: ex * size * 1.3 });
      else if (xf === 'slide') tf.push({ translateX: ex * size * 1.5 });
      opacity *= 1 - ex;
    }
    const mk = w.marked ? (p.mark || 'color') : '';
    const color = mk === 'color' || mk === 'underline' || mk === 'box' ? p.accent || textStyle.color : mk === 'bg' ? p.markInk || textStyle.color : textStyle.color;
    const markIn = mk ? interpolate(f, [at + 4, at + 14], [0, 1], { easing: EASE.out }) : 0;
    const inner = (
      <View style={{ transform: tf, opacity, filter, transformOrigin: fx === 'stretch' ? 'center bottom' : 'center center', ...(fx === 'flip' ? { tilt: [(1 - s) * 85, 0], tiltDepth: 3 } : {}) }}>
        {mk === 'bg' ? <View style={{ position: 'absolute', left: -size * 0.12, right: -size * 0.12, top: size * 0.04, bottom: size * 0.02, backgroundColor: p.accent, borderRadius: size * 0.06, transform: [{ scaleX: markIn }], transformOrigin: 'left center' }} /> : null}
        {mk === 'box' ? <View style={{ position: 'absolute', left: -size * 0.1, right: -size * 0.1, top: 0, bottom: 0, borderWidth: Math.max(2, size * 0.05), borderColor: p.accent, borderRadius: size * 0.1, opacity: markIn }} /> : null}
        <Text style={{ ...textStyle, color, ...(p.wordStyle || {}) }}>{w.text}</Text>
        {mk === 'underline' ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: size * 0.02, height: Math.max(3, size * 0.08), backgroundColor: p.accent, borderRadius: size * 0.04, transform: [{ scaleX: markIn }], transformOrigin: 'left center' }} /> : null}
      </View>
    );
    return clip ? <View key={w.k} style={{ overflow: 'hidden', paddingBottom: size * 0.1, paddingTop: size * 0.04, paddingHorizontal: size * 0.03, marginBottom: -size * 0.1 }}>{inner}</View> : <View key={w.k}>{inner}</View>;
  };
  return (
    <View style={{ gap: size * Math.max(0, lh - 1) + size * 0.02, ...(p.maxWidth ? { maxWidth: p.maxWidth } : {}), ...(p.style || {}) }}>
      {lines.map((ws, i) => <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: justify, alignItems: 'flex-end', columnGap: gap, rowGap: size * Math.max(0, lh - 1) }}>{ws.map(word)}</View>)}
    </View>
  );
}

// ---- letters -----------------------------------------------------------------------------------------------

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@';
/**
 * Characters that arrive one at a time. props: text, size, font, weight, color, upper, spacing, start, stagger,
 * fx (rise, pop, wave, scramble, flap, slot), settle (frames a scramble, flap or slot keeps turning), cell (tile
 * colour for flap), cellInk, accent (colour while turning), salt (what the turning characters are drawn from), align, style.
 */
export function Letters(p) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = n(p.size, 60);
  const text = p.upper ? str(p.text).toUpperCase() : str(p.text);
  const fx = p.fx || 'rise';
  const start = n(p.start, 0), stagger = n(p.stagger, 2), settle = n(p.settle, 14);
  const key = str(p.salt || 'l');
  const base = { fontFamily: p.font || 'DM Mono', fontSize: size, fontWeight: p.weight || 700, color: p.color || '#FFFFFF', letterSpacing: n(p.spacing, 0), lineHeight: 1.1 };
  const words = text.split(' ');
  let k = 0;
  const cellW = size * 0.72, cellH = size * 1.28;
  const ch = (c) => {
    const i = k++;
    const at = start + i * stagger;
    const t = f - at;
    if (fx === 'flap') {
      const done = t >= settle;
      const turn = Math.floor(Math.max(0, t) / 2);
      const shown = t < 0 ? ' ' : done ? c : GLYPHS[hashOf(key + i + ':' + turn) % GLYPHS.length];
      const flip = !done && t >= 0 ? 0.55 + 0.45 * ((Math.max(0, t) % 2) / 2) : t >= settle && t < settle + 3 ? 0.7 + 0.1 * (t - settle) : 1;
      return (
        <View key={i} style={{ width: cellW, height: cellH, borderRadius: size * 0.1, backgroundColor: p.cell || '#16181D', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <Text style={{ ...base, color: done ? base.color : p.accent || base.color, transform: [{ scaleY: flip }] }}>{shown}</Text>
          <View style={{ position: 'absolute', left: 0, right: 0, top: cellH / 2 - 1, height: 2, backgroundColor: 'rgba(0,0,0,0.55)' }} />
        </View>
      );
    }
    if (fx === 'slot') {
      // A column of turning characters: only the last one is meant to be read.
      const sp = interpolate(t, [0, settle], [0, 1], { easing: EASE.expo });
      const rows = 7;
      const y = -(rows - 1) * cellH * sp;
      return (
        <View key={i} style={{ width: cellW, height: cellH, overflow: 'hidden', alignItems: 'center' }}>
          <View style={{ transform: [{ translateY: y }] }}>
            {Array.from({ length: rows }, (_, r) => { const last = r === rows - 1; return <View key={r} style={{ height: cellH, justifyContent: 'center', alignItems: 'center' }}><Text style={{ ...base, opacity: last ? Math.min(1, 0.3 + sp) : 0.3 }}>{last ? c : GLYPHS[hashOf(key + i + 'r' + r) % GLYPHS.length]}</Text></View>; })}
          </View>
        </View>
      );
    }
    if (fx === 'scramble') {
      const done = t >= settle;
      const shown = t < 0 ? '' : done || c === ' ' ? c : GLYPHS[hashOf(key + i + ':' + Math.floor(t / 2)) % GLYPHS.length];
      return <Text key={i} style={{ ...base, color: done ? base.color : p.accent || base.color, opacity: t < 0 ? 0 : 1 }}>{shown || ' '}</Text>;
    }
    const s = spring({ frame: f, fps, delay: at, config: FEEL[p.feel || (fx === 'pop' ? 'bouncy' : 'snappy')] });
    const tf = fx === 'pop' ? [{ scale: Math.max(0, s) }] : [{ translateY: (1 - s) * size * 0.9 }];
    if (fx === 'wave') { const since = Math.max(0, (f - at) / fps); tf.push({ translateY: Math.sin(since * 9) * size * 0.08 * Math.exp(-since * 5) }); }
    return <Text key={i} style={{ ...base, opacity: Math.min(1, s * 1.5), transform: tf }}>{c}</Text>;
  };
  const justify = p.align === 'center' ? 'center' : p.align === 'right' ? 'flex-end' : 'flex-start';
  const gapX = fx === 'flap' || fx === 'slot' ? size * 0.08 : 0;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: justify, columnGap: fx === 'flap' || fx === 'slot' ? size * 0.36 : size * 0.28, rowGap: size * 0.18, ...(p.style || {}) }}>
      {words.map((w, wi) => <View key={wi} style={{ flexDirection: 'row', columnGap: gapX }}>{w.split('').map(ch)}</View>)}
    </View>
  );
}

/** Typed text with a caret. props: text, start, cps (characters a second), caret, caretColor, style. */
export function Typed(p) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = str(p.text);
  const count = Math.max(0, Math.min(text.length, Math.floor(((f - n(p.start, 0)) / fps) * n(p.cps, 18))));
  const done = count >= text.length;
  const blink = done ? (Math.floor(f / 15) % 2 === 0 ? 1 : 0) : 1;
  return (
    <Text style={p.style}>{text.slice(0, count)}{p.caret === false ? null : <Text style={{ color: p.caretColor || (p.style && p.style.color), opacity: blink, fontWeight: 300 }}>|</Text>}</Text>
  );
}

/** How far along a typed text is, 0 to 1, for things that wait on it. */
export function typedAt(frame, text, start, cps = 18, fps = 30) {
  const len = Math.max(1, str(text).length);
  return lim((((frame - start) / fps) * cps) / len, 0, 1);
}

// ---- numbers -----------------------------------------------------------------------------------------------

/** 12345.6 -> "12,345.6" */
export function formatNum(v, decimals = 0, sep = ',') {
  const x = n(v, 0);
  const fixed = Math.abs(x).toFixed(lim(Math.round(n(decimals, 0)), 0, 4));
  const [int, frac] = fixed.split('.');
  const grouped = sep ? int.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : int;
  return (x < 0 ? '-' : '') + grouped + (frac ? '.' + frac : '');
}
/** The value a counter shows at a frame. */
export function countAt(frame, value, { from = 0, start = 0, dur = 30, easing = 'expo' } = {}) {
  return interpolate(frame, [start, start + Math.max(1, dur)], [n(from), n(value)], { easing: EASE[easing] || EASE.expo });
}
/**
 * A number that counts to `value`. props: value, from, start, dur, decimals, prefix, suffix, sep, easing,
 * roll (digits roll like an odometer), style.
 */
export function Count(p) {
  const f = useCurrentFrame();
  const v = countAt(f, p.value, { from: p.from, start: p.start, dur: p.dur, easing: p.easing });
  const d = n(p.decimals, 0);
  const text = formatNum(v, d, p.sep === undefined ? ',' : p.sep);
  if (!p.roll) return <Text style={p.style}>{str(p.prefix)}{text}{str(p.suffix)}</Text>;
  const st = p.style || {};
  const fs = n(st.fontSize, 60);
  const lh = fs * 1.1;
  // Each digit is a strip of 0 to 9 moved to the digit it shows. Every digit rests on a whole number and
  // turns over quickly at the end of each step, so the number can be read at almost every frame; a digit
  // caught mid-turn is drawn faint, because half of it is out of its window.
  const scaled = Math.abs(v) * Math.pow(10, d);
  const digits = text.replace(/[^0-9]/g, '').length;
  let di = 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {p.prefix ? <Text style={st}>{str(p.prefix)}</Text> : null}
      {text.split('').map((c, i) => {
        if (!/[0-9]/.test(c)) return <Text key={i} style={st}>{c}</Text>;
        const place = Math.pow(10, digits - 1 - di++);
        const pos = (scaled / place) % 10;
        // A digit turns while every digit below it turns over from 9 to 0 (the last fifth of a step of the units).
        const y = -(Math.floor(pos) + Math.max(0, (scaled % place) - (place - 0.2)) / 0.2) * lh;
        return (
          <View key={i} style={{ height: lh, overflow: 'hidden' }}>
            <View style={{ transform: [{ translateY: y }] }}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((dd, j) => <Text key={j} style={{ ...st, height: lh, lineHeight: 1.1, opacity: Math.abs(j * lh + y) < 1.2 ? 1 : 0.3 }}>{String(dd)}</Text>)}
            </View>
          </View>
        );
      })}
      {p.suffix ? <Text style={st}>{str(p.suffix)}</Text> : null}
    </View>
  );
}
/** Numbers from a list or from text such as "12, 18, 15". */
export function nums(v) {
  const a = Array.isArray(v) ? v : str(v).split(/[,;\s]+/);
  return a.map((x) => n(x, NaN)).filter((x) => Number.isFinite(x));
}
/** Words from a list or from lines of text. */
export function items(v) {
  const a = Array.isArray(v) ? v : str(v).split('\n');
  return a.map((x) => str(x).trim()).filter(Boolean);
}

// ---- shapes that draw themselves -------------------------------------------------------------------------

/** The d of an arc from angle a0 to a1 (degrees, 0 at the top, clockwise). */
export function arc(cx, cy, r, a0, a1) {
  const pt = (a) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)];
  const span = Math.min(359.99, Math.max(0.01, a1 - a0));
  const [x0, y0] = pt(a0), [x1, y1] = pt(a0 + span);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
/**
 * A ring. props: size, thick, progress (0 to 1 of the whole), color, track, segments ([{ v, color }], drawn in
 * turn as progress grows), gap (degrees between segments), cap.
 */
export function Ring(p) {
  const size = n(p.size, 200), thick = n(p.thick, size * 0.1);
  const r = (size - thick) / 2, c = size / 2;
  const prog = lim(n(p.progress, 1), 0, 1);
  const segs = Array.isArray(p.segments) && p.segments.length ? p.segments : [{ v: 1, color: p.color || '#FFFFFF' }];
  const total = segs.reduce((a, s) => a + Math.max(0, n(s.v)), 0) || 1;
  const gap = segs.length > 1 ? n(p.gap, 3) : 0;
  let at = 0;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={p.style}>
      {p.track ? <Circle cx={c} cy={c} r={r} fill="none" stroke={p.track} strokeWidth={thick} /> : null}
      {segs.map((s, i) => {
        const span = (Math.max(0, n(s.v)) / total) * 360;
        const a0 = at; at += span;
        const lo = a0 / 360, hi = (a0 + span) / 360;
        const local = lim((prog - lo) / Math.max(1e-6, hi - lo), 0, 1);
        if (local <= 0 || span - gap <= 0.5) return null;
        return <Path key={i} d={arc(c, c, r, a0 + gap / 2, a0 + span - gap / 2)} fill="none" stroke={s.color} strokeWidth={thick} strokeLinecap={p.cap || (segs.length > 1 ? 'butt' : 'round')} progress={local} />;
      })}
    </Svg>
  );
}

/** Points of a line through `values` in a w by h box (smooth when asked). */
function linePath(values, w, h, min, max, smooth) {
  const v = values.length > 1 ? values : [values[0] || 0, values[0] || 0];
  const lo = min != null ? min : Math.min(...v), hi = max != null ? max : Math.max(...v);
  const span = hi - lo || 1;
  const pts = v.map((y, i) => [(i / (v.length - 1)) * w, h - ((y - lo) / span) * h]);
  if (!smooth) return { d: pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(''), pts };
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], mx = (a[0] + b[0]) / 2;
    d += `C${mx.toFixed(1)} ${a[1].toFixed(1)} ${mx.toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }
  return { d, pts };
}
/**
 * A line chart that draws itself. props: values, w, h, color, width (stroke), progress, area (fill colour under
 * it), dots (colour of the last point), min, max, smooth (default true), style.
 */
export function Spark(p) {
  const values = nums(p.values);
  const w = n(p.w, 300), ht = n(p.h, 100), sw = n(p.width, Math.max(2, ht * 0.035));
  const prog = lim(n(p.progress, 1), 0, 1);
  if (!values.length) return null;
  const pad = sw * 2;
  const { d, pts } = linePath(values, w - pad * 2, ht - pad * 2, p.min, p.max, p.smooth !== false);
  const last = pts[Math.min(pts.length - 1, Math.floor(prog * (pts.length - 1) + 0.0001))];
  const areaD = `${d}L${(w - pad * 2).toFixed(1)} ${(ht - pad * 2).toFixed(1)}L0 ${(ht - pad * 2).toFixed(1)}Z`;
  return (
    <Svg width={w} height={ht} viewBox={`${-pad} ${-pad} ${w} ${ht}`} style={p.style}>
      {p.area ? <Path d={areaD} fill={p.area} opacity={prog} /> : null}
      <Path d={d} fill="none" stroke={p.color || '#FFFFFF'} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" progress={prog} />
      {p.dots && prog > 0.02 ? <Circle cx={last[0]} cy={last[1]} r={sw * 1.6} fill={p.dots} /> : null}
    </Svg>
  );
}

/** One icon of the set (check, cross, arrow-right, star, heart, bolt, rocket, chart, bell, chat, ...), drawn as strokes. */
export function Icon(p) {
  const paths = ICONS[iconName(p.name)];
  const size = n(p.size, 48);
  if (!paths || !(size > 0)) return null;
  const prog = lim(n(p.progress, 1), 0, 1);
  const share = paths.length > 1 ? 0.62 : 1;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={p.style}>
      {paths.map((d, i) => {
        const from = paths.length > 1 ? (i / (paths.length - 1)) * (1 - share) : 0;
        const q = lim((prog - from) / share, 0, 1);
        return q > 0 ? <Path key={i} d={d} fill="none" stroke={p.color || '#FFFFFF'} strokeWidth={n(p.weight, 2)} strokeLinecap="round" strokeLinejoin="round" progress={q} /> : null;
      })}
    </Svg>
  );
}

/**
 * A mark made by hand, drawing itself: kind circle, underline, strike, cross, check, arrow, box, zigzag, bracket.
 * props: kind, w, h, color, weight, progress, salt (its wobble), style.
 */
export function Scribble(p) {
  const w = n(p.w, 300), ht = n(p.h, 100);
  const sw = n(p.weight, Math.max(3, Math.min(w, ht) * 0.06));
  const key = str(p.salt || 'k');
  const j = (i, amt) => (random(key + i) - 0.5) * amt;
  const k = p.kind || 'circle';
  const prog = lim(n(p.progress, 1), 0, 1);
  let ds = [];
  if (k === 'circle') {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const a = -Math.PI * 0.62 + (i / 28) * Math.PI * 2.2;
      const r = 1 + j(i, 0.08) + i * 0.002;
      pts.push([w / 2 + Math.cos(a) * (w / 2 - sw) * r, ht / 2 + Math.sin(a) * (ht / 2 - sw) * r]);
    }
    ds = [pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('')];
  } else if (k === 'underline') ds = [`M${sw} ${ht * 0.6 + j(1, ht * 0.2)}Q${w * 0.5} ${ht * 0.35 + j(2, ht * 0.2)} ${w - sw} ${ht * 0.55 + j(3, ht * 0.2)}`];
  else if (k === 'strike') ds = [`M${sw} ${ht * 0.58}Q${w * 0.5} ${ht * 0.42 + j(4, ht * 0.15)} ${w - sw} ${ht * 0.5}`];
  else if (k === 'cross') ds = [`M${sw * 1.5} ${sw * 1.5}L${w - sw * 1.5 + j(5, sw)} ${ht - sw * 1.5}`, `M${w - sw * 1.5} ${sw * 1.5 + j(6, sw)}L${sw * 1.5} ${ht - sw * 1.5}`];
  else if (k === 'check') ds = [`M${w * 0.12} ${ht * 0.55}L${w * 0.4} ${ht * 0.82}L${w * 0.9} ${ht * 0.16}`];
  else if (k === 'arrow') ds = [`M${sw} ${ht * 0.75}Q${w * 0.45} ${ht * 0.1 + j(7, ht * 0.1)} ${w - sw * 2} ${ht * 0.35}`, `M${w - sw * 2 - w * 0.12} ${ht * 0.18}L${w - sw * 2} ${ht * 0.35}L${w - sw * 2 - w * 0.16} ${ht * 0.5}`];
  else if (k === 'box') ds = [`M${sw + j(8, sw)} ${sw * 1.5}L${w - sw} ${sw + j(9, sw)}L${w - sw * 1.4} ${ht - sw}L${sw * 1.2} ${ht - sw * 1.3}Z`];
  else if (k === 'zigzag') { const steps = 9; ds = [Array.from({ length: steps + 1 }, (_, i) => `${i ? 'L' : 'M'}${(sw + (i / steps) * (w - sw * 2)).toFixed(1)} ${(i % 2 ? ht * 0.3 : ht * 0.75).toFixed(1)}`).join('')]; }
  else if (k === 'bracket') ds = [`M${w * 0.3} ${sw}Q${sw} ${sw} ${sw} ${ht * 0.5}Q${sw} ${ht - sw} ${w * 0.3} ${ht - sw}`];
  const share = ds.length > 1 ? 0.6 : 1;
  return (
    <Svg width={w} height={ht} viewBox={`0 0 ${w} ${ht}`} style={p.style}>
      {ds.map((d, i) => { const from = ds.length > 1 ? (i / (ds.length - 1)) * (1 - share) : 0; const q = lim((prog - from) / share, 0, 1); return q > 0 ? <Path key={i} d={d} fill="none" stroke={p.color || '#E5484D'} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" progress={q} /> : null; })}
    </Svg>
  );
}

// ---- texture -----------------------------------------------------------------------------------------------

/** Film grain: tiny specks that change every other frame. props: amount (opacity), count, color, salt, still. */
export function Grain(p) {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const count = lim(Math.round(n(p.count, 160)), 10, 400);
  const t = p.still ? 0 : Math.floor(f / 2);
  const key = str(p.salt || 'g') + t;
  const s = Math.max(1.5, Math.min(W, H) / 380);
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, opacity: n(p.amount, 0.14) }}>
      {Array.from({ length: count }, (_, i) => <Rect key={i} x={random(key + 'x' + i) * W} y={random(key + 'y' + i) * H} width={s * (1 + random(key + 'w' + i))} height={s} fill={p.color || '#FFFFFF'} />)}
    </Svg>
  );
}
/** Horizontal lines like a tube screen. props: gap, color, opacity, roll (a brighter band moving down). */
export function Scanlines(p) {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const gap = Math.max(3, n(p.gap, H / 160));
  const rows = Math.min(400, Math.ceil(H / gap));
  const band = p.roll ? ((f * H) / 90) % (H * 1.3) - H * 0.15 : null;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: n(p.opacity, 0.18) }}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {Array.from({ length: rows }, (_, i) => <Rect key={i} x={0} y={i * gap} width={W} height={gap * 0.42} fill={p.color || '#000000'} />)}
      </Svg>
      {band != null ? <View style={{ position: 'absolute', left: 0, top: band, width: W, height: H * 0.08, backgroundColor: 'rgba(255,255,255,0.14)' }} /> : null}
    </View>
  );
}
/** A field of dots that grow towards one corner, like a print screen. props: w, h, gap, color, opacity, from (corner), grow (0..1). */
export function Halftone(p) {
  const w = n(p.w, 400), ht = n(p.h, 400), gap = Math.max(4, n(p.gap, Math.min(w, ht) / 14));
  const cols = Math.min(40, Math.ceil(w / gap)), rows = Math.min(40, Math.ceil(ht / gap));
  const grow = lim(n(p.grow, 1), 0, 1);
  const from = p.from || 'tl';
  const fx = from.includes('r') ? 1 : 0, fy = from.includes('b') ? 1 : 0;
  const dots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const dx = c / Math.max(1, cols - 1) - fx, dy = r / Math.max(1, rows - 1) - fy;
    const near = 1 - Math.min(1, Math.hypot(dx, dy) / 1.2);
    const rad = gap * 0.48 * near * grow;
    if (rad > 0.6) dots.push(<Circle key={r * 100 + c} cx={c * gap + gap / 2} cy={r * gap + gap / 2} r={rad} fill={p.color || '#000000'} />);
  }
  return <Svg width={w} height={ht} viewBox={`0 0 ${w} ${ht}`} style={{ opacity: n(p.opacity, 1), ...(p.style || {}) }}>{dots}</Svg>;
}
/** Lines or dots across the frame. props: gap, color, opacity, kind (lines, dots), shift (px, to scroll), major (every n a stronger line). */
export function Grid(p) {
  const { width: W, height: H } = useVideoConfig();
  const gap = Math.max(8, n(p.gap, Math.min(W, H) / 12));
  const shift = n(p.shift, 0) % gap;
  const cols = Math.min(90, Math.ceil(W / gap) + 1), rows = Math.min(160, Math.ceil(H / gap) + 1);
  const c = p.color || '#FFFFFF';
  const sw = Math.max(1, gap / 40);
  const els = [];
  if (p.kind === 'dots') {
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) if (els.length < 1400) els.push(<Circle key={r * 1000 + q} cx={q * gap + shift} cy={r * gap + shift} r={sw * 1.4} fill={c} />);
  } else {
    for (let q = 0; q < cols; q++) els.push(<Rect key={'v' + q} x={q * gap + shift} y={0} width={p.major && q % p.major === 0 ? sw * 2.2 : sw} height={H} fill={c} />);
    for (let r = 0; r < rows; r++) els.push(<Rect key={'h' + r} x={0} y={r * gap + shift} width={W} height={p.major && r % p.major === 0 ? sw * 2.2 : sw} fill={c} />);
  }
  return <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, opacity: n(p.opacity, 0.12) }}>{els}</Svg>;
}

/** The outline of a torn piece of paper, w by h, with ragged sides (`edges`: any of t, r, b, l). */
export function tornPath(w, h, edges = 'tb', key = 't', rough = 1) {
  const R = Math.min(w, h) * 0.035 * rough;
  const side = (x0, y0, x1, y1, torn, id) => {
    if (!torn) return [[x1, y1]];
    const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(6, Math.round(len / (R * 2.2)));
    const out = [];
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      const off = i === steps ? 0 : (random(key + id + i) - 0.3) * R * 1.6;
      out.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
    return out;
  };
  const pts = [[0, 0], ...side(0, 0, w, 0, edges.includes('t'), 't'), ...side(w, 0, w, h, edges.includes('r'), 'r'), ...side(w, h, 0, h, edges.includes('b'), 'b'), ...side(0, h, 0, 0, edges.includes('l'), 'l')];
  return pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('') + 'Z';
}
/** A piece of torn paper with things on it. props: w, h, color, edges, rough, salt, shadow (colour), style, children (laid out inside). */
export function Paper(p) {
  const w = n(p.w, 400), ht = n(p.h, 200);
  const d = tornPath(w, ht, p.edges == null ? 'tb' : p.edges, str(p.salt || 'p'), n(p.rough, 1));
  const off = Math.min(w, ht) * 0.03;
  return (
    <View style={{ width: w, height: ht, ...(p.style || {}) }}>
      <Svg width={w + off * 2} height={ht + off * 2} viewBox={`${-off} ${-off} ${w + off * 2} ${ht + off * 2}`} style={{ position: 'absolute', left: -off, top: -off }}>
        {p.shadow !== false ? <Path d={d} fill={p.shadow || 'rgba(0,0,0,0.28)'} transform={`translate(${off * 0.6} ${off})`} /> : null}
        <Path d={d} fill={p.color || '#F4EFE4'} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, top: 0, width: w, height: ht, ...(p.inner || {}) }}>{p.children}</View>
    </View>
  );
}
/** A strip of sticky tape. props: w, ht, color, rotate, style. */
export function Tape(p) {
  const w = n(p.w, 160), ht = n(p.h, 44);
  const d = `M0 ${ht * 0.1}L${w * 0.04} 0L${w * 0.96} ${ht * 0.06}L${w} ${ht * 0.2}L${w * 0.97} ${ht * 0.5}L${w} ${ht * 0.82}L${w * 0.95} ${ht}L${w * 0.05} ${ht * 0.94}L0 ${ht * 0.75}L${w * 0.03} ${ht * 0.45}Z`;
  return (
    <Svg width={w} height={ht} viewBox={`0 0 ${w} ${ht}`} style={{ transform: [{ rotate: n(p.rotate, -4) }], ...(p.style || {}) }}>
      <Path d={d} fill={p.color || 'rgba(255,248,220,0.62)'} />
    </Svg>
  );
}

// ---- bursts, rays, speed and confetti ------------------------------------------------------------------------

/** Rays from a centre, like a sunburst. props: size, count, color, opacity, spin (degrees), inner (0..1), style. */
export function Rays(p) {
  const size = n(p.size, 800), count = lim(Math.round(n(p.count, 16)), 4, 64);
  const c = size / 2, r = size * 0.72, ir = size * n(p.inner, 0.06);
  const spin = n(p.spin, 0);
  const half = (180 / count) * 0.5;
  const pt = (a, rad) => `${(c + rad * Math.sin((a * Math.PI) / 180)).toFixed(1)} ${(c - rad * Math.cos((a * Math.PI) / 180)).toFixed(1)}`;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ opacity: n(p.opacity, 0.25), ...(p.style || {}) }}>
      {Array.from({ length: count }, (_, i) => { const a = spin + (i * 360) / count; return <Polygon key={i} points={`${pt(a - half * 0.2, ir)} ${pt(a - half, r)} ${pt(a + half, r)} ${pt(a + half * 0.2, ir)}`} fill={p.color || '#FFFFFF'} />; })}
    </Svg>
  );
}
/** Speed lines rushing in from the edges towards the middle. props: count, color, opacity, salt, inner (0..1 of the frame kept clear). */
export function Speed(p) {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const count = lim(Math.round(n(p.count, 46)), 6, 120);
  const t = Math.floor(f / 2);
  const key = str(p.salt || 'sp');
  const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2;
  const inner = n(p.inner, 0.34);
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, opacity: n(p.opacity, 0.5) }}>
      {Array.from({ length: count }, (_, i) => {
        const a = random(key + 'a' + i + ':' + t) * Math.PI * 2;
        const r0 = R * (inner + random(key + 'r' + i + ':' + t) * 0.35), r1 = R * 1.05;
        const wdt = Math.max(1, Math.min(W, H) * 0.004 * (0.5 + random(key + 'w' + i)));
        return <Line key={i} x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0} x2={cx + Math.cos(a) * r1} y2={cy + Math.sin(a) * r1} stroke={p.color || '#FFFFFF'} strokeWidth={wdt * 2.4} strokeLinecap="round" />;
      })}
    </Svg>
  );
}
/** Confetti thrown from a point. props: start, dur, count, colors, x, y (the origin, px), spread (px), salt, size. */
export function Confetti(p) {
  const f = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const t = f - n(p.start, 0);
  const dur = n(p.dur, 70);
  if (t < 0 || t > dur) return null;
  const count = lim(Math.round(n(p.count, 36)), 4, 120);
  const colors = Array.isArray(p.colors) && p.colors.length ? p.colors : ['#FFD400', '#FF4D6D', '#4DD4FF', '#FFFFFF'];
  const key = str(p.salt || 'c');
  const ox = n(p.x, W / 2), oy = n(p.y, H / 2), spread = n(p.spread, Math.min(W, H) * 0.7);
  const sz = n(p.size, Math.min(W, H) * 0.016);
  const sec = t / fps;
  const fade = interpolate(t, [dur * 0.7, dur], [1, 0]);
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, opacity: fade }}>
      {Array.from({ length: count }, (_, i) => {
        const a = -Math.PI / 2 + (random(key + 'a' + i) - 0.5) * Math.PI * 1.3;
        const v = spread * (0.9 + random(key + 'v' + i) * 1.2);
        const x = ox + Math.cos(a) * v * sec * 1.1;
        const y = oy + Math.sin(a) * v * sec * 1.1 + 0.5 * spread * 2.6 * sec * sec;
        const rot = (random(key + 'r' + i) * 720 - 360) * sec;
        const s = sz * (0.6 + random(key + 's' + i));
        return <Rect key={i} x={x - s / 2} y={y - s * 0.3} width={s} height={s * 0.6} fill={colors[i % colors.length]} transform={`rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`} />;
      })}
    </Svg>
  );
}
/** A many-pointed star, the shape of a sale sticker, with things in its middle. props: size, points, color, inner (0..1), rotate, style, children. */
export function Burst(p) {
  const size = n(p.size, 300), points = lim(Math.round(n(p.points, 14)), 5, 40);
  const c = size / 2, ro = size / 2, ri = ro * n(p.inner, 0.82);
  const pts = [];
  for (let i = 0; i < points * 2; i++) { const a = (i * Math.PI) / points; const r = i % 2 ? ri : ro; pts.push(`${(c + r * Math.sin(a)).toFixed(1)},${(c - r * Math.cos(a)).toFixed(1)}`); }
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', ...(p.style || {}) }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute', left: 0, top: 0, transform: [{ rotate: n(p.rotate, 0) }] }}>
        <Polygon points={pts.join(' ')} fill={p.color || '#FFD400'} />
      </Svg>
      {p.children}
    </View>
  );
}

// ---- screens and things on them ----------------------------------------------------------------------------

/** A phone, its screen filled with what it is given. props: w (its width; it is about twice as tall), color, screen, glow, style, children. */
export function Phone(p) {
  const w = n(p.w, 300), hgt = n(p.h, w * 2.04);
  const bez = w * 0.04;
  return (
    <View style={{ width: w, height: hgt, borderRadius: w * 0.16, backgroundColor: p.color || '#0E0F12', padding: bez, boxShadow: p.shadow || `0 ${w * 0.08}px ${w * 0.22}px rgba(0,0,0,0.45)`, ...(p.style || {}) }}>
      <View style={{ flex: 1, borderRadius: w * 0.125, backgroundColor: p.screen || '#FFFFFF', overflow: 'hidden' }}>{p.children}</View>
      <View style={{ position: 'absolute', left: w * 0.36, width: w * 0.28, top: bez + w * 0.035, height: w * 0.07, borderRadius: w * 0.035, backgroundColor: p.color || '#0E0F12' }} />
    </View>
  );
}
/** An app window with a title bar. props: w, h, color (the window), bar (the title bar), title, ink, style, children. */
export function Window(p) {
  const w = n(p.w, 600), hh = n(p.h, 400);
  const tfs = n(p.titleSize, 0);
  const bar = Math.max(18, w * 0.055, tfs * 2);
  const dot = bar * 0.28;
  return (
    <View style={{ width: w, height: hh, borderRadius: w * 0.025, backgroundColor: p.color || '#FFFFFF', overflow: 'hidden', boxShadow: p.shadow || `0 ${w * 0.03}px ${w * 0.09}px rgba(0,0,0,0.35)`, ...(p.style || {}) }}>
      <View style={{ height: bar, backgroundColor: p.bar || 'rgba(0,0,0,0.06)', flexDirection: 'row', alignItems: 'center', paddingLeft: bar * 0.45, gap: dot * 0.8 }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => <View key={c} style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: c }} />)}
        {p.title ? <Text style={{ marginLeft: bar * 0.5, fontFamily: 'Inter', fontWeight: 600, fontSize: tfs || bar * 0.4, color: p.ink || '#333333' }}>{str(p.title)}</Text> : null}
      </View>
      <View style={{ flex: 1 }}>{p.children}</View>
    </View>
  );
}
/** A mouse pointer at x, y (its tip), pressing when `press` is near 1, with a ring that spreads on a click. props: x, y, size, color, press, ring. */
export function Cursor(p) {
  const size = n(p.size, 40), x = n(p.x), y = n(p.y);
  const press = lim(n(p.press, 0), 0, 1), ring = lim(n(p.ring, 0), 0, 1);
  return (
    <View style={{ position: 'absolute', left: x - size * 1.5, top: y - size * 1.5, width: size * 3, height: size * 3 }}>
      {ring > 0 && ring < 1 ? <View style={{ position: 'absolute', left: size * 1.5 - size * ring * 1.2, top: size * 1.5 - size * ring * 1.2, width: size * ring * 2.4, height: size * ring * 2.4, borderRadius: size * 2, borderWidth: Math.max(2, size * 0.08), borderColor: p.ring2 || p.color || '#FFFFFF', opacity: 1 - ring }} /> : null}
      <Svg width={size} height={size * 1.3} viewBox="0 0 20 26" style={{ position: 'absolute', left: size * 1.5, top: size * 1.5, transform: [{ scale: 1 - press * 0.14 }], transformOrigin: 'left top' }}>
        <Path d="M1.5 1.5L1.5 21.5L6.6 16.9L10.1 24.3L13.6 22.7L10.2 15.4L17.2 15.1Z" fill={p.color || '#FFFFFF'} stroke={p.edge || '#111111'} strokeWidth={1.6} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
/** A chat bubble. props: side (left or right), color, ink, size (font), maxWidth, font, style, children (or text). */
export function Bubble(p) {
  const fs = n(p.size, 40);
  const right = p.side === 'right';
  const r = fs * 0.95;
  return (
    <View style={{ alignSelf: right ? 'flex-end' : 'flex-start', maxWidth: p.maxWidth, backgroundColor: p.color || '#2F6BFF', paddingHorizontal: fs * 0.7, paddingVertical: fs * 0.45, borderRadius: r, ...(right ? { borderBottomRightRadius: fs * 0.22 } : { borderBottomLeftRadius: fs * 0.22 }), ...(p.style || {}) }}>
      {p.children || <Text style={{ fontFamily: p.font || 'Inter', fontSize: fs, lineHeight: 1.25, color: p.ink || '#FFFFFF', fontWeight: p.weight || 500 }}>{str(p.text)}</Text>}
    </View>
  );
}
/** Three dots that bounce in turn, as someone types. props: size, color. */
export function Dots(p) {
  const f = useCurrentFrame();
  const s = n(p.size, 14);
  return (
    <View style={{ flexDirection: 'row', gap: s * 0.6, alignItems: 'center', height: s * 2 }}>
      {[0, 1, 2].map((i) => <View key={i} style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: p.color || '#FFFFFF', opacity: 0.55 + 0.45 * Math.max(0, Math.sin(f * 0.35 - i * 0.9)), transform: [{ translateY: -Math.max(0, Math.sin(f * 0.35 - i * 0.9)) * s * 0.5 }] }} />)}
    </View>
  );
}
/** A row of stars that fill in turn. props: count, value (how many are full), size, color, track, start, stagger. */
export function Stars(p) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const count = lim(Math.round(n(p.count, 5)), 1, 10), value = n(p.value, count), size = n(p.size, 40);
  const pts = '12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6';
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.15 }}>
      {Array.from({ length: count }, (_, i) => {
        const s = spring({ frame: f, fps, delay: n(p.start, 0) + i * n(p.stagger, 4), config: FEEL.bouncy });
        const fill = lim(value - i, 0, 1);
        return (
          <View key={i} style={{ width: size, height: size, transform: [{ scale: 0.4 + 0.6 * s }], opacity: Math.min(1, s * 1.4) }}>
            <Svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left: 0, top: 0 }}><Polygon points={pts} fill={p.track || 'rgba(127,127,127,0.35)'} /></Svg>
            {fill > 0 ? <View style={{ position: 'absolute', left: 0, top: 0, width: size * fill, height: size, overflow: 'hidden' }}><Svg width={size} height={size} viewBox="0 0 24 24"><Polygon points={pts} fill={p.color || '#FFC53D'} /></Svg></View> : null}
          </View>
        );
      })}
    </View>
  );
}
/** A round badge with someone's initials. props: name, size, color, ink, ring. */
export function Avatar(p) {
  const size = n(p.size, 64);
  // Initials from the first two words, skipping a leading @ or # (handles such as @north.light).
  const init = str(p.name).trim().split(/[\s._-]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+/u, '')).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: p.color || '#6E56CF', alignItems: 'center', justifyContent: 'center', ...(p.ring ? { borderWidth: size * 0.06, borderColor: p.ring } : {}), ...(p.style || {}) }}>
      <Text style={{ fontFamily: p.font || 'Outfit', fontWeight: 700, fontSize: size * 0.4, color: p.ink || '#FFFFFF' }}>{init}</Text>
    </View>
  );
}

// ---- moving rows -----------------------------------------------------------------------------------------

/**
 * Words that scroll past in a row, without end, fading out at either edge. props: items (list or text with
 * lines), speed (px a frame), gap, dir (-1 left, 1 right), style (of each), sepColor (the dot between), width.
 */
export function Marquee(p) {
  const f = useCurrentFrame();
  const list = items(p.items);
  if (!list.length) return null;
  const st = p.style || {};
  const fs = n(st.fontSize, 40);
  const gap = n(p.gap, fs * 1.2);
  const measure = { fontFamily: st.fontFamily || 'Inter', fontSize: fs, fontWeight: st.fontWeight || 600, letterSpacing: st.letterSpacing || 0, textTransform: st.textTransform || 'none' };
  const widths = list.map((t) => measureText(t, measure).width);
  const slots = widths.map((w) => w + gap + fs * 0.22);
  const cycle = slots.reduce((a, b) => a + b, 0) || 1;
  const width = n(p.width, cycle);
  const off = ((((p.dir || -1) * f * n(p.speed, 3)) % cycle) + cycle) % cycle;
  const fade = fs * 1.8;
  const els = [];
  // The same number of pieces on every frame, each always the same item, so each can be told apart over time.
  const reps = Math.min(40, Math.ceil(width / cycle) + 2);
  let x = off - cycle;
  for (let rep = 0; rep < reps; rep++) {
    for (let i = 0; i < list.length; i++) {
      const w = widths[i];
      // Faint while it crosses an edge, whole once it is well inside, not there at all outside.
      const room = Math.min(x, width - (x + w));
      const op = x + w < 0 || x > width ? 0 : lim(0.24 + (room / fade) * 0.76, 0, 1);
      els.push(<Text key={rep + ':' + i} style={{ ...st, fontSize: fs, lineHeight: 1.3, position: 'absolute', left: x, top: fs * 0.05, opacity: op }}>{list[i]}</Text>);
      const dx = x + w + gap / 2;
      els.push(<View key={'d' + rep + ':' + i} style={{ position: 'absolute', left: dx - fs * 0.11, top: fs * 0.62, width: fs * 0.22, height: fs * 0.22, borderRadius: fs * 0.11, backgroundColor: p.sepColor || st.color || '#FFFFFF', opacity: dx > 0 && dx < width ? 0.6 * lim(Math.min(dx, width - dx) / fade, 0, 1) : 0 }} />);
      x += slots[i];
    }
  }
  return <View style={{ width, height: fs * 1.4, overflow: 'hidden', ...(p.box || {}) }}>{els}</View>;
}
/**
 * Lines that take turns in a band, each sliding up as the next arrives, like a news ticker. props: items, start,
 * every (frames each is shown; left out, the time that is left is shared), tr (frames a change takes), style (of
 * the text), width, box (style of the band).
 */
export function Ticker(p) {
  const f = useCurrentFrame();
  const list = items(p.items);
  if (!list.length) return null;
  const st = p.style || {};
  const fs = n(st.fontSize, 40), hgt = fs * 1.45;
  const { durationInFrames: N } = useVideoConfig();
  const L0 = list.length;
  // With no pace given, each line gets an equal share of the time that is left, so the last is not cut short.
  const every = Math.max(12, p.every != null ? n(p.every, 54) : Math.floor((N - n(p.start, 0) - 4) / L0)), tr = lim(n(p.tr, 10), 2, every - 2);
  const t = Math.max(0, f - n(p.start, 0));
  const k = Math.floor(t / every);
  const pos = k + ease(t - k * every, every - tr, every, 'inOut');
  const L = list.length;
  return (
    <View style={{ width: p.width, height: hgt, overflow: 'hidden', ...(p.box || {}) }}>
      {list.map((it, i) => {
        let d = (((i - pos) % L) + L) % L;
        if (d > L - 1) d -= L;
        return <Text key={i} style={{ ...st, fontSize: fs, lineHeight: 1.3, position: 'absolute', left: 0, right: 0, top: d * hgt + fs * 0.08, opacity: Math.abs(d) < 1 ? 1 - Math.abs(d) * 0.5 : 0 }}>{it}</Text>;
      })}
    </View>
  );
}

/**
 * A reel that spins and stops on one of its items, like a slot machine. props: items, index (where it stops),
 * spin (0..1, how far through the spin), cell (height), w, style (of the text), turns.
 */
export function Reel(p) {
  const list = items(p.items);
  if (!list.length) return null;
  const cell = n(p.cell, 120), w = n(p.w, 300);
  const idx = lim(Math.round(n(p.index, 0)), 0, list.length - 1);
  const turns = Math.max(1, Math.round(n(p.turns, 3)));
  const spin = lim(n(p.spin, 1), 0, 1);
  const total = turns * list.length + idx;
  const pos = total * spin;
  const strip = [];
  // Only a few cells around the one in view are drawn; the one it stops on is the only one meant to be read,
  // and it is drawn in full only once it has come to rest in the window (sliding in, half of it is hidden).
  // The cell it stops on is always drawn first, wherever it is, so it keeps the same place among the cells
  // from frame to frame.
  const cellAt = (k) => {
    const final = k === total;
    const y = (k - pos) * cell;
    return <View key={k} style={{ position: 'absolute', left: 0, width: w, top: y, height: cell, alignItems: 'center', justifyContent: 'center' }}><Text style={{ ...(p.style || {}), opacity: final && Math.abs(y) < 1.2 ? 1 : 0.3 }}>{list[k % list.length]}</Text></View>;
  };
  strip.push(cellAt(total));
  const from = Math.max(0, Math.floor(pos) - 1), to = Math.min(total + 1, Math.floor(pos) + 2);
  for (let k = from; k <= to; k++) if (k !== total) strip.push(cellAt(k));
  return <View style={{ width: w, height: cell, overflow: 'hidden', ...(p.box || {}) }}>{strip}</View>;
}

// ---- light and colour fields ------------------------------------------------------------------------------

/** Soft coloured light that drifts behind everything. props: colors (2 to 4), base (the ground), speed, salt. */
export function Aurora(p) {
  const f = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const colors = (Array.isArray(p.colors) ? p.colors : []).filter(Boolean).slice(0, 4);
  const sp = n(p.speed, 0.08);
  const key = str(p.salt || 'au');
  const R = Math.max(W, H) * 0.75;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, backgroundColor: p.base || '#0B0D17', overflow: 'hidden' }}>
      {colors.map((c, i) => {
        const ph = random(key + i) * Math.PI * 2;
        const t = (f / fps) * sp * Math.PI * 2;
        const x = W * (0.2 + 0.6 * ((i % 2) ? 0.75 : 0.25)) + Math.cos(t + ph) * W * 0.18 - R / 2;
        const y = H * (0.25 + 0.5 * (i > 1 ? 0.8 : 0.2)) + Math.sin(t * 0.8 + ph) * H * 0.14 - R / 2;
        return <View key={i} style={{ position: 'absolute', left: x, top: y, width: R, height: R, borderRadius: R / 2, background: `radial-gradient(circle at 50% 50%, ${c}, rgba(0,0,0,0))`, opacity: n(p.strength, 0.85) }} />;
      })}
    </View>
  );
}
/**
 * Bands that sweep across to cover and then uncover the frame. props: progress (0 to 1 covers, 1 to 2 uncovers),
 * bands, colors, dir (x or y), stagger (0..0.5).
 */
export function Shutter(p) {
  const { width: W, height: H } = useVideoConfig();
  const bands = lim(Math.round(n(p.bands, 6)), 2, 16);
  const pr = n(p.progress, 0);
  if (pr <= 0 || pr >= 2) return null;
  const colors = Array.isArray(p.colors) && p.colors.length ? p.colors : ['#FFFFFF'];
  const st = lim(n(p.stagger, 0.25), 0, 0.6);
  const xdir = (p.dir || 'x') === 'x';
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      {Array.from({ length: bands }, (_, i) => {
        const d = (i / (bands - 1)) * st;
        const cover = lim((pr - d) / (1 - st), 0, 1), un = lim((pr - 1 - d) / (1 - st), 0, 1);
        const a = EASE.expoInOut(cover), b = EASE.expoInOut(un);
        const size = xdir ? W / bands : H / bands;
        const style = xdir
          ? { left: i * size, width: size + 1, top: H * b, height: H * Math.max(0, a - b) }
          : { top: i * size, height: size + 1, left: W * b, width: W * Math.max(0, a - b) };
        return <View key={i} style={{ position: 'absolute', backgroundColor: colors[i % colors.length], ...style }} />;
      })}
    </View>
  );
}

/** Text drawn thick, with a stepped edge behind it like a block of type. props: text, style, depth (px), shade (colour), angle (degrees). */
export function Extrude(p) {
  const depth = lim(Math.round(n(p.depth, 14)), 1, 40);
  const a = (n(p.angle, 45) * Math.PI) / 180;
  const sh = [];
  for (let i = 1; i <= depth; i++) sh.push(`${(Math.cos(a) * i).toFixed(1)}px ${(Math.sin(a) * i).toFixed(1)}px 0 ${p.shade || '#000000'}`);
  return <Text style={{ ...(p.style || {}), textShadow: sh.join(', ') }}>{str(p.text)}</Text>;
}

// What each primitive is, in one line, for the guide an AI reads before it edits a template (kept in its own
// file so the app can read it without the engine).
export { MOTION_DOCS } from './motion-docs.js';
