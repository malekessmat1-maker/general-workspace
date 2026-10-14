import type { CSSProperties } from "react";
import { type CaptionFontId, type CaptionTemplateId, fontFamily } from "@/content/captions";

/**
 * How each caption template is drawn live — the "Your version" preview of a template, in the
 * viewer's own colours, font and speed. Matched by eye to each template's sample edit; the sample
 * video itself is always the reference.
 */

/** How a run of words is painted. */
type Paint =
  | "solid" // a flat colour
  | "silver" // the colour fading to silver toward the baseline
  | "lit" // the colour, lit from above
  | "gold" // the colour as polished metal: light at the top, deepening toward the baseline
  | "chrome"; // the text colour at the top running into the highlight colour at the bottom

type Effect = "soft" | "shadow" | "stroke" | "extrude" | "glow";

export type TextSpec = {
  font: Exclude<CaptionFontId, "auto">;
  weight: number;
  italic?: boolean;
  upper?: boolean;
  /** Size relative to the caption's base size. */
  scale: number;
  tracking: string;
  /** Average glyph width in em, used to keep the longest line inside the frame. */
  em: number;
  colour: "text" | "highlight";
  paint: Paint;
  effect: Effect;
  /** Glow radius (em) and strength (% of the colour) for the glow effect. */
  glow?: [number, number];
};

export type TemplateSpec = {
  /** "stack": a lead line, then the phrase's last word on its own line. "line": one line. */
  layout: "line" | "stack";
  /** Phrases sit centred, or alternate between the left and right of the frame, beside the speaker. */
  side: "center" | "alternate";
  /** Where the caption sits when the position is "middle": its own place in the sample, as % of the height. */
  y: number;
  /** Base size in container-height units (widescreen); capped by width in tall frames. */
  base: number;
  lead: TextSpec;
  key?: TextSpec;
  /** The word being spoken takes the highlight colour. */
  activeHighlight?: boolean;
  /** "editor": phrases alternate between a highlight box wiping in and a red dashed frame. */
  box?: "editor";
  /** A sheen in the text colour sweeps across the words. */
  sheen?: boolean;
};

const jakarta = (over: Partial<TextSpec> = {}): TextSpec => ({ font: "jakarta", weight: 800, scale: 1, tracking: "-0.035em", em: 0.62, colour: "text", paint: "silver", effect: "soft", ...over });

export const templateSpecs: Record<CaptionTemplateId, TemplateSpec> = {
  "vu-blue": { layout: "stack", side: "alternate", y: 40, base: 9, lead: jakarta(), key: jakarta({ colour: "highlight", paint: "lit", effect: "glow", glow: [0.16, 70] }) },
  "vu-yellow": {
    layout: "stack",
    side: "alternate",
    y: 40,
    base: 9,
    lead: jakarta(),
    key: { font: "playfair", weight: 700, italic: true, scale: 1.12, tracking: "-0.01em", em: 0.5, colour: "highlight", paint: "lit", effect: "glow", glow: [0.12, 50] },
  },
  "vu-glow": { layout: "stack", side: "alternate", y: 40, base: 9, lead: jakarta(), key: jakarta({ colour: "highlight", paint: "lit", effect: "glow", glow: [0.2, 80] }) },
  // The caption pack: sizes and placements measured from each sample edit (most sit at ~83% of the height).
  gilded: {
    layout: "stack",
    side: "center",
    y: 77,
    base: 15,
    lead: { font: "montserrat", weight: 500, scale: 0.32, tracking: "0", em: 0.56, colour: "text", paint: "solid", effect: "soft" },
    key: { font: "playfair", weight: 600, italic: true, scale: 1, tracking: "-0.01em", em: 0.48, colour: "highlight", paint: "gold", effect: "shadow" },
  },
  "hype-stack": {
    layout: "stack",
    side: "alternate",
    y: 36,
    base: 14,
    lead: { font: "montserrat", weight: 900, upper: true, scale: 0.55, tracking: "-0.01em", em: 0.74, colour: "text", paint: "solid", effect: "extrude" },
    key: { font: "montserrat", weight: 900, upper: true, scale: 1, tracking: "-0.02em", em: 0.74, colour: "highlight", paint: "solid", effect: "extrude" },
  },
  "serif-story": { layout: "line", side: "center", y: 83, base: 9.5, activeHighlight: true, lead: { font: "playfair", weight: 600, italic: true, scale: 1, tracking: "-0.01em", em: 0.46, colour: "text", paint: "solid", effect: "shadow" } },
  minimal: { layout: "line", side: "center", y: 83, base: 7.6, activeHighlight: true, lead: { font: "montserrat", weight: 600, scale: 1, tracking: "0", em: 0.58, colour: "text", paint: "solid", effect: "shadow" } },
  "soft-rise": { layout: "line", side: "center", y: 83, base: 7.6, lead: { font: "montserrat", weight: 500, scale: 1, tracking: "0", em: 0.56, colour: "text", paint: "solid", effect: "shadow" } },
  "yellow-punch": { layout: "line", side: "center", y: 83, base: 8.6, activeHighlight: true, lead: { font: "montserrat", weight: 800, upper: true, scale: 1, tracking: "-0.01em", em: 0.74, colour: "text", paint: "solid", effect: "stroke" } },
  "editor-box": { layout: "line", side: "center", y: 83, base: 7.3, box: "editor", lead: { font: "inter", weight: 700, upper: true, scale: 1, tracking: "0", em: 0.68, colour: "text", paint: "solid", effect: "soft" } },
  "blue-shine": { layout: "line", side: "center", y: 84, base: 10, sheen: true, lead: { font: "playfair", weight: 700, italic: true, scale: 1, tracking: "-0.01em", em: 0.48, colour: "highlight", paint: "solid", effect: "soft" } },
  chrome: { layout: "line", side: "center", y: 82, base: 12.5, lead: { font: "oswald", weight: 700, upper: true, scale: 1, tracking: "0.01em", em: 0.46, colour: "text", paint: "chrome", effect: "shadow" } },
  ultraviolet: {
    layout: "line",
    side: "center",
    y: 83,
    base: 9.5,
    sheen: true,
    lead: { font: "montserrat", weight: 900, italic: true, upper: true, scale: 1, tracking: "-0.02em", em: 0.76, colour: "highlight", paint: "solid", effect: "glow", glow: [0.18, 70] },
  },
};

