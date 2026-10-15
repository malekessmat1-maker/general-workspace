import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { paymentProvider } from "@/lib/payments";
import { paymentSelection } from "@/lib/billing/server";
import { paypalHealth } from "@/lib/paypal";

/**
 * Admin / ops check: which checkout one-time products use and whether its keys work, and which
 * provider plans are sold through (none until one is selected). Never returns secrets.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  const cronOk = Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
  if (!cronOk && !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const plans = paymentSelection();
  return NextResponse.json(
    { provider: paymentProvider(), paypal: await paypalHealth(), plans: { provider: plans.provider?.name ?? null, reason: plans.reason } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
