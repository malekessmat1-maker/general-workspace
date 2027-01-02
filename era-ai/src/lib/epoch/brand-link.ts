import { BRAND_FONTS, DEFAULT_BRAND_KIT, LOGO_TYPES, MAX_LOGO_BYTES, type BrandKit } from "./editing.ts";

/**
 * A brand kit read from a link the creator pastes (their website, YouTube channel or TikTok): the logo, the colours
 * and the fonts, so the first edit already looks like them. Only public pages, read once, with a short timeout and a
 * size cap; nothing behind a login, nothing kept but the kit the creator then saves.
 *
 * Website: the page's theme colour, its most used brand colours (inline and first stylesheet), the Google Fonts it
 * loads or the font-family it declares (mapped to the faces Era's renderer has), and its icon / touch icon / social
 * image as the logo. YouTube: the channel's avatar and banner colours through the YouTube Data API when Era has a key,
 * else the page's own tags. TikTok: the profile's or video's public tags (oEmbed for a video link).
 */

export type BrandSuggestion = {
  kit: BrandKit;
  /** The logo image, when one was found (PNG, JPEG or WebP, at most 2 MB): saved as the kit's logo by the route. */
  logo: { bytes: Uint8Array; type: string } | null;
  name: string | null;
  source: "website" | "youtube" | "tiktok";
  found: { colors: string[]; fonts: string[]; logo: boolean };
};

export class BrandLinkError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
const PAGE_BYTES = 1_500_000;
const CSS_BYTES = 400_000;
const TIMEOUT_MS = 8_000;
const UA = "EraBrandKit/1.0 (+https://era.eraai.workers.dev)";

/** A public http(s) URL on a normal host: no IP literals, no local names, default ports only (no server-side reach in). */
export function publicUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    throw new BrandLinkError(400, "That doesn't look like a link.");
  }
  const host = u.hostname.toLowerCase();
  if (!/^https?:$/.test(u.protocol) || (u.port && u.port !== "80" && u.port !== "443") || u.username || u.password) {
    throw new BrandLinkError(400, "Use a normal https link.");
  }
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":") || /(^|\.)(localhost|local|internal|lan|home|corp)$/.test(host)) {
    throw new BrandLinkError(400, "Use the link to a public page.");
  }
  u.hash = "";
  return u;
}

async function readCapped(res: Response, cap: number): Promise<Uint8Array> {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > cap) {
      await reader.cancel().catch(() => undefined);
      break;
    }
    parts.push(value);
  }
  const out = new Uint8Array(Math.min(n, cap));
  let o = 0;
  for (const p of parts) {
    out.set(p.subarray(0, Math.min(p.byteLength, out.byteLength - o)), o);
    o += p.byteLength;
    if (o >= out.byteLength) break;
  }
  return out;
}

async function get(fetcher: Fetcher, url: string, cap: number, accept = "text/html,*/*"): Promise<{ body: Uint8Array; type: string; url: string } | null> {
  const safe = publicUrl(url);
  try {
    const res = await fetcher(safe.toString(), { headers: { "User-Agent": UA, Accept: accept }, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    publicUrl(res.url || safe.toString()); // a redirect may not lead somewhere private either
    return { body: await readCapped(res, cap), type: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(), url: res.url || safe.toString() };
  } catch (e) {
    if (e instanceof BrandLinkError) return null;
    return null;
  }
}

const text = (b: Uint8Array) => new TextDecoder("utf-8", { fatal: false }).decode(b);

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[2] ?? m[3] ?? m[4] ?? "").trim() : null;
}

function metaContent(html: string, keys: string[]): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const k = (attr(tag, "property") ?? attr(tag, "name") ?? "").toLowerCase();
    if (keys.includes(k)) {
      const v = attr(tag, "content");
      if (v) return decodeEntities(v);
    }
  }
  return null;
}

