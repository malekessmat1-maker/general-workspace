import "server-only";
import { notFound, redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import type { EpochFeature } from "./features";
import { epochFeatureAccess } from "./server";
import { premiumReadyFor } from "@/lib/premium/server";

/**
 * For the /motion pages: the signed-in customer's switched-on features and whether the engine answers. Logged out →
 * the login page; none of `need` switched on → 404, so with the flags off nothing about Motion exists for anyone.
 */
export async function motionPage(path: string, need: readonly EpochFeature[]): Promise<{ enabled: EpochFeature[]; healthy: boolean }> {
  const account = await getAccount();
  if (!account) redirect(`/login?next=${encodeURIComponent(path)}`);
  const access = await epochFeatureAccess(account);
  if (!need.some((f) => access.enabled.includes(f))) notFound();
  return access;
}

/** Whether premium AI video is on for the signed-in customer (pages link the AI video tools only then). */
export async function aiVideoReady(): Promise<boolean> {
  return premiumReadyFor(await getAccount());
}
