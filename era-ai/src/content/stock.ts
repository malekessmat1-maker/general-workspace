/**
 * Stock footage used behind caption previews.
 * All from Pexels — free for commercial use, no attribution required
 * (https://www.pexels.com/license/). Credited on /legal/credits anyway.
 * Do not present these people as Era AI customers or imply they endorse Era.
 */
export type StockShot = { id: string; src: string; focus: string; alt: string; source: string; by?: string };

/** Stock video loops (Pexels, same licence) — 8 s, 540×960, muted, behind caption previews. */
export type StockClip = { id: string; src: string; poster: string; alt: string; source: string };

export const stockClips: readonly StockClip[] = [
  { id: "presenter", src: "/stock/video/presenter.mp4", poster: "/stock/video/presenter.webp", alt: "Presenter with a headset talking to camera", source: "https://www.pexels.com/video/woman-talking-in-front-of-the-camera-8048443/" },
  { id: "ringlight", src: "/stock/video/ringlight.mp4", poster: "/stock/video/ringlight.webp", alt: "Creator vlogging through a ring light", source: "https://www.pexels.com/video/a-fashion-influencer-recording-a-video-while-putting-on-her-earrings-13929679/" },
  { id: "podcast", src: "/stock/video/podcast.mp4", poster: "/stock/video/podcast.webp", alt: "Podcast guest speaking into a microphone, close up", source: "https://www.pexels.com/video/a-close-up-of-a-man-talking-with-a-microphone-8244249/" },
  { id: "interview", src: "/stock/video/interview.mp4", poster: "/stock/video/interview.webp", alt: "Man answering a street interview with a handheld mic", source: "https://www.pexels.com/video/man-talking-on-the-microphone-8246857/" },
  { id: "podcast-close", src: "/stock/video/podcast-close.mp4", poster: "/stock/video/podcast-close.webp", alt: "Host talking into a headset microphone, extreme close up", source: "https://www.pexels.com/video/man-talking-on-the-mic-4254579/" },
];

export function clipFor(index: number): StockClip {
  return stockClips[((index % stockClips.length) + stockClips.length) % stockClips.length];
}