/** A gradient clipped to the glyphs, padded so descenders and italic overhangs keep their fill. */
const clipped = (layers: string, filter?: string): CSSProperties => ({
  display: "inline-block",
  backgroundImage: layers,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  filter,
  padding: "0.04em 0.12em 0.2em",
  margin: "-0.04em -0.12em -0.2em",
});

const fill = (paint: Paint, c: string, t: string, h: string) => {
  switch (paint) {
    case "silver":
      return `linear-gradient(180deg, ${c} 30%, color-mix(in srgb, ${c} 62%, #7D879E) 100%)`;
    case "lit":
      return `linear-gradient(180deg, color-mix(in srgb, ${c} 62%, #fff) 12%, ${c} 88%)`;
    case "gold":
      return `linear-gradient(180deg, color-mix(in srgb, ${c} 55%, #fff) 8%, ${c} 52%, color-mix(in srgb, ${c} 70%, #3b2a12) 96%)`;
    case "chrome":
      return `linear-gradient(180deg, ${t} 22%, ${h} 96%)`;
    case "solid":
      return `linear-gradient(${c}, ${c})`;
  }
};

const shadows: Record<Exclude<Effect, "glow">, { text: string; drop: string }> = {
  soft: { text: "0 0.04em 0.25em rgba(0,0,0,0.55)", drop: "drop-shadow(0 0.04em 0.05em rgba(0,0,0,0.5))" },
  shadow: { text: "0 0.05em 0.12em rgba(0,0,0,0.6), 0 0 0.5em rgba(0,0,0,0.3)", drop: "drop-shadow(0 0.05em 0.08em rgba(0,0,0,0.6))" },
  stroke: { text: "0 0.06em 0 rgba(0,0,0,0.8)", drop: "drop-shadow(0 0.06em 0 rgba(0,0,0,0.8))" },
  extrude: {
    text: "0.02em 0.02em 0 #2b2b2b, 0.04em 0.04em 0 #242424, 0.06em 0.06em 0 #1d1d1d, 0.08em 0.08em 0 #161616, 0.1em 0.13em 0.18em rgba(0,0,0,0.5)",
    drop: "drop-shadow(0.06em 0.06em 0 #1d1d1d)",
  },
};

/** The font stack for a run of words: the viewer's chosen font, or the template's own. */
export const familyFor = (spec: TextSpec, font: CaptionFontId | undefined) => fontFamily(font) ?? fontFamily(spec.font);

/**
 * Inline style for one word. `coloured` paints it in the highlight colour whatever its line (the
 * spoken word in templates that highlight it); `sheenDelay` staggers the sweep across the line.
 */
export function wordPaint(spec: TextSpec, t: string, h: string, { coloured = false, sheen, sheenDelay = 0 }: { coloured?: boolean; sheen?: boolean; sheenDelay?: number } = {}): CSSProperties {
  const c = coloured || spec.colour === "highlight" ? h : t;
  const glow = spec.effect === "glow" ? `drop-shadow(0 0 ${spec.glow?.[0] ?? 0.16}em color-mix(in srgb, ${c} ${spec.glow?.[1] ?? 70}%, transparent)) drop-shadow(0 0.03em 0.04em rgba(0,0,0,0.35))` : null;
  if (spec.paint === "solid" && !sheen) {
    return {
      color: c,
      ...(spec.effect === "glow" ? { textShadow: `0 0 0.25em ${c}` } : { textShadow: shadows[spec.effect].text }),
      ...(spec.effect === "stroke" ? { WebkitTextStroke: "0.09em #000", paintOrder: "stroke fill" } : null),
    };
  }
  const base = fill(spec.paint, c, t, h);
  const drop = glow ?? (spec.effect === "glow" ? undefined : shadows[spec.effect].drop);
  if (!sheen) return clipped(base, drop);
  return {
    ...clipped(`linear-gradient(100deg, transparent 40%, color-mix(in srgb, ${t} 90%, transparent) 50%, transparent 60%), ${base}`, drop),
    backgroundSize: "300% 100%, 100% 100%",
    backgroundRepeat: "no-repeat",
    animation: `cap-sheen 2.8s linear ${sheenDelay}ms infinite`,
  };
}
