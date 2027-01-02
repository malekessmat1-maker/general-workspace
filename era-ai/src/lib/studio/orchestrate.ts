import type { StudioClip, StudioPlan } from "./plan.ts";

/**
 * Runs a studio plan (plan.ts) step by step against Era's own endpoints, given as small functions so it can be tested
 * and so the chat can show one progress list:
 *
 *   1. the AI clips and the voiceover start together (each clip is charged and refunded on the server, as always);
 *   2. Era waits for them, each with its own time limit;
 *   3. the edit starts with the customer's footage plus whatever was made.
 *
 * Every step fails on its own: a clip that couldn't be made is reported and left out, and the rest goes on. Nothing
 * here throws.
 */

export type StepState = "waiting" | "running" | "done" | "failed" | "skipped";
export type ClipResult = { index: number; prompt: string; key: string; url: string | null; seconds: number };
export type VoiceoverResult = { key: string; url: string | null; text: string; voice: string };

export type Progress = {
  clips: { state: StepState; done: number; total: number; message?: string };
  voiceover: { state: StepState; message?: string };
  edit: { state: StepState; message?: string };
};

export type ClipStart = { ok: true; id: string } | { ok: false; message: string };
export type ClipStatus = { state: "running" } | { state: "succeeded"; key: string; url: string | null } | { state: "failed"; message: string };

export type OrchestratorDeps = {
  startClip: (clip: StudioClip, index: number) => Promise<ClipStart>;
  clipStatus: (id: string) => Promise<ClipStatus>;
  makeVoiceover: (v: NonNullable<StudioPlan["voiceover"]>) => Promise<{ ok: true; result: VoiceoverResult } | { ok: false; message: string }>;
  /** Starts the edit with what was made; answers the new job's id. */
  startEdit: (made: { clips: ClipResult[]; voiceover: VoiceoverResult | null }) => Promise<{ ok: true; jobId: string } | { ok: false; message: string }>;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  pollMs?: number;
  /** How long one clip may take before Era stops waiting for it (cold starts can take a while). */
  clipTimeoutMs?: number;
};

export type RunResult = { clips: ClipResult[]; voiceover: VoiceoverResult | null; jobId: string | null; progress: Progress; failures: string[] };

const POLL_MS = 5_000;
export const CLIP_TIMEOUT_MS = 26 * 60_000;

export function initialProgress(plan: StudioPlan): Progress {
  return {
    clips: { state: plan.aiClips.length ? "waiting" : "skipped", done: 0, total: plan.aiClips.length },
    voiceover: { state: plan.voiceover ? "waiting" : "skipped" },
    edit: { state: plan.edit ? "waiting" : "skipped" },
  };
}

const safe = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
  try {
    return await fn();
  } catch {
    return fallback;
  }
};

export async function runStudioPlan(plan: StudioPlan, d: OrchestratorDeps, onProgress: (p: Progress) => void = () => undefined): Promise<RunResult> {
  const sleep = d.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = d.now ?? Date.now;
  const pollMs = d.pollMs ?? POLL_MS;
  const timeout = d.clipTimeoutMs ?? CLIP_TIMEOUT_MS;
  const progress = initialProgress(plan);
  const failures: string[] = [];
  const emit = () => onProgress(structuredClone(progress));
  emit();

  async function oneClip(clip: StudioClip, index: number): Promise<ClipResult | null> {
    const started = await safe(() => d.startClip(clip, index), { ok: false, message: "Couldn’t reach Era." } as ClipStart);
    if (!started.ok) {
      failures.push(`AI clip ${index + 1}: ${started.message}`);
      return null;
    }
    const until = now() + timeout;
    while (now() < until) {
      await sleep(pollMs);
      const s = await safe(() => d.clipStatus(started.id), { state: "running" } as ClipStatus);
      if (s.state === "succeeded") {
        progress.clips.done += 1;
        emit();
        return { index, prompt: clip.prompt, key: s.key, url: s.url, seconds: clip.seconds };
      }
      if (s.state === "failed") {
        failures.push(`AI clip ${index + 1}: ${s.message}`);
        return null;
      }
    }
    failures.push(`AI clip ${index + 1} is taking too long, so Era went on without it. It will still appear in AI Video when it’s ready.`);
    return null;
  }

  const clipsRun = (async () => {
    if (!plan.aiClips.length) return [] as ClipResult[];
    progress.clips.state = "running";
    emit();
    const results = (await Promise.all(plan.aiClips.map((c, i) => oneClip(c, i)))).filter((r): r is ClipResult => r !== null);
    progress.clips.state = results.length ? "done" : "failed";
    if (results.length < plan.aiClips.length) {
      progress.clips.message = results.length ? `${results.length} of ${plan.aiClips.length} clips made` : "The AI clips couldn’t be made. Any credits were returned.";
    }
    emit();
    return results;
  })();

  const voiceRun = (async () => {
    if (!plan.voiceover) return null;
    progress.voiceover.state = "running";
    emit();
    const v = plan.voiceover;
    const r = await safe(() => d.makeVoiceover(v), { ok: false as const, message: "Couldn’t reach Era." });
    if (r.ok) progress.voiceover.state = "done";
    else {
      progress.voiceover.state = "failed";
      progress.voiceover.message = r.message;
      failures.push(`Voiceover: ${r.message}`);
    }
    emit();
    return r.ok ? r.result : null;
  })();

  const [clips, voiceover] = await Promise.all([clipsRun, voiceRun]);

  let jobId: string | null = null;
  if (plan.edit) {
    progress.edit.state = "running";
    emit();
    const r = await safe(() => d.startEdit({ clips, voiceover }), { ok: false as const, message: "Couldn’t reach Era. Check your connection and try again." });
    if (r.ok) {
      jobId = r.jobId;
      progress.edit.state = "done";
    } else {
      progress.edit.state = "failed";
      progress.edit.message = r.message;
      failures.push(`Edit: ${r.message}`);
    }
    emit();
  }
  return { clips, voiceover, jobId, progress, failures };
}

/** The edit's attachments for what was made: AI clips by their stored key, named so the plan can place them. */
export function clipAttachments(clips: ClipResult[]): { kind: "video"; key: string; name: string; role: "use" }[] {
  return clips.map((c) => ({ kind: "video", key: c.key, name: clipName(c), role: "use" }));
}

/** "AI clip 1 — a sunset over the sea" (what the plan's media query names it by). */
export function clipName(c: Pick<ClipResult, "index" | "prompt">): string {
  return `AI clip ${c.index + 1} — ${c.prompt.replace(/\s+/g, " ").trim().slice(0, 80)}`;
}
