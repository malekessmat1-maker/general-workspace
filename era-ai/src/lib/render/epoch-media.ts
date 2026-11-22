import type { RenderSpec, SceneMedia } from "../../../sandbox/render/src/types.ts";
import { parseEpochMediaRef } from "../epoch/media-ref.ts";

/** Asks Era's engine for a link to one of its cutaways; null when it can't. */
export type EpochMediaLink = (userId: string, timelineId: string, assetId: string) => Promise<{ url: string; kind: string } | null>;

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
  if (!refs.size) return spec;
  const found = new Map<string, SceneMedia>();
  await Promise.all(
    [...refs].map(async ([q, r]) => {
      const got = link ? await link(userId, r.timelineId, r.assetId).catch(() => null) : null;
      if (got?.url && got.url.startsWith("https://")) found.set(q, { kind: got.kind === "image" ? "photo" : "video", url: got.url, credit: "Stock footage (licensed)" });
    }),
  );
  return {
    ...spec,
    scenes: spec.scenes.flatMap((s) => {
      if (!s.want || !refs.has(s.want.query) || s.media) return [s];
      const media = found.get(s.want.query);
      return media ? [{ ...s, media }] : [];
    }),
  };
}
