/**
 * Cutaways Era's engine (Epoch) picked for an edit, stock or library clips that live in Epoch's storage. The plan
 * names one by its timeline and asset ("epoch:<timeline>/<asset>"); the render asks Epoch for a short-lived link
 * to it (lib/render/epoch-media.ts). No dependencies, so the plan, the spec and the render can all import it.
 */

export const EPOCH_MEDIA_PREFIX = "epoch:";
const EPOCH_ID = /^[A-Za-z0-9][A-Za-z0-9_\-.]{0,79}$/;
/** The plan's name for a cutaway on an Epoch timeline, or null when the ids don't fit. */
export function epochMediaRef(timelineId: string | undefined, assetId: string): string | null {
  if (!timelineId || !EPOCH_ID.test(timelineId) || !EPOCH_ID.test(assetId)) return null;
  const ref = `${EPOCH_MEDIA_PREFIX}${timelineId}/${assetId}`;
  return ref.length <= 120 ? ref : null; // the plan's media query is at most 120 characters
}
/** The timeline and asset of an `epochMediaRef`, or null. */
export function parseEpochMediaRef(q: string | null | undefined): { timelineId: string; assetId: string } | null {
  if (!q?.startsWith(EPOCH_MEDIA_PREFIX)) return null;
  const [timelineId, assetId, ...rest] = q.slice(EPOCH_MEDIA_PREFIX.length).split("/");
  return !rest.length && timelineId && assetId && EPOCH_ID.test(timelineId) && EPOCH_ID.test(assetId) ? { timelineId, assetId } : null;
}

