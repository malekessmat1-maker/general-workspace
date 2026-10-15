/**
 * Billing units. Everything the ledger stores is a whole number:
 *  - generation credits: 1 Era credit = 1 Motionvid generation credit;
 *  - export allowance: quarter-minutes, the smallest amount Motionvid charges
 *    ("a quarter per 15 seconds under a minute"; 4K and 60 fps count double).
 * Nothing is ever rounded to make a report fit: a value that isn't a whole
 * number of units is rejected and flagged for a person.
 */

export type Unit = "generation" | "export";

export const QUARTERS_PER_MINUTE = 4;

/** A whole, non-negative number of units (safe for the database's bigint). */
export const isWholeUnits = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

/** Minutes → quarter-minutes, or null when the value isn't a whole number of quarters. */
export function minutesToQuarters(minutes: number): number | null {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 0) return null;
  const q = minutes * QUARTERS_PER_MINUTE;
  return Number.isSafeInteger(q) ? q : null;
}

export const quartersToMinutes = (quarters: number) => quarters / QUARTERS_PER_MINUTE;

/** "12", "12.25", "0.75" — exact, never rounded. */
export function formatMinutes(quarters: number): string {
  const whole = Math.trunc(quarters / QUARTERS_PER_MINUTE);
  const rest = Math.abs(quarters % QUARTERS_PER_MINUTE);
  const sign = quarters < 0 && whole === 0 ? "-" : "";
  return rest === 0 ? `${sign}${whole}` : `${sign}${whole}.${["", "25", "5", "75"][rest]}`;
}

export const formatCredits = (n: number) => n.toLocaleString("en-US");
