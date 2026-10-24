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

const nextConfig: NextConfig = {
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
  async redirects() {
    return [
      { source: "/legal/terms", destination: "/terms", permanent: true },
      { source: "/legal/privacy", destination: "/privacy", permanent: true },
      { source: "/legal/refunds", destination: "/refunds", permanent: true },
      { source: "/imprint", destination: "/legal-notice", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
