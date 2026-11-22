import { test } from "node:test";
import assert from "node:assert/strict";
import { countChat, isHype, parseClock } from "../src/lib/clips/chat.ts";
import { cleanChat, createClipsService, friendlyReason, normalizeOptions, type ClipProject, type ClipsDeps } from "../src/lib/clips/service.ts";
import { multipartPlan } from "../src/lib/storage/config.ts";
import { parseListParts, s3ObjectStore } from "../src/lib/storage/object-store.ts";
import type { EpochClipsRequest } from "../src/lib/epoch/client.ts";

const UID = "22222222-2222-4222-8222-222222222222";
const KEY = `uploads/${UID}/2026-11-22/abcd-stream.mp4`;

test("chat: Twitch (TwitchDownloader) JSON is counted per second, emotes as hype", () => {
  const doc = {
    comments: [
      { content_offset_seconds: 1.2, message: { body: "hello chat", fragments: [{ text: "hello chat" }] } },
      { content_offset_seconds: 5.9, message: { body: "KEKW", fragments: [{ text: "KEKW", emoticon: { emoticon_id: "1" } }] } },
      { content_offset_seconds: 5.1, message: { body: "LMAO", fragments: [{ text: "LMAO" }] } },
    ],
  };
  const c = countChat(JSON.stringify(doc));
  assert.equal(c.messages, 3);
  assert.equal(c.perSecond[5], 2);
  assert.equal(c.hypePerSecond[5], 2);
  assert.equal(c.hypePerSecond[1], 0);
});

test("chat: YouTube live chat replay (one JSON object a line) and timestamped text both work", () => {
  const line = (ms: number, text: string) =>
    JSON.stringify({ replayChatItemAction: { videoOffsetTimeMsec: String(ms), actions: [{ addChatItemAction: { item: { liveChatTextMessageRenderer: { message: { runs: [{ text }] } } } } }] } });
  const yt = countChat([line(3000, "first"), line(3500, "no way!!"), line(62_000, "gg")].join("\n"));
  assert.equal(yt.messages, 3);
  assert.equal(yt.perSecond[3], 2);
  assert.equal(yt.hypePerSecond[3], 1);
  const txt = countChat("[0:00:04] alice: hi\n[1:02:03] bob: LETS GOOO\n00:00:04,carol,lol");
  assert.equal(txt.perSecond[4], 2);
  assert.equal(txt.hypePerSecond[3723], 1);
  assert.throws(() => countChat("no times here"));
  assert.equal(parseClock("1:02:03"), 3723);
  assert.ok(isHype("OMEGALUL") && isHype("😂") && !isHype("what game is this"));
});

test("chat counts are checked before they reach the engine", () => {
  const c = cleanChat({ perSecond: [1, -3, Number.NaN, 2e9, 4], hypePerSecond: [5, 0, 0, 1] })!;
  assert.deepEqual(c.perSecond, [1, 0, 0, 10_000, 4]);
  assert.deepEqual(c.hypePerSecond, [1, 0, 0, 1, 0], "never more hype than messages");
  assert.equal(cleanChat({ perSecond: [], hypePerSecond: [] }), null);
});

test("layouts and the new reasons", () => {
  assert.equal(normalizeOptions({ layout: "stream" }).layout, "stream");
  assert.equal(normalizeOptions({ layout: "weird" }).layout, "auto");
  assert.equal(friendlyReason("chat: chat went wild"), "Chat went wild");
  assert.equal(friendlyReason("laughter"), "Laughter");
  assert.equal(friendlyReason("reaction: a loud burst"), "Big reaction");
  assert.equal(friendlyReason("energy: louder"), "High energy");
});

function harness() {
  const records = new Map<string, ClipProject>();
  const seen: EpochClipsRequest[] = [];
  const imports: { url: string; publicLink?: boolean }[] = [];
  let assetStatus = "processing";
  let exportState = "running";
  const deps: ClipsDeps = {
    client: {
      importUrl: async (_u, p) => (imports.push(p), { id: "as_9", status: "processing" }) as never,
      asset: async () => ({ id: "as_9", status: assetStatus }) as never,
      clips: async (_u, r) => {
        seen.push(r);
        const n = r.trim ? 1 : 2;
        return {
          clips: Array.from({ length: n }, (_, i) => ({
            rank: i + 1, id: r.trim ? `tl_trim_${seen.length}` : `tl_${i + 1}`, seconds: 30, title: "Big play", hook: "watch this",
            score: 0.9, reasons: ["chat: chat went wild"], virality: 97 - i, source: r.trim ? { ...r.trim } : { start: 600 + i * 100, end: 640 + i * 100 },
          })),
        };
      },
      createExport: async (_u, tid) => ({ id: `exp_${tid}`, timeline_id: tid, state: "queued", progress: 0, error: null }),
      getExport: async (_u, id) => ({ id, timeline_id: "", state: exportState, progress: 0.5, error: null }),
      exportDownloadUrl: async (_u, id) => `https://signed.example/${id}.mp4`,
    },
    store: {
      start: async () => ({ ok: true, job: { id: `gen_${Math.random()}` } as never }),
      submitted: async () => undefined,
      finish: async () => null,
    },
    records: {
      save: async (_u, n, d) => void records.set(n, structuredClone(d)),
      read: async (_u, n) => structuredClone(records.get(n) ?? null),
      list: async () => [...records.keys()],
    },
    readUrl: async (k) => `https://acct.r2.cloudflarestorage.com/${k}?sig=1`,
    objectSize: async (k) => (k === KEY ? 9_000_000_000 : null),
    newId: () => "projlong1",
  };
  return { svc: createClipsService(deps), seen, imports, records, ready: () => void (assetStatus = "ready"), rendered: () => void (exportState = "succeeded") };
}

