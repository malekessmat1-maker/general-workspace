"use client";

import { useEffect, useState } from "react";
import { clock } from "./engine";

/** How long something has been going on, by the engine's own start of it: a refresh does not start it again. */
export function Since({ at }: { at?: number | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now() / 1000);
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return at && now ? <span className="font-mono text-xs" data-testid="since">{clock(Math.max(0, now - at))}</span> : null;
}
