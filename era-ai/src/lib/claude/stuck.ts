import type { JobRow } from "./service.ts";

/**
 * A job whose footage is still "transcribing" this long after it started will never finish: the sandbox stops itself
 * at 44 minutes (sandbox.ts), so a result can't arrive later. This happens when the box was lost (a provider outage,
 * a spend limit). Without it the chat waited forever.
 */
export const TRANSCRIBE_GIVE_UP_MS = 50 * 60 * 1000;
export const STUCK_TRANSCRIPT_ERROR =
  "Analysing your footage took too long, so this edit was stopped and your credits were refunded. Please send it again.";

/** Planning (Epoch or Claude, after the transcript is in) takes minutes; a job still running this long after its
 *  transcript arrived lost its plan (a failure while storing it, or the request was cut off), so it's closed too. */
export const PLAN_GIVE_UP_MS = 50 * 60 * 1000;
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
