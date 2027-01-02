/**
 * Which language a voiceover script is written in, so it goes to the speech engine that reads that language best.
 * Scripts with their own writing system are decided by script; Latin-script languages by their most common words
 * and letters. Unsure means English (the engine's default), so a misread is never worse than before.
 */

export const VOICEOVER_LANGUAGES = [
  { id: "en", label: "English" },
  { id: "ar", label: "Arabic" },
  { id: "es", label: "Spanish" },
  { id: "fr", label: "French" },
  { id: "de", label: "German" },
  { id: "it", label: "Italian" },
  { id: "pt", label: "Portuguese" },
  { id: "ru", label: "Russian" },
  { id: "ja", label: "Japanese" },
  { id: "ko", label: "Korean" },
  { id: "zh", label: "Chinese" },
] as const;

export type VoiceoverLanguage = (typeof VOICEOVER_LANGUAGES)[number]["id"];

const WORDS: Record<"en" | "es" | "fr" | "de" | "it" | "pt", string[]> = {
  en: ["the", "and", "is", "you", "your", "this", "that", "with", "for", "it", "to", "of", "are", "what", "how"],
  es: ["el", "la", "los", "las", "es", "y", "que", "de", "para", "con", "una", "por", "tu", "como", "más", "está", "pero"],
  fr: ["le", "la", "les", "est", "et", "que", "de", "pour", "avec", "une", "des", "vous", "votre", "pas", "c'est", "dans", "sur"],
  de: ["der", "die", "das", "und", "ist", "nicht", "mit", "für", "ein", "eine", "du", "dein", "wie", "auf", "sie", "zu"],
  it: ["il", "la", "che", "di", "per", "con", "una", "sono", "è", "non", "gli", "come", "del", "della", "tuo", "anche"],
  pt: ["o", "a", "os", "as", "que", "de", "para", "com", "uma", "não", "é", "você", "seu", "como", "mais", "está"],
};
const LETTERS: Record<"es" | "fr" | "de" | "it" | "pt", RegExp> = {
  es: /[ñ¿¡]/gi,
  fr: /[çœèêëàâîïûù]/gi,
  de: /[ßäöü]/gi,
  it: /[ìòàù](?=\s|$|[.,!?])/gi,
  pt: /[ãõç]/gi,
};

export function detectLanguage(text: string): VoiceoverLanguage {
  const t = text.slice(0, 2000);
  if (/[؀-ۿ]/.test(t)) return "ar";
  if (/[぀-ヿ]/.test(t)) return "ja";
  if (/[가-힯]/.test(t)) return "ko";
  if (/[一-鿿]/.test(t)) return "zh";
  if (/[Ѐ-ӿ]/.test(t)) return "ru";
  const words = t.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  if (words.length === 0) return "en";
  const score: Record<string, number> = {};
  for (const [lang, list] of Object.entries(WORDS)) {
    const set = new Set(list);
    score[lang] = words.filter((w) => set.has(w)).length / words.length;
  }
  for (const [lang, re] of Object.entries(LETTERS)) {
    score[lang] = (score[lang] ?? 0) + Math.min(0.3, ((t.match(re) ?? []).length / words.length) * 2);
  }
  const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
  return best && best[0] !== "en" && best[1] >= 0.12 && best[1] > (score.en ?? 0) ? (best[0] as VoiceoverLanguage) : "en";
}

/** Whether a chat prompt is about to ask for a voiceover (so the speech worker can start warming now). */
export function mentionsVoiceover(prompt: string): boolean {
  return /\b(voice ?-?over|vo\b|narrat|voice it|read (it|this) (out|aloud)|dub(bing|bed)?\b|clone my voice|in my voice)/i.test(prompt);
}

const lastWarm = new Map<string, number>();

/** Fire-and-forget: ask Era to start a speech worker for ``language``, at most once a minute per language. */
export function warmVoiceWorker(language: string = "en"): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (now - (lastWarm.get(language) ?? 0) < 60_000) return;
  lastWarm.set(language, now);
  void fetch("/api/voice/warm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language }) }).catch(() => {});
}
