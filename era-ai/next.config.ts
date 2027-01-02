import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // No "payment" entry: Stripe Checkout and the Customer Portal are full-page redirects, not embedded.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // "allow-popups" so Google Pay and PayPal pop-ups can report back to the page.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

/**
 * Build targets:
 *   `next build`        Vercel / Node (unchanged)
 *   `npm run cf:build`  Cloudflare Workers via @opennextjs/cloudflare (sets ERA_TARGET=cloudflare): images are served
 *                       unoptimized (no sharp on Workers), built with webpack (open-next.config.ts) so the aliases
 *                       below keep the Worker under the free plan's 3 MB. See docs/cloudflare.md.
 */
const cloudflare = process.env.ERA_TARGET === "cloudflare";
/** `ERA_TARGET=desktop` (desktop/scripts/build.mjs): a self-contained Node server for the Era AI desktop app. */
const desktop = process.env.ERA_TARGET === "desktop";

/**
 * Build-time values the Cloudflare build can't do without, defaulted so a Workers Build without build variables still
 * produces the right site: the client must know it runs on Convex, and prerendered pages need the public address.
 * Build variables of the same name override them (docs/cloudflare.md).
 */
const cloudflareEnv = {
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "https://eraai.live",
  NEXT_PUBLIC_ERA_BACKEND: process.env.NEXT_PUBLIC_ERA_BACKEND || "convex",
  NEXT_PUBLIC_CONVEX_URL: process.env.NEXT_PUBLIC_CONVEX_URL || "https://giant-salamander-111.convex.cloud",
  // Every engine feature from the Rushes merge in the browser (editor, anim, dna). Set NEXT_PUBLIC_ERA_ENGINES=none to turn them off.
  NEXT_PUBLIC_ERA_ENGINES: process.env.NEXT_PUBLIC_ERA_ENGINES || "all",
};

const stub = (name: string) => path.join(process.cwd(), "src/lib/cloudflare/stubs", name);
/** Packages the Worker never uses (Era runs on Convex + R2 + Era Box there): replaced everywhere by throwing stubs. */
const cloudflareAliases: Record<string, string> = {
  "@vercel/blob$": stub("vercel-blob.ts"),
  "@vercel/blob/client$": stub("vercel-blob-client.ts"),
  "@vercel/sandbox$": stub("vercel-sandbox.ts"),
  "@supabase/supabase-js$": stub("supabase-js.ts"),
  "@supabase/ssr$": stub("supabase-ssr.ts"),
};
/** Browser-only libraries (WebGL, the video player): kept in the browser bundles, left out of the server's. */
const cloudflareServerAliases: Record<string, string | false> = {
  three$: false,
  "three/addons/environments/RoomEnvironment.js$": false,
  remotion$: false,
  "@remotion/player$": stub("remotion-player.tsx"),
  // DNA PDFs are built and read in the browser (components/creators); the server never loads pdf-lib.
  "pdf-lib$": false,
};

/**
 * Heavy site media (homepage reels, samples, looks, stock clips) can be served from a separate host, e.g. a public
 * Cloudflare R2 bucket with free egress: set NEXT_PUBLIC_MEDIA_BASE=https://media.example.com and the folders below
 * answer with a temporary redirect there, so the browser downloads the files from R2 instead of this deployment.
 * On Vercel and Cloudflare it defaults to the public era-media bucket below (the copy of these folders); set NEXT_PUBLIC_MEDIA_BASE=off
 * to serve them from public/ again. Local builds serve public/ unless the variable is set. See docs/media-hosting.md.
 */
export const MEDIA_DIRS = ["hero", "looks", "reel", "samples", "stock", "packs"] as const;
const DEFAULT_MEDIA_BASE = "https://pub-a3748c425c0f4a93b94162cd59957b38.r2.dev";
const mediaBase = (() => {
  const raw = (process.env.NEXT_PUBLIC_MEDIA_BASE ?? (process.env.VERCEL || cloudflare ? DEFAULT_MEDIA_BASE : ""))
    .trim()
    .replace(/\/+$/, "");
  if (raw === "off") return null;
  return raw && /^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(raw) ? raw : null;
})();

const nextConfig: NextConfig = {
  ...(cloudflare ? { images: { unoptimized: true }, env: cloudflareEnv } : {}),
  // The desktop app ships one Node server per platform, built on any OS: no sharp (its native parts are per platform).
  ...(desktop ? { output: "standalone" as const, images: { unoptimized: true } } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  // The transcriber's and renderer's files are copied into each job's sandbox at runtime (lib/claude/sandbox.ts, lib/render/sandbox.ts).
  outputFileTracingIncludes: { "/api/**/*": ["./sandbox/transcribe/*", "./sandbox/render/*", "./sandbox/render/src/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(cloudflare
    ? {
        webpack(config: { resolve?: { alias?: Record<string, string | false | string[]> } }, { isServer }: { isServer: boolean }) {
          config.resolve ??= {};
          config.resolve.alias = { ...config.resolve.alias, ...cloudflareAliases, ...(isServer ? cloudflareServerAliases : {}) };
          return config;
        },
      }
    : {}),
  async redirects() {
    return [
      { source: "/legal/terms", destination: "/terms", permanent: true },
      { source: "/legal/privacy", destination: "/privacy", permanent: true },
      { source: "/legal/refunds", destination: "/refunds", permanent: true },
      { source: "/imprint", destination: "/legal-notice", permanent: true },
      // The looks live in the homepage's Looks gallery; /templates is what people guess.
      { source: "/templates", destination: "/#looks", permanent: false },
      ...(mediaBase ? MEDIA_DIRS.map((d) => ({ source: `/${d}/:path*`, destination: `${mediaBase}/${d}/:path*`, permanent: false })) : []),
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
