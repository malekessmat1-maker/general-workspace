import "server-only";
import { studioEnabled } from "@/lib/epoch-studio";

/**
 * /local-status: what the portable runtime on this computer is doing (Epoch, the voice engine, local models, storage,
 * the Colab queue). Same switch as Epoch Studio: off unless ERA_EPOCH_STUDIO=1 and never on a deployed build.
 */
export const localStatusEnabled = studioEnabled;

export type LocalStatus = {
  portable: boolean;
  cost: string;
  gpu_provider: string;
  cloud_gpu: boolean;
  hardware: { system: string; machine: string; apple_silicon: boolean; cpu_count: number | null; ram_gb: number | null; python: string };
  voice: { configured: boolean; state: string; device?: string; serves?: string[]; error?: string; http?: number; note?: string };
  models: { director: string[]; director_ready: boolean; speech_recognition: string[] };
  storage: { dir: string; free_gb?: number; low?: boolean; state?: string };
  queue: { configured: boolean; dir?: string; inbox?: number; working?: number; outbox?: number; failed?: number };
  active_jobs: number;
};

export type Probe = { ok: true; status: LocalStatus; ms: number } | { ok: false; error: string; ms: number };

export async function probeEpoch(): Promise<Probe> {
  const base = process.env.EPOCH_API_URL!.trim().replace(/\/+$/, "");
  const started = Date.now();
  try {
    const r = await fetch(`${base}/v1/local/status`, {
      headers: { Authorization: `Bearer ${process.env.EPOCH_SERVICE_TOKEN!.trim()}`, "x-epoch-user": "epoch-studio-local" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const ms = Date.now() - started;
    if (!r.ok) return { ok: false, error: `Epoch answered ${r.status}`, ms };
    return { ok: true, status: (await r.json()) as LocalStatus, ms };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), ms: Date.now() - started };
  }
}
