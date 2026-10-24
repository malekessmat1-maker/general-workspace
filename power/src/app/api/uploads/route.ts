import { NextResponse } from "next/server";
import { z } from "zod";
import { q, id } from "@/lib/server/db";
import { requireUser, isStaff } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle, HttpError } from "@/lib/server/http";
import { storage, maxUploadBytes, StorageNotConfiguredError } from "@/lib/server/storage";
import { UPLOAD_TYPES, extOf, validateFile } from "@/lib/uploads";

const Body = z.object({
  projectId: z.string().min(1),
  filename: z.string().trim().min(1).max(240),
  mime: z.string().max(120).default(""),
  size: z.number().int().positive(),
  folder: z.string().trim().min(1).max(60).default("General"),
  deliverableId: z.string().optional(),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = Body.parse(await req.json());
  const project = await getAuthorizedProject(user, body.projectId);
  const err = validateFile(body.filename, body.mime, body.size, maxUploadBytes());
  if (err) throw new HttpError(400, err);

  // Clients upload footage/references. Only staff attach deliverable outputs.
  let kind: string = UPLOAD_TYPES[extOf(body.filename)].kind;
  if (body.deliverableId) {
    if (!isStaff(user)) throw new HttpError(403, "Only the POWER team can upload deliverables.");
    const d = await q(`select 1 from deliverables where id = $1 and project_id = $2`, [body.deliverableId, project.id]);
    if (!d.length) throw new HttpError(404, "Deliverable not found");
    kind = "deliverable";
  }

  let adapter;
  try {
    adapter = await storage();
  } catch (e) {
    if (e instanceof StorageNotConfiguredError) throw new HttpError(503, e.message);
    throw e;
  }

  const assetId = id("ast");
  const safeName = body.filename.replace(/[^\w.\- ]+/g, "_");
  const storageKey = `projects/${project.id}/${assetId}/${safeName}`;
  const up = await adapter.createMultipart({ assetId, storageKey, mime: body.mime, size: body.size });
  await q(
    `insert into assets (id, project_id, uploaded_by, kind, filename, mime, size_bytes, storage_key, folder, status, upload_id, part_size, part_count)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'uploading',$10,$11,$12)`,
    [assetId, project.id, user.id, kind, body.filename, body.mime || null, body.size, storageKey, body.folder, up.uploadId, up.partSize, up.partCount],
  );
  if (body.deliverableId) await q(`update deliverables set asset_id = $2, updated_at = now() where id = $1`, [body.deliverableId, assetId]);

  return NextResponse.json({ assetId, mode: up.mode, partSize: up.partSize, partCount: up.partCount, partUrls: up.partUrls });
});
