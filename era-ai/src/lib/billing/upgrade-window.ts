/**
 * SECURITY (part-B finding 2 — Stripe upgrade credit arbitrage): an upgrade grants the FULL credit
 * difference between plans (`server_claude_grant_plan` in convex/rpc/claude.ts), funded by whatever
 * Stripe's proration happens to charge for the remaining days in the period — by design, so a normal
 * mid-period upgrade still gets the new tier's credits immediately. Right before a period ends, that
 * prorated charge rounds down to pennies, so an upgrade there buys a full month of the next tier's
 * credits for almost nothing; cancelling immediately after means the real renewal charge never happens.
 *
 * Fix (chosen over scaling the grant to what was paid, or dropping proration entirely): refuse upgrades
 * once the current period is this close to ending. Scaling the grant by `paid / priceDifference` would
 * also shrink the credits legitimate mid-period upgrades get today (their proration is normally well
 * under the full monthly difference too — that's the intended "upgrade now, get the new tier's credits
 * now" deal), which is exactly the regression the task asked to avoid. This window leaves that deal
 * untouched for everyone except the specific window where it's nearly free; those customers simply wait
 * for the renewal (which upgrades them for free anyway) or upgrade now and pay the usual price.
 *
 * Kept dependency-free (no "server-only", no Convex/Next imports) so it's unit-testable in isolation.
 */
export const MIN_HOURS_BEFORE_PERIOD_END_FOR_UPGRADE = 24;

export function tooCloseToRenewalForUpgrade(currentPeriodEnd: string | null, now = Date.now()): boolean {
  if (!currentPeriodEnd) return false;
  const hoursLeft = (new Date(currentPeriodEnd).getTime() - now) / 3_600_000;
  return hoursLeft >= 0 && hoursLeft < MIN_HOURS_BEFORE_PERIOD_END_FOR_UPGRADE;
}
