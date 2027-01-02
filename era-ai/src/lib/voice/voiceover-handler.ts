/**
 * POST /api/generate-voiceover (EPOCH-9 P0-4), with its dependencies injected so it can be tested. In order:
 *
 *   1. the plan includes voice (lib/plan-features.ts; admins and unlimited accounts pass, as everywhere);
 *   2. a signed-in customer (401 otherwise);
 *   3. a per-customer rate limit (VOICEOVER_PER_MINUTE a minute, lib/rate-limit.ts, the same limiter as the voice routes);
 *   4. the customer's resolved Epoch feature "voice" (features.ts resolveFeatures: EPOCH_FEATURES / their override,
 *      Epoch healthy, mode not off; admins only skip the unconfirmed-prices rule, exactly as in the /api/epoch routes);
 *   5. billed like the voice routes' speech: an epoch_jobs row of kind "speech" charged speechTenths(text) through the
 *      same wallet and ledger (server_epoch_gen_start), refunded in full if the voiceover fails.
 *
 * The free third-party fallback this route used to have is gone: it was unbilled, unmetered and handed vendor URLs
 * to the browser (P0-6). Without Era's engine the customer gets a clear "not available" instead.
 */
import { creditsLabel, displayCredits } from "../claude/credits.ts";
import type { EpochFeature } from "../epoch/features.ts";
import type { GenStore } from "../epoch/jobs.ts";
import { MAX_SPEECH_CHARS, speechTenths } from "../epoch/pricing.ts";

export const VOICEOVER_PER_MINUTE = 6;

export type VoiceoverAccount = { id: string; isAdmin: boolean; unlimited?: boolean };
export type VoiceoverMade = { bytes: Uint8Array; contentType: string; seconds: number; words: { word: string; start: number; end: number }[]; style: string | null };
export type VoiceoverRequest = { text: string; voice: string; language: string; style?: string; speed?: number };

export type VoiceoverDeps = {
  /** Plan gating: a response to send when the plan doesn't include voice, else null. */
  planGate: () => Promise<Response | null>;
  account: () => Promise<VoiceoverAccount | null>;
  features: (a: VoiceoverAccount) => Promise<readonly EpochFeature[]>;
  rateLimit: (key: string, max: number, windowMs: number) => { ok: boolean; retryAfter: number };
  store: Pick<GenStore, "start" | "finish">;
  /** Era's voice engine: null when it isn't configured; throws when it fails. */
  voiceover: (userId: string, req: VoiceoverRequest) => Promise<VoiceoverMade | null>;
  voiceId: (v: string | undefined) => string;
  detectLanguage: (text: string) => string;
  /** Era's storage, or null without one. */
  storage: () => { put: (key: string, bytes: Uint8Array, contentType: string) => Promise<unknown> } | null;
  storageKey: (userId: string, voice: string, salt: string) => string;
};

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
const UNAVAILABLE = "The voiceover couldn’t be made right now. Please try again in a minute.";

