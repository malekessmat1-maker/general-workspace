import { NextResponse } from "next/server";
import { toAmount } from "@/lib/paypal-core";
import { checkoutItem } from "@/lib/checkout";
import { jsonError } from "@/lib/http";
import { paymentProvider } from "@/lib/payments";
import { paypalPublicConfig } from "@/lib/paypal";
import { currentUser } from "@/lib/supabase/server";

/** Which ways to pay are offered for a product, and what the browser needs to show them. */
export async function GET(req: Request) {
  const item = checkoutItem(new URL(req.url).searchParams.get("product") ?? "");
  if (!item) return jsonError(400, "Unknown product.");
  const user = await currentUser();
  const provider = paymentProvider();
  const card = provider === "paypal" ? { provider: "paypal" } : null;
  return NextResponse.json(
    {
      signedIn: Boolean(user),
      provider,
      paypal: provider === "paypal" ? paypalPublicConfig() : null,
      card,
      item: {
        label: item.name,
        description: item.description,
        amount: toAmount(item.product.priceCents),
        currency: "USD",
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
