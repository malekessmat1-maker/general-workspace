/**
 * SERVER ONLY. Era's same-origin media proxy (/api/media/*): the browser asks Era, Era's server fetches the media
 * from an allowlisted upstream and streams the bytes back, so no vendor host, vendor name or model name ever reaches
 * a customer (EPOCH-9 P0-6).
 *
 * Not an open proxy: callers never pass a URL. The route takes only a prompt and a size, and this file builds the one
 * upstream URL from them; every hop (redirects included) must be https on an allowlisted host; the answer must be an
 * image, at most MAX_MEDIA_BYTES, within MEDIA_TIMEOUT_MS. Upstream errors are never echoed.
 */
import { clampSide, MAX_IMAGE_PROMPT, mediaImagePath } from "./urls.ts";

/** The only hosts the image proxy fetches from. */
export const IMAGE_UPSTREAM_HOSTS: readonly string[] = ["image.pollinations.ai"];
export const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
export const MEDIA_TIMEOUT_MS = 25_000;
const MAX_REDIRECTS = 3;

/** The upstream URL for an AI image (server side only; never sent to a browser). */
export function upstreamImageUrl(prompt: string, width: number, height: number): string {
  return `https://${IMAGE_UPSTREAM_HOSTS[0]}/p/${encodeURIComponent(prompt.trim())}?width=${width}&height=${height}&nologo=true`;
}

export type ImageQuery = { prompt: string; width: number; height: number };

/** The proxy's query (`p`, `w`, `h`), or null when it isn't a valid one. */
export function parseImageQuery(params: URLSearchParams): ImageQuery | null {
  const prompt = (params.get("p") ?? "").replace(/[\u0000-\u001f]/g, " ").trim();
  if (!prompt || prompt.length > MAX_IMAGE_PROMPT) return null;
  const w = Number(params.get("w") ?? "1024");
  const h = Number(params.get("h") ?? "1024");
  if (!Number.isInteger(w) || !Number.isInteger(h)) return null;
  if (clampSide(w, -1) !== w || clampSide(h, -1) !== h) return null;
  return { prompt, width: w, height: h };
}

export function hostAllowed(url: string, hosts: readonly string[]): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password && (u.port === "" || u.port === "443") && hosts.includes(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export type MediaFetchResult = { ok: true; bytes: Uint8Array; contentType: string } | { ok: false; status: number };

/**
 * Fetches `url` (which must be on `hosts`), following at most MAX_REDIRECTS redirects that stay on `hosts`, and reads
 * at most `maxBytes` of a body whose type matches `accept`. Never throws.
 */
export async function fetchMedia(
  url: string,
  opts: { hosts: readonly string[]; accept: RegExp; maxBytes?: number; timeoutMs?: number; fetch?: typeof fetch },
): Promise<MediaFetchResult> {
  const doFetch = opts.fetch ?? globalThis.fetch;
  const maxBytes = opts.maxBytes ?? MAX_MEDIA_BYTES;
  const signal = AbortSignal.timeout(opts.timeoutMs ?? MEDIA_TIMEOUT_MS);
  let current = url;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!hostAllowed(current, opts.hosts)) return { ok: false, status: 502 };
      const res = await doFetch(current, { redirect: "manual", signal, headers: { Accept: "image/*" } });
      if (res.status >= 300 && res.status < 400) {
        const next = res.headers.get("location");
        await res.body?.cancel().catch(() => undefined);
        if (!next) return { ok: false, status: 502 };
        current = new URL(next, current).toString();
        continue;
      }
      if (!res.ok) {
        await res.body?.cancel().catch(() => undefined);
        return { ok: false, status: 502 };
      }
      const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!opts.accept.test(contentType)) {
        await res.body?.cancel().catch(() => undefined);
        return { ok: false, status: 502 };
      }
      const declared = Number(res.headers.get("content-length") ?? "");
      if (Number.isFinite(declared) && declared > maxBytes) {
        await res.body?.cancel().catch(() => undefined);
        return { ok: false, status: 502 };
      }
      if (!res.body) return { ok: false, status: 502 };
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return { ok: false, status: 502 };
        }
        chunks.push(value);
      }
      const bytes = new Uint8Array(total);
      let at = 0;
      for (const c of chunks) {
        bytes.set(c, at);
        at += c.byteLength;
      }
      return { ok: true, bytes, contentType };
    }
    return { ok: false, status: 502 };
  } catch (e) {
    const name = (e as Error)?.name;
    return { ok: false, status: name === "TimeoutError" || name === "AbortError" ? 504 : 502 };
  }
}

/** The image proxy's answer for a request URL: the image, or a short error with no upstream detail. */
export async function proxyImage(reqUrl: string, doFetch?: typeof fetch): Promise<Response> {
  const q = parseImageQuery(new URL(reqUrl).searchParams);
  if (!q) return Response.json({ error: "Invalid image request." }, { status: 400 });
  const r = await fetchMedia(upstreamImageUrl(q.prompt, q.width, q.height), { hosts: IMAGE_UPSTREAM_HOSTS, accept: /^image\/(png|jpeg|webp|gif|avif)$/, fetch: doFetch });
  if (!r.ok) return Response.json({ error: "The image couldn't be made right now." }, { status: r.status });
  return new Response(r.bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": r.contentType,
      "Content-Length": String(r.bytes.byteLength),
      // the same prompt and size give the same picture: let the browser keep it (private: it's behind sign-in)
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}

/**
 * An upstream AI-image URL as the browser should see it (the proxy path); any other URL is returned unchanged. For
 * plans made before the proxy existed, and for the render pipeline's media, which its renderer fetches directly.
 */
export function browserMediaUrl(url: string): string {
  if (!hostAllowed(url, IMAGE_UPSTREAM_HOSTS)) return url;
  try {
    const u = new URL(url);
    const m = /^\/p\/(.+)$/.exec(u.pathname);
    if (!m) return url;
    const prompt = decodeURIComponent(m[1]);
    const w = clampSide(Number(u.searchParams.get("width") ?? "1024"), 1024);
    const h = clampSide(Number(u.searchParams.get("height") ?? "1024"), 1024);
    return mediaImagePath(prompt, { width: w, height: h });
  } catch {
    return url;
  }
}

/** Vendor and model names an older plan's media credit may carry. */
const VENDOR_CREDIT = /pollinations|flux|cloudflare|workers ai|stable diffusion|sdxl|midjourney|dall-?e|openai|replicate|fal\.ai/i;

/** A media credit as a customer may see it: an AI image's vendor or model name becomes "AI-generated image". */
export function customerCredit<T extends string | undefined>(credit: T): T | string {
  return credit && VENDOR_CREDIT.test(credit) ? "AI-generated image" : credit;
}
