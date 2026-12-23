/** The live Worker's own workers.dev address. Preview and version builds (<name>-era.eraai.workers.dev) are other hosts. */
export const WORKERS_DEV_HOST = "era.eraai.workers.dev";

/** What workersDevRedirect needs of a request (src/middleware.ts passes it). */
export type PageRequest = { host: string; method: string; path: string; search: string };

/**
 * Where a request on the live Worker's workers.dev address goes instead: the same path and query on `canonical` (the
 * SITE_URL, https://eraai.live), or null to answer it where it is. Only page loads move (GET and HEAD), and not
 * /.well-known (the OAuth metadata, which MCP clients fetch across origins). The middleware never sees /api, so
 * webhooks, crons, MCP and Era Box's callbacks keep answering there; so do POST /auth/signout (a stale tab clears its
 * cookies) and CORS preflights. A tab already open there moves on its next in-page navigation: Next hides that fetch's
 * RSC headers from middleware, the redirect to another origin fails it, and Next then loads the page in full.
 */
export function workersDevRedirect(req: PageRequest, canonical: string | undefined): string | null {
  if (bareHost(req.host) !== WORKERS_DEV_HOST || !canonical) return null;
  if ((req.method !== "GET" && req.method !== "HEAD") || /^\/\.well-known(\/|$)/.test(req.path)) return null;
  let target: URL;
  try {
    target = new URL(canonical);
  } catch {
    return null;
  }
  // "localhost:3000" or "eraai.live:443" parse as a scheme of their own, with no origin to send anyone to.
  if (target.protocol !== "https:" && target.protocol !== "http:") return null;
  if (bareHost(target.host) === WORKERS_DEV_HOST) return null; // SITE_URL set back to this address: nowhere else to go
  // Joined as text: new URL("//other.host/x", origin) would leave eraai.live for whatever host the path names.
  return target.origin + (req.path.startsWith("/") ? req.path : `/${req.path}`) + req.search;
}

/** A Host as Cloudflare may pass it on (ERA.eraai.workers.dev, era.eraai.workers.dev., …:443) in the one form compared. */
function bareHost(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}
