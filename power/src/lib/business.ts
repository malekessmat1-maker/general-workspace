// "For businesses": services a business can buy online (starting price) or ask about by email, with a quote
// inside the range they saw here. All prices in US dollars (USD). Edit the ranges here; the page and the
// application API both read this file.

import { getTrialItem } from "./trial";
import { formatPrice } from "./catalog";
import { salePrice } from "./sale";

/** Prices shared with Try us out, so a service never costs two different amounts on the site. */
const TRY = (id: string) => getTrialItem(id)!.price;
const MOTION = TRY("motion-graphic"); // 19.99
const THREE_D = TRY("3d-animation"); // 59.99
const STRATEGY = TRY("strategy-call"); // 99.99

export const BUSINESS_EMAIL = "contact@powerstudios.online";

export const BUSINESS_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;

export interface BusinessOption {
  id: string;
  label: string;
  /** Short line under the option, e.g. what's included. */
  note?: string;
  min: number;
  max: number;
}

export interface BusinessService {
  id: string;
  name: string;
  tagline: string;
  /** What the options vary by, shown above them ("Length", "Type", …). */
  optionsLabel?: string;
  options: BusinessOption[];
  includes: string[];
}

export const BUSINESS_SERVICES: BusinessService[] = [
  {
    id: "launch-video",
    name: "Launch video",
    tagline: "A cinematic film for a product, brand or event launch. Priced by length.",
    optionsLabel: "Length",
    options: [
      { id: "15s", label: "15 seconds", note: "Teaser / ad cut", min: 69.99, max: 109.99 },
      { id: "30s", label: "30 seconds", note: "Social launch spot", min: 124.99, max: 179.99 },
      { id: "45s", label: "45 seconds", min: 179.99, max: 249.99 },
      { id: "60s", label: "1 minute", note: "Full launch film", min: 229.99, max: 339.99 },
      { id: "90s", label: "1.5 minutes", min: 339.99, max: 479.99 },
      { id: "2m", label: "2 minutes", min: 449.99, max: 619.99 },
      { id: "3m", label: "3 minutes", note: "Brand documentary length", min: 659.99, max: 889.99 },
    ],
    includes: ["Concept, script and storyboard", "Motion design, 3D and sound design", "Music licensing guidance", "Every aspect ratio you need"],
  },
  {
    id: "motion-graphics",
    name: "Motion graphics",
    tagline: "Animated explainers, product walkthroughs and on-brand graphics.",
    optionsLabel: "Length",
    options: [
      { id: "15s", label: "15 seconds", note: "One graphic, same price as Try us out", min: MOTION, max: 34.99 },
      { id: "30s", label: "30 seconds", min: 34.99, max: 59.99 },
      { id: "60s", label: "1 minute", min: 69.99, max: 109.99 },
      { id: "90s", label: "1.5 minutes", min: 99.99, max: 149.99 },
    ],
    includes: ["Script and style frames", "Custom animation in your brand", "Voiceover and sound design on request"],
  },
  {
    id: "logo",
    name: "Logo",
    tagline: "A logo designed for your brand, or your existing logo brought to life.",
    optionsLabel: "Type",
    options: [
      { id: "design", label: "Logo design", note: "3 concepts, 2 revision rounds, all files", min: 69.99, max: 159.99 },
      { id: "animation", label: "Logo animation", note: "5–10 second animated logo with sound", min: 34.99, max: 79.99 },
      { id: "design-animation", label: "Design + animation", min: 99.99, max: 209.99 },
    ],
    includes: ["Vector files (SVG, PDF, PNG)", "Light and dark versions", "Social profile versions"],
  },
  {
    id: "brand-identity",
    name: "Brand identity",
    tagline: "Logo, colours, type and the rules that make your brand look like one brand.",
    options: [{ id: "kit", label: "Brand identity kit", note: "Logo suite, palette, typography, brand guide", min: 179.99, max: 349.99 }],
    includes: ["Brand guide PDF", "Social media templates", "Business card and letterhead"],
  },
  {
    id: "website",
    name: "Website",
    tagline: "A fast, premium website designed and built for your business.",
    optionsLabel: "Type",
    options: [
      { id: "landing", label: "Landing page", note: "One page, built to convert", min: 269.99, max: 499.99 },
      { id: "business", label: "Business website", note: "Up to 6 pages", min: 529.99, max: 1059.99 },
      { id: "store", label: "Online store", note: "Products, payments, orders", min: 889.99, max: 1779.99 },
    ],
    includes: ["Design and development", "Mobile-first, fast and SEO-ready", "Domain and hosting setup"],
  },
  {
    id: "3d-animation",
    name: "3D product animation",
    tagline: "Photoreal Blender 3D renders of your product, no photo shoot needed.",
    optionsLabel: "Length",
    options: [
      { id: "15s", label: "15 seconds", min: THREE_D, max: 109.99 },
      { id: "30s", label: "30 seconds", min: 109.99, max: 179.99 },
      { id: "60s", label: "1 minute", min: 199.99, max: 319.99 },
    ],
    includes: ["3D model of your product", "Lighting, materials and camera moves", "Stills for ads and listings"],
  },
  {
    id: "social-content",
    name: "Social media content",
    tagline: "Monthly short-form videos and posts, planned, edited and ready to publish.",
    optionsLabel: "Per month",
    options: [
      { id: "8", label: "8 videos / month", min: 229.99, max: 359.99 },
      { id: "16", label: "16 videos / month", min: 409.99, max: 619.99 },
      { id: "30", label: "30 videos / month", min: 709.99, max: 1059.99 },
    ],
    includes: ["Content calendar", "Editing, captions and thumbnails", "Monthly performance report"],
  },
  {
    id: "ads",
    name: "Ad creatives",
    tagline: "Scroll-stopping video ads for Meta, TikTok and YouTube.",
    optionsLabel: "Pack",
    options: [
      { id: "3", label: "3 ad variations", min: 89.99, max: 159.99 },
      { id: "6", label: "6 ad variations", min: 159.99, max: 289.99 },
      { id: "10", label: "10 ad variations", min: 249.99, max: 429.99 },
    ],
    includes: ["Hooks tested for each platform", "Captions and on-screen offers", "Every ad size"],
  },
  {
    id: "strategy",
    name: "Content strategy",
    tagline: "A plan for what to post, where, and why — built around your goals.",
    options: [{ id: "plan", label: "Strategy session + written plan", min: STRATEGY, max: STRATEGY }],
    includes: ["Audit of your current content", "90-day content plan", "Follow-up call"],
  },
];

