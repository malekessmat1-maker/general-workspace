import type { Timeline } from "./engine";
import { isArabic } from "./language.ts";

/** Changes worth suggesting for a film: nothing about zooms where the picture stands still, no captions to enlarge where there are none.
 *  "Add calm music" is left out until there is music to add: the engine would have to say no right under its own suggestion. */
const IDEAS: { needs?: string; without?: string; en: string; ar: string }[] = [
  { needs: "captions", en: "Make the captions bigger", ar: "كبر الكابشن" },
  { without: "captions", en: "Add captions", ar: "ضيف كابشن" },
  { needs: "camera", en: "Use fewer zooms", ar: "قلل الزوم" },
  { needs: "music", en: "Keep everything but remove the music", ar: "شيل الموسيقى وسيب كل حاجة زي ما هي" },
  { en: "Remove the background noise", ar: "شيل الدوشة اللي في الخلفية" },
  { en: "Make the first five seconds stronger", ar: "خلي أول خمس ثواني أقوى" },
  { en: "Give me another introduction", ar: "عايز مقدمة تانية" },
];

/** In the language the customer wrote in. Until the film's layers are known only what fits every film is suggested. */
export function ideas(request: string, layers: Timeline["layers"] | undefined): string[] {
  const has = (id: string) => layers?.some((l) => l.id === id && l.items.length > 0) ?? false;
  const arabic = isArabic(request);
  return IDEAS.filter((x) => (!x.needs || has(x.needs)) && (!x.without || (layers !== undefined && !has(x.without)))).map((x) => (arabic ? x.ar : x.en));
}
