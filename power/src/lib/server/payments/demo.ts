import "server-only";
import type { PaymentProvider } from "./types";
import { HttpError } from "../http";

/** Development sandbox — never charges and never sets payment_status='paid'. */
export const demoPaymentsAllowed = () =>
  process.env.NODE_ENV !== "production" || process.env.POWER_ALLOW_DEMO_PAYMENTS === "true";

export function createDemoProvider(): PaymentProvider {
  return {
    id: "demo",
    mode: "demo",
    async createCheckout(order, origin) {
      if (!demoPaymentsAllowed()) throw new HttpError(503, "Payments are not configured yet. Please contact POWER to complete your order.");
      return {
        redirectUrl: `${origin}/pay/demo/${encodeURIComponent(order.id)}?t=${encodeURIComponent(order.onboarding_token ?? "")}`,
        mode: "demo",
      };
    },
    async verifyCallback() {
      throw new HttpError(400, "The demo provider has no signed callbacks");
    },
  };
}
