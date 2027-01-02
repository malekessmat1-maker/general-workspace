/**
 * Era's voice library, as shown to customers (mirrors Epoch's gen/voicelib.py). Forty-four designed voices, none a clone
 * of anyone, and the delivery styles. Ids are what /api/generate-voiceover takes; older names still work there.
 */
export type LibraryVoice = { id: string; name: string; blurb: string; language: "en" | "ar"; style: string };

export const VOICE_LIBRARY: readonly LibraryVoice[] = [
  { id: "nova", name: "Nova", blurb: "warm creator narrator", language: "en", style: "narration" },
  { id: "atlas", name: "Atlas", blurb: "deep documentary", language: "en", style: "narration" },
  { id: "kai", name: "Kai", blurb: "high-energy YouTuber", language: "en", style: "excited" },
  { id: "luna", name: "Luna", blurb: "soft and soothing", language: "en", style: "calm" },
  { id: "orion", name: "Orion", blurb: "cinematic trailer, British", language: "en", style: "dramatic" },
  { id: "ivy", name: "Ivy", blurb: "crisp explainer, British", language: "en", style: "news" },
  { id: "milo", name: "Milo", blurb: "easygoing podcast host, Australian", language: "en", style: "conversational" },
  { id: "sage", name: "Sage", blurb: "calm nature documentary", language: "en", style: "calm" },
  { id: "blaze", name: "Blaze", blurb: "bold ad announcer", language: "en", style: "ad" },
  { id: "aria", name: "Aria", blurb: "bright lifestyle ads", language: "en", style: "ad" },
  { id: "reed", name: "Reed", blurb: "tech reviewer, steady", language: "en", style: "news" },
  { id: "ember", name: "Ember", blurb: "gripping storyteller", language: "en", style: "dramatic" },
  { id: "finn", name: "Finn", blurb: "charming, Irish", language: "en", style: "conversational" },
  { id: "zara", name: "Zara", blurb: "smooth luxury, British", language: "en", style: "calm" },
  { id: "rex", name: "Rex", blurb: "epic, gravelly", language: "en", style: "dramatic" },
  { id: "pixie", name: "Pixie", blurb: "playful cartoon", language: "en", style: "excited" },
  { id: "noor", name: "Noor", blurb: "warm Arabic narrator", language: "ar", style: "narration" },
  { id: "faris", name: "Faris", blurb: "deep Arabic documentary", language: "ar", style: "narration" },
  { id: "yasmin", name: "Yasmin", blurb: "lively Arabic creator", language: "ar", style: "excited" },
  { id: "omar", name: "Omar", blurb: "friendly Arabic ad read", language: "ar", style: "ad" },
  { id: "salma", name: "Salma", blurb: "warm Arabic narrator", language: "ar", style: "narration" },
  { id: "ruth", name: "Ruth", blurb: "wise older storyteller", language: "en", style: "calm" },
  { id: "claire", name: "Claire", blurb: "clear, trusted explainer", language: "en", style: "narration" },
  { id: "jade", name: "Jade", blurb: "lively teen creator", language: "en", style: "excited" },
  { id: "mia", name: "Mia", blurb: "chatty lifestyle creator", language: "en", style: "conversational" },
  { id: "dana", name: "Dana", blurb: "upbeat commercial reads", language: "en", style: "ad" },
  { id: "vera", name: "Vera", blurb: "smooth and low", language: "en", style: "calm" },
  { id: "hazel", name: "Hazel", blurb: "bright and airy", language: "en", style: "ad" },
  { id: "rose", name: "Rose", blurb: "soft, gentle narrator", language: "en", style: "narration" },
  { id: "poppy", name: "Poppy", blurb: "big expressive reactions", language: "en", style: "excited" },
  { id: "skye", name: "Skye", blurb: "friendly social explainer", language: "en", style: "conversational" },
  { id: "walter", name: "Walter", blurb: "grandfather storyteller", language: "en", style: "calm" },
  { id: "grant", name: "Grant", blurb: "steady documentary", language: "en", style: "narration" },
  { id: "leo", name: "Leo", blurb: "teen gaming creator", language: "en", style: "excited" },
  { id: "ethan", name: "Ethan", blurb: "easygoing vlog voice", language: "en", style: "conversational" },
  { id: "jack", name: "Jack", blurb: "friendly, Australian", language: "en", style: "conversational" },
  { id: "oliver", name: "Oliver", blurb: "deep and refined, British", language: "en", style: "narration" },
  { id: "logan", name: "Logan", blurb: "tutorials, Canadian", language: "en", style: "narration" },
  { id: "arjun", name: "Arjun", blurb: "tech explainer, Indian accent", language: "en", style: "news" },
  { id: "wei", name: "Wei", blurb: "calm, Chinese accent", language: "en", style: "narration" },
  { id: "kenji", name: "Kenji", blurb: "polite, Japanese accent", language: "en", style: "narration" },
  { id: "minho", name: "Minho", blurb: "friendly, Korean accent", language: "en", style: "conversational" },
  { id: "tiago", name: "Tiago", blurb: "warm, Portuguese accent", language: "en", style: "conversational" },
  { id: "dmitri", name: "Dmitri", blurb: "serious, Russian accent", language: "en", style: "dramatic" },
];

export const VOICE_STYLES = [
  { id: "", label: "Voice's own style" },
  { id: "narration", label: "Narration" },
  { id: "conversational", label: "Conversational" },
  { id: "excited", label: "Excited" },
  { id: "ad", label: "Ad read" },
  { id: "calm", label: "Calm" },
  { id: "whisper", label: "Soft / whisper" },
  { id: "dramatic", label: "Dramatic" },
  { id: "news", label: "News" },
] as const;

export const voiceLabel = (v: LibraryVoice) => `${v.name} · ${v.blurb}${v.language === "ar" ? " (Arabic)" : ""}`;
