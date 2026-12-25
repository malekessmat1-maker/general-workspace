// OpenNext config for the Cloudflare Workers build (`npm run cf:build`). See docs/cloudflare.md.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Era has no ISR (no `revalidate`): pages prerendered at build are served read-only from the static assets, so no
// KV / R2 cache bucket is needed. Everything else renders per request.
const config = defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});

// webpack, not Turbopack: next.config.ts swaps unused server packages for stubs through webpack aliases, and webpack's
// shared server chunks keep the Worker far smaller than Turbopack's per-route copies.
export default { ...config, buildCommand: "npx next build --webpack" };
