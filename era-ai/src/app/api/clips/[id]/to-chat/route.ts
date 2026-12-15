import { randomUUID } from "node:crypto";
import { z } from "zod";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { clipsAccount, clipsError, clipsJson, clipsService } from "@/lib/clips/server";
import { getStorage } from "@/lib/storage";
import { safeFileName } from "@/lib/storage/config";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ rank: z.number().int().min(1).max(20), title: z.string().max(120).optional() });
/** A rendered clip is short; anything bigger than this isn't copied. */
const MAX_COPY_BYTES = 200 * 1024 * 1024;

/** Copies a rendered clip into your uploads so the chat can edit it further; answers its storage key. */
export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const svc = clipsService();
  const storage = getStorage();
  if (!svc || !storage) return clipsError(404, "Clips isn't available here yet.", "not_available");
  const who = await clipsAccount();
  if (who instanceof Response) return who;
  const { id } = await params;
  let parsed;
  try {
    parsed = body.safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request.");
  const url = await svc.downloadUrl(who.id, id, parsed.data.rank).catch(() => null);
  if (!url) return clipsError(404, "That clip isn't ready.");
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) return clipsError(502, "The clip couldn't be fetched. Try again.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_COPY_BYTES) return clipsError(413, "That clip is too large to edit in the chat.");
  const name = safeFileName(`${(parsed.data.title || `clip-${parsed.data.rank}`).slice(0, 60)}.mp4`);
  const key = `uploads/${who.id}/${new Date().toISOString().slice(0, 10)}/${randomUUID().slice(0, 8)}-${name}`;
  await storage.put(key, bytes, "video/mp4");
  return clipsJson({ key, name });
}
