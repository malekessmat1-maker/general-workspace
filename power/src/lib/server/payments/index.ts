import "server-only";
import type { PaymentProvider } from "./types";
import { createKashierProvider, kashierConfigured } from "./kashier";
import { createDemoProvider } from "./demo";

/** Add new providers here; everything else talks to the PaymentProvider interface. */
export function getPaymentProvider(): PaymentProvider {
  if (kashierConfigured()) return createKashierProvider();
  return createDemoProvider();
}

export type { PaymentProvider } from "./types";
