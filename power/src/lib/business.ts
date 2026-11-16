// "For businesses": services a business can apply for. No checkout — they apply, POWER emails them back with a quote
// inside the range they saw here. All prices in Egyptian pounds (EGP). Edit the ranges here; the page and the
// application API both read this file.

import { getTrialItem } from "./trial";

/** Prices shared with Try us out, so a service never costs two different amounts on the site. */
const TRY = (id: string) => getTrialItem(id)!.priceEgp;
const MOTION = TRY("motion-graphic"); // 1,099
const THREE_D = TRY("3d-animation"); // 3,399
const STRATEGY = TRY("strategy-call"); // 5,599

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
      { id: "15s", label: "15 seconds", note: "Teaser / ad cut", min: 3899, max: 5999 },
      { id: "30s", label: "30 seconds", note: "Social launch spot", min: 6999, max: 9999 },
      { id: "45s", label: "45 seconds", min: 9999, max: 13999 },
      { id: "60s", label: "1 minute", note: "Full launch film", min: 12999, max: 18999 },
      { id: "90s", label: "1.5 minutes", min: 18999, max: 26999 },
      { id: "2m", label: "2 minutes", min: 24999, max: 34999 },
      { id: "3m", label: "3 minutes", note: "Brand documentary length", min: 36999, max: 49999 },
    ],
    includes: ["Concept, script and storyboard", "Motion design, 3D and sound design", "Music licensing guidance", "Every aspect ratio you need"],
  },
  {
    id: "motion-graphics",
    name: "Motion graphics",
    tagline: "Animated explainers, product walkthroughs and on-brand graphics.",
    optionsLabel: "Length",
    options: [
      { id: "15s", label: "15 seconds", note: "One graphic, same price as Try us out", min: MOTION, max: 1999 },
      { id: "30s", label: "30 seconds", min: 1999, max: 3499 },
      { id: "60s", label: "1 minute", min: 3799, max: 5999 },
      { id: "90s", label: "1.5 minutes", min: 5499, max: 8499 },
    ],
    includes: ["Script and style frames", "Custom animation in your brand", "Voiceover and sound design on request"],
  },
  {
    id: "logo",
    name: "Logo",
    tagline: "A logo designed for your brand, or your existing logo brought to life.",
    optionsLabel: "Type",
    options: [
      { id: "design", label: "Logo design", note: "3 concepts, 2 revision rounds, all files", min: 3999, max: 8999 },
      { id: "animation", label: "Logo animation", note: "5–10 second animated logo with sound", min: 1999, max: 4499 },
      { id: "design-animation", label: "Design + animation", min: 5499, max: 11999 },
    ],
    includes: ["Vector files (SVG, PDF, PNG)", "Light and dark versions", "Social profile versions"],
  },
  {
    id: "brand-identity",
    name: "Brand identity",
    tagline: "Logo, colours, type and the rules that make your brand look like one brand.",
    options: [{ id: "kit", label: "Brand identity kit", note: "Logo suite, palette, typography, brand guide", min: 9999, max: 19999 }],
    includes: ["Brand guide PDF", "Social media templates", "Business card and letterhead"],
  },
  {
    id: "website",
    name: "Website",
    tagline: "A fast, premium website designed and built for your business.",
    optionsLabel: "Type",
    options: [
      { id: "landing", label: "Landing page", note: "One page, built to convert", min: 14999, max: 27999 },
      { id: "business", label: "Business website", note: "Up to 6 pages", min: 29999, max: 59999 },
      { id: "store", label: "Online store", note: "Products, payments, orders", min: 49999, max: 99999 },
    ],
    includes: ["Design and development", "Mobile-first, fast and SEO-ready", "Domain and hosting setup"],
  },
  {
    id: "3d-animation",
    name: "3D product animation",
    tagline: "Photoreal Blender 3D renders of your product, no photo shoot needed.",
    optionsLabel: "Length",
    options: [
      { id: "15s", label: "15 seconds", min: THREE_D, max: 5999 },
      { id: "30s", label: "30 seconds", min: 5999, max: 9999 },
      { id: "60s", label: "1 minute", min: 10999, max: 17999 },
    ],
    includes: ["3D model of your product", "Lighting, materials and camera moves", "Stills for ads and listings"],
  },
  {
    id: "social-content",
    name: "Social media content",
    tagline: "Monthly short-form videos and posts, planned, edited and ready to publish.",
    optionsLabel: "Per month",
    options: [
      { id: "8", label: "8 videos / month", min: 12999, max: 19999 },
      { id: "16", label: "16 videos / month", min: 22999, max: 34999 },
      { id: "30", label: "30 videos / month", min: 39999, max: 59999 },
    ],
    includes: ["Content calendar", "Editing, captions and thumbnails", "Monthly performance report"],
  },
  {
    id: "ads",
    name: "Ad creatives",
    tagline: "Scroll-stopping video ads for Meta, TikTok and YouTube.",
    optionsLabel: "Pack",
    options: [
      { id: "3", label: "3 ad variations", min: 4999, max: 8999 },
      { id: "6", label: "6 ad variations", min: 8999, max: 15999 },
      { id: "10", label: "10 ad variations", min: 13999, max: 23999 },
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

/** "3,899 – 5,999 EGP", or one price when the range is a single amount. */
export const formatRange = (min: number, max: number) => {
  const f = (n: number) => n.toLocaleString("en-US");
  return min === max ? `${f(min)} EGP` : `${f(min)} – ${f(max)} EGP`;
};
