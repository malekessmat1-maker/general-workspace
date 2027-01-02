import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedAsset } from "@/lib/server/assets";
import { handle, HttpError } from "@/lib/server/http";
import { storage } from "@/lib/server/storage";
import { onUploadReceived, logEvent } from "@/lib/server/boost";
import { ensurePortalCode, touchProject } from "@/lib/server/booster";
import { notify } from "@/lib/server/notify";
import { formatBytes } from "@/lib/uploads";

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
    const d = await q<{ id: string; auto_release: boolean; title: string }>(`select id, auto_release, title from deliverables where asset_id = $1`, [asset.id]);
    if (d[0]?.auto_release) {
      // COMPLETED upload from BOOSTER: release to the client immediately and count it against the package.
      await q(`update deliverables set released = true, stage = 'delivered', counted_in_quota = true, updated_at = now() where id = $1 and released = false`, [d[0].id]);
      await q(`update projects set videos_used = videos_used + 1 where id = $1`, [asset.project_id]);
      await logEvent({ projectId: asset.project_id, deliverableId: d[0].id, stage: "delivered", message: `Completed: ${d[0].title} is ready to download.`, actor: user.name, simulated: false });
      await touchProject(asset.project_id);
      return NextResponse.json({ ok: true });
    }
    if (d[0]) await logEvent({ projectId: asset.project_id, deliverableId: d[0].id, stage: "in_production", message: `Output uploaded for review: ${asset.filename}.`, actor: user.name, simulated: false });
  } else {
    await onUploadReceived(asset);
    const code = await ensurePortalCode(asset.project_id);
    await notify(`📥 New file uploaded to client portal ${code}: ${asset.filename} (${formatBytes(Number(asset.size_bytes))})`, {
      kind: "upload",
      projectId: asset.project_id,
      path: `/portal/projects/${asset.project_id}`,
    });
    await touchProject(asset.project_id);
  }
  return NextResponse.json({ ok: true });
});
