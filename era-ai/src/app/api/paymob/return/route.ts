import { NextResponse } from "next/server";
import { verifyRedirect } from "@/lib/paymob-core";
import { paymobConfigured, paymobHmacSecret, recordPaymobPurchase } from "@/lib/paymob";

/** Paymob sends the buyer back here after the card page. Records the payment (idempotent with the callback) and shows the result. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? url.origin;
  const to = (q: Record<string, string>) => NextResponse.redirect(`${origin}/checkout/success?${new URLSearchParams({ provider: "card", ...q })}`, 303);
  if (!paymobConfigured()) return NextResponse.redirect(`${origin}/pricing?checkout=cancelled`, 303);
  const txn = verifyRedirect(url.searchParams, paymobHmacSecret());
  if (!txn) return to({ status: "pending" });
  if (!txn.success) return txn.pending ? to({ status: "pending" }) : to({ status: "failed" });
  try {
    const recorded = await recordPaymobPurchase(txn);
    return recorded.ok ? to({ status: "paid", product: recorded.productId ?? "" }) : to({ status: "review" });
  } catch (err) {
    console.error("[paymob return] failed:", (err as Error).message);
    return to({ status: "pending" });
  }
}
