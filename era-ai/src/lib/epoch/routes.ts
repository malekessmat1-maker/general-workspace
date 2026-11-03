import { z } from "zod";
import type { JobRow } from "../claude/service.ts";
import { creditsLabel, displayCredits } from "../claude/credits.ts";
import { FEATURE_MIN_PLAN, UPGRADE_CODE, planAllows, upgradeMessage, type PlanFeature } from "../plan-features.ts";
import { rateLimit } from "../rate-limit.ts";
import { EpochError, friendlyEpochError, type EpochClient, type EpochLanguage } from "./client.ts";
import { transcriptFromText } from "./convert.ts";
import type { EpochFeature } from "./features.ts";
import { publicGenJob, type EpochGen, type GenJob, type GenKind, type GenStore, type StartRefusal } from "./jobs.ts";
import type { EpochRun } from "./planner.ts";
import { MAX_DUB_SECONDS, MAX_SPEECH_CHARS, dubTenths, speechTenths } from "./pricing.ts";
import { capped, sequentialReader } from "./stream.ts";
import { eventUpdate, eventUserId, verifySignature, type EpochEvent } from "./webhook.ts";

/**
 * The /api/epoch/* routes, written against injected dependencies so they can be tested without Next or a database
 * (route.ts files are thin wrappers, server.ts wires the real ones).
 *
 * Every call to Epoch goes from here with the service token and X-Epoch-User = the signed-in customer's id, never
 * from the browser, so a customer can only ever reach their own voices, assets and jobs on Epoch. Era's own job rows
 * are read with the owner's id too. A feature that isn't available answers 404 before anything is sent to Epoch.
 */

export type RouteAccount = { id: string; isAdmin: boolean; unlimited?: boolean };

export type RouteDeps = {
  account: () => Promise<RouteAccount | null>;
  features: (a: RouteAccount) => Promise<readonly EpochFeature[]>;
  /**
   * The customer's plan (take … studio, or null), for plan gating (lib/plan-features.ts): voice from Scene, dubbing
   * from Sequence, lip sync from Feature. Admins and unlimited accounts are never gated. Left out (tests), nothing is gated.
   */
  plan?: (a: RouteAccount) => Promise<string | null>;
  client: EpochClient;
  gen: EpochGen;
  store: GenStore;
  /** The customer's own VIVI job, or null (another customer's reads as null). */
  claudeJob: (id: string, userId: string) => Promise<JobRow | null>;
  thread: (exportId: string, userId: string) => Promise<JobRow[] | null>;
  run: (jobId: string) => Promise<EpochRun | null>;
  /** Work after the response is sent (Next's after()). */
  later: (fn: () => Promise<void>) => void;
  webhookSecrets: () => string[];
  nowSeconds?: () => number;
  siteUrl?: string;
};

const NO_STORE = { "Cache-Control": "private, no-store" };
export const MAX_RECORDING_BYTES = 4_000_000; // ~10 s of speech is well under 1 MB; Vercel functions take ≤ 4.5 MB
const MAX_WEBHOOK_BYTES = 1_000_000;

const json = (body: unknown, status = 200, headers: Record<string, string> = NO_STORE) => Response.json(body, { status, headers });
const err = (status: number, message: string, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);
const notFound = () => err(404, "Not found.");

function sameOrigin(req: Request, siteUrl?: string): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host || origin === siteUrl;
  } catch {
    return false;
  }
}

function limited(req: Request, bucket: string, userId: string, max: number): Response | null {
  const r = rateLimit(`epoch-${bucket}:${userId}`, max, 60_000);
  return r.ok ? null : json({ error: "Too many requests. Please wait a moment and try again." }, 429, { ...NO_STORE, "Retry-After": String(r.retryAfter) });
}

async function body<T>(req: Request, schema: z.ZodType<T>, max = 4_000): Promise<T | Response> {
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > max) return err(413, "Request too large.");
    raw = JSON.parse(text);
  } catch {
    return err(400, "Invalid request body.");
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : err(400, parsed.error.issues[0]?.message ?? "Invalid request.");
}

function refusal(r: StartRefusal): Response {
  if (r.error === "insufficient_credits") {
    // Display credits (lib/claude/credits.ts): 10 stored tenths = 40 credits.
    const need = displayCredits(r.required_tenths ?? 0);
    const have = displayCredits(r.balance_tenths ?? 0);
    return err(402, `This needs ${creditsLabel(r.required_tenths ?? 0)} and you have ${have.toLocaleString("en-US")}.`, { code: "insufficient_credits", need, have });
  }
  if (r.error === "payment_past_due") return err(402, "Your last plan payment didn't go through, so new jobs are paused.", { code: "payment_past_due" });
  return notFound();
}

