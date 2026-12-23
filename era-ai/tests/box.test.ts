import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { MAX_UPLOAD_URL_SECONDS, presignJobUpload, renderOutputKey, type BucketSettings } from "../src/lib/box/presign.ts";
import { boxDriverName, boxUploadUnavailable, dockerBoxSettings, modalBoxSettings } from "../src/lib/box/select.ts";
import { base64 } from "../src/lib/box/encoding.ts";
import { CONTENT_HASH_HEADER, NONCE_HEADER, sign, SIGNATURE_HEADER, signedHeaders, TIMESTAMP_HEADER, verify } from "../src/lib/box/sign.ts";
import { abnormalEnd, containerSpec, JOB_ENV, loadConfig, validateJob } from "../box/runner/jobs.mjs";
import { sign as runnerSign, verifyRequest } from "../box/runner/sign.mjs";

const SECRET = "s".repeat(40);
/** Loads sign() from box/modal/app.py without importing modal (only the stdlib part is executed). */
const PY_SIGN = `
import sys
src = open(${JSON.stringify(fileURLToPath(new URL("../box/modal/app.py", import.meta.url)))}).read()
block = src[src.index("# --- signing (stdlib only) ---"):src.index("# --- end signing ---")]
ns = {}
exec("from __future__ import annotations\\n" + block, ns)
print(ns["sign"](*sys.argv[1:6], sys.argv[6].encode()))
`;

// ── Driver selection ────────────────────────────────────────────────────────

test("driver: explicit ERA_BOX_DRIVER wins, case-insensitive", () => {
  assert.equal(boxDriverName({ ERA_BOX_DRIVER: "docker", VERCEL: "1" }), "docker");
  assert.equal(boxDriverName({ ERA_BOX_DRIVER: "MODAL", ERA_BOX_URL: "http://runner:8080" }), "modal");
  assert.equal(boxDriverName({ ERA_BOX_DRIVER: " Vercel ", ERA_BOX_URL: "http://runner:8080" }), "vercel");
});

test("driver: defaults to vercel on Vercel and when nothing is set; off Vercel, modal then docker by which URL is set", () => {
  assert.equal(boxDriverName({ VERCEL: "1", ERA_BOX_URL: "http://runner:8080", ERA_BOX_MODAL_URL: "https://w--era-box-api.modal.run" }), "vercel");
  assert.equal(boxDriverName({}), "vercel");
  assert.equal(boxDriverName({ ERA_BOX_URL: "http://runner:8080" }), "docker");
  assert.equal(boxDriverName({ ERA_BOX_URL: "http://runner:8080", ERA_BOX_MODAL_URL: "https://w--era-box-api.modal.run" }), "modal");
});

test("driver: an unknown driver is an error, not a silent fallback", () => {
  assert.throws(() => boxDriverName({ ERA_BOX_DRIVER: "kubernetes" }), /must be "modal", "docker" or "vercel"/);
});

test("modal settings and upload readiness per driver", () => {
  assert.deepEqual(modalBoxSettings({ ERA_BOX_MODAL_URL: "https://w--era-box-api.modal.run/", ERA_BOX_SECRET: SECRET, ERA_BOX_CALLBACK_BASE: "https://era.eraai.workers.dev" }), {
    url: "https://w--era-box-api.modal.run", secret: SECRET, callbackBase: "https://era.eraai.workers.dev",
  });
  assert.match((modalBoxSettings({ ERA_BOX_SECRET: SECRET }) as { error: string }).error, /ERA_BOX_MODAL_URL/);
  const r2 = { R2_ACCOUNT_ID: "a", R2_ACCESS_KEY_ID: "k", R2_SECRET_ACCESS_KEY: "s", R2_BUCKET: "b" };
  assert.equal(boxUploadUnavailable("modal", { ERA_BOX_MODAL_URL: "https://w--era-box-api.modal.run", ERA_BOX_SECRET: SECRET, ...r2 }), null);
  assert.match(boxUploadUnavailable("modal", { ERA_BOX_MODAL_URL: "https://w--era-box-api.modal.run", ERA_BOX_SECRET: SECRET }) ?? "", /R2/);
  assert.match(boxUploadUnavailable("modal", r2) ?? "", /ERA_BOX_MODAL_URL/);
  assert.match(boxUploadUnavailable("vercel", r2) ?? "", /BLOB_READ_WRITE_TOKEN/);
  assert.equal(boxUploadUnavailable("vercel", { BLOB_READ_WRITE_TOKEN: "x" }), null);
});

