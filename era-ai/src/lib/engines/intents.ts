/**
 * Rushes 6.0's eight transcript intents (Hook, Statistic, Story, List, Comparison, Emotional peak, Punchline,
 * CTA / loop) over Era's planner input. The timed transcript the planner reads is split into sentences, each is
 * classified, and the planner gets a short list of the beats worth treating and what Rushes' treatment table does
 * with them (a stat graphic, a punch-in, a breath before a punchline, an end card). Pure; the same transcript
 * always gives the same notes. Off until the owner switches it on (lib/engines/flags.ts "intents").
 */
import * as rushesIntent from "./rushes/edit/intent.js";

export type Intent = "hook" | "statistic" | "story" | "list" | "comparison" | "emotional_peak" | "punchline" | "cta_loop";
type Word = [number, number, string];
type Treatment = { camera?: string; graphic?: string | null; sfx?: string | null; breath?: number[]; broll?: boolean; music?: string; exit?: string; banner?: boolean };

const classifyIntent = rushesIntent.classifyIntent as unknown as (
  text: string, o: { index: number; count: number; start: number; total: number; prev: string },
) => { intent: Intent; scores: Record<Intent, number> };
const sentencesOf = rushesIntent.sentencesOf as unknown as (words: Word[]) => { text: string; start: number; end: number }[];
const treatmentFor = rushesIntent.treatmentFor as unknown as (intent: Intent, footage?: string) => Treatment;
export const INTENT_LABELS = rushesIntent.INTENT_LABELS as Record<Intent, string>;

// Rushes reads English. Arabic (Egyptian and MSA) cues, so an Arabic talk gets the same beats.
const AR: [Intent, RegExp][] = [
  ["statistic", /[0-9٠-٩]+\s*(%|٪|في المية|بالمية|مليون|مليار|ألف|الف|جنيه|دولار|ضعف)/],
  ["list", /(أولا|اولا|أول حاجة|اول حاجة|ثانيا|تانيا|تاني حاجة|ثالثا|تالت|الخطوة|خطوات|نصايح|نصائح|أسباب|اسباب)/],
  ["comparison", /(مقارنة|بدل ما|بدلا من|أحسن من|احسن من|أسوأ من|اسوأ من|قبل وبعد|عكس|الفرق بين)/],
  ["punchline", /(عشان كده|علشان كده|ولهذا|السر|والنتيجة|المفاجأة|المفاجاة|يعني ببساطة)/],
  ["cta_loop", /(تابع|تابعني|اشترك|لايك|علق|اكتب في الكومنت|الرابط|اللينك|شارك|احفظ|جرب)/],
  ["emotional_peak", /(عمري ما|اتغيرت|عيطت|بكيت|خفت|لوحدي|فخور|ممتن|أصعب|اصعب|أخيرا|اخيرا)/],
];
const ARABIC = /[؀-ۿ]/;

/** The intent of one sentence, with Rushes' rules and the Arabic cues on top. */
export function intentOf(text: string, o: { index: number; count: number; start: number; total: number; prev: string }): Intent {
  const base = classifyIntent(text, o);
  if (!ARABIC.test(text)) return base.intent;
  const scores = { ...base.scores };
  for (const [k, rx] of AR) if (rx.test(text)) scores[k] += 3;
  let best: Intent = base.intent, top = -1;
  for (const k of Object.keys(INTENT_LABELS) as Intent[]) if (scores[k] > top) { top = scores[k]; best = k; }
  return best;
}

/**
 * The words of the planner's transcript text (lib/claude/transcript.ts transcriptText): lines like
 * "[0.00–4.60] This@0.00 is@0.52 …". A word ends where the next starts (or its segment ends). A segment without
 * word times is one run spread evenly over its span.
 */
export function wordsOfTranscript(text: string): Word[] {
  const out: Word[] = [];
  for (const line of text.split("\n")) {
    const m = /^\[(\d+(?:\.\d+)?)[–-](\d+(?:\.\d+)?)\]\s+(.*)$/.exec(line.trim());
    if (!m) continue;
    const s0 = Number(m[1]), s1 = Number(m[2]);
    const toks = m[3].split(/\s+/).filter(Boolean);
    const timed = toks.map((tok) => /^(.*)@(\d+(?:\.\d+)?)$/.exec(tok));
    if (timed.every(Boolean)) {
      timed.forEach((t, i) => out.push([Number(t![2]), i + 1 < timed.length ? Number(timed[i + 1]![2]) : s1, t![1]]));
    } else {
      const step = toks.length ? (s1 - s0) / toks.length : 0;
      toks.forEach((tok, i) => out.push([s0 + i * step, s0 + (i + 1) * step, tok]));
    }
  }
  return out;
}

export type Beat = { intent: Intent; start: number; end: number; text: string; treatment: Treatment };

/** Every sentence of the transcript with its intent and treatment (talking-head footage). */
export function beatsOf(words: Word[]): Beat[] {
  const sentences = sentencesOf(words);
  const total = words.length ? words[words.length - 1][1] : 0;
  return sentences.map((s, index) => {
    const intent = intentOf(s.text, { index, count: sentences.length, start: s.start, total, prev: index ? sentences[index - 1].text : "" });
    return { intent, start: s.start, end: s.end, text: s.text, treatment: treatmentFor(intent, "talking_head") };
  });
}

const WHAT: Record<Intent, string> = {
  hook: "open hard: punch-in cut, a title, a landing hit",
  statistic: "show the number as a stat graphic, a punch-in, a ding",
  story: "hold the shot; b-roll may carry it",
  list: "a list graphic that builds item by item, a click per item",
  comparison: "a side-by-side comparison graphic, a whoosh",
  emotional_peak: "slow push in, let the music swell, no graphics",
  punchline: "leave 0.2–0.5 s of silence before it, then a punch-in cut and an impact",
  cta_loop: "an end card; end abruptly so it loops",
};

const t = (n: number) => n.toFixed(2);

/**
 * The beats worth treating, as lines for the planner (at most `max`; stories are left out, they need nothing).
 * Null when nothing stands out.
 */
export function intentNotes(transcript: string | undefined, max = 10): string | null {
  if (!transcript) return null;
  const beats = beatsOf(wordsOfTranscript(transcript)).filter((b) => b.intent !== "story").slice(0, max);
  if (!beats.length) return null;
  const quote = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s);
  return [
    "Beats in the speech (follow these unless the brief says otherwise; times are source seconds):",
    ...beats.map((b) => `- ${t(b.start)}–${t(b.end)} ${INTENT_LABELS[b.intent]} "${quote(b.text)}": ${WHAT[b.intent]}`),
  ].join("\n");
}
