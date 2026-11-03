import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { onConvex } from "@/lib/backend";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

/** Only allow same-site relative redirects. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/create";
}

/** Completes email confirmation, magic links and password-recovery links. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  // Convex Auth confirms and resets with codes typed into the form, so there is no link to complete. An old Supabase
  // link opened after the switch lands where it would have: signed in → next, otherwise the log-in page.
  if (onConvex()) {
    const dest = (await currentUser()) ? next : `/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent("That link has expired. Log in, or reset your password to get a code.")}`;
    return NextResponse.redirect(new URL(dest, url.origin));
  }
  const supabase = await supabaseServer();

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;

  const dest = ok ? next : `/login?error=${encodeURIComponent("That link is invalid or has expired. Request a new one.")}`;
  return NextResponse.redirect(new URL(dest, url.origin));
}
