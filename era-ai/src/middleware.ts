import { convexAuthNextjsMiddleware } from "@convex-dev/auth/nextjs/server";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { convexUrl, onConvex } from "@/lib/backend";
import { DESKTOP_HOME, isDesktopApp } from "@/lib/desktop";
import { PWNED_PASSWORD, isPwnedPassword, newPasswordIn } from "@/lib/auth/pwned";
import { EARLY_ACCESS_COOKIE, accessToken, earlyAccessCode, earlyAccessGateOn, gateExempt } from "@/lib/early-access";
import { workersDevRedirect } from "@/lib/workers-dev";

const isProtected = (path: string) => /^\/(settings|projects|admin|chat)(\/|$)/.test(path);
const isAuthApi = (path: string) => /^\/api\/auth(\/|$)/.test(path);
/** Draft and local-only pages: admins only (the page checks), a real 404 for everyone else. */
const isDraft = (path: string) => /^\/(styles|compare|epoch-studio)(\/|$)/.test(path);
const hasSession = (request: NextRequest) => request.cookies.getAll().some((c) => c.name.includes("__convexAuth") || /^sb-.+-auth-token/.test(c.name));
/** Same rule as lib/epoch-studio.ts (server-only there): never on a deployed build. */
const epochStudioOn = () => process.env.ERA_EPOCH_STUDIO === "1" && !process.env.VERCEL && process.env.ERA_TARGET !== "cloudflare" && !process.env.CF_PAGES;
/**
 * A hard 404 (status 404, not a "Page not found" page served with 200, which the root loading boundary would cause
 * if the page itself called notFound()). Rewritten to a path no route matches.
 */
const hardNotFound = (request: NextRequest) => NextResponse.rewrite(new URL("/_not-found-draft", request.url), { status: 404 });

const loginRedirect = (request: NextRequest) => {
  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
  return NextResponse.redirect(login);
};

/**
 * Convex Auth (ERA_BACKEND=convex): proxies the browser's sign-in / sign-out calls on /api/auth to the deployment,
 * keeps the session in httpOnly cookies, refreshes the token on navigation, and sends signed-out visitors away from
 * account pages, like the Supabase branch below. shouldHandleCode=false: Era never signs in from ?code= links.
 */
const convexAuth = convexAuthNextjsMiddleware(
  async (request, { convexAuth }) => {
    if (isProtected(request.nextUrl.pathname) && !(await convexAuth.isAuthenticated())) return loginRedirect(request);
  },
  { shouldHandleCode: false },
);

/**
 * Refreshes the session cookie on navigation so Server Components see a valid session, and sends signed-out visitors
 * away from account pages. Supabase by default; Convex Auth with ERA_BACKEND=convex (lib/backend.ts).
 *
 * Kept as `middleware.ts` (edge runtime) rather than Next 16's `proxy.ts` (Node only): on Cloudflare Workers the edge
 * build is ~100 KB gzip against ~480 KB for OpenNext's Node middleware bundle, which the free plan's 3 MB limit needs.
 * Everything here is Web-standard (fetch, WebCrypto, cookies), so it behaves the same on Vercel.
 */
export async function middleware(request: NextRequest, event: NextFetchEvent) {
  // The desktop app opens on the workspace, not the website's homepage (lib/desktop.ts).
  if (isDesktopApp && request.nextUrl.pathname === "/") {
    const home = request.nextUrl.clone();
    home.pathname = DESKTOP_HOME;
    home.search = "";
    return NextResponse.redirect(home);
  }
  // /api/auth is matched only for Convex Auth's proxy; every other API route authenticates itself.
  const convex = onConvex() && Boolean(convexUrl());
  if (isAuthApi(request.nextUrl.pathname)) {
    if (!convex) return NextResponse.next();
    // A new password (sign-up, reset with a code) that's in a known breach is refused before it reaches Convex.
    if (request.method === "POST") {
      const password = newPasswordIn(await request.clone().json().catch(() => null));
      if (password && (await isPwnedPassword(password))) return NextResponse.json({ error: PWNED_PASSWORD }, { status: 400 });
    }
    return convexAuth(request, event);
  }

  // Drafts: signed-out visitors (and everyone, for Epoch Studio when it's off) get a real 404 here; signed-in
  // non-admins get the page's own notFound().
  if (isDraft(request.nextUrl.pathname)) {
    const studio = request.nextUrl.pathname.startsWith("/epoch-studio");
    if ((studio && !epochStudioOn()) || !hasSession(request)) return hardNotFound(request);
  }

  // Send visitors on Vercel's auto-generated team URLs to the brand address.
  const canonical = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  const host = request.headers.get("host") ?? "";
  if (canonical && host.endsWith(".vercel.app") && host !== new URL(canonical).host && process.env.VERCEL_ENV === "production") {
    return NextResponse.redirect(new URL(request.nextUrl.pathname + request.nextUrl.search, canonical), 308);
  }

  // And page loads on the live Worker's own workers.dev address (src/lib/workers-dev.ts says what stays). 307, so no
  // browser keeps it: era.eraai.workers.dev stays a fallback if eraai.live itself ever has a problem.
  const away = workersDevRedirect(
    { host, method: request.method, path: request.nextUrl.pathname, search: request.nextUrl.search },
    canonical,
  );
  if (away) return NextResponse.redirect(away, 307);

  // Early-access gate (off unless EARLY_ACCESS_GATE=on): no valid code cookie → the waitlist page.
  if (earlyAccessGateOn() && !gateExempt(request.nextUrl.pathname)) {
    const cookie = request.cookies.get(EARLY_ACCESS_COOKIE)?.value;
    if (!cookie || cookie !== (await accessToken(earlyAccessCode()))) {
      const gate = request.nextUrl.clone();
      gate.pathname = "/early-access";
      gate.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
      return NextResponse.redirect(gate);
    }
  }

  // A visitor with no session cookie on a public page: nothing to refresh or protect, so skip the auth middleware
  // (it would only add work before the cached page is served).
  if (convex && !isProtected(request.nextUrl.pathname) && !request.cookies.getAll().some((c) => c.name.includes("__convexAuth"))) {
    return NextResponse.next();
  }
  if (convex) return convexAuth(request, event);
  if (onConvex()) return NextResponse.next(); // Convex selected but not configured (no NEXT_PUBLIC_CONVEX_URL): nothing to refresh

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();

  if (isProtected(request.nextUrl.pathname) && !data.user) return loginRedirect(request);
  return response;
}

export const config = {
  // Skip static assets, images and API routes (they authenticate themselves), except Convex Auth's /api/auth.
  matcher: ["/((?!_next/static|_next/image|api/|icon.svg|opengraph-image|robots.txt|sitemap.xml|manifest.webmanifest).*)", "/api/auth", "/api/auth/:path*"],
};
