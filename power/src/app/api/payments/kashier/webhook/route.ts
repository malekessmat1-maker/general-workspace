import { NextResponse, type NextRequest } from "next/server";
import { handle, HttpError } from "@/lib/server/http";
import { createKashierProvider, kashierConfigured, verifyKashierWebhook } from "@/lib/server/payments/kashier";
import { applyVerifiedPayment } from "@/lib/server/payments/apply";

export const runtime = "nodejs";

/**
 * Server-to-server notification from Kashier: JSON { event, data } signed in the x-kashier-signature header.
 * A form body signed like the customer redirect is accepted too.
 */
export const POST = handle(async (req: NextRequest) => {
  if (!kashierConfigured()) throw new HttpError(503, "Kashier is not configured");
  const type = req.headers.get("content-type") ?? "";
  let verified;
  if (type.includes("application/json")) {
    verified = verifyKashierWebhook(await req.json(), req.headers.get("x-kashier-signature"));
  } else {
    const form = await req.formData();
    verified = await createKashierProvider().verifyCallback(Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])));
  }
  await applyVerifiedPayment(verified, "kashier");
  return NextResponse.json({ received: true });
});
