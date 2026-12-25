import { cookies } from "next/headers";
import { jsonError, limit } from "@/lib/http";
import { onConvex } from "@/lib/backend";
import { currentUser } from "@/lib/supabase/server";
import { storageFor } from "@/lib/storage";
import { openForReviewer } from "@/lib/review/server";

export const maxDuration = 300;

/**
 * One version of a review link's video, for whoever holds the link (and its password, if it has one). Range requests
 * for seeking; `?download=1` only when the owner allowed downloads.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/review/link/[token]/video">) {
  if (!onConvex()) return jsonError(404, "Not found.");
  const limited = limit(req, "review-video", 600);
  if (limited) return limited;
  const { token } = await ctx.params;
  const viewer = await currentUser().catch(() => null);
  const r = await openForReviewer(token, await cookies(), viewer?.id ?? null);
  if (!r || !r.unlocked) return jsonError(404, "Not found.");
  const url = new URL(req.url);
  const v = Number(url.searchParams.get("v") ?? r.link.video_keys.length - 1);
  const key = Number.isInteger(v) && v >= 0 ? r.link.video_keys[v] : undefined;
  if (!key) return jsonError(404, "Not found.");
  const download = url.searchParams.get("download") === "1";
  if (download && !r.link.allow_download) return jsonError(403, "Downloads are turned off for this review.");

  const range = req.headers.get("range");
  const safeRange = range && /^bytes=\d*-\d*$/.test(range) ? range : null;
  for (const d of storageFor()) {
    let file: { stream: ReadableStream; size: number | null; contentRange: string | null } | null = null;
    if (safeRange && d.openRange) file = await d.openRange(key, safeRange).catch(() => null);
    if (!file) {
      const size = await d.objectSize(key).catch(() => null);
      if (size === null) continue;
      const whole = await d.open(key).catch(() => null);
      if (whole) file = { stream: whole.stream, size, contentRange: null };
    }
    if (!file) continue;
    const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" });
    if (file.size !== null) headers.set("content-length", String(file.size));
    if (file.contentRange) headers.set("content-range", file.contentRange);
    if (download) headers.set("Content-Disposition", `attachment; filename="${r.link.title.replace(/[^\w .-]+/g, "").slice(0, 60) || "review"}-v${v + 1}.mp4"`);
    return new Response(file.stream, { status: file.contentRange ? 206 : 200, headers });
  }
  return jsonError(404, "The video file is no longer stored.");
}
