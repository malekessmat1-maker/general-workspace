/**
 * Finds settings written into a prompt that also exist as explicit controls, so the composer can
 * point out a mismatch ("a 30-second explainer" while the length control says 15 s) instead of
 * silently charging for the wrong length.
 */

const WORDS: Record<string, number> = {
  five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, "forty five": 45, sixty: 60, ninety: 90,
};

/** Length in seconds mentioned in the prompt, or null. Looks for "30-second", "45 seconds", "15s", "1 minute", "a minute", "thirty-second"… */
export function durationInPrompt(prompt: string): number | null {
  const text = prompt.toLowerCase();
  const num = /(\d+(?:\.\d+)?)\s*-?\s*(seconds?|secs?|s|minutes?|mins?)\b/.exec(text);
  const word = /\b(five|ten|fifteen|twenty|thirty|forty[- ]five|sixty|ninety)\s*-?\s*(seconds?|secs?|minutes?|mins?)\b/.exec(text);
  const half = /\bhalf\s+a\s+minute\b/.exec(text);
  const one = /\b(?:a|one)\s*-?\s*minute\b/.exec(text);
  const hits: { at: number; seconds: number }[] = [];
  if (num) hits.push({ at: num.index, seconds: Number(num[1]) * (num[2].startsWith("m") ? 60 : 1) });
  if (word) hits.push({ at: word.index, seconds: WORDS[word[1].replace("-", " ")] * (word[2].startsWith("m") ? 60 : 1) });
  if (half) hits.push({ at: half.index, seconds: 30 });
  if (one && !half) hits.push({ at: one.index, seconds: 60 });
  if (!hits.length) return null;
  const first = hits.sort((a, b) => a.at - b.at)[0].seconds;
  return Number.isFinite(first) && first > 0 ? Math.round(first) : null;
}

/** The closest offered length to `seconds`. */
export function nearestLength(seconds: number, allowed: readonly number[]): number {
  return allowed.reduce((best, x) => (Math.abs(x - seconds) < Math.abs(best - seconds) ? x : best), allowed[0]);
}

/**
 * A mismatch between the prompt and the length control, or null when they agree (or the prompt
 * doesn't mention a length). `offered` is the closest length the control can actually take, which may
 * already be the selected one.
 */
export function lengthConflict(prompt: string, selected: number, allowed: readonly number[]): { mentioned: number; offered: number } | null {
  const mentioned = durationInPrompt(prompt);
  if (mentioned === null || mentioned === selected) return null;
  // Even when the nearest offered length is already selected (prompt says 20 s, control says 15 s),
  // the customer should see that the video will be 15 s.
  return { mentioned, offered: nearestLength(mentioned, allowed) };
}
