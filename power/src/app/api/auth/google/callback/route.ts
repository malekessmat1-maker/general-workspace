import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { q, one, id } from "@/lib/server/db";
import { createSession, getUser, hashPassword, STAFF_ROLES, type Role } from "@/lib/server/auth";
import { finishGoogle } from "@/lib/server/google";
import { siteOrigin } from "@/lib/server/orders";
import { setSetting } from "@/lib/server/notify";
import { clearGmailCache } from "@/lib/server/email";
import { sendWelcomeEmail } from "@/lib/server/accountEmails";

export async function GET(req: NextRequest) {
  const origin = siteOrigin(req.nextUrl.origin);
  const sp = req.nextUrl.searchParams;
  const fail = (msg: string, to = "/login") => NextResponse.redirect(`${origin}${to}?error=${encodeURIComponent(msg)}`);
  if (sp.get("error")) return fail(sp.get("error") === "access_denied" ? "Google sign-in was cancelled." : "Google sign-in failed.");
  let g;
  try {
    g = await finishGoogle(origin, sp.get("code") ?? "", sp.get("state") ?? "");
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Google sign-in failed.");
  }

  // Admin → Emails → "Connect Gmail": keep a send-only token for contact@powerstudios.online.
  if (g.purpose === "gmail") {
    const me = await getUser();
    if (!me || me.role !== "admin") return fail("Only an admin can connect Gmail.", "/admin-login");
    if (!g.refreshToken || !g.scope.includes("gmail.send")) return fail("Google didn't grant permission to send email. Please try again and allow it.", "/admin/emails");
    await setSetting("gmail_refresh_token", g.refreshToken);
    await setSetting("gmail_sender", g.profile.email);
    clearGmailCache();
    return NextResponse.redirect(`${origin}/admin/emails?connected=1`);
  }

  if (!g.profile.verified) return fail("Your Google email isn't verified.");
  let user = await one<{ id: string; role: Role; google_sub: string | null }>(`select id, role, google_sub from users where google_sub = $1`, [g.profile.sub]);
  if (!user) {
    user = await one<{ id: string; role: Role; google_sub: string | null }>(`select id, role, google_sub from users where email = $1`, [g.profile.email]);
    if (user) await q(`update users set google_sub = $2 where id = $1 and google_sub is null`, [user.id, g.profile.sub]);
  }
  if (!user) {
    const uid = id("usr");
    await q(`insert into users (id, email, name, password_hash, role, google_sub) values ($1,$2,$3,$4,'client',$5)`, [
      uid,
      g.profile.email,
      g.profile.name.slice(0, 120),
      await hashPassword(randomBytes(24).toString("base64url")),
      g.profile.sub,
    ]);
    user = { id: uid, role: "client", google_sub: g.profile.sub };
    await sendWelcomeEmail({ id: uid, email: g.profile.email, name: g.profile.name });
  }
  await createSession(user.id);
  const dest = g.next || (STAFF_ROLES.includes(user.role) ? "/admin" : "/portal");
  return NextResponse.redirect(`${origin}${dest}`);
}
