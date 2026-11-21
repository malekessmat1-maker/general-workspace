import "server-only";
import { openStoredFile } from "@/lib/storage/read";
import type { RenderSpec } from "../../../sandbox/render/src/types";
import { inputFileName } from "./render-input-names";
import { BROLL_URL_PREFIX } from "@/lib/claude/broll";

/**
 * Media Era keeps in private storage, which the job can't read — AI images and AI clips on scenes, and a voiceover made
 * for the edit — go in with the spec (as files under `pathPrefix`, readable inside the job at `fileDir`) and the spec
 * points at them with file:// URLs. One that can't be read is dropped: the scene keeps its icon/card look, and a
 * voiceover falls back to its text.
 */
export async function withGeneratedImages(
  spec: RenderSpec, pathPrefix: string, fileDir: string,
): Promise<{ spec: RenderSpec; files: { path: string; content: Uint8Array }[] }> {
  const files = new Map<string, { path: string; content: Uint8Array; url: string } | null>();
  const load = async (key: string) => {
    if (files.has(key)) return;
    const name = inputFileName(key, files.size);
    const file = await openStoredFile(key).catch(() => null);
    const content = file ? new Uint8Array(await new Response(file.stream).arrayBuffer()) : null;
    files.set(key, content ? { path: `${pathPrefix}${name}`, content, url: `file://${fileDir}/${name}` } : null);
  };
  // The customer's own b-roll (era-media:broll/<n>) isn't sent along: the job downloads it with its token.
  const inline = (s: RenderSpec["scenes"][number]) => Boolean(s.media?.key) && !s.media!.url.startsWith(BROLL_URL_PREFIX);
  for (const s of spec.scenes) if (inline(s)) await load(s.media!.key!);
  if (spec.voiceover?.key) await load(spec.voiceover.key);
  if (!files.size) return { spec, files: [] };
  const scenes = spec.scenes.map((s) => {
    if (!inline(s)) return s;
    const f = files.get(s.media!.key!);
    return f ? { ...s, media: { ...s.media!, url: f.url } } : { ...s, media: undefined };
  });
  let voiceover = spec.voiceover;
  if (voiceover?.key) {
    const f = files.get(voiceover.key);
    const { key: _key, ...rest } = voiceover;
    void _key;
    voiceover = f ? { ...rest, url: f.url } : { ...rest, url: undefined };
  }
  return {
    spec: { ...spec, scenes, ...(voiceover ? { voiceover } : {}) },
    files: [...files.values()].filter((f) => f !== null).map(({ path, content }) => ({ path, content })),
  };
}
