import "server-only";
import { Sandbox } from "@vercel/sandbox";
import { prepareTranscriberSnapshot, startSandboxTranscription, stopSandbox } from "@/lib/claude/sandbox";
import { prepareRendererSnapshot, startSandboxRender, stopRenderSandbox } from "@/lib/render/sandbox";
import { boxUploadUnavailable } from "./select";
import type { BoxLauncher, BoxStatus } from "./types";

/**
 * The `vercel` driver: Vercel Sandbox microVMs, exactly as before Era Box (src/lib/render/sandbox.ts and
 * src/lib/claude/sandbox.ts). Outputs go to Vercel Blob with a one-path client token.
 */
export const vercelLauncher: BoxLauncher = {
  name: "vercel",
  start(job) {
    if (job.kind === "render") {
      const { id, userId, attempt, token, baseUrl, spec, hasMedia } = job;
      return startSandboxRender({ id, userId, attempt, token, baseUrl, spec, hasMedia });
    }
    return startSandboxTranscription({ id: job.id, token: job.token, baseUrl: job.baseUrl });
  },
  async stop(name) {
    // Both stop functions do the same thing (Sandbox.get + stop); renders and transcriptions share it.
    if (name?.startsWith("render-")) return stopRenderSandbox(name);
    return stopSandbox(name);
  },
  async status(name): Promise<BoxStatus> {
    try {
      const s = await Sandbox.get({ name });
      const state = s.status;
      const done = state === "stopped" || state === "stopping" || state === "failed" || state === "aborted";
      return { name, state: state === "running" || state === "pending" ? "running" : done ? "finished" : "unknown", detail: state };
    } catch {
      return { name, state: "unknown" };
    }
  },
  async prepare(kind) {
    const snapshot = kind === "render" ? await prepareRendererSnapshot() : await prepareTranscriberSnapshot();
    return { snapshot, message: `Snapshot ${snapshot} saved.` };
  },
  uploadUnavailable: () => boxUploadUnavailable("vercel"),
};
