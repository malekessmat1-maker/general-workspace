// Single source of truth for POWER's packages. Prices are US dollars (USD) and are
// re-validated on the server for every order — never trust a client price.

export type PackageCategory = "long" | "short" | "trial" | "business";
export type PackageTier = "starter" | "growth" | "full";

export interface PowerPackage {
  id: string;
  category: PackageCategory;
  tier: PackageTier;
  name: string;
  price: number;
  videos: number;
  videoLabel: string;
  positioning: string;
  includes: string[];
  details: string[];
  bestFor: string;
  scripting: boolean;
  managedPosting: boolean;
  featured?: boolean;
}

export const PACKAGES: PowerPackage[] = [
  {
    id: "long-starter",
    category: "long",
    tier: "starter",
    name: "Starter",
    price: 149.99,
    videos: 4,
    videoLabel: "4 long-form videos",
    positioning: "Professional editing without the complexity.",
    includes: [
      "Complete professional video editing",
      "Clean pacing and polished storytelling",
      "Color grading and audio cleanup",
      "Captions in the style you pick",
      "Graphics and motion elements as needed",
      "Delivery optimized for your platform",
      "Up to 3 revisions per video",
    ],
    details: [
      "You supply the footage — we shape it into a finished, publish-ready video.",
      "Ideal for YouTube videos, podcasts, interviews and educational content.",
      "Scripting is not included in Starter.",
    ],
    bestFor: "Creators who provide their own footage and want professional editing.",
    scripting: false,
    managedPosting: false,
  },
  {
    id: "long-growth",
    category: "long",
    tier: "growth",
    name: "Growth",
    price: 279.99,
    videos: 8,
    videoLabel: "8 long-form videos",
    positioning: "Editing plus support to grow a stronger content operation.",
    includes: [
      "Everything in Starter",
      "Expanded content strategy and marketing support",
      "Content ideas",
      "Scripts for customers who need to record new content",
      "More extensive growth-oriented editing support",
      "Guidance on improving content performance",
      "Unlimited revisions on every video",
    ],
    details: [
      "Have footage? We edit it. Need ideas first? We plan and script before you record.",
      "Strategy support focuses on topics, structure and what to make next.",
    ],
    bestFor: "Creators and brands building a consistent content operation.",
    scripting: true,
    managedPosting: false,
  },
  {
    id: "long-full",
    category: "long",
    tier: "full",
    name: "Full Power",
    price: 399.99,
    videos: 12,
    videoLabel: "12 long-form videos",
    positioning: "Our flagship creative production package.",
    includes: [
      "Everything in Growth",
      "Advanced Blender motion graphics and 3D animation",
      "No preset numerical cap on Blender elements within the agreed creative scope",
      "Deeper marketing and content strategy",
      "Premium creative direction",
      "Extensive hook testing — up to 30 hook variations where applicable",
      "Priority-level creative execution",
      "Unlimited revisions on every video",
    ],
    details: [
      "Blender work is scoped together at kickoff so every 3D element serves the story.",
      "Hook variations are produced where the format and footage allow it.",
    ],
    bestFor: "Brands that want their content to look unmistakably premium.",
    scripting: true,
    managedPosting: false,
    featured: true,
  },
  {
    id: "short-starter",
    category: "short",
    tier: "starter",
    name: "Starter",
    price: 149.99,
    videos: 15,
    videoLabel: "15 short-form videos",
    positioning: "Professional short-form editing and repurposing.",
    includes: [
      "Professional short-form editing",
      "Repurposing of the content you supply",
      "Captions and motion graphics in the style you pick",
      "Color grading",
      "Vertical delivery for Reels, TikTok and YouTube Shorts",
      "Up to 3 revisions per video",
    ],
    details: ["You supply the content. Posting is not included in Starter."],
    bestFor: "Clients supplying content who need consistent short-form output.",
    scripting: false,
    managedPosting: false,
  },
  {
    id: "short-growth",
    category: "short",
    tier: "growth",
    name: "Growth",
    price: 239.99,
    videos: 30,
    videoLabel: "30 short-form videos",
    positioning: "More output with stronger content packaging.",
    includes: [
      "Everything in Starter",
      "Expanded short-form output",
      "Stronger content packaging",
      "Performance-focused editing",
      "Scripts for customers who need to record new content",
      "Unlimited revisions on every video",
    ],
    details: ["Posting is not included in Growth — you publish the delivered files."],
    bestFor: "Creators scaling short-form volume across platforms.",
    scripting: true,
    managedPosting: false,
  },
  {
    id: "short-full",
    category: "short",
    tier: "full",
    name: "Full Power",
    price: 399.99,
    videos: 60,
    videoLabel: "60 short-form videos",
    positioning: "Our highest-volume short-form package.",
    includes: [
      "Professional short-form editing",
      "Captions, motion graphics and color grading in the style you pick",
      "More extensive short-form marketing support",
      "Social account creation where required",
      "Posting and scheduling",
      "Automation of eligible publishing workflows",
      "Content distribution support",
      "Scripts for customers who need to record new content",
      "Unlimited revisions on every video",
    ],
    details: [
      "The only short-form package with managed posting.",
      "Account creation and posting happen with your authorization on your accounts.",
    ],
    bestFor: "Brands that want short-form handled end to end.",
    scripting: true,
    managedPosting: true,
    featured: true,
  },
];

