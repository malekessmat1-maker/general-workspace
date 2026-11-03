/**
 * Which database and auth backend Era runs on: `supabase` (production today, the default) or `convex`
 * (docs/convex/MIGRATION.md). One switch, read at call time:
 *
 *   ERA_BACKEND=convex              server code (route handlers, server components, the proxy)
 *   NEXT_PUBLIC_ERA_BACKEND=convex  browser code (inlined at build time)
 *
 * Set both to the same value. The server falls back to NEXT_PUBLIC_ERA_BACKEND when ERA_BACKEND is unset, so setting
 * only the public one is enough. Anything other than "convex" (unset, empty, a typo) means Supabase, so production is
 * untouched until the switch is flipped on purpose.
 *
 * Isomorphic (no server-only import): client components and tests read it too.
 */
export type Backend = "supabase" | "convex";

export function parseBackend(value: string | undefined | null): Backend {
  return value?.trim().toLowerCase() === "convex" ? "convex" : "supabase";
}

/** The backend in effect. In the browser only NEXT_PUBLIC_ERA_BACKEND exists (ERA_BACKEND is server-only). */
export function eraBackend(): Backend {
  // Both reads are literal `process.env.X` so Next.js can inline the public one into client bundles.
  return parseBackend(process.env.ERA_BACKEND || process.env.NEXT_PUBLIC_ERA_BACKEND);
}

export const onConvex = () => eraBackend() === "convex";

/** The Convex deployment's client URL (https://<name>.convex.cloud, or http://127.0.0.1:3210 for a local backend). */
export function convexUrl(): string {
  return process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
}

/**
 * The deployment's HTTP-actions origin (https://<name>.convex.site; a local backend serves them one port up, 3211).
 * CONVEX_SITE_URL overrides the derivation.
 */
export function convexSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const explicit = env.CONVEX_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const cloud = env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!cloud) return "";
  try {
    const u = new URL(cloud);
    if (u.hostname.endsWith(".convex.cloud")) {
      u.hostname = u.hostname.replace(/\.convex\.cloud$/, ".convex.site");
      return u.origin;
    }
    if ((u.hostname === "127.0.0.1" || u.hostname === "localhost") && u.port) {
      u.port = String(Number(u.port) + 1);
      return u.origin;
    }
  } catch {
    // not a URL
  }
  return "";
}
