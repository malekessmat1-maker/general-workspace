import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadArchivoBlack } from "@remotion/google-fonts/ArchivoBlack";
import { loadFont as loadCormorant } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrains } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadArabic } from "@remotion/google-fonts/NotoSansArabic";
import { loadFont as loadJP } from "@remotion/google-fonts/NotoSansJP";
import { loadFont as loadKR } from "@remotion/google-fonts/NotoSansKR";
import { loadFont as loadSC } from "@remotion/google-fonts/NotoSansSC";

/**
 * Fonts for the caption templates, loaded once per render (Remotion waits for them before the first
 * frame). Only the weights and subsets the templates use, so the download stays small.
 */
export const fonts = {
  inter: loadInter("normal", { weights: ["500", "600", "800"], subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"] }).fontFamily,
  anton: loadAnton("normal", { weights: ["400"], subsets: ["latin", "latin-ext"] }).fontFamily,
  montserrat: loadMontserrat("normal", { weights: ["800"], subsets: ["latin", "latin-ext", "cyrillic"] }).fontFamily,
  arabic: loadArabic("normal", { weights: ["500", "800"], subsets: ["arabic", "latin"] }).fontFamily,
  // Launch films: a wide black display face, an editorial serif and a mono for HUD/terminal lines (all OFL).
  archivo: loadArchivoBlack("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily,
  serif: loadCormorant("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily,
  mono: loadJetBrains("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily,
};

export { isArabic } from "./captionStyle";

type Family = keyof typeof fonts;
const BASE: Record<Family, string> = { ...fonts };
let applied = "";

/**
 * The script a render's words are in, read from its text: Japanese (kana), Korean (Hangul), Chinese (Han without
 * kana), Arabic or Cyrillic. Every template draws with Latin display faces, so a render in one of these scripts needs
 * the matching Noto fallback (useScriptFonts) or its letters come out as empty boxes.
 */
export function scriptLang(text: string, declared?: string | null): string | undefined {
  if (/[\u3040-\u30ff]/.test(text)) return "ja";
  if (/[\uac00-\ud7af\u1100-\u11ff]/.test(text)) return "ko";
  if (/[\u4e00-\u9fff]/.test(text)) return declared === "ja" ? "ja" : "zh";
  if (/[\u0600-\u06ff]/.test(text)) return "ar";
  if (/[\u0400-\u04ff]/.test(text)) return "ru";
  return declared && ["ja", "ko", "zh", "ar", "ru"].includes(declared) ? declared : undefined;
}

/**
 * A launch film in another script: every family falls back, glyph by glyph, to a Noto face that has it (the display
 * faces are Latin only, and the render image has no system fonts for Arabic or CJK). Japanese, Korean and Chinese
 * faces are large, so they load only for a film in that language. Cyrillic is in Inter and Montserrat already.
 */
export function useScriptFonts(lang: string | undefined) {
  const key = lang ?? "";
  if (applied === key) return;
  const extra =
    key === "ar" ? fonts.arabic
    : key === "ja" ? loadJP("normal", { weights: ["500", "800"], subsets: ["japanese", "latin"] }).fontFamily
    : key === "ko" ? loadKR("normal", { weights: ["500", "800"], subsets: ["korean", "latin"] }).fontFamily
    : key === "zh" ? loadSC("normal", { weights: ["500", "800"], subsets: ["chinese-simplified", "latin"] }).fontFamily
    : key === "ru" ? BASE.inter
    : "";
  for (const f of Object.keys(BASE) as Family[]) {
    if (f === "arabic") continue;
    fonts[f] = extra && extra !== BASE[f] ? `${BASE[f]}, ${extra}` : BASE[f];
  }
  applied = key;
}
