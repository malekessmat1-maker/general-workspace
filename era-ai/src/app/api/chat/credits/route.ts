import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { chatCredits } from "@/lib/billing/chat";
import { jsonError } from "@/lib/http";

/**
 * What the chat may spend right now, so it can stop and say "out of credits"
 * (or unlock once credits are added). The server still refuses on its own.
 *   engine "billing": plan credits; `minimum` is what a new video sets aside before it is sent.
 *   engine "studio":  the older studio credits; each video has a fixed price.
 */
export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const billing = await chatCredits(account.id);
  const body = billing
    ? { engine: "billing", available: billing.available, unlimited: false, minimum: billing.minimum }
    : { engine: "studio", available: account.balance, unlimited: account.unlimited, minimum: null };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
