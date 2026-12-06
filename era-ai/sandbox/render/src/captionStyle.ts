import type { CSSProperties } from "react";
import { interpolate, spring } from "remotion";
import type { CaptionStyle, RenderCaption, RenderSpec } from "./types";

/**
 * What a caption looks like at a frame: its box and every word's style. Pure (no fonts loaded, no DOM), so the
 * renderer can also run it in Node (render.mjs, through Node's type stripping) to find frames that look the same:
 * those are drawn once (lib: frameKeys there). Keep it free of anything but `remotion`'s maths and erasable types.
 */

export type FontNames = { inter: string; anton: string; montserrat: string; arabic: string };

const SHADOW = "0 0 2px rgba(0,0,0,0.9), 0 2px 6px rgba(0,0,0,0.6), 0 4px 18px rgba(0,0,0,0.55)";
const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿ]/;
export const isArabic = (text: string, language: string | null) => language === "ar" || ARABIC.test(text);

type Look = { font: string; weight: number; size: number; upper: boolean; color: string; active: string; dim?: string };

function look(style: CaptionStyle, base: number, arabic: boolean, fonts: FontNames): Look {
  const sans = arabic ? fonts.arabic : fonts.inter;
  switch (style) {
    case "vu_blue": return { font: arabic ? fonts.arabic : fonts.montserrat, weight: 800, size: base, upper: !arabic, color: "#FFFFFF", active: "#2F6BFF" };
    case "vu_yellow": return { font: arabic ? fonts.arabic : fonts.anton, weight: arabic ? 800 : 400, size: base * 1.2, upper: !arabic, color: "#FFFFFF", active: "#FFD60A" };
    case "vu_glow": return { font: sans, weight: 600, size: base * 0.92, upper: false, color: "#FFFFFF", active: "#FFFFFF" };
    case "karaoke": return { font: sans, weight: 800, size: base * 0.92, upper: false, color: "#FFE066", active: "#FFE066", dim: "rgba(255,255,255,0.55)" };
    case "minimal": return { font: sans, weight: 600, size: base * 0.75, upper: false, color: "#FFFFFF", active: "#FFFFFF" };
    case "clean_pop":
    default: return { font: sans, weight: 800, size: base, upper: false, color: "#FFFFFF", active: "#FFFFFF" };
  }
}

/** The caption's box and each word's text and style, `frame` frames after the caption appeared. */
export function captionLayout(caption: RenderCaption, spec: RenderSpec, frame: number, fps: number, width: number, height: number, fonts: FontNames):
  { box: CSSProperties; words: { text: string; style: CSSProperties }[] } {
  const t = caption.start + frame / fps; // output time now
  const arabic = isArabic(caption.text, spec.language);
  const vertical = height > width;
  // Sized to read on a phone: about 78 px on a 1080-wide vertical frame, 76 px on 16:9.
  const base = Math.min(width, height) * (vertical ? 0.072 : 0.07);
  const l = look(caption.style, base, arabic, fonts);
  const words = caption.words.length ? caption.words : [{ text: caption.text, start: caption.start, end: caption.end }];
  const appear = caption.style === "minimal" ? 1 : interpolate(frame, [0, 3], [0, 1], { extrapolateRight: "clamp" });

  const box: CSSProperties = {
    position: "absolute",
    left: width * spec.safe.left,
    right: width * spec.safe.right,
    bottom: height * spec.safe.bottom + (caption.style === "minimal" ? 0 : base * 0.4),
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "baseline",
    columnGap: l.size * 0.28,
    rowGap: l.size * 0.08,
    direction: arabic ? "rtl" : "ltr",
    fontFamily: l.font,
    fontWeight: l.weight,
    fontSize: l.size,
    lineHeight: 1.12,
    textAlign: "center",
    textTransform: l.upper ? "uppercase" : caption.style === "minimal" && !arabic ? "lowercase" : "none",
    letterSpacing: caption.style === "vu_yellow" ? "0.01em" : caption.style === "vu_blue" ? "-0.01em" : "normal",
    opacity: appear,
    // At most two lines on screen (the style rule); Remotion never scrolls, so anything longer is clipped.
    maxHeight: l.size * 1.12 * 2 + l.size * 0.08,
    overflow: "hidden",
  };

  return {
    box,
    words: words.map((w) => {
      const spoken = t >= w.start;
      const current = spoken && t < w.end;
      const since = (t - w.start) * fps; // frames since this word started
      const style: CSSProperties = { display: "inline-block", color: l.color, textShadow: SHADOW, whiteSpace: "pre" };
      switch (caption.style) {
        case "vu_blue":
        case "vu_yellow":
          if (current) {
            style.color = l.active;
            style.transform = `scale(${1 + 0.06 * Math.min(1, since / 3)})`;
          }
          break;
        case "vu_glow":
          style.opacity = spoken ? interpolate(since, [0, 6], [0.25, 1], { extrapolateRight: "clamp" }) : 0.25;
          style.textShadow = `0 0 ${base * 0.3}px rgba(255,255,255,0.75), ${SHADOW}`;
          break;
        case "clean_pop": {
          const s = spoken ? spring({ frame: Math.max(0, since), fps, config: { damping: 12, stiffness: 220, mass: 0.6 } }) : 0;
          style.opacity = spoken ? 1 : 0;
          style.transform = `scale(${0.6 + 0.4 * s})`;
          break;
        }
        case "karaoke":
          style.color = spoken ? l.active : l.dim!;
          break;
        case "minimal":
          break;
      }
      return { text: w.text, style };
    }),
  };
}