/** "Try us out" orders: single services priced per order from lib/trial.ts (amount lives on the order). */
export const TRIAL_PACKAGE: PowerPackage = {
  id: "trial",
  category: "trial",
  tier: "starter",
  name: "single services",
  price: 0,
  videos: 0,
  videoLabel: "Single services",
  positioning: "Try POWER with single videos, graphics or a strategy call.",
  includes: [],
  details: [],
  bestFor: "Trying POWER before committing to a package.",
  scripting: false,
  managedPosting: false,
};

/** "For businesses" orders: services from lib/business.ts at their starting price (amount lives on the order). */
export const BUSINESS_PACKAGE: PowerPackage = {
  id: "business",
  category: "business",
  tier: "starter",
  name: "services",
  price: 0,
  videos: 0,
  videoLabel: "Business services",
  positioning: "Launch videos, motion graphics, logos, websites and more for businesses.",
  includes: [],
  details: [],
  bestFor: "Businesses ordering specific creative services.",
  scripting: false,
  managedPosting: false,
};

export const getPackage = (id: string | null | undefined) =>
  id === "trial" ? TRIAL_PACKAGE : id === "business" ? BUSINESS_PACKAGE : PACKAGES.find((p) => p.id === id) ?? null;

const priceNumber = (n: number) => {
  const digits = Number.isInteger(n) ? 0 : 2;
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
};

/** "$499.99" */
export const formatPrice = (n: number) => (n < 0 ? `−$${priceNumber(-n)}` : `$${priceNumber(n)}`);

/** Currency of every price on the site and every new order. */
export const CURRENCY: string = "USD";

/** An order's amount in its own currency (orders from before the switch to USD were in EGP). */
export const formatMoney = (n: number, currency?: string | null) => (currency && currency !== "USD" ? `${currency} ${priceNumber(n)}` : formatPrice(n));

/** "499.99" — for places that print the currency label separately. */
export const formatPriceNumber = priceNumber;

export const categoryLabel = (c: PackageCategory) => (c === "long" ? "Long-form" : c === "short" ? "Short-form" : c === "business" ? "Business" : "Try POWER");

export const PRODUCTION_STAGES = [
  "upload_received",
  "queued",
  "analyzing",
  "in_production",
  "quality_review",
  "revision_requested",
  "approved",
  "delivered",
] as const;
export type ProductionStage = (typeof PRODUCTION_STAGES)[number];

export const STAGE_LABEL: Record<ProductionStage, string> = {
  upload_received: "Upload received",
  queued: "Queued",
  analyzing: "Analyzing",
  in_production: "In production",
  quality_review: "Quality review",
  revision_requested: "Revision requested",
  approved: "Approved",
  delivered: "Delivered",
};

/* ------------------------------------------------------------------ */
/* BOOSTER: what each package delivers (drives progress nodes and the */
/* style test). Edit this one table to change what a tier includes.   */
/* ------------------------------------------------------------------ */

export const FEATURES = {
  captions: { label: "Captions", color: "#16a34a" },
  color_grading: { label: "Color grading", color: "#E31737" },
  motion_graphics: { label: "Motion graphics", color: "#f97316" },
  animations: { label: "Animations", color: "#0ea5e9" },
  scripts: { label: "Scripts", color: "#8b5cf6" },
  hooks: { label: "Hooks", color: "#d4a20b" },
  posting: { label: "Posting", color: "#0d9488" },
} as const;
export type FeatureKey = keyof typeof FEATURES;
export const FEATURE_KEYS = Object.keys(FEATURES) as FeatureKey[];

const BASE: FeatureKey[] = ["captions", "color_grading", "motion_graphics"];

export const PACKAGE_FEATURES: Record<string, FeatureKey[]> = {
  "long-starter": [...BASE],
  "long-growth": [...BASE, "scripts"],
  "long-full": [...BASE, "animations", "scripts", "hooks"],
  "short-starter": [...BASE],
  "short-growth": [...BASE, "scripts"],
  "short-full": [...BASE, "scripts", "posting"],
  trial: [...BASE],
  business: [...BASE],
};

/** Features included in a package. Unknown packages get nothing extra — never more than they paid for. */
export const featuresFor = (packageId: string | null | undefined): FeatureKey[] =>
  (packageId && PACKAGE_FEATURES[packageId]) || [];

export const includesFeature = (packageId: string | null | undefined, f: FeatureKey) => featuresFor(packageId).includes(f);
