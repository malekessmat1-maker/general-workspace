import type { MotionTypeId } from "@/content/motion";

/**
 * Real-footage samples made by Era's render pipeline (VIVI 2.0): licensed
 * Mixkit footage with original graphics, 9 s, 9:16. Files live in
 * /public/samples as {id}.mp4 with a {id}.jpg poster. Names and brands shown
 * in them are placeholders.
 */
export type Sample = { id: string; type: MotionTypeId; title: string; detail: string };

export const samples: readonly Sample[] = [
  { id: "pop", type: "type1", title: "Creator", detail: "Face-tracked emoji, name tag, “3 HABITS” sticker, like counter, follow tap." },
  { id: "pod", type: "type1", title: "Podcast clip", detail: "Episode badge, guest name tag, $1M stat card, “HOT TAKE” slam, live waveform." },
  { id: "shop", type: "type1", title: "Fashion ad", detail: "Price tag pinned to the dress, rating, −30% burst, price drop, shop-now tap." },
  { id: "stream", type: "type1", title: "Game streamer", detail: "Live viewer count, sub alert, stacking chat, “CLUTCH!” slam, goal bar with confetti." },
  { id: "fm", type: "type2", title: "Brand film", detail: "Kinetic headline over footage, iris transition, animated results, logo reveal." },
  { id: "app", type: "type2", title: "App launch", detail: "Typed title, 3D phone with a live chart, feature chips, app-icon end card." },
  { id: "sport", type: "type2", title: "Fitness promo", detail: "“NO DAYS OFF.” slams, punch-in cuts, stat bars, 3-2-1-GO countdown." },
  { id: "pres", type: "type2", title: "Software launch", detail: "Kinetic intro, footage card, KPI tiles counting up, chart drawing on, logo end card." },
  { id: "hyb", type: "type3", title: "Street creator", detail: "“LISBON” behind her on every frame, tracked name label, route map, flash-freeze." },
  { id: "split", type: "type3", title: "Podcast split-screen", detail: "“MONEY” behind the host, tracked labels, waveform divider, quote card." },
  { id: "dance", type: "type3", title: "Music video", detail: "Text wall behind the dancer, neon outline on the beat, RGB glitch, “NEW DROP” stamp." },
  { id: "ugc", type: "type3", title: "Food creator ad", detail: "“CRUNCH” behind her, stickers orbiting her head, product card, sticker freeze-frame." },
] as const;

export const samplesFor = (type: MotionTypeId) => samples.filter((s) => s.type === type);
