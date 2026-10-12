import type { MotionTypeId } from "@/content/motion";

/**
 * The studio podcast demo (public/media/podcast-edit.mp4, 12.0 s, 9:16).
 * The footage is licensed stock (Mixkit 44028, 44036, 44031), cut by us into
 * four shots. Captions and graphics are drawn live on top from this one
 * timeline — the same data renders the edit plan — so every timestamp in the
 * plan is exactly when that thing happens on screen. The footage has no
 * audio; the caption script is illustrative.
 */
export const PODCAST_DURATION = 12;

/** Shot boundaries baked into the video file by the edit (seconds). */
export const podcastCuts = [
  { at: 0, label: "Medium shot" },
  { at: 3.5, label: "Punch-in on the laugh" },
  { at: 5.0, label: "Straight-to-camera close-up" },
  { at: 9.5, label: "Back to the medium shot" },
] as const;

const script =
  "So the thing nobody tells you about growing a show is that consistency beats going viral. We put out 312 episodes before anything took off.";

/** Word timings: speech runs 0.4 s → 11.2 s, paced evenly with short breaths at the full stops. */
export const podcastWords: readonly { word: string; at: number }[] = (() => {
  const words = script.split(" ");
  const start = 0.4;
  const end = 11.2;
  const pauses = words.map((w) => (/[.!?]$/.test(w) ? 1.6 : 1));
  const total = pauses.reduce((n, p) => n + p, 0);
  let t = start;
  return words.map((word, i) => {
    const at = Math.round(t * 100) / 100;
    t += ((end - start) * pauses[i]) / total;
    return { word, at };
  });
})();

/** Time the given word is spoken — graphics tied to a word land on it exactly. */
const wordAt = (w: string) => podcastWords.find((x) => x.word.replace(/[.,!?]/g, "") === w)!.at;

export type PodcastEventId = "badge" | "captions" | "lower-third" | "tracked" | "sticker" | "stat" | "insert" | "cta";

export type PodcastEvent = {
  id: PodcastEventId;
  /** On screen from `at` to `until` (seconds). */
  at: number;
  until: number;
  label: string;
  kind: string;
  /** Which motion type adds it; captions and cuts are always present. */
  type: MotionTypeId | "base";
};

export const podcastEvents: readonly PodcastEvent[] = [
  { id: "badge", at: 0.0, until: 12, label: "Episode badge", kind: "Pop-up", type: "type1" },
  { id: "captions", at: 0.4, until: 12, label: "Word-by-word captions", kind: "Captions", type: "base" },
  { id: "lower-third", at: 1.2, until: 3.4, label: "Guest lower third", kind: "Lower third", type: "type1" },
  { id: "tracked", at: 1.4, until: 3.4, label: "Label pinned beside the speaker", kind: "Tracked label", type: "type3" },
  { id: "sticker", at: wordAt("consistency"), until: 7.2, label: "“Consistency” keyword sticker", kind: "Keyword sticker", type: "type1" },
  { id: "insert", at: 6.0, until: 8.3, label: "Episode screen inserted into the shot", kind: "Screen insert", type: "type3" },
  { id: "stat", at: wordAt("312"), until: 9.45, label: "312 episodes stat card counts up", kind: "Animated data", type: "type2" },
  { id: "cta", at: 10.6, until: 12, label: "“Full episode” end tag", kind: "Pop-up", type: "type1" },
];

/** Formats seconds as the edit-plan timecode, e.g. 5.6 → "00:05.6". */
export function timecode(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  return `00:${String(Math.floor(tenths / 10)).padStart(2, "0")}.${tenths % 10}`;
}
