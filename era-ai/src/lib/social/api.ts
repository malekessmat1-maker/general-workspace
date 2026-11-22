import type { Creds, Fetch } from "./oauth.ts";
import type { Platform } from "./platforms.ts";

/**
 * Reading a connected account's videos and posting finished edits, through each platform's official API only.
 * `fetch` is injectable so tests run against mock APIs. No server-only imports.
 */

export type ChannelVideo = {
  id: string;
  title: string;
  thumbnail: string | null;
  duration: number | null;
  publishedAt: string | null;
  link: string | null;
  /** A direct file URL from the platform (Instagram only), so Era can import the video itself. */
  fileUrl: string | null;
  kind: "video" | "short" | "vod" | "reel";
};

const auth = (access: string) => ({ Authorization: `Bearer ${access}` });

async function ok(res: Response, what: string): Promise<Record<string, unknown>> {
  const text = await res.text();
  let b: Record<string, unknown> = {};
  try {
    b = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    /* not JSON */
  }
  const tiktokErr = (b.error as { code?: string; message?: string } | undefined)?.code;
  if (!res.ok || (tiktokErr && tiktokErr !== "ok") || (b.error && typeof b.error === "object" && !tiktokErr)) {
    const e = b.error as { message?: string } | string | undefined;
    throw new Error(`${what} failed (${res.status}): ${String(typeof e === "object" ? e?.message : e ?? res.statusText).slice(0, 200)}`);
  }
  return b;
}

