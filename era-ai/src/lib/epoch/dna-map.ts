import type { Dna } from "../dna.ts";
import { sfxWish } from "../render/sfx.ts";
import { cinematicFromPrompt, socialFromPrompt, type EpochBrand, type EpochEditOptions } from "./editing.ts";

/**
 * The creator's active Era DNA as fields Era's engine (Epoch POST /v1/edits) and Era's renderer act on, instead of a
 * paragraph of prose Epoch's rule-based editor never reads. Pure, so it's tested without Epoch.
 *
 *   pacing         → the edit's style pack (punchy: viral talking head, calm: clean aesthetic; balanced: Epoch's own)
 *   colours, type  → `brand` (the DNA's brand colours and font when it has them, else its motion palette and captions)
 *   logo           → `brand.logo_asset` (the planner uploads the DNA's logo to Epoch)
 *   caption look   → the caption template on every caption line of the plan (Era's renderer draws it)
 *   avoid: stock   → `stock_broll: false`
 *   avoid: sfx     → the render's "no sound effects" (input.noSfx, set when the job is created)
 *
 * The customer's own words win: a prompt that names a style, a caption look, colours, stock footage or sound effects
 * keeps them, and a style picked in the style library (or a reference video) wins over the DNA's pacing.
 * What Epoch has no field for (zooms, emoji, glitch, shake, flashes, busy frames) is listed in `skipped`, never sent as
 * prose: Epoch's prompt rules would read "no emoji" as a request for emoji.
 */

export type DnaEdit = {
  style?: string;
  brand?: EpochBrand;
  /** The DNA's logo in Era's storage (brand/<user>/logo-…), to upload to Epoch as the brand's logo. */
  logoKey?: string;
  stockBroll?: false;
  /** The renderer's caption template for every caption line (Era plan `captions[].template`). */
  captionTemplate?: string;
  /** What the DNA set, in words (recorded on the job). */
  applied: string[];
  /** What it couldn't set, and why. */
  skipped: string[];
};

/** Era caption looks → the caption templates Era's renderer draws (render/spec.ts captionStyle). */
const TEMPLATE_FOR_LOOK: Record<string, string> = {
  "vu-blue": "Vu Blue", "vu-yellow": "Vu Yellow", "vu-glow": "Vu Glow", gilded: "Vu Yellow",
  minimal: "Minimal", "soft-rise": "Minimal", "serif-story": "Minimal", clean: "Minimal", cinema: "Minimal",
  glass: "Word Pill", boxed: "Clean Block", "editor-box": "Clean Block", highlight: "Highlighter", marker: "Highlighter",
}; // prettier-ignore

/** The DNA's caption look as a renderer template ("Clean Pop" for the punchy looks the renderer draws as pops). */
export function captionTemplateFor(dna: Pick<Dna, "captions">): string {
  const t = TEMPLATE_FOR_LOOK[dna.captions.style];
  if (t) return t;
  return dna.captions.animation === "karaoke" ? "Karaoke" : "Clean Pop";
}

const FONT_FOR_TYPE: Record<Dna["style"]["typography"], string> = {
  grotesk: "Montserrat", editorial: "Playfair Display", mono: "Space Grotesk", rounded: "Poppins", condensed: "Bebas Neue",
};

/** The DNA's colours and type as Epoch's Brand: its own brand colours and fonts first, else its palette and captions. */
export function brandFromDna(dna: Dna): EpochBrand {
  const palette = dna.graphics.palettes[dna.graphics.types[0] ?? "type1"];
  const b = dna.brand;
  return {
    primary: (b?.primary ?? palette[0]).toUpperCase(),
    secondary: (b?.secondary ?? palette[2]).toUpperCase(),
    accent: (b?.accent ?? dna.captions.highlight).toUpperCase(),
    text: dna.captions.text.toUpperCase(),
    text_on_light: "#0E1020",
    font_family: b?.fontFamily ?? FONT_FOR_TYPE[dna.style.typography],
    body_font: b?.bodyFont ?? (dna.style.typography === "editorial" ? "DM Sans" : "Inter"),
    arabic_font: "Cairo",
    roundness: dna.style.typography === "rounded" ? 0.9 : dna.style.typography === "condensed" || dna.style.typography === "mono" ? 0.1 : 0.5,
  };
}

const STYLE_FOR_PACE: Partial<Record<Dna["style"]["pacing"], string>> = { punchy: "viral_talking_head", calm: "clean_aesthetic" };

/** The prompt names a caption look ("karaoke captions", "yellow subtitles", "Vu Blue", "caption style …"). */
const CAPTION_WORDS =
  /\b(captions?|subtitles?)\s+(style|look|font|colou?rs?|template)\b|\b(big|bigger|small|smaller|bold|yellow|white|red|blue|green|black|karaoke|minimal|clean|uppercase|lowercase|neon|boxed|outlined?)\s+(captions?|subtitles?|text)\b|\b(vu ?(blue|yellow|glow)|karaoke|highlighter|word pill|clean pop|clean block)\b/i;
