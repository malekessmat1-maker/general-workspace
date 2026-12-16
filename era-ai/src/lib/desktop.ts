/**
 * The Era AI desktop app (era-ai/desktop) builds the site with NEXT_PUBLIC_ERA_DESKTOP=1. Its window shows Era as an
 * app: it opens on the workspace instead of the homepage, with an app bar in place of the website's header and no
 * footer. Every other build (Cloudflare, Vercel, local dev) is unchanged.
 */
export const isDesktopApp = process.env.NEXT_PUBLIC_ERA_DESKTOP === "1";

/** Where the desktop app starts (the middleware sends signed-out people on to /login). */
export const DESKTOP_HOME = "/chat";
