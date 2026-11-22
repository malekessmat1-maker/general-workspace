import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadArchivoBlack } from "@remotion/google-fonts/ArchivoBlack";
import { loadFont as loadCormorant } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrains } from "@remotion/google-fonts/JetBrainsMono";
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
  // Launch films: a wide black display face, an editorial serif and a mono for HUD/terminal lines (all OFL).
  archivo: loadArchivoBlack("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily,
  serif: loadCormorant("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily,
  mono: loadJetBrains("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily,
};

export { isArabic } from "./captionStyle";
