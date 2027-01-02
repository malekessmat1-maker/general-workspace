import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { listVideos } from "@/lib/social/api";
import { PLATFORM_DEFS, isPlatform } from "@/lib/social/platforms";
import { credsFor, importToUploads, tokensFor } from "@/lib/social/server";

export const maxDuration = 300;

/** Imports one of the customer's own videos into their uploads (where the platform's API gives the file). */
export async function POST(req: Request, ctx: RouteContext<"/api/social/[platform]/import">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { platform } = await ctx.params;
  if (!isPlatform(platform)) return jsonError(404, "Not found.");
  const d = PLATFORM_DEFS[platform];
  if (!d.can.import) return jsonError(400, `${d.name} doesn't let apps download videos. Download it from ${d.name} and drop the file here.`, { code: "manual", link: d.manualDownload });
  const limited = limit(req, "social-import", 25);
  if (limited) return limited;
  const parsed = z.object({ ids: z.array(z.string().max(64)).min(1).max(20) }).safeParse(await readJson(req, 4_000).catch(() => null));
  if (!parsed.success) return jsonError(400, "Pick the videos to import.");
  try {
    const t = await tokensFor(account.id, platform);
    if (!t) return jsonError(404, `Connect ${d.name} first.`, { code: "not_connected" });
    const videos = await listVideos(platform, credsFor(platform)!, t.tokens.access, t.account.account_id);
    const keys: string[] = [];
    for (const id of parsed.data.ids) {
      const v = videos.find((x) => x.id === id);
      if (!v?.fileUrl) continue;
      keys.push(await importToUploads(account.id, v.fileUrl, v.title));
    }
    if (!keys.length) return jsonError(404, "Those videos couldn't be found on the account.");
    return NextResponse.json({ keys });
  } catch (err) {
    console.error("[social] import failed:", (err as Error).message);
    return jsonError(502, (err as Error).message.slice(0, 200));
  }
}
