import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getAccount } from "@/lib/account";
import { jsonError, limit } from "@/lib/http";
import { authorizeUrl, pkcePair, safeReturn, signState } from "@/lib/social/oauth";
import { isPlatform, redirectUri } from "@/lib/social/platforms";
import { credsFor, offered, sealKey, siteUrl } from "@/lib/social/server";

/** Starts connecting: a state bound to this customer (and the PKCE verifier) in a signed, short-lived cookie. */
export async function GET(req: Request, ctx: RouteContext<"/api/social/[platform]/connect">) {
  const account = await getAccount();
  const { platform } = await ctx.params;
  const back = safeReturn(new URL(req.url).searchParams.get("return"));
  if (!account) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(back)}`, req.url));
  if (!isPlatform(platform) || !offered().includes(platform)) return jsonError(404, "That platform isn't available.");
  const limited = limit(req, "social-connect", 20);
  if (limited) return limited;
  const creds = credsFor(platform)!;
  const key = sealKey()!;
  const state = randomBytes(24).toString("hex");
  const pkce = pkcePair();
  (await cookies()).set(`era_oauth_${platform}`, signState({ s: state, p: platform, u: account.id, v: pkce.verifier, r: back, t: Date.now() }, key), {
    httpOnly: true, secure: true, sameSite: "lax", path: `/api/social/${platform}/callback`, maxAge: 600,
  });
  return NextResponse.redirect(authorizeUrl(platform, creds, redirectUri(siteUrl(req), platform), state, pkce.challenge));
}
