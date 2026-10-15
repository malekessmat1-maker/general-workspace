import type { SpendingGuard } from "../billing/capabilities.ts";
import { ProviderRejected, ProviderUncertain, type ProviderImage, type ProviderSnapshot, type VideoProvider } from "./provider.ts";
import type { FailureCode, JobKind, JobStatus, JobStore, NewJob, ReferenceImage, ServerJob } from "./types.ts";

/**
 * Orchestrates a job's life: submit once, follow progress (webhook first,
 * bounded polling as the fallback), copy the finished file into Era storage
 * byte-for-byte, refund on failure, and chain further edits as new versions.
 *
 * Safety rules:
 *  - a job is claimed (compare-and-set) before it is sent, so two workers can
 *    never send it twice;
 *  - it is re-sent automatically only when the provider clearly refused it
 *    without accepting (busy / rate limited);
 *  - any doubt about whether it was received → `needs_attention`, never re-sent;
 *  - nothing billable is sent unless the spending guard allows that operation
 *    (see lib/billing/capabilities.ts). Following jobs already sent is always allowed.
 */

export type FileAccess = {
  /** A short-lived public link to a private upload, for the provider to fetch. */
  linkFor(ref: ReferenceImage): string;
  /** Stores the finished file unchanged; returns its size in bytes. */
  saveResult(key: string, body: ReadableStream<Uint8Array>, contentType: string): Promise<number>;
};

export type ServiceDeps = {
  store: JobStore;
  provider: VideoProvider;
  /** Decides whether a billable request may be sent at all. Required: there is no default. */
  spending: SpendingGuard;
  files: FileAccess;
  /** Fetches the provider's finished file (server-side). */
  download: (url: string) => Promise<Response>;
  webhookUrl: string | null;
  notify?: (subject: string, body: string) => Promise<void>;
  now?: () => Date;
  limits?: Partial<Limits>;
};

type Limits = {
  /** Unfinished jobs one customer may have at once. */
  activeJobs: number;
  /** Times we re-send after a clear "busy" refusal before giving up. */
  maxSubmitAttempts: number;
  /** After this long without a result a job is flagged for a person to check. */
  maxJobMinutes: number;
  maxDeliveryAttempts: number;
  minPollSeconds: number;
  maxPollSeconds: number;
};

const DEFAULT_LIMITS: Limits = { activeJobs: 3, maxSubmitAttempts: 8, maxJobMinutes: 45, maxDeliveryAttempts: 5, minPollSeconds: 15, maxPollSeconds: 300 };

const POLLABLE: readonly JobStatus[] = ["queued", "in_progress", "needs_attention"];
const ATTENTION_POLL_SECONDS = 600;

export type RequestOutcome =
  | { ok: true; job: ServerJob; duplicate: boolean }
  | { ok: false; status: number; code: string; message: string; balance?: number; required?: number };