export function createVoiceoverHandler(d: VoiceoverDeps) {
  return async function POST(req: Request): Promise<Response> {
    const gated = await d.planGate();
    if (gated) return gated;
    const account = await d.account();
    if (!account) return json({ error: "Log in to use this.", code: "auth_required" }, 401);

    const busy = d.rateLimit(`voiceover:${account.id}`, VOICEOVER_PER_MINUTE, 60_000);
    if (!busy.ok) return json({ error: "Too many requests. Please wait a moment and try again." }, 429, { "Retry-After": String(busy.retryAfter) });

    const features = await d.features(account).catch(() => [] as EpochFeature[]);
    if (!features.includes("voice")) return json({ error: "Voiceovers aren’t available on your account yet.", code: "feature_unavailable" }, 404);

    let body: { text?: unknown; voice?: unknown; save?: unknown; style?: unknown; language?: unknown; speed?: unknown };
    try {
      const raw = await req.text();
      if (raw.length > 40_000) return json({ error: "Request too large." }, 413);
      body = (raw ? JSON.parse(raw) : {}) as typeof body;
    } catch {
      return json({ error: "Invalid request body." }, 400);
    }
    const text = (typeof body.text === "string" ? body.text : "").trim().slice(0, MAX_SPEECH_CHARS);
    if (!text) return json({ error: "Voiceover script text is required" }, 400);
    const voice = d.voiceId(typeof body.voice === "string" ? body.voice : undefined);
    const style = typeof body.style === "string" && body.style ? body.style.slice(0, 20) : undefined;
    const speed = typeof body.speed === "number" && Number.isFinite(body.speed) ? Math.min(1.4, Math.max(0.7, body.speed)) : undefined;
    const language = typeof body.language === "string" && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(body.language) ? body.language : d.detectLanguage(text);

    // Charge first (refunded below if anything fails), the same price as speech in the voice routes.
    const started = await d.store.start({
      userId: account.id, kind: "speech", credits: speechTenths(text), voiceId: null,
      params: { source: "voiceover", voice, language, chars: text.length, ...(style ? { style } : {}) },
    }).catch(() => null);
    if (!started) return json({ error: UNAVAILABLE }, 503);
    if (!started.ok) {
      if (started.error === "insufficient_credits") {
        const have = displayCredits(started.balance_tenths ?? 0);
        return json({ error: `This needs ${creditsLabel(started.required_tenths ?? 0)} and you have ${have.toLocaleString("en-US")}.`, code: "insufficient_credits", need: displayCredits(started.required_tenths ?? 0), have }, 402);
      }
      if (started.error === "payment_past_due") return json({ error: "Your last plan payment didn't go through, so new jobs are paused.", code: "payment_past_due" }, 402);
      return json({ error: UNAVAILABLE }, 503);
    }
    const jobId = started.job.id;
    const refund = (why: string) => d.store.finish(jobId, "failed", null, why).catch(() => null);

    let made: VoiceoverMade | null;
    try {
      made = await d.voiceover(account.id, { text, voice, language, ...(style ? { style } : {}), ...(speed !== undefined ? { speed } : {}) });
    } catch (e) {
      console.warn("voiceover: engine failed", e instanceof Error ? e.message : e);
      await refund("engine_failed");
      return json({ error: UNAVAILABLE }, 503);
    }
    if (!made) {
      await refund("engine_unconfigured");
      return json({ error: UNAVAILABLE }, 503);
    }

    const duration = Math.round(made.seconds * 100) / 100;
    const words = made.words.map((w) => ({ word: w.word, start: Math.round(w.start * 100) / 100, end: Math.round(w.end * 100) / 100 }));
    const transcriptLine = `[0.00–${duration.toFixed(2)}] ${words.map((w) => `${w.word}@${w.start.toFixed(2)}`).join(" ")}`;
    // Kept in the customer's storage and played from there: a long voiceover is too big to send back inline.
    let key: string | null = null;
    const storage = d.storage();
    try {
      if (storage) {
        key = d.storageKey(account.id, voice, `${text}|${style ?? ""}|${speed ?? ""}`);
        await storage.put(key, made.bytes, made.contentType);
      } else if (body.save === true) {
        await refund("storage_unavailable");
        return json({ error: "The voiceover couldn’t be saved right now." }, 503);
      }
    } catch {
      await refund("storage_failed");
      return json({ error: "The voiceover couldn’t be saved right now." }, 503);
    }
    await d.store.finish(jobId, "succeeded", { seconds: duration, voice, ...(key ? { key } : {}) }, null).catch(() => null);
    const audioUrl = key ? `/api/claude/asset?key=${encodeURIComponent(key)}` : `data:${made.contentType};base64,${Buffer.from(made.bytes).toString("base64")}`;
    return json({
      success: true, provider: "era-voice", credits: displayCredits(started.job.credits_tenths ?? 0), voice, voiceLabel: voice, style: made.style, text, duration, words, transcriptLine, audioUrl,
      ...(key ? { key } : {}),
    });
  };
}
