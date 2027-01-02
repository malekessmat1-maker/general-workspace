/** Seconds until the frames that are being drawn are done, at the speed measured so far; null while that would be a guess. */
export function secondsLeft(p: { since: number; at?: number; done: number | null; total: number | null } | null, now: number): number | null {
  if (!p?.total || !p.done || !p.at || p.done >= p.total) return null;
  const took = p.at - p.since;
  if (took < 3 || p.done < p.total * 0.03) return null;
  return Math.max(1, Math.round((p.total - p.done) * (took / p.done) - Math.max(0, now - p.at)));
}

/** After this many seconds in one place the page says how long that can take. */
export const STILL_AFTER = 45;
const COME_BACK = "You can close this page: the work goes on, and you find it under Your edits.";

/** What is said while nothing on the page moves: a second customer looked at "Waiting: 1 job before yours" for nine minutes, and the
 *  story of a film may take the editor 20 minutes to choose (31 December). "" while something moves or it has only just begun. */
export function stillness(
  v: { job: { status: string; kind: string; queued_at?: number } | null; ahead: number | null; progress: { step: string; since: number } | null }, now: number,
): string {
  if (v.job?.status === "queued") {
    if (!v.ahead) return "";
    return `It starts by itself when ${v.ahead === 1 ? "that job is" : "those jobs are"} done. One film can take 20 minutes or more. ${COME_BACK}`;
  }
  if (v.job?.status === "running" && v.job.kind === "run" && v.progress?.step === "planning" && now - v.progress.since >= STILL_AFTER)
    return `This is the longest step. It usually takes some minutes, and can take 20 or more. ${COME_BACK}`;
  return "";
}
