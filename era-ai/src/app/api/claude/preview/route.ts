import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { getRenderService } from "@/lib/render/server";
import { renderNotInstalled } from "@/lib/render/supabase-store";
import type { RenderSpec } from "../../../../../sandbox/render/src/types";
import { isRowId } from "@/lib/ids";
import { brollIndex } from "@/lib/claude/broll";
import { browserMediaUrl, customerCredit } from "@/lib/media/proxy";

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
  if (!isRowId(jobId)) return jsonError(400, "Say which plan.");
  try {
    const r = await getRenderService().preview(account.id, jobId!);
    if (!r.ok) return jsonError(r.code === "not_found" ? 404 : 409, r.reason, { code: r.code });
    const asset = (key: string) => `/api/claude/asset?key=${encodeURIComponent(key)}`;
    const vo = r.spec.voiceover;
    const spec: RenderSpec = {
      ...r.spec,
      ...(vo?.key ? { voiceover: { text: vo.text, ...(vo.voice ? { voice: vo.voice } : {}), url: asset(vo.key) } } : {}),
      scenes: r.spec.scenes.map((s) => {
        if (!s.media) return s;
        // The customer's own b-roll plays from their footage route (the plan's own b-roll list), never by key.
        const n = brollIndex(s.media.url);
        if (n !== null) {
          const { key: _key, ...media } = s.media;
          void _key;
          return { ...s, media: { ...media, url: `/api/claude/footage?jobId=${encodeURIComponent(r.brollJobId)}&broll=${n}` } };
        }
        if (!s.media.url && s.media.key) return { ...s, media: { ...s.media, url: asset(s.media.key), credit: customerCredit(s.media.credit) } };
        // AI images play through Era's media proxy, credited without a vendor or model name (EPOCH-9 P0-6)
        return { ...s, media: { ...s.media, url: browserMediaUrl(s.media.url), credit: customerCredit(s.media.credit) } };
      }),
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
