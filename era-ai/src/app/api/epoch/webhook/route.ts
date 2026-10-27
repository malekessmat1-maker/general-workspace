import { withEpoch } from "@/lib/epoch/server";

/** Epoch's signed webhooks (Epoch-Signature, EPOCH_WEBHOOK_SECRET). 404 until Epoch and the secret are configured. */
export const POST = withEpoch((r) => r.webhook);
