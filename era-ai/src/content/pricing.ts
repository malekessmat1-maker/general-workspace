/**
 * Credit packs (bought on auto-refill: the same pack again when credits run out) and the Priority add-on. Prices and credit amounts come from the
 * client brief. Pack names and the "recommended" flag are agency suggestions.
 * Amounts are in US cents to avoid floating-point money.
 */
export type CreditPack = {
  id: "take" | "scene" | "sequence" | "feature" | "studio";
  name: string;
  priceCents: number;
  credits: number;
  blurb: string;
  /** What the pack includes, shown under the credit amount. */
  features: readonly string[];
  recommended?: boolean;
};

const CLAUDE = "Make videos from Claude and other AI apps";
const DEV_API = "Developer API and API keys for your own code";
const BYOK = "Bring your own API keys and those generations cost no credits";
const tierFeatures = {
  one: ["30 export minutes per refill", "1080p exports", "Discord support", "All templates included", CLAUDE],
  two: ["50 export minutes per refill", "Up to 4K infographic exports", "Discord support", "All templates included", "Access to more premium video models", CLAUDE],
  three: ["100 export minutes per refill", "Up to 4K video and infographic exports", "Priority support", "All templates included", "Access to all premium video models", CLAUDE, DEV_API, BYOK],
  four: ["Unlimited video exports", "Up to 4K video and infographic exports", "Priority support", "All templates included", "Access to ALL premium video models", CLAUDE, DEV_API, BYOK],
} as const;

export const creditPacks: readonly CreditPack[] = [
  { id: "take", name: "Take", priceCents: 2000, credits: 250, blurb: "Try a style on one or two short clips.", features: tierFeatures.one },
  { id: "scene", name: "Scene", priceCents: 4000, credits: 600, blurb: "A week of short-form posts with captions and pop-ups.", features: tierFeatures.two },
  { id: "sequence", name: "Sequence", priceCents: 10000, credits: 1500, blurb: "A steady posting schedule, or one longer piece with full motion.", features: tierFeatures.three, recommended: true },
  { id: "feature", name: "Feature", priceCents: 30000, credits: 5000, blurb: "Ongoing channels and campaigns that need motion every week.", features: tierFeatures.four },
  { id: "studio", name: "Studio", priceCents: 80000, credits: 16000, blurb: "Teams and agencies running several brands through one account.", features: tierFeatures.four },
] as const;

export const priority = {
  id: "priority" as const,
  name: "Priority",
  priceCents: 499,
  billing: "one-time, lifetime",
  pitch: "Your jobs connect to our render servers first.",
  detail:
    "Priority accounts skip the shared queue for processing, rendering and export — which typically cuts the wait to around half of a standard job. Pay once, keep it for good.",
};

/** One-time unlock for API keys, the MCP server and connected apps. */
export const apiAccess = {
  id: "api_access" as const,
  name: "API access",
  priceCents: 4900,
  billing: "one-time, lifetime",
  detail: "Use Era from Claude, ChatGPT, Cursor and your own code: API keys, the MCP server and connected apps, for good.",
};

/** Packs that include API access at no extra cost. */
export const API_INCLUDED_PACKS: readonly CreditPack["id"][] = ["sequence", "feature", "studio"];

export type ProductId = CreditPack["id"] | typeof priority.id | typeof apiAccess.id;

/** Rough number of videos a pack covers: about 3–6 per 100 credits. */
export function videosPerPack(credits: number): [number, number] {
  return [Math.floor(credits * 0.03), Math.floor(credits * 0.06)];
}

export const BASE_CENTS_PER_CREDIT = creditPacks[0].priceCents / creditPacks[0].credits;

export function formatUsd(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(dollars) ? 0 : 2,
  }).format(dollars);
}

/** Percentage saved per credit versus the entry pack, rounded down. */
export function savingsPercent(pack: CreditPack): number {
  const perCredit = pack.priceCents / pack.credits;
  return Math.floor((1 - perCredit / BASE_CENTS_PER_CREDIT) * 100);
}

/** Price of 100 credits in this pack, e.g. "$6.67". */
export function per100(pack: CreditPack): string {
  return formatUsd(Math.round((pack.priceCents / pack.credits) * 100));
}

export function findProduct(id: string) {
  if (id === priority.id) return { id: priority.id, name: `${priority.name} (lifetime)`, priceCents: priority.priceCents };
  if (id === apiAccess.id) return { id: apiAccess.id, name: `${apiAccess.name} (lifetime)`, priceCents: apiAccess.priceCents };
  const pack = creditPacks.find((p) => p.id === id);
  return pack ? { id: pack.id, name: `${pack.name} — ${pack.credits.toLocaleString("en-US")} credits`, priceCents: pack.priceCents } : null;
}

/**
 * CLIENT-APPROVAL: credit rates per finished minute of video. These are
 * working assumptions used for on-site estimates only.
 */
export const creditRates = {
  captions: 20,
  type1: 30,
  type3: 60,
  type2: 120,
  /** Retention editing (pacing, punch-ins, cutaways, text pops, sound design), on top of captions. */
  retention: 60,
} as const;
