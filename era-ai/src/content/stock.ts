import type { CaptionStyleId } from "./captions";

/**
 * Atmospheric stock loops behind the caption previews — faceless, moody
 * "captions background" footage (skies, rain, candlelight, curtains).
 * All from Pexels — free for commercial use, no attribution required
 * (https://www.pexels.com/license/). Credited on /legal/credits anyway.
 */
export type StockShot = { id: string; src: string; focus: string; alt: string; source: string; by?: string };

/** 8 s, 540×960, muted loop; a .webm and a .webp poster sit beside each .mp4. */
export type StockClip = { id: string; src: string; poster: string; alt: string; source: string };

function clip(id: string, alt: string, source: string): StockClip {
  return { id, src: `/stock/captions/${id}.mp4`, poster: `/stock/captions/${id}.webp`, alt, source };
}

export const stockClips = {
  nightStreet: clip("night-street", "Rainy street at night seen through a wet window", "https://www.pexels.com/video/19967985/"),
  stormMono: clip("storm-mono", "Black-and-white storm clouds rolling", "https://www.pexels.com/video/16602048/"),
  plantShadow: clip("plant-shadow", "Leaf shadows moving on a pale wall", "https://www.pexels.com/video/4238473/"),
  seaFog: clip("sea-fog", "Fog rolling over a dark sea and green cliffs", "https://www.pexels.com/video/4434228/"),
  wingSunset: clip("wing-sunset", "Airplane wing over clouds at sunset", "https://www.pexels.com/video/13817975/"),
  candle: clip("candle", "Candle flame in a dark room", "https://www.pexels.com/video/855262/"),
  duskRays: clip("dusk-rays", "Sun breaking through dark clouds at dusk", "https://www.pexels.com/video/5963242/"),
  pinkHorizon: clip("pink-horizon", "Pink horizon above a sea of clouds", "https://www.pexels.com/video/6291876/"),
  rainWindow: clip("rain-window", "Raindrops running down a window", "https://www.pexels.com/video/5197762/"),
  aboveClouds: clip("above-clouds", "Soft clouds seen from above", "https://www.pexels.com/video/9669392/"),
  palmSunset: clip("palm-sunset", "Palm trees silhouetted against a beach sunset", "https://www.pexels.com/video/18322074/"),
  curtains: clip("curtains", "Sheer curtains moving in the light", "https://www.pexels.com/video/4623746/"),
  stormSea: clip("storm-sea", "Stormy sea under a blue evening sky", "https://www.pexels.com/video/6193979/"),
  darkClouds: clip("dark-clouds", "Dark clouds drifting at night", "https://www.pexels.com/video/4832994/"),
} as const satisfies Record<string, StockClip>;

export type CaptionScene = {
  /** Footage loop; omitted for the code-drawn newsprint collage. */
  clip?: StockClip;
  /** Torn-paper collage layered over the footage, like the Pinterest boards. */
  paper?: "top" | "newsprint";
  /** Extra darkening (0–1) for pale footage so white captions stay readable. */
  shade?: number;
};

/** One background per caption look (the Vu templates reuse three of them). */
export const captionScenes: Record<CaptionStyleId, CaptionScene> = {
  // Templates share loops with the plain looks; templates are compared on the creator shot anyway.
  "vu-blue": { clip: stockClips.nightStreet },
  "vu-yellow": { clip: stockClips.stormMono },
  "vu-glow": { clip: stockClips.darkClouds },
  highlight: { clip: stockClips.nightStreet },
  punch: { clip: stockClips.stormMono },
  clean: { clip: stockClips.plantShadow, shade: 0.4 },
  boxed: { clip: stockClips.seaFog, paper: "top" },
  outline: { clip: stockClips.wingSunset },
  editorial: { paper: "newsprint" },
  mono: { clip: stockClips.candle },
  marker: { clip: stockClips.duskRays },
  gradient: { clip: stockClips.pinkHorizon },
  glow: { clip: stockClips.rainWindow, shade: 0.35 },
  stacked: { clip: stockClips.aboveClouds, paper: "top", shade: 0.3 },
  sticker: { clip: stockClips.palmSunset },
  glass: { clip: stockClips.curtains, shade: 0.25 },
  cinema: { clip: stockClips.stormSea },
  duo: { clip: stockClips.darkClouds },
};

/**
 * One controlled shot for comparing caption looks and animations side by side: a creator talking
 * to camera under cinematic blue studio light (Mixkit 41290, credited on /legal/credits) — the
 * kind of shot captions actually sit on — so only the typography and motion change between options.
 */
export const comparisonScene: CaptionScene = {
  clip: { id: "creator-studio", src: "/stock/captions/creator-studio.mp4", poster: "/stock/captions/creator-studio.webp", alt: "A creator talking to camera under blue studio light", source: "https://mixkit.co/free-stock-video/face-of-a-vlogger-speaking-to-the-camera-41290/" },
  shade: 0.08,
};

/** Seven distinct scenes (kept for other previews). */
export const animationScenes: readonly CaptionScene[] = [
  captionScenes.cinema,
  captionScenes.sticker,
  captionScenes.glow,
  captionScenes.gradient,
  captionScenes.duo,
  captionScenes.marker,
  captionScenes.glass,
];
