import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { getOrderWithToken, isPaid } from "@/lib/server/orders";
import { provisionPaidOrder } from "@/lib/server/booster";
import { createSession } from "@/lib/server/auth";

/** Right after payment: the holder of the order link is signed straight into their BOOSTER portal. */
export const POST = handle(async (req: Request) => {
  const body = z.object({ orderId: z.string().min(1), token: z.string().min(10) }).parse(await req.json());
  const order = await getOrderWithToken(body.orderId, body.token);
  if (!isPaid(order)) throw new HttpError(409, "Payment hasn't been confirmed yet");
  const p = await provisionPaidOrder(order.id);
  await createSession(p.userId);
  return NextResponse.json({ redirect: `/portal/projects/${p.projectId}` });
});
