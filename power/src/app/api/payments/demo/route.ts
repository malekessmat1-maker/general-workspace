import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { q } from "@/lib/server/db";
import { getOrderWithToken, isPaid, orderUrl, siteOrigin } from "@/lib/server/orders";
import { demoPaymentsAllowed } from "@/lib/server/payments/demo";
import { kashierConfigured } from "@/lib/server/payments/kashier";
import { provisionPaidOrder } from "@/lib/server/booster";

export const runtime = "nodejs";

/** Development sandbox outcome. Success records 'demo_paid' — never 'paid' — and no revenue is counted. */
export const POST = handle(async (req: NextRequest) => {
  if (!demoPaymentsAllowed() || kashierConfigured()) throw new HttpError(403, "The payment sandbox is disabled");
  const body = z.object({ orderId: z.string(), token: z.string().min(10), outcome: z.enum(["success", "failure"]) }).parse(await req.json());
  const order = await getOrderWithToken(body.orderId, body.token);
  if (isPaid(order)) throw new HttpError(409, "This order is already paid");
  await q(
    `update orders set payment_status = $2, payment_provider = 'demo', payment_mode = 'demo', payment_reference = $3, updated_at = now(), paid_at = case when $2 = 'demo_paid' then now() else paid_at end where id = $1`,
    [order.id, body.outcome === "success" ? "demo_paid" : "failed", `demo_${Date.now()}`],
  );
  if (body.outcome === "success") await provisionPaidOrder(order.id);
  return NextResponse.json({ redirectUrl: orderUrl(siteOrigin(req.nextUrl.origin), order) });
});
