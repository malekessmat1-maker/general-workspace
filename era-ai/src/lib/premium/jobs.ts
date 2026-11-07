import { displayCredits } from "../claude/credits.ts";
import { buildInput, type ShotProvider } from "./config.ts";
import { FalError, friendlyShotError, transientFal, type FalClient } from "./fal.ts";
import { SHOT_TIERS, composeShotPrompt, type ShotAspect, type ShotPresetId, type ShotTemplateId, type ShotTier } from "./tiers.ts";

/**
 * Era's premium AI video shots (convex/rpc/premium.ts). Credits are charged when the row is created and refunded once
 * if the shot fails. After the response is sent, the shot is submitted to the provider (after()); its state is then
 * read from the provider whenever the owner reads the shot and it has had no news for STALE_MS (polling on read, as
 * the Epoch jobs do without a webhook). A finished video is copied into Era's storage at once (the provider keeps it
 * about an hour), at results/<uid>/shots/<id>.mp4.
 */

export type ShotStatus = "preparing" | "running" | "succeeded" | "failed";

export type PremiumShot = {
  id: string;
  user_id: string;
  tier: ShotTier;
  model: string;
  /** The customer's own text (the camera move's direction is added when it's sent: composeShotPrompt). */
  prompt: string;
  image_key: string | null;
  /** Camera move and template ids (tiers.ts); missing on shots made before they existed. */
  preset?: ShotPresetId | null;
  template?: ShotTemplateId | null;
  aspect: ShotAspect;
  duration_s: number;
  audio: boolean;
  status: ShotStatus;
  provider_request_id: string | null;
  status_url: string | null;
  response_url: string | null;
  credits_tenths: number;
  cost_micro: number;
  refunded: boolean;
  result_key: string | null;
  result_bytes: number | null;
  error: string | null;
  client_request_id: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
};

export type ShotRefusalCode = "insufficient_credits" | "payment_past_due" | "not_found" | "too_many_in_flight" | "high_demand";
export type ShotRefusal = { ok: false; error: ShotRefusalCode; balance_tenths?: number; required_tenths?: number; limit?: number };
export type ShotStartResult = { ok: true; shot: PremiumShot; duplicate?: boolean; balance_tenths?: number | null } | ShotRefusal;

export type ShotSpend = {
  day: string; month: string; today_usd: number; today_count: number; today_failed: number; month_usd: number; month_count: number; month_failed: number;
  in_flight: number; recent_errors: string[];
};

export type ShotStore = {
  /** Claims a one-time sweep token from the Convex cron (true once). */
  claimSweep: (token: string) => Promise<boolean>;
  /** Unfinished shots, least recently updated first. */
  open: (limit: number) => Promise<PremiumShot[]>;
  start(a: {
    userId: string; tier: ShotTier; model: string; prompt: string; imageKey: string | null; aspect: ShotAspect; durationS: number; costUsd: number;
    dailyCapUsd: number; monthlyCapUsd: number; requestId: string | null; preset: ShotPresetId | null; template: ShotTemplateId | null;
  }): Promise<ShotStartResult>;
  submitted(id: string, s: { requestId: string; statusUrl: string; responseUrl: string | null }): Promise<void>;
  /** A lease on a stale shot: true when this caller moved updated_at forward from the value it read. */
  touch(id: string, updatedAt: string): Promise<boolean>;
  /** Terminal state; a failed shot's credits are refunded once. A shot already finished is left as it is. */
  finish(id: string, status: "succeeded" | "failed", result: { key: string; bytes: number } | null, error: string | null): Promise<PremiumShot | null>;
  /** Only the owner's shot: another customer's id reads as null. */
  get(id: string, userId: string): Promise<PremiumShot | null>;
  list(userId: string, limit?: number): Promise<PremiumShot[]>;
  spend(): Promise<ShotSpend>;
};

/** After this long without news, reading a running shot asks the provider. */
export const STALE_MS = 8_000;
/** A shot not finished this long after it was created is failed and refunded. */
export const SHOT_TIMEOUT_MS = 15 * 60_000;
/** The largest video Era keeps (a 10 s 1080p shot is ~10–40 MB). */
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
/** How long the start image link given to the provider stays valid. */
export const IMAGE_URL_SECONDS = 60 * 60;

export const isTerminal = (s: ShotStatus) => s === "succeeded" || s === "failed";
export const shotKey = (userId: string, shotId: string) => `results/${userId}/shots/${shotId}.mp4`;

export type ShotDeps = {
  /** The video provider: fal's client, or Epoch's (epoch-video.ts) with the same interface. */
  fal: FalClient;
  /** Which provider ``fal`` is (picks the model ids). Default fal. */
  provider?: ShotProvider;
  store: ShotStore;
  /** Stores the finished video (getStorage().put). */
  put: (key: string, body: Uint8Array, contentType: string) => Promise<void>;
  /** What the provider gets for a stored start image (a short-lived link or a data URI: image.ts), or null when it can't be read. */
  imageUrl: (key: string) => Promise<string | null>;
  now?: () => number;
  /** How long a shot may take before it's failed and refunded (default SHOT_TIMEOUT_MS; Epoch's cold starts take longer). */
  timeoutMs?: number;
  maxBytes?: number;
  log?: (evt: Record<string, unknown>) => void;
};

