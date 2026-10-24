import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { orderSchema } from "@/lib/orderSchema";
import { getPackage } from "@/lib/catalog";
import { handle, HttpError } from "@/lib/server/http";
import { q, one, id } from "@/lib/server/db";
import { getPaymentProvider } from "@/lib/server/payments";
import { siteOrigin, orderUrl, type OrderRow } from "@/lib/server/orders";

export const runtime = "nodejs";

export const POST = handle(async (req: NextRequest) => {
  const input = orderSchema.parse(await req.json());
  // Price, deliverables and package facts come from the server catalog — never from the client.
  const pkg = getPackage(input.packageId);
  if (!pkg) throw new HttpError(400, "Unknown package");
  const provider = getPaymentProvider();
  const orderId = id("ord");
  const token = randomBytes(24).toString("base64url");

  await q(
    `insert into orders (id, package_id, package_name, category, amount_usd, videos_included, name, email, brand, platform,
       content_type, has_footage, style_notes, reference_links, requirements, script_topic, script_audience, script_goals,
       payment_status, payment_provider, payment_mode, onboarding_token)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'pending',$19,$20,$21)`,
    [
      orderId,
      pkg.id,
      pkg.name,
      pkg.category,
      pkg.priceUsd,
      pkg.videos,
      input.name,
      input.email,
      input.brand || null,
      input.platform,
      input.contentType,
      input.hasFootage,
      input.stylePreferences || null,
      input.referenceLinks.length ? input.referenceLinks.join("\n") : null,
      input.requirements || null,
      input.hasFootage ? null : input.scriptTopic || null,
      input.hasFootage ? null : input.scriptAudience || null,
      input.hasFootage ? null : input.scriptGoals || null,
      provider.id,
      provider.mode,
      token,
    ],
  );

  const order = (await one<OrderRow>(`select * from orders where id = $1`, [orderId]))!;
  const origin = siteOrigin(req.nextUrl.origin);
  try {
    const checkout = await provider.createCheckout(order, origin);
    return NextResponse.json({ orderId, token, redirectUrl: checkout.redirectUrl, mode: checkout.mode, statusUrl: orderUrl(origin, order) });
  } catch (e) {
    // The order is saved; send the customer to its status page where they can retry payment.
    const message = e instanceof HttpError ? e.message : "Payment could not be started.";
    return NextResponse.json({ orderId, token, redirectUrl: orderUrl(origin, order), mode: provider.mode, paymentError: message });
  }
});
