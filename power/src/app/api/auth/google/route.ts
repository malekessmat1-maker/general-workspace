import { NextResponse, type NextRequest } from "next/server";
import { googleAuthUrl } from "@/lib/server/google";
import { siteOrigin } from "@/lib/server/orders";

/** "Continue with Google" → Google's account picker. */
export async function GET(req: NextRequest) {
  const origin = siteOrigin(req.nextUrl.origin);
  const next = req.nextUrl.searchParams.get("next") ?? "";
  const url = await googleAuthUrl(origin, "login", next.startsWith("/") && !next.startsWith("//") ? next : "");
  return NextResponse.redirect(url ?? `${origin}/login?error=google_unavailable`);
}
