import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { getRenderService } from "@/lib/render/server";
import { renderNotInstalled } from "@/lib/render/supabase-store";
import type { RenderSpec } from "../../../../../sandbox/render/src/types";

export const maxDuration = 60;

/**
 * The render spec of one plan (an export or a revision), for the chat's player: exactly what a render would draw,
 * with its stock media found and AI images made. Footage and private images are served by the routes next door,
 * so the browser plays them without the files ever being public.
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const jobId = new URL(req.url).searchParams.get("jobId");
  if (!z.uuid().safeParse(jobId).success) return jsonError(400, "Say which plan.");
  try {
    const r = await getRenderService().preview(account.id, jobId!);
    if (!r.ok) return jsonError(r.code === "not_found" ? 404 : 409, r.reason, { code: r.code });
    const spec: RenderSpec = {
      ...r.spec,
      scenes: r.spec.scenes.map((s) =>
        s.media && !s.media.url && s.media.key ? { ...s, media: { ...s.media, url: `/api/claude/asset?key=${encodeURIComponent(s.media.key)}` } } : s,
      ),
    };
    return NextResponse.json(
      { spec, footage: r.mediaKey ? `/api/claude/footage?jobId=${r.exportId}` : null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    if (renderNotInstalled(err)) return jsonError(503, "Previews aren't set up yet.", { code: "not_installed" });
    console.error("[claude/preview]", (err as Error).message);
    return jsonError(500, "The preview couldn't be built. Please try again.");
  }
}
