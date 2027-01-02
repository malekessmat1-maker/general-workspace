import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { build, type Plugin } from "esbuild";
import { closedClaude } from "../src/lib/claude/client.ts";

/** The uses of Era's Claude key that were there before 2 January 2027. Each is called here with the key in place, and nothing may leave for an AI provider. */
const root = join(import.meta.dirname, "..");
const KEY = "sk-ant-test-0123456789abcdefghij";
const NAMES = ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "ANTHROPIC_AUTH_TOKEN"];

/** One server file as it is, with the sign-in, the plan and the database replaced. */
async function loaded(entry: string): Promise<Record<string, unknown>> {
  const stubs: Record<string, string> = {
    "server-only": "",
    "@/lib/account": "export const getAccount = async () => ({ id: 'u1', isAdmin: false });",
    "@/lib/plan-access": "export const requirePlanFeature = async () => null; export const planFeatureAllowed = async () => true;",
    "@/lib/supabase/server": "export const serverRpc = async () => null;",
    "next/server": "export const NextResponse = Response; export const after = () => {};",
  };
  const plugin: Plugin = {
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /.*/ }, (a) => (a.path in stubs ? { path: a.path, namespace: "stub" } : a.path.startsWith("@/") ? b.resolve("./" + a.path.slice(2), { resolveDir: join(root, "src"), kind: a.kind }) : undefined));
      b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ contents: stubs[a.path], loader: "js" }));
    },
  };
  const dir = mkdtempSync(join(root, "node_modules/.cache-old-paths-"));
  try {
    const out = join(dir, "m.mjs");
    await build({ entryPoints: [join(root, entry)], bundle: true, platform: "node", format: "esm", outfile: out, plugins: [plugin], logLevel: "silent", packages: "external" });
    return (await import(out)) as Record<string, unknown>;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Runs it with every old name of the key set, and gives back where it wanted to go. */
async function withKey(run: () => Promise<void>): Promise<string[]> {
  const went: string[] = [];
  const real = globalThis.fetch;
  const before = { ...process.env };
  for (const n of NAMES) process.env[n] = KEY;
  delete process.env.MOCK_CLAUDE;
  globalThis.fetch = (async (to: Request | URL | string) => {
    went.push(String(to instanceof Request ? to.url : to));
    throw new Error("no network in tests");
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = real;
    process.env = before;
  }
  return went;
}

const post = (path: string, body: unknown) => new Request(`http://localhost${path}`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost", host: "localhost" }, body: JSON.stringify(body) });

for (const [path, body] of [
  ["studio/plan", { prompt: "an edit of my talk with a voiceover", hasFootage: true }],
  ["generate-image", { userPrompt: "a red fox", useClaude: true }],
  ["generate-video-manifest", { videoIdea: "three tips for sleep", useClaude: true }],
] as const)
  test(`/api/${path} still answers, and sends the request to nobody`, async () => {
    const route = await loaded(`src/app/api/${path}/route.ts`);
    const went = await withKey(async () => {
      const r = await (route.POST as (r: Request) => Promise<Response>)(post(`/api/${path}`, body));
      assert.equal(r.status, 200, await r.clone().text());
      assert.ok(!(await r.text()).includes(KEY));
    });
    assert.deepEqual(went, []);
  });

test("where the old editor's own Claude stood, nothing is sent and nothing is billed", async () => {
  const went = await withKey(async () => {
    await assert.rejects(closedClaude.send({} as never), (e: Error & { billed?: string }) => e.billed === "none" && !/claude|anthropic|key/i.test(e.message));
    await assert.rejects(closedClaude.countTokens({} as never));
  });
  assert.deepEqual(went, []);
});

test("no other file reads a Claude key or can build a client", () => {
  const files = execFileSync("git", ["ls-files", "src", "worker.ts", "convex", "scripts", "sandbox", "next.config.ts"], { cwd: root, encoding: "utf8" }).split("\n").filter((f) => /\.(ts|tsx|js|mjs|cjs|json|sh|py)$/.test(f));
  assert.ok(files.length > 300);
  const text = new Map(files.map((f) => [f, readFileSync(join(root, f), "utf8")]));
  const having = (re: RegExp) => [...text].filter(([, t]) => re.test(t)).map(([f]) => f).sort();
  // the restricted chat looks at two names, and only to stay closed when one of them is set
  const chat = "src/lib/genesis/claude/ask.ts";
  assert.deepEqual(having(/env(?:\.|\[["'])(?:ANTHROPIC|CLAUDE)_/), [chat]);
  assert.deepEqual([...new Set(text.get(chat)!.match(/(?:ANTHROPIC|CLAUDE)_[A-Z_]+/g))].sort(), ["ANTHROPIC_BASE_URL", "ANTHROPIC_CUSTOM_HEADERS", "CLAUDE_API_KEY", "CLAUDE_CHAT"]);
  assert.deepEqual(having(/GENESIS_CLAUDE_API_KEY/), [chat]);
  assert.deepEqual(having(/^import (?!type).*["']@anthropic-ai\/sdk["']|(?:require|import)\(["']@anthropic-ai/m), ["src/lib/claude/client.ts", chat]);
  assert.deepEqual(having(/https:\/\/api\.anthropic\.com/), ["src/lib/claude/client.ts", chat]);
  // a live client is built only with a key that a customer saved for themselves
  assert.deepEqual(having(/createLiveClaude\(/), ["src/app/api/claude/byok/route.ts", "src/lib/claude/client.ts", "src/lib/claude/server.ts"]);
  assert.deepEqual([...text.get("src/lib/claude/server.ts")!.matchAll(/createLiveClaude\(([^)]*)\)/g)].map((m) => m[1]), ["key, undefined"]);
});
