import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { billingReady, kashierProvider } from "@/lib/billing/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { sameOrigin } from "@/lib/http";

export const maxDuration = 300;

/**
 * Daily (Vercel Cron). GET is bearer-only (Cron's own secret).
 *
 * SECURITY (part-A finding 5): GET used to also accept a signed-in admin's session cookie, triggerable
 * by a plain cross-site navigation (Lax cookies still ride along). POST requires `sameOrigin` instead,
 * which that can't satisfy — admins now trigger a renewal run from the app itself with POST.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return runRenewals();
}

export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return runRenewals();
}

async function runRenewals() {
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