function decodeEntities(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** Icon candidates, best first: the touch icon (big, square, PNG), then PNG/ICO icons by size, then the social image. */
function iconCandidates(html: string, base: string): string[] {
  const links = (html.match(/<link\b[^>]*>/gi) ?? []).map((t) => ({ rel: (attr(t, "rel") ?? "").toLowerCase(), href: attr(t, "href"), sizes: attr(t, "sizes") ?? "", type: (attr(t, "type") ?? "").toLowerCase() }));
  const size = (s: string) => Math.max(0, ...s.split(/\s+/).map((x) => Number(x.split("x")[0]) || 0));
  const abs = (h: string) => {
    try {
      return new URL(decodeEntities(h), base).toString();
    } catch {
      return null;
    }
  };
  const touch = links.filter((l) => l.rel.includes("apple-touch-icon") && l.href).sort((a, b) => size(b.sizes) - size(a.sizes));
  const icons = links.filter((l) => /\bicon\b/.test(l.rel) && !l.rel.includes("apple") && l.href && !l.type.includes("svg") && !/\.svg(\?|$)/i.test(l.href)).sort((a, b) => size(b.sizes) - size(a.sizes));
  const og = metaContent(html, ["og:image", "twitter:image"]);
  return [...touch.map((l) => l.href!), ...icons.map((l) => l.href!), ...(og ? [og] : [])].map(abs).filter((x): x is string => !!x).slice(0, 5);
}

// ── colours ──────────────────────────────────────────────────────────────

function rgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}
function normHex(c: string): string | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map((x) => x + x).join("") : m[1];
  return `#${h.toUpperCase()}`;
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function saturation(hex: string): number {
  const [r, g, b] = rgb(hex);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  return mx === 0 ? 0 : (mx - mn) / mx;
}
function distance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

/** Brand colours in CSS/HTML text, most used first: hex and rgb(), without greys, near-whites and near-blacks. */
export function brandColors(css: string): string[] {
  const counts = new Map<string, number>();
  const add = (h: string | null, w = 1) => {
    if (!h) return;
    if (saturation(h) < 0.25 || luminance(h) > 0.92 || luminance(h) < 0.012) return;
    counts.set(h, (counts.get(h) ?? 0) + w);
  };
  for (const m of css.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) add(normHex(m[0]));
  for (const m of css.matchAll(/rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/gi)) add(toHex(+m[1], +m[2], +m[3]));
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const out: string[] = [];
  for (const h of sorted) if (out.every((o) => distance(o, h) > 60)) out.push(h);
  return out.slice(0, 6);
}

