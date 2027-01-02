/**
 * SERVER ONLY. Rushes 7.3's Weak-Prompt Enhancer and Smart Director pre-flight, over Era's planner input.
 *
 *   directionFor   a short or generic brief ("make it viral") gets a whole direction, borrowed part by part from the
 *                  edits of the 552-edit brain (corpus_330 + 222 edit timelines) that suit it: hook, pacing, captions,
 *                  camera (calm: nothing moves unless asked), transitions, sound. A brief that already says enough
 *                  gets nothing. The same brief always gets the same direction (the seed is the brief itself).
 *   questionsFor   the pre-flight: is anything the customer didn't say going to change the result so much that it is
 *                  worth asking? At most one question, with the answers to tap and the likeliest first.
 *
 * The corpus (1.5 MB) is loaded on first use, never sent to a browser; customers never see where a direction came
 * from. Both are off until the owner switches them on (lib/engines/flags.ts: "director", "preflight").
 */
import { createHash } from "node:crypto";
import * as enhancer from "./rushes/director/promptEnhancer.js";
import * as pre from "./rushes/director/preflight.js";

// The Rushes modules are plain JavaScript; their parameter types are inferred from defaults, so they are typed here.
type Loose = (opts: Record<string, unknown>) => unknown;
const enhanceBrief = enhancer.enhanceBrief as unknown as Loose;
const isWeakBrief = enhancer.isWeakBrief as unknown as (text: string) => { weak: boolean };
const preflight = pre.preflight as unknown as Loose;
const readIntent = pre.readIntent as unknown as (text: string) => Record<string, unknown>;

type Part = { text?: string };
type Enhanced = { weak: boolean; parts: Record<string, Part | undefined> } | null;

let corpus: Promise<unknown> | null = null;
/** The brain, loaded once per isolate. */
function loadCorpus(): Promise<unknown> {
  corpus ??= import("./rushes/data/corpus.js").then((m) => m.CORPUS as unknown);
  return corpus;
}

const LABELS: Record<string, string> = {
  hook: "Hook",
  pacing: "Pacing",
  captions: "Captions",
  camera: "Camera",
  transitions: "Transitions",
  sfx: "Sound",
  timing: "Timing",
};

/** Whether a brief says too little to edit from (pure; no corpus needed). */
export function briefIsWeak(prompt: string): boolean {
  return Boolean(isWeakBrief(prompt).weak);
}

/**
 * The direction block for the planner, or null when the brief already says enough. `hasFootage` only changes the
 * wording the brain is given; the request itself always wins over this block.
 */
export async function directionFor(prompt: string, opts: { hasFootage: boolean; seconds?: number } = { hasFootage: false }): Promise<string | null> {
  const brief = String(prompt ?? "").slice(0, 4_000);
  if (!briefIsWeak(brief)) return null;
  const seed = createHash("sha256").update(brief).digest("hex").slice(0, 16);
  const analysis = opts.hasFootage ? { clips: 1, seconds: Math.max(1, opts.seconds ?? 60), talk: Math.max(1, opts.seconds ?? 60) * 0.8 } : null;
  const out = enhanceBrief({ brief, analysis, corpus: await loadCorpus(), seed, locked: true }) as Enhanced;
  if (!out || !out.parts) return null;
  const lines = Object.entries(LABELS)
    .map(([k, label]) => (out.parts[k]?.text ? `- ${label}: ${String(out.parts[k]!.text).trim()}` : null))
    .filter((x): x is string => Boolean(x));
  if (!lines.length) return null;
  return [
    "Direction (the request is short, so Era's editing brain suggests how to cut it; the customer's own words always win over this):",
    ...lines,
  ].join("\n");
}

export type PreflightQuestion = { id: string; ask: string; why: string; recommended: string; options: { id: string; label: string; hint?: string }[] };

/**
 * The pre-flight for Studio. `footage`: what is known of the customer's footage (seconds, shape), or null.
 * Answers at most one question (the costliest wrong guess), or none.
 */
export function questionsFor(prompt: string, ctx: { aspect: string; footage: { seconds: number; shape: "tall" | "wide" | "square"; talk?: number } | null; seconds?: number }): PreflightQuestion[] {
  const format = ctx.aspect === "16:9" ? "landscape" : ctx.aspect === "1:1" ? "square" : "vertical";
  const footage = ctx.footage ? { clips: 1, seconds: ctx.footage.seconds, talk: ctx.footage.talk ?? ctx.footage.seconds * 0.8, faces: 1, shape: ctx.footage.shape } : null;
  const r = preflight({
    text: prompt,
    footage,
    format,
    formatChosen: false,
    seconds: ctx.seconds ?? 0,
    secondsChosen: false,
    style: { id: "auto", name: "Auto", pace: [1, 3], auto: true },
    people: () => null,
    stock: true,
  }) as { questions?: PreflightQuestion[] };
  return (r.questions ?? []).slice(0, 1).map((q) => ({
    id: q.id,
    ask: q.ask,
    why: q.why,
    recommended: q.recommended,
    options: q.options.map((o) => ({ id: o.id, label: o.label, ...(o.hint ? { hint: o.hint } : {}) })),
  }));
}

/** What the customer's own words already settle (format, length, B-roll, captions, energy). */
export function intentOf(prompt: string): Record<string, unknown> {
  return readIntent(prompt);
}

/**
 * Directing by the clock (Rushes 5.0 directives, flag "directives"): the orders a brief gives for exact moments ("at
 * 0:04 put 'STOP SCROLLING' with a bass drop, cut 0:12-0:15, zoom punch on 0:22"), read here without any AI and
 * handed to the planner as a list to carry out exactly. Times are the footage as filmed. null when there are none.
 */
export async function ordersFor(prompt: string): Promise<string | null> {
  const { parseOrders, orderLine, understood } = await import("./rushes/director/directives.js");
  const { orders } = parseOrders(prompt) as { orders: Record<string, unknown>[] };
  if (!orders.length) return null;
  const clear = orders.filter((o) => understood(o));
  const unclear = orders.filter((o) => !understood(o));
  const lines = [
    "The customer asked for these exact moments (times are the footage as filmed). Carry out every one at its time, exactly as written; keep a moment they ask for in the cut even if you would have cut it:",
    ...clear.map((o) => `- ${orderLine(o)}`),
  ];
  if (unclear.length) lines.push("These moments were not clear; do what the words most plainly ask at that time, and nothing else there:", ...unclear.map((o) => `- ${orderLine(o)}`));
  return lines.join("\n").slice(0, 2_000);
}
