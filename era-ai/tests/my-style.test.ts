import { test } from "node:test";
import assert from "node:assert/strict";
import { BrandLinkError, brandColors, brandFromLink, kitFrom, mapFont, pageFonts, publicUrl } from "../src/lib/epoch/brand-link.ts";
import { createEpochClient, type EpochClient } from "../src/lib/epoch/client.ts";
import { epochStyleFor } from "../src/lib/epoch/convert.ts";
import { MY_STYLE_ID, isEpochStyleId } from "../src/lib/epoch/editing.ts";
import { createEpochRoutes, type RouteDeps } from "../src/lib/epoch/routes.ts";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(400).fill(1)]);

// ── the learned style through the client ───────────────────────────────────

test("my style: picked like any style; the edit asks Epoch for the saved style instead of naming a pack; clips fall back", async () => {
  assert.ok(isEpochStyleId(MY_STYLE_ID));
  assert.equal(epochStyleFor({ kind: "hybrid", epoch: { style: MY_STYLE_ID } }), MY_STYLE_ID);
  const bodies: unknown[] = [];
  const f = (async (input: string | URL | Request, init: RequestInit = {}) => {
    bodies.push({ url: String(input), method: init.method ?? "GET", body: typeof init.body === "string" ? JSON.parse(init.body) : undefined });
    const url = String(input);
    if (url.endsWith("/v1/my-styles/My%20style") && (init.method ?? "GET") === "GET") return new Response(JSON.stringify({ code: "style_not_found" }), { status: 404 });
    return new Response(JSON.stringify(url.includes("/v1/edits") ? { edits: [{ id: "tl", timeline: {}, critique: { score: 1 }, valid: true }] } : url.includes("/v1/clips") ? { clips: [] } : { name: "My style", learned: null }), { status: 200 });
  }) as typeof fetch;
  const c = createEpochClient({ url: "https://epoch.test", token: "svc" }, f);
  await c.edit("u1", { assetId: "as_1", style: MY_STYLE_ID, platform: "tiktok", prompt: "p", idempotencyKey: "k" });
  assert.deepEqual((bodies[0] as { body: unknown }).body, { asset_id: "as_1", my_style: "My style", platform: "tiktok", prompt: "p", idempotency_key: "k" });
  await c.clips("u1", { assetId: "as_1", count: 3, targetSeconds: 30, aspect: "9:16", style: MY_STYLE_ID, idempotencyKey: "k" });
  assert.equal(((bodies[1] as { body: { style: string } }).body).style, "dynamic_captions");
  assert.equal(await c.myStyle("u1"), null, "none yet: null, not an error");
  await c.learnStyle("u1", ["as_1", "as_2"], { pace: 0.8 });
  assert.deepEqual(bodies[3], { url: "https://epoch.test/v1/my-styles/My%20style/learn", method: "POST", body: { asset_ids: ["as_1", "as_2"], tweaks: { pace: 0.8 } } });
  await c.tweakStyle("u1", { zooms: 0 });
  assert.equal((bodies[4] as { method: string }).method, "PATCH");
});

// ── routes ──────────────────────────────────────────────────────────────────

