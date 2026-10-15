import { NextResponse } from "next/server";
import { refreshBillingJob } from "@/lib/billing/server";
import { getVideoService } from "@/lib/video/config";
import { verifyWebhook } from "@/lib/video/webhook";

/**
 * Job notifications from the video service. The signature is verified with
 * MOTIONVID_WEBHOOK_SECRET; the payload is only used to find the job, whose
 * real state is then re-read from the API. Always 2xx once verified, so the
 * sender doesn't retry deliveries we have already handled.
 */
export async function POST(req: Request) {
  const secret = process.env.MOTIONVID_WEBHOOK_SECRET ?? "";
  const service = getVideoService();
  if (!secret || !service) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const raw = await req.text();
  if (raw.length > 64_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  const verified = verifyWebhook(secret, req.headers, raw);
  if (!verified) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  try {
    const r = await service.onWebhook(verified.eventId, verified.providerJobId);
    // Not a studio-credit job: it may be a plan-credit (billing engine) job.
    if (!r.handled && r.reason === "unknown job" && verified.providerJobId) await refreshBillingJob("motionvid", verified.providerJobId);
  } catch (err) {
    // Not acknowledging lets the sender retry; polling also covers this job.
    console.error("[webhooks/video] handling failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
