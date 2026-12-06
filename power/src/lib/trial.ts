import { salePrice } from "./sale";
// "Try us out" — single services bought on their own, in US dollars. The server always prices from this list.
// Launch videos are sold only on the For businesses page (src/lib/business.ts). Motion graphics, 3D animation and the
// strategy call are on both pages: the business ranges start at the prices here, so the two always match.

export interface TrialItem {
  id: string;
  name: string;
  price: number;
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
    price: 79.99,
    unit: "one video",
    positioning: "One YouTube-style long-form edit.",
    includes: ["Professional editing & pacing", "Color grading and audio cleanup", "Captions in the style you pick", "Graphics as needed"],
    video: true,
  },
  {
    id: "short-video",
    name: "Short-form video",
    price: 49.99,
    unit: "one video",
    positioning: "One vertical edit for Reels, TikTok or Shorts.",
    includes: ["Hook-first vertical edit", "Kinetic captions", "Color grading", "Delivered ready to post"],
    video: true,
  },
  {
    id: "motion-graphic",
    name: "Motion graphic",
    price: 19.99,
    unit: "one graphic",
    positioning: "One animated graphic for your video.",
    includes: ["Animated titles, lower thirds or callouts", "Matched to your brand", "Delivered as an overlay or in your edit"],
    video: false,
  },
  {
    id: "3d-animation",
    name: "3D animation",
    price: 59.99,
    unit: "one animation",
    positioning: "One Blender 3D animated element.",
    includes: ["Modelled and animated in Blender", "Lit and rendered to match your footage", "Ready to drop into your edit"],
    video: false,
  },
  {
    id: "strategy-call",
    name: "Content strategy call",
    price: 99.99,
    unit: "one meeting",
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
    .filter((l): l is { item: TrialItem; qty: number } => !!l.item && l.qty >= 1 && l.qty <= MAX_TRIAL_QTY)
    // `each` is what the customer pays per item (sale price when a sale is on).
    .map((l) => ({ ...l, each: salePrice(l.item.price) }));
  const total = Math.round(lines.reduce((n, l) => n + l.each * l.qty, 0) * 100) / 100;
  const fullTotal = Math.round(lines.reduce((n, l) => n + l.item.price * l.qty, 0) * 100) / 100;
  const videos = lines.reduce((n, l) => n + (l.item.video ? l.qty : 0), 0);
  const label = lines.map((l) => `${l.qty} × ${l.item.name}`).join(", ");
  return { lines, total, fullTotal, videos, label };
}
