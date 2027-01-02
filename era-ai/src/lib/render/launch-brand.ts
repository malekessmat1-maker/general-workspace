import type { RenderSpec } from "../../../sandbox/render/src/types.ts";
import { logoAspect, logoInfo, MAX_LOGO_BYTES } from "../../../sandbox/render/src/brandLogo.mjs";

/**
 * A launch film in the creator's brand kit: their logo in the opening, the end card and (small) in a corner, and their
 * headline font on the name. Colours go in earlier, when Epoch plans the film (lib/epoch/planner.ts).
 *
 * Only Era puts a logo on a launch film: whatever logo a plan carries is dropped, and the kit's own logo goes in as a
 * short-lived signed address checked to be a real PNG, JPEG or WebP (the renderer checks the bytes again). With no
 * logo (or one that can't be read) the film draws the name's own mark, exactly as before.
 */

/** The fonts a launch film can write the name in, from the brand kit's headline font. */
const WORDMARK_FONT: Readonly<Record<string, "inter" | "anton" | "montserrat" | "archivo" | "serif">> = {
  Montserrat: "montserrat", Poppins: "montserrat", Outfit: "montserrat",
  Inter: "inter", Manrope: "inter", "DM Sans": "inter", "Space Grotesk": "inter",
  Oswald: "anton", Anton: "anton", "Bebas Neue": "anton",
  "Archivo Black": "archivo",
  "Playfair Display": "serif",
}; // prettier-ignore

export type LaunchBrandLogo = { url: string; aspect: number };
export type LaunchBrandKit = { fontFamily?: string | null; logo?: LaunchBrandLogo | null };

/** Films shorter than this, and logo stings, carry no corner logo (the logo is the whole film). */
const WATERMARK_MIN_SECONDS = 10;

/** The spec with the kit applied to its launch film; any other spec (an edit of footage) is returned as it is. */
export function applyLaunchBrand(spec: RenderSpec, kit: LaunchBrandKit | null): RenderSpec {
  if (!spec.launch) return spec;
  // Only the kit decides these: whatever the plan carried is dropped.
  const brand = { ...spec.launch.brand };
  for (const k of ["logo", "logoFile", "logoAspect", "watermark", "wordmarkFont"] as const) delete brand[k];
  const font = kit?.fontFamily ? WORDMARK_FONT[kit.fontFamily] : undefined;
  const logo = kit?.logo && /^https:\/\//.test(kit.logo.url) ? kit.logo : null;
  return {
    ...spec,
    launch: {
      ...spec.launch,
      brand: {
        ...brand,
        ...(font ? { wordmarkFont: font } : {}),
        ...(logo
          ? { logo: logo.url, logoAspect: Math.max(0.25, Math.min(8, logo.aspect || 1)), watermark: spec.launch.style !== "logo_sting" && spec.duration >= WATERMARK_MIN_SECONDS }
          : {}),
      },
    },
  };
}

/**
 * The brand kit's logo for a launch film: its bytes checked (a PNG, JPEG or WebP of at most 2 MB, never SVG) and a
 * signed address the renderer can fetch. Null when there is no logo or anything about it is wrong. Never throws.
 */
export async function readLaunchLogo(
  key: string | null | undefined,
  d: { read: (key: string) => Promise<Uint8Array | null>; signedUrl: (key: string, seconds: number) => Promise<string | null> },
): Promise<LaunchBrandLogo | null> {
  if (!key) return null;
  try {
    const bytes = await d.read(key);
    if (!bytes || bytes.byteLength > MAX_LOGO_BYTES) return null;
    const info = logoInfo(bytes);
    if (!info) return null;
    // Long enough for a queued render and a retry; the renderer downloads it once, before drawing.
    const url = await d.signedUrl(key, 3 * 3600);
    return url && /^https:\/\//.test(url) ? { url, aspect: logoAspect(info) } : null;
  } catch {
    return null;
  }
}
