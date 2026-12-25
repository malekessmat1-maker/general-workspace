// 6.0: the platforms' safe zones (schema 1.0.0 safeZoneProfile), measured on 1080 x 1920 for 9:16 and on 1920 x 1080
// for 16:9, and scaled with the frame (2/3 at 720p, 4/3 at 1440p, 2x at 4K). Every caption and graphic is placed
// inside the take's profile; the preview can draw the profile over the picture; nothing here is drawn into the export.
//
// 9:16, margins in px (top, bottom, left, right):
//   TikTok Organic              130 320  44 140
//   Instagram Reels Organic     108 320  60 120
//   YouTube Shorts Organic      180 380  60 150
//   Universal Organic (default) 180 380  60 150
//   TikTok In-Feed Ad (L-shape) 240 660 120 120 above y 840, 300 from y 840 (the column of buttons)
//   Instagram Reels Ad          269 672  65  65
//   YouTube Shorts Ad           288 672  48 192
//   Universal Paid Ad           288 672 120 300
// Captions: lowest baseline y <= 1520 organic, 1248 paid. The opening hook banner sits in y 288 to 720.
// 16:9 (SMPTE ST 2046-1 / EBU R 95): 93% action safe (67 / 38 px), 90% title safe (96 / 54 px); the eye-line at a
// third of the height (30% to 36%); lower thirds from x 96 and in y 842 to 972; YouTube's end screen needs the
// last 5 to 20 seconds clear (its elements are at least 300 x 300).
export const SAFE_ZONES = {
  universal_organic_9x16: { label: 'Universal organic', aspect: '9:16', top: 180, bottom: 380, left: 60, right: 150, paid: false },
  tiktok_organic: { label: 'TikTok', aspect: '9:16', top: 130, bottom: 320, left: 44, right: 140, paid: false },
  reels_organic: { label: 'Instagram Reels', aspect: '9:16', top: 108, bottom: 320, left: 60, right: 120, paid: false },
  shorts_organic: { label: 'YouTube Shorts', aspect: '9:16', top: 180, bottom: 380, left: 60, right: 150, paid: false },
  tiktok_ad: { label: 'TikTok in-feed ad', aspect: '9:16', top: 240, bottom: 660, left: 120, right: 120, paid: true, lshape: { y: 840, right: 300 } },
  reels_ad: { label: 'Instagram Reels ad', aspect: '9:16', top: 269, bottom: 672, left: 65, right: 65, paid: true },
  shorts_ad: { label: 'YouTube Shorts ad', aspect: '9:16', top: 288, bottom: 672, left: 48, right: 192, paid: true },
  universal_paid_9x16: { label: 'Universal paid ad', aspect: '9:16', top: 288, bottom: 672, left: 120, right: 300, paid: true },
  title_safe_16x9: { label: '16:9 title safe (90%)', aspect: '16:9', top: 54, bottom: 54, left: 96, right: 96, paid: false, endScreen: [5, 20] },
  action_safe_16x9: { label: '16:9 action safe (93%)', aspect: '16:9', top: 38, bottom: 38, left: 67, right: 67, paid: false, endScreen: [5, 20] },
};
export const DEFAULT_ZONE = { '9:16': 'universal_organic_9x16', '16:9': 'title_safe_16x9' };
export const CAPTION_FLOOR = { organic: 1520, paid: 1248 };
export const HOOK_BAND = [288, 720];
export const EYE_LINE_16x9 = { at: 1 / 3, tolerance: [0.3, 0.36] };
export const LOWER_THIRD_16x9 = { xMin: 96, y: [842, 972] };

/** The profile a take uses: its own if it names one that fits its shape, else the shape's default. */
export function zoneOf(tl, W, H) {
  const tall = H > W * 1.2, wide = W > H * 1.2;
  const id = tl && tl.safeZone;
  const z = SAFE_ZONES[id];
  if (z && ((tall && z.aspect === '9:16') || (wide && z.aspect === '16:9'))) return { id, ...z };
  if (tall) return { id: DEFAULT_ZONE['9:16'], ...SAFE_ZONES[DEFAULT_ZONE['9:16']] };
  if (wide) return { id: DEFAULT_ZONE['16:9'], ...SAFE_ZONES[DEFAULT_ZONE['16:9']] };
  // A square (or near) frame: the 16:9 title-safe proportions of its own size.
  return { id: 'square', label: 'Square', aspect: '1:1', top: 54, bottom: 54, left: 54, right: 54, paid: false, ref: 1080 };
}

/**
 * The margins of a profile in this frame's pixels: scaled by the frame's short side against 1080 (so 2/3 at 720p,
 * 4/3 at 1440p, 2x at 4K), mirrored left to right for right-to-left languages.
 * Resolves { top, bottom, left, right, lshape?, captionFloor, hook: [y0, y1], scale, id, paid }.
 */
export function marginsFor(zone, W, H, { rtl = false } = {}) {
  const k = Math.min(W, H) / 1080;
  const m = { top: zone.top * k, bottom: zone.bottom * k, left: zone.left * k, right: zone.right * k };
  if (rtl) [m.left, m.right] = [m.right, m.left];
  const out = { ...m, scale: k, id: zone.id, paid: !!zone.paid, rtl };
  if (zone.lshape) out.lshape = { y: zone.lshape.y * k, side: rtl ? 'left' : 'right', margin: zone.lshape.right * k };
  if (zone.aspect === '9:16') { out.captionFloor = (zone.paid ? CAPTION_FLOOR.paid : CAPTION_FLOOR.organic) * k; out.hook = [HOOK_BAND[0] * k, HOOK_BAND[1] * k]; }
  else out.hook = [m.top, H * 0.4];
  if (zone.endScreen) out.endScreen = zone.endScreen;
  return out;
}

/** The margin on the side of the L at a height range (the TikTok ad's column of buttons), else the plain one. */
export function sideAt(m, y0, y1, side = 'right') {
  if (!m.lshape || m.lshape.side !== side) return m[side];
  return y1 > m.lshape.y ? m.lshape.margin : m[side];
}

/** The margins for a frame and a take's setting in one call: what every placer uses. */
export function safeFor({ width = 1080, height = 1920, safeZone = '', rtl = false } = {}) {
  const z = marginsFor(zoneOf({ safeZone }, width, height), width, height, { rtl: !!rtl });
  // What words are placed inside: the profile's rectangle (for the TikTok ad's L the narrower one, 660 x 1020) and,
  // on 9:16, nothing lower than the caption floor (y 1520 organic, 1248 paid). `raw` keeps the profile as drawn.
  const raw = { top: z.top, bottom: z.bottom, left: z.left, right: z.right };
  const out = { ...z, raw };
  if (z.captionFloor) out.bottom = Math.max(z.bottom, height - z.captionFloor);
  if (z.lshape) out[z.lshape.side] = Math.max(z[z.lshape.side], z.lshape.margin);
  return out;
}

/** The rectangles of a profile, for drawing it over the preview: [{ x, y, w, h }] of the area that is safe. */
export function safeRects(m, W, H) {
  if (!m.lshape) return [{ x: m.left, y: m.top, w: W - m.left - m.right, h: H - m.top - m.bottom }];
  const yL = m.lshape.y;
  const upper = { x: m.left, y: m.top, w: W - m.left - m.right, h: yL - m.top };
  const lower = m.lshape.side === 'right' ? { x: m.left, y: yL, w: W - m.left - m.lshape.margin, h: H - m.bottom - yL } : { x: m.lshape.margin, y: yL, w: W - m.lshape.margin - m.right, h: H - m.bottom - yL };
  return [upper, lower];
}
