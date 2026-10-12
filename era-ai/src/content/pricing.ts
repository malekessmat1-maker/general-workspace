/**
 * Credit packs and the Priority add-on. Prices and credit amounts come from the
 * client brief. Pack names and the "recommended" flag are agency suggestions;
 * the entry pack is presented as "Starter" (its id stays `take`, so existing
 * orders and checkout links are unchanged). Amounts are in US cents.
 *
 * Packs are one-time purchases. Monthly plans (monthly credits, monthly export
 * allowances) are NOT offered: those numbers have not been approved, so nothing
 * here invents them — see `pendingPricingDecisions` and HANDOVER.md.
 */
export type Resolution = "1080p" | "4k";

export type CreditPack = {
  id: "take" | "scene" | "sequence" | "feature" | "studio";
  name: string;
  priceCents: number;
  credits: number;
  blurb: string;
  recommended?: boolean;
  /** Highest export resolution this pack unlocks (approved: Starter 1080p, higher packs 4K). */
  maxResolution: Resolution;
};

export const creditPacks: readonly CreditPack[] = [
  { id: "take", name: "Starter", priceCents: 2000, credits: 250, blurb: "Try a style on one or two short clips.", maxResolution: "1080p" },
  { id: "scene", name: "Scene", priceCents: 4000, credits: 600, blurb: "A week of short-form posts with captions and pop-ups.", maxResolution: "4k" },
  { id: "sequence", name: "Sequence", priceCents: 10000, credits: 1500, blurb: "A steady posting schedule, or one longer piece with full motion.", recommended: true, maxResolution: "4k" },
  { id: "feature", name: "Feature", priceCents: 30000, credits: 5000, blurb: "Ongoing channels and campaigns that need motion every week.", maxResolution: "4k" },
  { id: "studio", name: "Studio", priceCents: 80000, credits: 16000, blurb: "Teams and agencies running several brands through one account.", maxResolution: "4k" },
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
} as const;

/** Free accounts (signup credits only) export at this resolution. */
export const FREE_MAX_RESOLUTION: Resolution = "1080p";

export const resolutionLabel: Record<Resolution, string> = { "1080p": "1080p HD", "4k": "4K UHD" };

/** Highest resolution unlocked by a set of purchased product ids. */
export function maxResolutionFor(productIds: readonly string[], unlimited = false): Resolution {
  if (unlimited) return "4k";
  return creditPacks.some((p) => p.maxResolution === "4k" && productIds.includes(p.id)) ? "4k" : FREE_MAX_RESOLUTION;
}

/** What every pack includes today (true of the product as built). */
export const includedInEveryPack = [
  "Every output: motion graphics, AI Director edits, single graphics and straight cuts",
  "The full template library, every caption style and animation, every look",
  "Credits that don’t expire while your account is open",
  "Email support",
] as const;

/**
 * Business decisions the pricing page needs but that have not been approved.
 * Shown to the team in HANDOVER.md — never rendered to customers as numbers.
 */
export const pendingPricingDecisions = [
  "Monthly plans: whether to sell monthly subscriptions at all, and at what price per tier.",
  "Monthly credit allowance per tier, and whether unused credits roll over.",
  "Monthly export allowance per tier (no export cap exists in the product today).",
  "Support levels per tier (today every customer gets the same email support).",
  "Credit rate when several motion types are combined in one edit (today: the most involved type's rate).",
  "Whether free accounts (signup credits only) keep 1080p or get a lower cap.",
] as const;
