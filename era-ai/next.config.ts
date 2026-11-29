import path from "node:path";
import type { NextConfig } from "next";

/**
 * Content-Security-Policy (previously missing entirely — part-A finding 10).
 *
 * Checkout (Stripe, PayPal, Kashier) is full-page redirects, not an embedded SDK (no `js.stripe.com`
 * or `paypal.com` script was found anywhere in src/), so script-src doesn't need to allow a payment
 * provider's origin. `connect-src`/`img-src`/`media-src` allow any https/wss host rather than a fixed
 * list: the browser uploads footage directly to a presigned S3/R2 PUT URL (lib/upload-footage.ts),
 * whose host is whatever `R2_ENDPOINT`/bucket this deployment is configured with (not knowable
 * statically here), stored media is served from whichever CDN is configured
 * (`NEXT_PUBLIC_MEDIA_BASE`, R2, or Vercel Blob), and the Convex deployment's own host
 * (`*.convex.cloud` / `*.convex.site`) varies per deployment too. Tightening these to an exact
 * allow-list (and dropping `object-src`'s fallback to it) is the natural next step once that's
 * confirmed for a specific deployment; left broad here so this doesn't silently break uploads.
 *
 * `script-src` keeps `'unsafe-inline'`: Next.js's App Router hydration needs an inline script unless a
 * per-request nonce is wired through middleware (https://nextjs.org/docs/app/guides/content-security-policy),
 * which wasn't done here — this CSP was written and reasoned through but NOT exercised against a running
 * build in a browser (no live app available in this environment), so verify it doesn't break anything
 * (WebGL/Three.js scenes, uploads, checkout redirects) before relying on it, and consider the nonce-based
 * approach for stronger script-injection protection once that's done. Even with `'unsafe-inline'` on
 * scripts, this still blocks loading attacker-hosted external scripts/frames and clickjacking.
 */
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // No "payment" entry: Stripe Checkout and the Customer Portal are full-page redirects, not embedded.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // "allow-popups" so Google Pay and PayPal pop-ups can report back to the page.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Content-Security-Policy", value: csp },
];

/**
 * Build targets:
 *   `next build`        Vercel / Node (unchanged)
 *   `npm run cf:build`  Cloudflare Workers via @opennextjs/cloudflare (sets ERA_TARGET=cloudflare): images are served
 *                       unoptimized (no sharp on Workers), built with webpack (open-next.config.ts) so the aliases
 *                       below keep the Worker under the free plan's 3 MB. See docs/cloudflare.md.
 */
const cloudflare = process.env.ERA_TARGET === "cloudflare";

/**
 * Build-time values the Cloudflare build can't do without, defaulted so a Workers Build without build variables still
 * produces the right site: the client must know it runs on Convex, and prerendered pages need the public address.
 * Build variables of the same name override them (docs/cloudflare.md).
 */
const cloudflareEnv = {
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "https://era.eraai.workers.dev",
  NEXT_PUBLIC_ERA_BACKEND: process.env.NEXT_PUBLIC_ERA_BACKEND || "convex",
  NEXT_PUBLIC_CONVEX_URL: process.env.NEXT_PUBLIC_CONVEX_URL || "https://giant-salamander-111.convex.cloud",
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
export const MEDIA_DIRS = ["hero", "looks", "reel", "samples", "stock"] as const;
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
      ...(mediaBase ? MEDIA_DIRS.map((d) => ({ source: `/${d}/:path*`, destination: `${mediaBase}/${d}/:path*`, permanent: false })) : []),
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
