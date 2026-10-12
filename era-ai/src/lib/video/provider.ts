import type { JobOptions, JobStage } from "./types.ts";

/** A reference file the provider can fetch from a short-lived Era link. */
export type ProviderImage = { url: string; context?: string };

export type CreateRequest = {
  prompt: string;
  options: JobOptions;
  images: ProviderImage[];
  webhookUrl: string | null;
};

export type ReviseRequest = {
  prompt: string;
  images: ProviderImage[];
  webhookUrl: string | null;
};

/** Provider state, normalised. Raw provider text is never carried through. */
export type ProviderSnapshot = {
  state: "queued" | "in_progress" | "completed" | "failed" | "canceled" | "unknown";
  stage: JobStage;
  progressDone: number | null;
  progressTotal: number | null;
  /** Seconds the provider asks us to wait before polling again. */
  pollAfterSeconds: number | null;
  /** Short-lived link to the finished file (server-side only). */
  downloadUrl: string | null;
};

export type Capabilities = {
  /** Can start a job from a customer's own uploaded video. */
  footageEdit: boolean;
  /** Can make a new version of a finished job from an instruction. */
  revise: (options: JobOptions) => boolean;
  maxReferenceImages: number;
  maxReferenceBytes: number;
  referenceTypes: readonly string[];
};

export interface VideoProvider {
  readonly name: string;
  readonly capabilities: Capabilities;
  create(req: CreateRequest): Promise<{ providerJobId: string; pollAfterSeconds: number | null }>;
  revise(parentProviderJobId: string, req: ReviseRequest): Promise<{ providerJobId: string; pollAfterSeconds: number | null }>;
  get(providerJobId: string): Promise<ProviderSnapshot>;
}

/**
 * The provider answered and refused. `retryable` means it is safe to send the
 * same request again later (it was not accepted: busy or rate limited).
 */
export class ProviderRejected extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;
  constructor(code: string, status: number, retryable: boolean, retryAfterSeconds: number | null = null) {
    super(`provider rejected: ${status} ${code}`);
    this.name = "ProviderRejected";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * We don't know whether the provider received the request (network error,
 * timeout, 5xx, unreadable reply). Never re-send automatically after this.
 */
export class ProviderUncertain extends Error {
  constructor(reason: string) {
    super(`provider outcome unknown: ${reason}`);
    this.name = "ProviderUncertain";
  }
}
