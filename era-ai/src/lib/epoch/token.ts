import { createHmac } from "node:crypto";

/**
 * Epoch's service token. EPOCH_TOKEN_FROM_BOX "1" works it out from Era Box's secret, as the Modal deploy does
 * (Epoch repository, .github/workflows/modal-full.yml), so one secret connects the site to all of its machines. It is a
 * token of its own: knowing it does not give the box's secret. Otherwise EPOCH_SERVICE_TOKEN, as before.
 */
export function epochToken(env: Record<string, string | undefined> = process.env): string {
  const box = env.ERA_BOX_SECRET?.trim() ?? "";
  if (env.EPOCH_TOKEN_FROM_BOX === "1") return box.length >= 32 ? createHmac("sha256", box).update("era-epoch-service-token/1").digest("hex") : "";
  return env.EPOCH_SERVICE_TOKEN?.trim() ?? "";
}
