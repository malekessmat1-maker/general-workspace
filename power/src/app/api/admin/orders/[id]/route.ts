import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";

/** Admin: mark a paid order as refunded (after refunding it in Kashier). It no longer counts as revenue. */
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(["admin"]);
  const { id } = await ctx.params;
  z.object({ refunded: z.literal(true) }).parse(await req.json());
  const o = await one<{ payment_status: string }>(`select payment_status from orders where id = $1`, [id]);
  if (!o) throw new HttpError(404, "Order not found");
  if (o.payment_status !== "paid") throw new HttpError(409, "Only paid orders can be marked refunded");
  await q(`update orders set payment_status = 'refunded', updated_at = now() where id = $1`, [id]);
  return NextResponse.json({ ok: true });
});
