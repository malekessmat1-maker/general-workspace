import { createMockPaymentProvider } from "./mock.ts";
import { checkCapabilities, type PaymentProvider } from "./types.ts";

/**
 * Which payment provider Era sells plans through. NONE is selected: until the
 * owner chooses a provider and a reviewed adapter for it is added here, plans
 * can't be bought and the webhook endpoint answers 404.
 *
 *   BILLING_PAYMENT_PROVIDER      unset or "none" (default): no provider.
 *                                 "mock": the simulator in mock.ts, only where
 *                                 VERCEL_ENV is unset (local development and
 *                                 tests), never on a Vercel deployment, and only
 *                                 with BILLING_MOCK_WEBHOOK_SECRET (16+ characters).
 *
 * A provider is used only when it offers every required capability (types.ts).
 */

export type ProviderSelection = { provider: PaymentProvider; reason: null } | { provider: null; reason: string };

let mock: { secret: string; provider: PaymentProvider } | null = null;

export function selectPaymentProvider(env: Record<string, string | undefined>): ProviderSelection {
  const name = (env.BILLING_PAYMENT_PROVIDER ?? "").trim().toLowerCase();
  if (!name || name === "none") return { provider: null, reason: "No payment provider has been selected." };
  if (name === "mock") {
    if (env.VERCEL_ENV) return { provider: null, reason: "The simulated payment provider runs only in local development and tests, never on a Vercel deployment." };
    const secret = env.BILLING_MOCK_WEBHOOK_SECRET ?? "";
    if (secret.length < 16) return { provider: null, reason: "The simulated payment provider needs BILLING_MOCK_WEBHOOK_SECRET (16+ characters)." };
    if (mock?.secret !== secret) mock = { secret, provider: createMockPaymentProvider({ secret }) };
    return usable(mock.provider);
  }
  return { provider: null, reason: `"${name}" isn't a supported payment provider. No real provider has been added yet.` };
}

function usable(p: PaymentProvider): ProviderSelection {
  const c = checkCapabilities(p.capabilities);
  return c.ok ? { provider: p, reason: null } : { provider: null, reason: `${p.name} is missing required capabilities: ${c.missing.join(", ")}.` };
}
