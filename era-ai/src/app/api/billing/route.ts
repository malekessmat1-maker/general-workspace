import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { billingPlans, billingReady, getBillingSummary, getDrafts, paymentSelection, planActions, publicPlan, publicSummary } from "@/lib/billing/server";
import { upgradesFrom } from "@/lib/billing/plans";
import { currentUser } from "@/lib/supabase/server";

/**
 * The signed-in customer's allowance: available, reserved, export, shortfall,
 * frozen state, plan, work waiting for Resume, the plans they can choose and
 * what they can do with their plan. Provider ids never leave the server.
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
      selling: Boolean(paymentSelection().provider),
      plans: plans.map(publicPlan),
      upgrades: current ? upgradesFrom(plans, current).map((p) => p.id) : [],
      actions: planActions(summary?.subscription ?? null),
      summary: publicSummary(summary),
      drafts: drafts.map((d) => ({ id: d.id, kind: d.kind, reason: d.reason, max_generation: d.max_generation, max_export: d.max_export, created_at: d.created_at })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
