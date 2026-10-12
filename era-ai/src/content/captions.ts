export type CaptionStyleId =
  | "punch" | "clean" | "boxed" | "outline" | "editorial" | "mono"
  | "highlight" | "marker" | "gradient" | "glow" | "stacked" | "sticker" | "glass" | "cinema" | "duo";

export type CaptionAnimationId =
  | "pop" | "rise" | "karaoke" | "typewriter" | "bounce" | "slam" | "fade"
  | "slide" | "wipe" | "flip" | "focus" | "scramble" | "cascade" | "glitch" | "push";

export type CaptionSizeId = "s" | "m" | "l" | "xl";
export type CaptionPositionId = "top" | "middle" | "bottom";
export type WordsPerLineId = "one" | "few" | "sentence";

export const captionStyles: readonly { id: CaptionStyleId; name: string; bestFor: string; description: string }[] = [
  { id: "clean", name: "Clean", bestFor: "YouTube, explainers", description: "Sentence case in a medium-weight sans with a soft shadow. Stays out of the way of the picture." },
  { id: "punch", name: "Punch", bestFor: "Reels, TikTok, Shorts", description: "Condensed uppercase with a tight outline. Reads instantly on a phone with the sound off." },
  { id: "highlight", name: "Highlight Box", bestFor: "Creators, coaching", description: "Bold uppercase words; a colour box lands on each word as it is spoken." },
  { id: "boxed", name: "Boxed", bestFor: "Busy footage", description: "Words sit on a solid charcoal bar, so they stay legible over any background." },
  { id: "glass", name: "Glass Pill", bestFor: "Premium, tech, interviews", description: "A frosted pill behind refined sentence-case text. Quiet and premium." },
  { id: "editorial", name: "Editorial", bestFor: "Podcasts, brands", description: "An elegant serif with the spoken word set in italic. Calm and considered." },
  { id: "cinema", name: "Cinema", bestFor: "Films, documentaries", description: "Classic subtitle styling: soft yellow, two lines, a gentle shadow." },
  { id: "marker", name: "Marker", bestFor: "Education, explainers", description: "A highlighter stroke sits under the spoken word, like marking the key point." },
  { id: "outline", name: "Outline", bestFor: "Music, sport, hype", description: "Hollow condensed letters that fill with colour as each word is spoken." },
  { id: "stacked", name: "Stacked", bestFor: "Hooks, quotes, ads", description: "Words stack line by line and the spoken word goes large — magazine-cover energy." },
  { id: "duo", name: "Duo Tone", bestFor: "Podcasts, debates", description: "Heavy italic words alternating between two colours, so every line has rhythm." },
  { id: "gradient", name: "Gradient", bestFor: "Lifestyle, beauty", description: "Heavy rounded type filled with a two-colour gradient." },
  { id: "glow", name: "Neon Glow", bestFor: "Gaming, nightlife", description: "Tracked uppercase with a neon bloom on the active word." },
  { id: "sticker", name: "Sticker", bestFor: "Food, UGC ads", description: "Each word is a die-cut sticker with a hard offset shadow, slightly tilted." },
  { id: "mono", name: "Mono", bestFor: "Tech, tutorials", description: "Monospaced type with a block cursor. Built for screen recordings and demos." },
];

/**
 * Caption animations. `unit` is what moves (each word, each letter or the
 * whole line); `timing` is the production spec the edit is built to — it is
 * shown in the brief our editors receive, so the preview and the delivered
 * captions match.
 */
export const captionAnimations: readonly { id: CaptionAnimationId; name: string; description: string; unit: "word" | "letter" | "line"; timing: string }[] = [
  { id: "pop", name: "Pop", unit: "word", description: "Each word scales in with a small overshoot.", timing: "Per word on its spoken frame: scale 40% → 112% → 100%, 380 ms, overshoot ease." },
  { id: "rise", name: "Rise", unit: "word", description: "Words lift into place out of a soft blur.", timing: "Per word: +60% y and 4 px blur → rest, 460 ms, expo-out." },
  { id: "karaoke", name: "Karaoke", unit: "line", description: "The full line is on screen; the spoken word lights up.", timing: "Whole line appears at once (180 ms fade); highlight colour steps word to word on speech." },
  { id: "typewriter", name: "Typewriter", unit: "letter", description: "Letters type on left to right, in time with speech.", timing: "Per letter, evenly spread across each word’s spoken duration, hard cut-on." },
  { id: "bounce", name: "Bounce", unit: "word", description: "Words drop in from above and settle with a bounce.", timing: "Per word: −90% y → +12% → −5% → rest, 520 ms." },
  { id: "slam", name: "Slam", unit: "word", description: "Big and fast — words punch down from oversize.", timing: "Per word: scale 240% → 100% with opacity 0 → 1, 260 ms, expo-out." },
  { id: "fade", name: "Fade", unit: "line", description: "A quiet cross-fade of the whole line. Ideal for interviews.", timing: "Whole line cross-fades 520 ms; no per-word highlight." },
  { id: "slide", name: "Slide", unit: "word", description: "Each word glides in from the right and locks into place.", timing: "Per word: +45% x, opacity 0 → rest, 420 ms, expo-out." },
  { id: "wipe", name: "Wipe", unit: "word", description: "A hard mask reveals each word from left to right.", timing: "Per word: mask reveal left → right, 340 ms, ease-in-out." },
  { id: "flip", name: "Flip", unit: "word", description: "Words flip up into view on a horizontal hinge.", timing: "Per word: rotate-X 90° → 0° about the baseline, 480 ms, expo-out." },
  { id: "focus", name: "Focus pull", unit: "line", description: "The line racks into focus as the letter-spacing tightens.", timing: "Whole line: 12 px blur and +0.35 em tracking → sharp, 700 ms." },
  { id: "scramble", name: "Decode", unit: "letter", description: "Letters shuffle through random characters, then resolve.", timing: "Per word: 6 random-character frames over 300 ms, then the real word." },
  { id: "cascade", name: "Cascade", unit: "letter", description: "Letters fall into place one after another with a slight tilt.", timing: "Per letter: −70% y and −12° → rest, 360 ms, staggered 28 ms." },
  { id: "glitch", name: "Glitch", unit: "word", description: "Words snap in with an RGB split and a two-frame jitter.", timing: "Per word: 3-frame RGB offset (±0.08 em) and x-jitter, then clean, 240 ms." },
  { id: "push", name: "Push-in", unit: "line", description: "The line fades up and drifts slowly toward camera while it holds.", timing: "Whole line: fade 240 ms, scale 94% → 104% linearly across the hold." },
];

export const captionSizes: readonly { id: CaptionSizeId; name: string; scale: number }[] = [
  { id: "s", name: "Small", scale: 0.75 },
  { id: "m", name: "Medium", scale: 1 },
  { id: "l", name: "Large", scale: 1.25 },
  { id: "xl", name: "Extra large", scale: 1.5 },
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

export const captionTextColors = ["#FFFFFF", "#F5F2EA", "#FFE14D", "#171B18"] as const;
export const captionHighlightColors = ["#DAC898", "#E8FF3A", "#5CC8FF", "#FF5A5F"] as const;

/**
 * One sample line for every caption preview, played over the same footage
 * (public/media/caption-test.mp4), so styles and animations are compared like
 * for like.
 */
export const captionSampleLine = "The best ideas start as one honest sentence";
