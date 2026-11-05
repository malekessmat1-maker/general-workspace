import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedAsset } from "@/lib/server/assets";
import { handle, HttpError } from "@/lib/server/http";
import { storage } from "@/lib/server/storage";

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ assetId: string }> }) => {
  const { assetId } = await ctx.params;
  const user = await requireUser();
  const { asset } = await getAuthorizedAsset(user, assetId);
  if (asset.uploaded_by !== user.id) throw new HttpError(403, "Not your upload");
  if (asset.status !== "uploading") return NextResponse.json({ ok: true });
  try {
    await (await storage()).abortMultipart({ storageKey: asset.storage_key!, uploadId: asset.upload_id! });
  } catch (e) {
    console.error("abort failed", e);
  }
  await q(`update deliverables set asset_id = null where asset_id = $1`, [asset.id]);
  await q(`delete from assets where id = $1`, [asset.id]);
  return NextResponse.json({ ok: true });
});
