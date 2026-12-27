import type { RenderSpec, SceneMedia } from "../../../sandbox/render/src/types.ts";
import { parseEpochMediaRef } from "../epoch/media-ref.ts";

/** Asks Era's engine for a link to one of its cutaways; null when it can't. */
export type EpochMediaLink = (userId: string, timelineId: string, assetId: string) => Promise<{ url: string; kind: string; credit?: string | null } | null>;

/** The credit a render lists when the engine names none (older engines). */
export const STOCK_CREDIT_FALLBACK = "Stock footage (licensed)";

/**
 * The cutaways Era's engine chose (`epoch:<timeline>/<asset>`) as media the render downloads: each gets a short-lived
 * link from the engine. One it can't link is left out (never searched for under its odd name, never an empty card),
 * so a render still goes ahead without it.
 */
export async function attachEpochMedia(spec: RenderSpec, userId: string, link: EpochMediaLink | null): Promise<RenderSpec> {
  const refs = new Map<string, { timelineId: string; assetId: string }>();
  for (const s of spec.scenes) {
    const ref = !s.media && s.want ? parseEpochMediaRef(s.want.query) : null;
    if (ref) refs.set(s.want!.query, ref);
  }
  // The music track the engine cut the edit to, by the same name (never searched for under it).
  const musicRef = spec.music && !spec.music.url ? parseEpochMediaRef(spec.music.query) : null;
  if (musicRef) refs.set(spec.music!.query, musicRef);
  if (!refs.size) return spec;
  const found = new Map<string, SceneMedia>();
  await Promise.all(
    [...refs].map(async ([q, r]) => {
      const got = link ? await link(userId, r.timelineId, r.assetId).catch(() => null) : null;
      if (got?.url && got.url.startsWith("https://")) found.set(q, { kind: got.kind === "image" ? "photo" : "video", url: got.url, credit: got.credit?.trim().slice(0, 300) || STOCK_CREDIT_FALLBACK });
    }),
  );
  const track = musicRef ? found.get(spec.music!.query) : undefined;
  const { music, ...rest } = spec;
  return {
    ...rest,
    // A track it can't link is left out: the edit plays without music rather than with a stranger's.
    ...(music && musicRef ? (track ? { music: { ...music, url: track.url, credit: track.credit } } : {}) : music ? { music } : {}),
    scenes: spec.scenes.flatMap((s) => {
      if (!s.want || !refs.has(s.want.query) || s.media) return [s];
      const media = found.get(s.want.query);
      // A brand logo stays a logo (drawn on its brand colour), whatever file it is.
      return media ? [{ ...s, media: s.want.kind === "logo" ? { ...media, kind: "logo" as const } : media }] : [];
    }),
  };
}
