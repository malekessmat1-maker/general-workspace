/** May typed messages be read by Claude, and a change that waits for a yes. What counts is decided by the engine; this only says what to show. */

/** The words come from the engine, so the text that was agreed to is the text that counts there. */
export type ConsentWords = { title: string; text: string; more: string; yes: string; no: string };
export type Consent = {
  state: "none" | "given" | "declined" | "withdrawn" | "outdated"; at: number | null;
  /** Claude can be asked at the moment. */ available: boolean;
  version: number; words: { en: ConsentWords; ar: ConsentWords };
};
/** A change that uses rented computer time: `word` is good for one yes. */
export type CostAsked = { word: string; say: string; usd_most: number; good_for_s: number };

/** Asked once, before the first message that could go to Claude. Whoever said no or took it back is not asked again. */
export const toAsk = (c: Consent | null): boolean => !!c && c.available && (c.state === "none" || c.state === "outdated");

/** What is sent for a message from the chat box. It is marked as typed only for somebody who agreed; what a button makes never is. */
export const typedRequest = (request: string, c: Consent | null): { request: string; typed?: true } => (c?.state === "given" ? { request, typed: true } : { request });

/** The question about the cost, out of the engine's answer. */
export function costAsked(data: unknown): CostAsked | null {
  const d = (data ?? {}) as Partial<CostAsked> & { status?: string };
  return d.status === "confirm" && typeof d.word === "string" && typeof d.say === "string" ? { word: d.word, say: d.say, usd_most: Number(d.usd_most), good_for_s: Number(d.good_for_s) || 600 } : null;
}
