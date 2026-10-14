/** Ready-made templates, each with a full sample edit. */
export type CaptionTemplateId =
  | "vu-blue" | "vu-yellow" | "vu-glow"
  | "gilded" | "hype-stack" | "serif-story" | "minimal" | "soft-rise"
  | "yellow-punch" | "editor-box" | "blue-shine" | "chrome" | "ultraviolet";
/** Plain caption looks, compared over one shared shot. */
export type CaptionLookId =
  | "punch" | "clean" | "boxed" | "outline" | "editorial" | "mono"
  | "highlight" | "marker" | "gradient" | "glow" | "stacked" | "sticker" | "glass" | "cinema" | "duo";
export type CaptionStyleId = CaptionTemplateId | CaptionLookId;
export type CaptionAnimationId =
  | "pop" | "rise" | "karaoke" | "typewriter" | "bounce" | "slam" | "fade"
  | "line" | "wipe" | "slide" | "focus" | "underline" | "block" | "flip";
export type CaptionSizeId = "s" | "m" | "l" | "xl";
export type CaptionPositionId = "top" | "middle" | "bottom";
export type WordsPerLineId = "one" | "few" | "sentence";

export type CaptionStyle = {
  id: CaptionStyleId;
  name: string;
  bestFor: string;
  description: string;
  /** Ready-made templates are flagged so pickers can badge them and apply their own colours. */
  template?: boolean;
  /** Offered only in Era for Creators (the Era DNA builder), not in the everyday Style Test. */
  creatorsOnly?: boolean;
};

