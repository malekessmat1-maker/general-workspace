import type { Style, StyleKind } from "./engine";

/** A day, in the language of the page, with the digits the rest of the page has. */
export const day = (seconds: number, tongue: "en" | "ar") => new Date(seconds * 1000).toLocaleDateString(tongue === "ar" ? "ar-EG-u-nu-latn" : undefined);

/** What a style can be for. */
export const STYLE_KINDS: readonly { id: StyleKind; label: string }[] = [
  { id: "", label: "Everything" }, { id: "personal", label: "My personal brand" }, { id: "business", label: "Business" }, { id: "podcast", label: "A podcast" },
  { id: "youtube", label: "YouTube" }, { id: "social", label: "Social media" }, { id: "ads", label: "Ads" }, { id: "client", label: "A client" }, { id: "custom", label: "Something else" },
];

const ABOUT: Partial<Record<StyleKind, string>> = { personal: "personal videos", business: "business", ads: "ads" };

/** When an edit starts from this style. */
export function usedWhen(s: Style): string {
  if (!s.enabled) return "Switched off: edits do not use it";
  if (s.every_film) return "Counts in every edit";
  if (s.for_new_films) return "New edits start from this style";
  const about = ABOUT[s.context];
  return about ? `Used when your words are about ${about}, or when you choose it` : "Used when you choose it or name it in your request";
}

export const isArabic = (text: string) => /[\u0600-\u06ff]/.test(text);
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** One of its exact looks, in the language the style is named in. */
export const tell = (s: Style, t: NonNullable<Style["tells"]>[number]) => capital(isArabic(s.name) ? t.says_ar : t.says);

/** What a style does, a few words each, the clearest first: the look of the film it was kept from, then what the test found. */
export function says(s: Style): string[] {
  const found = s.lines.filter((l) => l.says && l.says !== "No strong preference" && !(s.tells?.length && l.from === "edit"));
  return [...(s.tells ?? []).map((t) => tell(s, t)), ...found.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).map((l) => capital(l.says!))];
}

/** Those words as one sentence for a small place, joined in the language they are in. */
export function inShort(s: Style, inWords: (key: string) => string = (x) => x, most = 4): string {
  const all = says(s).map(inWords);
  const rest = all.length - most;
  const arabic = isArabic(all[0] ?? "");
  const comma = arabic ? "، " : ", ";
  const words = all.slice(0, most).map((t, i) => (i ? t.charAt(0).toLowerCase() + t.slice(1) : t)).join(comma);
  return words + (rest > 0 ? (arabic ? ` و${rest} كمان` : ` and ${rest} more`) : "") + (words ? "." : "");
}