export function createShotJobs(deps: ShotDeps) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? ((e) => console.info(JSON.stringify(e)));
  const fail = async (shot: PremiumShot, message: string, err?: unknown) => {
    log({ evt: "premium_shot_failed", shot: shot.id, code: err instanceof FalError ? err.code : err ? "error" : "timeout", detail: err instanceof Error ? err.message.slice(0, 300) : undefined });
    return (await deps.store.finish(shot.id, "failed", null, message).catch(() => null)) ?? { ...shot, status: "failed" as const, error: message };
  };

  /** Copies the finished video into storage and finishes the shot. */
  async function complete(shot: PremiumShot): Promise<PremiumShot> {
    if (!shot.response_url) throw new FalError(200, "bad_response", "no result URL was returned for this request");
    const video = await deps.fal.result(shot.response_url);
    if (video.fileSize !== null && video.fileSize > (deps.maxBytes ?? MAX_VIDEO_BYTES)) throw new FalError(413, "too_large", "video too large");
    const bytes = await deps.fal.download(video.url, deps.maxBytes ?? MAX_VIDEO_BYTES);
    const key = shotKey(shot.user_id, shot.id);
    await deps.put(key, bytes, "video/mp4");
    log({ evt: "premium_shot_stored", shot: shot.id, bytes: bytes.byteLength });
    return (await deps.store.finish(shot.id, "succeeded", { key, bytes: bytes.byteLength }, null)) ?? { ...shot, status: "succeeded", result_key: key, result_bytes: bytes.byteLength };
  }

  return {
    /** Background step: the shot goes to the provider. Any failure fails the shot and refunds it. */
    async submit(shot: PremiumShot): Promise<PremiumShot> {
      if (shot.status !== "preparing") return shot;
      try {
        let imageUrl: string | null = null;
        if (shot.image_key) {
          imageUrl = await deps.imageUrl(shot.image_key);
          if (!imageUrl) return fail(shot, "The start image couldn't be read. Your credits were returned.");
        }
        const { model, input } = buildInput({ tier: shot.tier, prompt: composeShotPrompt(shot.prompt, shot.preset), durationS: shot.duration_s, aspect: shot.aspect, imageUrl, provider: deps.provider });
        const r = await deps.fal.submit(model, input);
        await deps.store.submitted(shot.id, r);
        log({ evt: "premium_shot_submitted", shot: shot.id, tier: shot.tier });
        return { ...shot, status: "running", provider_request_id: r.requestId, status_url: r.statusUrl, response_url: r.responseUrl, updated_at: new Date(now()).toISOString() };
      } catch (err) {
        return fail(shot, friendlyShotError(err), err);
      }
    },

    /**
     * Polling on read. Never throws: on a passing problem the shot is returned as it was (the next read asks again);
     * a refusal or a lost request fails it (refunded), and so does SHOT_TIMEOUT_MS without a result.
     */
    async refresh(shot: PremiumShot): Promise<PremiumShot> {
      if (isTerminal(shot.status)) return shot;
      const expired = now() - Date.parse(shot.created_at) > (deps.timeoutMs ?? SHOT_TIMEOUT_MS);
      const tooLong = "This took too long. Your credits were returned.";
      if (shot.status === "preparing" || !shot.status_url) return expired ? fail(shot, tooLong) : shot;
      if (!expired && now() - Date.parse(shot.updated_at) < STALE_MS) return shot;
      if (!(await deps.store.touch(shot.id, shot.updated_at).catch(() => false))) return shot; // another reader is asking
      try {
        const s = await deps.fal.status(shot.status_url);
        if (s.status === "COMPLETED") return await complete(shot);
        return expired ? fail(shot, tooLong) : { ...shot, updated_at: new Date(now()).toISOString() };
      } catch (err) {
        if (transientFal(err) && !expired) {
          log({ evt: "premium_shot_poll_retry", shot: shot.id, code: err instanceof FalError ? err.code : "error" });
          return shot;
        }
        return fail(shot, expired && transientFal(err) ? tooLong : friendlyShotError(err), err);
      }
    },
  };
}

export type ShotJobs = ReturnType<typeof createShotJobs>;

/** What a customer sees of a shot: the tier's name and the price, never the model or the provider's ids. */
export function publicShot(s: PremiumShot) {
  return {
    id: s.id,
    tier: s.tier,
    tierLabel: SHOT_TIERS[s.tier]?.label ?? "Premium",
    prompt: s.prompt,
    preset: s.preset ?? null,
    template: s.template ?? null,
    startImage: Boolean(s.image_key),
    aspect: s.aspect,
    durationS: s.duration_s,
    audio: s.audio,
    status: s.status,
    /** Display credits (lib/claude/credits.ts). */
    credits: displayCredits(s.credits_tenths),
    refunded: s.refunded,
    error: s.status === "failed" ? s.error : null,
    fileUrl: s.status === "succeeded" && s.result_key ? `/api/premium/shots/${s.id}/file` : null,
    resultKey: s.status === "succeeded" ? s.result_key : null,
    bytes: s.status === "succeeded" ? s.result_bytes : null,
    createdAt: s.created_at,
    finishedAt: s.finished_at,
  };
}

export type PublicShot = ReturnType<typeof publicShot>;