test("base64 without Buffer matches Buffer, including large inputs", () => {
  const big = new Uint8Array(200_000).map((_, i) => i % 251);
  assert.equal(base64(big), Buffer.from(big).toString("base64"));
  assert.equal(base64(new Uint8Array()), "");
});

test("docker settings: needs an http(s) origin and a long secret", () => {
  assert.deepEqual(dockerBoxSettings({}), { error: "ERA_BOX_URL is not set" });
  assert.match((dockerBoxSettings({ ERA_BOX_URL: "runner:8080", ERA_BOX_SECRET: SECRET }) as { error: string }).error, /origin/);
  assert.match((dockerBoxSettings({ ERA_BOX_URL: "http://runner:8080", ERA_BOX_SECRET: "short" }) as { error: string }).error, /32/);
  assert.deepEqual(dockerBoxSettings({ ERA_BOX_URL: "http://era-box-runner:8080/", ERA_BOX_SECRET: SECRET, ERA_BOX_CALLBACK_BASE: "https://erai.app/" }), {
    url: "http://era-box-runner:8080", secret: SECRET, callbackBase: "https://erai.app",
  });
});

// ── Request signing ─────────────────────────────────────────────────────────

test("signing: the web app (WebCrypto), the runner and the Modal app compute the same signature", async () => {
  const body = JSON.stringify({ name: "render-abc-1", kind: "render" });
  const ours = await sign(SECRET, "post", "/v1/jobs", "1700000000", "ab".repeat(16), body);
  assert.equal(ours, runnerSign(SECRET, "POST", "/v1/jobs", "1700000000", "ab".repeat(16), body));
  // box/modal/app.py's sign(), run with the system python (skipped where there is none).
  const py = spawnSync("python3", ["-I", "-c", PY_SIGN, SECRET, "POST", "/v1/jobs", "1700000000", "ab".repeat(16), body], { encoding: "utf8" });
  if (py.error) return; // no python3 here
  assert.equal(py.status, 0, py.stderr);
  assert.equal(py.stdout.trim(), ours);
});

/** Runs box/modal/app.py's chunk_plan() alone (its defaults are passed in), with the system python. */
const PY_PLAN = `
import ast, json, sys
src = open(${JSON.stringify(fileURLToPath(new URL("../box/modal/app.py", import.meta.url)))}).read()
fn = next(n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef) and n.name == "chunk_plan")
ns = {"RENDER_CHUNK_S": 1.0, "RENDER_MAX_CHUNKS": 24, "RENDER_WHOLE_UNDER_S": 5.0}
exec(compile(ast.Module([fn], []), "app.py", "exec"), ns)
print(json.dumps([ns["chunk_plan"](*a) for a in json.loads(sys.argv[1])]))
`;

