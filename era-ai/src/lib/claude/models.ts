/**
 * The three Claude models Era uses, and which one a job runs on.
 *   caption_only            → Haiku (fast, cheap: caption lines, timing, clean-up)
 *   full_motion / hybrid    → Opus (creative direction for motion-heavy edits)
 *   anything else           → Sonnet
 * Revisions never run on Opus: a caption-only revision stays on Haiku, every other one runs on Sonnet.
 * Reference-video analysis always runs on Sonnet (it reads frames; it doesn't direct the edit).
 */

export const HAIKU = "claude-haiku-5-5";
export const SONNET = "claude-sonnet-5-5";
export const OPUS = "claude-opus-5-5";
export const CLAUDE_MODELS = [HAIKU, SONNET, OPUS] as const;
export type ClaudeModel = (typeof CLAUDE_MODELS)[number];

export const JOB_KINDS = ["caption_only", "full_motion", "hybrid", "other"] as const;
export type JobKind = (typeof JOB_KINDS)[number];
export const JOB_TYPES = ["export", "revision", "analysis"] as const;
export type JobType = (typeof JOB_TYPES)[number];
export const EFFORT_TIERS = ["lite", "medium", "high"] as const;
export type EffortTier = (typeof EFFORT_TIERS)[number];

export function routeModel(kind: JobKind, type: JobType, effort?: EffortTier): ClaudeModel {
  if (type === "analysis") return SONNET;
  if (type === "revision") {
    if (effort === "lite") return HAIKU;
    if (effort === "medium" || effort === "high") return SONNET;
    return kind === "caption_only" ? HAIKU : SONNET;
  }
  if (effort === "lite") return HAIKU;
  if (effort === "medium") return SONNET;
  if (effort === "high") return OPUS;
  if (kind === "caption_only") return HAIKU;
  if (kind === "full_motion" || kind === "hybrid") return OPUS;
  return SONNET;
}

export function effortCostCredits(effort: EffortTier): number {
  return effort === "high" ? 1.5 : 1;
}

/** Output budget per call; it is also what bounds a call's worst-case cost. */
export function maxTokensFor(model: ClaudeModel, type: JobType): number {
  if (type === "analysis") return 4_000;
  // A revision rewrites the whole plan, so it needs the same room as an export (a 4k cap cut long plans off).
  return model === HAIKU ? 8_000 : 16_000;
}

/** Opus and Haiku 5.5 default to medium effort, Sonnet 5.5 to high: set it per step instead. */
export function effortFor(model: ClaudeModel, type: JobType): "low" | "medium" | "high" {
  if (model === HAIKU) return "low";
  if (model === OPUS) return "high";
  return type === "export" ? "medium" : "low";
}
