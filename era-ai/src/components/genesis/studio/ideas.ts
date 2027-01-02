import type { Timeline } from "./engine";
import { isArabic } from "./language.ts";

/** Changes worth suggesting for a film: nothing about zooms where the picture stands still, no captions to enlarge where there are none.
 *  "Add calm music" only while the engine says that it has approved music: else it would have to say no right under its own suggestion. */
const IDEAS: { needs?: string; without?: string; music?: true; en: string; ar: string }[] = [
  { needs: "captions", en: "Make the captions bigger", ar: "كبر الكابشن" },
  { without: "captions", en: "Add captions", ar: "ضيف كابشن" },
  { needs: "camera", en: "Use fewer zooms", ar: "قلل الزوم" },
  { without: "music", music: true, en: "Add calm music", ar: "ضيف مزيكا هادية" },
  { needs: "music", en: "Keep everything but remove the music", ar: "شيل الموسيقى وسيب كل حاجة زي ما هي" },
  { en: "Remove the background noise", ar: "شيل الدوشة اللي في الخلفية" },
  { en: "Make the first five seconds stronger", ar: "خلي أول خمس ثواني أقوى" },
  { en: "Give me another introduction", ar: "عايز مقدمة تانية" },
];

/** In the language the customer writes in: their request, or whether it is Arabic. Until the film's layers are known only what fits every film is suggested.
 *  ``musicToAdd``: ``ProjectView.music_to_add``. An engine that does not send it, or whose real sounds are switched off, has none. */
export function ideas(writes: string | boolean, layers: Timeline["layers"] | undefined, musicToAdd?: boolean): string[] {
  const has = (id: string) => layers?.some((l) => l.id === id && l.items.length > 0) ?? false;
  const arabic = typeof writes === "boolean" ? writes : isArabic(writes);
  return IDEAS.filter((x) => (!x.needs || has(x.needs)) && (!x.without || (layers !== undefined && !has(x.without))) && (!x.music || musicToAdd === true)).map((x) => (arabic ? x.ar : x.en));
}
