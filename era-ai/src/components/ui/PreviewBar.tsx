"use client";

import { useEffect, useState } from "react";

/**
 * A thin bar on Cloudflare preview builds (<branch>-era.eraai.workers.dev), so a preview is never mistaken for the live
 * site. Renders nothing on the live site or locally.
 */
export function PreviewBar() {
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    setPreview(/-era\.eraai\.workers\.dev$/.test(window.location.hostname));
  }, []);
  if (!preview) return null;
  return (
    <div role="status" className="sticky top-0 z-[100] bg-accent px-4 py-1.5 text-center text-sm font-semibold text-black">
      Preview · not the live site
    </div>
  );
}
