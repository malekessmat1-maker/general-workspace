#!/usr/bin/env node
/**
 * End-to-end probe of a real edit on a live Era deployment, as the probe account, through the same public API the chat
 * uses: upload → transcribe → plan → render. Prints the time of every step as JSON.
 *
 *   node scripts/probe/run.mjs --state STATE.json --clips a.mp4[,b.mp4…] [--base https://era.eraai.workers.dev]
 *        [--prompt "…"] [--no-render]
 *
 * STATE.json is a Playwright storage state signed in as the probe account (never a customer's). With PROBE_SECRET in
 * the environment, the probe account is first topped up through /api/internal/probe. Clips: scripts/probe/make-fixtures.sh
 * (synthetic speech over plain cards; no real person, no customer media).
 */
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import { chromium } from "playwright";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? "1" : all[i + 1]]] : acc), []),
);
const base = (args.base ?? "https://era.eraai.workers.dev").replace(/\/$/, "");
const clips = String(args.clips ?? "").split(",").filter(Boolean);
if (!args.state || !clips.length) {
  console.error("usage: run.mjs --state STATE.json --clips a.mp4[,b.mp4…]");
  process.exit(2);
}
const prompt = args.prompt ?? "Edit these clips into one short video with bold captions, a few pop-ups on the key words and background music. Keep it punchy.";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const timings = {};
const mark = (name, since) => (timings[name] = Math.round((Date.now() - since) / 100) / 10);

const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: args.state, extraHTTPHeaders: { origin: base, referer: `${base}/chat` } });
const api = ctx.request;
const json = async (res) => {
  const body = await res.json().catch(() => ({}));
  if (!res.ok()) throw new Error(`${res.url()} → ${res.status()} ${body.error ?? ""}`);
  return body;
};

try {
  if (process.env.PROBE_SECRET) {
    const r = await api.post(`${base}/api/internal/probe`, { headers: { authorization: `Bearer ${process.env.PROBE_SECRET}` }, data: { action: "topup" } });
    console.error("topup:", r.status(), await r.text());
  }

  // 1. Upload every clip in parallel, as the chat does.
  let since = Date.now();
  const keys = await Promise.all(
    clips.map(async (file) => {
      const size = statSync(file).size;
      const target = await json(await api.post(`${base}/api/uploads`, { data: { fileName: basename(file), contentType: "video/mp4", size, purpose: "footage" } }));
      const put = await fetch(target.target.url, { method: "PUT", headers: target.target.headers, body: readFileSync(file) });
      if (!put.ok) throw new Error(`upload of ${file} failed (${put.status})`);
      return { key: target.key, name: basename(file) };
    }),
  );
  mark("upload", since);

  // 2. Start the edit.
  since = Date.now();
  const body = { type: "export", kind: "caption_only", prompt, media: keys[0], ...(keys.length > 1 ? { clips: keys } : {}), uploadMs: timings.upload * 1000 };
  const started = await json(await api.post(`${base}/api/claude/jobs`, { data: body }));
  let job = started.job;
  const jobId = job.id;
  let transcribedAt = null;
  while (job.status === "running" || job.status === "queued") {
    await sleep(1000);
    job = (await json(await api.get(`${base}/api/claude/jobs/${jobId}`))).job;
    if (!job.transcribing && transcribedAt === null) transcribedAt = Date.now();
    if (Date.now() - since > 15 * 60_000) throw new Error("the edit didn't finish in 15 minutes");
  }
  if (transcribedAt) timings.transcribe = Math.round((transcribedAt - since) / 100) / 10;
  mark("plan_total", since);
  if (transcribedAt) timings.plan = Math.round((Date.now() - transcribedAt) / 100) / 10;
  const result = { job: jobId, status: job.status, error: job.error ?? null, clips: keys.length };
  if (job.status !== "succeeded") throw Object.assign(new Error(`edit ${job.status}: ${job.error ?? ""}`), { result });

  // 3. Render the plan.
  if (!args["no-render"]) {
    since = Date.now();
    let render = (await json(await api.post(`${base}/api/claude/renders`, { data: { jobId } }))).render;
    while (render && (render.status === "queued" || render.status === "rendering")) {
      await sleep(2000);
      render = (await json(await api.get(`${base}/api/claude/renders/${render.id}`))).render;
      if (Date.now() - since > 20 * 60_000) throw new Error("the render didn't finish in 20 minutes");
    }
    mark("render", since);
    result.render = render ? { status: render.status, bytes: render.bytes ?? null, error: render.error ?? null } : null;
  }
  mark("total", t0);
  console.log(JSON.stringify({ ok: true, ...result, timings }, null, 2));
} catch (err) {
  mark("total", t0);
  console.log(JSON.stringify({ ok: false, error: err.message, ...(err.result ?? {}), timings }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
