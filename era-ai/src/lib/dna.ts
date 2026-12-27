import { z } from "zod";
import { captionAnimations, captionFonts, captionSpeed, captionStyles, fontName, formatCaptionSpeed, templateFor } from "../content/captions.ts";
import { site } from "../content/site.ts";
import { motionTypes, type MotionTypeId } from "../content/motion.ts";
import { retentionSchema, retentionSummary, defaultRetention } from "./retention.ts";
import { BRAND_FONTS } from "./epoch/editing.ts";

/**
 * Era DNA: a creator's reusable editing profile. It records how they want edits to behave —
 * the references they love, captions, the motion graphics for each type, pacing, transitions,
 * typography, zooms, retention and what to avoid — so every project can start from it.
 *
 * The video engine has no memory of its own, so the profile travels as a document: Era turns it
 * into a branded PDF (with this JSON embedded inside), the creator keeps the PDF, and dropping it
 * back into Era for Creators restores the exact profile. The plain-text brief in the PDF is what
 * the editors and the engine read.
 */

export const DNA_VERSION = 1;
export const DNA_MIN_REFERENCES = 3;
export const DNA_MAX_REFERENCES = 5;
export const DNA_FILE_NAME = "era-dna.json";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a 6-digit hex colour like #3B6CFF.");
const palette = z.tuple([hex, hex, hex, hex]);

export type DnaOption<T extends string = string> = { id: T; name: string; hint: string };

export const dnaPacing = [
  { id: "calm", name: "Calm", hint: "Graphics ease in over 12–18 frames and hold. Breathing room between beats." },
  { id: "balanced", name: "Balanced", hint: "Snappy 8–12 frame entrances, holds long enough to read." },
  { id: "punchy", name: "Punchy", hint: "4–8 frame hits on the beat, quick exits, constant energy." },
] as const satisfies readonly DnaOption[];

export const dnaTransitions = [
  { id: "cuts", name: "Straight cuts", hint: "Clean cuts carry most of the edit." },
  { id: "whip", name: "Whip pans", hint: "Motion-blurred whips between sections." },
  { id: "zoom", name: "Zoom transitions", hint: "Push through the frame into the next shot." },
  { id: "glitch", name: "Glitch", hint: "Short RGB-split and digital breaks." },
  { id: "flash", name: "Flash / light leak", hint: "White flashes and film light leaks." },
  { id: "shape", name: "Shape wipes", hint: "Brand-coloured shapes wipe the frame." },
  { id: "match", name: "Match cuts", hint: "Cut on matching shapes, motion or colour." },
] as const satisfies readonly DnaOption[];

export const dnaTypography = [
  { id: "grotesk", name: "Bold grotesk", hint: "Heavy sans, tight tracking — modern creator look." },
  { id: "editorial", name: "Editorial serif", hint: "Serif headlines with a clean sans — premium." },
  { id: "mono", name: "Mono / tech", hint: "Monospaced labels and UI-style type." },
  { id: "rounded", name: "Rounded", hint: "Soft rounded sans — friendly and approachable." },
  { id: "condensed", name: "Condensed caps", hint: "Tall condensed uppercase — sport and hype." },
] as const satisfies readonly DnaOption[];

export const dnaZooms = [
  { id: "none", name: "No zooms", hint: "Keep framing locked." },
  { id: "subtle", name: "Subtle push-ins", hint: "Slow 5–10% push-ins on key lines." },
  { id: "punch", name: "Punch-ins", hint: "Hard 15–25% punch-ins between cuts." },
  { id: "dynamic", name: "Dynamic", hint: "Mixed punch-ins, slow drifts and zoom hits on beats." },
] as const satisfies readonly DnaOption[];

export const dnaAvoid = [
  { id: "emoji", name: "Emoji", hint: "No emoji stickers or emoji in captions." },
  { id: "meme-sfx", name: "Meme sounds", hint: "No meme sound effects." },
  { id: "shake", name: "Camera shake", hint: "No artificial shake." },
  { id: "glitch", name: "Glitch effects", hint: "No glitch or RGB-split." },
  { id: "stock", name: "Stock footage", hint: "No generic stock b-roll." },
  { id: "neon", name: "Neon colours", hint: "Nothing outside the palette, no neon." },
  { id: "busy", name: "Busy frames", hint: "Never more than one graphic on screen." },
  { id: "flashes", name: "White flashes", hint: "No flash transitions." },
] as const satisfies readonly DnaOption[];

