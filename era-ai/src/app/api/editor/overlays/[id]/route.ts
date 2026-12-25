import { NextResponse } from "next/server";
import { overlayToken, sameToken, writeOverlayRecord } from "@/lib/export/overlays";
import { jsonError, readJson } from "@/lib/http";
import { isRowId } from "@/lib/ids";

/**
 * Era Box's report for an editable project's overlays (render.mjs --overlays): { ok: true, key, … } once the tar is
 * uploaded, { ok: false, error } when it couldn't be made. Authorised by the job's token (an HMAC of the user and
 * render, lib/export/overlays.ts); the result is a small record beside the tar, read when the customer asks again.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = new URL(req.url).searchParams.get("u") ?? "";
  if (!isRowId(id) || !/^[A-Za-z0-9_-]{1,64}$/.test(userId)) return jsonError(404, "Not found.");
  const expected = await overlayToken(userId, id);
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!expected || !sameToken(got, expected)) return jsonError(401, "Not authorised.");
  let body: { ok?: boolean; error?: string } = {};
  try {
    body = ((await readJson(req, 20_000)) ?? {}) as typeof body;
  } catch {
    return jsonError(400, "Invalid body.");
  }
  await writeOverlayRecord(userId, id, body.ok ? { state: "done" } : { state: "failed", error: String(body.error ?? "").slice(0, 300) });
  return NextResponse.json({ ok: true });
}
