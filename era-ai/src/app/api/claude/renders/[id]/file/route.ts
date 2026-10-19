import { get } from "@vercel/blob";
import { z } from "zod";
import { jsonError } from "@/lib/http";
import { renderStore } from "@/lib/render/server";
import { effectiveStatus } from "@/lib/render/status";
import { currentUser } from "@/lib/supabase/server";

export const maxDuration = 300;

/**
 * The rendered MP4, for its owner only, from the private Blob store. Supports Range requests, so the
 * player can seek (Safari needs it). `?download=1` saves it as a file. Gone after 24 hours.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/claude/renders/[id]/file">) {
  // The session check only (no profile or wallet reads): a player makes many Range requests.
  const account = await currentUser();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError(404, "Not found.");
  const row = await renderStore().getRender(id, account.id).catch(() => null);
  if (!row || !row.output_key || row.mock) return jsonError(404, "Not found.");
  if (effectiveStatus(row) !== "done") return jsonError(410, "This video has expired. Render it again from the chat — it's free.");
  if (!row.output_key.startsWith(`results/${account.id}/renders/`)) return jsonError(404, "Not found.");

  const range = req.headers.get("range");
  const res = await get(row.output_key, { access: "private", ...(range && /^bytes=\d*-\d*$/.test(range) ? { headers: { range } } : {}) }).catch(() => null);
  if (!res || res.statusCode !== 200) return jsonError(404, "The video file is no longer stored.");
  const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store" });
  for (const h of ["content-length", "content-range", "etag", "last-modified"]) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (new URL(req.url).searchParams.get("download") === "1") headers.set("Content-Disposition", `attachment; filename="era-${id.slice(0, 8)}.mp4"`);
  return new Response(res.stream, { status: res.headers.get("content-range") ? 206 : 200, headers });
}
