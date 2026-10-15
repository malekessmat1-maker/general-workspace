import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { billingPlans, billingReady, getBillingSummary, getDrafts, publicPlan } from "@/lib/billing/server";
import { upgradesFrom } from "@/lib/billing/plans";
import { currentUser } from "@/lib/supabase/server";

/**
 * The signed-in customer's allowance: available, reserved, export, shortfall,
 * frozen state, plan, work waiting for Resume, and the plans they can choose.
 */
export async function GET() {
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const plans = billingPlans();
  const ready = await billingReady();
  const [summary, drafts] = ready ? await Promise.all([getBillingSummary(user.id), getDrafts(user.id)]) : [null, []];
  const current = summary?.subscription?.plan_id ?? null;
  return NextResponse.json(
    {
      ready,
      plans: plans.map(publicPlan),
      upgrades: current ? upgradesFrom(plans, current).map((p) => p.id) : [],
      summary,
      drafts: drafts.map((d) => ({ id: d.id, kind: d.kind, reason: d.reason, max_generation: d.max_generation, max_export: d.max_export, created_at: d.created_at })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
