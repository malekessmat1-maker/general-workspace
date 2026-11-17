import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getPackage } from "@/lib/catalog";
import { handle, HttpError } from "@/lib/server/http";
import { q, one, id } from "@/lib/server/db";
import { getPaymentProvider } from "@/lib/server/payments";
import { siteOrigin, orderUrl, type OrderRow } from "@/lib/server/orders";
import { getUser } from "@/lib/server/auth";
import { CheckoutContact } from "@/lib/server/checkoutContact";

export const runtime = "nodejs";

/** "Buy" — creates a pending order for the package and returns the payment page to redirect to. */
export const POST = handle(async (req: NextRequest) => {
  const { packageId, email } = z.object({ packageId: z.string().min(1).max(40) }).merge(CheckoutContact).parse(await req.json());
  const user = await getUser();
  // Price and deliverables come from the server catalog — never from the client.
  const pkg = getPackage(packageId);
  if (!pkg) throw new HttpError(400, "Unknown package");
  const provider = getPaymentProvider();
  const orderId = id("ord");
  const token = randomBytes(24).toString("base64url");
  await q(
    `insert into orders (id, package_id, package_name, category, amount_egp, videos_included, payment_status, payment_provider, payment_mode, onboarding_token, email, user_id, terms_accepted_at)
     values ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9,$10,$11,now())`,
    [orderId, pkg.id, pkg.name, pkg.category, pkg.price, pkg.videos, provider.id, provider.mode, token, email, user?.role === "client" ? user.id : null],
  );
  const order = (await one<OrderRow>(`select * from orders where id = $1`, [orderId]))!;
  const origin = siteOrigin(req.nextUrl.origin);
  try {
    const checkout = await provider.createCheckout(order, origin);
    return NextResponse.json({ redirectUrl: checkout.redirectUrl, embedUrl: checkout.embedUrl, mode: checkout.mode });
  } catch (e) {
    // Order is saved; the welcome page shows the problem and lets them retry.
    const message = e instanceof HttpError ? e.message : "Payment could not be started.";
    return NextResponse.json({ redirectUrl: orderUrl(origin, order), mode: provider.mode, paymentError: message });
  }
});
