import { z } from "zod";
import { jsonError } from "@/lib/http";
import { renderRpc } from "@/lib/render/server";
import { hashRenderToken } from "@/lib/render/service";
import { openStoredFile } from "@/lib/storage/read";

export const maxDuration = 300;

/**
 * The footage for a render, for its sandbox only: the request must carry the render's one-time token,
 * and only while the render runs.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/claude/renders/[id]/media">) {
  const { id } = await ctx.params;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!z.uuid().safeParse(id).success || !token) return jsonError(404, "Not found.");
  const media = await renderRpc<{ user_id: string; key: string } | null>("server_claude_render_media", { p_render_id: id, p_token_hash: hashRenderToken(token) }).catch(() => null);
  if (!media || !media.key?.startsWith(`uploads/${media.user_id}/`)) return jsonError(404, "Not found.");
  const file = await openStoredFile(media.key);
  if (!file) return jsonError(404, "The footage is no longer stored.");
  return new Response(file.stream, { headers: { "Content-Type": file.contentType, "Cache-Control": "private, no-store" } });
}
