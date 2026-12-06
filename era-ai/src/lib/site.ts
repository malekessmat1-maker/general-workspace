/**
 * The site's public address (no trailing slash). Server code reads SITE_URL at run time first, so a Docker image built
 * before the domain was known (deploy/oracle) still links, redirects and emails with the right origin; then
 * NEXT_PUBLIC_SITE_URL (inlined at build time, the Vercel setup). In the browser only the inlined value exists.
 */
export function siteUrl(): string {
  return (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").trim().replace(/\/+$/, "");
}

/** Origin for redirects built from a request: the configured site address, else the request's own origin. */
export function requestOrigin(req: Request): string {
  return process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL ? siteUrl() : new URL(req.url).origin;
}