test("render chunks: every frame once, in order, in even parts; short videos whole", () => {
  const cases = [[557, 30], [1261, 30], [149, 30], [151, 30], [9000, 30], [0, 30], [1650, 30, 0]];
  const py = spawnSync("python3", ["-I", "-c", PY_PLAN, JSON.stringify(cases)], { encoding: "utf8" });
  if (py.error) return; // no python3 here
  assert.equal(py.status, 0, py.stderr);
  const plans = JSON.parse(py.stdout) as [number, number][][];
  cases.forEach(([frames], k) => {
    const plan = plans[k];
    if (frames === 0) return assert.deepEqual(plan, [[0, 0]]);
    assert.equal(plan[0][0], 0);
    assert.equal(plan.at(-1)![1], frames - 1);
    plan.slice(1).forEach(([a], i) => assert.equal(a, plan[i][1] + 1));
  });
  assert.equal(plans[0].length, 19); // 18.6 s: ceil(557 / 30)
  plans[0].forEach(([a, b]) => assert.ok(Math.abs(b - a + 1 - 557 / 19) <= 1));
  assert.deepEqual(plans[2], [[0, 148]]); // under 5 s: whole
  assert.equal(plans[3].length, 6);
  assert.equal(plans[4].length, 24); // at most 24 parts
  assert.deepEqual(plans[6], [[0, 1649]]); // chunk_s 0: always whole
});

test("signing: a signed request verifies on both sides", async () => {
  const now = 1_700_000_000_000;
  const body = '{"x":1}';
  const headers = await signedHeaders(SECRET, "POST", "/v1/jobs", body, now);
  assert.deepEqual(await verify(SECRET, "POST", "/v1/jobs", headers, body, now), { ok: true, nonce: headers[NONCE_HEADER] });
  assert.equal(verifyRequest(SECRET, "POST", "/v1/jobs", headers, Buffer.from(body), new Map(), now), null);
});

test("signing: another body, path, method, secret or a stale clock is refused", async () => {
  const now = 1_700_000_000_000;
  const headers = await signedHeaders(SECRET, "POST", "/v1/jobs", "{}", now);
  assert.equal(verifyRequest(SECRET, "POST", "/v1/jobs", headers, Buffer.from('{"evil":1}'), null, now), "bad-signature");
  assert.equal(verifyRequest(SECRET, "POST", "/v1/jobs/render-x", headers, Buffer.from("{}"), null, now), "bad-signature");
  assert.equal(verifyRequest(SECRET, "DELETE", "/v1/jobs", headers, Buffer.from("{}"), null, now), "bad-signature");
  assert.equal(verifyRequest("t".repeat(40), "POST", "/v1/jobs", headers, Buffer.from("{}"), null, now), "bad-signature");
  assert.equal(verifyRequest(SECRET, "POST", "/v1/jobs", headers, Buffer.from("{}"), null, now + 301_000), "stale");
  assert.deepEqual(await verify(SECRET, "POST", "/v1/jobs", headers, "{}", now - 301_000), { ok: false, reason: "stale" });
  assert.deepEqual(await verify(SECRET, "POST", "/v1/jobs", headers, "{ }", now), { ok: false, reason: "bad-signature" });
  assert.equal(verifyRequest(SECRET, "POST", "/v1/jobs", { ...headers, [SIGNATURE_HEADER]: undefined }, Buffer.from("{}"), null, now), "missing");
  assert.equal(verifyRequest(SECRET, "POST", "/v1/jobs", { ...headers, [TIMESTAMP_HEADER]: "soon" }, Buffer.from("{}"), null, now), "missing");
});

test("signing: the runner refuses a replayed request (same nonce)", async () => {
  const now = 1_700_000_000_000;
  const seen = new Map<string, number>();
  const headers = await signedHeaders(SECRET, "GET", "/v1/image", "", now);
  assert.equal(verifyRequest(SECRET, "GET", "/v1/image", headers, Buffer.alloc(0), seen, now), null);
  assert.equal(verifyRequest(SECRET, "GET", "/v1/image", headers, Buffer.alloc(0), seen, now + 1000), "replayed");
});

