/**
 * Credit packs and the Priority add-on. Prices and credit amounts come from the
 * client brief. Pack names and the "recommended" flag are agency suggestions.
 * Amounts are in US cents to avoid floating-point money.
 */
export type CreditPack = {
  id: "take" | "scene" | "sequence" | "feature" | "studio";
  name: string;
  priceCents: number;
  credits: number;
  blurb: string;
  recommended?: boolean;
};

export const creditPacks: readonly CreditPack[] = [
  { id: "take", name: "Take", priceCents: 2000, credits: 250, blurb: "Try a style on one or two short clips." },
  { id: "scene", name: "Scene", priceCents: 4000, credits: 600, blurb: "A week of short-form posts with captions and pop-ups." },
  { id: "sequence", name: "Sequence", priceCents: 10000, credits: 1500, blurb: "A steady posting schedule, or one longer piece with full motion.", recommended: true },
  { id: "feature", name: "Feature", priceCents: 30000, credits: 5000, blurb: "Ongoing channels and campaigns that need motion every week." },
  { id: "studio", name: "Studio", priceCents: 80000, credits: 16000, blurb: "Teams and agencies running several brands through one account." },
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
