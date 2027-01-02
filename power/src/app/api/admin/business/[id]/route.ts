import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { BUSINESS_STATUSES } from "@/lib/business";

/** Admin/PM: move a business request along (new → contacted → quoted → won/lost). */
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(["admin", "pm"]);
  const { status } = z.object({ status: z.enum(BUSINESS_STATUSES) }).parse(await req.json());
  await q(`update business_applications set status = $2 where id = $1`, [(await ctx.params).id, status]);
  return NextResponse.json({ ok: true });
});
