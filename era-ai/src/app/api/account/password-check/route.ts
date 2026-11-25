import { NextResponse } from "next/server";
import { onConvex } from "@/lib/backend";
import { isPwnedPassword } from "@/lib/auth/pwned";
import { sessionToken } from "@/lib/convex/server";

/**
 * Settings → Security: is the new password in a known breach? Signed-in customers only. Sign-up and reset are checked
 * in middleware.ts on the /api/auth proxy; this covers the password change, which goes straight to Convex.
 * The password is never logged or stored; only a 5-character SHA-1 prefix leaves the worker (lib/auth/pwned.ts).
 */
export async function POST(req: Request) {
  if (!onConvex()) return NextResponse.json({ pwned: false });
  if (!(await sessionToken())) return NextResponse.json({ error: "NotSignedIn" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  if (typeof body?.password !== "string" || body.password.length > 200) return NextResponse.json({ error: "WeakPassword" }, { status: 400 });
  return NextResponse.json({ pwned: await isPwnedPassword(body.password) });
}
