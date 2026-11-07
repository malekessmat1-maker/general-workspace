import type { JobRow } from "./service.ts";

/**
 * A job whose footage is still "transcribing" this long after it started will never finish: the sandbox stops itself
 * at 44 minutes (sandbox.ts), so a result can't arrive later. This happens when the box was lost (a provider outage,
 * a spend limit). Without it the chat waited forever.
 */
export const TRANSCRIBE_GIVE_UP_MS = 50 * 60 * 1000;
export const STUCK_TRANSCRIPT_ERROR =
  "Analysing your footage took too long, so this edit was stopped and your credits were refunded. Please send it again.";

export function isStuckTranscript(job: Pick<JobRow, "status" | "transcript_status" | "created_at">, now = Date.now()): boolean {
  if (job.status !== "running" || job.transcript_status !== "pending") return false;
  const started = Date.parse(job.created_at);
  return Number.isFinite(started) && now - started > TRANSCRIBE_GIVE_UP_MS;
}

/** Closes (and refunds) every stuck transcribing job among `rows`; returns the rows as they now stand. */
export async function expireStuckTranscripts<T extends JobRow>(
  rows: T[],
  fail: ((job: T, reason: string) => Promise<JobRow>) | null,
  now = Date.now(),
): Promise<T[]> {
  if (!fail) return rows;
  return Promise.all(
    rows.map(async (r) => {
      if (!isStuckTranscript(r, now)) return r;
      try {
        return { ...r, ...(await fail(r, STUCK_TRANSCRIPT_ERROR)) } as T;
      } catch {
        return r;
      }
    }),
  );
}
