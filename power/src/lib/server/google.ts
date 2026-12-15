import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { googleClient } from "./email";

/*
 * One Google OAuth client powers both "Sign in with Google" (openid email profile) and the one-time
 * "Connect Gmail" for automatic emails (gmail.send). Both come back to the same callback URL:
 *   https://powerstudios.online/api/auth/google/callback
 */
export type GooglePurpose = "login" | "gmail";
const STATE_COOKIE = "power_g_state";

export const googleRedirectUri = (origin: string) => `${origin.replace(/\/$/, "")}/api/auth/google/callback`;

export async function googleAuthUrl(origin: string, purpose: GooglePurpose, next = "") {
  const client = await googleClient();
  if (!client) return null;
  const nonce = randomBytes(18).toString("base64url");
  (await cookies()).set(STATE_COOKIE, JSON.stringify({ nonce, purpose, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  const params = new URLSearchParams({
    client_id: client.id,
    redirect_uri: googleRedirectUri(origin),
    response_type: "code",
    state: nonce,
    scope: purpose === "gmail" ? "openid email https://www.googleapis.com/auth/gmail.send" : "openid email profile",
    ...(purpose === "gmail" ? { access_type: "offline", prompt: "consent", login_hint: "contact@powerstudios.online" } : { prompt: "select_account" }),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

/** Checks the state, swaps the code for tokens and returns the Google profile. */
export async function finishGoogle(origin: string, code: string, state: string) {
  const jar = await cookies();
  const raw = jar.get(STATE_COOKIE)?.value;
  jar.delete(STATE_COOKIE);
  const saved = raw ? (JSON.parse(raw) as { nonce: string; purpose: GooglePurpose; next: string }) : null;
  if (!saved || saved.nonce !== state) throw new Error("This sign-in link expired. Please try again.");
  const client = await googleClient();
  if (!client) throw new Error("Google sign-in is not set up yet.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: client.id, client_secret: client.secret, redirect_uri: googleRedirectUri(origin), grant_type: "authorization_code" }),
  });
  const tok = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; scope?: string; error_description?: string; error?: string };
  if (!tok.access_token) throw new Error(`Google sign-in failed: ${tok.error_description || tok.error || r.status}`);
  const u = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${tok.access_token}` } });
  const profile = (await u.json().catch(() => ({}))) as { sub?: string; email?: string; email_verified?: boolean; name?: string };
  if (!profile.sub || !profile.email) throw new Error("Google didn't share an email address.");
  return { purpose: saved.purpose, next: saved.next, profile: { sub: profile.sub, email: profile.email.toLowerCase(), verified: profile.email_verified !== false, name: profile.name || profile.email.split("@")[0] }, refreshToken: tok.refresh_token, scope: tok.scope ?? "" };
}
