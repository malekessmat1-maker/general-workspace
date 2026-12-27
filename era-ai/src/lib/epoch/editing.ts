import { z } from "zod";
import type { JobInput } from "../claude/prompt.ts";

/**
 * Epoch's editing options (the `editing` feature, features.ts): a style from the style library, the creator's brand
 * kit, a music bed, where captions go, and several takes joined into one video. Pure, so it's tested without Epoch.
 *
 * None of this is shown or sent unless the `editing` feature is on for the customer; with Epoch off, jobs carry no
 * `epoch` options and the planner sends what it always did plus the defaults Epoch already used.
 */

// ── the style library ─────────────────────────────────────────────────────

/** Epoch's five style families, in the order the picker shows them. */
export const STYLE_FAMILIES = [
  { id: "captions", label: "Captions", prefix: "cap" },
  { id: "popups", label: "Pop-ups", prefix: "pop" },
  { id: "motion", label: "Motion graphics", prefix: "mgx" },
  { id: "full_motion", label: "Full motion", prefix: "fm" },
  { id: "hybrid", label: "Hybrid", prefix: "hyb" },
] as const;
export type StyleFamily = (typeof STYLE_FAMILIES)[number]["id"];

/** Epoch's base style packs (what Era sent before the library existed). */
export const BASE_STYLES = ["dynamic_captions", "popup", "hybrid", "full_motion"] as const;

const LIBRARY_ID = /^(cap|pop|mgx|fm|hyb)-\d{4}$/;

/**
 * Epoch's three cinematic interview styles (style packs `cinematic_light` / `_medium` / `_complex`): a film grade and
 * no running captions; the editor places headlines, numbers and cards from the words, never over the face. Each level
 * adds to the one before. `image` is a frame Epoch rendered in that style (public/work/cinematic).
 */
export const CINEMATIC_STYLES = [
  {
    id: "cinematic_light",
    name: "Cinematic Light",
    level: "Light",
    line: "A film grade, short headlines beside the speaker with the key word in orange, and thin oversized numbers.",
    adds: ["Film grade and vignette", "Headlines beside the head", "Key word in orange", "Thin number callouts"],
    image: "/work/cinematic/light.jpg",
  },
  {
    id: "cinematic_medium",
    name: "Cinematic Medium",
    level: "Medium",
    line: "Everything in Light, plus focus moments, a warm flash, a timeline card, a serif lower third and cutaways to your own b-roll.",
    adds: ["Focus blur behind a line", "Warm flash transition", "Serif timeline card", "Serif lower third", "Cutaways to your b-roll"],
    image: "/work/cinematic/medium.jpg",
  },
  {
    id: "cinematic_complex",
    name: "Cinematic Complex",
    level: "Complex",
    line: "Everything in Medium, plus a frame that stays on screen, topic labels that follow the talk, side info cards and a b-roll split.",
    adds: ["Frame with corner brackets", "Topic labels", "Side cards: list, dial, progress", "Three-way b-roll split"],
    image: "/work/cinematic/complex.jpg",
  },
] as const;
export type CinematicStyleId = (typeof CINEMATIC_STYLES)[number]["id"];

export function isCinematicStyleId(v: unknown): v is CinematicStyleId {
  return typeof v === "string" && CINEMATIC_STYLES.some((c) => c.id === v);
}

/** "a cinematic complex edit" → `cinematic_complex` (the same words Epoch's own prompt rule reads). */
const CINEMATIC_PROMPT = /\bcinematic\b[^.]{0,20}?\b(light|medium|complex)\b|\b(light|medium|complex)\b[^.]{0,20}?\bcinematic\b/i;
export function cinematicFromPrompt(prompt: string | undefined): CinematicStyleId | null {
  const m = CINEMATIC_PROMPT.exec(prompt ?? "");
  return m ? (`cinematic_${(m[1] ?? m[2]).toLowerCase()}` as CinematicStyleId) : null;
}

/**
 * Epoch's social edit styles (style packs of the same ids), then its trending presets: edits as they look on short-form platforms today.
 * Each names what the editor does with the footage, so the picker and the assistant can describe it.
 */