export const captionStyles: readonly CaptionStyle[] = [
  { id: "vu-blue", name: "Vu Blue", bestFor: "Talking heads, podcasts, Shorts", description: "Bold words blur in one at a time beside the speaker. The lead words are silver-white; the key word drops to its own line in glowing blue.", template: true },
  { id: "vu-yellow", name: "Vu Yellow", bestFor: "Storytelling, lifestyle, Reels", description: "Bold words blur in one at a time beside the speaker. The lead words are silver-white; the key word drops to its own line in a gold italic serif.", template: true },
  { id: "vu-glow", name: "Vu Glow", bestFor: "Hooks, hot takes, night edits", description: "Bold words blur in one at a time beside the speaker. The lead words are silver-white; the key word drops to its own line in glowing red.", template: true },
  // The viral caption pack: Era for Creators only.
  { id: "gilded", name: "Gilded", bestFor: "Podcasts, interviews, storytelling", description: "A quiet line of small white words, with the key word set large in a gold italic serif beneath it.", template: true, creatorsOnly: true },
  { id: "hype-stack", name: "Hype Stack", bestFor: "Hooks, motivation, Reels", description: "Heavy capitals stacked beside the speaker with a 3D shadow; the key word lands big in yellow.", template: true, creatorsOnly: true },
  { id: "serif-story", name: "Serif Story", bestFor: "Storytelling, lifestyle, vlogs", description: "A white italic serif line low in the frame; each word brightens as it’s spoken.", template: true, creatorsOnly: true },
  { id: "minimal", name: "Minimal", bestFor: "Talking heads, explainers, YouTube", description: "Clean white sentence-case words under the speaker that brighten as they’re spoken.", template: true, creatorsOnly: true },
  { id: "soft-rise", name: "Soft Rise", bestFor: "Podcasts, calm edits, long-form", description: "Clean white words rise in one at a time at the bottom of the frame.", template: true, creatorsOnly: true },
  { id: "yellow-punch", name: "Yellow Punch", bestFor: "Shorts, TikTok, hooks", description: "Heavy outlined capitals; the word being spoken turns yellow.", template: true, creatorsOnly: true },
  { id: "editor-box", name: "Editor Box", bestFor: "Tech, tutorials, explainers", description: "Bold capitals that alternate between a blue box wiping in behind them and a red dashed frame.", template: true, creatorsOnly: true },
  { id: "blue-shine", name: "Blue Shine", bestFor: "Lifestyle, beauty, brands", description: "A bold blue italic serif line with a sheen of light sweeping across it.", template: true, creatorsOnly: true },
  { id: "chrome", name: "Chrome", bestFor: "Sport, cinematic, hype", description: "Tall condensed capitals in a silver gradient with a deep shadow.", template: true, creatorsOnly: true },
  { id: "ultraviolet", name: "Ultraviolet", bestFor: "Gaming, music, nightlife", description: "Heavy italic capitals in glowing purple with a sweep of light.", template: true, creatorsOnly: true },
  { id: "punch", name: "Punch", bestFor: "Reels, TikTok, Shorts", description: "Heavy uppercase type with a hard shadow. Reads instantly on a phone with the sound off." },
  { id: "clean", name: "Clean", bestFor: "YouTube, explainers", description: "Sentence case, medium weight, soft shadow. Stays out of the way of the picture." },
  { id: "boxed", name: "Boxed", bestFor: "Busy footage", description: "Words sit on a solid bar, so they stay legible over any background." },
  { id: "outline", name: "Outline", bestFor: "Music, sport, hype", description: "Hollow stroked letters that fill in as each word is spoken." },
  { id: "editorial", name: "Editorial", bestFor: "Podcasts, brands", description: "A serif italic paired with a grotesk. Calm, considered, premium." },
  { id: "mono", name: "Mono", bestFor: "Tech, tutorials", description: "Monospaced type with a cursor. Built for screen recordings and product demos." },
  { id: "highlight", name: "Highlight Box", bestFor: "Creators, coaching", description: "Bold white words; a coloured box jumps to each word as it’s spoken. The most-watched short-form style." },
  { id: "marker", name: "Marker", bestFor: "Education, explainers", description: "A highlighter swipe sits under the spoken word, like a student marking the key point." },
  { id: "gradient", name: "Gradient", bestFor: "Lifestyle, beauty, brands", description: "Rounded heavy type filled with a soft brand gradient. Modern and friendly." },
  { id: "glow", name: "Neon Glow", bestFor: "Gaming, music, nightlife", description: "Clean type with a soft neon glow that blooms on the active word." },
  { id: "stacked", name: "Stacked", bestFor: "Hooks, quotes, ads", description: "Words stack line by line and the key word goes big — magazine-cover energy." },
  { id: "sticker", name: "Sticker", bestFor: "Fun, food, UGC ads", description: "Each word is a die-cut sticker with a hard offset shadow, slightly tilted." },
  { id: "glass", name: "Glass Pill", bestFor: "Premium, tech, interviews", description: "A frosted pill behind refined sentence-case text. Quiet, premium, Apple-like." },
  { id: "cinema", name: "Cinema", bestFor: "Films, documentaries, travel", description: "Classic film subtitles: soft yellow, two lines, a gentle shadow. Feels like a movie." },
  { id: "duo", name: "Duo Tone", bestFor: "Podcasts, debates, shorts", description: "Heavy italic words alternating between two brand colours, so every line has rhythm." },
];

export const captionAnimations: readonly { id: CaptionAnimationId; name: string; description: string }[] = [
  { id: "pop", name: "Pop", description: "Each word scales in with a small overshoot." },
  { id: "rise", name: "Rise", description: "Words lift into place out of a soft blur." },
  { id: "karaoke", name: "Karaoke", description: "The full line shows; the spoken word lights up." },
  { id: "typewriter", name: "Typewriter", description: "Letters type on left to right, in time with speech." },
  { id: "bounce", name: "Bounce", description: "Words drop in and settle with a bounce." },
  { id: "slam", name: "Slam", description: "Big, fast, punchy — for hooks and key lines." },
  { id: "fade", name: "Fade", description: "A quiet cross-fade. Ideal for interviews and long-form." },
  { id: "line", name: "Line reveal", description: "Each line rises out of a hidden edge as one piece." },
  { id: "wipe", name: "Masked wipe", description: "A clean mask uncovers the line from left to right." },
  { id: "slide", name: "Slide in", description: "Words glide in from the left, one after another." },
  { id: "focus", name: "Focus pull", description: "Each word sharpens from soft focus, like a lens racking in." },
  { id: "underline", name: "Underline sweep", description: "The line stays put; an underline sweeps beneath the spoken word." },
  { id: "block", name: "Highlight block", description: "A solid block glides from word to word as they’re spoken." },
  { id: "flip", name: "Flip up", description: "Words flip up into place on their baseline, like a split-flap board." },
];

