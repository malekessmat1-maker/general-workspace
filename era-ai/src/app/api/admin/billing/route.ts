import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { billingEventDeps, getOrchestrator } from "@/lib/billing/server";
import { retryPendingEvents } from "@/lib/billing/subscription-events";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";

const reason = z.string().trim().min(3, "Give a reason (it is recorded).").max(500);
const id = z.uuid();
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set_controls"), blocked: z.boolean(), reason }),
  z.object({ action: z.literal("adjust"), userId: id, unit: z.enum(["generation", "export"]), amount: z.number().int().refine((n) => n !== 0), reason }),
  z.object({ action: z.literal("resolve_incident"), id, reason }),
  z.object({ action: z.literal("resolve_shortfall"), id, reason }),
  z.object({ action: z.literal("freeze"), userId: id, reason }),
  z.object({ action: z.literal("unfreeze"), userId: id, reason }),
  z.object({ action: z.literal("release_unsent"), operationId: id, reason }),
  z.object({ action: z.literal("settle_manual"), operationId: id, generation: z.number().int().min(0), export: z.number().int().min(0), reason }),
  z.object({ action: z.literal("chargeback"), provider: z.string().regex(/^[a-z0-9_-]{2,40}$/, "Use the provider name as it appears in the events list."), paymentRef: z.string().trim().min(1).max(100), reason }),
  z.object({ action: z.literal("stop"), operationId: id, reason }),
  z.object({ action: z.literal("refresh"), operationId: id }),
  z.object({ action: z.literal("reconcile"), operationId: id }),
  z.object({ action: z.literal("retry_events") }),
  z.object({ action: z.literal("check_invariants") }),
]);

/**
 * Operator tools for billing (see /admin → Billing and docs/billing/operator-guide.md).
 * Admins only; every change records who made it and why.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account?.isAdmin) return jsonError(404, "Not found.");
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 4_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues.map((i) => i.message).join("; "));
  const b = parsed.data;
  const actor = `admin:${account.email}`;
  try {
    switch (b.action) {
      case "set_controls":
        return NextResponse.json(await serverRpc("server_billing_admin_set_controls", { p_blocked: b.blocked, p_reason: b.reason, p_actor: actor }));
      case "adjust":
        return NextResponse.json(await serverRpc("server_billing_admin_adjust", { p_user_id: b.userId, p_unit: b.unit, p_amount: b.amount, p_actor: actor, p_reason: b.reason }));
      case "resolve_incident":
        return NextResponse.json(await serverRpc("server_billing_admin_resolve_incident", { p_incident_id: b.id, p_actor: actor, p_reason: b.reason }));
      case "resolve_shortfall":
        return NextResponse.json(await serverRpc("server_billing_admin_resolve_shortfall", { p_shortfall_id: b.id, p_actor: actor, p_reason: b.reason }));
      case "freeze":
        return NextResponse.json(await serverRpc("server_billing_admin_freeze", { p_user_id: b.userId, p_actor: actor, p_reason: b.reason }));
      case "unfreeze":
        return NextResponse.json(await serverRpc("server_billing_admin_unfreeze", { p_user_id: b.userId, p_actor: actor, p_reason: b.reason }));
      case "release_unsent":
        return NextResponse.json(await serverRpc("server_billing_admin_release_unsent", { p_operation_id: b.operationId, p_actor: actor, p_reason: b.reason }));
      case "settle_manual":
        return NextResponse.json(await serverRpc("server_billing_admin_settle_manual", { p_operation_id: b.operationId, p_generation: b.generation, p_export: b.export, p_actor: actor, p_reason: b.reason }));
      case "chargeback":
        // Lost disputes arrive by webhook; this records one by hand if that notification was missed.
        return NextResponse.json(await serverRpc("server_billing_reverse_payment", { p_provider: b.provider, p_payment_ref: b.paymentRef, p_kind: "chargeback", p_refunded_cents: null, p_actor: actor, p_reason: b.reason }));
      case "stop":
        return NextResponse.json({ operation: await getOrchestrator().stop(b.operationId, b.reason, actor) });
      case "refresh":
        return NextResponse.json({ operation: await getOrchestrator().refresh(b.operationId) });
      case "reconcile":
        return NextResponse.json({ operation: await getOrchestrator().reconcile(b.operationId) });
      case "retry_events":
        return NextResponse.json(await retryPendingEvents(billingEventDeps()));
      case "check_invariants":
        return NextResponse.json({ violations: await serverRpc("server_billing_check_invariants", {}) });
    }
  } catch (err) {
    console.error("[admin/billing] failed:", (err as Error).message);
    return jsonError(500, (err as Error).message.slice(0, 300));
  }
}