const ids = <T extends readonly { id: string }[]>(list: T) => list.map((o) => o.id) as [T[number]["id"], ...T[number]["id"][]];
const captionStyleIds = ids(captionStyles);
const captionAnimationIds = ids(captionAnimations);
const captionFontIds = ids(captionFonts);
const motionTypeIds = ["type1", "type2", "type3"] as const;

export const dnaReferenceSchema = z.object({
  kind: z.enum(["file", "link"]),
  /** File name, or a short label for a link. */
  name: z.string().trim().min(1).max(160),
  /** For links: the page or video URL (YouTube, Vimeo, TikTok, Drive…). */
  url: z.string().trim().url().max(500).optional(),
  /** Seconds, for files read in the browser. */
  duration: z.number().positive().max(4 * 3600).optional(),
  /** What the creator loves about this one. */
  note: z.string().trim().max(240).default(""),
});

export const dnaSchema = z.object({
  v: z.literal(DNA_VERSION),
  id: z.string().regex(/^dna_[a-z0-9]{6,24}$/),
  name: z.string().trim().min(1, "Name your DNA.").max(60),
  createdAt: z.string().max(40),
  references: z.array(dnaReferenceSchema).max(DNA_MAX_REFERENCES),
  captions: z.object({
    style: z.enum(captionStyleIds),
    animation: z.enum(captionAnimationIds),
    text: hex,
    highlight: hex,
    speed: z.number().min(captionSpeed.min).max(captionSpeed.max),
    /** "auto" keeps the look's own type. Profiles saved before fonts were editable load as "auto". */
    font: z.enum(captionFontIds).default("auto"),
  }),
  graphics: z.object({
    types: z.array(z.enum(motionTypeIds)).min(1).max(3),
    palettes: z.object({ type1: palette, type2: palette, type3: palette }),
  }),
  style: z.object({
    pacing: z.enum(ids(dnaPacing)),
    transitions: z.array(z.enum(ids(dnaTransitions))).max(dnaTransitions.length),
    typography: z.enum(ids(dnaTypography)),
    zooms: z.enum(ids(dnaZooms)),
  }),
  retention: retentionSchema,
  avoid: z.array(z.enum(ids(dnaAvoid))).max(dnaAvoid.length),
  notes: z.string().trim().max(1200).default(""),
  /**
   * The creator's own brand (Style Test: logo, fonts, colours). Optional: profiles from the DNA builder have none.
   * Applied to every edit (lib/epoch/dna-map.ts): the colours and fonts to captions and text graphics, the logo to
   * Era's engine's brand.
   */
  brand: z
    .object({
      logoKey: z.string().regex(/^brand\/[\w-]+\/logo-[\w-]+\.(png|jpg|webp)$/).max(200).optional(),
      fontFamily: z.enum(BRAND_FONTS).optional(),
      bodyFont: z.enum(BRAND_FONTS).optional(),
      primary: hex.optional(),
      secondary: hex.optional(),
      accent: hex.optional(),
    })
    .optional(),
});

export type Dna = z.infer<typeof dnaSchema>;
export type DnaReference = z.infer<typeof dnaReferenceSchema>;
export type DnaPalettes = Dna["graphics"]["palettes"];

export function newDnaId(): string {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `dna_${rand.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16)}`;
}

/** Starting point for a new profile: Era's own look, which the creator then makes theirs. */
export function blankDna(name = ""): Dna {
  return {
    v: DNA_VERSION,
    id: newDnaId(),
    name,
    createdAt: new Date().toISOString(),
    references: [],
    captions: { style: "highlight", animation: "pop", text: "#FFFFFF", highlight: "#3B6CFF", speed: 1, font: "auto" },
    graphics: {
      types: ["type1"],
      palettes: {
        type1: ["#3B6CFF", "#FFFFFF", "#0A0A0B", "#9DB8FF"],
        type2: ["#0A0A0B", "#3B6CFF", "#FFFFFF", "#1B2A55"],
        type3: ["#FFFFFF", "#3B6CFF", "#0A0A0B", "#C9D6FF"],
      },
    },
    style: { pacing: "balanced", transitions: ["cuts", "zoom"], typography: "grotesk", zooms: "punch" },
    retention: defaultRetention,
    avoid: [],
    notes: "",
  };
}

