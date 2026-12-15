/**
 * Lighting for 3D animated scenes: real-world light (360° HDR photographs) that lights the characters and shows
 * softly behind them. Every one is CC0 (public domain) from Poly Haven, fetched and put on Era's media host by
 * `node scripts/fetch-hdri-pack.mjs --upload`, and served from /packs/hdri/ (next.config.ts sends /packs there).
 * Customers see only the names below. "studio" is the built-in set lighting and needs no file.
 */
export type HdriLook = {
  id: string;
  /** What the customer sees. */
  label: string;
  /** The Poly Haven asset this is made from (CC0). */
  source: string;
  /** How strongly it lights the characters (three's environmentIntensity). */
  intensity: number;
};

export const HDRI_LOOKS: readonly HdriLook[] = [
  { id: "soft-studio", label: "Soft studio", source: "studio_small_09", intensity: 1 },
  { id: "warm-studio", label: "Warm studio", source: "brown_photostudio_02", intensity: 1 },
  { id: "sunset", label: "Sunset street", source: "venice_sunset", intensity: 0.9 },
  { id: "warehouse", label: "Warehouse", source: "empty_warehouse_01", intensity: 1.1 },
  { id: "open-sky", label: "Open sky", source: "kloofendal_48d_partly_cloudy_puresky", intensity: 0.8 },
  { id: "plaza", label: "Evening plaza", source: "royal_esplanade", intensity: 0.9 },
];

/** "studio": the built-in lights, no download. */
export const BUILT_IN_LIGHT = "studio";

export const hdriLook = (id: string | null | undefined): HdriLook | null => HDRI_LOOKS.find((l) => l.id === id) ?? null;

/** Where the light's file is served from (same origin; on the live site it redirects to the media host). */
export const hdriUrl = (l: HdriLook) => `/packs/hdri/${l.id}.hdr`;