const COLOUR_WORDS = /#[0-9a-f]{6}\b|\b(brand|my) colou?rs?\b|\bcolou?r (palette|scheme)\b/i;
const STOCK_ASK = /\b(add|use|with|include|some)\s+(some\s+)?(stock|library)\s+(footage|b-?roll|clips?|videos?)\b|\badd\s+b-?roll\b/i;
const NO_STOCK = /\b(no|without|skip)\s+(the\s+)?(stock|library)\s+(footage|b-?roll|clips?|videos?)\b|\bno\s+b-?roll\b/i;

/** Only the customer's own words count (the chat adds "Format: 9:16" and option lines after them). */
export const ownWords = (prompt: string) => prompt.split(/\n\n(?:Format:|Launch video style:|EraBot|Look:|B-roll:)/)[0] ?? prompt;

export function dnaEditFields(
  dna: Dna,
  ctx: { prompt: string; epoch?: EpochEditOptions; hasBrandKit: boolean; hasReference?: boolean },
): DnaEdit {
  const words = ownWords(ctx.prompt);
  const out: DnaEdit = { applied: [], skipped: [] };

  const pack = STYLE_FOR_PACE[dna.style.pacing];
  if (ctx.hasReference) out.skipped.push("pacing: the reference video's learned style is used instead");
  else if (ctx.epoch?.style) out.skipped.push("pacing: you picked a style for this edit");
  else if (cinematicFromPrompt(words) || socialFromPrompt(words)) out.skipped.push("pacing: your message names a style");
  else if (pack) {
    out.style = pack;
    out.applied.push(`pacing ${dna.style.pacing} → ${pack.replace(/_/g, " ")} style`);
  }

  // The DNA's own brand (Style Test: logo, fonts, colours) wins over the account's brand kit; a DNA without one
  // leaves a brand kit in charge.
  const ownBrand = Boolean(dna.brand && (dna.brand.logoKey || dna.brand.fontFamily || dna.brand.primary));
  if (COLOUR_WORDS.test(words)) out.skipped.push("colours: your message names colours");
  else if (ctx.hasBrandKit && !ownBrand) out.skipped.push("colours: your brand kit is used");
  else {
    out.brand = brandFromDna(dna);
    out.applied.push(`colours ${out.brand.primary} / ${out.brand.accent}, ${out.brand.font_family} type`);
    if (dna.brand?.logoKey) {
      out.logoKey = dna.brand.logoKey;
      out.applied.push("your logo");
    }
  }

  if (CAPTION_WORDS.test(words)) out.skipped.push("caption look: your message names one");
  else {
    out.captionTemplate = captionTemplateFor(dna);
    out.applied.push(`caption look ${out.captionTemplate}`);
  }

  if (dna.avoid.includes("stock")) {
    if (STOCK_ASK.test(words) && !NO_STOCK.test(words)) out.skipped.push("no stock footage: your message asks for it");
    else {
      out.stockBroll = false;
      out.applied.push("no stock footage");
    }
  }
  if (dna.style.zooms === "none") out.skipped.push("no zooms: Era's engine has no switch for zooms yet");
  for (const a of dna.avoid) {
    if (a === "stock" || a === "meme-sfx") continue;
    out.skipped.push(`avoid ${a}: Era's engine has no switch for it yet`);
  }
  return out;
}

/**
 * Whether the DNA turns sound effects off for this edit: "meme sounds" on its avoid list, unless the customer's words
 * ask for sound effects or they brought their own sound file.
 */
export function dnaNoSfx(dna: Pick<Dna, "avoid"> | null | undefined, prompt: string, sfxPack?: string): boolean {
  if (!dna?.avoid.includes("meme-sfx")) return false;
  if (sfxPack === "custom") return false;
  return sfxWish(ownWords(prompt)) !== "some";
}

/** The plan with every caption line drawn in `template` (other fields untouched). */
export function withCaptionTemplate<P extends { captions?: { template?: string }[] }>(plan: P, template: string | undefined): P {
  if (!template || !plan.captions?.length) return plan;
  return { ...plan, captions: plan.captions.map((c) => ({ ...c, template })) };
}

/** The prompt an edit gets when the customer sent footage with no words and their DNA is on: a full edit in it. */
export function dnaOnlyPrompt(dna: Pick<Dna, "name">): string {
  return `Edit this footage into a finished short in my style (Era DNA “${dna.name}”): cut the pauses and filler, captions, motion graphics and sound as my DNA sets them.`;
}

/**
 * "No more prompting": the prompt a job runs with. Words of the customer's own: as sent. None (only the chat's
 * "Format: 9:16" line) on a new edit of uploaded footage with a DNA on: a full edit in the DNA's style. Otherwise null
 * (the request needs words).
 */
export function promptForJob(prompt: string, dna: Pick<Dna, "name"> | null | undefined, newEditOfFootage: boolean): string | null {
  const words = prompt.replace(/(^|\n)\s*Format:\s*\S+\s*$/i, "").trim();
  if (words) return prompt;
  if (!dna || !newEditOfFootage) return null;
  return prompt.trim() ? `${dnaOnlyPrompt(dna)}\n\n${prompt.trim()}` : dnaOnlyPrompt(dna);
}
