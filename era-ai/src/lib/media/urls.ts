/**
 * Browser-safe links to Era's same-origin media proxy (/api/media/*). Customers only ever see Era's own address:
 * the upstream host, vendor and model live server-side (lib/media/proxy.ts) and are never named in a response.
 * Safe to import from client components: no upstream host or vendor name in this file.
 */

export type MediaAspect = "9:16" | "16:9" | "4:5" | "1:1";

/** The image sizes Era asks for, by shape (the same as the render pipeline's generated images). */
export const IMAGE_DIMENSIONS: Record<MediaAspect, { width: number; height: number }> = {
  "9:16": { width: 768, height: 1344 },
  "16:9": { width: 1344, height: 768 },
  "4:5": { width: 896, height: 1120 },
  "1:1": { width: 1024, height: 1024 },
};

export const MAX_IMAGE_PROMPT = 1000;
export const MIN_IMAGE_SIDE = 64;
export const MAX_IMAGE_SIDE = 2048;

export function clampSide(n: number, fallback: number): number {
  return Number.isFinite(n) ? Math.min(MAX_IMAGE_SIDE, Math.max(MIN_IMAGE_SIDE, Math.round(n))) : fallback;
}

/** `/api/media/image?p=…&w=…&h=…`: an AI image of `prompt`, fetched by Era's server. */
export function mediaImagePath(prompt: string, size: MediaAspect | { width: number; height: number } = "1:1"): string {
  const dims = typeof size === "string" ? (IMAGE_DIMENSIONS[size] ?? IMAGE_DIMENSIONS["1:1"]) : size;
  const p = prompt.trim().slice(0, MAX_IMAGE_PROMPT);
  const w = clampSide(dims.width, 1024);
  const h = clampSide(dims.height, 1024);
  return `/api/media/image?${new URLSearchParams({ p, w: String(w), h: String(h) })}`;
}
