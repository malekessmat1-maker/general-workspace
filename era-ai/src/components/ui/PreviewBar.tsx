"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};
const onPreviewHost = () => /-era\.eraai\.workers\.dev$/.test(window.location.hostname);

/**
 * A thin bar on Cloudflare preview builds (<branch>-era.eraai.workers.dev), so a preview is never mistaken for the live
 * site. Renders nothing on the live site, locally, or on the server.
 */
export function PreviewBar() {
  const preview = useSyncExternalStore(noop, onPreviewHost, () => false);
  if (!preview) return null;
  return (
    <div role="status" className="sticky top-0 z-[100] bg-accent px-4 py-1.5 text-center text-sm font-semibold text-black">
      Preview · not the live site
    </div>
  );
}
