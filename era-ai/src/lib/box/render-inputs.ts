import "server-only";
import { openStoredFile } from "@/lib/storage/read";
import type { RenderSpec } from "../../../sandbox/render/src/types";

/**
 * AI images Era generated live in private storage, which the job can't read: they go in with the spec
 * (as files under `pathPrefix`, readable inside the job at `fileDir`) and the spec points at them with
 * file:// URLs. One that can't be read loses its media, and the scene keeps its icon/card look.
 */
export async function withGeneratedImages(
  spec: RenderSpec, pathPrefix: string, fileDir: string,
): Promise<{ spec: RenderSpec; files: { path: string; content: Uint8Array }[] }> {
  const files = new Map<string, { path: string; content: Uint8Array; url: string } | null>();
  for (const s of spec.scenes) {
    const key = s.media?.key;
    if (!key || files.has(key)) continue;
    const name = `generated-${files.size}.png`;
    const file = await openStoredFile(key).catch(() => null);
    const content = file ? new Uint8Array(await new Response(file.stream).arrayBuffer()) : null;
    files.set(key, content ? { path: `${pathPrefix}${name}`, content, url: `file://${fileDir}/${name}` } : null);
  }
  if (!files.size) return { spec, files: [] };
  const scenes = spec.scenes.map((s) => {
    if (!s.media?.key) return s;
    const f = files.get(s.media.key);
    return f ? { ...s, media: { ...s.media, url: f.url } } : { ...s, media: undefined };
  });
  return { spec: { ...spec, scenes }, files: [...files.values()].filter((f) => f !== null).map(({ path, content }) => ({ path, content })) };
}