test("signing: each request states its body's hash, and the signature covers it", async () => {
  const now = 1_700_000_000_000;
  const sha = (b: string) => createHash("sha256").update(b).digest("hex");
  const body = JSON.stringify({ kind: "render", files: [{ path: "spec.json", data: "e30=" }] });
  const post = await signedHeaders(SECRET, "POST", "/v1/jobs", body, now);
  assert.equal(post[CONTENT_HASH_HEADER], sha(body));
  // The same signature as one made from the body itself, so receivers that ignore the header are unaffected.
  assert.equal(post[SIGNATURE_HEADER], await sign(SECRET, "POST", "/v1/jobs", post[TIMESTAMP_HEADER], post[NONCE_HEADER], body));
  assert.equal(verifyRequest(SECRET, "POST", "/v1/jobs", post, Buffer.from(body), null, now), null);
  const get = await signedHeaders(SECRET, "GET", "/v1/image", "", now);
  assert.equal(get[CONTENT_HASH_HEADER], sha("")); // GET and DELETE carry no body
});

test("signing: refuses to sign with a short secret", async () => {
  await assert.rejects(signedHeaders("short", "GET", "/v1/image"), /32/);
});

// ── Presigned upload ────────────────────────────────────────────────────────

const r2: BucketSettings = {
  bucket: "era-results", region: "auto", endpoint: "https://acct.r2.cloudflarestorage.com", forcePathStyle: false,
  accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret-example-not-real",
};

test("presign: one key, content type signed in, at most 50 minutes", async () => {
  const key = renderOutputKey("user-1", "render-9", 2);
  assert.equal(key, "results/user-1/renders/render-9-2.mp4");
  const { url, contentType } = await presignJobUpload(r2, { key, contentType: "video/mp4", expiresInSeconds: 99_999 });
  const u = new URL(url);
  assert.equal(u.hostname, "era-results.acct.r2.cloudflarestorage.com");
  assert.equal(decodeURIComponent(u.pathname), `/${key}`);
  assert.equal(u.searchParams.get("X-Amz-Expires"), String(MAX_UPLOAD_URL_SECONDS));
  assert.ok(MAX_UPLOAD_URL_SECONDS <= 50 * 60);
  assert.deepEqual(u.searchParams.get("X-Amz-SignedHeaders")?.split(";").sort(), ["content-type", "host"]);
  assert.equal(contentType, "video/mp4");
  assert.ok(!url.includes(r2.secretAccessKey), "the secret key never appears in the URL");
});

test("presign: path-style S3 endpoints keep the bucket in the path", async () => {
  const { url } = await presignJobUpload({ ...r2, endpoint: "http://minio:9000", forcePathStyle: true }, { key: "results/u/renders/r-1.mp4", contentType: "video/mp4" });
  assert.equal(new URL(url).pathname, "/era-results/results/u/renders/r-1.mp4");
});

test("presign: refuses keys outside results/<user>/ and odd content types", async () => {
  for (const key of ["uploads/u/x.mp4", "results/u/../v/x.mp4", "results//x.mp4", "results/u/a b.mp4", "/results/u/x.mp4"]) {
    await assert.rejects(presignJobUpload(r2, { key, contentType: "video/mp4" }), /outside results/, key);
  }
  await assert.rejects(presignJobUpload(r2, { key: "results/u/x.mp4", contentType: "video/mp4\r\nx-amz-acl: public-read" }), /content type/);
});

// ── Runner: job validation and the container it starts ──────────────────────

const config = loadConfig({ ERA_BOX_SECRET: SECRET });
const renderBody = () => ({
  name: "render-abc-1",
  kind: "render",
  timeoutSeconds: 2640,
  files: [{ path: "spec.json", data: Buffer.from("{}").toString("base64") }, { path: "assets/generated-0.png", data: "iVBO" }],
  env: { CALLBACK_URL: "https://erai.app/api/claude/renders/abc/callback", JOB_TOKEN: "t".repeat(30), UPLOAD_URL: "https://b.r2.cloudflarestorage.com/k?X-Amz-Signature=1", UPLOAD_KEY: "results/u/renders/abc-1.mp4" },
});

