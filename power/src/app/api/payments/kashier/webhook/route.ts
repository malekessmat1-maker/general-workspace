import { NextResponse, type NextRequest } from "next/server";
import { handle, HttpError } from "@/lib/server/http";
import { createKashierProvider, kashierConfigured } from "@/lib/server/payments/kashier";
import { applyVerifiedPayment } from "@/lib/server/payments/apply";

export const runtime = "nodejs";

/** Server-to-server notification from Kashier. Accepts JSON (optionally wrapped in `data`) or form bodies. */
export const POST = handle(async (req: NextRequest) => {
  if (!kashierConfigured()) throw new HttpError(503, "Kashier is not configured");
  let params: Record<string, string> = {};
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = (await req.json()) as Record<string, unknown>;
    const data = (body.data && typeof body.data === "object" ? body.data : body) as Record<string, unknown>;
    params = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]));
    if (!params.signature && req.headers.get("x-kashier-signature")) params.signature = req.headers.get("x-kashier-signature")!;
  } else {
    const form = await req.formData();
    params = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  }
  const verified = await createKashierProvider().verifyCallback(params);
  await applyVerifiedPayment(verified, "kashier");
  return NextResponse.json({ received: true });
});
