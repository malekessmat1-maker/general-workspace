import "server-only";
import { claudeConfig } from "@/lib/claude/config";
import { siteUrl } from "@/lib/site";
import { serverRpc } from "@/lib/supabase/server";
import { head, put } from "@vercel/blob";
import { createZeroCostImageGenerator, type ImageStore } from "./generate";
import { attachMedia } from "./media";
import { getBoxLauncher } from "@/lib/box";
import { createRenderService, type MediaFinder, type RenderRunner, type RenderService } from "./service";
import { createSupabaseRenderStore } from "./supabase-store";

/** Where the job reaches Era: this deployment's own URL (a preview answers for its own renders). */
function callbackBase(): string {
  if (process.env.VERCEL_ENV !== "production" && process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return siteUrl();
}

/** Renders run in Era Box (a Vercel Sandbox or a Docker container, src/lib/box); under MOCK_CLAUDE they finish at once as a simulated render, with no sandbox and no file. */
const runner: RenderRunner = async (render, token, spec, mediaKey) => {
  if (claudeConfig().mode === "mock") return { sandbox: "mock", result: { ok: true, mock: true, duration: spec.duration } };
  return getBoxLauncher().start({ kind: "render", id: render.id, userId: render.user_id, attempt: render.attempt, token, baseUrl: callbackBase(), spec, hasMedia: Boolean(mediaKey) });
};

/** Generated images go to the private Blob store, next to the customer's renders. */
const imageStore: ImageStore = {
  exists: (key) => head(key).then(() => true, () => false),
  save: async (key, bytes, contentType) => {
    await put(key, bytes, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
  },
};

/**
 * Stock footage and photos need free Pexels / Pixabay keys; logos and Openverse photos work without them.
 * Requests that stock can't fill automatically use our 100% Zero-Cost AI Image pipeline (Cloudflare Workers AI
 * Flux.1 Schnell Free Tier / Pollinations.ai at $0.00 cost). Skipped under MOCK_CLAUDE.
 */
const media: MediaFinder = (spec, userId) => {
  if (claudeConfig().mode === "mock") return Promise.resolve(spec);
  const generate = createZeroCostImageGenerator({
    cfAccountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    cfApiToken: process.env.CLOUDFLARE_API_TOKEN,
    store: process.env.BLOB_READ_WRITE_TOKEN ? imageStore : undefined,
    userId,
  });
  return attachMedia(spec, { keys: { pexels: process.env.PEXELS_API_KEY, pixabay: process.env.PIXABAY_API_KEY }, generate });
};

/** Why rendering can't run here, or null when it can. */
export function renderUnavailable(): string | null {
  if (claudeConfig().mode === "mock") return null;
  return getBoxLauncher().uploadUnavailable();
}

let cached: RenderService | null = null;
export function getRenderService(): RenderService {
  cached ??= createRenderService({ store: createSupabaseRenderStore(serverRpc), runner, media });
  return cached;
}

export const renderStore = () => createSupabaseRenderStore(serverRpc);
export const renderRpc = serverRpc;
