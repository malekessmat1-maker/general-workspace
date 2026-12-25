import { createHash } from "node:crypto";
import type { RenderScene, RenderSpec, SceneMedia } from "../../../sandbox/render/src/types.ts";
import { MAX_BROLL, brollLabel, brollUrl, isOwnBrollKey, type BrollItem } from "../claude/broll.ts";

/**
 * SERVER ONLY. Where the things one prompt makes are kept, which keys an edit may use, and how a render picks them up:
 *
 *   AI clips    results/<uid>/shots/<id>.mp4         (lib/premium/jobs.ts makes them)
 *   voiceovers  results/<uid>/voiceovers/<hash>.mp3  (/api/generate-voiceover with save: true)
 *
 * An edit names the clips as attachments and the voiceover as `voiceover`; the render puts each clip on the scene the
 * plan asked for it on (by name), or on its own cutaways, and lays the voiceover over the video.
 */

export function voiceoverKey(userId: string, voice: string, text: string, ext: "mp3" | "wav" = "mp3"): string {
  const id = createHash("sha256").update(`${voice}\n${text.trim()}`).digest("hex").slice(0, 32);
  return `results/${userId}/voiceovers/${id}.${ext}`;
}

const SAFE_KEY = /^[A-Za-z0-9._/-]+$/;
const clean = (key: string) => key.length <= 300 && !key.includes("..") && !key.includes("//") && SAFE_KEY.test(key);

export const isOwnClipKey = (key: string, userId: string) => clean(key) && key.startsWith(`results/${userId}/shots/`) && /\.mp4$/i.test(key);
export const isOwnVoiceoverKey = (key: string, userId: string) => clean(key) && key.startsWith(`results/${userId}/voiceovers/`) && /\.(mp3|wav)$/i.test(key);

/** Keys an edit's attachments may carry: the customer's own uploads, AI clips or generated images. Nothing else. */
export function isOwnAttachmentKey(key: string, userId: string): boolean {
  if (!clean(key)) return false;
  return key.startsWith(`uploads/${userId}/`) || isOwnClipKey(key, userId) || key.startsWith(`results/${userId}/generated/`);
}

export type StudioAttachment = { kind: string; key?: string; name: string };
export type StudioVoiceover = { key: string; text: string; voice?: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Whether a scene's media request names this clip ("AI clip 2 — …", or the clip's own words). */
function names(query: string, clipName: string, index: number): boolean {
  const q = norm(query);
  const n = norm(clipName);
  if (!q) return false;
  if (n.startsWith(q) || q.startsWith(n) || n.includes(q)) return true;
  return new RegExp(`\\bai clip ${index + 1}\\b`).test(q) || new RegExp(`\\bclip ${index + 1}\\b`).test(q);
}

const CLIP_SCENE_SECONDS = 3;

/**
 * The render spec with the customer's AI clips, their own b-roll and the voiceover in it. Clips go, in order of
 * preference, on the scenes whose media request names them ("AI clip 2", "B-roll 1"), then on cutaway scenes that
 * asked for video, then on new full-frame cutaways spread across the video. Keys that aren't the customer's own are
 * ignored. B-roll isn't read here: its scene points at `era-media:broll/<n>`, which the render's sandbox downloads
 * with its own token (and the chat's player from /api/claude/footage).
 */
export function applyStudioMedia(
  spec: RenderSpec,
  opts: { userId: string; attachments?: StudioAttachment[] | null; voiceover?: StudioVoiceover | null; broll?: BrollItem[] | null },
): RenderSpec {
  type Item = { name: string; index: number; media: SceneMedia; label: RegExp | null };
  const ai: Item[] = (opts.attachments ?? [])
    .filter((a) => a.kind === "video" && a.key && isOwnClipKey(a.key, opts.userId))
    .slice(0, 6)
    .map((c, i) => ({ name: c.name, index: i, media: { kind: "video", url: "", key: c.key!, credit: "AI video by Era" }, label: null }));
  const own: Item[] = (opts.broll ?? []).flatMap((b, n) =>
    isOwnBrollKey(b.key, opts.userId) && n < MAX_BROLL
      ? [{ name: `${brollLabel(n)} ${b.name ?? ""}`.trim(), index: n, media: { kind: "video" as const, url: brollUrl(n), key: b.key, credit: "Your footage" }, label: new RegExp(`\\bb ?roll ${n + 1}\\b`) }]
      : [],
  );
  const clips = [...ai, ...own];
  let scenes = spec.scenes.slice();
  const placed = new Set<number>();
  const matches = (query: string, c: Item) => (c.label ? c.label.test(norm(query)) : names(query, c.name, c.index));

  // 1. by name
  clips.forEach((c, i) => {
    const at = scenes.findIndex((s) => !s.media && s.want && s.want.kind !== "logo" && matches(s.want.query, c));
    if (at >= 0) {
      scenes[at] = { ...scenes[at], media: c.media, fullFrame: true };
      placed.add(i);
    }
  });
  // 2. cutaways that asked for video
  clips.forEach((c, i) => {
    if (placed.has(i)) return;
    const at = scenes.findIndex((s) => !s.media && s.want?.kind === "video");
    if (at >= 0) {
      scenes[at] = { ...scenes[at], media: c.media, fullFrame: true };
      placed.add(i);
    }
  });
  // 3. new cutaways, spread evenly and kept clear of the very start and end; together they cover at most about a
  //    third of the video, so the speaker stays the main picture.
  const left = clips.filter((_, i) => !placed.has(i));
  if (left.length && spec.duration > 0) {
    const len = Math.min(CLIP_SCENE_SECONDS, spec.duration / (left.length + 1), (spec.duration * 0.35) / left.length);
    const palette = spec.scenes[0]?.palette ?? { bg: "#0b0b0d", fg: "#ffffff", accent: "#ff5a1f" };
    const added: RenderScene[] = len >= 0.8
      ? left.map((c, i) => {
          const start = Math.max(0, Math.min(spec.duration - len, (spec.duration * (i + 1)) / (left.length + 1) - len / 2));
          return { start, end: start + len, type: "broll", keywords: [], icons: [], palette, transition: false, fullFrame: true, media: c.media, detail: c.name.slice(0, 200) };
        })
      : [];
    scenes = [...scenes, ...added].sort((x, y) => x.start - y.start);
  }

  const vo = opts.voiceover && isOwnVoiceoverKey(opts.voiceover.key, opts.userId) ? opts.voiceover : null;
  return {
    ...spec,
    scenes,
    ...(vo ? { voiceover: { text: vo.text.slice(0, 5_000), ...(vo.voice ? { voice: vo.voice } : {}), key: vo.key, url: "" } } : {}),
  };
}
