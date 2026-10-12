import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { paymentProvider } from "@/lib/payments";
import { paymobHealth } from "@/lib/paymob";
import { paypalHealth } from "@/lib/paypal";

/** Admin / ops check: which payment provider is active and whether its keys work. Never returns secrets. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  const cronOk = Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
  if (!cronOk && !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ provider: paymentProvider(), paypal: await paypalHealth(), paymob: await paymobHealth() }, { headers: { "Cache-Control": "no-store" } });
}
