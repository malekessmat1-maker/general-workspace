import "server-only";

// Where the server code is running. Cloudflare Workers (via @opennextjs/cloudflare) is detected from the request
// context the OpenNext worker installs on globalThis, or from the Workers user agent; Vercel from its VERCEL env var.

const CF_CONTEXT = Symbol.for("__cloudflare-context__");

interface CloudflareRequestContext {
  ctx?: { waitUntil(p: Promise<unknown>): void };
}

export const onCloudflare = () =>
  CF_CONTEXT in globalThis || (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers");

/** A hosted platform: no writable disk, no embedded database, many short-lived instances. */
export const onHostedPlatform = () => Boolean(process.env.VERCEL) || onCloudflare();

/**
 * The per-request Cloudflare context (env, ctx, cf) set by the OpenNext worker, or undefined outside a request.
 * Read directly from the global symbol so this module doesn't pull @opennextjs/cloudflare into the Vercel build.
 */
export function cloudflareRequestContext(): CloudflareRequestContext | undefined {
  return (globalThis as unknown as Record<symbol, CloudflareRequestContext | undefined>)[CF_CONTEXT];
}
