import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadArabic } from "@remotion/google-fonts/NotoSansArabic";

/**
 * Fonts for the caption templates, loaded once per render (Remotion waits for them before the first
 * frame). Only the weights and subsets the templates use, so the download stays small.
 */
export const fonts = {
  inter: loadInter("normal", { weights: ["500", "600", "800"], subsets: ["latin", "latin-ext"] }).fontFamily,
  anton: loadAnton("normal", { weights: ["400"], subsets: ["latin", "latin-ext"] }).fontFamily,
  montserrat: loadMontserrat("normal", { weights: ["800"], subsets: ["latin", "latin-ext"] }).fontFamily,
  arabic: loadArabic("normal", { weights: ["500", "800"], subsets: ["arabic", "latin"] }).fontFamily,
};

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿ]/;
export const isArabic = (text: string, language: string | null) => language === "ar" || ARABIC.test(text);