/** The faces a page uses (Google Fonts it loads, then font-family declarations), as named. */
export function pageFonts(html: string, css: string): string[] {
  const names: string[] = [];
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s>]+)/gi)) {
    for (const fam of decodeEntities(m[1]).matchAll(/family=([^&:;]+)/g)) names.push(decodeURIComponent(fam[1].replace(/\+/g, " ")));
  }
  for (const m of `${html}\n${css}`.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
    const first = m[1].split(",")[0].replace(/["']/g, "").trim();
    if (first && !/^(var\(|inherit|initial|sans-serif|serif|monospace|system-ui|-apple-system|ui-)/i.test(first)) names.push(first);
  }
  return [...new Set(names)].slice(0, 6);
}

/** A face Era's renderer has, for a font the page uses: the same face, else the closest kind. */
export function mapFont(name: string | undefined, fallback: (typeof BRAND_FONTS)[number]): (typeof BRAND_FONTS)[number] {
  if (!name) return fallback;
  const exact = BRAND_FONTS.find((f) => f.toLowerCase() === name.toLowerCase());
  if (exact) return exact;
  const n = name.toLowerCase();
  if (/serif|garamond|playfair|lora|merriweather|georgia|times|didot|bodoni|cormorant|libre baskerville/.test(n) && !/sans/.test(n)) return "Playfair Display";
  if (/bebas|league gothic|anton|impact|oswald|condensed|compressed/.test(n)) return /bebas/.test(n) ? "Bebas Neue" : /anton|impact/.test(n) ? "Anton" : "Oswald";
  if (/mono|code|space/.test(n)) return "Space Grotesk";
  if (/poppins|circular|gilroy|avenir|futura|sofia|nunito|quicksand|rounded/.test(n)) return "Poppins";
  if (/manrope|sora|plus jakarta|general sans|satoshi|urbanist/.test(n)) return "Manrope";
  if (/outfit|lexend|clash|cabinet/.test(n)) return "Outfit";
  if (/dm sans|work sans|karla|rubik|figtree/.test(n)) return "DM Sans";
  if (/montserrat|gotham|proxima|raleway|josefin/.test(n)) return "Montserrat";
  if (/archivo|black|heavy|extra ?bold/.test(n)) return "Archivo Black";
  return "Inter";
}

/** The kit from what was found: the strongest colour leads, the next is secondary, a third (or the lead's partner) accents. */
export function kitFrom(colors: string[], fonts: string[]): BrandKit {
  const d = DEFAULT_BRAND_KIT;
  const primary = colors[0] ?? d.primary;
  const secondary = colors[1] ?? (luminance(primary) > 0.4 ? "#111111" : d.secondary);
  const accent = colors[2] ?? colors[1] ?? d.accent;
  const heading = mapFont(fonts[0], d.fontFamily);
  const body = mapFont(fonts[1] ?? fonts[0], d.bodyFont);
  return { ...d, primary, secondary, accent, fontFamily: heading, bodyFont: body === "Bebas Neue" || body === "Anton" ? "Inter" : body, logoKey: null };
}

function sniffImage(b: Uint8Array): string | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && text(b.subarray(0, 4)) === "RIFF" && text(b.subarray(8, 12)) === "WEBP") return "image/webp";
  return null;
}

async function firstLogo(fetcher: Fetcher, urls: string[]): Promise<{ bytes: Uint8Array; type: string } | null> {
  for (const u of urls) {
    const r = await get(fetcher, u, MAX_LOGO_BYTES + 1, "image/png,image/webp,image/jpeg,image/*");
    if (!r || r.body.byteLength > MAX_LOGO_BYTES || r.body.byteLength < 200) continue;
    const type = sniffImage(r.body);
    if (type && LOGO_TYPES[type]) return { bytes: r.body, type };
  }
  return null;
}

async function website(fetcher: Fetcher, u: URL, source: BrandSuggestion["source"] = "website"): Promise<BrandSuggestion> {
  const page = await get(fetcher, u.toString(), PAGE_BYTES);
  if (!page) throw new BrandLinkError(422, "That page couldn't be read. Check the link, or set your colours by hand.");
  const html = text(page.body);
  let css = (html.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) ?? []).join("\n") + (html.match(/style\s*=\s*"[^"]*"/gi) ?? []).join("\n");
  const sheet = (html.match(/<link\b[^>]*>/gi) ?? []).find((t) => /stylesheet/i.test(attr(t, "rel") ?? "") && attr(t, "href") && !/fonts\.googleapis/.test(attr(t, "href")!));
  if (sheet) {
    try {
      const href = new URL(decodeEntities(attr(sheet, "href")!), page.url);
      const s = await get(fetcher, href.toString(), CSS_BYTES, "text/css,*/*");
      if (s) css += `\n${text(s.body)}`;
    } catch {
      /* no stylesheet: inline colours only */
    }
  }
  const theme = normHex(metaContent(html, ["theme-color", "msapplication-tilecolor"]) ?? "");
  const colors = brandColors(css);
  if (theme && saturation(theme) >= 0.25 && !colors.some((c) => distance(c, theme) < 60)) colors.unshift(theme);
  else if (theme && colors.includes(theme)) colors.splice(0, 0, ...colors.splice(colors.indexOf(theme), 1));
  const fonts = pageFonts(html, css);
  const logo = await firstLogo(fetcher, iconCandidates(html, page.url));
  const name = metaContent(html, ["og:site_name", "application-name", "og:title"]) ?? (/<title[^>]*>([^<]{1,80})/i.exec(html)?.[1]?.trim() || null);
  return { kit: kitFrom(colors, fonts), logo, name: name ? decodeEntities(name).slice(0, 80) : null, source, found: { colors, fonts, logo: !!logo } };
}

