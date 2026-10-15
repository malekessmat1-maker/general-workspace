import { NextResponse } from "next/server";
import { z } from "zod";
import { checkoutItem } from "@/lib/checkout";
import { creditPacks } from "@/content/pricing";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { paymentProvider } from "@/lib/payments";
import { createLemonSqueezyCheckout } from "@/lib/lemonsqueezy";
import { createPayPalOrder } from "@/lib/paypal";
import { createCheckoutSession } from "@/lib/stripe";
import { site } from "@/content/site";
import { currentUser } from "@/lib/supabase/server";

const bodySchema = z.object({ product: z.string().max(32), autoRefill: z.boolean().optional() });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "checkout", 10);
  if (limited) return limited;

  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request body.");

  // One-time credit packs are no longer sold (approved rule); plans are bought through /api/billing/subscribe.
  if (creditPacks.some((p) => p.id === parsed.data.product)) {
    return jsonError(410, "Credit packs are no longer sold. Choose a plan instead.", { code: "packs_retired" });
  }
  const item = checkoutItem(parsed.data.product);
  if (!item) return jsonError(400, "Unknown product.");
  const { product, pack, description } = item;

  const user = await currentUser();
  if (!user) return jsonError(401, "Log in or create a free account to buy credits.", { code: "auth_required" });

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;

  const provider = paymentProvider();
  if (!provider) {
    return jsonError(503, "Online checkout isn't connected yet. Please email us to buy credits.", {
      code: "payments_unconfigured",
      contact: site.contactEmail,
    });
  }

  if (provider === "lemonsqueezy") {
    try {
      const url = await createLemonSqueezyCheckout({ userId: user.id, email: user.email ?? null, productId: product.id, name: item.name, description, priceCents: product.priceCents, origin });
      // The browser opens this as an overlay on our page (Lemon.js); it only navigates if that fails.
      return NextResponse.json({ url, overlay: true });
    } catch (err) {
      console.error("[checkout] Lemon Squeezy checkout failed:", (err as Error).message);
      return jsonError(502, "We couldn't start checkout. Please try again in a moment.");
    }
  }

  if (provider === "paypal") {
    try {
      const order = await createPayPalOrder({ userId: user.id, productId: product.id, name: item.name, description, amountCents: product.priceCents, origin });
      return NextResponse.json({ url: order.url });
    } catch (err) {
      console.error("[checkout] PayPal order failed:", (err as Error).message);
      return jsonError(502, "We couldn't start checkout. Please try again in a moment.");
    }
  }

  // Auto-refill only applies to credit packs; Priority is a one-off.
  const autoRefill = Boolean(parsed.data.autoRefill && pack);
  try {
    const session = await createCheckoutSession({
      productId: product.id,
      productName: item.name,
      description: `${description}${autoRefill ? " · auto-refill on" : ""}`,
      amountCents: product.priceCents,
      credits: pack?.credits ?? 0,
      origin,
      userId: user.id,
      email: user.email ?? null,
      autoRefill,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[checkout] session creation failed:", (err as Error).message);
    return jsonError(502, "We couldn't start checkout. Please try again in a moment.");
  }
}
