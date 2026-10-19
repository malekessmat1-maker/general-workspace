import { createKashierPaymentProvider, type KashierProvider, type KashierRuntime } from "../kashier-billing.ts";
import { providerChoice } from "./choice.ts";
import { kashierConfig } from "./kashier.ts";
import { createMockPaymentProvider } from "./mock.ts";
import { createStripePaymentProvider, stripeConfig, type StripeProvider } from "./stripe.ts";
import { checkCapabilities, type PaymentProvider } from "./types.ts";

/**
 * Which payment provider Era sells plans through (see choice.ts for PAYMENT_PROVIDER):
 *
 *   stripe    Stripe Billing, once STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and
 *             NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY are set (same mode).
 *   kashier   Kashier, once KASHIER_MERCHANT_ID, KASHIER_API_KEY, KASHIER_SECRET and KASHIER_MODE are set.
 *   none      switched off, even with keys set.
 *   mock      the simulator in mock.ts, only where VERCEL_ENV is unset (local development and tests),
 *             never on a Vercel deployment, and only with BILLING_MOCK_WEBHOOK_SECRET (16+ characters).
 *
 * Until one is selected, plans can't be bought ("Payments coming soon"). A provider is used only
 * when it offers every required capability (types.ts).
 */

/** What the Kashier provider needs from the server (database, notices, site URL). */
export type ProviderRuntime = { kashier?: () => KashierRuntime };

export type ProviderSelection = { provider: PaymentProvider; reason: null } | { provider: null; reason: string };

let mock: { secret: string; provider: PaymentProvider } | null = null;
let stripe: { key: string; provider: StripeProvider } | null = null;
let kashier: { key: string; provider: KashierProvider } | null = null;
const noRuntime = (): KashierRuntime => {
  throw new Error("Kashier needs the server runtime (lib/billing/server.ts)");
};

export function selectPaymentProvider(env: Record<string, string | undefined>, runtime: ProviderRuntime = {}): ProviderSelection {
  const name = providerChoice(env);
  if (name === "none") return { provider: null, reason: "Payments are switched off (PAYMENT_PROVIDER=none)." };
  if (name === "mock") {
    if (env.VERCEL_ENV) return { provider: null, reason: "The simulated payment provider runs only in local development and tests, never on a Vercel deployment." };
    const secret = env.BILLING_MOCK_WEBHOOK_SECRET ?? "";
    if (secret.length < 16) return { provider: null, reason: "The simulated payment provider needs BILLING_MOCK_WEBHOOK_SECRET (16+ characters)." };
    if (mock?.secret !== secret) mock = { secret, provider: createMockPaymentProvider({ secret }) };
    return usable(mock.provider);
  }
  if (name === "stripe") return stripeProvider(env) ?? { provider: null, reason: (stripeConfig(env) as { reason: string }).reason };
  if (name === "kashier") return kashierProvider(env, runtime) ?? { provider: null, reason: (kashierConfig(env) as { reason: string }).reason };
  if (name) return { provider: null, reason: `"${name}" isn't a supported payment provider.` };
  return stripeProvider(env) ?? kashierProvider(env, runtime) ?? { provider: null, reason: "No payment provider is configured (Stripe or Kashier)." };
}

/** A configured provider by name, whether or not it is the one selling new plans (for webhooks, renewals and existing subscriptions). */
export function configuredProvider(env: Record<string, string | undefined>, name: string, runtime: ProviderRuntime = {}): PaymentProvider | null {
  if (name === "stripe") return stripeProvider(env)?.provider ?? null;
  if (name === "kashier") return kashierProvider(env, runtime)?.provider ?? null;
  const s = selectPaymentProvider(env, runtime);
  return s.provider?.name === name ? s.provider : null;
}

function stripeProvider(env: Record<string, string | undefined>): ProviderSelection | null {
  const c = stripeConfig(env);
  if (!c.ok) return null;
  const key = `${c.secretKey}|${c.webhookSecret}`;
  if (stripe?.key !== key) stripe = { key, provider: createStripePaymentProvider(c) };
  return usable(stripe.provider);
}

function kashierProvider(env: Record<string, string | undefined>, runtime: ProviderRuntime): ProviderSelection | null {
  const c = kashierConfig(env);
  if (!c.ok) return null;
  const key = `${c.merchantId}|${c.apiKey}|${c.secretKey}|${c.live}`;
  // The runtime is read on every call, so a cached provider always uses the latest one.
  if (kashier?.key !== key) kashier = { key, provider: createKashierPaymentProvider(c, () => current()) };
  if (runtime.kashier) current = runtime.kashier;
  return usable(kashier.provider);
}
let current: () => KashierRuntime = noRuntime;

function usable(p: PaymentProvider): ProviderSelection {
  const c = checkCapabilities(p.capabilities);
  return c.ok ? { provider: p, reason: null } : { provider: null, reason: `${p.name} is missing required capabilities: ${c.missing.join(", ")}.` };
}
