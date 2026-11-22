import "server-only";
import { boxDriverName, boxUploadUnavailable, type BoxDriverName } from "./select";
import type { BoxLauncher } from "./types";

/**
 * Era Box: where render and transcription jobs run (docs/era-box.md). ERA_BOX_DRIVER picks the driver
 * (modal, docker or vercel; see ./select.ts for the default). Drivers load on first use, so a Worker
 * running the modal driver never loads @vercel/sandbox.
 */
const load = (name: BoxDriverName): Promise<BoxLauncher> =>
  name === "vercel" ? import("./vercel").then((m) => m.vercelLauncher)
    : import("./remote").then((m) => (name === "modal" ? m.modalLauncher : m.dockerLauncher));

export function getBoxLauncher(): BoxLauncher {
  const name = boxDriverName();
  return {
    name,
    start: async (job) => (await load(name)).start(job),
    stop: async (job) => (await load(name)).stop(job),
    status: async (job) => (await load(name)).status(job),
    prepare: async (kind) => (await load(name)).prepare(kind),
    usage: async () => (await load(name)).usage?.() ?? null,
    warm: async (kind) => (await load(name)).warm?.(kind),
    uploadUnavailable: () => boxUploadUnavailable(name),
  };
}

export type { BoxJob, BoxKind, BoxLauncher, BoxStatus } from "./types";
