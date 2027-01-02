/**
 * Voiceovers made by Era's own engine (Epoch POST /v1/voiceover): a designed library voice (or the customer's own
 * verified voice), in a delivery style, any length, with word times for captions. Waits for the job, then fetches
 * the audio once. Customers only ever see the voice's own name, never what model made it.
 */
import { createEpochClient, type EpochVoiceoverRequest } from "@/lib/epoch/client";
import { epochConfig, epochDefaultFeatures } from "@/lib/epoch/server";
import { INVITED_ONLY } from "@/lib/paid-access";
import { paidAllowed } from "@/lib/paid-access-server";

export type VoiceoverWord = { word: string; start: number; end: number };
export type VoiceoverResult = { bytes: Uint8Array; contentType: string; seconds: number; words: VoiceoverWord[]; style: string | null };

/** Era's voice ids: the library's own, plus the older names saved projects still carry (Epoch maps them too). */
export const LEGACY_VOICES: Record<string, string> = {
  adam: "atlas", rachel: "ivy", antoni: "kai", bella: "nova", marcus: "orion", tariq: "faris", layla: "noor",
};

export function libraryVoiceId(v: string | undefined): string {
  const id = (v ?? "nova").toLowerCase().trim();
  return LEGACY_VOICES[id] ?? id;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** null when Era's engine isn't configured (the caller decides what to do then). Throws when it fails. */
export async function epochVoiceover(
  userId: string,
  req: EpochVoiceoverRequest,
  { timeoutMs = 240_000, everyMs = 3_000 }: { timeoutMs?: number; everyMs?: number } = {},
): Promise<VoiceoverResult | null> {
  const cfg = epochConfig();
  if (!cfg) return null;
  if (!(await paidAllowed(userId))) throw new Error(INVITED_ONLY);
  // Era's engine sleeps when idle; waking it takes up to about a minute, so the first call gets 90 s and one retry.
  const client = createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 90_000 });
  const started = await client.voiceover(userId, req).catch(async () => {
    await sleep(5_000);
    return client.voiceover(userId, req);
  });
  const until = Date.now() + timeoutMs;
  let job = await client.job(userId, started.job_id);
  while (job.state === "queued" || job.state === "running") {
    if (Date.now() > until) throw new Error("The voiceover is taking too long. Please try again.");
    await sleep(everyMs);
    job = await client.job(userId, started.job_id);
  }
  if (job.state !== "succeeded" || !job.result) throw new Error(job.error ?? "The voiceover couldn't be made.");
  const r = job.result as { asset_id?: string; seconds?: number; words?: VoiceoverWord[]; style?: string };
  if (!r.asset_id) throw new Error("The voiceover couldn't be made.");
  const asset = await client.asset(userId, r.asset_id);
  if (!asset.download_url) throw new Error("The voiceover couldn't be fetched.");
  const res = await fetch(asset.download_url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error("The voiceover couldn't be fetched.");
  return {
    bytes: new Uint8Array(await res.arrayBuffer()),
    contentType: res.headers.get("content-type")?.split(";")[0] || "audio/wav",
    seconds: Number(r.seconds ?? 0),
    words: Array.isArray(r.words) ? r.words : [],
    style: r.style ?? null,
  };
}

/** Fire-and-forget: warm a speech worker for this customer's coming voiceover. */
export async function warmVoice(userId: string, language?: string): Promise<boolean> {
  const cfg = epochConfig();
  if (!cfg || !epochDefaultFeatures().includes("voice") || !(await paidAllowed(userId))) return false; // no speech machine is started ahead for nobody
  const client = createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 8_000 });
  return client.voiceWarm(userId, language).then((r) => r.warming).catch(() => false);
}
