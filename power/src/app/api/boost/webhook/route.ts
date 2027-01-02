import { NextResponse } from "next/server";
import { z } from "zod";
import { handle, HttpError } from "@/lib/server/http";
import { verifySignature, moveStage, notifyTeam } from "@/lib/server/boost";

// Inbound status updates from the external production pipeline.
// Signed with HMAC-SHA256(BOOST_WEBHOOK_SECRET, rawBody) in the x-boost-signature header (hex).
const Body = z.object({
  deliverableId: z.string().min(1),
  stage: z.string().min(1),
  message: z.string().max(1000).optional(),
  error: z.string().max(1000).optional(),
});

export const POST = handle(async (req: Request) => {
  const raw = await req.text();
  if (!process.env.BOOST_WEBHOOK_SECRET) throw new HttpError(503, "BOOST webhook is not configured");
  if (!verifySignature(raw, req.headers.get("x-boost-signature"))) throw new HttpError(401, "Invalid signature");
  const body = Body.parse(JSON.parse(raw));
  if (body.error) await notifyTeam(`⚠️ Pipeline flagged ${body.deliverableId}: ${body.error}`);
  await moveStage(body.deliverableId, body.stage, "BOOST", { simulated: false, message: body.message || body.error });
  return NextResponse.json({ ok: true });
});
