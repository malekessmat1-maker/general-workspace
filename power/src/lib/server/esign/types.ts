import type { OrderRow } from "../orders";

export interface StartSigningResult {
  /** "sent" when the provider emails a signing link; "inline" when the client signs in our demo UI. */
  kind: "sent" | "inline";
  reference: string | null;
  message: string;
}

export interface ESignProvider {
  id: string;
  /** Whether signatures from this provider are legally verified e-signatures. */
  verified: boolean;
  start(order: OrderRow, document: string): Promise<StartSigningResult>;
}
