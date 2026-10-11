import { z } from "zod";
import { captionAnimations, captionPositions, captionSizes, captionStyles, wordsPerLine } from "@/content/captions";
import { type MotionElementId, motionTypes } from "@/content/motion";
import { palettes } from "@/content/palettes";
import { looks } from "@/content/looks";
import { motionStyleIds } from "@/content/motionLibrary";
import { creditRates } from "@/content/pricing";

const ids = <T extends { id: string }>(list: readonly T[]) =>
  list.map((x) => x.id) as [T["id"], ...T["id"][]];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour, e.g. #FF5A1F");

export const briefSchema = z.object({
  version: z.literal(1),
  captions: z.object({
    style: z.enum(ids(captionStyles)),
    animation: z.enum(ids(captionAnimations)),
    textColor: hex,
    highlightColor: hex,
    size: z.enum(ids(captionSizes)),
    position: z.enum(ids(captionPositions)),
    wordsPerLine: z.enum(ids(wordsPerLine)),
  }),
  motion: z.object({
    type: z.enum(ids(motionTypes)),
    elements: z.array(z.enum(motionTypes.flatMap((t) => t.elements.map((e) => e.id)) as [MotionElementId, ...MotionElementId[]])).max(12),
    /** Motion-library style (see content/motionLibrary); absent means “let Era choose”. */
    styleId: z.enum(motionStyleIds).optional(),
  }),
  palette: z.object({
    id: z.enum([...ids(palettes), "custom"]),
    colors: z.tuple([hex, hex, hex, hex]),
  }),
  lookId: z.enum(ids(looks)).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export type Brief = z.infer<typeof briefSchema>;

export const defaultBrief: Brief = {
  version: 1,
  captions: {
    style: "punch",
    animation: "pop",
    textColor: "#FFFFFF",
    highlightColor: "#FF5A1F",
    size: "m",
    position: "bottom",
    wordsPerLine: "few",
  },
  motion: { type: "type1", elements: ["icon-pops", "stickers"] },
  palette: { id: "ember", colors: ["#FF5A1F", "#FFC857", "#12110F", "#F3F0E8"] },
};

/** Keep only motion elements that belong to the chosen type. */
export function normaliseBrief(brief: Brief): Brief {
  const type = motionTypes.find((t) => t.id === brief.motion.type)!;
  const allowed = new Set<MotionElementId>(type.elements.map((e) => e.id));
  return { ...brief, motion: { ...brief.motion, elements: brief.motion.elements.filter((e) => allowed.has(e)) } };
}

/** Estimated credits per finished minute for a brief (see creditRates). */
export function creditsPerMinute(brief: Pick<Brief, "motion">): number {
  return creditRates.captions + creditRates[brief.motion.type];
}

export const BRIEF_STORAGE_KEY = "era.brief.v1";
