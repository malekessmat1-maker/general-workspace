import "server-only";
import type { ESignProvider } from "./types";

export const demoAgreementsAllowed = () =>
  process.env.NODE_ENV !== "production" || process.env.POWER_ALLOW_DEMO_AGREEMENTS === "true";

/** Records a typed-name acknowledgement. NOT a legally verified electronic signature. */
export function createDemoESignProvider(): ESignProvider {
  return {
    id: "demo",
    verified: false,
    async start() {
      return { kind: "inline", reference: null, message: "Demo record — not a legally verified electronic signature." };
    },
  };
}
