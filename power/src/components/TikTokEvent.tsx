"use client";
import { useEffect } from "react";
import { ttTrack } from "@/lib/tiktok";

/** Fires one TikTok event when a page is shown (e.g. CompletePayment on the welcome page). */
export function TikTokEvent({ event, props, eventId }: { event: string; props?: Record<string, unknown>; eventId?: string }) {
  useEffect(() => {
    // The pixel loads after the page; give it a moment, its queue keeps the event either way.
    const t = setTimeout(() => ttTrack(event, props, eventId), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