test("runner config: defaults (2 jobs, 3 CPUs / 6 GB render, 2 CPUs / 6 GB transcribe, work files on disk) and env overrides", () => {
  assert.equal(config.maxJobs, 2);
  assert.deepEqual(config.limits.render, { cpus: 3, memory: 6 * 1024 ** 3 });
  assert.deepEqual(config.limits.transcribe, { cpus: 2, memory: 6 * 1024 ** 3 });
  assert.equal(config.scratch, "disk");
  const c = loadConfig({ ERA_BOX_SECRET: SECRET, ERA_BOX_MAX_JOBS: "1", ERA_BOX_RENDER_CPUS: "4", ERA_BOX_RENDER_MEMORY: "8g" });
  assert.equal(c.maxJobs, 1);
  assert.deepEqual(c.limits.render, { cpus: 4, memory: 8 * 1024 ** 3 });
  assert.throws(() => loadConfig({}), /ERA_BOX_SECRET/);
  assert.throws(() => loadConfig({ ERA_BOX_SECRET: SECRET, ERA_BOX_JOBS_DIR: "jobs" }), /absolute/);
});

test("runner: accepts a well-formed render", () => {
  const { job, error } = validateJob(renderBody(), config);
  assert.equal(error, undefined);
  assert.equal(job?.files.length, 2);
});

test("runner: refuses env outside the allowlist, bad names, traversal and oversize jobs", () => {
  const bad = (patch: Record<string, unknown>) => validateJob({ ...renderBody(), ...patch }, config).error ?? "";
  assert.match(bad({ env: { ...renderBody().env, LD_PRELOAD: "/job/x.so" } }), /not allowed/);
  assert.match(bad({ env: { ...renderBody().env, R2_SECRET_ACCESS_KEY: "x" } }), /not allowed/);
  assert.match(bad({ env: { ...renderBody().env, CALLBACK_URL: "file:///etc/passwd" } }), /http/);
  assert.match(bad({ env: { ...renderBody().env, UPLOAD_URL: undefined } }), /must be a short|required/);
  assert.match(bad({ name: "transcribe-abc" }), /invalid job name/);
  assert.match(bad({ name: "render-../../etc" }), /invalid job name/);
  assert.match(bad({ kind: "shell" }), /kind/);
  assert.match(bad({ timeoutSeconds: 99_999 }), /timeoutSeconds/);
  for (const path of ["../spec.json", "assets/../../x", "/etc/passwd", ".hidden", "a/./b"]) {
    assert.match(bad({ files: [{ path: "spec.json", data: "" }, { path, data: "" }] }), /invalid file path/, path);
  }
  assert.match(bad({ files: [{ path: "x.json", data: "" }] }), /spec.json/);
  assert.match(bad({ files: [{ path: "spec.json", data: Buffer.alloc(33 * 1024 * 1024).toString("base64") }] }), /too large/);
  assert.ok(!JOB_ENV.render.some((k: string) => /SECRET|KEY_ID|ACCESS|CONVEX|DATABASE/.test(k)));
});