function routes(opts: { features?: string[]; learned?: Record<string, unknown> | null } = {}) {
  const calls: { name: string; args: unknown[] }[] = [];
  const stored = new Map<string, Uint8Array>();
  const learned = opts.learned === undefined ? { status: "ready", videos: ["as_1"], measured: 1, progress: 1, card: ["Fast cuts (1.0 s per shot)"], tweaks: {}, pack: { id: "mine_x", music: { gain_db: -22 } }, profile: { secret: 1 } } : opts.learned;
  const client = new Proxy({} as EpochClient, {
    get: (_t, name: string) => async (...args: unknown[]) => {
      calls.push({ name, args });
      if (name === "importUrl") return { id: `as_${calls.filter((c) => c.name === "importUrl").length}`, status: "processing" };
      if (name === "myStyle" || name === "learnStyle" || name === "tweakStyle") return { name: "My style", learned };
      if (name === "deleteMyStyle") return { deleted: true };
      throw new Error(`unexpected Epoch call: ${name}`);
    },
  });
  const pages: Record<string, { body: string | Uint8Array; type: string }> = {
    "https://brand.example/": {
      type: "text/html",
      body: `<html><head><title>Acme Coffee</title><meta property="og:site_name" content="Acme Coffee"><meta name="theme-color" content="#C2410C">
             <link rel="apple-touch-icon" sizes="180x180" href="/apple.png"><link rel="stylesheet" href="/site.css">
             <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter&display=swap" rel="stylesheet"></head>
             <body style="color:#222"><a style="background:#C2410C">Order</a></body></html>`,
    },
    "https://brand.example/site.css": { type: "text/css", body: ".btn{background:#C2410C}.tag{color:#0F766E}.x{color:#0f766e}.y{border-color:#FBBF24}" },
    "https://brand.example/apple.png": { type: "image/png", body: PNG },
  };
  const fetcher = (async (url: string) => {
    const p = pages[url];
    if (!p) return new Response("nope", { status: 404 });
    const r = new Response(p.body as BodyInit, { status: 200, headers: { "content-type": p.type } });
    Object.defineProperty(r, "url", { value: url });
    return r;
  }) as RouteDeps["fetcher"];
  const deps = {
    account: async () => ({ id: "alice", isAdmin: false }),
    features: async () => (opts.features ?? ["editing"]) as never,
    client,
    store: {} as never,
    gen: {} as never,
    claudeJob: async () => null,
    thread: async () => null,
    run: async () => null,
    later: () => undefined,
    webhookSecrets: () => [],
    brand: { get: async () => null, set: async () => undefined },
    files: { put: async (key: string, body: Uint8Array) => void stored.set(key, body), open: async () => null, remove: async () => undefined },
    newId: () => "id1",
    readUrl: async (key: string) => `https://storage.test/${key}?sig=1`,
    objectSize: async () => 1234,
    fetcher,
  } satisfies RouteDeps;
  return { r: createEpochRoutes(deps), calls, stored };
}
const req = (path: string, init: RequestInit = {}) => new Request(`https://era.test${path}`, init);
const post = (path: string, body: unknown, method = "POST") => req(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("routes: my style needs the editing feature; the browser sees progress, the card and sliders, never the internals", async () => {
  const off = routes({ features: ["voice"] });
  assert.equal((await off.r.getMyStyle(req("/api/epoch/my-style"))).status, 404);
  assert.equal(off.calls.length, 0);
  const { r } = routes();
  const body = (await (await r.getMyStyle(req("/api/epoch/my-style"))).json()) as { style: Record<string, unknown> };
  assert.equal(body.style.status, "ready");
  assert.deepEqual(body.style.card, ["Fast cuts (1.0 s per shot)"]);
  assert.equal(body.style.musicDb, -22);
  assert.equal("profile" in body.style || "pack" in body.style, false);
  assert.deepEqual(((await (await routes({ learned: null }).r.getMyStyle(req("/api/epoch/my-style"))).json()) as { style: unknown }).style, null);
});

test("routes: learning takes only the customer's own uploads; each goes to Epoch by a signed link, then Epoch learns from them", async () => {
  const { r, calls } = routes();
  assert.equal((await r.learnMyStyle(post("/api/epoch/my-style", { keys: ["uploads/bob/a.mp4"] }))).status, 403);
  assert.equal((await r.learnMyStyle(post("/api/epoch/my-style", { keys: [] }))).status, 400);
  assert.equal((await r.learnMyStyle(post("/api/epoch/my-style", { keys: ["uploads/alice/../bob/a.mp4"] }))).status, 403);
  assert.equal(calls.length, 0);
  const res = await r.learnMyStyle(post("/api/epoch/my-style", { keys: ["uploads/alice/a.mov", "uploads/alice/b.mp4", "uploads/alice/a.mov"], tweaks: { pace: 0.9 } }));
  assert.equal(res.status, 202);
  const imports = calls.filter((c) => c.name === "importUrl");
  assert.equal(imports.length, 2, "duplicates once");
  assert.deepEqual(imports[0].args, ["alice", { url: "https://storage.test/uploads/alice/a.mov?sig=1", filename: "a.mov", contentType: "video/quicktime", size: 1234 }]);
  assert.deepEqual(calls.find((c) => c.name === "learnStyle")!.args, ["alice", ["as_1", "as_2"], { pace: 0.9 }]);
  assert.equal((await r.tweakMyStyle(post("/api/epoch/my-style", { pace: 9 }, "PATCH"))).status, 400, "sliders stay in range");
  assert.equal((await r.tweakMyStyle(post("/api/epoch/my-style", { zooms: 0, sfx: "off" }, "PATCH"))).status, 200);
  assert.equal((await r.deleteMyStyle(req("/api/epoch/my-style", { method: "DELETE" }))).status, 200);
});

test("routes: a brand read from a website: theme and stylesheet colours, its Google Fonts mapped, the touch icon stored as the customer's logo", async () => {
  const { r, stored } = routes();
  const res = await r.brandFromLink(post("/api/epoch/brand/from-link", { url: "brand.example" }));
  assert.equal(res.status, 200);
  const d = (await res.json()) as { kit: Record<string, unknown>; name: string; logoUrl: string; found: { colors: string[]; fonts: string[]; logo: boolean } };
  assert.equal(d.kit.primary, "#C2410C");
  assert.equal(d.kit.secondary, "#0F766E");
  assert.equal(d.kit.fontFamily, "Playfair Display");
  assert.equal(d.kit.bodyFont, "Inter");
  assert.equal(d.kit.logoKey, "brand/alice/logo-id1.png");
  assert.ok(stored.has("brand/alice/logo-id1.png"));
  assert.equal(d.name, "Acme Coffee");
  assert.equal(d.logoUrl, "/api/epoch/brand/logo?key=logo-id1.png");
  assert.equal((await r.brandFromLink(post("/api/epoch/brand/from-link", { url: "http://127.0.0.1/admin" }))).status, 400);
  assert.equal((await r.brandFromLink(post("/api/epoch/brand/from-link", { url: "https://nothing.example/" }))).status, 422);
});

// ── the brand reader's pieces ───────────────────────────────────────────────

test("brand link: only public http(s) pages; colours skip greys and near-duplicates; fonts map to the renderer's faces", async () => {
  for (const bad of ["ftp://x.com", "http://localhost:3000", "https://10.0.0.1/", "https://[::1]/", "https://intranet/", "https://a.b:8443/", "https://u:p@site.com/"]) {
    assert.throws(() => publicUrl(bad), BrandLinkError, bad);
  }
  assert.equal(publicUrl("acme.com/about#x").toString(), "https://acme.com/about");
  assert.deepEqual(brandColors("#fff #000 #777 #FF5A1F #ff5a20 rgb(255, 90, 31) #2563EB #2563eb"), ["#FF5A1F", "#2563EB"]);
  assert.deepEqual(pageFonts('<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700&amp;family=DM+Sans">', "h1{font-family: 'Gotham', sans-serif}"), ["Space Grotesk", "DM Sans", "Gotham"]);
  assert.equal(mapFont("Gotham", "Inter"), "Montserrat");
  assert.equal(mapFont("Merriweather", "Inter"), "Playfair Display");
  assert.equal(mapFont("Bebas Neue", "Inter"), "Bebas Neue");
  const kit = kitFrom([], []);
  assert.equal(kit.logoKey, null);
  await assert.rejects(brandFromLink("https://site.example/", { fetcher: (async () => new Response("", { status: 500 })) as never }), BrandLinkError);
});
