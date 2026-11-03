/**
 * What Era charges its own customers for Epoch's voice features, in tenths of a credit (the same wallet and ledger as
 * VIVI jobs and studio projects: claude_credit_ledger, entries 'epoch' and 'epoch_refund').
 *
 * Owner-approved (2026-11 pricing). Customers see display credits, 40 per stored credit (lib/claude/credits.ts):
 *
 *   cloning a voice              free (the consent recording and its verification)
 *   speech in your own voice     5 tenths a minute of speech  = 20 display credits a minute (estimated at 14 characters a second)
 *   dub in your own voice        10 tenths a minute of footage = 40 display credits a minute
 *   lip sync (on top of a dub)   +20 tenths a minute of footage = +80 display credits a minute (a lip-synced dub is 120 a minute)
 *   export through Epoch         free (the edit's export credit already covers rendering, as with Era's renderer)
 *
 * Charges round up to the next tenth; a job that fails is refunded in full. The features themselves stay behind their
 * off-by-default switches (features.ts: EPOCH_FEATURES / profiles.epoch_features) and plan gating (lib/plan-features.ts).
 */
export const EPOCH_PRICES_CONFIRMED = true;

export const EPOCH_TENTHS_PER_MINUTE = { speech: 5, dub: 10, lipsync: 20 } as const;
/** Epoch dubs up to 10 minutes at a time (gen_routes.MAX_DUB_SECONDS); speech up to 5,000 characters. */
export const MAX_DUB_SECONDS = 600;
export const MAX_SPEECH_CHARS = 5000;
/** Epoch's own estimate of speaking speed (gen_routes.speech_create). */
export const SPEECH_CHARS_PER_SECOND = 14;

function perMinute(seconds: number, tenthsPerMinute: number): number {
  if (!(seconds > 0) || !Number.isFinite(seconds)) return 0;
  // Rounded to a millionth first so 60 s × 2 is exactly 2, not 2.0000000001 → 3.
  return Math.max(1, Math.ceil(Math.round(((seconds / 60) * tenthsPerMinute) * 1e6) / 1e6));
}

export function speechSeconds(text: string): number {
  return text.length / SPEECH_CHARS_PER_SECOND;
}

export function speechTenths(text: string): number {
  return text.trim() ? perMinute(speechSeconds(text), EPOCH_TENTHS_PER_MINUTE.speech) : 0;
}

export function dubTenths(seconds: number, lipsync: boolean): number {
  if (!(seconds > 0)) return 0;
  return perMinute(seconds, EPOCH_TENTHS_PER_MINUTE.dub) + (lipsync ? perMinute(seconds, EPOCH_TENTHS_PER_MINUTE.lipsync) : 0);
}
