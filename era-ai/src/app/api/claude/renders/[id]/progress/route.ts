import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, readJson } from "@/lib/http";
import { getRenderService } from "@/lib/render/server";
import { isRowId } from "@/lib/ids";

/** Progress from a render's sandbox (0–1). Authorised by the render's one-time token. */
export async function POST(req: Request, ctx: RouteContext<"/api/claude/renders/[id]/progress">) {
  const { id } = await ctx.params;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!isRowId(id) || !token) return jsonError(404, "Not found.");
  let parsed;
  try {
    parsed = z.object({ progress: z.number().min(0).max(1) }).safeParse(await readJson(req, 200));
  } catch {
    return jsonError(400, "Invalid body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid body.");
  const ok = await getRenderService().progress(id, token, parsed.data.progress).catch(() => false);
  return ok ? NextResponse.json({ ok: true }) : jsonError(404, "Not found.");
}
