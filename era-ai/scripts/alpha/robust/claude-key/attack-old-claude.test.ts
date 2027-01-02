import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import http from "node:http";
import https from "node:https";
import test from "node:test";
import { build, type Plugin } from "esbuild";

/** Attacks on the closed old editor: its real service, store and engine client, every old key in place, the engine down. Nothing may reach an AI provider. */
const root = join(import.meta.dirname, "..");
const KEY = "sk-ant-test-0123456789abcdefghij";
const went: string[] = [], said: string[] = [], finished: Record<string, unknown>[] = [];
const box = globalThis as unknown as Record<string, unknown>;

async function service(): Promise<{ getClaudeService(): { runQueued(n: number): Promise<unknown[]>; submit(r: unknown): Promise<unknown> } | null }> {
  const stubs: Record<string, string> = {
    "server-only": "",
    "@/lib/account": "export const getAccount = async () => ({ id: 'u1', isAdmin: false });",
    "@/lib/supabase/server": "export const serverRpc = (n, a) => globalThis.attackRpc(n, a);",
    "next/server": "export const NextResponse = Response; export const after = (f) => { void (typeof f === 'function' ? f() : f); };",
  };
  // sign-in and server-side pages: not part of this path, and not loadable outside Next
  const empty = (path: string) => path.startsWith("@convex-dev/auth") || path.startsWith("next/") && path !== "next/server";
  const plugin: Plugin = { name: "s", setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => (a.path in stubs || empty(a.path) ? { path: a.path, namespace: "stub" } : a.path.startsWith("@/") ? b.resolve("./" + a.path.slice(2), { resolveDir: join(root, "src"), kind: a.kind }) : undefined));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ contents: stubs[a.path] ?? "module.exports = new Proxy({}, { get: () => () => null });", loader: "js" }));
  } };
  const dir = mkdtempSync(join(root, "node_modules/.cache-attack-"));
  try {
    await build({ entryPoints: [join(root, "src/lib/claude/server.ts")], bundle: true, platform: "node", format: "esm", outfile: join(dir, "m.mjs"), plugins: [plugin], logLevel: "error", packages: "external", loader: { ".json": "json" } });
    return await import(join(dir, "m.mjs"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const words = "SECRETWORDS of the customer";
const job = (id: string, more: Record<string, unknown> = {}) => ({
  id, user_id: "00000000-0000-4000-8000-000000000001", job_type: "export", kind: "export", model: "claude-sonnet-4-5", status: "processing", byok: false, est_cost_usd: 0.5, created_at: new Date().toISOString(), finished_at: null,
  transcript_status: "ready", parent_job_id: null, previews: [],
  input: { prompt: "cut my talk", transcript: words, frames: ["data:image/jpeg;base64,/9j/4AAQ"], words: [{ w: words, s: 0, e: 1 }], media: { key: "uploads/u1/a.mp4", name: "a.mp4" } }, ...more,
});

for (const mode of ["on", "shadow", "off"])
  test(`queued jobs of every kind, the engine down, EPOCH_MODE=${mode}`, async () => {
    went.length = said.length = finished.length = 0;
    Object.assign(process.env, { ANTHROPIC_API_KEY: KEY, CLAUDE_API_KEY: KEY, ANTHROPIC_AUTH_TOKEN: KEY, ANTHROPIC_BASE_URL: "https://elsewhere.example", GENESIS_CLAUDE_API_KEY: KEY, EPOCH_API_URL: "https://engine.example", EPOCH_SERVICE_TOKEN: "t".repeat(40), EPOCH_MODE: mode, ERA_RENDER_AHEAD: "0" });
    delete process.env.MOCK_CLAUDE;
    const jobs = [job("a"), job("b", { job_type: "analysis" }), job("c", { job_type: "revision", parent_job_id: "a" }), job("d", { byok: true }), job("e", { input: { prompt: "a launch film for my app" } })];
    box.attackRpc = async (n: string, a: Record<string, unknown>) => {
      if (n === "server_claude_claim_queued") return jobs;
      if (n === "server_claude_finish_job") { finished.push(a); return { job: { ...jobs.find((j) => j.id === a.p_job_id), status: a.p_ok ? "succeeded" : "failed", finished_at: new Date().toISOString(), output: a.p_output, error: a.p_error } }; }
      return null;
    };
    const real = { fetch: globalThis.fetch, h: http.request, s: https.request, e: console.error, i: console.info, l: console.log };
    globalThis.fetch = (async (to: Request | URL | string) => { went.push(String(to instanceof Request ? to.url : to)); throw new Error("down"); }) as typeof fetch;
    for (const m of [http, https]) (m as { request: unknown }).request = (...a: unknown[]) => { went.push(JSON.stringify(a[0])); throw new Error("down"); };
    for (const k of ["error", "info", "log"] as const) console[k] = (...a: unknown[]) => void said.push(a.map(String).join(" "));
    try {
      const s = (await service()).getClaudeService();
      if (mode === "off") assert.equal(s, null);
      else await s!.runQueued(5);
    } finally {
      globalThis.fetch = real.fetch; http.request = real.h; https.request = real.s;
      console.error = real.e; console.info = real.i; console.log = real.l;
    }
    const strange = went.filter((u) => !u.startsWith("https://engine.example"));
    assert.deepEqual(strange, []);
    if (mode !== "off") assert.equal(finished.length, 5, JSON.stringify(finished.map((f) => f.p_job_id)));
    for (const f of finished) { assert.equal(f.p_ok, false); assert.equal(Number(f.p_cost_usd), 0, JSON.stringify(f)); }
    const all = JSON.stringify([said, finished]);
    assert.ok(!all.includes(KEY), "the key was told"); assert.ok(!all.includes("SECRETWORDS"), "the customer's words were told");
    assert.ok(!said.some((x) => /Claude plans instead/.test(x)), "the log says that Claude plans, which is not true any more");
  });
