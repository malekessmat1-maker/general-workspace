/**
 * Era "Looks": complete visual languages for motion graphics. Each has a live,
 * code-drawn 16:9 scene in components/looks/LookScene.tsx. Names are Era's own.
 */
export type LookId =
  | "single-line" | "engraved-sun" | "word-ladder" | "soft-minimal" | "desk-collage" | "creator-highlight"
  | "selection-grid" | "search-story" | "prompt-card" | "physics-lab" | "contact-sheet" | "ransom-collage"
  | "red-editorial" | "route-map"
  | "swiss-grid" | "bauhaus" | "liquid-chrome" | "aurora" | "split-flap" | "neon-noir"
  | "luxe-serif" | "marquee" | "isometric" | "riso-halftone" | "cinematic-title" | "retro-vhs";

export type LookCategory = "minimal" | "editorial" | "bold" | "tech" | "handmade" | "cinematic";

export const lookCategories: readonly { id: LookCategory; name: string }[] = [
  { id: "minimal", name: "Minimal" },
  { id: "editorial", name: "Editorial" },
  { id: "bold", name: "Bold type" },
  { id: "tech", name: "Tech & data" },
  { id: "handmade", name: "Hand-made" },
  { id: "cinematic", name: "Cinematic" },
];

export type Look = {
  id: LookId;
  name: string;
  vibe: string;
  bestFor: string;
  /** Up to three swatches shown on the label pill. */
  dots: readonly string[];
  /** Whether the scene sits on a light or dark ground (for label contrast). */
  tone: "light" | "dark";
  category: LookCategory;
};

