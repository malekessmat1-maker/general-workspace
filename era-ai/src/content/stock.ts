/**
 * Stock photos used as stand-in "footage" behind caption previews.
 * All from Pexels — free for commercial use, no attribution required
 * (https://www.pexels.com/license/). Credited on /legal/credits anyway.
 * Do not present these people as Era AI customers or imply they endorse Era.
 */
export type StockShot = { id: string; src: string; focus: string; alt: string; source: string; by?: string };

export const stockShots: readonly StockShot[] = [
  { id: "podcast-home", src: "/stock/podcast-home.webp", focus: "28% 50%", alt: "Podcaster speaking into a microphone in a bright home studio", source: "https://www.pexels.com/photo/a-man-doing-a-podcast-9897984/" },
  { id: "podcast-studio", src: "/stock/podcast-studio.webp", focus: "22% 45%", alt: "Podcast guest at a table in a dark studio", source: "https://www.pexels.com/photo/a-man-sitting-on-a-table-with-a-microphone-6883798/", by: "cottonbro studio" },
  { id: "kitchen", src: "/stock/kitchen.webp", focus: "45% 40%", alt: "Creator filming herself cooking in a kitchen", source: "https://www.pexels.com/photo/woman-recording-herself-while-cooking-12673813/", by: "Anna Shvets" },
  { id: "vlog", src: "/stock/vlog.webp", focus: "70% 40%", alt: "Vlogger waving to her camera in a kitchen", source: "https://www.pexels.com/photo/a-vlogger-filming-herself-in-the-kitchen-4152562/", by: "Mikael Blomkvist" },
  { id: "talking", src: "/stock/talking.webp", focus: "48% 40%", alt: "Woman talking to a camera on a tripod", source: "https://www.pexels.com/photo/a-woman-talking-in-front-of-the-camera-8173439/" },
  { id: "night-desk", src: "/stock/night-desk.webp", focus: "60% 50%", alt: "Man working at a desk at night by lamp light", source: "https://www.pexels.com/photo/man-working-on-laptop-at-night-20373372/" },
  { id: "travel", src: "/stock/travel.webp", focus: "45% 60%", alt: "Traveller sitting on a cliff above the ocean at sunset", source: "https://www.pexels.com/photo/woman-sitting-by-the-cliff-1720001/", by: "Jacob Colvin" },
  { id: "editing", src: "/stock/editing.webp", focus: "50% 50%", alt: "Editor working on a video timeline in a red-lit room", source: "https://www.pexels.com/photo/person-using-desktop-computer-in-a-dark-room-6497924/" },
];

export function stockFor(index: number): StockShot {
  return stockShots[((index % stockShots.length) + stockShots.length) % stockShots.length];
}
