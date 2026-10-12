import "server-only";
import { lemonSqueezyConfigured } from "@/lib/lemonsqueezy";
import { paypalConfigured } from "@/lib/paypal";
import { stripeConfigured } from "@/lib/stripe";

/**
 * Which checkout the site uses: Lemon Squeezy (card, Apple Pay, Google Pay and PayPal on our page) when
 * its keys are set, otherwise PayPal, otherwise Stripe, otherwise none.
 */
export function paymentProvider(): "lemonsqueezy" | "paypal" | "stripe" | null {
  if (lemonSqueezyConfigured()) return "lemonsqueezy";
  if (paypalConfigured()) return "paypal";
  if (stripeConfigured()) return "stripe";
  return null;
}

/** Auto-refill needs a saved card, which only the Stripe integration supports today. */
export const autoRefillAvailable = () => paymentProvider() === "stripe";
