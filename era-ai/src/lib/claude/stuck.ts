import type { JobRow } from "./service.ts";

/**
 * A job whose footage is still "transcribing" this long after it started is given up on and refunded. A healthy
 * transcription of a normal clip finishes in a few minutes; when it hasn't after ten, the transcriber is almost always
 * unreachable (it runs on Era's own machine, which is sometimes offline), and making the customer wait the sandbox's
 * 44-minute backstop (sandbox.ts) for a result that won't come is worse than refunding and asking them to retry.
 */
export const TRANSCRIBE_GIVE_UP_MS = 10 * 60 * 1000;
export const STUCK_TRANSCRIPT_ERROR =
  "Analysing your footage took too long, so this edit was stopped and your credits were refunded. Please send it again.";

/** Planning (Epoch or Claude, after the transcript is in) takes a minute or two; a job still running this long after
 *  it was created (transcription included) lost its plan (the engine went offline, a failure while storing it, or the
 *  request was cut off), so it's closed and refunded too. */
export const PLAN_GIVE_UP_MS = 12 * 60 * 1000;
export const STUCK_PLAN_ERROR =
  "Planning your edit didn't finish, so it was stopped and your credits were refunded. Please send it again.";

export function isStuckPlanning(job: Pick<JobRow, "status" | "transcript_status" | "created_at">, now = Date.now()): boolean {
  if (job.status !== "running" || job.transcript_status !== "done") return false;
  const started = Date.parse(job.created_at);
  return Number.isFinite(started) && now - started > PLAN_GIVE_UP_MS;
}

export function isStuckTranscript(job: Pick<JobRow, "status" | "transcript_status" | "created_at">, now = Date.now()): boolean {
  if (job.status !== "running" || job.transcript_status !== "pending") return false;
  const started = Date.parse(job.created_at);
  return Number.isFinite(started) && now - started > TRANSCRIBE_GIVE_UP_MS;
}

/** Closes (and refunds) every stuck transcribing or planning job among `rows`; returns the rows as they now stand. */
export async function expireStuckTranscripts<T extends JobRow>(
  rows: T[],
  fail: ((job: T, reason: string) => Promise<JobRow>) | null,
  now = Date.now(),
): Promise<T[]> {
  if (!fail) return rows;
  return Promise.all(
    rows.map(async (r) => {
      const why = isStuckTranscript(r, now) ? STUCK_TRANSCRIPT_ERROR : isStuckPlanning(r, now) ? STUCK_PLAN_ERROR : null;
      if (!why) return r;
      try {
        return { ...r, ...(await fail(r, why)) } as T;
      } catch {
        return r;
      }
    }),
  );
}