test("runner: each job is a locked-down container with only its inputs, read-only", () => {
  const { job } = validateJob(renderBody(), config);
  assert.ok(job);
  const spec = containerSpec(job, config, "/var/lib/era-box/jobs/render-abc-1/in");
  const h = spec.HostConfig;
  assert.equal(spec.Image, "era-box:latest");
  assert.deepEqual(spec.Cmd, ["render"]);
  assert.equal(spec.User, "10001:10001");
  assert.equal(h.AutoRemove, false); // the runner removes it, once it has seen how it ended
  assert.equal(h.ReadonlyRootfs, true);
  assert.equal(h.Privileged, false);
  assert.deepEqual(h.CapDrop, ["ALL"]);
  assert.ok(h.SecurityOpt.includes("no-new-privileges:true"));
  assert.equal(h.NanoCpus, 3e9);
  assert.equal(h.Memory, 6 * 1024 ** 3);
  assert.equal(h.MemorySwap, h.Memory);
  assert.ok(h.PidsLimit > 0);
  assert.equal(h.NetworkMode, "era-box-jobs");
  assert.deepEqual(h.Binds, ["/var/lib/era-box/jobs/render-abc-1/in:/job:ro"]);
  assert.deepEqual(h.Mounts, [{ Type: "volume", Target: "/work" }]); // its own volume, deleted with it
  assert.ok(!Object.keys(h.Tmpfs).includes("/work"));
  assert.ok(!JSON.stringify(spec).includes("docker.sock"));
  assert.ok(!JSON.stringify(spec).includes(SECRET));
  assert.ok(spec.Env.includes("SPEC_PATH=/job/spec.json"));

  const t = validateJob({ name: "transcribe-abc", kind: "transcribe", timeoutSeconds: 600, env: { MEDIA_URL: "https://erai.app/m", CALLBACK_URL: "https://erai.app/c", JOB_TOKEN: "x".repeat(30) } }, config);
  assert.ok(t.job);
  const ts = containerSpec(t.job, config, "/in");
  assert.equal(ts.HostConfig.NanoCpus, 2e9);
  assert.equal(ts.HostConfig.Memory, 6 * 1024 ** 3);

  const memory = containerSpec(job, loadConfig({ ERA_BOX_SECRET: SECRET, ERA_BOX_SCRATCH: "tmpfs" }), "/in");
  assert.deepEqual(memory.HostConfig.Mounts, []);
  assert.ok(Object.keys(memory.HostConfig.Tmpfs).includes("/work"));
});

test("runner: reports only the ends a job couldn't report itself", () => {
  assert.equal(abnormalEnd({ timedOut: false, stopped: true, exitCode: 137 }), null);
  assert.match(abnormalEnd({ timedOut: true, stopped: false, exitCode: 137 }) ?? "", /out of time/);
  assert.match(abnormalEnd({ timedOut: false, stopped: false, exitCode: 137 }) ?? "", /memory/);
  assert.equal(abnormalEnd({ timedOut: false, stopped: false, exitCode: 0 }), null);
  assert.match(abnormalEnd({ timedOut: false, stopped: false, exitCode: 1 }) ?? "", /failed/); // a crash before reporting must not hang the edit
  assert.match(abnormalEnd({ timedOut: false, stopped: false, exitCode: 139 }) ?? "", /exit 139/);
  assert.equal(abnormalEnd({ timedOut: true, exitCode: 0 }), null); // it got its result out just in time
  assert.match(abnormalEnd({ exitCode: 4 }) ?? "", /couldn't be sent/);
  assert.match(abnormalEnd({ noSpace: true, exitCode: 137, oom: false }) ?? "", /out of space/);
  assert.match(abnormalEnd({ exitCode: 137, oom: true }) ?? "", /memory/);
  for (const end of [{ exitCode: 137, oom: false }, { exitCode: 143 }, { exitCode: 255 }, { exitCode: null }]) assert.match(abnormalEnd(end) ?? "", /interrupted/);
});

test("runner image: has every file server.mjs needs, and none is held back by .dockerignore", () => {
  const read = (file: string) => readFileSync(new URL(`../box/runner/${file}`, import.meta.url), "utf8");
  const needed = new Set(["package.json", "server.mjs"]);
  for (const file of needed) if (file.endsWith(".mjs")) for (const [, name] of read(file).matchAll(/from "\.\/([\w-]+\.mjs)"/g)) needed.add(name);
  const copied = /^COPY (.+) \.\/$/m.exec(read("Dockerfile"))?.[1].split(" ") ?? [];
  const allowed = read(".dockerignore").split("\n").filter((line) => line.startsWith("!")).map((line) => line.slice(1));
  assert.deepEqual([...needed].sort(), [...copied].sort());
  assert.deepEqual([...needed].filter((file) => !allowed.includes(file)), []);
});
