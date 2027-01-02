/** Ready-made voices for the voice-over in front of an edit, and the sentences that ask for one. */

export type Who = "woman" | "man";
export type Way = (typeof WAYS)[number]["id"];

/** What the engine tells about an edit's voice-over; `text` is empty when there is none, or one whose words are not known. */
export type VoiceOver = { seconds: number; text: string; who: Who | ""; way: Way | ""; arabic: boolean };

export const WHO = [
  { id: "woman", label: "A woman" },
  { id: "man", label: "A man" },
] as const;

export const WAYS = [
  { id: "natural", label: "Natural" },
  { id: "calm", label: "Calm" },
  { id: "friendly", label: "Friendly" },
  { id: "energetic", label: "Energetic" },
  { id: "emotional", label: "Emotional" },
  { id: "documentary", label: "Documentary" },
  { id: "premium", label: "Premium" },
  { id: "educational", label: "Educational" },
  { id: "serious", label: "Serious" },
] as const;

/** About half a minute of speech: more would be a film of its own in front of the edit. */
export const MOST_LETTERS = 400;

/** The same two sentences in every voice, so that voices are compared and not texts. */
export const sampleOf = (who: Who, way: Way) => `/voices/${who}-${way}.mp3`;

/** One line, and no curly quotation marks: those hold the whole text in the sentence that is sent. */
const tidy = (text: string) => text.replace(/[“”„«»]/g, '"').replace(/\s+/g, " ").trim();

export const isArabic = (text: string) => /\p{Script=Arabic}/u.test(text);

/** The change to ask for, as a sentence. Null when the edit already has exactly this voice-over, or nothing is to be said. */
export function voiceRequest(want: { text: string; who: Who; way: Way }, now: VoiceOver): string | null {
  const text = tidy(want.text);
  if (!/[\p{L}\p{N}]/u.test(text)) return null;
  if (now.text && tidy(now.text) === text)
    return now.who === want.who && now.way === want.way ? null : `Say the voice-over again, ${want.way}, by a ${want.who}`;
  return `Add ${/^[aeiou]/.test(want.way) ? "an" : "a"} ${want.way} voice-over by a ${want.who}: “${text}”`;
}

export const NO_VOICE = "Remove the voice-over";
