import { isArabic } from "./language.ts";

/** Who made the music of a film, when its licence asks for a name: ``line`` goes into the post, ``en`` and ``ar`` say so. */
export type Credit = { line: string; en: string; ar: string };

/** What to show, in the language the customer wrote last. Null while nobody has to be named, or when the editor says nothing about it. */
export function creditFor(credit: Partial<Credit> | null | undefined, wrote: string[]): { line: string; says: string; copy: string; copied: string; byHand: string; arabic: boolean } | null {
  const line = credit?.line?.trim();
  if (!line) return null;
  const arabic = isArabic(wrote.findLast((w) => w.trim()) ?? "");
  const says = (arabic ? credit?.ar : credit?.en)?.trim();
  return arabic
    ? { line, says: says || "انسخ السطر ده وحطه مع الفيديو لما تنشره.", copy: "انسخ", copied: "اتنسخ", byHand: "النص متحدد: انسخه بنفسك", arabic }
    : { line, says: says || "Copy this line into your post when you publish the film.", copy: "Copy", copied: "Copied", byHand: "The text is selected: copy it yourself", arabic };
}
