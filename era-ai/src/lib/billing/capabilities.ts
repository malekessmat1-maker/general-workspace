/**
 * Which billable provider operations Era may start on its own.
 *
 * Era only sends a billable request when it can reserve enough of the customer's
 * allowance to cover an ENFORCEABLE maximum cost for that exact operation:
 *   provider_cap    the provider enforces a limit Era passes with the request, or
 *   guaranteed_max  the provider documents a guaranteed maximum for the operation.
 * An estimate, a quote, an average or a safety margin is not a maximum. Without one
 * the operation is refused before anything is sent, and stays refused until the
 * provider documents a cap (see docs/billing/motionvid-capabilities.md).
 */

export type BillableOperation = "generate" | "revise" | "render";

export type CostControl =
  | { kind: "provider_cap"; source: string }
  | { kind: "guaranteed_max"; source: string }
  /**
   * Capped risk, accepted by the owner for a provider without a maximum (Motionvid):
   * the provider's own estimate plus `marginPercent` is set aside, the customer is
   * charged the real cost but never more than that, anything above it is Era's cost
   * (an overrun: flagged, and new jobs pause), and all customers together can't
   * commit more than `dailyLimit` provider credits per UTC day. Used ONLY by the
   * billing engine (orchestrator), never by the old fixed-price video service.
   */
  | { kind: "estimate_margin"; source: string; marginPercent: number; dailyLimit: number }
  | { kind: "none"; missing: string };

export type SpendingDecision = { ok: true; control: CostControl } | { ok: false; code: "spending_path_disabled"; reason: string };

/** Motionvid, from motionvid.ai/api-docs as read on 2026-10-15. */
export const MOTIONVID_COST_CONTROLS: Record<BillableOperation, CostControl> = {
  generate: {
    kind: "none",
    missing:
      "POST /v1/videos only returns estimated_credits (and, with render: true, estimated_export_minutes), which the docs call a quote. No request field caps what a job may spend, no guaranteed maximum is documented, and the export is charged on the finished video's real length.",
  },
  revise: {
    kind: "none",
    missing: "POST /v1/videos/{id}/edit is charged for what the edit actually regenerates. No cap and no maximum are documented.",
  },
  render: {
    kind: "none",
    missing: "POST /v1/videos/{id}/render returns estimated_export_minutes as a quote and charges the real length. No cap and no maximum are documented.",
  },
};

/**
 * The simulator used in development and tests never charges anything real. It
 * is never available in production (see providerMode in lib/video/config.ts).
 */
const SIMULATED: CostControl = { kind: "provider_cap", source: "Simulated provider: never charges real credits." };

const REGISTRY: Record<string, Record<BillableOperation, CostControl>> = {
  motionvid: MOTIONVID_COST_CONTROLS,
  mock: { generate: SIMULATED, revise: SIMULATED, render: SIMULATED },
};

/** How the cost of `operation` on `provider` is bounded. Unknown providers have no control. */
export function costControl(provider: string, operation: BillableOperation): CostControl {
  return REGISTRY[provider]?.[operation] ?? { kind: "none", missing: `No cost controls are recorded for provider "${provider}".` };
}

/** May Era start this billable operation at all? Refused paths never reach the provider. */
export function spendingDecision(provider: string, operation: BillableOperation): SpendingDecision {
  const control = costControl(provider, operation);
  if (control.kind === "none") return { ok: false, code: "spending_path_disabled", reason: control.missing };
  return { ok: true, control };
}

export type SpendingGuard = (operation: BillableOperation) => SpendingDecision;

/** The most safety margin the owner approved ("up to 50%"). */
export const MAX_SAFETY_MARGIN_PERCENT = 50;

export type CappedRiskConfig = { on: true; marginPercent: number; dailyLimit: number } | { on: false; reason: string };

/**
 * Motionvid capped-risk settings (server environment, set by the owner):
 *   MOTIONVID_CAPPED_RISK=on              the explicit switch (off unless exactly "on")
 *   MOTIONVID_DAILY_CREDIT_LIMIT=<n>      required: Motionvid credits all customers may commit per UTC day
 *   MOTIONVID_SAFETY_MARGIN_PERCENT=<n>   optional: 0–50, default 50
 * With anything missing or invalid it stays off.
 */
export function cappedRiskConfig(env: Record<string, string | undefined>): CappedRiskConfig {
  if ((env.MOTIONVID_CAPPED_RISK ?? "").trim().toLowerCase() !== "on") return { on: false, reason: "MOTIONVID_CAPPED_RISK is not on." };
  const limit = Number((env.MOTIONVID_DAILY_CREDIT_LIMIT ?? "").trim());
  if (!Number.isSafeInteger(limit) || limit <= 0) return { on: false, reason: "MOTIONVID_DAILY_CREDIT_LIMIT must be a whole number of credits above 0." };
  const rawMargin = (env.MOTIONVID_SAFETY_MARGIN_PERCENT ?? "").trim();
  const margin = rawMargin === "" ? MAX_SAFETY_MARGIN_PERCENT : Number(rawMargin);
  if (!Number.isInteger(margin) || margin < 0 || margin > MAX_SAFETY_MARGIN_PERCENT) {
    return { on: false, reason: `MOTIONVID_SAFETY_MARGIN_PERCENT must be a whole number from 0 to ${MAX_SAFETY_MARGIN_PERCENT}.` };
  }
  return { on: true, marginPercent: margin, dailyLimit: limit };
}

/**
 * The billing engine's spending decision. Same as `spendingDecision`, except that
 * Motionvid generate and revise may run under the capped-risk policy when the
 * owner switched it on. Render (re-export) stays disabled. The old fixed-price
 * video service keeps using `spendingDecision`, which never opens Motionvid.
 */
export function billingSpendingDecision(provider: string, operation: BillableOperation, env: Record<string, string | undefined>): SpendingDecision {
  if (provider === "motionvid" && (operation === "generate" || operation === "revise")) {
    const c = cappedRiskConfig(env);
    if (!c.on) return { ok: false, code: "spending_path_disabled", reason: `Motionvid has no enforceable maximum and capped-risk mode is off (${c.reason})` };
    return {
      ok: true,
      control: {
        kind: "estimate_margin",
        source: "Owner-approved capped risk: Motionvid's own estimate (from its reply to POST /v1/videos) plus the safety margin is set aside.",
        marginPercent: c.marginPercent,
        dailyLimit: c.dailyLimit,
      },
    };
  }
  return spendingDecision(provider, operation);
}

/** Set-aside amount: the estimate plus the margin, rounded up to whole units. */
export const withMargin = (estimate: number, marginPercent: number) => Math.ceil((estimate * (100 + marginPercent)) / 100);

export const spendingGuardFor = (provider: string): SpendingGuard => (operation) => spendingDecision(provider, operation);