/** What still blocks saving, in the order the builder asks for it. Empty means ready. */
export function dnaProblems(dna: Dna): string[] {
  const problems: string[] = [];
  if (!dna.name.trim()) problems.push("Give your DNA a name.");
  if (dna.references.length < DNA_MIN_REFERENCES) problems.push(`Add at least ${DNA_MIN_REFERENCES} reference edits (${dna.references.length} so far).`);
  if (dna.references.length > DNA_MAX_REFERENCES) problems.push(`Keep it to ${DNA_MAX_REFERENCES} references.`);
  if (!dna.graphics.types.length) problems.push("Pick at least one motion graphics type.");
  const parsed = dnaSchema.safeParse(dna);
  if (!parsed.success && !problems.length) problems.push(parsed.error.issues[0]?.message ?? "Something in this profile isn’t valid.");
  return problems;
}

const nameOf = <T extends { id: string; name: string }>(list: readonly T[], id: string) => list.find((o) => o.id === id)?.name ?? id;
export const motionTypeName = (id: MotionTypeId) => {
  const t = motionTypes.find((m) => m.id === id)!;
  return `${t.code} · ${t.name}`;
};

/**
 * The brief, in words. This is what the editors and the video engine read, so it says plainly
 * what to do and what never to do. It also goes in the PDF.
 */
export function dnaBrief(dna: Dna): string {
  const lines: string[] = [];
  lines.push(`ERA DNA — “${dna.name}”. Apply this editing profile to the whole video.`);
  if (dna.references.length) {
    lines.push("", "REFERENCE EDITS — match how these feel: pacing, transitions, typography, zooms, colour.");
    dna.references.forEach((r, i) => lines.push(`${i + 1}. ${r.kind === "link" && r.url ? r.url : r.name}${r.note ? ` — ${r.note}` : ""}`));
  }
  const c = dna.captions;
  lines.push(
    "",
    "CAPTIONS",
    `Style ${nameOf(captionStyles, c.style)}, animation ${nameOf(captionAnimations, c.animation)}, speed ${formatCaptionSpeed(c.speed)}.`,
    `Text colour ${c.text}, active-word highlight ${c.highlight}.`,
  );
  const template = captionStyles.find((s) => s.id === c.style && s.template);
  const tpl = templateFor(c.style);
  lines.push(`Font: ${c.font === "auto" ? (tpl ? `the template’s own (${tpl.fonts.map(fontName).join(" + ")})` : "the look’s own") : fontName(c.font)}.`);
  if (template && tpl) lines.push(`Template ${template.name}: ${template.description}`, `Match its sample edit: ${site.url}${tpl.sample.src}`);
  lines.push("", "MOTION GRAPHICS");
  for (const t of dna.graphics.types) lines.push(`${motionTypeName(t)} — colours ${dna.graphics.palettes[t].join(" ")}.`);
  const s = dna.style;
  lines.push(
    "",
    "STYLE",
    `Animation pacing: ${nameOf(dnaPacing, s.pacing)} — ${dnaPacing.find((p) => p.id === s.pacing)!.hint}`,
    `Transitions: ${s.transitions.length ? s.transitions.map((id) => nameOf(dnaTransitions, id)).join(", ") : "straight cuts only"}.`,
    `Typography: ${nameOf(dnaTypography, s.typography)}.`,
    `Zooms: ${nameOf(dnaZooms, s.zooms)} — ${dnaZooms.find((z) => z.id === s.zooms)!.hint}`,
  );
  lines.push("", "RETENTION", retentionSummary(dna.retention));
  if (dna.avoid.length) {
    lines.push("", "NEVER DO THIS");
    for (const id of dna.avoid) lines.push(`• ${dnaAvoid.find((a) => a.id === id)!.hint}`);
  }
  if (dna.brand && (dna.brand.fontFamily || dna.brand.primary || dna.brand.logoKey)) {
    const b = dna.brand;
    lines.push("", "BRAND");
    if (b.primary || b.secondary || b.accent) lines.push(`Colours: ${[b.primary, b.secondary, b.accent].filter(Boolean).join(" ")}.`);
    if (b.fontFamily) lines.push(`Fonts: ${b.fontFamily}${b.bodyFont ? ` + ${b.bodyFont}` : ""}.`);
    if (b.logoKey) lines.push("Their logo is on file: use it where a logo belongs (end card).");
  }
  if (dna.notes.trim()) lines.push("", "CREATOR NOTES", dna.notes.trim());
  return lines.join("\n");
}

/** A safe, readable file name for the downloaded PDF. */
export function dnaPdfName(dna: Pick<Dna, "name">): string {
  const slug = dna.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "profile";
  return `era-dna-${slug}.pdf`;
}

/** Parses untrusted JSON (from a PDF or storage) into a profile, or null. */
export function parseDna(value: unknown): Dna | null {
  const r = dnaSchema.safeParse(value);
  return r.success ? r.data : null;
}
