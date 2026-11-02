"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

let firstLoad = true;

/** A playhead sweeps across and reveals the new page. Skips the first load and the chat screen. */
export function CutWipe() {
  const pathname = usePathname();
  const play = !firstLoad && !pathname.startsWith("/chat");
  useEffect(() => {
    firstLoad = false;
  }, []);
  if (!play) return null;
  return (
    <div aria-hidden className="cut-wipe">
      <i />
    </div>
  );
}
