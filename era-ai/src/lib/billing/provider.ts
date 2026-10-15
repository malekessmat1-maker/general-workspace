import type { BillableOperation } from "./capabilities.ts";
import type { Unit } from "./units.ts";

/**
 * A provider Era may spend customer allowance on. Only providers that can bound
 * the cost of an operation implement this: Motionvid does not (see
 * capabilities.ts), so it has no BillableProvider and its paths stay disabled.
 */

/** Whole units; export in quarter-minutes. */
export type MaxCost = { generation: number; export: number };

/** Job-specific usage as the provider reports it. `mode` says whether quantities are running totals or increments. */
export type UsageReport = { unit: Unit; mode: "cumulative" | "incremental"; quantity: number; final: boolean; ref: string };

/** A file the provider says is playable. `url` is server-side only and never shown to customers. */
export type ProviderArtifact = { url: string; contentType: string; seconds?: number };

export type ProviderJobStatus = {
  state: "queued" | "running" | "completed" | "failed" | "canceled" | "unknown";
  usage: UsageReport[];
  /** The finished video. */
  result?: ProviderArtifact | null;
  /** A verified, playable partial video (only from providers that document one). */
  partial?: ProviderArtifact | null;
};

export interface BillableProvider {
  readonly name: string;
  /** The enforceable maximum this exact request can cost, or null when it can't be bounded. */
  maxCost(operation: BillableOperation, request: Record<string, unknown>): MaxCost | null;
  /** Sends the request with the cap the provider enforces. `submissionKey` is the idempotency key, where the provider supports one. */
  submit(operation: BillableOperation, request: Record<string, unknown>, cap: MaxCost, submissionKey: string): Promise<{ providerJobId: string }>;
  status(providerJobId: string): Promise<ProviderJobStatus>;
  /** Requests cancellation. Providers may stop cooperatively; the job is "stopping" until they confirm. */
  cancel?(providerJobId: string): Promise<void>;
  /** Looks a submission up in the provider's own records (to reconcile an uncertain submission). */
  findBySubmissionKey?(submissionKey: string): Promise<{ providerJobId: string } | null>;
  /** Can continue from the last completed checkpoint without regenerating (and re-charging) finished work. */
  readonly resumesFromCheckpoint: boolean;
}
