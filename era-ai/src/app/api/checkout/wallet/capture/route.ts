import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { notifyOps } from "@/lib/notify";
import {
  capturePayPalOrder,
  paypalConfigured,
  recordPayPalPurchase,
} from "@/lib/paypal";
import { currentUser } from "@/lib/supabase/server";

const bodySchema = z.object({ orderId: z.string().regex(/^[A-Z0-9]{8,40}$/) });

/** Captures an Apple Pay / Google Pay order after the SDK confirmed it, then adds the purchase to the account. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "wallet-capture", 20);
  if (limited) return limited;
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request body.");
  const user = await currentUser();
  if (!user)
    return jsonError(401, "Log in to finish this payment.", {
      code: "auth_required",
    });
  if (!paypalConfigured())
    return jsonError(503, "Wallet payments aren't available right now.");
  try {
    const capture = await capturePayPalOrder(parsed.data.orderId);
    if (!capture)
      return jsonError(
        402,
        "The payment didn't go through. You haven't been charged — please try again or use another way to pay.",
      );
    // The order carries the buyer's id from when it was created, so credit goes to that account whoever calls this.
    const recorded = await recordPayPalPurchase(capture);
    if (recorded.ok)
      await notifyOps(
        `New order: ${recorded.productName}`,
        `PayPal wallet order ${capture.orderId} (${capture.captureId}) for user ${capture.userId}.`,
        capture.orderId,
      );
    return NextResponse.json({
      status: recorded.ok ? "paid" : "review",
      product: capture.productId,
    });
  } catch (err) {
    console.error("[checkout] wallet capture failed:", (err as Error).message);
    return NextResponse.json({ status: "pending" }, { status: 502 });
  }
}
