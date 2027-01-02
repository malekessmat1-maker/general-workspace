import "server-only";
import { onConvex } from "@/lib/backend";
import { brandKit } from "@/lib/epoch/server";
import { getRenderService } from "@/lib/render/server";
import { checkBrandRules, hasRules, type BrandViolation } from "./brand-rules";
import { rulesFor } from "./server";

export type BrandGate = { team: string; enforce: "warn" | "block"; violations: BrandViolation[] } | null;

/**
 * Checks a plan against the brand rules of the customer's current team before it renders. null when there are no
 * rules, nothing is broken, or the check couldn't run (a check that can't run never blocks a render).
 */
export async function brandGate(userId: string, jobId: string): Promise<BrandGate> {
  if (!onConvex()) return null;
  const team = await rulesFor(userId);
  if (!team || !hasRules(team.rules)) return null;
  try {
    const prep = await getRenderService().prepare(userId, jobId);
    if (!prep.ok) return null;
    const kit = await brandKit(userId).catch(() => null);
    const violations = checkBrandRules(prep.spec, team.rules, kit);
    return violations.length ? { team: team.team, enforce: team.rules.enforce, violations } : null;
  } catch (err) {
    console.error("[brand rules] check failed:", (err as Error).message);
    return null;
  }
}
