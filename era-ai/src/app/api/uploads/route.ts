import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { getStorage } from "@/lib/storage";
import { MAX_UPLOAD_BYTES, resolveVideoType, safeFileName } from "@/lib/storage/config";

const bodySchema = z.object({
  fileName: z.string().min(1).max(255),
  contentType: z.string().max(100),
  size: z.number().int().positive(),
});

/** Issues an upload target (presigned S3 URL or signed local URL) for one file. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "uploads", 30);
  if (limited) return limited;

  const storage = getStorage();
  if (!storage) {
    return jsonError(503, "Uploads aren't connected in this environment yet.", { code: "storage_unconfigured" });
  }

  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid file details.");
  const { fileName, contentType, size } = parsed.data;

  const type = resolveVideoType(fileName, contentType);
  if (!type) return jsonError(415, "That file type isn't supported. Upload MP4, MOV, WebM or MKV.");
  if (size > MAX_UPLOAD_BYTES) return jsonError(413, "That file is larger than the upload limit.");

  const day = new Date().toISOString().slice(0, 10);
  const key = `uploads/${day}/${randomUUID()}/${safeFileName(fileName)}`;
  const target = await storage.createUploadTarget({ key, contentType: type, size });
  return NextResponse.json({ key, target });
}
