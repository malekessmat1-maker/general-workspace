/**
 * The three Claude models Era uses, and which one a job runs on (cost-first):
 *   full_motion / hybrid longer than 30 s  → Opus (creative direction for long motion-heavy edits)
 *   captions, cuts, reframes               → Haiku (fast and cheap)
 *   everything else (incl. short motion)   → Sonnet
 * Revisions never run on Opus: one that doesn't touch motion (captions, timing, text, cuts) runs on
 * Haiku, one that changes motion on Sonnet. Reference-video analysis runs on Sonnet (it reads frames).
 * Without a known duration, motion work runs on Sonnet.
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

/** What a request focuses on, when it is narrower than its motion style. */
export const JOB_FOCUSES = ["captions", "cuts", "reframe"] as const;
export type JobFocus = (typeof JOB_FOCUSES)[number];

/** Motion work longer than this runs on Opus. */
export const OPUS_MIN_SECONDS = 30;

export type RouteInput = {
  kind: JobKind;
  type: JobType;
  /** Length of the source or the requested video, in seconds, when known. */
  durationSeconds?: number | null;
  focus?: JobFocus | null;
  /** Revisions: whether the change touches motion (graphics, animation, transitions, zooms). */
  touchesMotion?: boolean;
};

const MOTION_WORDS = /\b(motion|animat\w*|graphic\w*|transition\w*|zoom\w*|b-?roll|cutaway\w*|overlay\w*|kinetic|lower[- ]third\w*|callout\w*|effect\w*|shape\w*|icon\w*|logo\w*|sticker\w*|emoji|stat\w*|infographic\w*|3d|parallax|camera|pan|whip|glitch|particles?)\b/i;

/** Whether a revision request asks to change motion, rather than captions, text, timing or cuts. */
export function revisionTouchesMotion(kind: JobKind, prompt: string): boolean {
  if (kind === "caption_only") return false;
  return MOTION_WORDS.test(prompt);
}

export function routeModel(r: RouteInput): ClaudeModel {
  if (r.type === "analysis") return SONNET;
  if (r.type === "revision") return r.touchesMotion ? SONNET : HAIKU;
  if (r.kind === "caption_only" || r.focus) return HAIKU;
  if ((r.kind === "full_motion" || r.kind === "hybrid") && (r.durationSeconds ?? 0) > OPUS_MIN_SECONDS) return OPUS;
  return SONNET;
}

/** Output budget per call; it is also what bounds a call's worst-case cost. */
export function maxTokensFor(model: ClaudeModel, type: JobType): number {
  if (type !== "export") return 4_000;
  return model === OPUS ? 16_000 : model === SONNET ? 8_000 : 4_000;
}

/** Opus and Haiku 5.5 default to medium effort, Sonnet 5.5 to high: set it per step instead. */
export function effortFor(model: ClaudeModel, type: JobType): "low" | "medium" | "high" {
  if (model === HAIKU) return "low";
  if (model === OPUS) return "high";
  return type === "export" ? "medium" : "low";
}
