// 6.0: the colour pipeline (spec section 6). Pure: no canvas here except where a function is handed one.
//   Auto log CST -> Rec.709 -> exposure (blacks to 0-5 IRE, whites to 90-100 IRE) -> white balance -> skin-tone
//   guardrail (vectorscope 123° ± 8°, CIELAB a* > 0, b* > 0, 0 <= b* - a* <= 15, never brighter on darker skin)
//   -> one of four looks -> L-channel sharpening. Everything but the sharpening and the halation is baked into one
//   33-point 3D LUT per clip, so preview and export apply the same numbers (both draw through engine/compose.js).
// Also here: WCAG contrast (relative luminance, the 4.5:1 rule) for the scrim fallback and QA_VIS_02.

export const LUT_SIZE = 33;
export const LOOKS = {
  none: { label: 'No look' },
  teal_orange: { label: 'Teal & Orange', shadowHue: 192, highlightHue: 32, split: 0.075, sat: 1.06, contrast: 1.08 },
  moody_documentary: { label: 'Moody Desaturated Documentary', sat: 0.72, lift: 0.03, shadowHue: 210, split: 0.03, contrast: 1.04, roll: 0.95 },
  clean_high_contrast: { label: 'High-Contrast Clean Commercial', sat: 1.1, contrast: 1.18, sharpen: 0.35 },
  vintage_film: { label: 'Vintage Film Emulation', lift: 0.07, sat: 0.9, warm: 0.04, contrast: 0.96, roll: 0.94, halation: { above: 0.82, strength: 0.32 }, grain: 0.28 },
};
export const LOOK_IDS = Object.keys(LOOKS).filter((k) => k !== 'none');
export const SKIN = { angle: 123, tolerance: 8, labBMinusAMax: 15, darkL: 50 };
export const EXPOSURE = { black: [0, 0.05], white: [0.9, 1.0], blackTo: 0.03, whiteTo: 0.95, maxGain: 1.6 };
export const WCAG = { min: 4.5, scrimAlpha: [0.54, 0.6], blurPx: [8, 16] };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

