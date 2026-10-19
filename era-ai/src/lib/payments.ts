import "server-only";
import { stripeConfigured } from "@/lib/stripe";

/**
 * Which checkout the site uses for ONE-TIME products (Priority, API access): Stripe when its key
 * is set, otherwise none. Plans (subscriptions) go through Stripe Billing (lib/billing/payments).
 *
 * PayPal is kept (lib/paypal.ts, /api/paypal/*) so orders already started with it still complete,
 * but it is hidden: nothing in the UI offers it. Flip PAYPAL_CHECKOUT_VISIBLE to bring it back.
 */
const PAYPAL_CHECKOUT_VISIBLE = false;

export function paymentProvider(): "paypal" | "stripe" | null {
  if (stripeConfigured()) return "stripe";
  if (PAYPAL_CHECKOUT_VISIBLE) return "paypal";
  return null;
}

/** Auto-refill bought one-time credit packs, which are no longer sold, so it is off for everyone. */
export const autoRefillAvailable = () => false;
