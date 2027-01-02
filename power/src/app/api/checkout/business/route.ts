import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { q, one, id } from "@/lib/server/db";
import { getPaymentProvider } from "@/lib/server/payments";
import { siteOrigin, orderUrl, type OrderRow } from "@/lib/server/orders";
import { CheckoutContact } from "@/lib/server/checkoutContact";
import { priceBusinessCheckout } from "@/lib/business";

export const runtime = "nodejs";

const Body = z
  .object({ picks: z.array(z.object({ service: z.string().min(1).max(40), option: z.string().min(1).max(40) })).min(1).max(12) })
  .merge(CheckoutContact);

/** "For businesses" checkout: prices the picked services (starting price) from the server's list and starts payment. */
export const POST = handle(async (req: NextRequest) => {
  const { picks, email } = Body.parse(await req.json());
  const b = priceBusinessCheckout(picks);
  if (!b.lines.length || b.total <= 0) throw new HttpError(400, "Pick at least one service");
  const provider = getPaymentProvider();
  const orderId = id("ord");
  const token = randomBytes(24).toString("base64url");
  await q(
    `insert into orders (id, package_id, package_name, category, amount_egp, videos_included, payment_status, payment_provider, payment_mode, onboarding_token, items, email, user_id, terms_accepted_at)
     values ($1,'business',$2,'business',$3,$4,'pending',$5,$6,$7,$8,$9,null,now())`,
    [orderId, `Business: ${b.label}`.slice(0, 200), b.total, b.videos, provider.id, provider.mode, token, JSON.stringify(b.lines.map((l) => ({ service: l.service.id, option: l.option.id }))), email],
  );
  const order = (await one<OrderRow>(`select * from orders where id = $1`, [orderId]))!;
  const origin = siteOrigin(req.nextUrl.origin);
  try {
    const checkout = await provider.createCheckout(order, origin);
    return NextResponse.json({ redirectUrl: checkout.redirectUrl, embedUrl: checkout.embedUrl, mode: checkout.mode });
  } catch (e) {
    const message = e instanceof HttpError ? e.message : "Payment could not be started.";
    return NextResponse.json({ redirectUrl: orderUrl(origin, order), mode: provider.mode, paymentError: message });
  }
});
