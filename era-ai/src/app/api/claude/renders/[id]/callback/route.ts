import { head } from "@vercel/blob";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, readJson } from "@/lib/http";
import { renderOutputKey, stopRenderSandbox } from "@/lib/render/sandbox";
import { getRenderService, renderStore } from "@/lib/render/server";
import type { FinishResult } from "@/lib/render/service";
import { isRowId } from "@/lib/ids";

export const maxDuration = 60;

const bodySchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), key: z.string().max(300), bytes: z.number().int().min(0), duration: z.number().min(0).max(4 * 3600) }),
  z.object({ ok: z.literal(false), error: z.string().trim().min(1).max(500) }),
]);

/**
 * A render's sandbox reports its result. Authorised by the render's one-time token (it works once).
 * Era checks the MP4 is really in the Blob store at the path it issued before marking the render done.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/claude/renders/[id]/callback">) {
  const { id } = await ctx.params;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!isRowId(id) || !token) return jsonError(404, "Not found.");
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 4_000));
  } catch {
    return jsonError(400, "Invalid body.");
  }
  let result: FinishResult = parsed.success ? parsed.data : { ok: false, error: "The renderer's report wasn't in the expected format." };
  if (result.ok && "key" in result) {
    const row = await renderStore().getRender(id, null).catch(() => null);
    const expected = row ? renderOutputKey(row.user_id, row.id, row.attempt) : null;
    const stored = expected === result.key ? await head(result.key).catch(() => null) : null;
    result = stored ? { ok: true, key: result.key, bytes: stored.size, duration: result.duration } : { ok: false, error: "The video was rendered but couldn't be saved. Try again for free." };
  }
  const done = await getRenderService().complete(id, token, result);
  if (!done) return jsonError(404, "Not found.");
  after(() => stopRenderSandbox(done.sandbox));
  return NextResponse.json({ ok: true, status: done.render.status });
}