test("a stream: layout and chat counts reach the engine; clips carry their virality", async () => {
  const h = harness();
  await h.svc.create(UID, { key: KEY, name: "stream.mp4", layout: "stream", chat: { perSecond: [0, 3, 50], hypePerSecond: [0, 0, 40] } });
  h.ready();
  const p = await h.svc.get(UID, "projlong1");
  assert.equal(h.seen[0].layout, "stream");
  assert.deepEqual(h.seen[0].chat?.perSecond, [0, 3, 50]);
  assert.equal(p!.clips[0].virality, 97);
  assert.deepEqual(p!.clips[0].reasons, ["Chat went wild"]);
  assert.equal(p!.opts.chat, true);
  assert.ok(!("chat" in (p as object) && Array.isArray((p as { chat?: unknown }).chat)), "the counts stay on the server");
});

test("a creator's own link is imported as a public link; pages and http are refused", async () => {
  const h = harness();
  const p = await h.svc.create(UID, { key: "", url: "https://files.example.com/vods/my%20stream.mp4", name: "" });
  assert.equal(p.name, "my stream.mp4");
  assert.deepEqual(h.imports[0], { url: "https://files.example.com/vods/my%20stream.mp4", filename: "my stream.mp4", contentType: "video/mp4", publicLink: true });
  await assert.rejects(h.svc.create(UID, { key: "", url: "http://files.example.com/a.mp4", name: "a" }), /https/);
});

test("trim: re-cuts one clip to the asked range and renders it again; out-of-reach ranges are refused", async () => {
  const h = harness();
  await h.svc.create(UID, { key: KEY, name: "stream.mp4" });
  h.ready();
  await h.svc.get(UID, "projlong1");
  h.rendered();
  await h.svc.get(UID, "projlong1");
  await assert.rejects(h.svc.trim(UID, "projlong1", 1, 400, 640), /within a minute/);
  await assert.rejects(h.svc.trim(UID, "projlong1", 1, 600, 602), /5–180/);
  const p = await h.svc.trim(UID, "projlong1", 1, 590.25, 650);
  const req = h.seen.at(-1)!;
  assert.deepEqual(req.trim, { start: 590.25, end: 650 });
  assert.equal(req.count, 1);
  const c = p!.clips.find((x) => x.rank === 1)!;
  assert.equal(c.trims, 1);
  assert.equal(c.state, "rendering");
  assert.deepEqual(c.source, { start: 590.25, end: 650 });
  assert.equal(h.records.get("projlong1")!.clips[0].timelineId, "tl_trim_2");
});

test("multipart: parts sized to stay under 9,000; ListParts parsed", () => {
  assert.deepEqual(multipartPlan(100 * 1024 ** 2), { partSize: 16 * 1024 ** 2, partCount: 7 });
  const big = multipartPlan(30 * 1024 ** 3);
  assert.ok(big.partCount <= 9_000 && big.partSize % (1024 ** 2) === 0);
  const xml = `<ListPartsResult><IsTruncated>true</IsTruncated><NextPartNumberMarker>2</NextPartNumberMarker>
    <Part><PartNumber>1</PartNumber><ETag>&quot;aa&quot;</ETag><Size>16</Size></Part><Part><PartNumber>2</PartNumber><ETag>"bb"</ETag><Size>8</Size></Part></ListPartsResult>`;
  const r = parseListParts(xml);
  assert.deepEqual(r.parts, [{ number: 1, etag: "aa", size: 16 }, { number: 2, etag: "bb", size: 8 }]);
  assert.equal(r.next, 2);
});

test("multipart over the S3 API: start, sign parts, list and finish", async () => {
  const sent: { method: string; url: string; body?: string }[] = [];
  const fake = async (input: Request | string, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init);
    const body = req.method === "POST" ? await req.text() : undefined;
    sent.push({ method: req.method, url: req.url, body });
    if (req.url.includes("?uploads")) return new Response("<InitiateMultipartUploadResult><UploadId>up-1</UploadId></InitiateMultipartUploadResult>");
    if (req.method === "GET") return new Response("<ListPartsResult><Part><PartNumber>1</PartNumber><ETag>\"e1\"</ETag><Size>5</Size></Part></ListPartsResult>");
    return new Response("<CompleteMultipartUploadResult/>");
  };
  const store = s3ObjectStore({ endpoint: "https://acct.r2.cloudflarestorage.com", bucket: "era-uploads", accessKeyId: "AK", secretAccessKey: "SK", region: "auto" } as never, fake);
  const mp = store.multipart!;
  assert.equal(await mp.create("uploads/u/x.mp4", "video/mp4"), "up-1");
  const u = new URL(await mp.partUrl("uploads/u/x.mp4", "up-1", 3, 3600));
  assert.equal(u.searchParams.get("partNumber"), "3");
  assert.equal(u.searchParams.get("uploadId"), "up-1");
  assert.ok(u.searchParams.get("X-Amz-Signature"));
  const parts = await mp.listParts("uploads/u/x.mp4", "up-1");
  await mp.complete("uploads/u/x.mp4", "up-1", parts);
  const fin = sent.at(-1)!;
  assert.equal(fin.method, "POST");
  assert.match(fin.body!, /<PartNumber>1<\/PartNumber><ETag>"e1"<\/ETag>/);
});
