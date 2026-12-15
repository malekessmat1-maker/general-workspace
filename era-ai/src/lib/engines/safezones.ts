/**
 * Rushes 6.0 safe zones for Era's renders (flag "safezones"): the measured margins of each platform's own buttons
 * and text (TikTok, Reels, Shorts, organic and paid; 16:9 title safe), scaled with the frame, with the 9:16 caption
 * floor (nothing lower than y 1520 of 1920 organic, 1248 for ads), mirrored left to right for Arabic and other
 * right-to-left languages (their apps put the action column on the left). Answers RenderSpec["safe"] fractions,
 * never tighter than Era's own platform insets.
 */
import { safeFor } from "./rushes/engine/safezones.js";

export type SafeFractions = { top: number; bottom: number; left: number; right: number };
type Aspect = "9:16" | "16:9" | "1:1" | "4:5";

const RTL = /^(ar|fa|he|ur|ps|ckb|yi|dv)\b/i;
export const isRtl = (language: string | null | undefined) => RTL.test(language ?? "");

/** The Rushes profile a brief points at: the platform it names, and the ad version when it is an ad. */
export function zoneFor(aspect: Aspect, prompt?: string | null): string {
  if (aspect === "16:9") return "title_safe_16x9";
  if (aspect !== "9:16") return "";
  const p = prompt ?? "";
  const ad = /\b(ads?|advert\w*|paid|sponsored|promo(tion)?)\b/i.test(p) || /إعلان|اعلان|ممول/.test(p);
  if (/\b(reels?|instagram)\b/i.test(p)) return ad ? "reels_ad" : "reels_organic";
  if (/\b(youtube\s+shorts?|shorts)\b/i.test(p)) return ad ? "shorts_ad" : "shorts_organic";
  if (/\btik\s?tok\b/i.test(p)) return ad ? "tiktok_ad" : "tiktok_organic";
  return ad ? "universal_paid_9x16" : "universal_organic_9x16";
}

const r4 = (v: number) => Math.round(v * 10000) / 10000;

/** The safe fractions for a render: the Rushes profile, mirrored for RTL, and at least `floor` on every side. */
export function safeZoneFractions(o: { aspect: Aspect; width: number; height: number; prompt?: string | null; language?: string | null; floor?: SafeFractions }): SafeFractions {
  const m = safeFor({ width: o.width, height: o.height, safeZone: zoneFor(o.aspect, o.prompt), rtl: isRtl(o.language) }) as SafeFractions;
  const f = o.floor ?? { top: 0, bottom: 0, left: 0, right: 0 };
  let floor = f;
  // Era's own insets are measured for left-to-right apps: mirror them too.
  if (isRtl(o.language)) floor = { ...f, left: f.right, right: f.left };
  return {
    top: r4(Math.max(floor.top, m.top / o.height)),
    bottom: r4(Math.max(floor.bottom, m.bottom / o.height)),
    left: r4(Math.max(floor.left, m.left / o.width)),
    right: r4(Math.max(floor.right, m.right / o.width)),
  };
}
