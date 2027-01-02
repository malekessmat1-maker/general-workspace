import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { getBoxLauncher } from "@/lib/box";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { paidAllowed } from "@/lib/paid-access-server";
import { getStorage } from "@/lib/storage";
import { MAX_REFERENCE_BYTES, MAX_REFERENCE_VIDEO_BYTES, MAX_UPLOAD_BYTES, referencePrefix, referenceVideoPrefix, referenceTypeFor, resolveVideoType, safeFileName } from "@/lib/storage/config";
import { currentUser } from "@/lib/supabase/server";

/** When this Worker last asked Era Box to start a transcription container (one prewarm per 45 s is plenty). */
let lastWarm = 0;

const bodySchema = z.object({
  fileName: z.string().min(1).max(255),
  contentType: z.string().max(100),
  size: z.number().int().positive(),
  /**
   * "footage" (default), "reference" (an image that guides a generated video) or "reference_video" (a finished edit
   * whose style the next edit copies: Era's engine learns its pacing, captions, colours and zooms).
   */
  purpose: z.enum(["footage", "reference", "reference_video"]).default("footage"),
});

/**
 * Starts an upload for one file. Every key is namespaced by the uploader's
 * user id, so a project can only ever reference its owner's files.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "uploads", 30);
  if (limited) return limited;

  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to upload footage.", { code: "auth_required" });

  const storage = getStorage();
  if (!storage) return jsonError(503, "Uploads aren't connected in this environment yet.", { code: "storage_unconfigured" });

  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid file details.");
  const { fileName, contentType, size, purpose } = parsed.data;
  const day = new Date().toISOString().slice(0, 10);

  let type: string | null;
  let key: string;
  if (purpose === "reference") {
    type = referenceTypeFor(fileName);
    if (!type) return jsonError(415, "Reference images must be PNG, JPEG or WebP.");
    if (size > MAX_REFERENCE_BYTES) return jsonError(413, "Reference images can be up to 25 MB.");
    key = `${referencePrefix(user.id)}${day}/${randomUUID().slice(0, 8)}-${safeFileName(fileName)}`;
  } else if (purpose === "reference_video") {
    type = resolveVideoType(fileName, contentType);
    if (!type) return jsonError(415, "Reference videos must be MP4, MOV, WebM or MKV.");
    if (size > MAX_REFERENCE_VIDEO_BYTES) return jsonError(413, "Reference videos can be up to 500 MB.");
    key = `${referenceVideoPrefix(user.id)}${day}/${randomUUID().slice(0, 8)}-${safeFileName(fileName)}`;
  } else {
    type = resolveVideoType(fileName, contentType);
    if (!type) return jsonError(415, "That file type isn't supported. Upload MP4, MOV, WebM or MKV.");
    if (size > MAX_UPLOAD_BYTES) return jsonError(413, "That file is larger than the upload limit.");
    key = `uploads/${user.id}/${day}/${randomUUID().slice(0, 8)}-${safeFileName(fileName)}`;
  }
  if (purpose === "footage" && Date.now() - lastWarm > 45_000) {
    // Footage is on its way: start a transcription container now, so the job doesn't wait for one to boot.
    lastWarm = Date.now();
    after(async () => {
      if (await paidAllowed(user.id)) await getBoxLauncher().warm?.().catch(() => undefined);
    });
  }
  if (storage.name === "blob") return NextResponse.json({ driver: "blob", key, contentType: type });
  const target = await storage.createUploadTarget({ key, contentType: type, size });
  return NextResponse.json({ driver: storage.name, key, target });
}
