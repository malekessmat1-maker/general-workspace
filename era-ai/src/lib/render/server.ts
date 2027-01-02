import "server-only";
import { paidAllowed } from "@/lib/paid-access-server";
import { claudeConfig } from "@/lib/claude/config";
import { siteUrl } from "@/lib/site";
import { serverRpc } from "@/lib/supabase/server";
import { createZeroCostImageGenerator, type ImageStore } from "./generate";
import { attachMedia } from "./media";
import { attachEpochMedia, type EpochMediaLink } from "./epoch-media";
import { createEpochClient } from "@/lib/epoch/client";
import { brandKit, epochConfig } from "@/lib/epoch/server";
import { isOwnLogoKey } from "@/lib/epoch/editing";
import { openStoredFile } from "@/lib/storage/read";
import { applyLaunchBrand, readLaunchLogo } from "./launch-brand";
import type { RenderSpec } from "../../../sandbox/render/src/types.ts";
import { getBoxLauncher } from "@/lib/box";
import { getStorage } from "@/lib/storage";
import { createRenderService, type MediaFinder, type RenderRunner, type RenderService, type VoiceFinder } from "./service";
import { withLaunchVoice, wantsLaunchVoice } from "./launch-voice";
import { epochVoiceover } from "@/lib/voice/epoch-voiceover";
import { voiceoverKey } from "@/lib/studio/media";
import { createSupabaseRenderStore } from "./supabase-store";
import { recordStep } from "@/lib/ops/metrics";
import { spanMs } from "@/lib/ops/metrics-core";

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

/** Generated images go to the file storage (R2 on Cloudflare, else whichever backend is configured), next to the customer's renders. */
function imageStore(): ImageStore | undefined {
  const storage = getStorage();
  if (!storage) return undefined;
  return {
    exists: async (key) => (await storage.objectSize(key)) !== null,
    save: async (key, bytes, contentType) => storage.put(key, new Uint8Array(bytes), contentType),
  };
}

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
    store: imageStore(),
    userId,
  });
  return attachEpochMedia(spec, userId, epochMediaLink())
    .then((s) => attachMedia(s, { keys: { pexels: process.env.PEXELS_API_KEY, pixabay: process.env.PIXABAY_API_KEY }, generate }))
    .then((s) => withLaunchBrand(s, userId));
};

/** A launch film in the creator's brand kit (render/launch-brand.ts): their logo and headline font. Never throws. */
async function withLaunchBrand(spec: RenderSpec, userId: string): Promise<RenderSpec> {
  if (!spec.launch) return spec;
  const kit = await brandKit(userId).catch(() => null);
  const storage = getStorage();
  const key = kit?.logoKey && isOwnLogoKey(kit.logoKey, userId) ? kit.logoKey : null;
  const logo = storage?.readUrl
    ? await readLaunchLogo(key, {
        read: async (k) => {
          const opened = await openStoredFile(k);
          return opened ? new Uint8Array(await new Response(opened.stream as ReadableStream<Uint8Array>).arrayBuffer()) : null;
        },
        signedUrl: (k, seconds) => storage.readUrl!(k, seconds),
      })
    : null;
  return applyLaunchBrand(spec, kit ? { fontFamily: kit.fontFamily, logo } : null);
}

/**
 * A launch film's lines spoken in Era's own voices (one voice per film, picked by its style) and stored with the
 * customer's voiceovers; ERA_LAUNCH_VOICE=off keeps the renderer's built-in voice. Skipped under MOCK_CLAUDE.
 */
const voice: VoiceFinder = async (spec, userId, ahead) => {
  if (claudeConfig().mode === "mock" || process.env.ERA_LAUNCH_VOICE === "off" || !wantsLaunchVoice(spec)) return spec;
  const storage = getStorage();
  if (!storage || !epochConfig()) return spec;
  // Made ahead in the background (which may only run ~30 s after its response): only an already-spoken narration;
  // otherwise the video waits for the customer's request, which speaks it (a render made ahead without it would
  // keep the built-in voice for good, since a request reuses it).
  return withLaunchVoice(spec, {
    ...(ahead ? { onlyCached: true } : {}),
    speak: async (text, v, style, language) => {
      const made = await epochVoiceover(userId, { text, voice: v, style, language }, { timeoutMs: 140_000 });
      return made ? { bytes: made.bytes, words: made.words } : null;
    },
    key: (v, signature) => voiceoverKey(userId, v, signature, "wav"),
    exists: async (key) => (await storage.objectSize(key)) !== null,
    save: (key, bytes) => storage.put(key, bytes, "audio/wav"),
    budgetMs: 100_000,
  });
};

/** Links to the cutaways Era's engine chose for an edit, or null while it isn't configured. */
function epochMediaLink(): EpochMediaLink | null {
  const cfg = epochConfig();
  if (!cfg) return null;
  const client = createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 15_000 });
  return async (userId, timelineId, assetId) => {
    const r = await client.timelineAssetUrl(userId, timelineId, assetId);
    return r?.url ? { url: r.url, kind: r.kind, credit: r.credit ?? null } : null;
  };
}

/** Why rendering can't run here, or null when it can. */
export function renderUnavailable(): string | null {
  if (claudeConfig().mode === "mock") return null;
  return getBoxLauncher().uploadUnavailable();
}

let cached: RenderService | null = null;
export function getRenderService(): RenderService {
  cached ??= createRenderService({ allowed: paidAllowed, store: withRenderMetrics(createSupabaseRenderStore(serverRpc)), runner, media, voice });
  return cached;
}

export const renderStore = () => createSupabaseRenderStore(serverRpc);
export const renderRpc = serverRpc;

/** Records each finished render (started → finished) for /admin/status and the slow/failed alerts (lib/ops/metrics.ts). */
function withRenderMetrics(store: ReturnType<typeof createSupabaseRenderStore>): ReturnType<typeof createSupabaseRenderStore> {
  return {
    ...store,
    async finish(id, tokenHash, result) {
      const done = await store.finish(id, tokenHash, result);
      const r = done?.render;
      const ms = r ? spanMs(r.started_at ?? r.created_at, r.finished_at) : null;
      if (r && ms !== null && (r.status === "done" || r.status === "failed")) {
        await recordStep({ step: "render", job: r.plan_job_id, ms, ok: r.status === "done", error: r.status === "failed" ? r.error : null });
      }
      return done;
    },
  };
}
