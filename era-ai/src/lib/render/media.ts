import type { RenderAspect, RenderSpec, SceneMedia, SceneMediaRequest } from "../../../sandbox/render/src/types.ts";
import { MAX_GENERATED, type ImageGenerator } from "./generate.ts";

/**
 * Finds real media for the scenes VIVI asked to cover: stock footage, photos and brand logos.
 *
 *   video  Pexels videos → Pixabay videos → falls back to a photo
 *   photo  Pexels photos → Pixabay photos → Openverse (commercial-use licences only, no key needed)
 *   logo   Simple Icons (3,000+ brand marks as SVG, no key needed), on the brand's own colour
 *
 * Background music (when the plan asks for a mood): a CC0 or CC BY track from Openverse (findMusic).
 *
 * A photo or video request that stock search leaves empty gets an AI image when a generator is given
 * (src/lib/render/generate.ts; at most MAX_GENERATED per render, in the order the scenes ask).
 *
 * Pexels and Pixabay are free for commercial use with no attribution required; they need free API keys
 * (PEXELS_API_KEY, PIXABAY_API_KEY). Without keys, logos and Openverse photos still work. Brand logos
 * are trademarks of their owners: Era shows them only when the customer's own words name the brand.
 *
 * Nothing here throws: a request that can't be filled leaves the scene without media, and the renderer
 * falls back to icons and kinetic type. Each distinct request is searched once per render, and the
 * whole search stops after `budgetMs` (30 s by default).
 */

export type MediaKeys = { pexels?: string; pixabay?: string };
/** `timeoutMs` bounds one request; `budgetMs` bounds the whole search (it runs while the customer waits for the render to start). */
export type MediaDeps = { keys: MediaKeys; fetch?: typeof fetch; timeoutMs?: number; budgetMs?: number; generate?: ImageGenerator };

export const SIMPLE_ICONS = "https://cdn.jsdelivr.net/npm/simple-icons@16.35.0";
/** Distinct requests searched per render; anything past this keeps its icon fallback. */
export const MAX_REQUESTS = 40;
const CONCURRENCY = 4;

type Orientation = "landscape" | "portrait" | "square";
const ORIENTATION: Record<RenderAspect, Orientation> = { "16:9": "landscape", "9:16": "portrait", "4:5": "portrait", "1:1": "square" };

type Ctx = { keys: MediaKeys; fetch: typeof fetch; timeoutMs: number; deadline: number; orientation: Orientation; shortSide: number };