export const SOCIAL_STYLES = [
  {
    id: "viral_talking_head",
    name: "Viral talking head",
    line: "Tight jump cuts with no pauses, punch-ins that land on the words that matter, a hook title in the first second.",
    adds: ["Silences and fillers cut", "Punch-ins on key words", "Hook title", "Bold captions", "Pop-ups with sound"],
  },
  {
    id: "podcast_clip",
    name: "Podcast clip",
    line: "Both speakers stacked in a split screen, one per half, with captions on the seam between them.",
    adds: ["Two-speaker split screen", "Captions on the seam", "Clean grade"],
  },
  {
    id: "story_doc",
    name: "Storytelling / doc",
    line: "A documentary pace: warm film grade, cutaways to your b-roll, a big-word slam on the line that lands.",
    adds: ["Warm film grade", "Cutaways to your b-roll", "Big-word slam", "Numbers counted up", "Hits under the beats"],
  },
  {
    id: "clean_aesthetic",
    name: "Clean aesthetic",
    line: "A soft pastel grade, small lowercase captions and cuts that fall on the music's beat. Nothing loud on screen.",
    adds: ["Soft pastel grade", "Minimal captions", "Cuts on the beat", "Slow push-ins"],
  },
  {
    id: "explainer",
    name: "Educational explainer",
    line: "A numbered chapter card at each point, a checklist, key words highlighted and a progress bar.",
    adds: ["Chapter cards", "Checklist recap", "Highlighted key words", "Progress bar"],
  },
  {
    id: "ugc_ad",
    name: "Product / UGC ad",
    line: "A hook headline in the first second, quick punch-ins, counters on the claims and a call to action at the end.",
    adds: ["Hook headline", "Quick punch-ins", "Counters on claims", "Call to action"],
  },
  // Trending: presets Epoch learned by measuring professional edits (style packs trend_*).
  {
    id: "trend_retention",
    name: "Retention",
    line: "Paced like a top YouTube retention edit: a cut every second, punch-ins, two-word bold captions, pop-ups with sound.",
    adds: ["Very fast cuts", "Punch-ins", "Two-word bold captions", "Pop-ups with sound"],
  },
  {
    id: "trend_studio_podcast",
    name: "Studio podcast",
    line: "Paced like a produced podcast clip: steady cuts and clean two-word captions.",
    adds: ["Steady cuts", "Clean captions", "Silences trimmed"],
  },
  {
    id: "trend_studio_doc",
    name: "Documentary",
    line: "Paced like a produced mini-documentary: b-roll, one big word at a time, slams and swells.",
    adds: ["B-roll cutaways", "One-word big captions", "Slams and swells"],
  },
  {
    id: "trend_premium",
    name: "Premium",
    line: "Slow, premium pacing with long shots and refined, minimal captions.",
    adds: ["Long, slow shots", "Minimal captions", "Refined look"],
  },
  {
    id: "trend_lifestyle_short",
    name: "Lifestyle short",
    line: "A quick lifestyle short: cuts on the beat and almost no text.",
    adds: ["Cuts on the beat", "Minimal text"],
  },
] as const;
export type SocialStyleId = (typeof SOCIAL_STYLES)[number]["id"];

export function isSocialStyleId(v: unknown): v is SocialStyleId {
  return typeof v === "string" && SOCIAL_STYLES.some((c) => c.id === v);
}

/**
 * "make it viral", "podcast clip", "a mini-doc"… → the social style (the same words Epoch's own prompt rule reads).
 * Checked in order, so the format wins over the adjective: "a viral podcast clip" is a podcast clip.
 */
const SOCIAL_PROMPTS: readonly [SocialStyleId, RegExp][] = [
  // the learned presets a request names win over the families (Epoch's own order)
  ["trend_retention", /\b(retention (edit|style)|youtube (edit|style)|mr ?beast|high[- ]retention)\b/i],
  ["trend_premium", /\b(luxury|premium|high[- ]end) (edit|style|look|vibe)\b/i],
  ["podcast_clip", /\b(podcast|two speakers|split[- ]?screen|conversation clip)\b/i],
  ["ugc_ad", /\b(ugc|ads?|advert(isement)?|commercial|product (video|clip|demo)|promo)\b/i],
  ["explainer", /\b(explainer|educational|tutorial|how[- ]to|teach(ing)?|lesson|explain it)\b/i],
  ["story_doc", /\b(story ?telling|documentary|doc[- ]style|mini[- ]doc|narrative)\b/i],
  ["clean_aesthetic", /\b(aesthetic|lifestyle|vlog|clean (and )?minimal|minimal(ist)? (edit|style)|soft (look|edit)|day in (my|the) life)\b/i],
  ["viral_talking_head", /\b(viral|go viral|talking head|tiktok style|reels? style|jump cuts?|punch[- ]?ins?|fast[- ]paced|high[- ]energy)\b/i],
];
export function socialFromPrompt(prompt: string | undefined): SocialStyleId | null {
  for (const [id, re] of SOCIAL_PROMPTS) if (re.test(prompt ?? "")) return id;
  return null;
}

