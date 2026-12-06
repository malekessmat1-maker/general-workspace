import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedAsset } from "@/lib/server/assets";
import { handle, HttpError } from "@/lib/server/http";
import { storage } from "@/lib/server/storage";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const { asset } = await getAuthorizedAsset(user, id);
  if (asset.kind === "link" && asset.url) return NextResponse.redirect(asset.url);
  if (asset.status !== "ready" || !asset.storage_key) throw new HttpError(409, "File is not ready yet");
  const adapter = await storage();
  const inline = new URL(req.url).searchParams.get("inline") === "1";
  const signed = await adapter.downloadUrl(asset.storage_key, asset.filename);
  if (signed) return NextResponse.redirect(signed);
  if (!adapter.readStream) throw new HttpError(500, "Storage cannot stream this file");
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  const range = m && m[1] ? { start: Number(m[1]), end: m[2] ? Number(m[2]) : undefined } : undefined;
  const { stream, size, start, end } = await adapter.readStream(asset.storage_key, range);
  return new Response(stream, {
    status: range ? 206 : 200,
    headers: {
      "content-type": asset.mime || "application/octet-stream",
      "content-length": String(end - start + 1),
      "accept-ranges": "bytes",
      ...(range ? { "content-range": `bytes ${start}-${end}/${size}` } : {}),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="${asset.filename.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
    },
  });
});
