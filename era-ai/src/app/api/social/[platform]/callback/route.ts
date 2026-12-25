import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { exchangeCode, fetchProfile, readState } from "@/lib/social/oauth";
import { PLATFORM_DEFS, isPlatform, redirectUri } from "@/lib/social/platforms";
import { credsFor, offered, saveAccount, sealKey, siteUrl } from "@/lib/social/server";

/**
 * The platform sends the customer back here. Checks the state against the signed cookie and the signed-in account,
 * swaps the code for tokens, reads which account it is, seals and saves, then returns where they started.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/social/[platform]/callback">) {
  const { platform } = await ctx.params;
  const url = new URL(req.url);
  const back = (path: string, q: Record<string, string>) => {
    const to = new URL(path, siteUrl(req));
    for (const [k, v] of Object.entries(q)) to.searchParams.set(k, v);
    return NextResponse.redirect(to);
  };
  if (!isPlatform(platform) || !offered().includes(platform)) return back("/settings", { social_error: "unavailable" });
  const jar = await cookies();
  const cookieName = `era_oauth_${platform}`;
  const st = readState(jar.get(cookieName)?.value, sealKey()!);
  jar.delete({ name: cookieName, path: `/api/social/${platform}/callback` });
  const account = await getAccount();
  if (!st || !account || st.u !== account.id || st.p !== platform || st.s !== url.searchParams.get("state")) {
    return back("/settings", { social_error: "expired" });
  }
  const code = url.searchParams.get("code");
  if (!code) return back(st.r, { social_error: url.searchParams.get("error") === "access_denied" ? "denied" : "failed", platform });
  try {
    const creds = credsFor(platform)!;
    const tokens = await exchangeCode(platform, creds, code, redirectUri(siteUrl(req), platform), st.v);
    const profile = await fetchProfile(platform, creds, tokens.access);
    await saveAccount(account.id, platform, profile, tokens);
    return back(st.r, { connected: platform });
  } catch (err) {
    console.error(`[social] ${PLATFORM_DEFS[platform].name} connect failed:`, (err as Error).message);
    return back(st.r, { social_error: "failed", platform });
  }
}