// ---- colour science ------------------------------------------------------------------------------------------
export const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const toGamma = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(Math.max(0, c), 1 / 2.4) - 0.055);
/** Rec.709 luma and the two colour differences (display-referred). */
export function ycbcr([r, g, b]) {
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [y, (b - y) / 1.8556, (r - y) / 1.5748];
}
export function fromYcbcr([y, cb, cr]) {
  const r = y + 1.5748 * cr, b = y + 1.8556 * cb;
  const g = (y - 0.2126 * r - 0.0722 * b) / 0.7152;
  return [r, g, b];
}
/** Where a colour sits on a vectorscope: its angle in degrees (skin tones run along about 123°) and its reach. */
export function scopeOf(rgb) {
  const [, cb, cr] = ycbcr(rgb);
  let a = (Math.atan2(cr, cb) * 180) / Math.PI;
  if (a < 0) a += 360;
  return { angle: a, chroma: Math.hypot(cb, cr) };
}
/** CIELAB (D65) of a display-referred sRGB / Rec.709 colour. */
export function lab([r, g, b]) {
  const R = toLinear(clamp01(r)), G = toLinear(clamp01(g)), B = toLinear(clamp01(b));
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
/** WCAG relative luminance and contrast ratio. */
export const relLuminance = ([r, g, b]) => 0.2126 * toLinear(clamp01(r)) + 0.7152 * toLinear(clamp01(g)) + 0.0722 * toLinear(clamp01(b));
export function contrastRatio(a, b) {
  const la = relLuminance(a), lb = relLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** How much a colour counts as skin (0 to 1): on the skin line within 8°, fading out by 16°, not grey, not black or white. */
export function skinWeight(rgb) {
  const { angle, chroma } = scopeOf(rgb);
  const y = ycbcr(rgb)[0];
  if (chroma < 0.02 || y < 0.06 || y > 0.95) return 0;
  const d = Math.abs(angle - SKIN.angle);
  const a = d <= SKIN.tolerance ? 1 : d >= SKIN.tolerance * 2 ? 0 : 1 - (d - SKIN.tolerance) / SKIN.tolerance;
  return a * Math.min(1, (chroma - 0.02) / 0.03);
}
/** Whether a skin colour keeps to the guardrail: on the line (123° ± 8°) and a* > 0, b* > 0, 0 <= b* - a* <= 15. */
export function skinOk(rgb) {
  const { angle } = scopeOf(rgb);
  const [, a, b] = lab(rgb);
  return Math.abs(angle - SKIN.angle) <= SKIN.tolerance + 0.5 && a > 0 && b > 0 && b - a >= -0.5 && b - a <= SKIN.labBMinusAMax + 0.5;
}

// ---- log footage ---------------------------------------------------------------------------------------------
/** Sony S-Log3 code value (0-1) to scene linear. */
export function slog3ToLinear(v) {
  const x = v * 1023;
  return x >= 171.2102946929 ? Math.pow(10, (x - 420) / 261.5) * (0.18 + 0.01) - 0.01 : ((x - 95) * 0.01125) / (171.2102946929 - 95);
}
/** Scene linear to Rec.709 display, with a soft shoulder so highlights roll off instead of clipping. */
export function linearTo709(l) {
  const v = Math.max(0, l);
  const t = v / (1 + v * 0.18); // shoulder
  const g = t < 0.018 ? 4.5 * t : 1.099 * Math.pow(t, 0.45) - 0.099;
  return clamp01(g * 1.06);
}
/** Whether a clip's numbers look like log footage: everything pressed into the middle and grey. */
export function looksLog(stats) {
  return !!stats && stats.p1 > 0.07 && stats.p99 < 0.8 && stats.sat < 0.12 && stats.p99 - stats.p1 < 0.62;
}

// ---- what a clip needs -----------------------------------------------------------------------------------------
/** Percentiles of luma, mean saturation and a grey-world white balance from RGBA pixels (every `step`th pixel). */
export function statsOf(data, step = 7) {
  const hist = new Uint32Array(256);
  let n = 0, sat = 0, mr = 0, mg = 0, mb = 0, mid = 0;
  for (let i = 0; i < data.length; i += 4 * step) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    hist[Math.min(255, Math.round(y * 255))]++;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sat += mx > 0 ? (mx - mn) / mx : 0;
    if (y > 0.2 && y < 0.8 && mx - mn < 0.25) { mr += r; mg += g; mb += b; mid++; }
    n++;
  }
  const pct = (q) => { let acc = 0; const want = q * n; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= want) return i / 255; } return 1; };
  return { p1: pct(0.01), p50: pct(0.5), p99: pct(0.99), sat: n ? sat / n : 0, grey: mid > 50 ? [mr / mid, mg / mid, mb / mid] : null, n };
}
/**
 * The settings for one clip from its numbers: log or not, the exposure move (only when the blacks or whites are
 * outside 0-5 IRE and 90-100 IRE), and a white balance (grey world in linear light, at most 15 % a channel, at 80 %).
 */
export function correctionFor(stats, { autoLog = true } = {}) {
  if (!stats) return { log: false, lift: 0, gain: 1, wb: [1, 1, 1] };
  const log = autoLog && looksLog(stats);
  let p1 = stats.p1, p99 = stats.p99;
  if (log) { p1 = linearTo709(slog3ToLinear(p1)); p99 = linearTo709(slog3ToLinear(p99)); }
  const black = p1 > EXPOSURE.black[1] ? p1 - EXPOSURE.blackTo : 0;
  const whiteNow = p99 - black;
  const gain = whiteNow < EXPOSURE.white[0] && whiteNow > 0.05 ? Math.min(EXPOSURE.maxGain, EXPOSURE.whiteTo / whiteNow) : 1;
  let wb = [1, 1, 1];
  if (stats.grey) {
    // Grey world in linear light: each channel's gain toward the mean of the three, at most 15 %, at 80 % strength.
    const lin = stats.grey.map(toLinear), m = (lin[0] + lin[1] + lin[2]) / 3;
    wb = lin.map((c) => 1 + (Math.min(1.15, Math.max(0.85, m / Math.max(1e-4, c))) - 1) * 0.8);
  }
  return { log, lift: Math.round(black * 1000) / 1000, gain: Math.round(gain * 1000) / 1000, wb: wb.map((v) => Math.round(v * 1000) / 1000) };
}

