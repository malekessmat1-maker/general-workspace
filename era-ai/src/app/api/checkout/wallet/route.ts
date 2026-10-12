import { NextResponse } from "next/server";
import { z } from "zod";
import { checkoutItem } from "@/lib/checkout";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { createWalletOrder, paypalConfigured } from "@/lib/paypal";
import { currentUser } from "@/lib/supabase/server";

const bodySchema = z.object({ product: z.string().max(32) });

/** Creates the PayPal order that Apple Pay or Google Pay then pays in the browser. */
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
  const item = checkoutItem(parsed.data.product);
  if (!item) return jsonError(400, "Unknown product.");
  const user = await currentUser();
  if (!user)
    return jsonError(401, "Log in or create a free account to buy credits.", {
      code: "auth_required",
    });
  if (!paypalConfigured())
    return jsonError(503, "Wallet payments aren't available right now.");
  try {
    const orderId = await createWalletOrder({
      userId: user.id,
      productId: item.product.id,
      name: item.name,
      description: item.description,
      amountCents: item.product.priceCents,
    });
    return NextResponse.json({ orderId });
  } catch (err) {
    console.error("[checkout] wallet order failed:", (err as Error).message);
    return jsonError(
      502,
      "We couldn't start the payment. Please try again in a moment.",
    );
  }
}
