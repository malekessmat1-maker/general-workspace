import { bareWord, KINETIC_STOP } from "./kinetic-words.ts";

/**
 * Turns a plan's captions into kinetic beats: phrases of two to six words, each drawn as placed, moving type by the
 * renderer (sandbox/render/src/kinetic.ts). Times stay in the plan's own clock, so the timeline editor shows and edits
 * a beat like any other caption.
 */
export const KINETIC_TEMPLATE = "kinetic";
const MAX_WORDS = 6;
const MAX_CHARS = 30;
/** A pause this long ends a phrase. */
const GAP = 0.4;

type Caption = { start: number; end: number; text: string; template?: string };

export function kineticBeats<C extends Caption>(captions: readonly C[]): C[] {
  const sorted = [...captions].sort((a, b) => a.start - b.start);
  // One entry per word, so a caption of any length can be cut into phrases.
  const words = sorted.flatMap((c) => {
    const parts = c.text.split(/\s+/).filter(Boolean);
    const total = parts.reduce((n, p) => n + p.length + 1, 0) || 1;
    let at = 0;
    return parts.map((text) => {
      const start = c.start + ((c.end - c.start) * at) / total;
      at += text.length + 1;
      return { text, start, end: c.start + ((c.end - c.start) * at) / total, from: c };
    });
  });
  const out: C[] = [];
  let run: typeof words = [];
  const flush = () => {
    if (!run.length) return;
    out.push({ ...run[0].from, start: run[0].start, end: run[run.length - 1].end, text: run.map((w) => w.text).join(" "), template: KINETIC_TEMPLATE });
    run = [];
  };
  words.forEach((w, i) => {
    const prev = run[run.length - 1];
    if (prev && (w.start - prev.end > GAP || run.length >= MAX_WORDS || run.reduce((n, q) => n + q.text.length + 1, 0) + w.text.length > MAX_CHARS)) flush();
    run.push(w);
    const strong = !KINETIC_STOP.has(bareWord(w.text).toLowerCase()) && bareWord(w.text).length >= 4;
    const next = words[i + 1];
    // A phrase ends at punctuation, or on a word that carries weight once there is enough to look at.
    if (/[.!?…؟]["'”’)]*$/u.test(w.text) || (/[,;:،]$/u.test(w.text) && run.length >= 2) || (strong && run.length >= 3 && next && !/^(of|and|or)$/i.test(bareWord(next.text)))) flush();
  });
  flush();
  // A lone leftover word joins the phrase before it when they run together and it fits.
  for (let i = out.length - 1; i > 0; i--) {
    const a = out[i - 1], b = out[i];
    if (!/\s/.test(b.text) && bareWord(b.text).length < 4 && b.start - a.end <= GAP && !/[.!?…؟]$/u.test(a.text) && a.text.split(" ").length < MAX_WORDS) {
      out.splice(i - 1, 2, { ...a, end: b.end, text: `${a.text} ${b.text}` });
    }
  }
  // Words stay up until the next phrase takes over, or for a moment into a pause.
  return out.map((c, i) => ({ ...c, end: Math.max(c.end, Math.min(c.end + 0.7, out[i + 1]?.start ?? c.end + 0.7)) }));
}

type Word = { text: string; start: number; end: number };

/**
 * Every spoken word the cut keeps, as one caption each, so nothing said goes unwritten (a planner leaves its captions
 * out under a title or a card, and kinetic type has neither). Null when the captions aren't the transcript's own words
 * (translated captions): those are kept as they are.
 */
function spoken<C extends Caption>(plan: { captions: C[]; clips?: { in: number; out: number }[] }, words: readonly Word[]): C[] | null {
  if (!words.length || !plan.clips?.length) return null;
  const norm = (t: string) => bareWord(t).toLowerCase();
  const said = new Set(words.map((w) => norm(w.text)));
  const shown = plan.captions.flatMap((c) => c.text.split(/\s+/)).map(norm).filter(Boolean);
  if (shown.filter((w) => said.has(w)).length < shown.length * 0.7) return null;
  const kept = words.filter((w) => { const mid = (w.start + w.end) / 2; return plan.clips!.some((k) => mid >= k.in && mid <= k.out); });
  const base = plan.captions[0];
  return kept.length ? kept.map((w) => ({ ...base, start: w.start, end: w.end, text: w.text })) : null;
}

/** The plan with its captions as kinetic beats in `accent`, and without the text pops that would fight them. */
export function withKineticType<P extends { captions: Caption[]; overlays: { type: string }[]; clips?: { in: number; out: number }[] }>(plan: P, accent?: string | null, words: readonly Word[] = []): P {
  if (!plan.captions.length) return plan;
  return {
    ...plan,
    captions: kineticBeats(spoken(plan, words) ?? plan.captions),
    overlays: plan.overlays.filter((o) => o.type.toLowerCase() !== "text"),
    ...(accent && /^#[0-9a-f]{6}$/i.test(accent) ? { captionAccent: accent.toUpperCase() } : {}),
  };
}

/** The customer's words ask for moving, animated type ("kinetic typography", "dynamic animated captions", "motion graphics text"). */
export function wantsKinetic(words: string): boolean {
  if (/\b(no|without|don'?t (want|use|add)|avoid|skip)\b[^.,;]{0,24}\b(kinetic|animated (captions?|text|words)|motion graphics?)\b/i.test(words)) return false;
  return /\bkinetic\b|\b(animated|dynamic|moving|flying)\b[^.;]{0,24}\b(captions?|subtitles?|text|type|typography|words|titles)\b|\b(text|words|captions?)\s+behind\s+(me|him|her|them|the\s+(speaker|person|subject))\b|\btypography\b[^.;]{0,20}\b(edit|animation|motion)\b/i.test(words);
}
