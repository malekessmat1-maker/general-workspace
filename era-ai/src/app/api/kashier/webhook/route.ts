import { NextResponse } from "next/server";
import { CONVEX_WEBHOOK_PATHS, forwardWebhookToConvex } from "@/lib/convex/webhooks";
import { billingReady, kashierProvider } from "@/lib/billing/server";

/**
 * Kashier's webhook (each checkout and renewal charge names it as serverWebhook / reconciliation.webhookUrl;
 * it can also be registered in the Kashier dashboard). The x-kashier-signature header is checked first.
 * Kashier counts 200 (and 409) as received and retries anything else up to 10 times, so a delivery that
 * can't be applied yet answers 503.
 */
export async function POST(req: Request) {
  // ERA_BACKEND=convex: the Convex HTTP action handles it (lib/convex/webhooks.ts); nothing changes on Supabase.
  const forwarded = await forwardWebhookToConvex(req, CONVEX_WEBHOOK_PATHS.kashier);
  if (forwarded) return forwarded;
  const kashier = kashierProvider();
  if (!kashier) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const raw = await req.text();
  if (raw.length > 256_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  if (!(await billingReady())) return NextResponse.json({ error: "Try again" }, { status: 503 });
  try {
    const results = await kashier.receiveWebhook(raw, req.headers);
    if (!results) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    if (results.some((r) => r.status === "pending_retry")) return NextResponse.json({ error: "Try again" }, { status: 503 });
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[kashier webhook] failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
}
