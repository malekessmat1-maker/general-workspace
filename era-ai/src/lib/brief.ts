import { z } from "zod";
import { captionAnimations, captionPositions, captionSizes, captionStyles, wordsPerLine } from "../content/captions.ts";
import { type MotionElementId, type MotionTypeId, motionTypes } from "../content/motion.ts";
import { palettes } from "../content/palettes.ts";
import { lookIds, resolveLookId } from "../content/looks.ts";
import { resolveTemplateId, templateIds } from "../content/templates.ts";
import { creditRates } from "../content/pricing.ts";

const ids = <T extends { id: string }>(list: readonly T[]) =>
  list.map((x) => x.id) as [T["id"], ...T["id"][]];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour, e.g. #233D32");

export const motionTypeIds = ids(motionTypes);
const motionElementIds = motionTypes.flatMap((t) => t.elements.map((e) => e.id)) as [MotionElementId, ...MotionElementId[]];

/** A look id, accepting retired ids (mapped to their replacement). */
export const lookIdSchema = z.preprocess((v) => resolveLookId(v) ?? v, z.enum(lookIds));
/** A template id, accepting pre-de-duplication motion-style ids. Unknown legacy ids become undefined (Era chooses). */
export const templateIdSchema = z.preprocess((v) => (v === undefined || v === null ? undefined : resolveTemplateId(v) ?? v), z.enum(templateIds));
const optionalTemplateId = z.preprocess((v) => (v === undefined || v === null ? undefined : resolveTemplateId(v)), z.enum(templateIds).optional());

const briefV2 = z.object({
  version: z.literal(2),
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
    /** One or more of Type 1 Pop-ups, Type 2 Full motion, Type 3 Hybrid — combined in one edit. */
    types: z.array(z.enum(motionTypeIds)).min(1, "Pick at least one motion type.").max(3),
    /** Elements from any of the selected types. */
    elements: z.array(z.enum(motionElementIds)).max(12),
    /** Template from the library (content/templates); absent means “let Era choose”. */
    styleId: optionalTemplateId,
  }),
  palette: z.object({
    id: z.enum([...ids(palettes), "custom"]),
    colors: z.tuple([hex, hex, hex, hex]),
  }),
  lookId: z.preprocess((v) => (v === undefined || v === null ? undefined : resolveLookId(v)), z.enum(lookIds).optional()),
  notes: z.string().trim().max(1000).optional(),
});

/**
 * Version 1 briefs (one motion type) are still in visitors' browsers and in
 * open tabs; they upgrade to version 2 on read so nothing is lost.
 */
function upgrade(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const b = raw as Record<string, unknown>;
  if (b.version !== 1) return raw;
  const motion = (b.motion ?? {}) as Record<string, unknown>;
  return {
    ...b,
    version: 2,
    motion: { types: typeof motion.type === "string" ? [motion.type] : [], elements: motion.elements ?? [], styleId: motion.styleId },
  };
}

export const briefSchema = z.preprocess(upgrade, briefV2);

export type Brief = z.infer<typeof briefV2>;

export const defaultBrief: Brief = {
  version: 2,
  captions: {
    style: "clean",
    animation: "rise",
    textColor: "#FFFFFF",
    highlightColor: "#DAC898",
    size: "m",
    position: "bottom",
    wordsPerLine: "few",
  },
  motion: { types: ["type1"], elements: ["lower-thirds", "stickers"] },
  palette: { id: "era", colors: ["#233D32", "#DAC898", "#171B18", "#F5F2EA"] },
};

/** Motion types in their canonical order (Type 1, Type 2, Type 3), de-duplicated. */
export function orderTypes(types: readonly MotionTypeId[]): MotionTypeId[] {
  return motionTypeIds.filter((id) => types.includes(id));
}

/** Keep only motion elements that belong to one of the chosen types, and order the types. */
export function normaliseBrief(brief: Brief): Brief {
  const types = orderTypes(brief.motion.types);
  const allowed = new Set<MotionElementId>(motionTypes.filter((t) => types.includes(t.id)).flatMap((t) => t.elements.map((e) => e.id)));
  return { ...brief, motion: { ...brief.motion, types, elements: [...new Set(brief.motion.elements)].filter((e) => allowed.has(e)) } };
}

/** Each selected type must have at least one element picked. Returns the first type missing one, or null. */
export function typeMissingElements(brief: Pick<Brief, "motion">): MotionTypeId | null {
  for (const id of brief.motion.types) {
    const type = motionTypes.find((t) => t.id === id)!;
    if (!type.elements.some((e) => brief.motion.elements.includes(e.id))) return id;
  }
  return null;
}

/**
 * CLIENT-APPROVAL (business decision pending): credits per finished minute
 * when several motion types are combined. Until a combined rate is approved,
 * an edit is charged at the rate of the most involved type selected — no new
 * price is invented. See HANDOVER.md → “Decisions needed”.
 */
export function motionRate(types: readonly MotionTypeId[]): number {
  return types.length ? Math.max(...types.map((t) => creditRates[t])) : creditRates.type1;
}

/** Estimated credits per finished minute for a brief (see creditRates). */
export function creditsPerMinute(brief: Pick<Brief, "motion">): number {
  return creditRates.captions + motionRate(brief.motion.types);
}

export const BRIEF_STORAGE_KEY = "era.brief.v1";
