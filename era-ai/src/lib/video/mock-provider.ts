import type { ProviderSnapshot, VideoProvider } from "./provider.ts";
import { motionvidCapabilities } from "./motionvid.ts";

/**
 * Simulated provider for local development and preview deployments
 * (VIDEO_PROVIDER=mock). It never calls any external service: progress is
 * derived from the time encoded in the fake job id, and the "finished file"
 * is one of Era's own sample videos. A prompt containing "[mock-fail]" fails.
 */
export function createMockProvider(opts: { sampleUrl: string; now?: () => number; speed?: number }): VideoProvider {
  const now = () => opts.now?.() ?? Date.now();
  const speed = opts.speed ?? 1;
  const id = (fail: boolean) => `mock_${now().toString(36)}_${fail ? "f" : "o"}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    name: "mock",
    capabilities: motionvidCapabilities,
    async create(req) {
      return { providerJobId: id(req.prompt.includes("[mock-fail]")), pollAfterSeconds: 5 };
    },
    async revise(_parent, req) {
      return { providerJobId: id(req.prompt.includes("[mock-fail]")), pollAfterSeconds: 5 };
    },
    async get(providerJobId): Promise<ProviderSnapshot> {
      const [, t, flag] = providerJobId.split("_");
      const elapsed = ((now() - parseInt(t, 36)) / 1000) * speed;
      const base = { progressDone: null, progressTotal: null, pollAfterSeconds: 5, downloadUrl: null };
      if (!Number.isFinite(elapsed)) return { ...base, state: "unknown", stage: null };
      if (elapsed < 8) return { ...base, state: "queued", stage: null };
      if (flag === "f" && elapsed >= 20) return { ...base, state: "failed", stage: null };
      if (elapsed < 25) return { ...base, state: "in_progress", stage: "planning" };
      if (elapsed < 55) return { ...base, state: "in_progress", stage: "generating", progressDone: Math.floor((elapsed - 25) / 7.5), progressTotal: 4 };
      if (elapsed < 65) return { ...base, state: "in_progress", stage: "finishing" };
      if (elapsed < 75) return { ...base, state: "in_progress", stage: "rendering" };
      return { ...base, state: "completed", stage: null, downloadUrl: opts.sampleUrl };
    },
  };
}
