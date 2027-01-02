import test from "node:test";
import assert from "node:assert/strict";
import { allow, forward } from "../src/lib/genesis/gateway.ts";
import { inPieces, WAITS } from "../src/components/genesis/studio/engine.ts";

const none = new URLSearchParams();
const cfg = { url: "http://127.0.0.1:8123", key: "k".repeat(40), mode: "on" as const, timeoutMs: 5000 };
const ID = `pc_${"a".repeat(24)}`;
const MB = 1024 * 1024;

test("the pieces' calls pass, and nothing beside them", () => {
  for (const [m, p] of [["POST", "uploads/pieces"], ["GET", `uploads/pieces/${ID}`], ["PUT", `uploads/pieces/${ID}/0`], ["PUT", `uploads/pieces/${ID}/2147483648`], ["POST", `uploads/pieces/${ID}/finish`], ["DELETE", `uploads/pieces/${ID}`]] as const)
    assert.ok(allow(m, p.split("/"), none), `${m} ${p}`);
  for (const [m, p] of [["PUT", `uploads/pieces/${ID}`], ["PUT", `uploads/pieces/${ID}/x`], ["PUT", "uploads/pieces/up_1/0"], ["POST", `uploads/pieces/${ID}/0`], ["GET", "uploads/pieces"]] as const)
    assert.equal(allow(m, p.split("/"), none), null, `${m} ${p}`);
});

test("a piece is streamed as raw bytes, and a refusal says where to go on", async () => {
  let headers: Record<string, string> = {};
  const fetcher = (async (_: string, init: RequestInit) => {
    headers = init.headers as Record<string, string>;
    assert.ok(init.body instanceof ReadableStream);
    return Response.json({ detail: "This part of the file is already here.", at: 77 }, { status: 409 });
  }) as unknown as typeof fetch;
  const req = new Request("http://localhost/x", { method: "PUT", body: "abc", headers: { "content-length": "3", "content-type": "text/html" } });
  const res = await forward(req, allow("PUT", ["uploads", "pieces", ID, "5"], none)!, cfg, "account-1", fetcher);
  assert.equal(headers["Content-Type"], "application/octet-stream");
  assert.equal(headers["Content-Length"], "3");
  assert.deepEqual([res.status, await res.json()], [409, { error: "This part of the file is already here.", at: 77 }]);
});

/** An engine with a network in front of it that fails when told to. */
function world(fail: { put?: (n: number) => "before" | "after" | false; finish?: number[]; refuse?: number } = {}) {
  const w = { have: 0, puts: 0, finishes: 0, starts: 0, largest: 0, sent: 0, keys: new Set<string>() };
  let size = 0;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    if (url.endsWith("/finish")) {
      const s = fail.finish?.[w.finishes++];
      if (s === 404) w.have = 0;
      return s ? Response.json({ error: "x" }, { status: s }) : Response.json({ upload_id: "up_1", bytes: w.have }, { status: 201 });
    }
    w.starts++;
    const b = JSON.parse(String(init.body));
    w.keys.add(b.key);
    size = b.size;
    if (fail.refuse) return Response.json({ error: "The disk is full." }, { status: fail.refuse });
    return Response.json({ piece_id: ID, at: w.have, size, most: 32 * MB });
  }) as unknown as typeof fetch;
  (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = class {
    upload: { onprogress?: (e: { loaded: number }) => void } = {};
    status = 0; responseText = ""; at = 0;
    onload?: () => void; onerror?: () => void; onabort?: () => void;
    open(_: string, url: string) { this.at = Number(url.split("/").pop()); }
    abort() { this.onabort?.(); }
    send(b: Blob) {
      const how = fail.put?.(w.puts++) ?? false;
      w.largest = Math.max(w.largest, b.size);
      w.sent += b.size;
      setImmediate(() => {
        this.upload.onprogress?.({ loaded: b.size });
        if (how === "before") return this.onerror?.();
        const right = this.at === w.have;
        if (right) w.have += b.size;
        if (how === "after") return this.onerror?.();
        this.status = right ? 200 : 409;
        this.responseText = JSON.stringify({ at: w.have });
        this.onload?.();
      });
    }
  };
  return w;
}
const film = () => new File([new Uint8Array(50 * MB)], "talk.mov", { type: "video/quicktime", lastModified: 5 });
WAITS.fill(0);

test("a file arrives whole, in pieces no network refuses, with a bar that never says ready too early", async () => {
  const w = world();
  const bar: number[] = [];
  const r = await inPieces(film(), "video/quicktime", (n) => bar.push(n), new AbortController().signal);
  assert.ok(r.ok);
  assert.equal(w.have, 50 * MB);
  assert.ok(w.largest <= 16 * MB);
  assert.deepEqual(bar, [...bar].sort((a, b) => a - b));
  assert.equal(bar.at(-1), 50 * MB);
});

test("a lost connection costs at most the piece it hit, whether or not that piece had arrived", async () => {
  for (const how of ["before", "after"] as const) {
    const w = world({ put: (n) => (n === 1 ? how : false) });
    assert.ok((await inPieces(film(), "video/quicktime", () => {}, new AbortController().signal)).ok);
    assert.equal(w.have, 50 * MB);
    assert.equal(w.sent, how === "before" ? 66 * MB : 50 * MB);
    assert.equal(w.keys.size, 1);
  }
});

test("without a network it gives up in words, and the next try goes on", async () => {
  const w = world({ put: (n) => (n >= 1 ? "before" : false) });
  const r = await inPieces(film(), "video/quicktime", () => {}, new AbortController().signal);
  assert.ok(!r.ok && r.error.includes("goes on where it stopped"));
  assert.equal(w.have, 16 * MB);
});

test("a slow check is asked again; a used file is sent once more; a reason ends it", async () => {
  let w = world({ finish: [504, 409] });
  const real = globalThis.setTimeout;
  (globalThis as unknown as { setTimeout: unknown }).setTimeout = (f: () => void) => real(f, 0);
  assert.ok((await inPieces(film(), "video/quicktime", () => {}, new AbortController().signal)).ok);
  assert.equal(w.finishes, 3);
  w = world({ finish: [404] });
  w.have = 50 * MB;
  assert.ok((await inPieces(film(), "video/quicktime", () => {}, new AbortController().signal)).ok);
  assert.equal(w.sent, 50 * MB);
  globalThis.setTimeout = real;
  world({ refuse: 507 });
  const full = await inPieces(film(), "video/quicktime", () => {}, new AbortController().signal);
  assert.ok(!full.ok && full.error === "The disk is full.");
});

test("taking a file away stops it at once", async () => {
  const w = world();
  const stop = new AbortController();
  const r = await inPieces(film(), "video/quicktime", (n) => { if (n > 20 * MB) stop.abort(); }, stop.signal);
  assert.ok(!r.ok && r.status === -1);
  assert.ok(w.have < 50 * MB);
});
