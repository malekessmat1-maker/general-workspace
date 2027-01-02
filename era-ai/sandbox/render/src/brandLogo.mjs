/**
 * A brand logo, checked: what kind of image the bytes really are (PNG, JPEG or WebP; never SVG or anything else) and its
 * size in pixels, read from the header. Shared by Era (src/lib/render/launch-brand.ts, when the brand kit's logo goes into
 * a launch film) and the renderer (render.mjs, when it downloads the logo). It lives in src/ so every renderer image carries it, so both accept exactly the same files.
 */

/** The most bytes a logo may have (the brand kit takes 2 MB). */
export const MAX_LOGO_BYTES = 2_000_000;

/** `{ type, width, height }` for a PNG, JPEG or WebP, or null for anything else (SVG, HTML, a broken file). */
export function logoInfo(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length < 16) return null;
  const u16be = (i) => (b[i] << 8) | b[i + 1];
  const u32be = (i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  const u16le = (i) => b[i] | (b[i + 1] << 8);
  const u24le = (i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  const ok = (type, width, height) => (width > 0 && height > 0 && width <= 20000 && height <= 20000 ? { type, width, height } : null);
  // PNG: the signature, then IHDR's width and height.
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b.length >= 24) return ok("png", u32be(16), u32be(20));
  // JPEG: walk the segments to the first start-of-frame.
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
      const len = u16be(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return ok("jpeg", u16be(i + 7), u16be(i + 5));
      i += 2 + len;
    }
    return null;
  }
  // WebP: RIFF....WEBP, then a VP8 / VP8L / VP8X chunk.
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" && b.length >= 30) {
    const chunk = String.fromCharCode(...b.slice(12, 16));
    if (chunk === "VP8X") return ok("webp", u24le(24) + 1, u24le(27) + 1);
    if (chunk === "VP8L") {
      const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return ok("webp", (v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1);
    }
    if (chunk === "VP8 ") return ok("webp", u16le(26) & 0x3fff, u16le(28) & 0x3fff);
  }
  return null;
}

/** Width over height, kept to what the templates can lay out (a tall mark to a very wide wordmark). */
export function logoAspect(info) {
  if (!info) return 1;
  return Math.max(0.25, Math.min(8, info.width / info.height));
}
