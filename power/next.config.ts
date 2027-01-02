import type { NextConfig } from "next";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Build targets:
 *   `next build`        → Vercel / Node (unchanged)
 *   `npm run cf:build`  → Cloudflare Workers via @opennextjs/cloudflare (sets POWER_TARGET=cloudflare)
 * The Cloudflare build leaves PGlite out of the Worker bundle (it's local-dev only), resolves `postgres` with its
 * Workers build, and serves images unoptimized (no sharp / image optimizer on Workers).
 */
const cloudflare = process.env.POWER_TARGET === "cloudflare";

/**
 * Heavy site videos can live on a separate host (a public Cloudflare R2 bucket): set NEXT_PUBLIC_MEDIA_BASE at build
 * time. src/lib/media.ts rewrites video URLs to it; this redirect catches any /media/*.mp4|webm URL that isn't rewritten.
 * Images stay on the site (some are drawn into canvases). See docs/cloudflare.md.
 */
const mediaBase = (() => {
  const raw = process.env.NEXT_PUBLIC_MEDIA_BASE?.trim().replace(/\/+$/, "");
  return raw && /^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(raw) ? raw : null;
})();

/**
 * Migration files, bundled as db/migrations.bundle.json (regenerated here on every build/dev start) so every target —
 * including Cloudflare Workers, which has no file system — applies them on first use.
 */
const migrationsDir = path.join(process.cwd(), "db", "migrations");
const migrationFiles = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
const latestMigration = migrationFiles.at(-1);
const bundle = JSON.stringify(migrationFiles.map((name) => ({ name, sql: readFileSync(path.join(migrationsDir, name), "utf8") })), null, 1) + "\n";
const bundlePath = path.join(process.cwd(), "db", "migrations.bundle.json");
let current = "";
try {
  current = readFileSync(bundlePath, "utf8");
} catch {}
if (current !== bundle) writeFileSync(bundlePath, bundle);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: cloudflare ? ["postgres"] : ["@electric-sql/pglite"],
  transpilePackages: ["three"],
  env: {
    POWER_LATEST_MIGRATION: latestMigration ?? "",
    // The Cloudflare build's public domain unless the build sets another one.
    ...(cloudflare && !process.env.NEXT_PUBLIC_SITE_URL ? { NEXT_PUBLIC_SITE_URL: "https://powerstudios.online" } : {}),
  },
  ...(cloudflare ? { images: { unoptimized: true } } : {}),
  // Migrations are read at runtime; make sure Vercel bundles them with every server function.
  outputFileTracingIncludes: { "/**": ["./db/migrations/**", "./db/seed/**"] },
  ...(cloudflare
    ? {
        webpack(config, { isServer }) {
          if (isServer) {
            config.resolve ??= {};
            config.resolve.alias = { ...config.resolve.alias, "@electric-sql/pglite": false };
          }
          return config;
        },
      }
    : {}),
  async redirects() {
    return [
      // One public address: www goes to the root domain.
      {
        source: "/:path*",
        has: [{ type: "host" as const, value: "www.powerstudios.online" }],
        destination: "https://powerstudios.online/:path*",
        permanent: true,
      },
      ...(mediaBase
        ? [{ source: "/media/:file((?:.*/)?[^/]+\\.(?:mp4|webm))", destination: `${mediaBase}/media/:file`, permanent: false }]
        : []),
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
