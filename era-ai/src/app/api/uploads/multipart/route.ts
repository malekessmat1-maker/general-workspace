import { randomUUID } from "node:crypto";
import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { getStorage } from "@/lib/storage";
import { LARGE_UPLOAD_BYTES, multipartPlan, ownUploadKey, resolveVideoType, safeFileName } from "@/lib/storage/config";
import { currentUser } from "@/lib/supabase/server";

/**
 * Resumable uploads of very large videos (a 3-hour podcast, an 8-hour stream: up to LARGE_UPLOAD_BYTES): the file goes
 * straight from the browser to the bucket in parts, each PUT to a presigned link, and an interrupted upload picks up
 * where it stopped (`status` lists the parts the bucket already holds).
 *
 *   start  { fileName, contentType, size }  → { key, uploadId, partSize, partCount }
 *   urls   { key, uploadId, numbers }       → { urls: { [n]: url } }
 *   status { key, uploadId }                → { done: number[] }
 *   finish { key, uploadId, partCount }     → { key }
 *   abort  { key, uploadId }                → {}
 */
const keyed = { key: z.string().min(1).max(500), uploadId: z.string().min(1).max(1000) };
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), fileName: z.string().min(1).max(255), contentType: z.string().max(100), size: z.number().int().positive() }),
  z.object({ action: z.literal("urls"), ...keyed, numbers: z.array(z.number().int().min(1).max(10_000)).min(1).max(50) }),
  z.object({ action: z.literal("status"), ...keyed }),
  z.object({ action: z.literal("finish"), ...keyed, partCount: z.number().int().min(1).max(10_000) }),
  z.object({ action: z.literal("abort"), ...keyed }),
]);

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "uploads-multipart", 600);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to upload footage.", { code: "auth_required" });
  const storage = getStorage();
  const mp = storage?.multipart;
  if (!storage || !mp) return jsonError(501, "Large uploads aren't available here.", { code: "multipart_unavailable" });
  let parsed;
  try {
    parsed = body.safeParse(await readJson(req, 4_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid upload request.");
  const a = parsed.data;
  try {
    if (a.action === "start") {
      const type = resolveVideoType(a.fileName, a.contentType);
      if (!type) return jsonError(415, "That file type isn't supported. Upload MP4, MOV, WebM or MKV.");
      if (a.size > LARGE_UPLOAD_BYTES) return jsonError(413, `Videos can be up to ${Math.round(LARGE_UPLOAD_BYTES / 1024 ** 3)} GB.`);
      const day = new Date().toISOString().slice(0, 10);
      const key = `uploads/${user.id}/${day}/${randomUUID().slice(0, 8)}-${safeFileName(a.fileName)}`;
      const uploadId = await mp.create(key, type);
      const { partSize, partCount } = multipartPlan(a.size);
      return Response.json({ key, uploadId, partSize, partCount, contentType: type });
    }
    // SECURITY (part-C finding C-2): a bare `startsWith` check is bypassed by a ".." segment; ownUploadKey rejects it.
    if (!ownUploadKey(a.key, user.id)) return jsonError(403, "That upload isn't yours.");
    if (a.action === "urls") {
      const urls: Record<number, string> = {};
      for (const n of a.numbers) urls[n] = await mp.partUrl(a.key, a.uploadId, n, 6 * 3600);
      return Response.json({ urls });
    }
    if (a.action === "status") {
      const parts = await mp.listParts(a.key, a.uploadId);
      return Response.json({ done: parts.map((p) => p.number) });
    }
    if (a.action === "finish") {
      const parts = await mp.listParts(a.key, a.uploadId);
      const have = new Set(parts.map((p) => p.number));
      const missing = Array.from({ length: a.partCount }, (_, i) => i + 1).filter((n) => !have.has(n));
      if (missing.length) return jsonError(409, "Some parts haven't arrived yet.", { code: "parts_missing", missing: missing.slice(0, 50) });
      const used = parts.filter((p) => p.number <= a.partCount);
      // SECURITY (part-C finding C-3): `start`'s declared `size` was never checked against what the
      // browser actually PUT to each part URL (a presigned part URL carries no size limit, and S3
      // reports each part's real size at this point), so a multipart upload could exceed the declared
      // size — up to 10,000 parts of up to 5 GiB each. Cap the total actually uploaded at the
      // resumable-upload ceiling before completing it.
      const totalBytes = used.reduce((sum, p) => sum + p.size, 0);
      if (totalBytes > LARGE_UPLOAD_BYTES) {
        await mp.abort(a.key, a.uploadId).catch(() => undefined);
        return jsonError(413, `Videos can be up to ${Math.round(LARGE_UPLOAD_BYTES / 1024 ** 3)} GB.`, { code: "upload_too_large" });
      }
      await mp.complete(a.key, a.uploadId, used);
      return Response.json({ key: a.key });
    }
    await mp.abort(a.key, a.uploadId);
    return Response.json({});
  } catch (err) {
    console.error("[uploads/multipart]", (err as Error).message);
    return jsonError(502, "The upload service didn't answer. Try again in a moment.");
  }
}
