import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { getOrderWithToken, isPaid, siteOrigin } from "@/lib/server/orders";
import { getPaymentProvider } from "@/lib/server/payments";

export const runtime = "nodejs";

/** Restart checkout for an unpaid or failed order. */
export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const { token } = z.object({ token: z.string().min(10) }).parse(await req.json());
  const order = await getOrderWithToken(id, token);
  if (isPaid(order)) throw new HttpError(409, "This order is already paid");
  const provider = getPaymentProvider();
  await q(`update orders set payment_status = 'pending', payment_provider = $2, payment_mode = $3, updated_at = now() where id = $1`, [
    order.id,
    provider.id,
    provider.mode,
  ]);
  const checkout = await provider.createCheckout(order, siteOrigin(req.nextUrl.origin));
  return NextResponse.json({ redirectUrl: checkout.redirectUrl, mode: checkout.mode });
});
