// OpenNext config for the Cloudflare Workers build (`npm run cf:build`). See docs/cloudflare.md.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// POWER has no ISR (no `revalidate`), so build-time prerendered pages are served read-only from the static assets:
// no KV / R2 cache bucket is needed. Everything else (portal, admin, API) renders per request.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
