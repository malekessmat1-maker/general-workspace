import type { EpochMode } from "./planner.ts";

/**
 * Epoch features on top of the Epoch switch (planner.ts). Each one is off unless all of these hold:
 *
 *   1. Epoch is configured (EPOCH_API_URL + EPOCH_SERVICE_TOKEN) and answers its health check;
 *   2. the customer's Epoch mode (profiles.epoch_mode, else EPOCH_MODE) isn't "off";
 *   3. the feature is enabled: the customer's override (profiles.epoch_features, set on /admin/epoch) or, without one,
 *      EPOCH_FEATURES (comma separated; empty = none);
 *   4. what it needs is enabled too: `dub` needs `voice` and `languages`, `lipsync` needs `dub`;
 *   5. for the features Era charges credits for (`voice`, `dub`, `lipsync`): the prices are confirmed by the owner
 *      (pricing.ts, EPOCH_PRICES_CONFIRMED), or the customer is an admin.
 *
 * When a feature isn't available its UI doesn't render and its routes answer 404 without calling Epoch.
 */

export const EPOCH_FEATURES = [
  "voice", "dub", "lipsync", "languages", "export", "editing",
  // Motion (motion.ts, /motion): explainers from a prompt with their scene strip and chat edits; camera moves on
  // stills ("Animate a photo") and on clips; sketches drawn on; one-click effects. All off unless switched on.
  "explainer", "camera", "sketch", "vfx",
  // Coming soon: an entry point that says "coming soon" and does nothing else (Era's engine has no API for them yet).
  "sketch_footage", "ai_effects", "ai_characters",
] as const; // prettier-ignore
export type EpochFeature = (typeof EPOCH_FEATURES)[number];

/** What each feature needs besides itself. */
export const FEATURE_NEEDS: Readonly<Record<EpochFeature, readonly EpochFeature[]>> = {
  voice: [],
  dub: ["voice", "languages"],
  lipsync: ["dub", "voice", "languages"],
  languages: [],
  export: [],
  /** The style library, brand kit, music bed, caption placement and joined takes (editing.ts). */
  editing: [],
  explainer: [],
  camera: [],
  sketch: [],
  vfx: [],
  sketch_footage: [],
  ai_effects: [],
  ai_characters: [],
};

/** The Motion tools that work today (each has its own routes under /api/epoch/motion). */
export const MOTION_FEATURES = ["explainer", "camera", "sketch", "vfx"] as const satisfies readonly EpochFeature[];
export type MotionFeature = (typeof MOTION_FEATURES)[number];
/** Shown on /motion as "coming soon" when switched on; no route, no call to Era's engine. */
export const COMING_SOON_FEATURES = ["sketch_footage", "ai_effects", "ai_characters"] as const satisfies readonly EpochFeature[];
export type ComingSoonFeature = (typeof COMING_SOON_FEATURES)[number];

/** Features Era charges its customers credits for (pricing.ts). */
export const BILLED_FEATURES: readonly EpochFeature[] = ["voice", "dub", "lipsync"];

export function isFeature(v: unknown): v is EpochFeature {
  return typeof v === "string" && (EPOCH_FEATURES as readonly string[]).includes(v);
}

/** EPOCH_FEATURES, read leniently: separated by commas or spaces, any case; unknown names are ignored. */
export function parseFeatures(raw: string | undefined | null): EpochFeature[] {
  const out: EpochFeature[] = [];
  for (const part of (raw ?? "").split(/[\s,]+/)) {
    const v = part.trim().toLowerCase();
    if (isFeature(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

export type FeatureInputs = {
  configured: boolean;
  healthy: boolean;
  mode: EpochMode;
  /** EPOCH_FEATURES. */
  defaults: readonly EpochFeature[];
  /** profiles.epoch_features: null follows the default. */
  override: readonly EpochFeature[] | null;
  isAdmin: boolean;
  pricesConfirmed: boolean;
};

/** The features this customer can use right now, in EPOCH_FEATURES order. */
export function resolveFeatures(i: FeatureInputs): EpochFeature[] {
  if (!i.configured || !i.healthy || i.mode === "off") return [];
  const enabled = new Set((i.override ?? i.defaults).filter(isFeature));
  return EPOCH_FEATURES.filter(
    (f) =>
      enabled.has(f) &&
      FEATURE_NEEDS[f].every((n) => enabled.has(n)) &&
      (!BILLED_FEATURES.includes(f) || i.pricesConfirmed || i.isAdmin),
  );
}

export type FeatureLookup = {
  /** epochConfig(): null when EPOCH_API_URL / EPOCH_SERVICE_TOKEN aren't set. */
  config: { mode: EpochMode } | null;
  defaults: readonly EpochFeature[];
  pricesConfirmed: boolean;
  /** profiles.epoch_mode and profiles.epoch_features (server_epoch_user). */
  user: (userId: string) => Promise<{ mode: string | null; features: string[] | null } | null>;
  healthy: () => Promise<boolean>;
};

/**
 * The features one customer can use now. Without Epoch configured this returns [] before touching the database or
 * the network; with nothing enabled for the customer it doesn't ask Epoch's health either. Any error means [].
 */
export async function featuresForAccount(account: { id: string; isAdmin: boolean } | null, l: FeatureLookup): Promise<EpochFeature[]> {
  if (!l.config || !account) return [];
  try {
    const user = await l.user(account.id);
    const override = user?.features ? parseFeatures(user.features.join(",")) : null;
    if (!(override ?? l.defaults).length) return [];
    const m = user?.mode;
    const mode: EpochMode = m === "off" || m === "shadow" || m === "on" ? m : l.config.mode;
    if (mode === "off") return [];
    return resolveFeatures({ configured: true, healthy: await l.healthy(), mode, defaults: l.defaults, override, isAdmin: account.isAdmin, pricesConfirmed: l.pricesConfirmed });
  } catch {
    return [];
  }
}

/**
 * The features switched on for one customer (steps 1-5 above, without asking Epoch's health), and whether Epoch
 * answers. Motion pages use it to tell "not switched on" (nothing renders) from "switched on, but Era's engine is
 * down right now" (a clear message instead of a blank page). Any error means nothing is switched on.
 */
export async function featureAccessForAccount(
  account: { id: string; isAdmin: boolean } | null,
  l: FeatureLookup,
): Promise<{ enabled: EpochFeature[]; healthy: boolean }> {
  if (!l.config || !account) return { enabled: [], healthy: false };
  try {
    const user = await l.user(account.id);
    const override = user?.features ? parseFeatures(user.features.join(",")) : null;
    if (!(override ?? l.defaults).length) return { enabled: [], healthy: false };
    const m = user?.mode;
    const mode: EpochMode = m === "off" || m === "shadow" || m === "on" ? m : l.config.mode;
    if (mode === "off") return { enabled: [], healthy: false };
    const enabled = resolveFeatures({ configured: true, healthy: true, mode, defaults: l.defaults, override, isAdmin: account.isAdmin, pricesConfirmed: l.pricesConfirmed });
    if (!enabled.length) return { enabled, healthy: false };
    return { enabled, healthy: await l.healthy().catch(() => false) };
  } catch {
    return { enabled: [], healthy: false };
  }
}
