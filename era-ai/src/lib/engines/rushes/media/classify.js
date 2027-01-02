// 5.1: what kind of thing a file is, worked out on this computer when it is added:
//
//   footage            something a camera filmed
//   photo              a still a camera took
//   logo_or_graphic    a logo, a brand mark, an icon, a sticker, a title card: flat artwork, often on nothing at all
//   screen_recording   a recording (or a still) of a screen
//
// It matters for one thing above all: how the picture is put in the frame. Footage and photos fill their place
// and are cropped to it. A logo must never be cropped: filled into half of a split screen, a wide wordmark comes
// out as four huge letters. So a logo is always drawn whole, at a little over half of its place with clear room
// round it, on a clean badge, as a corner mark, on a card or on an end card (engine/camera.js boxFor,
// engine/paint.js). A screen recording is drawn whole too, because its edges are where its menus are.
//
// How it is told:
//   - the picture itself, from one small copy of it (64 by 64, with its alpha channel): how much of it is see-
//     through, how few colours it is made of, how much of it is flat, how sharp its edges are;
//   - its name ("logo", "brand", "icon", "wordmark"; "screen recording", "screenshot", "capture");
//   - what it is (an SVG is artwork; a short silent video named for a logo is a logo sting).
// The person can always say otherwise (the library's "Treat as" menu): `by: 'me'` is never overruled.
//
// Used by the window (the browser edition measures on a canvas) and by the main process (desktop/media.js has
// FFmpeg make the small copy), so this file imports nothing.

export const ASSET_KINDS = ['footage', 'photo', 'logo_or_graphic', 'screen_recording'];
export const ASSET_LABELS = { footage: 'Footage', photo: 'Photo', logo_or_graphic: 'Logo or graphic', screen_recording: 'Screen recording' };

const LOGO_NAME = /(?:^|[^a-z])(?:logo|logos|logotype|wordmark|brandmark|brand|branding|icon|emblem|watermark|sticker|favicon|monogram|crest|insignia)(?:[^a-z]|$)/i;
const SCREEN_NAME = /(?:screen[\s_.-]?(?:rec|recording|record|capture|cast|grab|shot)|screenshot|screencast|screencapture|simulator[\s_.-]screen|bandicam|camtasia|snagit|sharex|\bobs[\s_.-]|\bloom[\s_.-]|recording[\s_.-]#?\d|zoom_\d)/i;

/**
 * What one small copy of a picture is made of. `rgba` is width * height * 4 bytes, not premultiplied.
 * Resolves { alpha (0-1: the share of it that is at all see-through), clear (the share that is fully see-through),
 *   flat (the share of what can be seen that is one of its four commonest colours), colours (how many colours
 *   make up 95 % of what can be seen, of 512), edge (the share of neighbours that differ sharply), soft (the share
 *   that differ a little: the grain and gradients of a photograph), ink (how bright what can be seen is, 0-1),
 *   border (the share of the outermost ring that is see-through or the commonest colour) }.
 */
export function measurePixels(rgba, w, h) {
  const n = w * h;
  if (!rgba || rgba.length < n * 4 || n < 16) return null;
  let part = 0, clear = 0, seen = 0, lum = 0;
  const hist = new Map();
  const key = (i) => ((rgba[i] >> 5) << 6) | ((rgba[i + 1] >> 5) << 3) | (rgba[i + 2] >> 5);
  const L = new Float32Array(n);
  const A = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const i = p * 4, a = rgba[i + 3];
    A[p] = a;
    if (a < 250) part++;
    if (a < 16) { clear++; L[p] = -1; continue; }
    const l = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255;
    L[p] = l; lum += l; seen++;
    const k = key(i);
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  const counts = [...hist.entries()].sort((a, b) => b[1] - a[1]);
  const top4 = counts.slice(0, 4).reduce((s, c) => s + c[1], 0);
  let acc = 0, colours = 0;
  for (const c of counts) { acc += c[1]; colours++; if (acc >= seen * 0.95) break; }
  // Neighbours across and down: a sharp step (artwork, writing, the edge of a window) or a small one (a photograph).
  let pairs = 0, sharp = 0, soft = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (L[p] < 0) continue;
    for (const q of [x + 1 < w ? p + 1 : -1, y + 1 < h ? p + w : -1]) {
      if (q < 0 || L[q] < 0) continue;
      pairs++;
      const d = Math.abs(L[p] - L[q]);
      if (d > 0.25) sharp++; else if (d > 0.012) soft++;
    }
  }
  // The outermost ring: see-through, or all of the commonest colour (a logo on a plain ground).
  const common = counts.length ? counts[0][0] : -1;
  let ring = 0, plain = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x > 0 && x < w - 1 && y > 0 && y < h - 1) continue;
    ring++;
    const p = y * w + x;
    if (A[p] < 16 || key(p * 4) === common) plain++;
  }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  return { alpha: r3(part / n), clear: r3(clear / n), flat: r3(seen ? top4 / seen : 0), colours, edge: r3(pairs ? sharp / pairs : 0), soft: r3(pairs ? soft / pairs : 0), ink: r3(seen ? lum / seen : 0), border: r3(ring ? plain / ring : 0) };
}

