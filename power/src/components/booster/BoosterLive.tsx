"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps the whole BOOSTER fresh: when anything changes on the project (a finished video, a revision reply, a new
 * upload, the video count), the page's server data reloads in place — no manual refresh, typed text is kept.
 */
export function BoosterLive({ projectId, version }: { projectId: string; version: number }) {
  const router = useRouter();
  const seen = useRef(version);
  useEffect(() => {
    seen.current = version;
  }, [version]);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (stop || document.visibilityState !== "visible") return;
      const r = await fetch(`/api/booster/${projectId}/version`, { cache: "no-store" }).catch(() => null);
      const v = r?.ok ? ((await r.json().catch(() => null))?.version as number | undefined) : undefined;
      if (typeof v === "number" && v !== seen.current) {
        seen.current = v;
        router.refresh();
      }
    };
    const t = setInterval(tick, 6000);
    const onVis = () => document.visibilityState === "visible" && void tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [projectId, router]);
  return null;
}
