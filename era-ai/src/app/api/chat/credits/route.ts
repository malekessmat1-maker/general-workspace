import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { billingWallet, chatCredits, studioWallet, isUnlimitedAccount } from "@/lib/billing/chat";
import { jsonError } from "@/lib/http";

/**
 * What the chat may spend right now, so it can stop and say "out of credits"
 * (or unlock once credits are added). The server still refuses on its own.
 *   engine "billing": plan credits and export time; `minimum` is what a new video sets aside before it is sent.
 *   engine "studio":  the older studio credits; each video has a fixed price.
 * `?engine=` asks for the wallet of the chat that is open; a balance that can't be read is a 503, never 0.
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const want = new URL(req.url).searchParams.get("engine");
  if (want !== "studio") {
    const billing = await chatCredits(account.id);
    if (billing === "unavailable") {
      if (isUnlimitedAccount(account)) return NextResponse.json(billingWallet("unavailable", true), { headers: { "Cache-Control": "private, no-store" } });
      return jsonError(503, "Your credits can't be read right now.", { code: "unavailable" });
    }
    if (billing) return NextResponse.json(billingWallet(billing, isUnlimitedAccount(account)), { headers: { "Cache-Control": "private, no-store" } });
    if (want === "billing") return jsonError(503, "Plan credits aren't in use right now.", { code: "engine_off" });
  }
  return NextResponse.json(studioWallet(account), { headers: { "Cache-Control": "private, no-store" } });
}
