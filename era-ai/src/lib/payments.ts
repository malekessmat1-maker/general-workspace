import "server-only";
import { paypalConfigured } from "@/lib/paypal";
import { stripeConfigured } from "@/lib/stripe";

/** Which checkout the site uses: PayPal when its keys are set, otherwise Stripe, otherwise none. */
export function paymentProvider(): "paypal" | "stripe" | null {
  if (paypalConfigured()) return "paypal";
  if (stripeConfigured()) return "stripe";
  return null;
}

/** Auto-refill needs a saved card, which only the Stripe integration supports today. */
export const autoRefillAvailable = () => paymentProvider() === "stripe";