async function getJson(ctx: Ctx, url: string, headers?: Record<string, string>): Promise<unknown> {
  const left = Math.min(ctx.timeoutMs, ctx.deadline - Date.now());
  if (left <= 0) return null;
  try {
    const res = await ctx.fetch(url, { headers, signal: AbortSignal.timeout(left) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const https = (u: unknown): u is string => typeof u === "string" && u.startsWith("https://");
const q = (s: string) => encodeURIComponent(s.trim());

// ── Logos ───────────────────────────────────────────────────────────────────

type IconEntry = { title: string; slug?: string; hex: string; aliases?: { aka?: string[] } };

/** Simple Icons' slug rule: lowercase, "+" → plus, "." → dot, "&" → and, accents and everything else dropped. */
export function iconSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/\./g, "dot")
    .replace(/&/g, "and")
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
}

let iconIndex: Promise<IconEntry[] | null> | null = null;
function icons(ctx: Ctx): Promise<IconEntry[] | null> {
  iconIndex ??= getJson(ctx, `${SIMPLE_ICONS}/data/simple-icons.json`).then((d) => (Array.isArray(d) ? (d as IconEntry[]) : null));
  return iconIndex.then((d) => {
    if (!d) iconIndex = null; // try again on the next render
    return d;
  });
}
/** For tests: forget the downloaded icon index. */
export function resetIconIndex() {
  iconIndex = null;
}

export function findIcon(index: IconEntry[], query: string): IconEntry | null {
  const want = iconSlug(query.replace(/\b(logo|icon|brand|wordmark)\b/gi, ""));
  if (!want) return null;
  return (
    index.find((e) => (e.slug ?? iconSlug(e.title)) === want) ??
    index.find((e) => iconSlug(e.title) === want) ??
    index.find((e) => e.aliases?.aka?.some((a) => iconSlug(a) === want)) ??
    null
  );
}

async function logo(ctx: Ctx, query: string): Promise<SceneMedia | undefined> {
  const index = await icons(ctx);
  const hit = index && findIcon(index, query);
  if (!hit) return undefined;
  const slug = hit.slug ?? iconSlug(hit.title);
  return { kind: "logo", url: `${SIMPLE_ICONS}/icons/${slug}.svg`, color: `#${hit.hex}`, credit: `${hit.title} logo via Simple Icons (CC0); trademark of its owner` };
}

// ── Footage ─────────────────────────────────────────────────────────────────

type PexelsVideo = { url?: string; user?: { name?: string }; video_files?: { link?: string; file_type?: string; width?: number; height?: number }[] };

/** The MP4 whose short side is closest to the output's, without going over 4K. */
export function pickVideoFile(files: NonNullable<PexelsVideo["video_files"]>, shortSide: number): string | undefined {
  const mp4 = files.filter((f) => f.file_type === "video/mp4" && https(f.link) && f.width && f.height && Math.min(f.width, f.height) <= 2160);
  mp4.sort((a, b) => Math.abs(Math.min(a.width!, a.height!) - shortSide) - Math.abs(Math.min(b.width!, b.height!) - shortSide));
  return mp4[0]?.link;
}

async function pexelsVideo(ctx: Ctx, query: string): Promise<SceneMedia | undefined> {
  if (!ctx.keys.pexels) return undefined;
  const d = (await getJson(ctx, `https://api.pexels.com/videos/search?query=${q(query)}&orientation=${ctx.orientation}&per_page=5`, { Authorization: ctx.keys.pexels })) as { videos?: PexelsVideo[] } | null;
  for (const v of d?.videos ?? []) {
    const link = pickVideoFile(v.video_files ?? [], ctx.shortSide);
    if (link) return { kind: "video", url: link, credit: `Video by ${v.user?.name ?? "a Pexels creator"} on Pexels (Pexels licence)` };
  }
  return undefined;
}

async function pixabayVideo(ctx: Ctx, query: string): Promise<SceneMedia | undefined> {
  if (!ctx.keys.pixabay) return undefined;
  const d = (await getJson(ctx, `https://pixabay.com/api/videos/?key=${q(ctx.keys.pixabay)}&q=${q(query)}&safesearch=true&per_page=5`)) as
    | { hits?: { user?: string; videos?: Record<string, { url?: string }> }[] }
    | null;
  for (const h of d?.hits ?? []) {
    const url = h.videos?.large?.url || h.videos?.medium?.url;
    if (https(url)) return { kind: "video", url, credit: `Video by ${h.user ?? "a Pixabay creator"} on Pixabay (Pixabay licence)` };
  }
  return undefined;
}

// ── Photos ──────────────────────────────────────────────────────────────────

async function pexelsPhoto(ctx: Ctx, query: string): Promise<SceneMedia | undefined> {
  if (!ctx.keys.pexels) return undefined;
  const d = (await getJson(ctx, `https://api.pexels.com/v1/search?query=${q(query)}&orientation=${ctx.orientation}&per_page=5`, { Authorization: ctx.keys.pexels })) as
    | { photos?: { photographer?: string; src?: { large2x?: string; original?: string } }[] }
    | null;
  for (const p of d?.photos ?? []) {
    const url = p.src?.large2x ?? p.src?.original;
    if (https(url)) return { kind: "photo", url, credit: `Photo by ${p.photographer ?? "a Pexels photographer"} on Pexels (Pexels licence)` };
  }
  return undefined;
}

async function pixabayPhoto(ctx: Ctx, query: string): Promise<SceneMedia | undefined> {
  if (!ctx.keys.pixabay) return undefined;
  const orientation = ctx.orientation === "portrait" ? "vertical" : ctx.orientation === "landscape" ? "horizontal" : "all";
  const d = (await getJson(ctx, `https://pixabay.com/api/?key=${q(ctx.keys.pixabay)}&q=${q(query)}&image_type=photo&orientation=${orientation}&safesearch=true&per_page=5`)) as
    | { hits?: { user?: string; largeImageURL?: string }[] }
    | null;
  for (const h of d?.hits ?? []) {
    if (https(h.largeImageURL)) return { kind: "photo", url: h.largeImageURL, credit: `Photo by ${h.user ?? "a Pixabay creator"} on Pixabay (Pixabay licence)` };
  }
  return undefined;
}

async function openverse(ctx: Ctx, query: string): Promise<SceneMedia | undefined> {
  const aspect = ctx.orientation === "landscape" ? "wide" : ctx.orientation === "portrait" ? "tall" : "square";
  const d = (await getJson(ctx, `https://api.openverse.org/v1/images/?q=${q(query)}&license_type=commercial&mature=false&aspect_ratio=${aspect}&page_size=5`)) as
    | { results?: { url?: string; title?: string; creator?: string; license?: string; license_version?: string; filetype?: string }[] }
    | null;
  for (const r of d?.results ?? []) {
    if (!https(r.url) || (r.filetype && !/^(jpe?g|png|webp)$/i.test(r.filetype))) continue;
    const lic = `${(r.license ?? "cc").toUpperCase()}${r.license_version ? ` ${r.license_version}` : ""}`;
    return { kind: "photo", url: r.url, credit: `"${r.title ?? "Untitled"}" by ${r.creator ?? "unknown"} (${lic}) via Openverse` };
  }
  return undefined;
}

// ── Music ───────────────────────────────────────────────────────────────────

type OpenverseAudio = { url?: string; title?: string; creator?: string; license?: string; license_version?: string; duration?: number | null; filetype?: string };

/**
 * A background track for `query` from Openverse (Jamendo, ccMixter, Free Music Archive): CC0 or CC BY only
 * (no share-alike, which would bind the whole video, and no no-derivatives, which forbids putting it under
 * one), at least 30 s: the best-ranked one as long as the video, else the longest. The renderer loops a shorter one.
 */
export async function findMusic(ctx: Ctx, query: string, seconds: number): Promise<{ url: string; credit: string } | undefined> {
  const d = (await getJson(ctx, `https://api.openverse.org/v1/audio/?q=${q(query)}&license=by,cc0&category=music&mature=false&page_size=10`)) as { results?: OpenverseAudio[] } | null;
  const usable = (d?.results ?? []).filter((r) => https(r.url) && (r.duration ?? 0) >= 30_000 && (!r.filetype || /^mp3|^ogg|^wav|^flac/i.test(r.filetype)));
  const pick = usable.find((r) => (r.duration ?? 0) >= seconds * 1000) ?? usable.reduce<OpenverseAudio | undefined>((a, r) => (!a || (r.duration ?? 0) > (a.duration ?? 0) ? r : a), undefined);
  if (!pick?.url) return undefined;
  const lic = pick.license === "cc0" ? "CC0" : `CC ${(pick.license ?? "by").toUpperCase()}${pick.license_version ? ` ${pick.license_version}` : ""}`;
  return { url: pick.url, credit: `Music: "${pick.title ?? "Untitled"}" by ${pick.creator ?? "unknown"} (${lic}) via Openverse` };
}

async function firstOf(...tries: (() => Promise<SceneMedia | undefined>)[]): Promise<SceneMedia | undefined> {
  for (const t of tries) {
    const m = await t();
    if (m) return m;
  }
  return undefined;
}

export function findMedia(ctx: Ctx, want: SceneMediaRequest): Promise<SceneMedia | undefined> {
  const photo = () => firstOf(() => pexelsPhoto(ctx, want.query), () => pixabayPhoto(ctx, want.query), () => openverse(ctx, want.query));
  if (want.kind === "logo") return logo(ctx, want.query);
  if (want.kind === "video") return firstOf(() => pexelsVideo(ctx, want.query), () => pixabayVideo(ctx, want.query), photo);
  return photo();
}

const requestKey = (w: SceneMediaRequest) => `${w.kind}:${w.query.trim().toLowerCase()}`;

/** The spec with `media` filled in on every scene whose request found something. */
export async function attachMedia(spec: RenderSpec, deps: MediaDeps): Promise<RenderSpec> {
  const ctx: Ctx = {
    keys: deps.keys,
    fetch: deps.fetch ?? globalThis.fetch,
    timeoutMs: deps.timeoutMs ?? 12_000,
    deadline: Date.now() + (deps.budgetMs ?? 30_000),
    orientation: ORIENTATION[spec.aspect],
    shortSide: Math.min(spec.width, spec.height),
  };
  const wanted = new Map<string, SceneMediaRequest>();
  // Scenes that already carry media (the customer's own AI clips) are left as they are.
  for (const s of spec.scenes) if (s.want && !s.media && wanted.size < MAX_REQUESTS) wanted.set(requestKey(s.want), s.want);
  // The music search runs alongside the scenes' searches, in the same time budget.
  const music = spec.music && !spec.music.url ? findMusic(ctx, spec.music.query, spec.duration).catch(() => undefined) : Promise.resolve(undefined);
  const withMusic = async (out: RenderSpec): Promise<RenderSpec> => {
    const m = await music;
    return m && out.music ? { ...out, music: { ...out.music, ...m } } : out;
  };
  if (!wanted.size) return withMusic(spec);

  const found = new Map<string, SceneMedia>();
  const queue = [...wanted.entries()];
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      for (let next = queue.shift(); next && Date.now() < ctx.deadline; next = queue.shift()) {
        const media = await findMedia(ctx, next[1]).catch(() => undefined);
        if (media) found.set(next[0], media);
      }
    }),
  );
  if (deps.generate) {
    const generate = deps.generate;
    const missing = [...wanted.entries()].filter(([k, w]) => !found.has(k) && w.kind !== "logo").slice(0, MAX_GENERATED);
    await Promise.all(missing.map(async ([k, w]) => {
      const media = await generate(w, spec.aspect).catch(() => undefined);
      if (media) found.set(k, media);
    }));
  }
  return withMusic({ ...spec, scenes: spec.scenes.map((s) => (s.want && !s.media && found.has(requestKey(s.want)) ? { ...s, media: found.get(requestKey(s.want)) } : s)) });
}
