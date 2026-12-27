import type { Brief } from "./brief";
import { DNA_VERSION, newDnaId, type Dna } from "./dna.ts";
import { defaultRetention } from "./retention.ts";

/**
 * A Style Test result (the brief /style-lab builds) as an Era DNA profile: saved to the account and made active, so Era
 * uses it for every edit until the creator changes or deletes it. Pure.
 *
 *   caption look, animation, colours, speed → DNA captions (the same caption ids)
 *   motion types and palette                 → DNA graphics (one palette for every type)
 *   palette + optional brand step           → DNA brand (colours; logo and fonts when given)
 *   caption size / position / words per line, look, notes → DNA notes (the planner reads them)
 */
export function briefToDna(brief: Brief, opts: { id?: string; name?: string; now?: Date } = {}): Dna {
  const [primary, secondary, background, highlight] = brief.palette.colors;
  const palette: [string, string, string, string] = [primary, secondary, background, highlight];
  const extra = [
    `Captions: size ${brief.captions.size}, at the ${brief.captions.position}, ${brief.captions.wordsPerLine} words a line.`,
    brief.lookId ? `Look: ${brief.lookId}.` : null,
    brief.motion.styleId ? `Motion style: ${brief.motion.styleId}.` : null,
    brief.notes?.trim() || null,
  ].filter(Boolean).join("\n");
  const b = brief.brand;
  return {
    v: DNA_VERSION,
    id: opts.id && /^dna_[a-z0-9]{6,24}$/.test(opts.id) ? opts.id : newDnaId(),
    name: (opts.name?.trim() || "My Style Test").slice(0, 60),
    createdAt: (opts.now ?? new Date()).toISOString(),
    references: [],
    captions: {
      style: brief.captions.style as Dna["captions"]["style"],
      animation: brief.captions.animation as Dna["captions"]["animation"],
      text: brief.captions.textColor,
      highlight: brief.captions.highlightColor,
      speed: brief.captions.speed,
      font: "auto",
    },
    graphics: { types: brief.motion.types as Dna["graphics"]["types"], palettes: { type1: palette, type2: palette, type3: palette } },
    style: { pacing: "balanced", transitions: ["cuts"], typography: "grotesk", zooms: "subtle" },
    retention: defaultRetention,
    avoid: [],
    notes: extra.slice(0, 1200),
    brand: {
      primary, secondary, accent: highlight,
      ...(b?.logoKey ? { logoKey: b.logoKey } : {}),
      ...(b?.fontFamily ? { fontFamily: b.fontFamily } : {}),
      ...(b?.bodyFont ? { bodyFont: b.bodyFont } : {}),
    },
  }; // prettier-ignore
}
