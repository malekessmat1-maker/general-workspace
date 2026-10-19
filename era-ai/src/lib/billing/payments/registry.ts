import { createMockPaymentProvider } from "./mock.ts";
import { createStripePaymentProvider, stripeConfig, type StripeProvider } from "./stripe.ts";
import { checkCapabilities, type PaymentProvider } from "./types.ts";

/**
 * Which payment provider Era sells plans through.
 *
 *   BILLING_PAYMENT_PROVIDER      unset or "stripe" (default): Stripe, as soon as STRIPE_SECRET_KEY,
 *                                 STRIPE_WEBHOOK_SECRET and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY are
 *                                 set (same mode). Until then nothing is sold.
 *                                 "none": switched off, even with the keys set.
 *                                 "mock": the simulator in mock.ts, only where
 *                                 VERCEL_ENV is unset (local development and
 *                                 tests), never on a Vercel deployment, and only
 *                                 with BILLING_MOCK_WEBHOOK_SECRET (16+ characters).
 *
 * A provider is used only when it offers every required capability (types.ts).
 */

export type ProviderSelection = { provider: PaymentProvider; reason: null } | { provider: null; reason: string };

let mock: { secret: string; provider: PaymentProvider } | null = null;
let stripe: { key: string; provider: StripeProvider } | null = null;

export function selectPaymentProvider(env: Record<string, string | undefined>): ProviderSelection {
  const name = (env.BILLING_PAYMENT_PROVIDER ?? "").trim().toLowerCase();
  if (name === "none") return { provider: null, reason: "Payments are switched off (BILLING_PAYMENT_PROVIDER=none)." };
  if (!name || name === "stripe") {
    const c = stripeConfig(env);
    if (!c.ok) return { provider: null, reason: c.reason };
    const key = `${c.secretKey}|${c.webhookSecret}`;
    if (stripe?.key !== key) stripe = { key, provider: createStripePaymentProvider(c) };
    return usable(stripe.provider);
  }
  if (name === "mock") {
    if (env.VERCEL_ENV) return { provider: null, reason: "The simulated payment provider runs only in local development and tests, never on a Vercel deployment." };
    const secret = env.BILLING_MOCK_WEBHOOK_SECRET ?? "";
    if (secret.length < 16) return { provider: null, reason: "The simulated payment provider needs BILLING_MOCK_WEBHOOK_SECRET (16+ characters)." };
    if (mock?.secret !== secret) mock = { secret, provider: createMockPaymentProvider({ secret }) };
    return usable(mock.provider);
  }
  return { provider: null, reason: `"${name}" isn't a supported payment provider.` };
}

function usable(p: PaymentProvider): ProviderSelection {
  const c = checkCapabilities(p.capabilities);
  return c.ok ? { provider: p, reason: null } : { provider: null, reason: `${p.name} is missing required capabilities: ${c.missing.join(", ")}.` };
}
