// Where a clip sits in the frame and how its camera moves: the boxes of the layouts and the motion presets.
// Shared by the compositor (which draws) and the arranging of graphics (engine/arrange.js), which needs to know
// where a speaker's face is in the frame without drawing anything. Plain arithmetic: it runs anywhere.
import { random, clamp } from './anim.js';
import { camAt, eyePoint, EYES_AT } from '../vision/faces.js';
import { zoomEnvelope, shakeAt, easeOutCubic, CALM, HOLD_TO_CUT } from '../edit/calm.js';
import { driftAt } from './motionmath.js';

const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** Where a clip sits in the frame for each layout. Units are frame pixels. */
export function boxFor(layout, W, H, pair) {
  const portrait = H > W * 1.2;
  const u = Math.min(W, H) / 100;
  switch (layout) {
    case 'split-top': return { x: 0, y: 0, w: W, h: H / 2, r: 0 };
    case 'split-bottom': return { x: 0, y: H / 2, w: W, h: H / 2, r: 0 };
    case 'pip': {
      const w = portrait ? W * 0.4 : W * 0.28;
      const hh = portrait ? w * 1.25 : w * 0.5625;
      return { x: W - w - u * 5 - (portrait ? W * 0.1 : 0), y: portrait ? H * 0.13 : u * 6, w, h: hh, r: u * 2.4, shadow: true, border: true };
    }
    case 'card': {
      const w = portrait ? W * 0.84 : W * 0.62;
      const hh = portrait ? w * 0.72 : w * 0.5625;
      return { x: (W - w) / 2, y: portrait ? H * 0.2 : (H - hh) / 2, w, h: hh, r: u * 2.6, shadow: true };
    }
    // 4.3. A glass card: smaller than a card, more rounded, on a frosted panel of the picture behind it.
    case 'glass': {
      const w = portrait ? W * 0.76 : W * 0.54;
      const hh = portrait ? w * 0.8 : w * 0.5625;
      return { x: (W - w) / 2, y: portrait ? H * 0.22 : (H - hh) / 2, w, h: hh, r: u * 3.6, shadow: true, glass: true };
    }
    // The whole picture, never cropped, over a blurred and darkened copy of itself.
    case 'blurfill': return { x: 0, y: 0, w: W, h: H, r: 0, fill: 'contain' };
    case 'split-left': return { x: 0, y: 0, w: W / 2, h: H, r: 0, divider: 'right' };
    case 'split-right': return { x: W / 2, y: 0, w: W / 2, h: H, r: 0, divider: 'left' };
    // ---- 4.4 ----
    // A reaction: the picture being reacted to fills the frame (the speaker goes to a corner window, below).
    case 'react': return { x: 0, y: 0, w: W, h: H, r: 0 };
    // A print with a white border, a comic or zine panel, a window with a title bar.
    case 'print': {
      const w = portrait ? W * 0.7 : W * 0.44;
      const hh = portrait ? w * 0.86 : w * 0.75;
      return { x: (W - w) / 2, y: portrait ? H * 0.2 : (H - hh) / 2 - u * 3, w, h: hh, r: u * 0.3, print: true };
    }
    case 'panel': {
      const w = portrait ? W * 0.82 : W * 0.58;
      const hh = portrait ? w * 0.8 : w * 0.5625;
      return { x: (W - w) / 2 - u * 0.6, y: portrait ? H * 0.2 : (H - hh) / 2 - u * 0.6, w, h: hh, r: 0, panel: true };
    }
    case 'screen': {
      const w = portrait ? W * 0.86 : W * 0.62;
      const hh = portrait ? w * 0.64 : w * 0.5625;
      return { x: (W - w) / 2, y: portrait ? H * 0.24 : (H - hh) / 2 + u * 1.7, w, h: hh, r: u * 1.2, screen: true };
    }
    // ---- 5.1: a logo's places. Each is the PLACE; the logo is drawn whole inside it at 55 to 65 % of its width and
    // height, so there is clear room on every side (media/classify.js logoBox). Never a crop. ----
    // A floating badge: above the speaker's head, across the middle.
    case 'logo': {
      const w = portrait ? W * 0.56 : W * 0.26;
      const hh = portrait ? W * 0.23 : w * 0.46;
      return { x: portrait ? W * 0.065 + (W * 0.78 - w) / 2 : (W - w) / 2, y: portrait ? H * 0.112 : H * 0.075, w, h: hh, r: u * 2.4, logo: true, card: true };
    }
    // A corner mark: small, top left (the right-hand side of a tall frame belongs to the platform's buttons).
    case 'logo-corner': {
      const w = portrait ? W * 0.3 : W * 0.15;
      const hh = w * 0.56;
      return { x: portrait ? W * 0.065 : W * 0.06, y: portrait ? H * 0.112 : H * 0.075, w, h: hh, r: u * 1.8, logo: true, card: true, mark: true };
    }
    // A card at the lower third, on the left, above where the captions go.
    case 'logo-card': {
      const w = portrait ? W * 0.46 : W * 0.24;
      const hh = w * 0.46;
      return { x: portrait ? W * 0.065 : W * 0.06, y: portrait ? H * 0.52 : H * 0.6, w, h: hh, r: u * 2, logo: true, card: true };
    }
    // An end card: the whole frame, clean, the logo in the middle of it.
    case 'logo-end': return { x: 0, y: 0, w: W, h: H, r: 0, logo: true, page: true };
    default:
      if (pair === 'react') {
        // The speaker's corner window, low on the side away from the platform's buttons and clear of captions.
        const w = portrait ? W * 0.4 : W * 0.26;
        const hh = portrait ? w * 1.25 : w * 0.5625;
        return { x: portrait ? W * 0.065 + u * 1.5 : W - w - W * 0.06, y: portrait ? H * 0.785 - hh - u * 2 : H * 0.91 - hh - u * 2, w, h: hh, r: u * 2.4, shadow: true, border: true };
      }
      if (pair === 'split-top') return { x: 0, y: H / 2, w: W, h: H / 2, r: 0 };
      if (pair === 'split-bottom') return { x: 0, y: 0, w: W, h: H / 2, r: 0 };
      if (pair === 'split-left') return { x: W / 2, y: 0, w: W / 2, h: H, r: 0 };
      if (pair === 'split-right') return { x: 0, y: 0, w: W / 2, h: H, r: 0 };
      return { x: 0, y: 0, w: W, h: H, r: 0 };
  }
}

