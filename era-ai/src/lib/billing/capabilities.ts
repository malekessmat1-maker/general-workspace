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

export const spendingGuardFor = (provider: string): SpendingGuard => (operation) => spendingDecision(provider, operation);
