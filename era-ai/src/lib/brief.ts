import { z } from "zod";
import { captionAnimations, captionPositions, captionSizes, captionSpeed, captionStyles, formatCaptionSpeed, templateFor, wordsPerLine } from "@/content/captions";
import { site } from "@/content/site";
import { type MotionElementId, type MotionTypeId, motionTypes } from "@/content/motion";
import { palettes } from "@/content/palettes";
import { looks, resolveLookId } from "@/content/looks";
import { motionStyleIds } from "@/content/motionLibrary";
import { isHeavyMotion } from "@/lib/credits";
import { CREDIT_TENTHS, displayCredits } from "@/lib/claude/credits";
import { BRAND_FONTS } from "@/lib/epoch/editing";

const ids = <T extends { id: string }>(list: readonly T[]) =>
  list.map((x) => x.id) as [T["id"], ...T["id"][]];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour, e.g. #FF5A1F");

const typeIds = ids(motionTypes);
const elementIds = motionTypes.flatMap((t) => t.elements.map((e) => e.id)) as [MotionElementId, ...MotionElementId[]];

/**
 * Version 1 briefs had a single `motion.type`; version 2 allows any combination of the three
 * motion types (`motion.types`). Old briefs (saved drafts, stored projects, API callers) are
 * upgraded on parse.
 */
function upgrade(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const b = raw as { version?: unknown; motion?: { type?: unknown; types?: unknown } };
  if (b.motion && typeof b.motion === "object" && !Array.isArray(b.motion.types) && typeof b.motion.type === "string") {
    const { type, ...rest } = b.motion;
    return { ...b, version: 2, motion: { ...rest, types: [type] } };
  }
  return b.version === 1 ? { ...b, version: 2 } : b;
}

const briefObject = z.object({
  version: z.literal(2),
  captions: z.object({
    style: z.enum(ids(captionStyles)),
    animation: z.enum(ids(captionAnimations)),
    textColor: hex,
    highlightColor: hex,
    size: z.enum(ids(captionSizes)),
    position: z.enum(ids(captionPositions)),
    wordsPerLine: z.enum(ids(wordsPerLine)),
    /** Reveal and animation speed multiplier (1 = natural pace). Older briefs default to 1. */
    speed: z.number().min(captionSpeed.min).max(captionSpeed.max).default(captionSpeed.default),
  }),
  motion: z.object({
    /** One, two or all three motion types. */
    types: z.array(z.enum(typeIds)).min(1, "Choose at least one motion type.").max(3),
    /** Element picks for every type, kept even while a type is switched off (see briefForSubmit). */
    elements: z.array(z.enum(elementIds)).max(12),
    /** Motion-library style (see content/motionLibrary); absent means “let Era choose”. */
    styleId: z.enum(motionStyleIds).optional(),
  }),
  palette: z.object({
    id: z.enum([...ids(palettes), "custom"]),
    colors: z.tuple([hex, hex, hex, hex]),
  }),
  lookId: z.preprocess(resolveLookId, z.enum(ids(looks)).optional()),
  notes: z.string().trim().max(1000).optional(),
  /** Optional brand step: the creator's logo (stored under brand/<user>/) and the fonts Era's engine can draw. */
  brand: z
    .object({
      logoKey: z.string().regex(/^brand\/[\w-]+\/logo-[\w-]+\.(png|jpg|webp)$/).max(200).optional(),
      fontFamily: z.enum(BRAND_FONTS).optional(),
      bodyFont: z.enum(BRAND_FONTS).optional(),
    })
    .optional(),
});

export const briefSchema = z.preprocess(upgrade, briefObject);

export type Brief = z.infer<typeof briefObject>;

export const defaultBrief: Brief = {
  version: 2,
  captions: {
    style: "punch",
    animation: "pop",
    textColor: "#FFFFFF",
    highlightColor: "#FF5A1F",
    size: "m",
    position: "bottom",
    wordsPerLine: "few",
    speed: captionSpeed.default,
  },
  motion: { types: ["type1"], elements: ["icon-pops", "stickers"] },
  palette: { id: "ember", colors: ["#FF5A1F", "#FFC857", "#12110F", "#F3F0E8"] },
};

/** The motion type an element belongs to. */
export function typeOfElement(id: MotionElementId): MotionTypeId {
  return motionTypes.find((t) => t.elements.some((e) => e.id === id))!.id;
}

/** Types in their canonical order, without duplicates; element ids de-duplicated. Keeps picks of switched-off types. */
export function normaliseBrief(brief: Brief): Brief {
  const types = motionTypes.map((t) => t.id).filter((id) => brief.motion.types.includes(id));
  return { ...brief, motion: { ...brief.motion, types, elements: [...new Set(brief.motion.elements)] } };
}

/** What is actually submitted: only elements of the selected types (no invisible picks). */
export function briefForSubmit(brief: Brief): Brief {
  const b = normaliseBrief(brief);
  return { ...b, motion: { ...b.motion, elements: b.motion.elements.filter((e) => b.motion.types.includes(typeOfElement(e))) } };
}

/** Selected elements grouped by selected type, in canonical order. */
export function motionSelection(brief: Pick<Brief, "motion">) {
  return motionTypes
    .filter((t) => brief.motion.types.includes(t.id))
    .map((t) => ({ type: t, elements: t.elements.filter((e) => brief.motion.elements.includes(e.id)) }));
}

/** Why the motion choice can't be submitted yet, or null when it's complete. */
export function motionIssue(brief: Pick<Brief, "motion">): string | null {
  if (brief.motion.types.length === 0) return "Choose at least one motion type.";
  const empty = motionSelection(brief).find((g) => g.elements.length === 0);
  return empty ? `Pick at least one ${empty.type.code} — ${empty.type.name} element, or switch that type off.` : null;
}

/** Display credits for one video in this style: 40, or 60 with hybrid or full motion (lib/claude/credits.ts). */
export function videoCredits(brief: Pick<Brief, "motion">): number {
  return displayCredits(isHeavyMotion(brief.motion.types) ? CREDIT_TENTHS.opusExport : CREDIT_TENTHS.export);
}

/** A plain-text summary of the brief for editors and the review screen. */
export function briefSummary(brief: Brief): string {
  const motion = motionSelection(brief)
    .map((g) => `${g.type.code} ${g.type.name}: ${g.elements.map((e) => e.name).join(", ") || "none"}`)
    .join(" | ");
  return [
    `Captions: ${brief.captions.style}, ${brief.captions.animation}, ${brief.captions.size}, ${brief.captions.position}, ${brief.captions.wordsPerLine}, ${formatCaptionSpeed(brief.captions.speed)} speed, text ${brief.captions.textColor}, highlight ${brief.captions.highlightColor}`,
    // Templates are Era's own names, so spell out what the editor should build and link its sample edit.
    (() => {
      const style = captionStyles.find((s) => s.id === brief.captions.style);
      const tpl = templateFor(brief.captions.style);
      return style?.template && tpl ? `Caption template ${style.name}: ${style.description} Sample edit: ${site.url}${tpl.sample.src}` : null;
    })(),
    `Motion: ${motion}${brief.motion.styleId ? ` (style ${brief.motion.styleId})` : ""}`,
    `Palette: ${brief.palette.colors.join(" ")}`,
    brief.lookId ? `Look: ${brief.lookId}` : null,
    brief.notes ? `Notes: ${brief.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export const BRIEF_STORAGE_KEY = "era.brief.v1";
