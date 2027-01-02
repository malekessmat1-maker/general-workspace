import type { OrderRow } from "../orders";

export type PaymentMode = "live" | "test" | "demo";

export interface CheckoutResult {
  redirectUrl: string;
  /** Kashier: the same payment form for an iframe on POWER's own checkout page. */
  embedUrl?: string;
  mode: PaymentMode;
}

export interface VerifiedPayment {
  orderId: string;
  status: "paid" | "failed" | "pending";
  reference: string | null;
}

export interface PaymentProvider {
  id: string;
  mode: PaymentMode;
  createCheckout(order: OrderRow, origin: string): Promise<CheckoutResult>;
  /** Verifies provider-signed callback/webhook params. Throws if the signature is invalid. */
  verifyCallback(params: Record<string, string>): Promise<VerifiedPayment>;
}
