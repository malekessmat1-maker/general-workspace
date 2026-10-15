import type { BillableOperation } from "./capabilities.ts";
import type { Unit } from "./units.ts";

/**
 * A provider Era may spend customer allowance on: either one that can bound the
 * cost of an operation (provider_cap / guaranteed_max), or Motionvid under the
 * owner-approved capped-risk policy (estimate_margin, see capabilities.ts), where
 * the set-aside amount is raised to the provider's own estimate plus a margin
 * as soon as the provider replies with it.
 */

/** Whole units: generation credits, and exports (one per finished video). */
export type MaxCost = { generation: number; export: number };

/** Job-specific usage as the provider reports it. `mode` says whether quantities are running totals or increments. */
export type UsageReport = { unit: Unit; mode: "cumulative" | "incremental"; quantity: number; final: boolean; ref: string };

/** A file the provider says is playable. `url` is server-side only and never shown to customers. */
export type ProviderArtifact = { url: string; contentType: string; seconds?: number };

export type ProviderJobStatus = {
  state: "queued" | "running" | "completed" | "failed" | "canceled" | "unknown";
  usage: UsageReport[];
  /** The provider's whole-account balance after the job (cross-check only; never a customer's charge). */
  providerBalance?: number | null;
  /** The finished video. */
  result?: ProviderArtifact | null;
  /** A verified, playable partial video (only from providers that document one). */
  partial?: ProviderArtifact | null;
};

export interface BillableProvider {
  readonly name: string;
  /**
   * The enforceable maximum this exact request can cost, or null when it can't be bounded.
   * For an estimate_margin provider: the amount to set aside BEFORE sending (a floor from
   * the provider's documented minimums); it is raised after the provider's estimate arrives.
   */
  maxCost(operation: BillableOperation, request: Record<string, unknown>): MaxCost | null;
  /**
   * Sends the request with the cap the provider enforces. `submissionKey` is the idempotency key, where the provider supports one.
   * `estimate` (estimate_margin providers): the provider's own quote from its reply, in whole units.
   * `providerBalance`: the provider's whole-account balance before the job spends anything (cross-check only).
   */
  submit(
    operation: BillableOperation,
    request: Record<string, unknown>,
    cap: MaxCost,
    submissionKey: string,
  ): Promise<{ providerJobId: string; estimate?: MaxCost | null; providerBalance?: number | null }>;
  status(providerJobId: string, request?: Record<string, unknown>): Promise<ProviderJobStatus>;
  /** Requests cancellation. Providers may stop cooperatively; the job is "stopping" until they confirm. */
  cancel?(providerJobId: string): Promise<void>;
  /** Looks a submission up in the provider's own records (to reconcile an uncertain submission). */
  findBySubmissionKey?(submissionKey: string): Promise<{ providerJobId: string } | null>;
  /** Can continue from the last completed checkpoint without regenerating (and re-charging) finished work. */
  readonly resumesFromCheckpoint: boolean;
}