/** A style Epoch's POST /v1/edits takes: a base pack, a cinematic level, a social style, or a library id (`cap-0042`). */
/**
 * The creator's own style, learned from their finished videos (Epoch's my-styles, /my-style). Picked like any style;
 * the edit then asks Epoch for its saved style `MY_STYLE_NAME` instead of naming a pack.
 */
export const MY_STYLE_ID = "my-style";
export const MY_STYLE_NAME = "My style";

export function isEpochStyleId(v: unknown): v is string {
  return (
    typeof v === "string" &&
    ((BASE_STYLES as readonly string[]).includes(v) || isCinematicStyleId(v) || isSocialStyleId(v) || LIBRARY_ID.test(v) || v === MY_STYLE_ID)
  );
}

export function isStyleFamily(v: unknown): v is StyleFamily {
  return typeof v === "string" && STYLE_FAMILIES.some((f) => f.id === v);
}

/** One row of GET /v1/styles/library, as Era's picker shows it. */
export type LibraryStyle = {
  id: string;
  family: StyleFamily;
  name: string;
  caption_preset: string;
  font: string;
  templates: string[];
  popups: string[];
  palette: string[];
};

/**
 * Words that read as a vendor's or a model's name. Epoch's generated style names are made of looks, fonts and palettes,
 * but one of its motion words ("Flux") is also an image model's name, so customers see another word instead.
 */
const VENDOR_WORDS: readonly [RegExp, string][] = [[/\bflux\b/gi, "Flow"]];

/** A style row's name for customers (never a vendor's or a model's name). */
export function styleLabel(s: Pick<LibraryStyle, "name">): string {
  let name = s.name.replace(/\s+/g, " ").trim();
  for (const [re, word] of VENDOR_WORDS) name = name.replace(re, word);
  return name.slice(0, 120);
}

// ── options on a job ───────────────────────────────────────────────────────

export const MUSIC_CHOICES = ["auto", "none"] as const;
export type MusicChoice = (typeof MUSIC_CHOICES)[number];
export const PLACEMENTS = ["auto", "top", "bottom"] as const;
export type CaptionPlacement = (typeof PLACEMENTS)[number];
/** Main clips in one edit: the first clip and up to 19 more takes of the shoot (the owner's limit; Epoch joins up to 20). */
export const MAX_CLIPS = 20;

export type EpochEditOptions = {
  /** A base pack or a style-library id. */
  style?: string;
  music?: MusicChoice;
  /** auto: around the speaker, never over the face; top / bottom: fixed there. */
  placement?: CaptionPlacement;
  /** The other takes of one shoot (Era upload keys), joined after the main footage, in this order. */
  takes?: { key: string; name?: string }[];
  /** true: the takes play in the order given; false/absent: Epoch's editor puts them in story order. */
  ordered?: boolean;
  title?: string;
  /** Short cutaways from Era's stock library where the words name something; false: no stock footage. */
  stockBroll?: boolean;
};

/** The request body's `epoch` field (/api/claude/jobs). Keys are checked against the customer's own uploads there. */
export const epochOptionsSchema = z
  .object({
    style: z.string().max(40).refine(isEpochStyleId, { message: "Pick a style from the library." }).optional(),
    music: z.enum(MUSIC_CHOICES).optional(),
    placement: z.enum(PLACEMENTS).optional(),
    takes: z
      .array(z.object({ key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300), name: z.string().max(255).optional() }))
      .max(MAX_CLIPS - 1, { message: `Up to ${MAX_CLIPS} clips per edit.` })
      .optional(),
    ordered: z.boolean().optional(),
    title: z.string().trim().min(1).max(300).optional(),
    stockBroll: z.boolean().optional(),
  })
  .strict();

/** The prompt sentence Epoch reads the caption placement from (its heuristic matches these words). */
export function placementPhrase(p: CaptionPlacement | undefined): string {
  if (p === "top") return "Captions at the top.";
  if (p === "bottom") return "Captions at the bottom.";
  if (p === "auto") return "Captions around the speaker, never over the face.";
  return "";
}

const NAMED_PLACE = /\b(captions?|subtitles?|text)\b[^.]{0,40}\b(at|on|to) the (top|bottom)\b|\b(around|beside|next to)\b.{0,24}\b(her|him|them|face|head|speaker)\b/i;

