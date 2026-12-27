import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { LOGO_TYPES, MAX_LOGO_BYTES, imageMatches, isOwnLogoKey, logoKeyFor } from "@/lib/epoch/editing";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { getStorage } from "@/lib/storage";
import { openStoredFile } from "@/lib/storage/read";
import { currentUser } from "@/lib/supabase/server";

/**
 * The brand logo of a Style Test DNA (PNG, JPEG or WebP, up to 2 MB, the raw image as the body): stored where the
 * brand kit's logo is (brand/<user>/logo-….ext), so every edit with the DNA can carry it. Answers `{ logoKey }`.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "dna-logo", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to add your logo.");
  const storage = getStorage();
  if (!storage) return jsonError(503, "Uploads aren't connected in this environment yet.");
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const ext = LOGO_TYPES[type];
  if (!ext) return jsonError(415, "Upload a PNG, JPEG or WebP image.");
  if (Number(req.headers.get("content-length") ?? "0") > MAX_LOGO_BYTES) return jsonError(413, "That image is too large (2 MB at most).");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (!bytes.byteLength) return jsonError(400, "The image is empty.");
  if (bytes.byteLength > MAX_LOGO_BYTES) return jsonError(413, "That image is too large (2 MB at most).");
  if (!imageMatches(bytes, ext)) return jsonError(415, "That file isn't the image type it says it is.");
  const key = logoKeyFor(user.id, randomUUID().replace(/-/g, "").slice(0, 16), ext);
  try {
    await storage.put(key, bytes, type);
  } catch {
    return jsonError(503, "The logo couldn't be stored. Try again in a moment.");
  }
  return NextResponse.json({ logoKey: key }, { status: 201 });
}

/** One of your logos (`?key=brand/<you>/logo-….png`), for the Style Test preview. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.");
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!isOwnLogoKey(key, user.id) || !/^brand\/[\w-]+\/logo-[\w-]+\.(png|jpg|webp)$/.test(key)) return jsonError(404, "Not found.");
  const file = await openStoredFile(key).catch(() => null);
  if (!file) return jsonError(404, "Not found.");
  return new Response(file.stream, { headers: { "Content-Type": file.contentType, "Cache-Control": "private, max-age=300" } });
}
