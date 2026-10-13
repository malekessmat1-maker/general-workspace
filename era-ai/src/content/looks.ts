/**
 * Era "Looks": editing styles professional editors use, each shown as a real
 * 5-second edit (licensed stock footage, graded and finished for this site).
 * Media lives in public/looks/<id>.{mp4,webm,webp}; sources are listed on /legal/credits.
 */
export type LookId =
  | "velocity" | "blockbuster" | "film-burn" | "glitch" | "neon-noir" | "noir" | "impact-frame" | "documentary"
  | "vhs" | "luxe" | "text-behind" | "kinetic-type" | "multicam" | "dreamy" | "flash-cuts" | "whip-pan";

export type LookCategory = "cinematic" | "hype" | "texture" | "type" | "story";

export const lookCategories: readonly { id: LookCategory; name: string }[] = [
  { id: "cinematic", name: "Cinematic" },
  { id: "hype", name: "Hype" },
  { id: "texture", name: "Film & texture" },
  { id: "type", name: "Type-led" },
  { id: "story", name: "Story" },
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
  /** The techniques in the edit, shown as tags. */
  techniques: readonly string[];
};

export const looks: readonly Look[] = [
  { id: "velocity", name: "Velocity", vibe: "Speed ramps that hit 2× then drop to buttery slow-mo on the moment, with a punch-in and a flash on every change.", bestFor: "Sport, skate, cars, action", dots: ["#FF5A1F", "#F4F1EA"], tone: "dark", category: "hype", techniques: ["Speed ramp", "Optical-flow slow-mo", "Punch-in", "Flash frame"] },
  { id: "blockbuster", name: "Blockbuster", vibe: "Anamorphic 2.39 bars, teal-and-orange grade, a slow push-in and a wide-tracked title.", bestFor: "Trailers, brand films, launches", dots: ["#1F6F78", "#F28C38"], tone: "dark", category: "cinematic", techniques: ["2.39 letterbox", "Teal & orange", "Push-in", "Tracked title"] },
  { id: "film-burn", name: "Film Burn", vibe: "16mm warmth: lifted blacks, heavy grain, gate weave and a light leak that burns into the next shot.", bestFor: "Travel, memories, music", dots: ["#F2A65A", "#7A3B1E"], tone: "dark", category: "texture", techniques: ["16mm grain", "Gate weave", "Light leak", "Burn transition"] },
  { id: "glitch", name: "Glitch", vibe: "RGB splits, sliced frames and scanlines that hit on the beat, with words slammed on each hit.", bestFor: "Music, dance, gaming", dots: ["#00E5FF", "#FF2E88", "#F4F1EA"], tone: "dark", category: "hype", techniques: ["RGB split", "Slice displacement", "Beat sync", "Invert frame"] },
  { id: "neon-noir", name: "Neon Noir", vibe: "Magenta and cyan night grade, blooming highlights and a flickering neon sign title.", bestFor: "Nightlife, fashion, music", dots: ["#FF2E88", "#00E5FF"], tone: "dark", category: "cinematic", techniques: ["Night grade", "Bloom", "Neon title", "Slide transition"] },
  { id: "noir", name: "Noir", vibe: "Hard black and white, crushed shadows, grain and a slow push with an italic chapter title.", bestFor: "Drama, interviews, fashion", dots: ["#F4F1EA", "#111111"], tone: "dark", category: "cinematic", techniques: ["B&W contrast", "Grain", "Slow push", "Chapter title"] },
  { id: "impact-frame", name: "Impact Frame", vibe: "Anime-style hit at the peak: inverted ink frames, speed lines, camera shake and a freeze.", bestFor: "Tricks, goals, reveals", dots: ["#FFFFFF", "#111111", "#3B82F6"], tone: "dark", category: "hype", techniques: ["Freeze frame", "Ink invert", "Speed lines", "Shake"] },
  { id: "documentary", name: "Documentary", vibe: "Ken Burns drift, a muted archival grade and a lower third that types itself in.", bestFor: "Explainers, history, founders", dots: ["#C8B59A", "#FF5A1F"], tone: "dark", category: "story", techniques: ["Ken Burns", "Archival grade", "Lower third", "Chapter mark"] },
  { id: "vhs", name: "VHS Tape", vibe: "Camcorder softness, chroma bleed, a rolling tracking band and the blinking PLAY overlay.", bestFor: "Throwbacks, vlogs, music", dots: ["#FF3B3B", "#3BFF8F", "#3B8BFF"], tone: "dark", category: "texture", techniques: ["Chroma bleed", "Tracking noise", "OSD timestamp", "Scanlines"] },
  { id: "luxe", name: "Luxe", vibe: "Slow motion, soft bloom, a gold hairline that draws itself and a serif rising through a mask.", bestFor: "Luxury, beauty, real estate", dots: ["#D4AF37", "#F5F0E6"], tone: "dark", category: "cinematic", techniques: ["Slow motion", "Soft bloom", "Mask reveal", "Gold rule"] },
  { id: "text-behind", name: "Text Behind", vibe: "Giant type set behind the subject, so the rider passes in front of the letters.", bestFor: "Hooks, sport, product", dots: ["#FF441F", "#87CEEB"], tone: "light", category: "type", techniques: ["Depth key", "Occlusion", "Rise-in type"] },
  { id: "kinetic-type", name: "Kinetic Type", vibe: "Footage plays inside the letters, then the camera flies into the word and out into the scene.", bestFor: "Openers, travel, events", dots: ["#F5B700", "#0B0B0C"], tone: "dark", category: "type", techniques: ["Video in text", "Zoom-through", "Mono captions"] },
  { id: "multicam", name: "Multicam", vibe: "Three podcast cameras slide up on the beat, then the edit punches in on whoever lands the line.", bestFor: "Podcasts, panels, interviews", dots: ["#FF3B30", "#C8A27A"], tone: "dark", category: "story", techniques: ["Split screen", "Staggered wipe", "Punch-in", "Pull quote"] },
  { id: "dreamy", name: "Dreamy", vibe: "Halation glow on the highlights, diffusion, slow motion and soft lowercase serif.", bestFor: "Lifestyle, weddings, wellness", dots: ["#F6C1B0", "#9CC4E4"], tone: "light", category: "texture", techniques: ["Halation", "Diffusion", "Slow motion", "Letter fade"] },
  { id: "flash-cuts", name: "Flash Cuts", vibe: "Portrait panels flash in on every beat, swap takes, then slam into a full-frame title.", bestFor: "Fashion drops, ads, reels", dots: ["#FF48B0", "#7C3AED", "#F5B700"], tone: "dark", category: "hype", techniques: ["Beat cuts", "White flashes", "Triptych", "Zoom punch"] },
  { id: "whip-pan", name: "Whip Pan", vibe: "From the skyline to the street in one whip: directional blur across the cut and a title that tightens.", bestFor: "City, travel, real estate", dots: ["#5B8CFF", "#F4F1EA"], tone: "dark", category: "story", techniques: ["Whip transition", "Motion blur", "Tracking title"] },
];