const hashSeed = (id) => { let x = 0; for (const c of String(id || '')) x = (x * 31 + c.charCodeAt(0)) % 9973; return x; };
/** Scale, drift and rotation for a clip's motion preset at a local frame. */
export function motionAt(clip, local, fps) {
  const dur = Math.max(1, clip.dur);
  const p = dur > 1 ? clamp(local / (dur - 1), 0, 1.4) : 0;
  const t = local / fps;
  let s = 1, ox = 0, oy = 0, rot = 0, by = 0, tilt = null;
  let fx = clip.focus ? clamp(Number(clip.focus[0]), 0, 1) : 0.5;
  let fy = clip.focus ? clamp(Number(clip.focus[1]), 0, 1) : 0.5;
  // A shot with a measured face has a camera: where to aim over the shot's time, where in the frame the face
  // goes and how far to zoom so it can. The camera is a smooth curve, so the frame never jitters.
  const aim = clip.aim && clip.aim.cam ? clip.aim : null;
  if (aim) { const c = camAt(aim.cam, t); fx = clamp(c[0], 0, 1); fy = clamp(c[1], 0, 1); }
  // 5.1: nothing here moves the frame sideways or up and down unless it was chosen for this clip, and nothing
  // keeps moving for as long as a shot lasts. A push and a pull only change the size, slowly and by little.
  const pe = smooth(Math.min(1, p));
  switch (clip.motion) {
    case 'push': s = 1 + 0.05 * p; break;
    case 'pull': s = 1.05 - 0.05 * p; break;
    case 'punch': s = 1.1; break;
    // 5.0.1: a shot that arrives settles in gently (100 to 106 % over a little more than a second, easing out).
    // It was a 10 % punch in 0.4 s, on every B-roll shot of a style that used it.
    case 'punch-in': s = 1 + (CALM.drift - 1) * easeOutCubic(t / 1.2); break;
    // A pan is one eased move across the shot (it starts and stops gently). Only where it was chosen: the editor's
    // pass turns a pan nobody asked for into a push (edit/calm.js calmMotions).
    case 'pan-left': s = 1.1; ox = (0.5 - pe) * 0.07; break;
    case 'pan-right': s = 1.1; ox = (pe - 0.5) * 0.07; break;
    case 'pan-up': s = 1.1; oy = (0.5 - pe) * 0.07; break;
    case 'pan-down': s = 1.1; oy = (pe - 0.5) * 0.07; break;
    // 5.1: a drift is a slower push and nothing else. It used to slide the frame in a direction picked at random
    // for each shot as well, which with a cut every few seconds read as the picture never holding still.
    // 6.0: (only ever there when asked for by name, edit/calm.js) with the spec's band-limited Perlin drift at 1.0 to
    // 1.5 Hz on top, inside a 103 % overscan.
    case 'drift': { const d = driftAt(t, 'subtle', hashSeed(clip.id)); s = (1 + 0.04 * p) * d.scale; ox = d.x; oy = d.y; rot = d.rot; break; }
    // 5.0.1 took the wobble out of this; 5.1 takes the last of the sliding out too: a steady hold, a touch closer.
    // 6.0: a hand-held feel when asked for by name: Perlin drift at 2.0 to 3.0 Hz inside a 104.5 % overscan.
    case 'handheld': { const d = driftAt(t, 'handheld', hashSeed(clip.id)); s = d.scale; ox = d.x; oy = d.y; rot = d.rot; break; }
    // A picture on a card. The card used to rise and fall and lean for as long as it was up ('float'), or sway in
    // depth ('tilt'). Now it rests: the picture inside pushes in a little, and a tilted card arrives turned,
    // swings round once and stays at its angle.
    case 'float': s = 1.03 + 0.03 * p; break;
    case 'tilt': {
      const side = random('ts:' + clip.id) < 0.5 ? -1 : 1;
      const come = 1 - easeOutCubic(t / 0.6);
      s = 1.03 + 0.03 * p;
      tilt = [3.5, side * (9 + 26 * come)];
      break;
    }
    default: break;
  }
  if (aim) s *= clamp(Number(aim.z) || 1, 1, 2);
  const clipLen = dur / fps;
  // 5.1, the eye-line lock. A zoom that was not aimed at a place by hand closes in on the speaker's eyes and
  // leaves them exactly where they were on screen: with s the zoom and y the height of the eyes from the middle,
  // the picture is moved by (1 - s) * y as it grows. `lock` carries the eyes (as a point of the picture) and how
  // far those zooms are in; placePicture (engine/placement.js) does the arithmetic, so the drawing, the checks
  // and the arranging of words all see the same frame.
  const eyes = eyesOf(clip, t);
  let lockK = 1;
  // What Rushes does itself (the crop to the face, the motion, zooms it or an AI chose) is held to the clip's cap
  // (edit/calm.js upscaleCap: 115 % for a file with no pixels to spare); what the person set by hand is theirs.
  let mine = clamp(Number(clip.scale) || 1, 0.2, 4);
  const cap = Number(clip.cap) > 1 ? Number(clip.cap) : 0;
  // A closer framing the pass gave a jump cut (`autoScale`) is Rushes' own, not the person's: it is held to the cap
  // with the rest, and it closes in on the eyes like a zoom does, so the eye-line is the same on both sides of the cut.
  if (clip.autoScale && mine > 1) {
    const k = cap ? Math.max(1, Math.min(mine, cap / Math.max(1, s))) : mine;
    s *= k;
    if (eyes) lockK *= k;
    mine = 1;
  }
  for (const z of clip.zooms || []) {
    const zs = Number(z.at) || 0, ze = zs + (Number(z.len) || 1);
    // 5.0.1: every zoom eases (edit/calm.js): a punch arrives in about a third of a second and settles, a drift
    // rises through its length, and both let go slowly. A snap zoom used to be there in two frames. A zoom that
    // runs to the cut is held: the picture is still pushed in when it changes, it does not pull back just before.
    const held = ze >= clipLen - HOLD_TO_CUT;
    if (t < zs - 0.01 || (!held && t > ze + 0.01)) continue;
    const env = zoomEnvelope(z, t, held);
    let k = 1 + (clamp(Number(z.scale) || 1.2, 1, 3) - 1) * env;
    const free = z.auto === true || z.ai === true;
    if (free && cap) { k = Math.max(1, Math.min(k, cap / Math.max(1, s))); }
    const aimed = z.x != null || z.y != null;
    if (aimed) {
      if (z.x != null) fx += (clamp(Number(z.x), 0, 1) - fx) * env;
      if (z.y != null) fy += (clamp(Number(z.y), 0, 1) - fy) * env;
    }
    if (free) s *= k; else mine *= k;
    if (!aimed && eyes) lockK *= k;
  }
  if (cap && s > cap) s = cap;
  s *= mine;
  // 5.0.1: an impact shake that was asked for (`clip.shakes` = [{ at, px }]): at most 3 pixels of a frame 1080
  // wide for at most 180 ms, dying away. Nothing puts one here unless the person's words asked for it.
  for (const k of clip.shakes || []) {
    const d = shakeAt(t - (Number(k.at) || 0), k.px, random('sk:' + clip.id) * 6.283);
    if (d.a) { ox += d.x / 1080; oy += d.y / 1080; s *= 1 + (2 * d.a) / 1080; }
  }
  const out = aim && Array.isArray(aim.to) ? { s, ox, oy, rot, fx, fy, by, tilt, ax: clamp(Number(aim.to[0]), 0, 1), ay: clamp(Number(aim.to[1]), 0, 1) } : { s, ox, oy, rot, fx, fy, by, tilt };
  if (eyes && lockK > 1 + 1e-9) out.lock = { x: eyes[0], y: eyes[1], k: lockK };
  return out;
}

