/** TikTok Pixel ("POWER Studios") — browser events here, purchases also sent server-side (lib/server/tiktokEvents.ts). */
export const TIKTOK_PIXEL_ID = "DC7256RC77U0A5LT025G";

type TT = { track: (event: string, props?: Record<string, unknown>, opts?: { event_id?: string }) => void };

/** Fire a TikTok event from the browser (no-op if the pixel isn't loaded, e.g. blocked). */
export function ttTrack(event: string, props?: Record<string, unknown>, eventId?: string, tries = 0) {
  if (typeof window === "undefined") return;
  const ttq = (window as unknown as { ttq?: TT }).ttq;
  // The pixel script starts after the page is interactive: wait for it (up to ~6s) instead of dropping early events.
  if (!ttq?.track) {
    if (tries < 30) setTimeout(() => ttTrack(event, props, eventId, tries + 1), 200);
    return;
  }
  try {
    ttq.track(event, props, eventId ? { event_id: eventId } : undefined);
  } catch {
    /* never break the page for analytics */
  }
}
