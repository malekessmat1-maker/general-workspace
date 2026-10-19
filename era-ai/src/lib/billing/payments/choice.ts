import { kashierConfig } from "./kashier.ts";
import { stripeConfig } from "./stripe.ts";

/**
 * Which provider new plans are sold through:
 *
 *   PAYMENT_PROVIDER=stripe | kashier   that provider, once its keys are set
 *   PAYMENT_PROVIDER=none               payments off
 *   unset                               Stripe if it is configured, otherwise Kashier if it is, otherwise none
 *
 * BILLING_PAYMENT_PROVIDER (the older name) is still read, and "mock" selects the simulator in tests.
 * Subscriptions already bought keep being served by the provider they were bought at, as long as its
 * keys stay set (webhooks, renewals, cancellation).
 */
export function providerChoice(env: Record<string, string | undefined>): string {
  return (env.PAYMENT_PROVIDER ?? env.BILLING_PAYMENT_PROVIDER ?? "").trim().toLowerCase();
}

/** The name of the provider new plans are sold through, or null. */
export function activeProviderName(env: Record<string, string | undefined>): "stripe" | "kashier" | "mock" | null {
  const choice = providerChoice(env);
  if (choice === "stripe") return stripeConfig(env).ok ? "stripe" : null;
  if (choice === "kashier") return kashierConfig(env).ok ? "kashier" : null;
  if (choice === "mock") return "mock";
  if (choice) return null;
  if (stripeConfig(env).ok) return "stripe";
  if (kashierConfig(env).ok) return "kashier";
  return null;
}
