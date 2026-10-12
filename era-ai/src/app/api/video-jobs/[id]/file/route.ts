import { NextResponse } from "next/server";
import { jsonError, limit } from "@/lib/http";
import { openResult } from "@/lib/storage/results";
import { loadOwnedJob } from "@/lib/video/access";
import { resultFileName } from "@/lib/video/status";

/**
 * Streams a finished version from Era's private storage to its owner (or an
 * admin): inline for the preview player, as an attachment with ?download=1.
 * The bytes are exactly what was delivered — nothing is re-encoded.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/video-jobs/[id]/file">) {
  const limited = limit(req, "video-file", 120);
  if (limited) return limited;
  const { id } = await ctx.params;
  const found = await loadOwnedJob(id);
  if ("error" in found) return jsonError(found.error, found.error === 401 ? "Log in first." : "Not found.");
  const { job } = found;
  if (job.status !== "completed" || !job.resultKey) return jsonError(404, "This version isn't ready yet.");

  const stored = await openResult(job.resultKey, req.headers.get("range"));
  if (stored === "unsatisfiable") return new NextResponse(null, { status: 416 });
  if (!stored) return jsonError(404, "File is no longer available.");

  const download = new URL(req.url).searchParams.get("download") === "1";
  const name = resultFileName(job.prompt, job.version);
  const headers: Record<string, string> = {
    "Content-Type": stored.contentType,
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  if (stored.range) {
    headers["Content-Range"] = `bytes ${stored.range.start}-${stored.range.end}/${stored.size}`;
    headers["Content-Length"] = String(stored.range.end - stored.range.start + 1);
    return new NextResponse(stored.stream, { status: 206, headers });
  }
  headers["Content-Length"] = String(stored.size);
  return new NextResponse(stored.stream, { headers });
}
