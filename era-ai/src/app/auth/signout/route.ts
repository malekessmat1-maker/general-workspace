import { NextResponse } from "next/server";
import { onConvex } from "@/lib/backend";
import { convexAuthCookieNames, expiredCookie } from "@/lib/convex/auth-cookies";
import { sessionAction, sessionToken } from "@/lib/convex/server";
import { sameOrigin } from "@/lib/http";
import { supabaseServer } from "@/lib/supabase/server";
import { makeFunctionReference } from "convex/server";

const convexSignOut = makeFunctionReference<"action", Record<string, never>, null>("auth:signOut");

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Cross-site request blocked." }, { status: 403 });
  const response = NextResponse.redirect(new URL("/", req.url), { status: 303 });
  if (onConvex()) {
    // End the session on the deployment, then drop the cookies (the proxy would otherwise refresh them).
    if (await sessionToken()) await sessionAction(convexSignOut, {}).catch(() => undefined);
    const host = req.headers.get("host") ?? "";
    for (const name of convexAuthCookieNames(host)) response.cookies.set(name, "", expiredCookie(host));
    return response;
  }
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  return response;
}