/** Retired look ids and the look that replaces each, so saved projects and drafts keep working. */
export const retiredLooks: Readonly<Record<string, LookId>> = {
  "floating-deck": "kinetic-type",
  "single-line": "noir", "engraved-sun": "documentary", "word-ladder": "kinetic-type", "soft-minimal": "luxe",
  "desk-collage": "documentary", "creator-highlight": "multicam", "selection-grid": "kinetic-type", "search-story": "documentary",
  "prompt-card": "kinetic-type", "physics-lab": "documentary", filmstrip: "film-burn", "ransom-collage": "flash-cuts",
  "red-editorial": "text-behind", "route-map": "whip-pan", "swiss-grid": "text-behind", bauhaus: "flash-cuts",
  "liquid-chrome": "luxe", aurora: "dreamy", "split-flap": "kinetic-type", "luxe-serif": "luxe",
  marquee: "velocity", isometric: "documentary", "riso-halftone": "glitch", "cinematic-title": "blockbuster", "retro-vhs": "vhs",
};

/** A look id with retired ids mapped to their replacement (unknown ids pass through unchanged). */
export function resolveLookId<T>(id: T): T | LookId {
  return (typeof id === "string" && retiredLooks[id]) || id;
}

export function getLook(id: string | null | undefined): Look | undefined {
  const resolved = resolveLookId(id);
  return looks.find((l) => l.id === resolved);
}