export const getBusinessService = (id: string) => BUSINESS_SERVICES.find((s) => s.id === id);

export interface BusinessPick {
  service: string;
  option: string;
}

export interface PricedPick {
  service: BusinessService;
  option: BusinessOption;
}

/** Resolves picks to services/options (unknown ones are dropped) and the total price range. */
export function priceBusiness(picks: BusinessPick[]) {
  const lines: PricedPick[] = [];
  for (const p of picks) {
    const service = getBusinessService(p.service);
    const option = service?.options.find((o) => o.id === p.option);
    if (service && option && !lines.some((l) => l.service.id === service.id)) lines.push({ service, option });
  }
  return { lines, min: lines.reduce((n, l) => n + l.option.min, 0), max: lines.reduce((n, l) => n + l.option.max, 0) };
}

export const startingPrice = (s: BusinessService) => Math.min(...s.options.map((o) => o.min));

/** "$69.99 – $109.99", or one price when the range is a single amount. */
export const formatRange = (min: number, max: number) => (min === max ? formatPrice(min) : `${formatPrice(min)} – ${formatPrice(max)}`);

/** Services that produce a video (count toward the client's BOOSTER video tracker). */
const VIDEO_SERVICES = new Set(["launch-video", "motion-graphics", "3d-animation", "ads"]);

/**
 * Checkout price for business services: each picked option at its starting price (the low end of its range).
 * POWER confirms the brief by email after payment and quotes any extra scope before doing it.
 */
export function priceBusinessCheckout(picks: BusinessPick[]) {
  const { lines } = priceBusiness(picks);
  const total = Math.round(lines.reduce((n, l) => n + salePrice(l.option.min), 0) * 100) / 100;
  const fullTotal = Math.round(lines.reduce((n, l) => n + l.option.min, 0) * 100) / 100;
  const videos = lines.reduce((n, l) => n + (l.service.id === "social-content" ? Number(l.option.id) || 0 : VIDEO_SERVICES.has(l.service.id) ? 1 : 0), 0);
  const label = lines.map((l) => `${l.service.name} (${l.option.label})`).join(", ");
  return { lines, total, fullTotal, videos, label };
}

/** "launch-video:60s,website:landing" ⇄ picks */
export const businessItemsParam = (picks: BusinessPick[]) => picks.map((p) => `${p.service}:${p.option}`).join(",");
export const parseBusinessItems = (s: string): BusinessPick[] =>
  s
    .split(",")
    .map((x) => x.split(":"))
    .filter(([a, b]) => a && b)
    .map(([service, option]) => ({ service: service!, option: option! }));
