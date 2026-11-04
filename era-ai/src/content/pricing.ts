import { CREDIT_TENTHS, DAILY_EXPORT_LIMITS, FREE_REVISIONS_PER_EXPORT, displayCredits, displayCreditsFromStored } from "../lib/claude/credits.ts";
import { EPOCH_TENTHS_PER_MINUTE } from "../lib/epoch/pricing.ts";
import { SHOT_TIERS, shotDisplayCredits } from "../lib/premium/tiers.ts";

/**
 * The five monthly plans as the pricing card shows them (owner-approved pricing, 2026-11). Prices and STORED credits
 * (`credits`, whole credits) must match content/plans.ts and are unchanged; the card shows DISPLAY credits, 40× the
 * stored number (lib/claude/credits.ts: displayCreditsFromStored), so the same money buys the same output.
 *
 *   Take $20 → 400 · Scene $40 → 960 · Sequence $100 → 2,560 · Feature $300 → 8,000 · Studio $800 → 21,600
 *
 * A line marked `soon` is on the approved card but not built yet: the card says "Coming soon" next to it, and nothing
 * pretends it works. Which plan first includes a feature that IS built is enforced on the server (lib/plan-features.ts).
 * Amounts are in US cents to avoid floating-point money.
 */
export type PlanLine = {
  text: string;
  /** Not built yet: true shows "Coming soon"; a string is shown instead (e.g. "4K coming soon"). */
  soon?: true | string;
};

export type CreditPack = {
  id: "take" | "scene" | "sequence" | "feature" | "studio";
  name: string;
  priceCents: number;
  /** STORED whole credits per month (content/plans.ts). Show displayPlanCredits(pack). */
  credits: number;
  /** "save 16%": the per-credit saving versus Take, as approved (savingsPercent is within a point of it). */
  savePercent: number;
  blurb: string;
  /** "Everything in Take, plus": the plan below this one, or null for Take. */
  plus: string | null;
  /** What the plan adds, shown under the credit amount. */
  features: readonly PlanLine[];
  recommended?: boolean;
};

/** "Up to 10 exports a day": the plan's daily limit (exports on your own AI key don't count). */
const perDay = (id: CreditPack["id"]): PlanLine => ({ text: `Up to ${DAILY_EXPORT_LIMITS[id]} exports a day` });

export const creditPacks: readonly CreditPack[] = [
  {
    id: "take", name: "Take", priceCents: 2000, credits: 10, savePercent: 0, plus: null,
    blurb: "Try Era on a handful of short clips.",
    features: [
      perDay("take"),
      { text: "1080p exports" },
      { text: "AI auto-edit: cuts, filler words removed, framing" },
      { text: "Word-by-word captions and pop-up styles" },
      { text: "Starter templates" },
      { text: "Discord support" },
    ],
  },
  {
    id: "scene", name: "Scene", priceCents: 4000, credits: 24, savePercent: 16, plus: "Take",
    blurb: "A week of short-form posts with motion.",
    features: [
      perDay("scene"),
      { text: "Full motion and hybrid styles" },
      { text: "All templates, motion graphics and colour looks" },
      { text: "Brand kit (logo, colours, fonts)", soon: true },
      { text: "Clone your own voice and make voiceovers" },
    ],
  },
  {
    id: "sequence", name: "Sequence", priceCents: 10000, credits: 64, savePercent: 21, plus: "Scene", recommended: true,
    blurb: "A steady posting schedule, in more than one language.",
    features: [
      perDay("sequence"),
      { text: "1080p + 4K exports", soon: "4K coming soon" },
      { text: "Dub videos into 20+ languages in your own voice" },
      { text: "AI-generated shots and prompt-to-video films" },
      { text: "Make videos by chatting with your AI assistant (MCP and connected apps)" },
      { text: "Priority support" },
    ],
  },
  {
    id: "feature", name: "Feature", priceCents: 30000, credits: 200, savePercent: 25, plus: "Sequence",
    blurb: "Channels and campaigns that need motion every week.",
    features: [
      perDay("feature"),
      { text: "Lip sync" },
      { text: "Ultra AI video shots: 1080p, with sound", soon: true },
      { text: "Priority GPU queue", soon: true },
      { text: "Developer API and API keys" },
      { text: "2 team seats", soon: true },
    ],
  },
  {
    id: "studio", name: "Studio", priceCents: 80000, credits: 540, savePercent: 26, plus: "Feature",
    blurb: "Teams and agencies running several brands.",
    features: [
      perDay("studio"),
      { text: "5 team seats (+$25 per extra seat)", soon: true },
      { text: "Unlimited brand kits", soon: true },
      { text: "Custom style model trained on your brand’s footage", soon: true },
      { text: "Unused credits roll over 1 month", soon: true },
      { text: "Dedicated account manager", soon: true },
    ],
  },
] as const;

