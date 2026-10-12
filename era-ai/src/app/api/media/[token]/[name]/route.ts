import { NextResponse } from "next/server";
import { limit } from "@/lib/http";
import { referenceTypeFor } from "@/lib/storage/config";
import { openUpload } from "@/lib/storage/results";
import { fileLinkSecret } from "@/lib/video/config";
import { verifyFileLink } from "@/lib/video/links";

/**
 * Short-lived signed link to one reference image, so the video service can
 * copy it when a job starts. Only keys under uploads/{user}/refs/ are served,
 * the link expires, and the response is never cached or indexed.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/media/[token]/[name]">) {
  const limited = limit(req, "media-links", 120);
  if (limited) return limited;
  const { token } = await ctx.params;
  const key = verifyFileLink(fileLinkSecret(), token);
  const type = key ? referenceTypeFor(key) : null;
  if (!key || !type || !/^uploads\/[\w-]+\/refs\/[\w\-/.]+$/.test(key) || key.includes("..")) {
    return NextResponse.json({ error: "Link expired or invalid." }, { status: 404 });
  }
  const file = await openUpload(key);
  if (!file) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return new NextResponse(file.stream, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(file.size),
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
