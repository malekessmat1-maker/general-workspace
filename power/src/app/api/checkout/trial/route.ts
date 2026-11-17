import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { q, one, id } from "@/lib/server/db";
import { getPaymentProvider } from "@/lib/server/payments";
import { siteOrigin, orderUrl, type OrderRow } from "@/lib/server/orders";
import { MAX_TRIAL_QTY, priceTrial } from "@/lib/trial";
import { getUser } from "@/lib/server/auth";
import { CheckoutContact } from "@/lib/server/checkoutContact";

export const runtime = "nodejs";

const Body = z.object({ items: z.array(z.object({ id: z.string().min(1).max(40), qty: z.number().int().min(1).max(MAX_TRIAL_QTY) })).min(1).max(12) }).merge(CheckoutContact);

/** "Try us out" checkout: prices the picked single services from the server catalog and starts payment. */
export const POST = handle(async (req: NextRequest) => {
  const { items, email } = Body.parse(await req.json());
  const user = await getUser();
  const t = priceTrial(items);
  if (!t.lines.length || t.total <= 0) throw new HttpError(400, "Pick at least one service");
  const provider = getPaymentProvider();
  const orderId = id("ord");
  const token = randomBytes(24).toString("base64url");
  await q(
    `insert into orders (id, package_id, package_name, category, amount_egp, videos_included, payment_status, payment_provider, payment_mode, onboarding_token, items, email, user_id, terms_accepted_at)
     values ($1,'trial',$2,'trial',$3,$4,'pending',$5,$6,$7,$8,$9,$10,now())`,
    [orderId, `Try POWER: ${t.label}`.slice(0, 200), t.total, t.videos, provider.id, provider.mode, token, JSON.stringify(t.lines.map((l) => ({ id: l.item.id, qty: l.qty }))), email, user?.role === "client" ? user.id : null],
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
