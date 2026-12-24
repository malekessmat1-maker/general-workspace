/** Seconds until the frames that are being drawn are done, at the speed measured so far; null while that would be a guess. */
export function secondsLeft(p: { since: number; at?: number; done: number | null; total: number | null } | null, now: number): number | null {
  if (!p?.total || !p.done || !p.at || p.done >= p.total) return null;
  const took = p.at - p.since;
  if (took < 3 || p.done < p.total * 0.03) return null;
  return Math.max(1, Math.round((p.total - p.done) * (took / p.done) - Math.max(0, now - p.at)));
}
