import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";

const Body = z.object({ status: z.enum(["open", "in_progress", "resolved"]) });

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await requireUser(["admin", "pm"]);
  const { status } = Body.parse(await req.json());
  const res = await q(`update support_requests set status = $2 where id = $1 returning id`, [id, status]);
  if (!res.length) throw new HttpError(404, "Request not found");
  return NextResponse.json({ ok: true });
});
