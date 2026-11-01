// "Try us out" — single services bought on their own. Prices were set in USD
// (79.99 / 49.99 / 19.99 / 59.99 / 69.99 / 99.99) and converted to EGP at ~56.27 EGP per USD,
// rounded to a 99 ending like the main packages. The server always prices from this list.

export interface TrialItem {
  id: string;
  name: string;
  priceEgp: number;
  unit: string;
  positioning: string;
  includes: string[];
  /** Counts toward the client's video quota in BOOSTER. */
  video: boolean;
}

export const TRIAL_ITEMS: TrialItem[] = [
  {
    id: "long-video",
    name: "Long-form video",
    priceEgp: 4499,
    unit: "per video",
    positioning: "One YouTube-style long-form edit.",
    includes: ["Professional editing & pacing", "Color grading and audio cleanup", "Captions in the style you pick", "Graphics as needed"],
    video: true,
  },
  {
    id: "short-video",
    name: "Short-form video",
    priceEgp: 2799,
    unit: "per video",
    positioning: "One vertical edit for Reels, TikTok or Shorts.",
    includes: ["Hook-first vertical edit", "Kinetic captions", "Color grading", "Delivered ready to post"],
    video: true,
  },
  {
    id: "motion-graphic",
    name: "Motion graphic",
    priceEgp: 1099,
    unit: "per graphic",
    positioning: "One animated graphic for your video.",
    includes: ["Animated titles, lower thirds or callouts", "Matched to your brand", "Delivered as an overlay or in your edit"],
    video: false,
  },
  {
    id: "3d-animation",
    name: "3D animation",
    priceEgp: 3399,
    unit: "per animation",
    positioning: "One Blender 3D animated element.",
    includes: ["Modelled and animated in Blender", "Lit and rendered to match your footage", "Ready to drop into your edit"],
    video: false,
  },
  {
    id: "launch-video",
    name: "Launch video",
    priceEgp: 3899,
    unit: "per video",
    positioning: "One high-energy launch or promo video.",
    includes: ["Beat-synced cinematic edit", "Motion graphics and titles", "Music and sound design", "Formats for every platform"],
    video: true,
  },
  {
    id: "strategy-call",
    name: "Content strategy call",
    priceEgp: 5599,
    unit: "per meeting",
    positioning: "A one-to-one strategy meeting about your channel.",
    includes: ["Channel and content review", "Hooks, formats and posting plan", "Clear next steps you can act on"],
    video: false,
  },
];

export const MAX_TRIAL_QTY = 10;
export const getTrialItem = (id: string) => TRIAL_ITEMS.find((i) => i.id === id) ?? null;

/** Prices a selection from the catalog. Unknown ids and bad quantities are dropped. */
export function priceTrial(selection: { id: string; qty: number }[]) {
  const lines = selection
    .map((s) => ({ item: getTrialItem(s.id), qty: Math.floor(s.qty) }))
    .filter((l): l is { item: TrialItem; qty: number } => !!l.item && l.qty >= 1 && l.qty <= MAX_TRIAL_QTY);
  const total = lines.reduce((n, l) => n + l.item.priceEgp * l.qty, 0);
  const videos = lines.reduce((n, l) => n + (l.item.video ? l.qty : 0), 0);
  const label = lines.map((l) => `${l.qty} × ${l.item.name}`).join(", ");
  return { lines, total, videos, label };
}
