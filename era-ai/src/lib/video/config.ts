import "server-only";
import { createHmac } from "node:crypto";
import { spendingDecision, spendingGuardFor } from "@/lib/billing/capabilities";
import { notifyOps } from "@/lib/notify";
import { openResult, saveResult } from "@/lib/storage/results";
import { serverTokenConfigured } from "@/lib/supabase/server";
import { signFileLink } from "./links";
import { createMockProvider } from "./mock-provider";
import { createMotionvidProvider, MOTIONVID_RESOLUTIONS, type MotionvidResolution } from "./motionvid";
import type { VideoProvider } from "./provider";
import { createVideoService, type VideoService } from "./service";
import { supabaseJobStore } from "./supabase-store";

/**
 * Wires the video service from server environment variables. Everything is
 * read on the server only; nothing here is exposed to the browser.
 *
 *   VIDEO_PROVIDER            off (default) | mock | motionvid
 *   MOTIONVID_API_KEY         secret — set in Vercel, never in code or chat
 *   MOTIONVID_WEBHOOK_SECRET  secret — enables verified webhooks (else polling only)
 *   MOTIONVID_API_BASE_URL    optional override of the documented base URL
 *   MOTIONVID_RESOLUTION      optional: 720p | 1080p (default) | 4K
 *   ERA_FILE_LINK_SECRET      optional; otherwise derived from ERA_SERVER_TOKEN
 *   CRON_SECRET               protects the background sweep (Vercel Cron sends it)
 */

export type ProviderMode = "off" | "mock" | "motionvid";

export function providerMode(): ProviderMode {
  const raw = (process.env.VIDEO_PROVIDER ?? "off").trim().toLowerCase();
  if (raw === "motionvid") return "motionvid";
  // The simulator must never take real orders.
  if (raw === "mock" && process.env.VERCEL_ENV !== "production") return "mock";
  return "off";
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function fileLinkSecret(): string {
  if (process.env.ERA_FILE_LINK_SECRET) return process.env.ERA_FILE_LINK_SECRET;
  const token = process.env.ERA_SERVER_TOKEN ?? "";
  return token ? createHmac("sha256", token).update("era-file-links-v1").digest("hex") : "";
}

/**
 * Why the integration is or isn't live — for /admin only. `ready` means jobs that
 * were already sent can be followed; `acceptingNewJobs` means new billable jobs may
 * be started, which also needs an enforceable maximum cost (lib/billing/capabilities.ts).
 */
export function providerHealth(): { mode: ProviderMode; ready: boolean; acceptingNewJobs: boolean; webhooks: boolean; problems: string[] } {
  const mode = providerMode();
  const problems: string[] = [];
  if (mode === "off") problems.push("VIDEO_PROVIDER is off — prompts go to the manual production queue.");
  if (mode !== "off" && !serverTokenConfigured()) problems.push("ERA_SERVER_TOKEN is missing.");
  if (mode !== "off" && !fileLinkSecret()) problems.push("No secret available for signed file links.");
  if (mode === "motionvid" && !process.env.MOTIONVID_API_KEY) problems.push("MOTIONVID_API_KEY is not set.");
  if (mode === "motionvid" && !process.env.BLOB_READ_WRITE_TOKEN) problems.push("Blob storage is not connected; finished videos can't be stored.");
  const webhooks = mode === "motionvid" ? Boolean(process.env.MOTIONVID_WEBHOOK_SECRET) : false;
  if (mode === "motionvid" && !webhooks) problems.push("MOTIONVID_WEBHOOK_SECRET is not set — updates rely on polling only.");
  if (mode === "motionvid" && !process.env.CRON_SECRET) problems.push("CRON_SECRET is not set — the background check can't run.");
  const blocking = problems.filter((p) => !/polling only|background check/.test(p));
  const ready = mode !== "off" && blocking.length === 0;
  const gate = mode === "off" ? null : spendingDecision(mode, "generate");
  if (gate && !gate.ok) problems.push(`New jobs are blocked: there is no enforceable maximum cost. ${gate.reason}`);
  return { mode, ready, acceptingNewJobs: ready && Boolean(gate?.ok), webhooks, problems };
}

/** Instant generation is offered only when new jobs may actually be started; otherwise prompts go to the manual queue. */
export function videoProviderEnabled(): boolean {
  return providerHealth().acceptingNewJobs;
}

let cached: { key: string; service: VideoService } | null = null;

/** The configured service, or null when the integration is off or incomplete. */
export function getVideoService(): VideoService | null {
  const health = providerHealth();
  if (!health.ready) return null;
  const key = `${health.mode}:${health.webhooks}`;
  if (cached?.key === key) return cached.service;

  const base = siteUrl();
  let provider: VideoProvider;
  if (health.mode === "motionvid") {
    const res = (process.env.MOTIONVID_RESOLUTION ?? "1080p") as MotionvidResolution;
    provider = createMotionvidProvider({
      apiKey: process.env.MOTIONVID_API_KEY!,
      baseUrl: process.env.MOTIONVID_API_BASE_URL || undefined,
      resolution: MOTIONVID_RESOLUTIONS.includes(res) ? res : "1080p",
    });
  } else {
    provider = createMockProvider({ sampleUrl: `${base}/samples/compound.mp4` });
  }

  const secret = fileLinkSecret();
  const service = createVideoService({
    store: supabaseJobStore,
    provider,
    spending: spendingGuardFor(provider.name),
    webhookUrl: health.webhooks ? `${base}/api/webhooks/video` : null,
    notify: (subject, body) => notifyOps(subject, body, "video"),
    files: {
      linkFor(ref) {
        // Valid long enough for the provider to copy it when the job starts.
        const token = signFileLink(secret, ref.key, Math.floor(Date.now() / 1000) + 6 * 3600);
        const ext = ref.contentType === "image/png" ? "png" : ref.contentType === "image/webp" ? "webp" : "jpg";
        return `${base}/api/media/${token}/reference.${ext}`;
      },
      saveResult,
    },
    download: (url) => fetch(url, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(240_000) }),
  });
  cached = { key, service };
  return service;
}

export { fileLinkSecret, openResult };
