import "server-only";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import type { PlanId } from "@/content/plans";
import { apiEntitled } from "@/lib/api-auth";
import { serverRpc } from "@/lib/supabase/server";
import { FEATURE_MIN_PLAN, UPGRADE_CODE, isPlanId, planAllows, upgradeMessage, type PlanFeature } from "@/lib/plan-features";

/**
 * Server-side plan checks (lib/plan-features.ts says which plan first includes what). The plan is the one the
 * database already uses for daily export limits and own keys: claude.current_plan, read through server_claude_wallet.
 * No database change is needed.
 */

/** The customer's plan, or null (no plan, or the wallet can't be read: then only Take's features). */
export async function currentPlan(userId: string): Promise<PlanId | null> {
  try {
    const w = await serverRpc<{ plan: string | null }>("server_claude_wallet", { p_user_id: userId });
    return isPlanId(w?.plan) ? w.plan : null;
  } catch {
    return null;
  }
}

/** Whether a signed-in customer may use a feature. Admins and unlimited accounts always may. */
export async function planFeatureAllowed(account: { id: string; isAdmin?: boolean; unlimited?: boolean }, feature: PlanFeature): Promise<boolean> {
  if (account.isAdmin || account.unlimited) return true;
  return planAllows(await currentPlan(account.id), feature);
}

/** The JSON body of a refused, plan-gated request. */
export function upgradeBody(feature: PlanFeature) {
  return { error: upgradeMessage(feature), code: UPGRADE_CODE, feature, plan: FEATURE_MIN_PLAN[feature] };
}

/**
 * API keys, the MCP server and connected apps. `assistant` (MCP, connected apps) comes with Sequence and above,
 * `api` (the REST API and creating API keys) with Feature and above. Accounts that already had API access before the
 * 2026-11 pricing (the one-time API access unlock, an old Sequence/Feature/Studio pack, admins and unlimited
 * accounts: server_api_entitled) keep it for both.
 */
export async function apiFeatureAllowed(userId: string, feature: "assistant" | "api"): Promise<boolean> {
  const [legacy, plan] = await Promise.all([apiEntitled(userId), currentPlan(userId)]);
  return legacy || planAllows(plan, feature);
}

/**
 * For a route handler: null when the signed-in customer's plan includes the feature (admins and unlimited accounts
 * always), else the response to send: 401 when nobody is signed in, 403 with the upgrade message (code
 * plan_upgrade_required) when the plan doesn't include it.
 */
export async function requirePlanFeature(feature: PlanFeature): Promise<Response | null> {
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "Log in to use this.", code: "auth_required" }, { status: 401 });
  if (await planFeatureAllowed(account, feature)) return null;
  return NextResponse.json(upgradeBody(feature), { status: 403 });
}
