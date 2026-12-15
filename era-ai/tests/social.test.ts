import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  authorizeUrl, exchangeCode, fetchProfile, needsRefresh, pkcePair, readState, refreshTokens, revoke, safeReturn, signState, type Fetch,
} from "../src/lib/social/oauth.ts";
import { composeCaption, finishInstagramReel, isoSeconds, listVideos, postTikTok, postYouTube, startInstagramReel, tiktokChunks, twitchSeconds, type Source } from "../src/lib/social/api.ts";
import { PLATFORM_DEFS, enabledPlatforms, redirectUri } from "../src/lib/social/platforms.ts";

/** A mock provider: routes by method + URL prefix, records every call. */
function mock(routes: [string, (url: string, init: RequestInit) => Response | Promise<Response>][]) {
  const calls: { method: string; url: string; body: string }[] = [];
  const f: Fetch = async (url, init = {}) => {
    const method = (init.method ?? "GET").toUpperCase();
    const body = typeof init.body === "string" ? init.body : init.body instanceof URLSearchParams ? init.body.toString() : init.body ? "<stream>" : "";
    calls.push({ method, url, body });
    const hit = routes.find(([k]) => `${method} ${url}`.startsWith(k));
    if (!hit) return new Response(JSON.stringify({ error: { message: `no route ${method} ${url}` } }), { status: 404 });
    return hit[1](url, init);
  };
  return { f, calls };
}
const J = (o: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" }, ...init });
const creds = { id: "client-id", secret: "client-secret" };
const src = (size: number): Source => ({
  size, contentType: "video/mp4",
  open: async () => new Blob([new Uint8Array(size)]).stream(),
  range: async (a, b) => new Blob([new Uint8Array(b - a + 1)]).stream(),
  publicUrl: async () => "https://r2.example/presigned/render.mp4",
});

test("platforms are offered only with credentials and a sealing key", () => {
  assert.deepEqual(enabledPlatforms({}), []);
  assert.deepEqual(enabledPlatforms({ YOUTUBE_CLIENT_ID: "a", YOUTUBE_CLIENT_SECRET: "b", TWITCH_CLIENT_ID: "c" }), ["youtube"]);
  assert.deepEqual(enabledPlatforms({ YOUTUBE_CLIENT_ID: "a", YOUTUBE_CLIENT_SECRET: "b" }, false), []);
  assert.equal(redirectUri("https://era.eraai.workers.dev/", "tiktok"), "https://era.eraai.workers.dev/api/social/tiktok/callback");
});

test("state: signed, bound, short-lived, tamper-proof; return paths stay on site", () => {
  const key = randomBytes(32);
  const payload = { s: "abc", p: "youtube" as const, u: "user-1", v: "ver", r: "/settings", t: Date.now() };
  const c = signState(payload, key);
  assert.deepEqual(readState(c, key), payload);
  assert.equal(readState(c, randomBytes(32)), null);
  assert.equal(readState(c.replace(/^./, "x"), key), null);
  assert.equal(readState(c, key, Date.now() + 11 * 60_000), null);
  assert.equal(safeReturn("https://evil.example/x"), "/settings#connected-accounts");
  assert.equal(safeReturn("//evil.example"), "/settings#connected-accounts");
  assert.equal(safeReturn("/clips"), "/clips");
});

test("authorize URLs: scopes, PKCE where supported, offline access for YouTube", () => {
  const { challenge } = pkcePair();
  const yt = new URL(authorizeUrl("youtube", creds, "https://x/cb", "st", challenge));
  assert.equal(yt.searchParams.get("code_challenge_method"), "S256");
  assert.equal(yt.searchParams.get("access_type"), "offline");
  assert.match(yt.searchParams.get("scope")!, /youtube\.upload/);
  const tt = new URL(authorizeUrl("tiktok", creds, "https://x/cb", "st", challenge));
  assert.equal(tt.searchParams.get("client_key"), "client-id");
  assert.equal(tt.searchParams.get("scope"), "user.info.basic,video.list,video.publish");
  const ig = new URL(authorizeUrl("instagram", creds, "https://x/cb", "st", challenge));
  assert.equal(ig.searchParams.get("code_challenge"), null);
});

test("end to end (mock YouTube): code → tokens → channel → uploads → post → refresh → revoke", async () => {
  const { verifier } = pkcePair();
  let putBytes = 0;
  const { f, calls } = mock([
    ["POST https://oauth2.googleapis.com/token", (_u, init) => {
      const b = new URLSearchParams(String(init.body));
      if (b.get("grant_type") === "authorization_code") {
        assert.equal(b.get("code_verifier"), verifier);
        return J({ access_token: "at1", refresh_token: "rt1", expires_in: 3600, scope: PLATFORM_DEFS.youtube.scopes.join(" ") });
      }
      assert.equal(b.get("refresh_token"), "rt1");
      return J({ access_token: "at2", expires_in: 3600 });
    }],
    ["GET https://www.googleapis.com/youtube/v3/channels", () => J({ items: [{ id: "UCabc", snippet: { title: "My Channel", thumbnails: { default: { url: "https://img/a.jpg" } } } }] })],
    ["GET https://www.googleapis.com/youtube/v3/playlistItems", (u) => { assert.match(u, /playlistId=UUabc/); return J({ items: [{ contentDetails: { videoId: "v1" } }, { contentDetails: { videoId: "v2" } }] }); }],
    ["GET https://www.googleapis.com/youtube/v3/videos", () => J({ items: [{ id: "v1", snippet: { title: "Long one" }, contentDetails: { duration: "PT12M3S" } }, { id: "v2", snippet: { title: "Short" }, contentDetails: { duration: "PT45S" } }] })],
    ["POST https://www.googleapis.com/upload/youtube/v3/videos", (_u, init) => {
      const meta = JSON.parse(String(init.body));
      assert.equal(meta.status.privacyStatus, "private");
      assert.equal(meta.status.publishAt, "2030-01-01T10:00:00.000Z");
      return new Response(null, { status: 200, headers: { location: "https://upload.example/session/1" } });
    }],
    ["PUT https://upload.example/session/1", async (_u, init) => { putBytes = (await new Response(init.body as ReadableStream).arrayBuffer()).byteLength; return J({ id: "new123" }); }],
    ["POST https://oauth2.googleapis.com/revoke", () => new Response(null, { status: 200 })],
  ]);
  const t = await exchangeCode("youtube", creds, "code1", "https://x/cb", verifier, f, 0);
  assert.equal(t.access, "at1");
  const prof = await fetchProfile("youtube", creds, t.access, f);
  assert.equal(prof.id, "UCabc");
  const vids = await listVideos("youtube", creds, t.access, prof.id, f);
  assert.deepEqual(vids.map((v) => [v.id, v.duration, v.kind]), [["v1", 723, "video"], ["v2", 45, "short"]]);
  const post = await postYouTube(t.access, src(2048), { title: "T", caption: "C", privacy: "public", publishAt: "2030-01-01T10:00:00.000Z" }, f);
  assert.deepEqual(post, { status: "sent", remoteId: "new123", url: "https://www.youtube.com/watch?v=new123" });
  assert.equal(putBytes, 2048);
  assert.equal(needsRefresh("youtube", t, 3_500_000), true);
  const t2 = await refreshTokens("youtube", creds, t, f);
  assert.equal(t2.access, "at2");
  assert.equal(t2.refresh, "rt1", "keeps the refresh token Google didn't resend");
  assert.equal(await revoke("youtube", creds, t2, f), true);
  assert.ok(calls.some((c) => c.url.includes("/revoke") && c.body.includes("token=rt1")));
});

test("TikTok: PKCE exchange, chunked FILE_UPLOAD post, list", async () => {
  const puts: string[] = [];
  const { f } = mock([
    ["POST https://open.tiktokapis.com/v2/oauth/token/", (_u, init) => { assert.match(String(init.body), /client_key=client-id/); return J({ access_token: "tt", refresh_token: "tr", expires_in: 86400, scope: "user.info.basic,video.publish" }); }],
    ["POST https://open.tiktokapis.com/v2/post/publish/video/init/", (_u, init) => {
      const b = JSON.parse(String(init.body));
      assert.equal(b.post_info.privacy_level, "SELF_ONLY");
      assert.equal(b.source_info.total_chunk_count, 7);
      return J({ data: { publish_id: "pub1", upload_url: "https://upload.tiktok/x" }, error: { code: "ok" } });
    }],
    ["PUT https://upload.tiktok/x", (_u, init) => { puts.push((init.headers as Record<string, string>)["Content-Range"]); return new Response(null, { status: 201 }); }],
    ["POST https://open.tiktokapis.com/v2/video/list/", () => J({ data: { videos: [{ id: "t1", title: "Clip", duration: 30, create_time: 1700000000 }] }, error: { code: "ok" } })],
  ]);
  const t = await exchangeCode("tiktok", creds, "c", "https://x/cb", "verifier", f);
  assert.deepEqual(t.scopes, ["user.info.basic", "video.publish"]);
  const size = 75 * 1024 * 1024;
  assert.deepEqual(tiktokChunks(size), { chunkSize: 10 * 1024 * 1024, count: 7 });
  const r = await postTikTok("tt", src(size), { title: "x", caption: "hi #era", privacy: "SELF_ONLY", publishAt: null }, f);
  assert.equal(r.remoteId, "pub1");
  assert.equal(puts.length, 7);
  assert.equal(puts[6], `bytes ${60 * 1024 * 1024}-${size - 1}/${size}`, "last chunk takes the remainder");
  assert.equal((await listVideos("tiktok", creds, "tt", "open", f))[0].id, "t1");
});

test("Instagram: long-lived token, import link, Reel container then publish", async () => {
  let status = "IN_PROGRESS";
  const { f } = mock([
    ["POST https://api.instagram.com/oauth/access_token", () => J({ access_token: "short", user_id: 42, permissions: ["instagram_business_basic", "instagram_business_content_publish"] })],
    ["GET https://graph.instagram.com/access_token", (u) => { assert.match(u, /ig_exchange_token/); return J({ access_token: "long", expires_in: 5_184_000 }); }],
    ["GET https://graph.instagram.com/me/media", () => J({ data: [{ id: "m1", media_type: "VIDEO", media_product_type: "REELS", media_url: "https://scontent.cdninstagram.com/v.mp4", caption: "Hi\nthere" }, { id: "m2", media_type: "IMAGE" }] })],
    ["POST https://graph.instagram.com/v21.0/42/media_publish", () => J({ id: "post9" })],
    ["POST https://graph.instagram.com/v21.0/42/media", (_u, init) => { assert.match(String(init.body), /video_url=https%3A%2F%2Fr2\.example/); return J({ id: "cont1" }); }],
    ["GET https://graph.instagram.com/v21.0/cont1", () => J({ status_code: status })],
    ["GET https://graph.instagram.com/v21.0/post9", () => J({ permalink: "https://instagram.com/reel/x" })],
    ["GET https://graph.instagram.com/refresh_access_token", () => J({ access_token: "long2", expires_in: 5_184_000 })],
  ]);
  const t = await exchangeCode("instagram", creds, "c", "https://x/cb", null, f, 0);
  assert.equal(t.access, "long");
  assert.equal(t.refresh, null);
  assert.equal(needsRefresh("instagram", t, 54 * 86_400_000), true);
  assert.equal((await refreshTokens("instagram", creds, t, f)).access, "long2");
  const vids = await listVideos("instagram", creds, "long", "42", f);
  assert.deepEqual(vids.map((v) => [v.id, v.title, v.kind, Boolean(v.fileUrl)]), [["m1", "Hi", "reel", true]]);
  const started = await startInstagramReel("long", "42", src(10), { title: "t", caption: "c", privacy: "public", publishAt: null }, f);
  assert.equal(started.status, "processing");
  assert.equal(await finishInstagramReel("long", "42", "cont1", f), null, "still processing");
  status = "FINISHED";
  assert.deepEqual(await finishInstagramReel("long", "42", "cont1", f), { status: "published", remoteId: "post9", url: "https://instagram.com/reel/x" });
  status = "ERROR";
  await assert.rejects(finishInstagramReel("long", "42", "cont1", f), /couldn't process/);
});

test("Twitch: VODs with durations; errors carry the platform's message", async () => {
  const { f } = mock([
    ["GET https://api.twitch.tv/helix/videos", (u, init) => { assert.equal((init.headers as Record<string, string>)["Client-Id"], "client-id"); assert.match(u, /type=archive/); return J({ data: [{ id: "9", title: "Stream", duration: "3h2m1s", thumbnail_url: "https://t/%{width}x%{height}.jpg" }] }); }],
    ["POST https://id.twitch.tv/oauth2/token", () => J({ error: "invalid_grant", error_description: "Invalid refresh token" }, { status: 400 })],
  ]);
  const v = (await listVideos("twitch", creds, "a", "123", f))[0];
  assert.equal(v.duration, 10921);
  assert.equal(v.thumbnail, "https://t/320x180.jpg");
  await assert.rejects(refreshTokens("twitch", creds, { access: "a", refresh: "bad", expiresAt: null, scopes: [] }, f), /Invalid refresh token/);
  assert.equal(PLATFORM_DEFS.twitch.can.post, false);
});

test("captions and durations", () => {
  assert.equal(composeCaption("New drop", ["era", "#editing", " "], 100), "New drop\n\n#era #editing");
  assert.equal(composeCaption("x".repeat(50), [], 10).length, 10);
  assert.equal(isoSeconds("PT1H2M3S"), 3723);
  assert.equal(twitchSeconds("45s"), 45);
});
