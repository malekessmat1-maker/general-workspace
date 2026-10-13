import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase session cookie on navigation so Server Components see
 * a valid session, and sends signed-out visitors away from account pages.
 */
export async function proxy(request: NextRequest) {
  // Send visitors on Vercel's auto-generated team URLs to the brand address.
  const canonical = process.env.NEXT_PUBLIC_SITE_URL;
  const host = request.headers.get("host") ?? "";
  if (canonical && host.endsWith(".vercel.app") && host !== new URL(canonical).host && process.env.VERCEL_ENV === "production") {
    return NextResponse.redirect(new URL(request.nextUrl.pathname + request.nextUrl.search, canonical), 308);
  }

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

  // /chat itself explains Chat to logged-out visitors before asking them to sign in; conversations stay protected.
  const protectedPath = /^\/(settings|projects|admin)(\/|$)/.test(request.nextUrl.pathname) || /^\/chat\/.+/.test(request.nextUrl.pathname);
  if (protectedPath && !data.user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  // Skip static assets, images and API routes (they authenticate themselves).
  matcher: ["/((?!_next/static|_next/image|api/|icon.svg|opengraph-image|robots.txt|sitemap.xml|manifest.webmanifest).*)"],
};
