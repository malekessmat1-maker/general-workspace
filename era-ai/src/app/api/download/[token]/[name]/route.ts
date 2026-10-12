import { NextResponse } from "next/server";
import { corsHeaders, preflight } from "@/lib/api-auth";
import { limit } from "@/lib/http";
import { openResult } from "@/lib/storage/results";
import { fileLinkSecret } from "@/lib/video/config";
import { verifyFileLink } from "@/lib/video/links";

/** Signed, one-hour download of a finished video (links handed out by the API and MCP tools). */
export async function GET(req: Request, ctx: RouteContext<"/api/download/[token]/[name]">) {
  const limited = limit(req, "downloads", 60);
  if (limited) return limited;
  const { token, name } = await ctx.params;
  const key = verifyFileLink(fileLinkSecret(), token);
  if (!key || !/^results\/[\w-]+\/[\w-]+\.mp4$/.test(key)) return NextResponse.json({ error: "Link expired or invalid." }, { status: 404, headers: corsHeaders });
  const stored = await openResult(key, req.headers.get("range"));
  if (stored === "unsatisfiable") return new NextResponse(null, { status: 416 });
  if (!stored) return NextResponse.json({ error: "Not found." }, { status: 404, headers: corsHeaders });
  const filename = /^[\w.-]{1,80}\.mp4$/.test(name) ? name : "era-ai-video.mp4";
  const headers: Record<string, string> = {
    ...corsHeaders,
    "Content-Type": "video/mp4",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Robots-Tag": "noindex",
  };
  if (stored.range) {
    headers["Content-Range"] = `bytes ${stored.range.start}-${stored.range.end}/${stored.size}`;
    headers["Content-Length"] = String(stored.range.end - stored.range.start + 1);
    return new NextResponse(stored.stream, { status: 206, headers });
  }
  headers["Content-Length"] = String(stored.size);
  return new NextResponse(stored.stream, { headers });
}
export const OPTIONS = preflight;
