import { jsonError } from "@/lib/http";
import { renderStore } from "@/lib/render/server";
import { storageFor } from "@/lib/storage";
import { effectiveStatus } from "@/lib/render/status";
import { currentUser } from "@/lib/supabase/server";
import { isRowId } from "@/lib/ids";
import { exportUsed } from "@/lib/training/server";

export const maxDuration = 300;

/**
 * The rendered MP4, for its owner only, from private storage (Vercel Blob, or R2/S3 for Era Box on Docker). Supports Range requests, so the
 * player can seek (Safari needs it). `?download=1` saves it as a file. Gone after 24 hours.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/claude/renders/[id]/file">) {
  // The session check only (no profile or wallet reads): a player makes many Range requests.
  const account = await currentUser();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!isRowId(id)) return jsonError(404, "Not found.");
  const row = await renderStore().getRender(id, account.id).catch(() => null);
  if (!row || !row.output_key || row.mock) return jsonError(404, "Not found.");
  if (effectiveStatus(row) !== "done") return jsonError(410, "This video has expired. Render it again from the chat — it's free.");
  if (!row.output_key.startsWith(`results/${account.id}/renders/`)) return jsonError(404, "Not found.");

  const range = req.headers.get("range");
  const file = await openRender(row.output_key, range && /^bytes=\d*-\d*$/.test(range) ? range : null);
  if (!file) return jsonError(404, "The video file is no longer stored.");
  const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store" });
  if (file.size !== null) headers.set("content-length", String(file.size));
  if (file.contentRange) headers.set("content-range", file.contentRange);
  if (new URL(req.url).searchParams.get("download") === "1") {
    headers.set("Content-Disposition", `attachment; filename="era-${id.slice(0, 8)}.mp4"`);
    // One signal per download, not per byte range a resumed download asks for.
    if (!range || /^bytes=0-/.test(range)) exportUsed(account.id, row.export_id, row.plan_job_id, "download");
  }
  return new Response(file.stream, { status: file.contentRange ? 206 : 200, headers });
}

/** The render from whichever backend holds it: a byte range when the player asked for one, else the whole file. */
async function openRender(key: string, range: string | null): Promise<{ stream: ReadableStream; size: number | null; contentRange: string | null } | null> {
  for (const d of storageFor()) {
    if (range && d.openRange) {
      const part = await d.openRange(key, range).catch(() => null);
      if (part) return part;
      continue;
    }
    const size = await d.objectSize(key).catch(() => null);
    if (size === null) continue;
    const whole = await d.open(key).catch(() => null);
    if (whole) return { stream: whole.stream, size, contentRange: null };
  }
  return null;
}
