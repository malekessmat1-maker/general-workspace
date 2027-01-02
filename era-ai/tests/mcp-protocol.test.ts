import { test } from "node:test";
import assert from "node:assert/strict";
import { badVersionHeader, handleMessage, LATEST_VERSION, negotiateVersion, toolResult, wwwAuthenticate, type McpServer } from "../src/lib/mcp/protocol.ts";
import { directMediaUrl, fileNameFromUrl } from "../src/lib/mcp/media-url.ts";

const server = (calls: string[] = []): McpServer => ({
  tools: [{ name: "echo", description: "Echo", inputSchema: { type: "object" }, annotations: { readOnlyHint: true } }],
  instructions: "Use echo.",
  serverInfo: { name: "era-ai", title: "Era AI", version: "2.0.0" },
  newSessionId: () => "s-1",
  call: async (name, args) => {
    calls.push(name);
    if (name === "boom") throw new Error("x");
    return name === "echo" ? toolResult({ got: args }) : null;
  },
});

test("initialize negotiates the version and issues a session id", async () => {
  const r = await handleMessage(server(), { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } });
  assert.equal(r.status, 200);
  const body = r.body as { result: { protocolVersion: string; capabilities: { tools: unknown }; instructions: string } };
  assert.equal(body.result.protocolVersion, "2025-06-18");
  assert.ok(body.result.capabilities.tools);
  assert.equal(r.headers?.["Mcp-Session-Id"], "s-1");
  assert.equal(negotiateVersion("1999-01-01"), LATEST_VERSION);
  assert.equal(negotiateVersion("2025-11-25"), "2025-11-25");
});

test("notifications get 202 with no body; ping, tools/list and unknown methods answer correctly", async () => {
  assert.deepEqual(await handleMessage(server(), { jsonrpc: "2.0", method: "notifications/initialized" }), { status: 202, body: null });
  const ping = await handleMessage(server(), { jsonrpc: "2.0", id: "p", method: "ping" });
  assert.deepEqual((ping.body as { result: unknown }).result, {});
  const list = await handleMessage(server(), { jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal((list.body as { result: { tools: { name: string }[] } }).result.tools[0].name, "echo");
  const nope = await handleMessage(server(), { jsonrpc: "2.0", id: 3, method: "nope" });
  assert.equal((nope.body as { error: { code: number } }).error.code, -32601);
  const bad = await handleMessage(server(), { id: 4, method: "ping" });
  assert.equal(bad.status, 400);
});

test("tools/call runs the tool with structured output; unknown tools and bad args are errors; a throw is an isError result", async () => {
  const ok = await handleMessage(server(), { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "echo", arguments: { a: 1 } } });
  const res = (ok.body as { result: { structuredContent: unknown; content: { text: string }[] } }).result;
  assert.deepEqual(res.structuredContent, { got: { a: 1 } });
  assert.match(res.content[0].text, /"a": 1/);
  const unknown = await handleMessage(server(), { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "zzz" } });
  assert.equal((unknown.body as { error: { code: number } }).error.code, -32602);
  const badArgs = await handleMessage(server(), { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "echo", arguments: [1] } });
  assert.equal((badArgs.body as { error: { code: number } }).error.code, -32602);
  const boom = await handleMessage(server(), { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "boom" } });
  assert.equal((boom.body as { result: { isError: boolean } }).result.isError, true);
});

test("batches are answered one by one for older clients", async () => {
  const r = await handleMessage(server(), [{ jsonrpc: "2.0", id: 1, method: "ping" }, { jsonrpc: "2.0", method: "notifications/initialized" }]);
  assert.equal(r.status, 200);
  assert.equal((r.body as unknown[]).length, 1);
});

test("version header check and the sign-in challenge", () => {
  assert.equal(badVersionHeader(null), false);
  assert.equal(badVersionHeader("2025-06-18"), false);
  assert.equal(badVersionHeader("2030-01-01"), true);
  const h = wwwAuthenticate("https://era.example", false);
  assert.match(h, /^Bearer resource_metadata="https:\/\/era\.example\/\.well-known\/oauth-protected-resource\/api\/mcp"/);
  assert.match(wwwAuthenticate("https://era.example", true), /error="invalid_token"/);
});

test("media links: Drive and Dropbox become direct downloads; private hosts and other schemes are refused", () => {
  assert.equal(directMediaUrl("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing"), "https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOp&export=download&confirm=t");
  assert.equal(directMediaUrl("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp"), "https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOp&export=download&confirm=t");
  assert.equal(directMediaUrl("https://www.dropbox.com/s/abc/clip.mp4?dl=0"), "https://www.dropbox.com/s/abc/clip.mp4?raw=1");
  assert.equal(directMediaUrl("https://cdn.example.com/a/clip.mp4"), "https://cdn.example.com/a/clip.mp4");
  for (const bad of ["ftp://x/y.mp4", "http://localhost/a.mp4", "http://127.0.0.1/a.mp4", "http://10.0.0.1/a.mp4", "file:///etc/passwd", "https://user:pw@x.com/a.mp4", "not a url"]) {
    assert.equal(directMediaUrl(bad), null, bad);
  }
  assert.equal(fileNameFromUrl("https://x.com/a/My%20Clip.mov?x=1"), "My Clip.mov");
  assert.equal(fileNameFromUrl("https://x.com/download"), "imported.mp4");
});