const FEATURE_FOR_KIND: Record<GenKind, EpochFeature> = { voice: "voice", speech: "voice", dub: "dub", export: "export" };
const voiceIdSchema = z.coerce.number().int().positive().max(2_147_483_647);
/** Browser recordings (MediaRecorder) in a type Epoch's ingest accepts: Epoch takes WebM as video/webm. */
const RECORDING_TYPES: Record<string, { type: string; ext: string }> = {
  "audio/webm": { type: "video/webm", ext: "webm" },
  "video/webm": { type: "video/webm", ext: "webm" },
  "audio/mp4": { type: "audio/mp4", ext: "m4a" },
  "video/mp4": { type: "video/mp4", ext: "mp4" },
  "audio/mpeg": { type: "audio/mpeg", ext: "mp3" },
  "audio/wav": { type: "audio/wav", ext: "wav" },
  "audio/x-wav": { type: "audio/x-wav", ext: "wav" },
  "audio/aac": { type: "audio/aac", ext: "aac" },
};

export function createEpochRoutes(d: RouteDeps) {
  let languageCache: { at: number; list: EpochLanguage[] } | null = null;

  /** The signed-in customer, if the feature is available to them; otherwise the response to send. */
  async function gate(req: Request, feature: EpochFeature | readonly EpochFeature[], write = false): Promise<{ account: RouteAccount; features: readonly EpochFeature[] } | Response> {
    if (write && !sameOrigin(req, d.siteUrl)) return err(403, "Cross-site request blocked.");
    const account = await d.account();
    if (!account) return err(401, "Log in first.", { code: "auth_required" });
    const features = await d.features(account).catch(() => [] as EpochFeature[]);
    const wanted = Array.isArray(feature) ? feature : [feature];
    if (!wanted.some((f) => features.includes(f))) return notFound();
    return { account, features };
  }

  /** Whether the customer's plan includes a feature (always, for admins and unlimited accounts, or without a plan lookup). */
  async function planOk(account: RouteAccount, feature: PlanFeature): Promise<boolean> {
    if (!d.plan || account.isAdmin || account.unlimited) return true;
    return planAllows(await d.plan(account).catch(() => null), feature);
  }

  /** A 403 with an upgrade message when the plan doesn't include the feature, else null. */
  async function planBlock(account: RouteAccount, feature: PlanFeature): Promise<Response | null> {
    if (await planOk(account, feature)) return null;
    return err(403, upgradeMessage(feature), { code: UPGRADE_CODE, feature, plan: FEATURE_MIN_PLAN[feature] });
  }

  async function languages(userId: string): Promise<EpochLanguage[]> {
    if (languageCache && Date.now() - languageCache.at < 3_600_000) return languageCache.list;
    const list = await d.client.languages(userId);
    languageCache = { at: Date.now(), list };
    return list;
  }

  async function ownVoiceReady(userId: string, voiceId: number): Promise<Response | null> {
    try {
      const v = await d.client.voice(userId, voiceId);
      if (!v.verified || v.revoked_at) return err(409, "That voice isn't verified yet, or it was deleted.", { code: "voice_not_ready" });
      return null;
    } catch (e) {
      return epochFailure(e);
    }
  }

  function epochFailure(e: unknown): Response {
    const status = e instanceof EpochError ? (e.status === 404 ? 404 : e.status === 429 ? 429 : e.status >= 500 || e.status === 401 || e.status === 403 ? 503 : 422) : 503;
    return err(status, friendlyEpochError(e), { code: e instanceof EpochError ? e.code : "unavailable" });
  }

  /** The Epoch timeline a VIVI plan can be exported from: Epoch planned it, and it's the latest plan of its chat. */
  async function exportableTimeline(job: JobRow, userId: string): Promise<string | null> {
    if (job.status !== "succeeded" || job.job_type === "analysis") return null;
    const run = await d.run(job.id).catch(() => null);
    if (!run || run.user_id !== userId || run.status !== "ok" || !run.used || !run.epoch_timeline_id) return null;
    const thread = (await d.thread(job.parent_job_id ?? job.id, userId).catch(() => null)) ?? [];
    const latest = thread.filter((j) => j.status === "succeeded" && j.job_type !== "analysis").sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
    return latest?.id === job.id ? run.epoch_timeline_id : null;
  }

  async function rootOf(job: JobRow, userId: string): Promise<JobRow | null> {
    return job.parent_job_id ? d.claudeJob(job.parent_job_id, userId) : job;
  }

  function dubbable(root: JobRow | null): { seconds: number } | null {
    if (!root?.input.media?.key || !root.input.transcript) return null;
    const t = transcriptFromText(root.input.transcript);
    return t && t.duration > 0 ? { seconds: t.duration } : null;
  }

  return {
    // ── languages ──
    async languages(req: Request): Promise<Response> {
      const g = await gate(req, ["languages"]);
      if (g instanceof Response) return g;
      try {
        return json({ languages: await languages(g.account.id) }, 200, { "Cache-Control": "private, max-age=600" });
      } catch (e) {
        return epochFailure(e);
      }
    },

    // ── voices ──
    async consentScript(req: Request): Promise<Response> {
      const g = await gate(req, "voice");
      if (g instanceof Response) return g;
      const blocked = await planBlock(g.account, "voice");
      if (blocked) return blocked;
      const q = new URL(req.url).searchParams;
      const name = (q.get("name") ?? "").trim();
      const language = (q.get("language") ?? "en").trim();
      if (name.length < 1 || name.length > 80) return err(400, "Give your voice a name (up to 80 characters).");
      if (!/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(language)) return err(400, "Pick a language.");
      try {
        const s = await d.client.consentScript(g.account.id, { voiceName: name, language });
        return json({ voiceName: s.voice_name, language: s.language, script: s.script, challenge: s.challenge, expiresAt: s.expires_at, tips: s.tips ?? null });
      } catch (e) {
        return epochFailure(e);
      }
    },

    async listVoices(req: Request): Promise<Response> {
      const g = await gate(req, "voice");
      if (g instanceof Response) return g;
      try {
        const [voices, jobs] = await Promise.all([d.client.voices(g.account.id), d.store.list(g.account.id, { kind: "voice" }).catch(() => [] as GenJob[])]);
        return json({ voices, jobs: jobs.map(publicGenJob) });
      } catch (e) {
        return epochFailure(e);
      }
    },

    /**
     * The consent recording, streamed through to Epoch (never buffered whole): raw audio body, Content-Length,
     * X-Voice-Challenge from the consent script. Then the voice is created; Epoch verifies the recording reads the
     * script in the background.
     */
    async createVoice(req: Request): Promise<Response> {
      const g = await gate(req, "voice", true);
      if (g instanceof Response) return g;
      const blocked = await planBlock(g.account, "voice");
      if (blocked) return blocked;
      const busy = limited(req, "voice", g.account.id, 5);
      if (busy) return busy;
      const challenge = req.headers.get("x-voice-challenge") ?? "";
      if (challenge.length < 10 || challenge.length > 4000) return err(400, "Get the script first, then record it.");
      const size = Number(req.headers.get("content-length") ?? "0");
      if (!Number.isInteger(size) || size <= 0) return err(411, "The recording's size is missing.");
      if (size > MAX_RECORDING_BYTES) return err(413, "That recording is too long. Read the script once, about 10 seconds.");
      const base = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      const kind = RECORDING_TYPES[base];
      if (!kind) return err(415, "That recording format isn't supported. Try another browser.");
      if (!req.body) return err(400, "The recording is empty.");
      const stream = capped(req.body, size);
      try {
        const asset = await d.client.upload(g.account.id, { name: `consent-recording.${kind.ext}`, size, contentType: kind.type, read: sequentialReader(async () => stream) });
        const ready = await d.client.waitReady(g.account.id, asset.id, { timeoutMs: 90_000, everyMs: 1_500 });
        const v = await d.client.createVoice(g.account.id, { challenge, recordingAssetId: ready.id });
        const { job_id: epochJobId, ...voice } = v;
        // Era's record of the verification job, so its webhook (or a poll) reaches the page. Free.
        const started = await d.store.start({ userId: g.account.id, kind: "voice", credits: 0, params: { voiceName: voice.voice_name, language: voice.language }, voiceId: voice.id }).catch(() => null);
        let job: GenJob | null = null;
        if (started?.ok) {
          await d.store.submitted(started.job.id, epochJobId).catch(() => undefined);
          job = { ...started.job, status: "running", epoch_job_id: epochJobId };
        }
        return json({ voice, job: job ? publicGenJob(job) : null }, 202);
      } catch (e) {
        return epochFailure(e);
      }
    },

    async getVoice(req: Request, rawId: string): Promise<Response> {
      const g = await gate(req, "voice");
      if (g instanceof Response) return g;
      const id = voiceIdSchema.safeParse(rawId);
      if (!id.success) return notFound();
      try {
        return json({ voice: await d.client.voice(g.account.id, id.data) });
      } catch (e) {
        return epochFailure(e);
      }
    },

    /** Deleting a voice withdraws consent: Epoch won't use it again and deletes its sample. */
    async deleteVoice(req: Request, rawId: string): Promise<Response> {
      const g = await gate(req, "voice", true);
      if (g instanceof Response) return g;
      const id = voiceIdSchema.safeParse(rawId);
      if (!id.success) return notFound();
      try {
        await d.client.deleteVoice(g.account.id, id.data);
        console.info(JSON.stringify({ evt: "epoch_voice_deleted", user: g.account.id, voice: id.data }));
        return new Response(null, { status: 204 });
      } catch (e) {
        return epochFailure(e);
      }
    },

    async speech(req: Request, rawId: string): Promise<Response> {
      const g = await gate(req, "voice", true);
      if (g instanceof Response) return g;
      const blocked = await planBlock(g.account, "voice");
      if (blocked) return blocked;
      const busy = limited(req, "speech", g.account.id, 10);
      if (busy) return busy;
      const id = voiceIdSchema.safeParse(rawId);
      if (!id.success) return notFound();
      const b = await body(req, z.object({ text: z.string().trim().min(1, "Type something to say.").max(MAX_SPEECH_CHARS, `Up to ${MAX_SPEECH_CHARS} characters.`), language: z.string().trim().min(2).max(16) }), 30_000);
      if (b instanceof Response) return b;
      const notReady = await ownVoiceReady(g.account.id, id.data);
      if (notReady) return notReady;
      const started = await d.store.start({ userId: g.account.id, kind: "speech", credits: speechTenths(b.text), params: { text: b.text, language: b.language }, voiceId: id.data });
      if (!started.ok) return refusal(started);
      const job = await d.gen.runSpeech(started.job);
      return json({ job: publicGenJob(job) }, job.status === "failed" ? 422 : 202);
    },

    // ── dubs ──
    async dub(req: Request): Promise<Response> {
      const g = await gate(req, "dub", true);
      if (g instanceof Response) return g;
      const blocked = await planBlock(g.account, "dub");
      if (blocked) return blocked;
      const busy = limited(req, "dub", g.account.id, 5);
      if (busy) return busy;
      const b = await body(req, z.object({
        jobId: z.uuid(), voiceId: voiceIdSchema, language: z.string().trim().min(2).max(16),
        lipsync: z.boolean().default(false), confirmOwnFace: z.boolean().default(false),
        requestId: z.string().regex(/^[A-Za-z0-9_-]{8,80}$/).optional(),
      })); // prettier-ignore
      if (b instanceof Response) return b;
      if (b.lipsync && !g.features.includes("lipsync")) return err(403, "Lip sync isn't available on your account.");
      if (b.lipsync) {
        const lipBlocked = await planBlock(g.account, "lipsync");
        if (lipBlocked) return lipBlocked;
      }
      if (b.lipsync && !b.confirmOwnFace) {
        return err(422, "Lip sync is only for footage of yourself, or of someone whose written consent you have. Tick the box to confirm.", { code: "confirm_own_face" });
      }
      const job = await d.claudeJob(b.jobId, g.account.id);
      if (!job || job.status !== "succeeded") return notFound();
      const root = await rootOf(job, g.account.id);
      const src = dubbable(root);
      if (!root || !src) return err(409, "Only edits of uploaded, transcribed footage can be dubbed.", { code: "no_footage" });
      if (src.seconds > MAX_DUB_SECONDS) return err(422, "Dub up to 10 minutes at a time.", { code: "too_long" });
      try {
        const lang = (await languages(g.account.id)).find((l) => l.code === b.language);
        if (!lang?.dub || (b.lipsync && lang.lip_sync === false)) return err(422, "That language isn't available for dubbing yet.", { code: "language_not_supported" });
      } catch (e) {
        return epochFailure(e);
      }
      const notReady = await ownVoiceReady(g.account.id, b.voiceId);
      if (notReady) return notReady;
      const started = await d.store.start({
        userId: g.account.id, kind: "dub", credits: dubTenths(src.seconds, b.lipsync), sourceJobId: job.id, voiceId: b.voiceId, requestId: b.requestId ?? null,
        params: { voiceId: b.voiceId, language: b.language, lipsync: b.lipsync, confirmOwnFace: b.confirmOwnFace, seconds: Math.round(src.seconds * 100) / 100 },
      }); // prettier-ignore
      if (!started.ok) return refusal(started);
      if (!started.duplicate) {
        const run = await d.run(root.id).catch(() => null);
        d.later(() => d.gen.runDub(started.job, root, run));
      }
      return json({ job: publicGenJob(started.job) }, started.duplicate ? 200 : 202);
    },

    // ── exports through Epoch ──
    async createExport(req: Request): Promise<Response> {
      const g = await gate(req, "export", true);
      if (g instanceof Response) return g;
      const busy = limited(req, "export", g.account.id, 10);
      if (busy) return busy;
      const b = await body(req, z.object({ jobId: z.uuid() }));
      if (b instanceof Response) return b;
      const job = await d.claudeJob(b.jobId, g.account.id);
      if (!job) return notFound();
      const timelineId = await exportableTimeline(job, g.account.id);
      if (!timelineId) return err(409, "Only the latest plan Era's engine made can be exported with it.", { code: "not_exportable" });
      const open = (await d.store.list(g.account.id, { sourceJobId: job.id, kind: "export" })).find((j) => j.status !== "failed");
      if (open) return json({ job: publicGenJob(await d.gen.refresh(open)) });
      const started = await d.store.start({ userId: g.account.id, kind: "export", credits: 0, sourceJobId: job.id, params: { timelineId } });
      if (!started.ok) return refusal(started);
      const out = await d.gen.runExport(started.job, timelineId);
      return json({ job: publicGenJob(out) }, out.status === "failed" ? 422 : 202);
    },

    // ── jobs ──
    /** The Epoch jobs of one VIVI plan (dubs, exports) and what can be started from it. */
    async listJobs(req: Request): Promise<Response> {
      const g = await gate(req, ["dub", "export"]);
      if (g instanceof Response) return g;
      const sourceJobId = new URL(req.url).searchParams.get("sourceJobId");
      if (!z.uuid().safeParse(sourceJobId).success) return err(400, "Say which plan.");
      const job = await d.claudeJob(sourceJobId!, g.account.id);
      if (!job) return notFound();
      const [rows, timeline, root] = await Promise.all([
        d.store.list(g.account.id, { sourceJobId: job.id }),
        g.features.includes("export") ? exportableTimeline(job, g.account.id) : Promise.resolve(null),
        g.features.includes("dub") ? rootOf(job, g.account.id) : Promise.resolve(null),
      ]);
      const visible = rows.filter((r) => g.features.includes(FEATURE_FOR_KIND[r.kind]));
      const src = dubbable(root);
      const [dubPlan, lipPlan] = await Promise.all([planOk(g.account, "dub"), planOk(g.account, "lipsync")]);
      const dubReady = g.features.includes("dub") && job.status === "succeeded" && Boolean(src) && src!.seconds <= MAX_DUB_SECONDS;
      return json({
        jobs: (await Promise.all(visible.map((r) => d.gen.refresh(r)))).map(publicGenJob),
        canExport: Boolean(timeline),
        canDub: dubReady && dubPlan,
        dubSeconds: src?.seconds ?? null,
        lipsync: g.features.includes("lipsync") && lipPlan,
        /** Shown instead of the dub button when the plan doesn't include it (code plan_upgrade_required). */
        dubUpgrade: dubReady && !dubPlan ? upgradeMessage("dub") : null,
        lipsyncUpgrade: g.features.includes("lipsync") && dubPlan && !lipPlan ? upgradeMessage("lipsync") : null,
      });
    },

    async getJob(req: Request, id: string): Promise<Response> {
      const account = await d.account();
      if (!account) return err(401, "Log in first.", { code: "auth_required" });
      if (!z.uuid().safeParse(id).success) return notFound();
      const row = await d.store.get(id, account.id);
      if (!row) return notFound();
      const features = await d.features(account).catch(() => [] as EpochFeature[]);
      if (!features.includes(FEATURE_FOR_KIND[row.kind])) return notFound();
      return json({ job: publicGenJob(await d.gen.refresh(row)) });
    },

    /** The result: a fresh signed link to the exported MP4, or the dub's preview. Only the owner's, only when done. */
    async download(req: Request, id: string): Promise<Response> {
      const account = await d.account();
      if (!account) return err(401, "Log in first.", { code: "auth_required" });
      if (!z.uuid().safeParse(id).success) return notFound();
      const row = await d.store.get(id, account.id);
      if (!row || row.status !== "succeeded" || !row.epoch_job_id) return notFound();
      const features = await d.features(account).catch(() => [] as EpochFeature[]);
      if (!features.includes(FEATURE_FOR_KIND[row.kind])) return notFound();
      try {
        let url: string | null = null;
        if (row.kind === "export") url = await d.client.exportDownloadUrl(account.id, row.epoch_job_id);
        else {
          const assetId = (row.result as { asset_id?: unknown } | null)?.asset_id;
          if (typeof assetId === "string") {
            const a = await d.client.asset(account.id, assetId);
            const links = a.derived ?? {};
            url = a.download_url ?? links.proxy ?? links.preview ?? null;
          }
        }
        if (!url || !/^https?:\/\//.test(url)) return err(409, "There's no preview of this yet.", { code: "no_preview" });
        return new Response(null, { status: 302, headers: { Location: url, ...NO_STORE } });
      } catch (e) {
        return epochFailure(e);
      }
    },

    /**
     * Speech in the customer's voice, for the page's <audio> player: a fresh 15-minute link from Epoch on every
     * request (when they press play), never stored. Only the owner's speech job, only with `voice` available.
     */
    async audio(req: Request, id: string): Promise<Response> {
      const account = await d.account();
      if (!account) return err(401, "Log in first.", { code: "auth_required" });
      if (!z.uuid().safeParse(id).success) return notFound();
      const row = await d.store.get(id, account.id);
      if (!row || row.kind !== "speech" || row.status !== "succeeded") return notFound();
      const features = await d.features(account).catch(() => [] as EpochFeature[]);
      if (!features.includes("voice")) return notFound();
      const assetId = (row.result as { asset_id?: unknown } | null)?.asset_id;
      if (typeof assetId !== "string") return notFound();
      try {
        const a = await d.client.asset(account.id, assetId);
        if (!a.download_url || !/^https?:\/\//.test(a.download_url)) return err(409, "This audio isn't ready yet.", { code: "no_audio" });
        return new Response(null, { status: 302, headers: { Location: a.download_url, ...NO_STORE } });
      } catch (e) {
        return epochFailure(e);
      }
    },

    // ── webhooks ──
    /**
     * Epoch's signed events. Verified against the raw body with EPOCH_WEBHOOK_SECRET (several allowed, comma
     * separated), handled once per Epoch-Event-Id. 2xx tells Epoch to stop retrying; a 5xx (database down) makes it
     * retry later, and since the event and its update are one transaction a retry is applied, not dropped.
     */
    async webhook(req: Request): Promise<Response> {
      const secrets = d.webhookSecrets();
      if (!secrets.length) return notFound();
      const declared = Number(req.headers.get("content-length") ?? "0");
      if (declared > MAX_WEBHOOK_BYTES) return err(413, "Too large.");
      const raw = new Uint8Array(await req.arrayBuffer());
      if (raw.byteLength > MAX_WEBHOOK_BYTES) return err(413, "Too large.");
      const check = verifySignature(raw, req.headers.get("epoch-signature"), secrets, d.nowSeconds?.());
      if (!check.ok) return err(400, "Invalid signature.", { code: check.code });
      let event: EpochEvent;
      try {
        event = JSON.parse(new TextDecoder().decode(raw)) as EpochEvent;
      } catch {
        return err(400, "Invalid payload.");
      }
      if (typeof event?.id !== "string" || !/^[A-Za-z0-9_.:-]{1,120}$/.test(event.id) || typeof event.type !== "string" || event.type.length > 80) return err(400, "Invalid payload.");
      const headerId = req.headers.get("epoch-event-id");
      if (headerId && headerId !== event.id) return err(400, "Event id mismatch.");
      const u = eventUpdate(event);
      try {
        const r = await d.store.event({ eventId: event.id, type: event.type, epochJobId: u?.epochJobId ?? null, status: u?.status ?? null, result: u?.result ?? null,
                                        error: u?.error ?? null, progress: u?.progress ?? null, userId: eventUserId(event) }); // prettier-ignore
        if (r.mismatch) console.warn(JSON.stringify({ evt: "epoch_webhook_user_mismatch", event: event.id, type: event.type }));
        return json({ ok: true, duplicate: r.duplicate, matched: r.matched });
      } catch (e) {
        console.error("[epoch/webhook] couldn't record event:", (e as Error).message);
        return err(500, "Try again later.");
      }
    },
  };
}

export type EpochRoutes = ReturnType<typeof createEpochRoutes>;
