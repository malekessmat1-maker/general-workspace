import { ProviderRejected, ProviderUncertain } from "../video/provider.ts";
import type { BillableOperation } from "./capabilities.ts";
import type { BillableProvider, MaxCost, ProviderJobStatus } from "./provider.ts";

/**
 * A simulated provider WITH an enforceable cap, for tests and local development
 * only (never in production: see providerMode in lib/video/config.ts). It never
 * calls anything external and never charges anything real.
 *
 * Costs (simulated): 1 generation credit per second of video, export at
 * Motionvid's documented rate (a quarter-minute per started 15 seconds).
 * `request.mock` scripts what happens, so every failure path can be exercised:
 *   submit:   "accept" (default) | "reject" | "busy" | "uncertain" | "uncertain_but_received"
 *   use:      generation credits the job really uses (default: the cap)
 *   exportUse quarter-minutes the export really uses (default: the cap)
 *   outcome:  "completed" (default) | "failed"
 *   partial:  true → a verified partial video is available if the job stops early
 *   overspend extra credits charged beyond the cap (simulates a provider fault)
 *   noUsage:  true → the provider never reports usage
 */

type Script = {
  submit?: "accept" | "reject" | "busy" | "uncertain" | "uncertain_but_received";
  use?: number;
  exportUse?: number;
  outcome?: "completed" | "failed";
  partial?: boolean;
  overspend?: number;
  noUsage?: boolean;
};

type Job = { id: string; key: string; cap: MaxCost; script: Script; polls: number; cancelAt: number | null };

export function createCappedMockProvider(opts: { sampleUrl?: string } = {}) {
  const jobs = new Map<string, Job>();
  const byKey = new Map<string, string>();
  let n = 0;
  const sample = opts.sampleUrl ?? "https://era.test/samples/compound.mp4";

  const provider: BillableProvider & { jobs: Map<string, Job>; calls: { submit: number; cancel: number } } = {
    name: "mock",
    resumesFromCheckpoint: false,
    jobs,
    calls: { submit: 0, cancel: 0 },

    maxCost(_op: BillableOperation, request: Record<string, unknown>): MaxCost | null {
      // Tests send { durationSeconds }; the chat sends { options: { durationSeconds } }.
      const options = (request.options ?? {}) as Record<string, unknown>;
      const seconds = request.durationSeconds ?? options.durationSeconds;
      if (typeof seconds !== "number" || !Number.isSafeInteger(seconds) || seconds <= 0 || seconds > 600) return null;
      return { generation: seconds, export: (request.render ?? options.render) === false ? 0 : Math.ceil(seconds / 15) };
    },

    async submit(_op, request, cap, submissionKey) {
      provider.calls.submit++;
      const script = (request.mock ?? {}) as Script;
      const existing = byKey.get(submissionKey);
      if (existing) return { providerJobId: existing }; // idempotent by submission key
      if (script.submit === "reject") throw new ProviderRejected("invalid_request", 400, false);
      if (script.submit === "busy") throw new ProviderRejected("too_many_in_flight", 409, true, 30);
      const id = `mock_${++n}_${Math.random().toString(36).slice(2, 10)}`;
      if (script.submit === "uncertain") throw new ProviderUncertain("timeout");
      jobs.set(id, { id, key: submissionKey, cap, script, polls: 0, cancelAt: null });
      byKey.set(submissionKey, id);
      if (script.submit === "uncertain_but_received") throw new ProviderUncertain("timeout after the request was received");
      return { providerJobId: id };
    },

    async status(id): Promise<ProviderJobStatus> {
      const job = jobs.get(id);
      if (!job) return { state: "unknown", usage: [] };
      job.polls++;
      const s = job.script;
      const genTotal = Math.min(s.use ?? job.cap.generation, job.cap.generation) + (s.overspend ?? 0);
      const expTotal = Math.min(s.exportUse ?? job.cap.export, job.cap.export);
      const usage = (gen: number, exp: number, final: boolean) =>
        s.noUsage
          ? []
          : [
              { unit: "generation" as const, mode: "cumulative" as const, quantity: gen, final, ref: "job-total" },
              ...(job.cap.export > 0 || exp > 0 ? [{ unit: "export" as const, mode: "cumulative" as const, quantity: exp, final, ref: "job-total" }] : []),
            ];
      if (job.cancelAt !== null) {
        // Cooperative cancel: one more scene may finish and be charged before it stops.
        if (job.polls <= job.cancelAt) return { state: "running", usage: usage(Math.floor(genTotal / 2), 0, false) };
        const used = Math.ceil(genTotal / 2);
        return { state: "canceled", usage: usage(used, 0, true), partial: s.partial ? { url: `${sample}#partial`, contentType: "video/mp4" } : null };
      }
      if (job.polls === 1) return { state: "queued", usage: [] };
      if (job.polls === 2) return { state: "running", usage: usage(Math.floor(genTotal / 3), 0, false) };
      if (s.outcome === "failed") return { state: "failed", usage: usage(Math.floor(genTotal / 2), 0, true), partial: s.partial ? { url: `${sample}#partial`, contentType: "video/mp4" } : null };
      return { state: "completed", usage: usage(genTotal, expTotal, true), result: { url: sample, contentType: "video/mp4" } };
    },

    async cancel(id) {
      provider.calls.cancel++;
      const job = jobs.get(id);
      if (job && job.cancelAt === null) job.cancelAt = job.polls + 1;
    },

    async findBySubmissionKey(key) {
      const id = byKey.get(key);
      return id ? { providerJobId: id } : null;
    },
  };
  return provider;
}
