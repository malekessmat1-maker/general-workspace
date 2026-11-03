import { CONVEX_WEBHOOK_PATHS, forwardWebhookToConvex } from "@/lib/convex/webhooks";
import { withEpoch } from "@/lib/epoch/server";

/** Epoch's signed webhooks (Epoch-Signature, EPOCH_WEBHOOK_SECRET). 404 until Epoch and the secret are configured. */
const supabaseWebhook = withEpoch((r) => r.webhook);

export async function POST(req: Request): Promise<Response> {
  // ERA_BACKEND=convex: the Convex HTTP action handles it (lib/convex/webhooks.ts); nothing changes on Supabase.
  return (await forwardWebhookToConvex(req, CONVEX_WEBHOOK_PATHS.epoch)) ?? supabaseWebhook(req);
}