/**
 * The prompt sent to Epoch: the customer's words, then the placement they picked. "auto" is the picker's default, so
 * a prompt that already says where captions go ("captions at the top") keeps its own words.
 */
export function epochPrompt(input: Pick<JobInput, "prompt" | "epoch">): string {
  const p = input.epoch?.placement;
  if (p === "auto" && NAMED_PLACE.test(input.prompt)) return input.prompt;
  const phrase = placementPhrase(p);
  return phrase ? `${input.prompt}\n\n${phrase}` : input.prompt;
}

const NO_MUSIC = /\b(no|without|skip|mute)\s+(the\s+)?(background\s+)?music\b|\bmusic\s*:\s*none\b/i;

/**
 * The music bed for Epoch: the customer's choice, else "none" when the request brings its own sound (an uploaded
 * sound file, a voiceover) or asks for no music, else "auto" (Epoch lays its own synthesized bed).
 */
export function musicFor(input: Pick<JobInput, "prompt" | "epoch" | "attachments" | "voiceover" | "sfxPack">): MusicChoice {
  if (input.epoch?.music) return input.epoch.music;
  if (NO_MUSIC.test(input.prompt)) return "none";
  if (input.voiceover || input.attachments?.some((a) => a.kind === "sfx") || input.sfxPack === "custom") return "none";
  return "auto";
}

const NO_STOCK = /\b(no|without|skip)\s+(the\s+)?(stock|library)\s+(footage|b-?roll|clips?|videos?)\b|\bno\s+b-?roll\b/i;

/**
 * Stock b-roll for Epoch: the customer's switch, else off when the prompt asks for none ("no stock footage", "no
 * b-roll"); left out otherwise, so Epoch's default applies (on, unless the customer brought b-roll of their own).
 */
export function stockBrollFor(input: Pick<JobInput, "prompt" | "epoch">): boolean | undefined {
  if (typeof input.epoch?.stockBroll === "boolean") return input.epoch.stockBroll;
  return NO_STOCK.test(input.prompt) ? false : undefined;
}

// ── the brand kit ─────────────────────────────────────────────────────────

/** Heading and body faces Epoch's renderer has installed (style_library FONT_PAIRS), and its Arabic faces. */
export const BRAND_FONTS = ["Montserrat", "Poppins", "Inter", "Oswald", "Anton", "Bebas Neue", "Archivo Black", "Playfair Display", "Manrope", "Outfit", "Space Grotesk", "DM Sans"] as const;
export const ARABIC_FONTS = ["Cairo", "Tajawal", "Almarai", "Changa", "El Messiri", "IBM Plex Sans Arabic", "Lalezar", "Noto Kufi Arabic", "Readex Pro", "Amiri"] as const;

export const LOGO_TYPES: Readonly<Record<string, string>> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
export const MAX_LOGO_BYTES = 2_000_000;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, { message: "Colours are hex, like #FF5A1F." }).transform((s) => s.toUpperCase());

/** A creator's brand kit, as Era stores it (one per account). `logoKey` is the logo in Era's storage. */
export const brandKitSchema = z
  .object({
    primary: hex,
    secondary: hex,
    accent: hex,
    text: hex,
    textOnLight: hex,
    fontFamily: z.enum(BRAND_FONTS),
    bodyFont: z.enum(BRAND_FONTS),
    arabicFont: z.enum(ARABIC_FONTS).default("Cairo"),
    roundness: z.number().min(0).max(1),
    logoKey: z.string().regex(/^brand\/[\w-]+\/logo-[\w-]+\.(png|jpg|webp)$/).max(200).nullable().default(null),
  })
  .strict();
export type BrandKit = z.output<typeof brandKitSchema>;

/** The kit a new creator starts from: Era's own colours. */
export const DEFAULT_BRAND_KIT: BrandKit = {
  primary: "#FF5A1F", secondary: "#14172B", accent: "#FFD400", text: "#FFFFFF", textOnLight: "#0E1020",
  fontFamily: "Montserrat", bodyFont: "Inter", arabicFont: "Cairo", roundness: 0.5, logoKey: null,
}; // prettier-ignore

