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
/** A dark edge all round the letters, then the soft shadow: light words stay readable on any colour behind them. */
const OUTLINE = (size: number) => {
  const e = Math.max(2, size * 0.035).toFixed(1);
  return `${e}px 0 0 #000, -${e}px 0 0 #000, 0 ${e}px 0 #000, 0 -${e}px 0 #000, ${SHADOW}`;
};
const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿ]/;
export const isArabic = (text: string, language: string | null) => language === "ar" || ARABIC.test(text);

type Look = { font: string; weight: number; size: number; upper: boolean; color: string; active: string; dim?: string };

function look(style: CaptionStyle, base: number, arabic: boolean, fonts: FontNames): Look {
  const sans = arabic ? fonts.arabic : fonts.inter;
  switch (style) {
    case "vu_blue": return { font: arabic ? fonts.arabic : fonts.montserrat, weight: 800, size: base, upper: !arabic, color: "#FFFFFF", active: "#2F6BFF" };
    case "vu_yellow": return { font: arabic ? fonts.arabic : fonts.anton, weight: arabic ? 800 : 400, size: base * 1.2, upper: !arabic, color: "#FFFFFF", active: "#FFD60A" };
    case "vu_glow": return { font: sans, weight: 600, size: base * 0.92, upper: false, color: "#FFFFFF", active: "#FFFFFF" };
    case "karaoke": return { font: sans, weight: 800, size: base * 0.92, upper: false, color: "#FFFFFF", active: "#FFD60A", dim: "#FFFFFF" };
    case "minimal": return { font: sans, weight: 600, size: base * 0.75, upper: false, color: "#FFFFFF", active: "#FFFFFF" };
    case "word_pill": return { font: sans, weight: 800, size: base * 0.78, upper: false, color: "#FFFFFF", active: "#7C8CFF" };
    case "clean_block": return { font: sans, weight: 600, size: base * 0.66, upper: false, color: "#FFFFFF", active: "#FFFFFF" };
    case "highlighter": return { font: sans, weight: 700, size: base * 0.76, upper: false, color: "#FFFFFF", active: "#FFE14D" };
    case "depth": return { font: arabic ? fonts.arabic : fonts.anton, weight: arabic ? 800 : 400, size: base * 2.2, upper: !arabic, color: "#FFFFFF", active: "#FFFFFF" };
    case "clean_pop":
    default: return { font: sans, weight: 800, size: base, upper: false, color: "#FFFFFF", active: "#FFFFFF" };
  }
}

/**
 * How high above the bottom of the frame the tallest caption on screen between `from` and `to` (output seconds) can
 * reach, in pixels: two lines of its look plus its lift (and the phrase block's padding). 0 when no caption shows.
 * Used to keep text pops clear of the captions (Rushes arrange rule 2).
 */
export function captionTopPx(spec: RenderSpec, from: number, to: number, width: number, height: number, fonts: FontNames): number {
  const vertical = height > width;
  const base = Math.min(width, height) * (vertical ? 0.072 : 0.07);
  let top = 0;
  for (const c of spec.captions) {
    if (c.end <= from || c.start >= to || c.style === "depth" || c.style === "kinetic") continue; // depth captions sit up high; kinetic ones are placed round the speaker
    const l = look(c.style, base, isArabic(c.text, spec.language), fonts);
    const lift = c.style === "minimal" ? 0 : base * 0.4;
    const pad = c.style === "clean_block" ? l.size * 0.56 : 0;
    top = Math.max(top, height * spec.safe.bottom + lift + l.size * 1.12 * 2 + l.size * 0.08 + pad);
  }
  return top;
}

/** The caption's box and each word's text and style, `frame` frames after the caption appeared. */
export function captionLayout(caption: RenderCaption, spec: RenderSpec, frame: number, fps: number, width: number, height: number, fonts: FontNames):
  { box: CSSProperties; words: { text: string; style: CSSProperties }[]; matte?: string } {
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
  if (caption.style !== "clean_block" && caption.style !== "depth") {
    // Room under the second line for the tails of g, y and p (and Arabic letters), which the clipping cut off flat. The
    // words stay where they were: the box only reaches lower, no further than where a third line would start.
    const tails = l.size * 0.08;
    Object.assign(box, { boxSizing: "content-box", paddingBottom: tails, bottom: Number(box.bottom) - tails });
  }
  if (caption.style === "clean_block") {
    // A calm phrase on a soft dark block, nothing jumps (Rushes "Clean Phrase Block").
    Object.assign(box, {
      left: "50%", right: "auto", transform: "translateX(-50%)", maxWidth: width * (1 - spec.safe.left - spec.safe.right),
      background: "rgba(11,12,14,0.62)", borderRadius: l.size * 0.5, padding: `${l.size * 0.28}px ${l.size * 0.6}px`,
      opacity: interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" }), maxHeight: l.size * 1.12 * 2 + l.size * 0.7,
    });
  }

  let matte: string | undefined;
  if (caption.style === "depth") {
    // Up high, where the head passes in front of the words; no shadow (the depth is the speaker over them).
    Object.assign(box, { bottom: undefined, top: height * Math.max(spec.safe.top, 0.14), lineHeight: 0.95, rowGap: 0, maxHeight: l.size * 0.95 * 2 + l.size * 0.1 });
    const m = spec.depthMattes;
    const k = m ? Math.floor(t * m.fps + 1e-6) : -1;
    if (m && m.spans.some(([a, b]) => k >= a && k <= b)) matte = `depth/m-${k}.png`;
  }

  return {
    box,
    matte,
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
          // Words still to come are solid white: see-through ones let the shadow behind them show, a grey nobody could read.
          style.color = spoken ? l.active : l.dim!;
          style.textShadow = OUTLINE(l.size);
          break;
        case "minimal":
          break;
        case "word_pill":
          // The phrase stays up and a pill of colour sits on the word being said.
          if (current) {
            style.background = l.active;
            style.borderRadius = l.size * 0.22;
            style.padding = `0 ${l.size * 0.14}px`;
            style.margin = `0 ${-l.size * 0.14}px`;
            style.textShadow = "none";
          }
          break;
        case "clean_block":
          style.textShadow = "none";
          break;
        case "depth": {
          // Each word rises into place as it is said.
          const k = spoken ? Math.min(1, since / 5) : 0;
          style.textShadow = "none";
          style.opacity = k;
          style.transform = `translateY(${(1 - k) * l.size * 0.35}px)`;
          break;
        }
        case "highlighter": {
          // A highlighter drawn across each word as it is said (left to right, or right to left in Arabic).
          const k = spoken ? Math.min(1, since / 4) : 0;
          const dir = arabic ? "to left" : "to right";
          style.backgroundImage = `linear-gradient(${dir}, ${l.active} ${k * 100}%, transparent ${k * 100}%)`;
          style.backgroundSize = "100% 66%";
          style.backgroundPosition = "0 62%";
          style.backgroundRepeat = "no-repeat";
          // Dark ink once the marker is under most of the word, so it reads on the yellow.
          if (k > 0.5) { style.color = "#141414"; style.textShadow = "none"; }
          break;
        }
      }
      return { text: w.text, style };
    }),
  };
}