export const looks: readonly Look[] = [
  { id: "single-line", name: "Single Line", vibe: "White line-art on pure black. One shape, one number, one continuous move.", bestFor: "Thought leadership, money, mindset", dots: ["#FFFFFF", "#8C8C8C"], tone: "dark", category: "minimal" },
  { id: "engraved-sun", name: "Engraved Sun", vibe: "Etched illustrations on warm paper, haloed in lavender with a slow sunburst.", bestFor: "History, essays, explainers", dots: ["#5B3FD9", "#C9B8FF"], tone: "light", category: "editorial" },
  { id: "word-ladder", name: "Word Ladder", vibe: "A stack of words scrolls past; the one that matters locks in amber with an arrow.", bestFor: "Frameworks, lists, hooks", dots: ["#E3A008", "#F3E2BF"], tone: "light", category: "bold" },
  { id: "soft-minimal", name: "Soft Minimal", vibe: "Pale grey rooms, floating product cards and the patient cursor of a good demo.", bestFor: "SaaS, apps, feature launches", dots: ["#FFFFFF", "#D9DCE1", "#3A86FF"], tone: "light", category: "minimal" },
  { id: "desk-collage", name: "Desk Collage", vibe: "Sketches and paper scraps on a dark desk, finished with a rubber stamp.", bestFor: "Documentary, investigations", dots: ["#C8C2B4", "#C1272D"], tone: "dark", category: "handmade" },
  { id: "creator-highlight", name: "Creator Highlight", vibe: "Your talking head, cleanly framed, with punchy word-by-word captions.", bestFor: "Podcasts, talking-head shorts", dots: ["#FFFFFF", "#22C55E"], tone: "dark", category: "bold" },
  { id: "selection-grid", name: "Selection Grid", vibe: "Warm grid paper, a dashed selection box dragged by a cursor, bold black shapes.", bestFor: "Agencies, design, process", dots: ["#111111", "#9A9A9A"], tone: "light", category: "editorial" },
  { id: "search-story", name: "Search Story", vibe: "The story starts in a search bar — typed live, results unfolding like a thread.", bestFor: "Tutorials, how-tos, curiosity hooks", dots: ["#2B2B2F", "#7BA7FF"], tone: "dark", category: "tech" },
  { id: "prompt-card", name: "Prompt Card", vibe: "A chat prompt typed on a clean white stage, then the result lands full-bleed.", bestFor: "AI products, launches", dots: ["#111111", "#2563EB"], tone: "light", category: "tech" },
  { id: "physics-lab", name: "Physics Lab", vibe: "Blueprint grids, ramps and rolling objects — ideas proven with motion.", bestFor: "Science, finance, education", dots: ["#0B1F33", "#FACC15"], tone: "dark", category: "tech" },
  { id: "contact-sheet", name: "Contact Sheet", vibe: "A strip of real frames slides past; a grease-pencil circle picks one and it opens full-frame.", bestFor: "Behind the scenes, recaps, portfolios", dots: ["#DAC898", "#171B18"], tone: "dark", category: "cinematic" },
  { id: "ransom-collage", name: "Ransom Collage", vibe: "Cut-out ransom letters, banknotes and tape on a teal board.", bestFor: "Money, business, study", dots: ["#1E6F78", "#F5D547", "#E5484D"], tone: "dark", category: "handmade" },
  { id: "red-editorial", name: "Red Editorial", vibe: "Magazine energy: white fields, a hard red slab and objects dropped with weight.", bestFor: "Finance, culture, news", dots: ["#E10600", "#FFFFFF"], tone: "light", category: "editorial" },
  { id: "route-map", name: "Route Map", vibe: "Relief maps, routes that draw themselves and a city label that slams in.", bestFor: "Travel, geopolitics, logistics", dots: ["#2E7D32", "#F97316"], tone: "dark", category: "cinematic" },
  { id: "swiss-grid", name: "Swiss Grid", vibe: "International-style grid, one red block, huge numerals sliding on strict columns.", bestFor: "Reports, agencies, annual numbers", dots: ["#E30613", "#111111"], tone: "light", category: "editorial" },
  { id: "bauhaus", name: "Bauhaus", vibe: "Primary circles, squares and arcs that rearrange into the message on every beat.", bestFor: "Education, design, kids & culture", dots: ["#1D4ED8", "#F5B700", "#D62828"], tone: "light", category: "bold" },
  { id: "liquid-chrome", name: "Liquid Chrome", vibe: "A molten chrome form morphing in the dark, a thin serif line floating over it.", bestFor: "Fashion, music, premium launches", dots: ["#C9CED6", "#0A0A0A"], tone: "dark", category: "cinematic" },
  { id: "aurora", name: "Aurora", vibe: "Slow-moving colour fields behind razor-sharp white type. Calm, expensive, modern.", bestFor: "SaaS, fintech, wellness", dots: ["#7C3AED", "#06B6D4", "#F472B6"], tone: "dark", category: "minimal" },
  { id: "split-flap", name: "Split-Flap", vibe: "Departure-board letters clattering into place, amber on black.", bestFor: "Countdowns, travel, announcements", dots: ["#F5B700", "#111111"], tone: "dark", category: "bold" },
  { id: "neon-noir", name: "Neon Noir", vibe: "Rain-dark grids, glowing pink and cyan outlines, scanlines and hum.", bestFor: "Gaming, music, nightlife", dots: ["#FF2E88", "#00E5FF"], tone: "dark", category: "cinematic" },
  { id: "luxe-serif", name: "Luxe Serif", vibe: "Black and ivory, a hairline of gold, words revealed slowly through a mask.", bestFor: "Luxury, beauty, real estate", dots: ["#D4AF37", "#F5F0E6"], tone: "dark", category: "editorial" },
  { id: "marquee", name: "Marquee", vibe: "Giant words racing across the frame in opposite directions. Pure momentum.", bestFor: "Events, sport, hype edits", dots: ["#E8FF3A", "#0B0B0B"], tone: "dark", category: "bold" },
  { id: "isometric", name: "Isometric Build", vibe: "Soft 3D blocks stacking into a tiny world — the 2D/3D in-between.", bestFor: "Product explainers, logistics, tech", dots: ["#6366F1", "#A5B4FC", "#F1F5F9"], tone: "light", category: "tech" },
  { id: "riso-halftone", name: "Riso Halftone", vibe: "Two-ink risograph print: halftone dots, slight misregistration, paper grain.", bestFor: "Culture, zines, creative brands", dots: ["#FF48B0", "#0078BF"], tone: "light", category: "handmade" },
  { id: "cinematic-title", name: "Cinematic Title", vibe: "Letterboxed, film grain, a light leak and wide-tracked titles fading up.", bestFor: "Trailers, documentaries, brand films", dots: ["#E9C46A", "#111111"], tone: "dark", category: "cinematic" },
  { id: "retro-vhs", name: "Retro VHS", vibe: "Tracking lines, RGB-split type and a blinking PLAY — pure 90s camcorder.", bestFor: "Throwbacks, vlogs, music", dots: ["#FF3B3B", "#3BFF8F", "#3B8BFF"], tone: "dark", category: "handmade" },
];

/**
 * Looks that were retired. Saved briefs, drafts, chat customisations and
 * project rows may still carry these ids; they resolve to the replacement so
 * nothing breaks and no one sees the retired look again.
 */
export const retiredLookIds: Readonly<Record<string, LookId>> = {
  "floating-deck": "contact-sheet",
};

/** Maps a stored look id to a current one (retired ids → replacement, unknown → undefined). */
export function resolveLookId(id: unknown): LookId | undefined {
  if (typeof id !== "string") return undefined;
  if (id in retiredLookIds) return retiredLookIds[id];
  return looks.some((l) => l.id === id) ? (id as LookId) : undefined;
}

export function getLook(id: string | null | undefined): Look | undefined {
  const resolved = resolveLookId(id);
  return looks.find((l) => l.id === resolved);
}

export const lookIds = looks.map((l) => l.id) as [LookId, ...LookId[]];