/** The channel's avatar and banner through the YouTube Data API (public data, needs a key), or null. */
async function youtubeApi(fetcher: Fetcher, u: URL, key: string): Promise<BrandSuggestion | null> {
  const handle = /^\/@([\w.-]{1,100})/.exec(u.pathname)?.[1];
  const channel = /^\/channel\/(UC[\w-]{20,})/.exec(u.pathname)?.[1];
  if (!handle && !channel) return null;
  const q = new URLSearchParams({ part: "snippet,brandingSettings", key, ...(channel ? { id: channel } : { forHandle: `@${handle}` }) });
  try {
    const res = await fetcher(`https://www.googleapis.com/youtube/v3/channels?${q}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: { snippet?: { title?: string; thumbnails?: Record<string, { url?: string }> } }[] };
    const item = data.items?.[0];
    if (!item?.snippet) return null;
    const thumbs = item.snippet.thumbnails ?? {};
    const avatar = thumbs.high?.url ?? thumbs.medium?.url ?? thumbs.default?.url;
    const logo = avatar ? await firstLogo(fetcher, [avatar]) : null;
    const colors = logo ? await dominantColors(logo) : [];
    return { kit: kitFrom(colors, []), logo, name: item.snippet.title?.slice(0, 80) ?? null, source: "youtube", found: { colors, fonts: [], logo: !!logo } };
  } catch {
    return null;
  }
}

/**
 * The avatar's strongest colours, read from the image itself when the runtime can decode it (createImageBitmap +
 * OffscreenCanvas, in browsers and Workers with it); otherwise none, and the kit keeps Era's colours.
 */
async function dominantColors(img: { bytes: Uint8Array; type: string }): Promise<string[]> {
  const g = globalThis as unknown as { createImageBitmap?: (b: Blob) => Promise<ImageBitmap>; OffscreenCanvas?: new (w: number, h: number) => OffscreenCanvas };
  if (!g.createImageBitmap || !g.OffscreenCanvas) return [];
  try {
    const bmp = await g.createImageBitmap(new Blob([img.bytes as BlobPart], { type: img.type }));
    const c = new g.OffscreenCanvas(48, 48);
    const ctx = c.getContext("2d");
    if (!ctx) return [];
    ctx.drawImage(bmp, 0, 0, 48, 48);
    const d = ctx.getImageData(0, 0, 48, 48).data;
    let css = "";
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) css += ` ${toHex(Math.round(d[i] / 24) * 24, Math.round(d[i + 1] / 24) * 24, Math.round(d[i + 2] / 24) * 24)}`;
    return brandColors(css);
  } catch {
    return [];
  }
}

/** Reads a brand kit from a pasted link. `youtubeKey`: a YouTube Data API key (public data only), when Era has one. */
export async function brandFromLink(raw: string, opts: { fetcher?: Fetcher; youtubeKey?: string } = {}): Promise<BrandSuggestion> {
  const fetcher = opts.fetcher ?? fetch;
  const u = publicUrl(raw);
  const host = u.hostname.replace(/^(www|m)\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    if (opts.youtubeKey) {
      const viaApi = await youtubeApi(fetcher, u, opts.youtubeKey);
      if (viaApi) return viaApi;
    }
    return website(fetcher, u, "youtube");
  }
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    if (/\/video\/\d+/.test(u.pathname)) {
      try {
        const res = await fetcher(`https://www.tiktok.com/oembed?url=${encodeURIComponent(u.toString())}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (res.ok) {
          const o = (await res.json()) as { author_name?: string; author_url?: string };
          if (o.author_url) return { ...(await website(fetcher, publicUrl(o.author_url), "tiktok")), name: o.author_name?.slice(0, 80) ?? null };
        }
      } catch {
        /* fall through to the page itself */
      }
    }
    return website(fetcher, u, "tiktok");
  }
  return website(fetcher, u);
}