/**
 * Where the speaker's eyes are in a clip's picture at `t` seconds (0..1 across and down), or null when no face is
 * known for it. From the shot's measured face (its box over time, and the eyes themselves where the detector
 * found them); failing that from the face the clip carries. See vision/faces.js eyePoint.
 */
export function eyesOf(clip, t) {
  const aim = clip && clip.aim;
  if (aim && Array.isArray(aim.box) && aim.box.length) {
    // Where the camera is aimed (the middle of the face, on the camera's own smooth curve: one place for a shot it
    // holds), and from there to the eyes by the size of the face at the middle of the shot. Not the face as it was
    // measured at this instant: a nod or the detector's own wobble would then move the picture while it is zoomed.
    const b = aim.box[Math.floor(aim.box.length / 2)];
    const w = Math.max(0, b[3] - b[1]), h = Math.max(0, b[4] - b[2]);
    const e = Array.isArray(aim.eye) && aim.eye.length >= 2 ? aim.eye : EYES_AT;
    const c = aim.cam ? camAt(aim.cam, t) : [(b[1] + b[3]) / 2, (b[2] + b[4]) / 2];
    return [c[0] + (e[0] - 0.5) * w, c[1] + (e[1] - 0.5) * h];
  }
  const f = clip && Array.isArray(clip.faces) && clip.faces[0];
  return Array.isArray(f) && f.length >= 4 ? eyePoint(f, clip.eye) : null;
}