/** One sentence used for every caption comparison, so only the typography changes. */
export const CAPTION_SAMPLE = "Small changes add up to something big";

export const captionSizes: readonly { id: CaptionSizeId; name: string; scale: number }[] = [
  { id: "s", name: "Small", scale: 0.7 },
  { id: "m", name: "Medium", scale: 1 },
  { id: "l", name: "Large", scale: 1.3 },
  { id: "xl", name: "Extra large", scale: 1.65 },
];

export const captionPositions: readonly { id: CaptionPositionId; name: string }[] = [
  { id: "top", name: "Top" },
  { id: "middle", name: "Middle" },
  { id: "bottom", name: "Bottom" },
];

export const wordsPerLine: readonly { id: WordsPerLineId; name: string; hint: string }[] = [
  { id: "one", name: "One word", hint: "Maximum punch" },
  { id: "few", name: "2–3 words", hint: "The short-form standard" },
  { id: "sentence", name: "Full line", hint: "Best for long-form" },
];

/**
 * Caption speed: a multiplier on how fast words are revealed and how fast each entry animation
 * runs. 1× is natural speech pace (one word every 380 ms ≈ 158 words a minute).
 */
export const CAPTION_WORD_MS = 380;
export const captionSpeed = { min: 0.5, max: 2, step: 0.05, default: 1, marks: [0.5, 0.75, 1, 1.25, 1.5, 2] } as const;
export const clampCaptionSpeed = (x: number) =>
  Number.isFinite(x) ? Math.min(captionSpeed.max, Math.max(captionSpeed.min, Math.round(x / captionSpeed.step) * captionSpeed.step)) : captionSpeed.default;
/** Words per minute at a given speed. */
export const captionWpm = (speed: number) => Math.round((60_000 / CAPTION_WORD_MS) * speed);
/** "1.25×", "0.5×", "2×". */
export const formatCaptionSpeed = (speed: number) => `${Number(speed.toFixed(2))}×`;

export const captionTextColors = ["#FFFFFF", "#F3F0E8", "#FFE14D", "#12110F"] as const;
export const captionHighlightColors = ["#FF5A1F", "#E8FF3A", "#3A86FF", "#FF4FA3", "#467CEB", "#E8C02A", "#F23D5A"] as const;

/**
 * Fonts a creator can set their captions in. "auto" keeps each look's own type. `family` is the CSS
 * stack; every face is self-hosted and downloads only where a caption actually uses it.
 */
export type CaptionFontId = "auto" | "montserrat" | "jakarta" | "inter" | "oswald" | "playfair" | "instrument" | "bricolage" | "mono";
export const captionFonts: readonly { id: CaptionFontId; name: string; family: string }[] = [
  { id: "auto", name: "Original", family: "" },
  { id: "montserrat", name: "Montserrat", family: "var(--font-montserrat), ui-sans-serif, system-ui, sans-serif" },
  { id: "jakarta", name: "Plus Jakarta Sans", family: "var(--font-jakarta), ui-sans-serif, system-ui, sans-serif" },
  { id: "inter", name: "Inter", family: "var(--font-inter), ui-sans-serif, system-ui, sans-serif" },
  { id: "oswald", name: "Oswald", family: "var(--font-oswald), 'Arial Narrow', ui-sans-serif, sans-serif" },
  { id: "playfair", name: "Playfair Display", family: "var(--font-playfair), ui-serif, Georgia, serif" },
  { id: "instrument", name: "Instrument Serif", family: "var(--font-instrument), ui-serif, Georgia, serif" },
  { id: "bricolage", name: "Bricolage Grotesque", family: "var(--font-bricolage), ui-sans-serif, system-ui, sans-serif" },
  { id: "mono", name: "JetBrains Mono", family: "var(--font-jetbrains), ui-monospace, monospace" },
];
/** The CSS stack for a font, or undefined for "auto" (the look's own type). */
export const fontFamily = (id: CaptionFontId | undefined): string | undefined => captionFonts.find((f) => f.id === id)?.family || undefined;
export const fontName = (id: CaptionFontId) => captionFonts.find((f) => f.id === id)?.name ?? id;