/**
 * The kind of a file: { kind, tone ('dark' | 'light': how bright the artwork itself is, so the card it goes on can
 * be chosen to show it), why: [plain reasons] }. `px` is measurePixels() of a small copy (null when none could be
 * made: the name and the format still decide).
 *   file: { kind: 'video' | 'image' | 'audio', name, width, height, duration, hasAudio, faces: { found } }
 */
export function classifyAsset(file, px = null) {
  const f = file || {};
  if (f.kind === 'audio') return null;
  const name = String(f.name || '');
  const why = [];
  const tone = px && px.ink > 0.62 ? 'light' : 'dark';
  const logoName = LOGO_NAME.test(name), screenName = SCREEN_NAME.test(name);
  const svg = /\.svg$/i.test(name);
  // Flat artwork: few colours, mostly flat, on a plain ground, without the grain of a photograph.
  const flatArt = !!px && px.flat >= 0.62 && px.colours <= 28 && px.soft <= 0.3 && px.border >= 0.7;
  if (f.kind === 'image') {
    if (svg) return { kind: 'logo_or_graphic', tone, why: ['it is an SVG: drawn artwork'] };
    if (px && px.clear >= 0.06) {
      why.push(`${Math.round(px.clear * 100)} % of it is see-through`);
      if (logoName) why.push('its name says so');
      return { kind: 'logo_or_graphic', tone, why };
    }
    if (screenName) return { kind: 'screen_recording', tone, why: ['its name says it is a picture of a screen'] };
    if (logoName) return { kind: 'logo_or_graphic', tone, why: ['its name says so'] };
    if (flatArt) return { kind: 'logo_or_graphic', tone, why: [`it is flat artwork on a plain ground (${px.colours} colours, ${Math.round(px.flat * 100)} % of it in four of them)`] };
    return { kind: 'photo', tone, why: ['a still with the detail of a photograph'] };
  }
  // A video.
  if (screenName) return { kind: 'screen_recording', tone, why: ['its name says it is a recording of a screen'] };
  const short = (Number(f.duration) || 0) > 0 && Number(f.duration) <= 12;
  if (logoName && short) return { kind: 'logo_or_graphic', tone, why: ['a short clip named for a logo'] };
  // A screen: flat areas with sharp edges and writing, nobody in it, the shape of a monitor or a phone.
  const noFace = !f.faces || !(f.faces.found > 0);
  if (px && noFace && px.flat >= 0.55 && px.colours <= 40 && px.edge >= 0.03 && px.soft <= 0.28) return { kind: 'screen_recording', tone, why: [`large flat areas with sharp edges and nobody in the picture (${Math.round(px.flat * 100)} % in four colours)`] };
  // (Judged by its pixels alone, and only when it is silent: a clip with a sound track of its own is footage, however
  // plain its picture. `by: 'pixels'` says the name did not say so: the cut then never turns such a clip, used as a
  // scene's own picture, into an end card by itself.)
  if (flatArt && short && noFace && f.hasAudio === false) return { kind: 'logo_or_graphic', tone, by: 'pixels', why: ['a short silent clip of flat artwork on a plain ground'] };
  return { kind: 'footage', tone, why: ['a moving picture with the detail of filmed footage'] };
}

/** The kind a record is treated as: what the person said, else what was worked out, else by what it is. */
export function assetKind(rec) {
  const a = rec && rec.asset;
  if (a && ASSET_KINDS.includes(a.kind)) return a.kind;
  return rec && rec.kind === 'image' ? 'photo' : 'footage';
}
export const isLogo = (rec) => assetKind(rec) === 'logo_or_graphic';

/**
 * How a logo is put in a place, by rule: whole (contain), at most `LOGO.most` of the place's width and of its
 * height, so there is at least `LOGO.pad` of clear room on every side.
 */
export const LOGO = { most: 0.6, min: 0.55, max: 0.65, pad: 0.12 };
/** The box a logo of shape `sa` (width / height) takes inside a place { x, y, w, h }: centred, whole. */
export function logoBox(sa, place, most = LOGO.most) {
  const m = Math.min(LOGO.max, Math.max(LOGO.min, most));
  const mw = place.w * m, mh = place.h * m;
  let w = mw, h = w / Math.max(0.01, sa);
  if (h > mh) { h = mh; w = h * sa; }
  return { x: place.x + (place.w - w) / 2, y: place.y + (place.h - h) / 2, w, h };
}
