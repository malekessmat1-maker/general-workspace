/** Sample edits from Era's library, encoded for the homepage. Files live in /public/reel. */
export const REEL = {
  fullMotion: ["card-launch", "year-recap", "summer-drop", "app-update", "kinetic"],
  hybrid: ["burger", "coffee-roasters", "headphones", "surf", "dubai", "car"],
  popUp: ["house", "sleep", "steak", "road-trip", "fitness", "coffee"],
  captions: ["fashion", "dance", "creator-tips"],
  creator: ["latte", "boxing", "small-room"],
  fields: ["compound", "conference", "podcast", "analytics", "finance", "app-launch", "gym", "home-listing", "barber", "yoga", "wedding", "skincare", "budget", "language", "dog", "interview", "business"],
} as const;

export type ReelId = (typeof REEL)[keyof typeof REEL][number];

/** Interleaved so neighbouring panels and cards never show the same style twice. */
export const REEL_MIXED: ReelId[] = [
  "dubai", "card-launch", "fitness", "fashion", "burger", "year-recap", "steak", "latte", "surf", "kinetic", "house", "dance",
  "headphones", "summer-drop", "road-trip", "boxing", "coffee-roasters", "app-update", "sleep", "creator-tips", "car", "coffee", "small-room",
];

export const reelSrc = (id: ReelId) => `/reel/${id}.mp4`;
export const reelPoster = (id: ReelId) => `/reel/${id}.jpg`;
