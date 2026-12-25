import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/server/auth";
import { googleAuthUrl } from "@/lib/server/google";
import { siteOrigin } from "@/lib/server/orders";

/** Admin → Emails → "Connect Gmail": sign in as contact@powerstudios.online and allow sending. */
export async function GET(req: NextRequest) {
  const origin = siteOrigin(req.nextUrl.origin);
  const me = await getUser();
  if (!me || me.role !== "admin") return NextResponse.redirect(`${origin}/admin-login`);
  const url = await googleAuthUrl(origin, "gmail");
  return NextResponse.redirect(url ?? `${origin}/admin/emails?error=${encodeURIComponent("Save the Google client ID and secret first.")}`);
}