// ---- one colour through the chain -------------------------------------------------------------------------------
const hueVec = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
function applyLook(rgb, L) {
  let [y, cb, cr] = ycbcr(rgb);
  if (L.lift) y = L.lift + y * (1 - L.lift);
  if (L.roll) y = y < 0.7 ? y : 0.7 + (y - 0.7) * L.roll;
  if (L.contrast && L.contrast !== 1) { const s = y - 0.45; y = 0.45 + s * L.contrast; y = y < 0 ? 0 : y > 1 ? 1 - (y - 1) * 0 : y; }
  const sat = L.sat || 1;
  cb *= sat; cr *= sat;
  if (L.split) {
    const ws = Math.pow(1 - clamp01(y), 2), wh = Math.pow(clamp01(y), 2);
    if (L.shadowHue != null) { const [hc, hs] = hueVec(L.shadowHue); cb += hc * L.split * ws; cr += hs * L.split * ws; }
    if (L.highlightHue != null) { const [hc, hs] = hueVec(L.highlightHue); cb += hc * L.split * wh; cr += hs * L.split * wh; }
  }
  if (L.warm) { const [hc, hs] = hueVec(40); cb += hc * L.warm * clamp01(y); cr += hs * L.warm * clamp01(y); }
  return fromYcbcr([clamp01(y), cb, cr]).map(clamp01);
}
/** The skin guardrail: what a skin colour becomes after a look, kept on the skin line and in the LAB window. */
function guardSkin(before, after) {
  const w = skinWeight(before);
  if (w <= 0) return after;
  let out = after;
  // Back onto the skin line: the look's hue, rotated to the nearest edge of 123° ± 8°.
  const [y, cb, cr] = ycbcr(out);
  const ch = Math.hypot(cb, cr);
  let ang = (Math.atan2(cr, cb) * 180) / Math.PI;
  if (ang < 0) ang += 360;
  const lo = SKIN.angle - SKIN.tolerance + 1, hi = SKIN.angle + SKIN.tolerance - 1;
  if (ang < lo || ang > hi) { const t = ((ang < lo ? lo : hi) * Math.PI) / 180; out = fromYcbcr([y, Math.cos(t) * ch, Math.sin(t) * ch]).map(clamp01); }
  // Never brighter on darker skin than it was before the look.
  const Lb = lab(before)[0], La = lab(out)[0];
  if (Lb < SKIN.darkL && La > Lb + 1) { const k = (Lb + 1) / Math.max(1e-3, La); out = out.map((c) => clamp01(toGamma(toLinear(c) * Math.pow(k, 2.2)))); }
  // In the LAB window, else back to the colour before the look (which the look was not allowed to break).
  if (!skinOk(out)) out = skinOk(before) ? before : out;
  return before.map((b, i) => lerp(after[i], out[i], w));
}
/** One colour through the whole chain for a clip (`corr` from correctionFor) and a look id. */
export function gradeColor(rgb, corr = {}, lookId = 'none') {
  let c = rgb.slice(0, 3);
  if (corr.log) c = c.map((v) => linearTo709(slog3ToLinear(v)));
  if (corr.lift || (corr.gain && corr.gain !== 1)) c = c.map((v) => clamp01((v - (corr.lift || 0)) * (corr.gain || 1)));
  if (corr.wb) c = c.map((v, i) => clamp01(toGamma(toLinear(v) * corr.wb[i])));
  const L = LOOKS[lookId] || LOOKS.none;
  if (lookId === 'none' || !LOOKS[lookId]) return c;
  return guardSkin(c, applyLook(c, L));
}

