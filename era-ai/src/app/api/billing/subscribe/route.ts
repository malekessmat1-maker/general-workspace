import { NextResponse } from "next/server";
import { z } from "zod";
import { startPlanCheckout } from "@/lib/billing/server";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

const bodySchema = z.object({ plan: z.string().max(32) });

/**
 * Starts the selected payment provider's hosted checkout for a plan (none is
 * selected yet, so this answers 503). Credits are granted only when the provider
 * confirms the payment by webhook.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "billing-subscribe", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in or create a free account first.", { code: "auth_required" });
  let body;
  try {
    body = bodySchema.safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, "Invalid request.");
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const r = await startPlanCheckout({ id: user.id, email: user.email ?? null }, body.data.plan, origin);
  if (!r.ok) return jsonError(r.status, r.message, { code: r.code });
  return NextResponse.json({ url: r.url });
}
