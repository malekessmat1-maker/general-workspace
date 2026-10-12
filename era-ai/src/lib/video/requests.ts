import "server-only";
import { z } from "zod";
import { getStorage } from "@/lib/storage";
import { MAX_REFERENCE_BYTES, MAX_REFERENCE_IMAGES, referencePrefix, referenceTypeFor } from "@/lib/storage/config";
import type { ReferenceImage } from "./types";

/** Shared request validation for the video job routes. */

export const referenceSchema = z.object({
  key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300),
  name: z.string().trim().min(1).max(255),
  size: z.number().int().positive().max(MAX_REFERENCE_BYTES),
  note: z.string().trim().max(300).optional(),
});

export const clientRequestIdSchema = z.string().regex(/^[\w-]{8,80}$/);

/** Checks each reference belongs to the user, exists, matches its size and is an allowed image. */
export async function checkReferences(userId: string, refs: z.infer<typeof referenceSchema>[]): Promise<{ ok: true; refs: ReferenceImage[] } | { ok: false; status: number; message: string }> {
  if (refs.length > MAX_REFERENCE_IMAGES) return { ok: false, status: 400, message: `Attach up to ${MAX_REFERENCE_IMAGES} reference images.` };
  if (!refs.length) return { ok: true, refs: [] };
  const storage = getStorage();
  if (!storage) return { ok: false, status: 503, message: "Uploads aren't connected in this environment yet." };
  const out: ReferenceImage[] = [];
  for (const r of refs) {
    if (!r.key.startsWith(referencePrefix(userId)) || r.key.includes("..")) return { ok: false, status: 403, message: "One of the images doesn't belong to your account." };
    const contentType = referenceTypeFor(r.key);
    if (!contentType) return { ok: false, status: 415, message: "Reference images must be PNG, JPEG or WebP." };
    const size = await storage.objectSize(r.key);
    if (size === null || size !== r.size) return { ok: false, status: 409, message: `We couldn't find “${r.name}”. Please upload it again.` };
    out.push({ key: r.key, name: r.name, contentType, size, ...(r.note ? { note: r.note } : {}) });
  }
  return { ok: true, refs: out };
}