/** ISO 8601 duration (PT1H2M3S) to seconds. */
export function isoSeconds(d: string | undefined): number | null {
  const m = d ? /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d) : null;
  return m ? (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0) : null;
}
/** Twitch's "1h2m3s" to seconds. */
export function twitchSeconds(d: string | undefined): number | null {
  const m = d ? /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(d) : null;
  return m ? (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + +(m[3] ?? 0) : null;
}

/** The account's recent videos (newest first, up to 25). */
export async function listVideos(p: Platform, creds: Creds, access: string, accountId: string, f: Fetch = fetch): Promise<ChannelVideo[]> {
  if (p === "youtube") {
    const uploads = accountId.startsWith("UC") ? `UU${accountId.slice(2)}` : accountId;
    const items = await ok(await f(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=25&playlistId=${encodeURIComponent(uploads)}`, { headers: auth(access) }), "YouTube uploads");
    const ids = ((items.items as { contentDetails?: { videoId?: string } }[] | undefined) ?? []).map((i) => i.contentDetails?.videoId).filter(Boolean) as string[];
    if (!ids.length) return [];
    const vids = await ok(await f(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${ids.join(",")}`, { headers: auth(access) }), "YouTube videos");
    return ((vids.items as { id: string; snippet?: { title?: string; publishedAt?: string; thumbnails?: { medium?: { url?: string } } }; contentDetails?: { duration?: string } }[] | undefined) ?? []).map((v) => {
      const duration = isoSeconds(v.contentDetails?.duration);
      return {
        id: v.id, title: v.snippet?.title ?? "Untitled", thumbnail: v.snippet?.thumbnails?.medium?.url ?? null, duration, publishedAt: v.snippet?.publishedAt ?? null,
        link: `https://www.youtube.com/watch?v=${v.id}`, fileUrl: null, kind: duration !== null && duration <= 180 ? "short" : "video",
      };
    });
  }
  if (p === "tiktok") {
    const b = await ok(
      await f("https://open.tiktokapis.com/v2/video/list/?fields=id,title,cover_image_url,duration,share_url,create_time", { method: "POST", headers: { ...auth(access), "Content-Type": "application/json" }, body: JSON.stringify({ max_count: 20 }) }),
      "TikTok videos",
    );
    const list = ((b.data as { videos?: { id: string; title?: string; cover_image_url?: string; duration?: number; share_url?: string; create_time?: number }[] } | undefined)?.videos) ?? [];
    return list.map((v) => ({
      id: v.id, title: v.title || "TikTok video", thumbnail: v.cover_image_url ?? null, duration: v.duration ?? null,
      publishedAt: v.create_time ? new Date(v.create_time * 1000).toISOString() : null, link: v.share_url ?? null, fileUrl: null, kind: "short",
    }));
  }
  if (p === "twitch") {
    const b = await ok(await f(`https://api.twitch.tv/helix/videos?user_id=${encodeURIComponent(accountId)}&type=archive&first=25`, { headers: { ...auth(access), "Client-Id": creds.id } }), "Twitch videos");
    return ((b.data as { id: string; title?: string; thumbnail_url?: string; duration?: string; created_at?: string; url?: string }[] | undefined) ?? []).map((v) => ({
      id: v.id, title: v.title || "Past broadcast", thumbnail: v.thumbnail_url ? v.thumbnail_url.replace("%{width}", "320").replace("%{height}", "180") : null,
      duration: twitchSeconds(v.duration), publishedAt: v.created_at ?? null, link: v.url ?? null, fileUrl: null, kind: "vod",
    }));
  }
  const b = await ok(
    await f(`https://graph.instagram.com/me/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp&limit=25&access_token=${encodeURIComponent(access)}`),
    "Instagram media",
  );
  return ((b.data as { id: string; caption?: string; media_type?: string; media_product_type?: string; media_url?: string; thumbnail_url?: string; permalink?: string; timestamp?: string }[] | undefined) ?? [])
    .filter((m) => m.media_type === "VIDEO")
    .map((m) => ({
      id: m.id, title: (m.caption ?? "").split("\n")[0].slice(0, 100) || "Reel", thumbnail: m.thumbnail_url ?? null, duration: null, publishedAt: m.timestamp ?? null,
      link: m.permalink ?? null, fileUrl: m.media_url ?? null, kind: m.media_product_type === "REELS" ? "reel" : "video",
    }));
}

/** A stored file to post: its size, and a way to read it whole or by byte range. */
export type Source = {
  size: number;
  contentType: string;
  open(): Promise<ReadableStream>;
  range?(start: number, end: number): Promise<ReadableStream>;
  /** A short-lived public link (presigned GET), for platforms that pull the file (Instagram). */
  publicUrl?(): Promise<string>;
};

export type PostInput = { title: string; caption: string; privacy: string; publishAt: string | null };
export type PostResult = { status: "published" | "sent" | "processing"; remoteId: string; url: string | null };

/** The text platforms show under the video: caption, then hashtags (each starting with #). */
export function composeCaption(description: string, hashtags: string[], max: number): string {
  const tags = hashtags.map((t) => t.trim().replace(/^#*/, "#").replace(/\s+/g, "")).filter((t) => t.length > 1);
  const text = [description.trim(), tags.join(" ")].filter(Boolean).join("\n\n");
  return text.slice(0, max);
}

/** YouTube: a resumable upload, streamed from storage. A publish time keeps it private until then. */
export async function postYouTube(access: string, src: Source, input: PostInput, f: Fetch = fetch): Promise<PostResult> {
  const status: Record<string, unknown> = { privacyStatus: input.publishAt ? "private" : input.privacy, selfDeclaredMadeForKids: false };
  if (input.publishAt) status.publishAt = input.publishAt;
  const start = await f("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { ...auth(access), "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Length": String(src.size), "X-Upload-Content-Type": src.contentType },
    body: JSON.stringify({ snippet: { title: input.title.slice(0, 100), description: input.caption.slice(0, 5000), categoryId: "22" }, status }),
  });
  if (!start.ok) await ok(start, "YouTube upload start");
  const where = start.headers.get("location");
  if (!where) throw new Error("YouTube didn't return an upload address.");
  const put = await f(where, { method: "PUT", headers: { "Content-Type": src.contentType, "Content-Length": String(src.size) }, body: await src.open(), duplex: "half" } as RequestInit);
  const b = await ok(put, "YouTube upload");
  const id = String(b.id ?? "");
  if (!id) throw new Error("YouTube didn't return the new video.");
  return { status: input.publishAt ? "sent" : "published", remoteId: id, url: `https://www.youtube.com/watch?v=${id}` };
}

/** TikTok's chunk plan: chunks of 10 MB (the last takes the remainder); one chunk up to 64 MB. */
export function tiktokChunks(size: number): { chunkSize: number; count: number } {
  const MB = 1024 * 1024;
  if (size <= 64 * MB) return { chunkSize: size, count: 1 };
  const chunkSize = 10 * MB;
  return { chunkSize, count: Math.floor(size / chunkSize) };
}

/** TikTok: Content Posting API direct post with FILE_UPLOAD; TikTok processes it after the upload. */
export async function postTikTok(access: string, src: Source, input: PostInput, f: Fetch = fetch): Promise<PostResult> {
  const { chunkSize, count } = tiktokChunks(src.size);
  if (count > 1 && !src.range) throw new Error("This video is too large to post to TikTok from here.");
  const init = await ok(
    await f("https://open.tiktokapis.com/v2/post/publish/video/init/", {
      method: "POST",
      headers: { ...auth(access), "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({
        post_info: { title: input.caption.slice(0, 2200), privacy_level: input.privacy, disable_comment: false, disable_duet: false, disable_stitch: false },
        source_info: { source: "FILE_UPLOAD", video_size: src.size, chunk_size: chunkSize, total_chunk_count: count },
      }),
    }),
    "TikTok post start",
  );
  const data = init.data as { publish_id?: string; upload_url?: string } | undefined;
  if (!data?.publish_id || !data.upload_url) throw new Error("TikTok didn't return an upload address.");
  for (let i = 0; i < count; i++) {
    const first = i * chunkSize;
    const last = i === count - 1 ? src.size - 1 : first + chunkSize - 1;
    const body = count === 1 ? await src.open() : await src.range!(first, last);
    const res = await f(data.upload_url, {
      method: "PUT",
      headers: { "Content-Type": src.contentType, "Content-Length": String(last - first + 1), "Content-Range": `bytes ${first}-${last}/${src.size}` },
      body, duplex: "half",
    } as RequestInit);
    if (!res.ok) throw new Error(`TikTok upload failed (${res.status}).`);
  }
  return { status: "sent", remoteId: data.publish_id, url: null };
}

/** Instagram: create a Reels container from a public link; Instagram fetches and processes it, then it's published. */
export async function startInstagramReel(access: string, accountId: string, src: Source, input: PostInput, f: Fetch = fetch): Promise<PostResult> {
  if (!src.publicUrl) throw new Error("Instagram needs a link to the video, and this storage can't make one.");
  const q = new URLSearchParams({ media_type: "REELS", video_url: await src.publicUrl(), caption: input.caption.slice(0, 2200), share_to_feed: "true", access_token: access });
  const b = await ok(await f(`https://graph.instagram.com/v21.0/${encodeURIComponent(accountId)}/media`, { method: "POST", body: q }), "Instagram Reel");
  if (!b.id) throw new Error("Instagram didn't return the Reel.");
  return { status: "processing", remoteId: String(b.id), url: null };
}

/** Instagram: publishes a finished container; returns null while Instagram is still processing it. */
export async function finishInstagramReel(access: string, accountId: string, containerId: string, f: Fetch = fetch): Promise<PostResult | null> {
  const st = await ok(await f(`https://graph.instagram.com/v21.0/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(access)}`), "Instagram status");
  const code = String(st.status_code ?? "");
  if (code === "IN_PROGRESS") return null;
  if (code !== "FINISHED") throw new Error(`Instagram couldn't process the video (${code || "unknown"}).`);
  const q = new URLSearchParams({ creation_id: containerId, access_token: access });
  const b = await ok(await f(`https://graph.instagram.com/v21.0/${encodeURIComponent(accountId)}/media_publish`, { method: "POST", body: q }), "Instagram publish");
  const id = String(b.id ?? "");
  let url: string | null = null;
  try {
    const m = await ok(await f(`https://graph.instagram.com/v21.0/${encodeURIComponent(id)}?fields=permalink&access_token=${encodeURIComponent(access)}`), "Instagram link");
    url = (m.permalink as string | undefined) ?? null;
  } catch {
    /* the post is up either way */
  }
  return { status: "published", remoteId: id, url };
}