/**
 * A template's full sample edit, exactly as supplied (1280×720, with sound) — only dead time at the
 * start or the end was trimmed. A .webm fallback and a .webp poster sit beside each .mp4 in
 * /public/samples/captions. `shot` is a caption-free frame of the same shot, so a viewer's own
 * colours, font and speed can be previewed on the same face.
 */
export type TemplateSample = { src: string; poster: string; shot: string; alt: string };

/**
 * A caption template is a look plus the colours, animation and type of its sample edit. Choosing one
 * applies these as a starting point; text colour, highlight, font, animation and speed stay editable.
 */
export type CaptionTemplate = {
  textColor: string;
  highlightColor: string;
  animation: CaptionAnimationId;
  /** The faces the sample edit is set in ("Original" in the font picker). */
  fonts: readonly Exclude<CaptionFontId, "auto">[];
  sample: TemplateSample;
};

const sample = (id: string, name: string): TemplateSample => ({
  src: `/samples/captions/${id}.mp4`,
  poster: `/samples/captions/${id}.webp`,
  shot: "/samples/captions/shot.webp",
  alt: `Sample edit: a creator talking to camera, captioned with ${name}`,
});

// Colours are sampled from each template's sample edit.
export const captionTemplates: Record<CaptionTemplateId, CaptionTemplate> = {
  "vu-blue": { textColor: "#FFFFFF", highlightColor: "#467CEB", animation: "focus", fonts: ["jakarta"], sample: sample("vu-blue", "Vu Blue") },
  "vu-yellow": { textColor: "#FFFFFF", highlightColor: "#E8C02A", animation: "focus", fonts: ["jakarta", "playfair"], sample: sample("vu-yellow", "Vu Yellow") },
  "vu-glow": { textColor: "#FFFFFF", highlightColor: "#F23D5A", animation: "focus", fonts: ["jakarta"], sample: sample("vu-glow", "Vu Glow") },
  gilded: { textColor: "#FFFFFF", highlightColor: "#E0BE90", animation: "focus", fonts: ["montserrat", "playfair"], sample: sample("gilded", "Gilded") },
  "hype-stack": { textColor: "#FFFFFF", highlightColor: "#F9D304", animation: "pop", fonts: ["montserrat"], sample: sample("hype-stack", "Hype Stack") },
  "serif-story": { textColor: "#FFFFFF", highlightColor: "#FFFFFF", animation: "karaoke", fonts: ["playfair"], sample: sample("serif-story", "Serif Story") },
  minimal: { textColor: "#FFFFFF", highlightColor: "#FFFFFF", animation: "karaoke", fonts: ["montserrat"], sample: sample("minimal", "Minimal") },
  "soft-rise": { textColor: "#FFFFFF", highlightColor: "#FFFFFF", animation: "rise", fonts: ["montserrat"], sample: sample("soft-rise", "Soft Rise") },
  "yellow-punch": { textColor: "#FFFFFF", highlightColor: "#F6D82A", animation: "pop", fonts: ["montserrat"], sample: sample("yellow-punch", "Yellow Punch") },
  "editor-box": { textColor: "#FFFFFF", highlightColor: "#3585E7", animation: "wipe", fonts: ["inter"], sample: sample("editor-box", "Editor Box") },
  "blue-shine": { textColor: "#FFFFFF", highlightColor: "#2A9FF4", animation: "fade", fonts: ["playfair"], sample: sample("blue-shine", "Blue Shine") },
  chrome: { textColor: "#FFFFFF", highlightColor: "#9F9FA5", animation: "fade", fonts: ["oswald"], sample: sample("chrome", "Chrome") },
  ultraviolet: { textColor: "#FFFFFF", highlightColor: "#913AF9", animation: "fade", fonts: ["montserrat"], sample: sample("ultraviolet", "Ultraviolet") },
};

export const isTemplateStyle = (style: CaptionStyleId): style is CaptionTemplateId => style in captionTemplates;

/** Colours and animation a style starts from: the template's own, or nothing for plain looks. */
export const templateFor = (style: CaptionStyleId): CaptionTemplate | undefined => (isTemplateStyle(style) ? captionTemplates[style] : undefined);

/** Caption looks for everyday Era (homepage, Style Test): everything except the creators-only templates. */
export const everydayCaptionStyles = captionStyles.filter((s) => !s.creatorsOnly);
