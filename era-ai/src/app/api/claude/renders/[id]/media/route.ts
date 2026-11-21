import { jsonError } from "@/lib/http";
import { clipKeyFor } from "@/lib/claude/clips";
import { renderRpc } from "@/lib/render/server";
import { hashRenderToken } from "@/lib/render/service";
import { createSupabaseRenderStore } from "@/lib/render/supabase-store";
import { openStoredFile } from "@/lib/storage/read";
import { isRowId } from "@/lib/ids";

export const maxDuration = 300;

/**
 * The footage for a render, for its sandbox only: the request must carry the render's one-time token,
 * and only while the render runs. With several main clips, `?clip=<n>` (0-based) is the n-th clip of the export.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/claude/renders/[id]/media">) {
  const { id } = await ctx.params;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!isRowId(id) || !token) return jsonError(404, "Not found.");
  const media = await renderRpc<{ user_id: string; key: string } | null>("server_claude_render_media", { p_render_id: id, p_token_hash: hashRenderToken(token) }).catch(() => null);
  if (!media || !media.key?.startsWith(`uploads/${media.user_id}/`)) return jsonError(404, "Not found.");
  const param = new URL(req.url).searchParams.get("clip");
  let input = null;
  if (param && param !== "0") {
    // The token checked out: the other clips are on the export this render belongs to.
    const store = createSupabaseRenderStore(renderRpc);
    const render = await store.getRender(id, media.user_id).catch(() => null);
    const exportJob = render ? await store.getJob(render.export_id, media.user_id).catch(() => null) : null;
    input = exportJob?.input ?? null;
  }
  const clip = clipKeyFor(media, input, param);
  if (!clip) return jsonError(404, "Not found.");
  const file = await openStoredFile(clip.key);
  if (!file) return jsonError(404, "The footage is no longer stored.");
  return new Response(file.stream, { headers: { "Content-Type": file.contentType, "Cache-Control": "private, no-store" } });
}
