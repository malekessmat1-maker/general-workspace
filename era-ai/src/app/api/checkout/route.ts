import { NextResponse } from "next/server";
import { z } from "zod";
import { apiAccess, creditPacks, findProduct, priority } from "@/content/pricing";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { paymentProvider } from "@/lib/payments";
import { createPayPalOrder } from "@/lib/paypal";
import { createCheckoutSession } from "@/lib/stripe";
import { site } from "@/content/site";
import { currentUser } from "@/lib/supabase/server";

const bodySchema = z.object({ product: z.string().max(32), autoRefill: z.boolean().optional(), method: z.enum(["paypal", "card"]).optional() });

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

  const product = findProduct(parsed.data.product);
  if (!product) return jsonError(400, "Unknown product.");

  const user = await currentUser();
  if (!user) return jsonError(401, "Log in or create a free account to buy credits.", { code: "auth_required" });

  const provider = paymentProvider();
  if (!provider) {
    return jsonError(503, "Online checkout isn't connected yet. Please email us to buy credits.", {
      code: "payments_unconfigured",
      contact: site.contactEmail,
    });
  }

  const pack = creditPacks.find((p) => p.id === product.id);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const description = pack ? `${pack.credits.toLocaleString("en-US")} editing credits` : product.id === apiAccess.id ? apiAccess.detail : priority.detail;

  if (provider === "paypal") {
    try {
      const order = await createPayPalOrder({ userId: user.id, productId: product.id, name: `Era AI — ${product.name}`, description, amountCents: product.priceCents, origin, card: parsed.data.method === "card" });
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
      productName: `Era AI — ${product.name}`,
      description: pack ? `${pack.credits.toLocaleString("en-US")} editing credits${autoRefill ? " · auto-refill on" : ""}` : product.id === apiAccess.id ? apiAccess.detail : priority.detail,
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