export function createVideoService(deps: ServiceDeps) {
  const { store, provider } = deps;
  const limits: Limits = { ...DEFAULT_LIMITS, ...deps.limits };
  const now = () => deps.now?.() ?? new Date();
  const inSeconds = (s: number) => new Date(now().getTime() + s * 1000).toISOString();
  const notify = async (subject: string, body: string) => {
    try {
      await deps.notify?.(subject, body);
    } catch {
      // notifications are best effort
    }
  };

  const operationFor = (kind: JobKind) => (kind === "revise" ? "revise" : "generate");
  const refusal = (kind: JobKind) => {
    const decision = deps.spending(operationFor(kind));
    return decision.ok ? null : decision;
  };
  const pausedOutcome = (): RequestOutcome => ({
    ok: false,
    status: 503,
    code: "spending_path_disabled",
    message: "Instant generation is paused. Nothing was charged.",
  });

  const images = (refs: ReferenceImage[]): ProviderImage[] => refs.map((r) => ({ url: deps.files.linkFor(r), ...(r.note ? { context: r.note } : {}) }));

  async function fail(job: ServerJob, from: readonly JobStatus[], code: FailureCode, status: "failed" | "canceled" = "failed") {
    const done = await store.transition(job.id, from, { status, failure: code, stage: null, nextCheckAt: null, completedAt: now().toISOString() });
    if (done) await store.refund(job.id);
    return done;
  }

  async function flag(job: ServerJob, from: readonly JobStatus[], why: string, pollLater: boolean) {
    const flagged = await store.transition(job.id, from, { status: "needs_attention", nextCheckAt: pollLater ? inSeconds(ATTENTION_POLL_SECONDS) : null });
    if (flagged) await notify(`Video job needs attention (${job.projectRef} v${job.version})`, `Job ${job.id}: ${why}. Open /admin to review.`);
    return flagged;
  }

  /** Sends a waiting job to the provider. Safe to call from several places at once. */
  async function submit(id: string): Promise<ServerJob | null> {
    const current = await store.get(id);
    if (!current || current.status !== "waiting") return current;
    // A waiting job was never accepted by the provider, so refusing it here costs nothing.
    if (refusal(current.kind)) return fail(current, ["waiting"], "paused");
    const job = await store.transition(id, ["waiting"], { status: "submitting", attempts: current.attempts + 1, nextCheckAt: null });
    if (!job) return store.get(id); // another worker claimed it

    try {
      let accepted;
      if (job.kind === "revise") {
        const parent = job.parentJobId ? await store.get(job.parentJobId) : null;
        if (!parent?.providerJobId) {
          return fail(job, ["submitting"], "rejected");
        }
        accepted = await provider.revise(parent.providerJobId, { prompt: job.prompt, images: images(job.references), webhookUrl: deps.webhookUrl });
      } else {
        accepted = await provider.create({ prompt: job.prompt, options: job.options, images: images(job.references), webhookUrl: deps.webhookUrl });
      }
      const wait = clampPoll(accepted.pollAfterSeconds ?? 30);
      return store.transition(id, ["submitting"], {
        status: "queued",
        provider: provider.name,
        providerJobId: accepted.providerJobId,
        submittedAt: now().toISOString(),
        attempts: 0,
        nextCheckAt: inSeconds(wait),
      });
    } catch (err) {
      if (err instanceof ProviderRejected) {
        if (err.retryable && job.attempts < limits.maxSubmitAttempts) {
          // Not accepted — safe to send again later.
          const backoff = Math.max(err.retryAfterSeconds ?? 0, Math.min(30 * 2 ** (job.attempts - 1), 900));
          return store.transition(id, ["submitting"], { status: "waiting", nextCheckAt: inSeconds(backoff) });
        }
        if (err.retryable) return fail(job, ["submitting"], "capacity");
        if (err.status === 401 || err.status === 402 || err.status === 403) {
          await notify("Video provider refused a job", `Job ${job.id} was refused with ${err.status} ${err.code}. Check the provider API key, plan and credits.`);
          return fail(job, ["submitting"], "provider_account");
        }
        return fail(job, ["submitting"], err.status === 400 && job.references.length ? "reference_unreadable" : "rejected");
      }
      // ProviderUncertain or anything unexpected: it may have been received. Never re-send.
      const why = err instanceof ProviderUncertain ? err.message : "unexpected error while sending";
      return flag(job, ["submitting"], `${why}. It may or may not have reached the provider — check the provider dashboard before resubmitting`, false);
    }
  }

  function clampPoll(s: number) {
    return Math.min(limits.maxPollSeconds, Math.max(limits.minPollSeconds, s));
  }

  /** Copies the finished file into Era storage. Idempotent: re-running overwrites the same key. */
  async function deliver(job: ServerJob, url: string): Promise<ServerJob | null> {
    const claimed = await store.transition(job.id, POLLABLE, { status: "delivering", stage: null, nextCheckAt: null });
    if (!claimed) return store.get(job.id);
    const retry = async () => {
      const attempts = claimed.attempts + 1;
      if (attempts >= limits.maxDeliveryAttempts) {
        if (job.status === "needs_attention") {
          // Already flagged once; keep trying quietly every few minutes.
          return store.transition(job.id, ["delivering"], { status: "needs_attention", attempts, nextCheckAt: inSeconds(ATTENTION_POLL_SECONDS) });
        }
        await store.transition(job.id, ["delivering"], { attempts });
        return flag({ ...claimed, attempts }, ["delivering"], "the finished file could not be copied into Era storage", true);
      }
      return store.transition(job.id, ["delivering"], { status: "in_progress", stage: "rendering", attempts, nextCheckAt: inSeconds(20) });
    };
    try {
      const res = await deps.download(url);
      const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!res.ok || !res.body || !(type.startsWith("video/") || type === "application/octet-stream" || type === "")) return retry();
      const expected = Number(res.headers.get("content-length") ?? NaN);
      const key = `results/${claimed.userId}/${claimed.id}.mp4`;
      const size = await deps.files.saveResult(key, res.body, "video/mp4");
      if (!size || (Number.isFinite(expected) && expected !== size)) return retry();
      return store.transition(job.id, ["delivering"], { status: "completed", resultKey: key, resultSize: size, completedAt: now().toISOString(), attempts: 0, nextCheckAt: null });
    } catch {
      return retry();
    }
  }

  /** Reads the provider's current state and moves the job forward. */
  async function refresh(id: string): Promise<ServerJob | null> {
    const job = await store.get(id);
    if (!job || !POLLABLE.includes(job.status) || !job.providerJobId) return job;
    let snap: ProviderSnapshot;
    try {
      snap = await provider.get(job.providerJobId);
    } catch {
      // Reading status is always safe to repeat.
      return timeoutOr(job, () => store.transition(id, POLLABLE, { nextCheckAt: inSeconds(60) }));
    }
    switch (snap.state) {
      case "completed":
        if (snap.downloadUrl) return deliver(job, snap.downloadUrl);
        return timeoutOr(job, () => store.transition(id, POLLABLE, { status: "in_progress", stage: "rendering", nextCheckAt: inSeconds(clampPoll(snap.pollAfterSeconds ?? 20)) }));
      case "failed":
        return fail(job, POLLABLE, "generation_failed");
      case "canceled":
        return fail(job, POLLABLE, "canceled", "canceled");
      case "queued":
      case "in_progress":
        return timeoutOr(job, () =>
          store.transition(id, POLLABLE, {
            status: job.status === "needs_attention" ? "needs_attention" : snap.state === "queued" ? "queued" : "in_progress",
            stage: snap.stage,
            progressDone: snap.progressDone,
            progressTotal: snap.progressTotal,
            nextCheckAt: inSeconds(job.status === "needs_attention" ? ATTENTION_POLL_SECONDS : clampPoll(snap.pollAfterSeconds ?? 30)),
          }),
        );
      default:
        return timeoutOr(job, () => store.transition(id, POLLABLE, { nextCheckAt: inSeconds(60) }));
    }
  }

  /** Flags jobs that have run far longer than the documented 3–15 minutes. */
  async function timeoutOr(job: ServerJob, next: () => Promise<ServerJob | null>) {
    const started = Date.parse(job.submittedAt ?? job.createdAt);
    if (job.status !== "needs_attention" && now().getTime() - started > limits.maxJobMinutes * 60_000) {
      return flag(job, POLLABLE, `no result after ${limits.maxJobMinutes} minutes`, true);
    }
    return next();
  }

  /** Called when a status page is open: does any work that is due, without waiting for cron. */
  async function touch(job: ServerJob): Promise<ServerJob> {
    if (!job.nextCheckAt || Date.parse(job.nextCheckAt) > now().getTime()) return job;
    const next = job.status === "waiting" ? await submit(job.id) : await refresh(job.id);
    return next ?? job;
  }

  return {
    limits,
    submit,
    refresh,
    touch,

    /** Whether a new first version (generate) or further edit (revise) may be started right now. */
    accepting(kind: JobKind): boolean {
      return !refusal(kind);
    },

    /** Creates a first version and sends it. */
    async request(input: Omit<NewJob, "kind" | "parentJobId">): Promise<RequestOutcome> {
      if (refusal("generate")) return pausedOutcome();
      if (input.references.length > provider.capabilities.maxReferenceImages) {
        return { ok: false, status: 400, code: "too_many_references", message: `Attach up to ${provider.capabilities.maxReferenceImages} reference images.` };
      }
      return createAndSend({ ...input, kind: "generate", parentJobId: null });
    },

    /** Creates the next version of a finished video from an instruction. */
    async revise(input: { userId: string; parentJobId: string; prompt: string; references: ReferenceImage[]; credits: number; clientRequestId: string; title: string }): Promise<RequestOutcome> {
      if (refusal("revise")) return pausedOutcome();
      const parent = await store.get(input.parentJobId);
      if (!parent || parent.userId !== input.userId) return { ok: false, status: 404, code: "not_found", message: "We couldn't find that video." };
      if (!provider.capabilities.revise(parent.options)) return { ok: false, status: 400, code: "revise_unsupported", message: "This kind of video can't be edited further. Start a new one instead." };
      if (parent.status !== "completed" || !parent.providerJobId) return { ok: false, status: 409, code: "not_ready", message: "You can request changes once this version is ready." };
      if (input.references.length > provider.capabilities.maxReferenceImages) {
        return { ok: false, status: 400, code: "too_many_references", message: `Attach up to ${provider.capabilities.maxReferenceImages} reference images.` };
      }
      return createAndSend({
        userId: input.userId,
        projectRef: parent.projectRef,
        parentJobId: parent.id,
        kind: "revise",
        clientRequestId: input.clientRequestId,
        prompt: input.prompt,
        options: parent.options,
        references: input.references,
        credits: input.credits,
        title: input.title,
      });
    },

    /** Provider webhook (already signature-verified): a hint to re-read the job. */
    async onWebhook(eventId: string, providerJobId: string | null) {
      if (!(await store.rememberEvent(eventId))) return { handled: false as const, reason: "duplicate" };
      if (!providerJobId) return { handled: false as const, reason: "no job" };
      const job = await store.byProviderJobId(provider.name, providerJobId);
      if (!job) return { handled: false as const, reason: "unknown job" };
      await refresh(job.id);
      return { handled: true as const };
    },

    /** Background sweep (cron): submits, polls and recovers whatever is due. */
    async sweep(max = 20) {
      const stamp = now().toISOString();
      const result = { submitted: 0, refreshed: 0, recovered: 0 };
      for (const job of await store.due(["waiting"], stamp, max)) {
        await submit(job.id);
        result.submitted++;
      }
      for (const job of await store.due(POLLABLE, stamp, max)) {
        if (!job.providerJobId) continue;
        await refresh(job.id);
        result.refreshed++;
      }
      // A worker died mid-send: we can't know if it arrived, so a person decides.
      for (const job of await store.stale("submitting", inSeconds(-300), max)) {
        await flag(job, ["submitting"], "the request was interrupted while sending. Check the provider dashboard before resubmitting", false);
        result.recovered++;
      }
      // A worker died mid-copy: copying again is safe.
      for (const job of await store.stale("delivering", inSeconds(-600), max)) {
        await store.transition(job.id, ["delivering"], { status: "in_progress", stage: "rendering", nextCheckAt: stamp });
        result.recovered++;
      }
      return result;
    },

    /** Admin tools for jobs that need a person. */
    async admin(id: string, action: "refresh" | "resubmit" | "fail") {
      const job = await store.get(id);
      if (!job) return null;
      if (action === "refresh") return job.providerJobId ? refresh(id) : job;
      if (action === "resubmit") {
        // Only for a job that never got a provider id, after a person has
        // confirmed in the provider dashboard that it was not received.
        if (job.status !== "needs_attention" || job.providerJobId) return job;
        if (refusal(job.kind)) return job;
        const reset = await store.transition(id, ["needs_attention"], { status: "waiting", attempts: 0, nextCheckAt: now().toISOString() });
        return reset ? submit(id) : store.get(id);
      }
      if (job.status === "completed" || job.status === "failed" || job.status === "canceled") return job;
      return fail(job, ["needs_attention", "waiting", "queued", "in_progress"], "timed_out");
    },
  };

  async function createAndSend(input: NewJob): Promise<RequestOutcome> {
    const created = await store.create(input, { activeLimit: limits.activeJobs });
    if (!created.ok) {
      if (created.code === "insufficient_credits")
        return { ok: false, status: 402, code: created.code, message: `This needs ${created.required} credits and you have ${created.balance}.`, balance: created.balance, required: created.required };
      if (created.code === "too_many_active")
        return { ok: false, status: 429, code: created.code, message: `You already have ${created.limit} videos in production. Wait for one to finish.` };
      return { ok: false, status: 404, code: created.code, message: "We couldn't find that video." };
    }
    if (created.duplicate) return { ok: true, job: created.job, duplicate: true };
    const sent = await submit(created.job.id);
    return { ok: true, job: sent ?? created.job, duplicate: false };
  }
}

export type VideoService = ReturnType<typeof createVideoService>;
