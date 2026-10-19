/**
 * Billing units. Everything the ledger stores is a whole number:
 *  - generation credits;
 *  - exports: one per finished video (a new video or an edit).
 * Nothing is ever rounded to make a report fit: a value that isn't a whole
 * number of units is rejected and flagged for a person.
 */

export type Unit = "generation" | "export";

/**
 * "Unlimited exports" is stored as this many exports per paid period (with no
 * rollover it can never accumulate). Shown to customers as "Unlimited".
 */
export const UNLIMITED_EXPORTS = 1_000_000;

/** A whole, non-negative number of units (safe for the database's bigint). */
export const isWholeUnits = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

/** At or above this, an export allowance is shown as unlimited. */
export const isUnlimitedExports = (n: number) => n >= UNLIMITED_EXPORTS / 2;

/** "1 export", "30 exports", "Unlimited exports". */
export function formatExports(n: number): string {
  if (isUnlimitedExports(n)) return "Unlimited exports";
  return `${n.toLocaleString("en-US")} export${n === 1 ? "" : "s"}`;
}

export const formatCredits = (n: number) => n.toLocaleString("en-US");