/** A stored kit read leniently: anything that doesn't parse (an old shape, a hand edit) is no kit. */
export function parseBrandKit(raw: unknown): BrandKit | null {
  const r = brandKitSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** Where a customer's logo is stored. Only this shape is accepted back from the browser. */
export function logoKeyFor(userId: string, id: string, ext: string): string {
  return `brand/${userId.replace(/[^\w-]/g, "")}/logo-${id.replace(/[^\w-]/g, "")}.${ext}`;
}

/** The image's first bytes match its claimed type (a logo upload is checked, not trusted). */
export function imageMatches(b: Uint8Array, ext: string): boolean {
  if (ext === "png") return b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (ext === "jpg") return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (ext === "webp") return b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP";
  return false;
}

export function isOwnLogoKey(key: string | null | undefined, userId: string): boolean {
  return typeof key === "string" && key.startsWith(`brand/${userId.replace(/[^\w-]/g, "")}/logo-`);
}

/** Epoch's Brand (POST /v1/edits `brand`). `logoAsset` is the logo uploaded to Epoch as an image asset. */
export type EpochBrand = {
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  text_on_light: string;
  font_family: string;
  body_font: string;
  arabic_font: string;
  roundness: number;
  logo_asset?: string;
};

export function toEpochBrand(kit: BrandKit, logoAsset?: string | null): EpochBrand {
  return {
    primary: kit.primary, secondary: kit.secondary, accent: kit.accent, text: kit.text, text_on_light: kit.textOnLight,
    font_family: kit.fontFamily, body_font: kit.bodyFont, arabic_font: kit.arabicFont, roundness: kit.roundness,
    ...(logoAsset ? { logo_asset: logoAsset } : {}),
  }; // prettier-ignore
}

// ── the composer's state → the request's `epoch` field ──────────────────────

/** `localUrl`: an object URL of the file in this browser, for the clip tray's thumbnail (never sent anywhere). */
export type TakeUpload = { id: string; name: string; progress: number; key?: string; error?: string; localUrl?: string };
export type EpochEditState = {
  style: { id: string; name: string } | null;
  music: MusicChoice;
  placement: CaptionPlacement;
  takes: TakeUpload[];
  /** The creator's order counts (otherwise Epoch picks the story order). */
  ordered: boolean;
  /** Stock b-roll cutaways (on by default for social edits). */
  stockBroll: boolean;
};
export const INITIAL_EPOCH_EDIT: EpochEditState = { style: null, music: "auto", placement: "auto", takes: [], ordered: false, stockBroll: true };

/** Takes still uploading (the edit waits for them) or failed (the creator removes or re-adds them first). */
export function takesPending(s: EpochEditState): boolean {
  return s.takes.some((t) => !t.key);
}

/**
 * The `epoch` options for /api/claude/jobs from the composer. Takes only go with uploaded main footage (Epoch joins
 * them after it); `ordered` only means something with takes.
 */
export function epochOptionsFromState(s: EpochEditState, hasFootage: boolean): EpochEditOptions {
  const takes = hasFootage ? s.takes.filter((t) => t.key).slice(0, MAX_CLIPS - 1).map((t) => ({ key: t.key!, name: t.name.slice(0, 255) })) : [];
  return {
    ...(s.style && isEpochStyleId(s.style.id) ? { style: s.style.id } : {}),
    music: s.music,
    placement: s.placement,
    stockBroll: s.stockBroll,
    ...(takes.length ? { takes, ordered: s.ordered } : {}),
  };
}

/** Moves one item of a list to another position (the clip tray's drag-to-reorder and move buttons). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  if (from < 0 || from >= out.length) return out;
  const target = Math.max(0, Math.min(out.length - 1, to));
  const [item] = out.splice(from, 1);
  out.splice(target, 0, item);
  return out;
}

/** The main footage as the clip tray holds it (the chat's `footage`, plus its local preview). */
export type MainClip = Omit<TakeUpload, "id">;
export const MAIN_CLIP_ID = "main";

/** The clip tray's list: the main footage first, then the other takes, in order. */
export function clipsOf(main: MainClip | null, takes: readonly TakeUpload[]): TakeUpload[] {
  return main ? [{ ...main, id: MAIN_CLIP_ID }, ...takes] : [...takes];
}

/**
 * Back from the tray's order: the first clip becomes the main footage (the one the edit starts from), the rest are the
 * takes joined after it. A former main clip that moved down gets a take id of its own.
 */
export function splitClips(list: readonly TakeUpload[]): { main: MainClip | null; takes: TakeUpload[] } {
  if (!list.length) return { main: null, takes: [] };
  const [first, ...rest] = list;
  const { id: _drop, ...main } = first;
  void _drop;
  return { main, takes: rest.map((t) => (t.id === MAIN_CLIP_ID ? { ...t, id: `take-${t.key ?? t.name}` } : t)) };
}