/** Display credits a month on a plan: 400, 960, 2,560, 8,000, 21,600. */
export const displayPlanCredits = (pack: Pick<CreditPack, "credits">) => displayCreditsFromStored(pack.credits);

/**
 * Premium AI video shots (lib/premium/tiers.ts, the numbers the server charges): Premium 24 credits a second (5 s = 120),
 * Ultra with sound 40 a second (8 s = 320). Built, but switched on per environment (PREMIUM_VIDEO_ENABLED) and admins
 * only until launch, so the card still says "Coming soon".
 */
export const AI_SHOT_DISPLAY_CREDITS = shotDisplayCredits("premium", 5);
export const AI_SHOT_TOP_DISPLAY_CREDITS = shotDisplayCredits("ultra", 8);

/** Extra credits (a one-off top-up): approved at 400 for $25. Not on sale yet: checkout has no one-off credit product. */
export const topUp = { displayCredits: 400, priceCents: 2500, available: false } as const;

/** "What things cost", in display credits, from the same constants the server charges with. */
export const costRows: readonly { label: string; value: string; soon?: boolean }[] = [
  { label: "Edit + export", value: `${displayCredits(CREDIT_TENTHS.export)} credits (Lite or Medium) · ${displayCredits(CREDIT_TENTHS.opusExport)} (High)` },
  { label: "Changes to an edit", value: `First ${FREE_REVISIONS_PER_EXPORT} free, then ${displayCredits(CREDIT_TENTHS.revision)} credits each` },
  { label: "Voiceover in your voice", value: `${displayCredits(EPOCH_TENTHS_PER_MINUTE.speech)} credits a minute` },
  { label: "Dub into another language", value: `${displayCredits(EPOCH_TENTHS_PER_MINUTE.dub)} credits a minute` },
  { label: "Lip sync", value: `+${displayCredits(EPOCH_TENTHS_PER_MINUTE.lipsync)} credits a minute` },
  { label: "Premium AI video shot", value: `${SHOT_TIERS.premium.displayPerSecond} credits a second (5 seconds = ${AI_SHOT_DISPLAY_CREDITS})`, soon: true },
  { label: "Ultra AI video shot, with sound", value: `${SHOT_TIERS.ultra.displayPerSecond} credits a second (8 seconds = ${AI_SHOT_TOP_DISPLAY_CREDITS})`, soon: true },
  { label: "Clone your voice", value: "Free" },
  { label: "Extra credits", value: `${topUp.displayCredits} for $${topUp.priceCents / 100}`, soon: !topUp.available },
];

/** "Good to know" under the card. There is no yearly plan, so nothing here mentions one. */
export const goodToKnow: readonly string[] = [
  "A job that fails is refunded in full.",
  "Monthly credits reset when your plan renews. Studio’s one-month rollover of unused credits is coming soon.",
  "Billed monthly. Cancel any time from Settings; your plan stays active until the end of the month you’ve paid for.",
  "Upgrade whenever you need more: you get the difference in credits as soon as it’s paid.",
];

export const priority = {
  id: "priority" as const,
  name: "Priority",
  priceCents: 499,
  billing: "one-time, lifetime",
  pitch: "Your jobs connect to our render servers first.",
  detail:
    "Priority accounts skip the shared queue for processing, rendering and export — which typically cuts the wait to around half of a standard job. Pay once, keep it for good.",
};

/**
 * LEGACY one-time unlock for API keys, the MCP server and connected apps. It is not on the approved pricing card and
 * is no longer offered; it stays so past receipts read correctly (accounts that bought it keep their access).
 */
export const apiAccess = {
  id: "api_access" as const,
  name: "API access",
  priceCents: 4900,
  billing: "one-time, lifetime",
  detail: "Use Era from AI assistants such as ChatGPT or Cursor, and from your own code: API keys, the MCP server and connected apps, for good.",
};


export type ProductId = CreditPack["id"] | typeof priority.id | typeof apiAccess.id;

/** Videos a month on a plan (stored credits in): each costs 40 display credits, or 60 for hybrid and full motion. */
export { videosPerMonth as videosPerPack } from "./plans.ts";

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
  return Math.floor((1 - perCredit / BASE_CENTS_PER_CREDIT) * 100 + 1e-9); // 1e-9: 19.999… is 20
}

export function findProduct(id: string) {
  if (id === priority.id) return { id: priority.id, name: `${priority.name} (lifetime)`, priceCents: priority.priceCents };
  if (id === apiAccess.id) return { id: apiAccess.id, name: `${apiAccess.name} (lifetime)`, priceCents: apiAccess.priceCents };
  const pack = creditPacks.find((p) => p.id === id);
  return pack ? { id: pack.id, name: `${pack.name} — ${displayPlanCredits(pack).toLocaleString("en-US")} credits`, priceCents: pack.priceCents } : null;
}
