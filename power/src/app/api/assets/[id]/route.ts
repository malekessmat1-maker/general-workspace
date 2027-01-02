import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser, isStaff } from "@/lib/server/auth";
import { getAuthorizedAsset } from "@/lib/server/assets";
import { touchProject } from "@/lib/server/booster";
import { handle, HttpError } from "@/lib/server/http";
import { storage } from "@/lib/server/storage";

const Body = z.object({ folder: z.string().trim().min(1).max(60) });

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const { asset } = await getAuthorizedAsset(user, id);
  if (asset.kind === "deliverable" && !isStaff(user)) throw new HttpError(403, "Deliverables are organized by the POWER team");
  const { folder } = Body.parse(await req.json());
  await q(`update assets set folder = $2 where id = $1`, [asset.id, folder]);
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const { asset } = await getAuthorizedAsset(user, id);
  if (!isStaff(user) && (asset.uploaded_by !== user.id || asset.kind === "deliverable")) throw new HttpError(403, "You can only remove files you uploaded");
  if (asset.storage_key && asset.status !== "failed") {
    try {
      await (await storage()).abortMultipart({ storageKey: asset.storage_key, uploadId: asset.upload_id ?? "" });
    } catch {
      /* S3: completed objects are cleaned up by bucket lifecycle rules */
    }
  }
  await q(`update deliverables set asset_id = null where asset_id = $1`, [asset.id]);
  await q(`delete from assets where id = $1`, [asset.id]);
  await touchProject(asset.project_id);
  return NextResponse.json({ ok: true });
});
