import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // No "payment" entry: Stripe Checkout and the Customer Portal are full-page redirects, not embedded.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // "allow-popups" so Google Pay and PayPal pop-ups can report back to the page.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

/**
 * Heavy site media (homepage reels, samples, looks, stock clips) can be served from a separate host, e.g. a public
 * Cloudflare R2 bucket with free egress: set NEXT_PUBLIC_MEDIA_BASE=https://media.example.com and the folders below
 * answer with a temporary redirect there, so the browser downloads the files from R2 instead of this deployment.
 * On Vercel it defaults to the public era-media bucket below (the copy of these folders); set NEXT_PUBLIC_MEDIA_BASE=off
 * to serve them from public/ again. Local builds serve public/ unless the variable is set. See docs/media-hosting.md.
 */
export const MEDIA_DIRS = ["hero", "looks", "reel", "samples", "stock"] as const;
const DEFAULT_MEDIA_BASE = "https://pub-a3748c425c0f4a93b94162cd59957b38.r2.dev";
const mediaBase = (() => {
  const raw = (process.env.NEXT_PUBLIC_MEDIA_BASE ?? (process.env.VERCEL ? DEFAULT_MEDIA_BASE : ""))
    .trim()
    .replace(/\/+$/, "");
  if (raw === "off") return null;
  return raw && /^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(raw) ? raw : null;
})();

/**
 * ERA_STANDALONE=1 (the Docker image, deploy/oracle): a self-contained `.next/standalone` server for `node server.js`.
 * Vercel builds don't set it and are unchanged. The one-shot Blob → R2 copy (scripts/migrate-blob-to-r2.mjs) runs from
 * the same image, so its two SDKs are traced into the bundle too.
 */
const standalone = process.env.ERA_STANDALONE === "1";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  // The transcriber's and renderer's files are copied into each job's sandbox at runtime (lib/claude/sandbox.ts, lib/render/sandbox.ts).
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./sandbox/transcribe/*",
      "./sandbox/render/*",
      "./sandbox/render/src/*",
      ...(standalone ? ["./scripts/migrate-blob-to-r2.mjs", "./node_modules/@vercel/blob/**/*", "./node_modules/@aws-sdk/client-s3/**/*"] : []),
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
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
