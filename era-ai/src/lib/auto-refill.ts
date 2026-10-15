import "server-only";
import { creditPacks, formatUsd } from "@/content/pricing";
import { MIN_PROJECT_CREDITS } from "@/lib/credits";
import { notifyOps } from "@/lib/notify";
import { chargeSavedCard, stripeConfigured } from "@/lib/stripe";
import { serverRpc } from "@/lib/supabase/server";

const AUTO_REFILL_ENABLED = false;

type Claim = { product_id: string; customer_id: string; payment_method_id: string; claim_key: string; balance: number };

/**
 * Auto-refill: when a customer's balance can no longer start a project, buy
 * the same pack again on their saved card. Called after credits are spent.
 * Safe to call often — the database lets only one refill through at a time.
 */
export async function maybeAutoRefill(userId: string): Promise<"charged" | "failed" | "skipped"> {
  // One-time credit packs are no longer sold, so nothing is ever bought again automatically.
  if (!AUTO_REFILL_ENABLED || !stripeConfigured()) return "skipped";
  let claim: Claim | null;
  try {
    claim = await serverRpc<Claim | null>("server_auto_refill_claim", { p_user_id: userId, p_threshold: MIN_PROJECT_CREDITS });
  } catch (err) {
    console.error("[auto-refill] claim failed:", (err as Error).message);
    return "skipped";
  }
  if (!claim) return "skipped";
  const pack = creditPacks.find((p) => p.id === claim!.product_id);
  if (!pack) {
    await serverRpc("server_auto_refill_finish", { p_user_id: userId, p_ok: false, p_error: "unknown_pack" }).catch(() => undefined);
    return "failed";
  }

  const result = await chargeSavedCard({
    customerId: claim.customer_id,
    paymentMethodId: claim.payment_method_id,
    amountCents: pack.priceCents,
    description: `Era AI — ${pack.name} (${pack.credits.toLocaleString("en-US")} credits, auto-refill)`,
    userId,
    productId: pack.id,
    credits: pack.credits,
    idempotencyKey: claim.claim_key,
  });

  if (result.ok) {
    try {
      // Same idempotent record as a checkout; the payment_intent.succeeded webhook is the backup.
      await serverRpc("server_record_purchase", {
        p_session_id: result.id,
        p_user_id: userId,
        p_product_id: pack.id,
        p_credits: pack.credits,
        p_amount_total: pack.priceCents,
        p_currency: "usd",
        p_email: null,
      });
    } catch (err) {
      console.error("[auto-refill] record failed (webhook will retry):", (err as Error).message);
    }
    await serverRpc("server_auto_refill_finish", { p_user_id: userId, p_ok: true, p_error: null }).catch(() => undefined);
    await notifyOps(`Auto-refill: ${pack.name} ${formatUsd(pack.priceCents)}`, `User ${userId} was charged ${formatUsd(pack.priceCents)} for ${pack.credits} credits (${result.id}).`, result.id);
    return "charged";
  }

  await serverRpc("server_auto_refill_finish", { p_user_id: userId, p_ok: false, p_error: result.reason }).catch(() => undefined);
  await notifyOps("Auto-refill failed", `User ${userId}: ${result.reason}${result.id ? ` (${result.id})` : ""}. Auto-refill was turned off for them.`, result.id ?? userId);
  return "failed";
}
