/**
 * The ten editing archetypes' ids, without the archetypes themselves (those live in rushes/edit/archetypes.js and
 * pull in every style): small enough for the editor bundle and the manual-spec gate. A test keeps it in step.
 */
export const ARCHETYPE_IDS = ["hormozi", "documentary", "essay", "tech", "collage", "mrbeast", "talking", "cinematic", "kinetic", "lofi"] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];
export const isArchetypeId = (v: unknown): v is ArchetypeId => typeof v === "string" && (ARCHETYPE_IDS as readonly string[]).includes(v);

/**
 * What the customer sees for each archetype. Era's own words: no real person's name (two Rushes ids are named after
 * creators; those names stay internal ids only).
 */
export const ARCHETYPE_LABELS: Record<ArchetypeId, { label: string; blurb: string }> = {
  hormozi: { label: "Bold captions", blurb: "Dense word-by-word captions, hard cuts every 1–2.5 s, bright accents, punchy sound." },
  documentary: { label: "Documentary", blurb: "Room to breathe, cutaways and slow pushes, a moody grade." },
  essay: { label: "Video essay", blurb: "Documents, maps and charts on paper, highlighter swipes, made for a voiceover." },
  tech: { label: "Clean tech", blurb: "Screen captures and callouts, chapter cards, crisp and grain-free." },
  collage: { label: "Collage", blurb: "Cut-outs on paper, stepped motion, torn-paper transitions." },
  mrbeast: { label: "High stakes", blurb: "The stakes up front, counters and timers, strong punch-ins, risers into hits." },
  talking: { label: "Talking head plus", blurb: "Mostly hard cuts, a punch-in every few cuts, clean lower thirds, proof cutaways." },
  cinematic: { label: "Cinematic", blurb: "Moving cutaways, a film grade, wide titles, speed ramps." },
  kinetic: { label: "Kinetic beat", blurb: "Music first: cuts on the beat, moving type, two or three colours." },
  lofi: { label: "Lo-fi raw", blurb: "Natural pauses kept, lifted blacks and grain, slow dissolves." },
};

export const COLOR_LOOK_LABELS: Record<string, string> = {
  teal_orange: "Teal and orange",
  moody_documentary: "Moody documentary",
  clean_high_contrast: "Clean high contrast",
  vintage_film: "Vintage film",
};