// ---- the LUT -------------------------------------------------------------------------------------------------
const lutMemo = new Map();
/** A 33-point 3D LUT (Uint8 RGB, red fastest) of the chain for a clip's corrections and a look. Memoised. */
export function buildLut(corr = {}, lookId = 'none') {
  const key = JSON.stringify([corr.log ? 1 : 0, corr.lift || 0, corr.gain || 1, corr.wb || [1, 1, 1], lookId]);
  if (lutMemo.has(key)) return lutMemo.get(key);
  const N = LUT_SIZE, out = new Float32Array(N * N * N * 3);
  let o = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    const c = gradeColor([r / (N - 1), g / (N - 1), b / (N - 1)], corr, lookId);
    out[o++] = c[0] * 255; out[o++] = c[1] * 255; out[o++] = c[2] * 255;
  }
  if (lutMemo.size > 64) lutMemo.clear();
  lutMemo.set(key, out);
  return out;
}
/** Apply a LUT to RGBA pixels in place (trilinear), then sharpen the luma by `sharpen` (0 to 0.5) if asked. */
export function applyLut(data, width, height, lut, { sharpen = 0 } = {}) {
  const N = LUT_SIZE, s = (N - 1) / 255, N2 = N * N;
  for (let i = 0; i < data.length; i += 4) {
    const fr = data[i] * s, fg = data[i + 1] * s, fb = data[i + 2] * s;
    const r0 = fr | 0, g0 = fg | 0, b0 = fb | 0;
    const r1 = r0 < N - 1 ? r0 + 1 : r0, g1 = g0 < N - 1 ? g0 + 1 : g0, b1 = b0 < N - 1 ? b0 + 1 : b0;
    const dr = fr - r0, dg = fg - g0, db = fb - b0;
    const i000 = (b0 * N2 + g0 * N + r0) * 3, i100 = (b0 * N2 + g0 * N + r1) * 3, i010 = (b0 * N2 + g1 * N + r0) * 3, i110 = (b0 * N2 + g1 * N + r1) * 3;
    const i001 = (b1 * N2 + g0 * N + r0) * 3, i101 = (b1 * N2 + g0 * N + r1) * 3, i011 = (b1 * N2 + g1 * N + r0) * 3, i111 = (b1 * N2 + g1 * N + r1) * 3;
    for (let c = 0; c < 3; c++) {
      const c00 = lut[i000 + c] + (lut[i100 + c] - lut[i000 + c]) * dr, c10 = lut[i010 + c] + (lut[i110 + c] - lut[i010 + c]) * dr;
      const c01 = lut[i001 + c] + (lut[i101 + c] - lut[i001 + c]) * dr, c11 = lut[i011 + c] + (lut[i111 + c] - lut[i011 + c]) * dr;
      const c0 = c00 + (c10 - c00) * dg, c1 = c01 + (c11 - c01) * dg;
      data[i + c] = c0 + (c1 - c0) * db;
    }
  }
  if (sharpen > 0 && width > 2 && height > 2) sharpenLuma(data, width, height, sharpen);
}
/** Unsharp mask on luma only (3x3), added equally to R, G and B so colours do not fringe: the L-channel sharpen. */
export function sharpenLuma(data, w, h, amount) {
  const Y = new Float32Array(w * h);
  for (let p = 0, i = 0; p < Y.length; p++, i += 4) Y[p] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const blur = (Y[p - w - 1] + Y[p - w] + Y[p - w + 1] + Y[p - 1] + Y[p] + Y[p + 1] + Y[p + w - 1] + Y[p + w] + Y[p + w + 1]) / 9;
      const d = (Y[p] - blur) * amount;
      if (d > 0.5 || d < -0.5) { const i = p * 4; data[i] += d; data[i + 1] += d; data[i + 2] += d; }
    }
  }
}
/**
 * Red-weighted halation: a mask of what is brighter than `above` (80-85 IRE), tinted red-orange, into RGBA pixels
 * of a small canvas, to be blurred and laid over the picture in Screen by the caller.
 */
export function halationMask(src, dst, above = 0.82) {
  for (let i = 0; i < src.length; i += 4) {
    const y = (0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2]) / 255;
    const m = y > above ? Math.min(1, (y - above) / (1 - above)) : 0;
    dst[i] = 255 * m; dst[i + 1] = 70 * m; dst[i + 2] = 30 * m; dst[i + 3] = 255;
  }
}
/** The colour pipeline a timeline's look asks for: { on, look, autoLog, sharpen, halation, grain } or { on: false }. */
export function pipelineOf(look) {
  const L = look || {};
  const id = LOOKS[L.colorLook] ? L.colorLook : 'none';
  if (id === 'none' && L.autoGrade !== true) return { on: false };
  const def = LOOKS[id];
  return { on: true, look: id, autoLog: L.autoLog !== false, sharpen: def.sharpen != null ? def.sharpen : 0.22, halation: def.halation || null, grain: def.grain || 0 };
}
