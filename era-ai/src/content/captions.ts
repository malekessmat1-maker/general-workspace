export type CaptionStyleId =
  | "vu-blue" | "vu-yellow" | "vu-glow"
  | "punch" | "clean" | "boxed" | "outline" | "editorial" | "mono"
  | "highlight" | "marker" | "gradient" | "glow" | "stacked" | "sticker" | "glass" | "cinema" | "duo";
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
};

export const captionStyles: readonly CaptionStyle[] = [
  { id: "vu-blue", name: "Vu Blue", bestFor: "Talking heads, podcasts, Shorts", description: "Bold words blur in one at a time beside the speaker. The lead words are silver-white; the key word drops to its own line in glowing blue.", template: true },
  { id: "vu-yellow", name: "Vu Yellow", bestFor: "Storytelling, lifestyle, Reels", description: "Bold words blur in one at a time beside the speaker. The lead words are silver-white; the key word drops to its own line in a gold italic serif.", template: true },
  { id: "vu-glow", name: "Vu Glow", bestFor: "Hooks, hot takes, night edits", description: "Bold words blur in one at a time beside the speaker. The lead words are silver-white; the key word drops to its own line in glowing red.", template: true },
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
 * A template's full sample edit, exactly as supplied (1280×720, with sound) — only the silent second
 * before the first word and the tail after the last were trimmed. A .webm fallback and a .webp poster
 * sit beside each .mp4 in /public/samples/captions. `shot` is a caption-free frame of the same shot,
 * so a viewer's own colours and speed can be previewed on the same face.
 */
export type TemplateSample = { src: string; poster: string; shot: string; alt: string };

/**
 * A caption template is a look plus the colours and animation of its sample edit. Choosing one
 * applies these as a starting point; text colour, highlight, animation and speed all stay editable.
 */
export type CaptionTemplate = { textColor: string; highlightColor: string; animation: CaptionAnimationId; sample: TemplateSample };

const sample = (id: string, name: string): TemplateSample => ({
  src: `/samples/captions/${id}.mp4`,
  poster: `/samples/captions/${id}.webp`,
  shot: "/samples/captions/vu-shot.webp",
  alt: `Sample edit: a creator talking to camera, captioned with ${name}`,
});

// Colours are sampled from each template's sample edit.
export const captionTemplates: Partial<Record<CaptionStyleId, CaptionTemplate>> = {
  "vu-blue": { textColor: "#FFFFFF", highlightColor: "#467CEB", animation: "focus", sample: sample("vu-blue", "Vu Blue") },
  "vu-yellow": { textColor: "#FFFFFF", highlightColor: "#E8C02A", animation: "focus", sample: sample("vu-yellow", "Vu Yellow") },
  "vu-glow": { textColor: "#FFFFFF", highlightColor: "#F23D5A", animation: "focus", sample: sample("vu-glow", "Vu Glow") },
};

/** Colours and animation a style starts from: the template's own, or nothing for plain looks. */
export const templateFor = (style: CaptionStyleId): CaptionTemplate | undefined => captionTemplates[style];
