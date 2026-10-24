import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedAsset } from "@/lib/server/assets";
import { handle, HttpError } from "@/lib/server/http";
import { storage } from "@/lib/server/storage";
import { onUploadReceived, logEvent } from "@/lib/server/boost";

const Body = z.object({ parts: z.array(z.object({ partNumber: z.number().int().positive(), etag: z.string().optional() })).default([]) });

export const POST = handle(async (req: Request, ctx: { params: Promise<{ assetId: string }> }) => {
  const { assetId } = await ctx.params;
  const user = await requireUser();
  const { asset } = await getAuthorizedAsset(user, assetId);
  if (asset.uploaded_by !== user.id) throw new HttpError(403, "Not your upload");
  if (asset.status !== "uploading") throw new HttpError(409, "Upload already finished");
  const { parts } = Body.parse(await req.json().catch(() => ({})));
  const adapter = await storage();
  try {
    await adapter.completeMultipart({ storageKey: asset.storage_key!, uploadId: asset.upload_id!, parts, partCount: asset.part_count ?? 0 });
  } catch (e) {
    throw new HttpError(409, e instanceof Error ? e.message : "Could not assemble upload");
  }
  await q(`update assets set status = 'ready' where id = $1`, [asset.id]);
  if (asset.kind === "deliverable") {
    const d = await q<{ id: string }>(`select id from deliverables where asset_id = $1`, [asset.id]);
    if (d[0]) await logEvent({ projectId: asset.project_id, deliverableId: d[0].id, stage: "in_production", message: `Output uploaded for review: ${asset.filename}.`, actor: user.name, simulated: false });
  } else {
    await onUploadReceived(asset);
  }
  return NextResponse.json({ ok: true });
});
