import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError, limit } from "@/lib/http";
import { listVideos } from "@/lib/social/api";
import { PLATFORM_DEFS, isPlatform } from "@/lib/social/platforms";
import { credsFor, tokensFor } from "@/lib/social/server";

/** The connected account's recent videos, through the platform's API. */
export async function GET(req: Request, ctx: RouteContext<"/api/social/[platform]/videos">) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { platform } = await ctx.params;
  if (!isPlatform(platform)) return jsonError(404, "Not found.");
  const limited = limit(req, "social-videos", 30);
  if (limited) return limited;
  try {
    const t = await tokensFor(account.id, platform);
    if (!t) return jsonError(404, `Connect ${PLATFORM_DEFS[platform].name} first.`, { code: "not_connected" });
    const videos = await listVideos(platform, credsFor(platform)!, t.tokens.access, t.account.account_id);
    // File links stay on the server: the browser imports by id.
    return NextResponse.json({ videos: videos.map((v) => ({ ...v, fileUrl: undefined, importable: Boolean(v.fileUrl) })) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[social] list failed:", (err as Error).message);
    return jsonError(502, `${PLATFORM_DEFS[platform].name} didn't answer. Try again, or reconnect it in Settings.`);
  }
}
