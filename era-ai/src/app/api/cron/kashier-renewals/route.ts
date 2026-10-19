import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { billingReady, kashierProvider } from "@/lib/billing/server";
import { cronAuthorized } from "@/lib/cron-auth";

export const maxDuration = 300;

/**
 * Daily (Vercel Cron, or an admin): charges due Kashier renewals on the saved card, retries failed ones
 * (1, 3 and 7 days after the period end) and ends plans cancelled at the period end.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req) && !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const kashier = kashierProvider();
  if (!kashier) return NextResponse.json({ skipped: "Kashier isn't configured" });
  if (!(await billingReady())) return NextResponse.json({ skipped: "billing schema not installed" });
  try {
    return NextResponse.json(await kashier.runRenewals());
  } catch (err) {
    console.error("[cron/kashier-renewals] failed:", (err as Error).message);
    return NextResponse.json({ error: "Renewals failed" }, { status: 500 });
  }
}
