import { NextResponse } from "next/server";
import { CONVEX_WEBHOOK_PATHS, forwardWebhookToConvex } from "@/lib/convex/webhooks";
import { billingEventDeps, billingReady, paymentSelection } from "@/lib/billing/server";
import { receiveEvents } from "@/lib/billing/subscription-events";

/**
 * Signed payment webhooks: /api/billing/webhook/<provider>, for the selected
 * provider only (the simulator in development). Stripe delivers to
 * /api/stripe/webhook instead, so this answers 404 for it.
 *  - 401 when the signature or its timestamp doesn't check out;
 *  - every verified event is stored before it is processed, once per event id;
 *  - 503 asks the provider to redeliver when an event can't be processed yet
 *    (for example a payment that arrives before its subscription). The stored
 *    event is retried by the background sweep as well.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/billing/webhook/[provider]">) {
  const { provider: name } = await ctx.params;
  // ERA_BACKEND=convex: the Convex HTTP action handles it (lib/convex/webhooks.ts); nothing changes on Supabase.
  const forwarded = await forwardWebhookToConvex(req, CONVEX_WEBHOOK_PATHS.billing(name));
  if (forwarded) return forwarded;
  const { provider } = paymentSelection();
  if (!provider || provider.name !== name || name === "stripe") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const raw = await req.text();
  if (raw.length > 256_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  const verified = provider.verifyWebhook(raw, req.headers);
  if (!verified) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  if (!(await billingReady())) return NextResponse.json({ error: "Try again" }, { status: 503 });
  try {
    const results = await receiveEvents(billingEventDeps(), provider.name, verified.events);
    if (results.some((r) => r.status === "pending_retry")) return NextResponse.json({ error: "Try again" }, { status: 503 });
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[billing webhook] failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
}
