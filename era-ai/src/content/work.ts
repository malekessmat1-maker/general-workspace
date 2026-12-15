/**
 * Finished edits cut by hand by POWER studio (the Era owner's editing studio), copied from the POWER site
 * (power/public/media/real, see power/MEDIA_CREDITS.md) and re-encoded small for this site: muted loops plus a poster,
 * in /public/work (not one of the folders next.config.ts redirects to the media bucket, so they're served from here).
 *
 * Honesty rules for every place these appear:
 *   - They were edited by people, not by Era's AI. Copy talks about "what a finished edit looks like", never "made by
 *     our AI".
 *   - Talking-head pieces are spec edits of public interviews and podcasts: labelled "Spec edit · footage © its
 *     creator" (and "not affiliated" where the person is named). Never presented as client work.
 *   - POWER originals (the chess film and the motion-graphics reel) are labelled "Made by POWER studio".
 *   - B-roll inside some edits is Mixkit footage under the Mixkit Free License (named in `credit`).
 */
export type WorkKind = "spec" | "original";
export type WorkItem = {
  id: string;
  title: string;
  aspect: "9:16" | "16:9";
  kind: WorkKind;
  blurb: string;
  /** Extra credit line (B-roll source), shown under the label. */
  credit?: string;
};

export const SPEC_LABEL = "Spec edit · footage © its creator";
export const ORIGINAL_LABEL = "Made by POWER studio";
export const HERO_LABEL = "Spec edit of a public interview · footage © its creator · not affiliated";

export const workSrc = (id: string) => `/work/${id}.mp4`;
export const workPoster = (id: string) => `/work/${id}.jpg`;
export const workLabel = (w: Pick<WorkItem, "kind">) => (w.kind === "original" ? ORIGINAL_LABEL : SPEC_LABEL);

export const work: readonly WorkItem[] = [
  { id: "robert-doc", title: "Podcast → documentary", aspect: "16:9", kind: "spec", blurb: "Word-by-word captions, labels that follow the props in the guest’s hand, a paper-style diagram and B-roll on every idea.", credit: "B-roll: Mixkit (Free License)" },
  { id: "mrbeast-retention", title: "High-retention short", aspect: "9:16", kind: "spec", blurb: "A visual change every one to two seconds: jump cuts, punch-ins, film-burn cutaways and numbers that animate as they’re said.", credit: "B-roll: Mixkit (Free License)" },
  { id: "luke-podcast", title: "Podcast clip → Short", aspect: "9:16", kind: "spec", blurb: "Editorial captions on every word, a checklist on the wall behind him and a full-screen framework of the idea.", credit: "B-roll: Mixkit (Free License)" },
  { id: "luke-type3", title: "Hybrid edit", aspect: "9:16", kind: "spec", blurb: "The speaker moves into a panel while cards, strikes and a checkmark build in sync with every word." },
  { id: "podcast-neon", title: "Neon podcast story", aspect: "9:16", kind: "spec", blurb: "Glowing keywords, cut-out props, charts that build with the numbers and full-screen explainer cards." },
  { id: "eric-edmonds", title: "Masterclass intro", aspect: "9:16", kind: "spec", blurb: "Gold kinetic titles on the key words, line icons that draw themselves and focus punch-ins." },
  { id: "iman-luxury", title: "Luxury talking head", aspect: "16:9", kind: "spec", blurb: "A slow cinematic grade, highlight captions, minimal overlays and a full-screen timeline that tells the story." },
  { id: "chess-3d", title: "Puppeteer — 3D chess film", aspect: "16:9", kind: "original", blurb: "A short 3D film: pieces falling onto the board and a single red pawn pulled on strings." },
  { id: "mg-thumbnail-design", title: "Thumbnail design, animated", aspect: "16:9", kind: "original", blurb: "A thumbnail built live, turned into a motion piece about the process." },
  { id: "mg-youtube-3d", title: "3D YouTube homepage", aspect: "16:9", kind: "original", blurb: "The feed in 3D space, the camera gliding across the grid." },
  { id: "mg-curiosity-gap", title: "Curiosity gap explainer", aspect: "16:9", kind: "original", blurb: "Thumbnail comparisons into a minimal diagram of what you know versus what you want to know." },
  { id: "mg-thumbnail-wall", title: "Thumbnail wall", aspect: "16:9", kind: "original", blurb: "Thumbnails sliding into a wall under soft window light — a channel opener." },
  { id: "mg-click-story", title: "Story beat with captions", aspect: "16:9", kind: "original", blurb: "A thumbnail on a dark stage while the narration types in underneath." },
] as const;

/** The hero's before/after: one interview, the same seconds, raw and at three levels of edit. */
export const heroLevels = [
  { id: "level-complex", name: "Complex", detail: "Grade, captions, checklist graphic, frame UI" },
  { id: "level-medium", name: "Medium", detail: "Grade, punch-ins and captions" },
  { id: "iman-edit", name: "Light", detail: "Clean cut and a cinematic grade" },
] as const;
export const HERO_RAW = "iman-raw";

/** More frame-locked before/afters (raw recording vs the finished edit). */
export const beforeAfterPairs = [
  { raw: "robert-raw", edit: "robert-edit", title: "Two-camera podcast → documentary", aspect: "16:9", credit: "B-roll: Mixkit (Free License)" },
  { raw: "luke-raw", edit: "luke-edit", title: "Vertical podcast clip → finished Short", aspect: "9:16", credit: "B-roll: Mixkit (Free License)" },
] as const;
