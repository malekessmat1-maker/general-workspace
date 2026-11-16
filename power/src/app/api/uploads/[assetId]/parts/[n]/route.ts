import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedAsset } from "@/lib/server/assets";
import { handle, HttpError } from "@/lib/server/http";
import { storage } from "@/lib/server/storage";

// Part receiver for local disk (dev) and the Cloudflare R2 binding. With S3 keys, parts go to presigned URLs instead.
export const PUT = handle(async (req: Request, ctx: { params: Promise<{ assetId: string; n: string }> }) => {
  const { assetId, n } = await ctx.params;
  const user = await requireUser();
  const { asset } = await getAuthorizedAsset(user, assetId);
  if (asset.uploaded_by !== user.id) throw new HttpError(403, "Not your upload");
  if (asset.status !== "uploading") throw new HttpError(409, "Upload is not in progress");
  const part = Number(n);
  if (!Number.isInteger(part) || part < 1 || part > (asset.part_count ?? 0)) throw new HttpError(400, "Invalid part number");
  const adapter = await storage();
  if (!adapter.writePart) throw new HttpError(400, "Parts upload directly to storage in this environment");
  const expectedMax = asset.part_size ?? 0;
  // Every part but the last is exactly part_size; the last is the remainder.
  const expected = part < (asset.part_count ?? 0) ? expectedMax : Number(asset.size_bytes) - expectedMax * (part - 1);
  const len = Number(req.headers.get("content-length") ?? NaN);
  let etag: string;
  if (adapter.mode === "r2" && req.body && len === expected) {
    etag = await adapter.writePart(asset.storage_key!, part, req.body, asset.upload_id ?? "", len);
  } else {
    const data = new Uint8Array(await req.arrayBuffer());
    if (data.byteLength === 0 || data.byteLength > expectedMax || data.byteLength !== expected) throw new HttpError(400, "Invalid part size");
    etag = await adapter.writePart(asset.storage_key!, part, data, asset.upload_id ?? "", data.byteLength);
  }
  return NextResponse.json({ ok: true, partNumber: part, etag });
});
