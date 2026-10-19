import { NextResponse } from "next/server";
import { z } from "zod";
import { requestUpgrade } from "@/lib/billing/server";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

const bodySchema = z.object({ plan: z.string().max(32) });

/** Upgrades the customer's plan now; the difference is granted when the provider confirms the prorated payment. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "billing-upgrade", 5);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  let body;
  try {
    body = bodySchema.safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, "Invalid request.");
  const r = await requestUpgrade({ id: user.id }, body.data.plan);
  if (!r.ok) return jsonError(r.status, r.message, { code: r.code });
  return NextResponse.json({ ok: true });
}
