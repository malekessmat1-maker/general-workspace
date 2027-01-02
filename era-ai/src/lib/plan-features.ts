import { plans, type PlanId } from "../content/plans.ts";

/**
 * Plan gating (owner-approved pricing, 2026-11): a bigger plan includes everything a smaller one does, plus more.
 * This file is the single list of which plan first includes a feature; the server checks it before starting the
 * feature (lib/plan-access.ts), and the pricing card is written to match (content/pricing.ts).
 *
 * Admins and unlimited accounts are never gated. An account with no plan (credits added by hand) gets Take's features.
 */
export const PLAN_ORDER: readonly PlanId[] = ["take", "scene", "sequence", "feature", "studio"];

export type PlanFeature =
  /** Clone your own voice and make voiceovers in it (Epoch `voice`, speech). */
  | "voice"
  /** Dub a video into another language in your own voice (Epoch `dub`). */
  | "dub"
  /** AI-generated shots and prompt-to-video films (/api/generate-image, /api/generate-short-film). */
  | "ai_shots"
  /** The top tier of premium AI video shots ("Ultra", with sound: /api/premium/shots). Premium shots need `ai_shots`. */
  | "ai_shots_top"
  /** Make videos by chatting with an AI assistant: the MCP server and connected apps (OAuth). */
  | "assistant"
  /** 4K exports. COMING: Era renders at 1080p today, so nothing exports 4K yet; the gate is here for when it does. */
  | "4k"
  /** The editable project: the edit as a Premiere / Resolve / Final Cut timeline with its media (/api/editor/project). Same plan as 4K. */
  | "project_export"
  /** Lip sync on top of a dub (Epoch `lipsync`). */
  | "lipsync"
  /** The developer REST API (/api/v1) and creating API keys for your own code. */
  | "api";

export const FEATURE_MIN_PLAN: Readonly<Record<PlanFeature, PlanId>> = {
  voice: "scene",
  dub: "sequence",
  ai_shots: "sequence",
  ai_shots_top: "feature",
  assistant: "sequence",
  "4k": "sequence",
  project_export: "sequence",
  lipsync: "feature",
  api: "feature",
};

/** What the upgrade message calls each feature. */
export const FEATURE_LABEL: Readonly<Record<PlanFeature, string>> = {
  voice: "Voice cloning and voiceovers",
  dub: "Dubbing",
  ai_shots: "AI-generated shots and films",
  ai_shots_top: "Top-quality AI shots",
  assistant: "Making videos from your AI assistant",
  "4k": "4K exports",
  project_export: "Editable project exports (Premiere Pro, DaVinci Resolve, Final Cut Pro)",
  lipsync: "Lip sync",
  api: "The developer API and API keys",
};

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && (PLAN_ORDER as readonly string[]).includes(v);
}

export function planRank(plan: string | null | undefined): number {
  return isPlanId(plan) ? PLAN_ORDER.indexOf(plan) : 0;
}

/** Whether a plan includes a feature. `unlimited` (admins, unlimited accounts) always does. */
export function planAllows(plan: string | null | undefined, feature: PlanFeature, opts: { unlimited?: boolean } = {}): boolean {
  if (opts.unlimited) return true;
  return planRank(plan) >= PLAN_ORDER.indexOf(FEATURE_MIN_PLAN[feature]);
}

const PLURAL: ReadonlySet<PlanFeature> = new Set(["voice", "ai_shots", "ai_shots_top", "4k", "project_export", "api"]);

const planName = (id: PlanId) => plans.find((p) => p.id === id)?.name ?? id;

/** "Dubbing is included with Sequence and above." */
export function includedWith(feature: PlanFeature): string {
  const min = FEATURE_MIN_PLAN[feature];
  const and = min === "studio" ? "" : " and above";
  return `${FEATURE_LABEL[feature]} ${PLURAL.has(feature) ? "are" : "is"} included with ${planName(min)}${and}.`;
}

/** "Dubbing is included with Sequence and above. Upgrade your plan at /pricing to use it." */
export function upgradeMessage(feature: PlanFeature): string {
  return `${includedWith(feature)} Upgrade your plan at /pricing to use it.`;
}

/** The JSON code every gated refusal carries, so the UI can show an upgrade link. */
export const UPGRADE_CODE = "plan_upgrade_required";
