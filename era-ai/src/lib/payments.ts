import "server-only";
import { paypalConfigured } from "@/lib/paypal";
import { stripeConfigured } from "@/lib/stripe";

/**
 * Which checkout the site uses for ONE-TIME products (Priority, API access): PayPal when its keys
 * are set, otherwise Stripe, otherwise none. Plans (subscriptions) go through the payment provider
 * selected in lib/billing/payments/registry.ts instead; none is selected yet.
 */
export function paymentProvider(): "paypal" | "stripe" | null {
  if (paypalConfigured()) return "paypal";
  if (stripeConfigured()) return "stripe";
  return null;
}

/** Auto-refill bought one-time credit packs, which are no longer sold, so it is off for everyone. */
export const autoRefillAvailable = () => false;
