/**
 * Heavy site videos (public/media/**\/*.mp4|webm, about 100 MB) can be served from a separate host, e.g. a public
 * Cloudflare R2 bucket with free egress. Set NEXT_PUBLIC_MEDIA_BASE=https://media.example.com at build time and every
 * video URL below points there directly, so the browser streams it from R2 instead of this deployment.
 * Unset (the default), everything is served from public/ as before. Images stay on the site, because some of them are
 * drawn into canvases/WebGL textures, which a cross-origin host would taint.
 * next.config.ts also redirects /media/*.mp4|webm to the same host, for any URL that does not go through this helper.
 */
const RAW = (process.env.NEXT_PUBLIC_MEDIA_BASE ?? "").trim().replace(/\/+$/, "");
export const MEDIA_BASE = /^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(RAW) ? RAW : "";

const VIDEO = /^\/media\/.+\.(?:mp4|webm)$/i;

/** Returns the URL a site video should load from: unchanged without NEXT_PUBLIC_MEDIA_BASE, otherwise on the media host. */
export function mediaUrl(src: string): string {
  return MEDIA_BASE && VIDEO.test(src) ? `${MEDIA_BASE}${src}` : src;
}
