import "server-only";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Sandbox } from "@vercel/sandbox";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { withGeneratedImages } from "@/lib/box/render-inputs";
import { renderOutputKey } from "@/lib/box/presign";
import { serverRpc } from "@/lib/supabase/server";
import type { RenderSpec } from "../../../sandbox/render/src/types";

/**
 * The `vercel` Era Box driver for renders (see src/lib/box). Starts one render in a Vercel Sandbox (the same set-up as transcription: Era's own Vercel project,
 * authorised by the deployment's OIDC token). The sandbox runs sandbox/render/render.mjs detached and
 * reports back to Era; nothing here waits for it. Era stops the sandbox when the result arrives; the
 * timeout is the backstop.
 *
 * Each render starts from the prepared snapshot (Chrome, Remotion, ffmpeg and the bundle; made with
 * "Prepare renderer" in /admin/claude) when there is one, and otherwise installs everything first
 * (a few minutes; the snapshot avoids that).
 *   RENDER_VCPUS  optional, default 4, max 8 (2 GB of memory per vCPU). Hobby allows 4.
 *
 * The output goes straight from the sandbox to the private Blob store with a client token that can
 * only write one path (results/<user>/renders/<render>-<attempt>.mp4), video/mp4, for 50 minutes.
 * The sandbox never sees BLOB_READ_WRITE_TOKEN or any other secret.
 */

const DIR = join(process.cwd(), "sandbox", "render");
const APP = "/opt/era-render";
/** Under Hobby's 45-minute session cap; the longest output (8 minutes, MAX_RENDER_SECONDS) needs well under it on 4 vCPUs. */
const TIMEOUT_MS = 44 * 60 * 1000;
const MAX_OUTPUT_BYTES = 4 * 1024 ** 3;

export const renderSandboxName = (renderId: string, attempt: number) => `render-${renderId}-${attempt}`;
export const renderVcpus = () => {
  const n = Math.min(8, Math.max(1, Number(process.env.RENDER_VCPUS) || 4));
  return n === 1 ? 1 : n - (n % 2); // 1 or an even number
};
export { renderOutputKey };

async function renderFiles(): Promise<{ path: string; content: Buffer; mode?: number }[]> {
  const top = ["package.json", "setup.sh", "render.mjs", "launch-audio.mjs", "launch-moves.mjs"];
  // The composition (.ts/.tsx), the plain modules render.mjs imports (.mjs), src/engines (the Rushes copies) and
  // src/kit/rushes-kit.js (the motion templates, imported by Main.tsx: without it the composition doesn't bundle).
  const src = (await readdir(join(DIR, "src"), { recursive: true })).filter((f) => /\.(ts|tsx|mjs|js)$/.test(f) && !/\.d\.(m?ts)$/.test(f));
  // readdir gives back-slashes on Windows; the sandbox is Linux.
  const files = [...top, ...src.map((f) => `src/${f.replaceAll("\\", "/")}`)];
  const contents = await Promise.all(files.map((f) => readFile(join(DIR, f))));
  return files.map((f, i) => ({ path: `/vercel/sandbox/render/${f}`, content: contents[i], ...(f === "setup.sh" ? { mode: 0o755 } : {}) }));
}

async function snapshotId(): Promise<string | null> {
  return (await serverRpc<string | null>("server_claude_renderer_snapshot", {}).catch(() => null)) || null;
}

export async function startSandboxRender(r: {
  id: string; userId: string; attempt: number; token: string; baseUrl: string; spec: RenderSpec; hasMedia: boolean;
}): Promise<{ sandbox: string }> {
  const rw = process.env.BLOB_READ_WRITE_TOKEN;
  if (!rw) throw new Error("BLOB_READ_WRITE_TOKEN is not set");
  const pathname = renderOutputKey(r.userId, r.id, r.attempt);
  const blobToken = await generateClientTokenFromReadWriteToken({
    token: rw, pathname, allowedContentTypes: ["video/mp4"], maximumSizeInBytes: MAX_OUTPUT_BYTES,
    validUntil: Date.now() + 50 * 60 * 1000, addRandomSuffix: false, allowOverwrite: true,
  });

  const base = { name: renderSandboxName(r.id, r.attempt), resources: { vcpus: renderVcpus() }, timeout: TIMEOUT_MS, persistent: false, tags: { purpose: "render" } };
  const snap = await snapshotId();
  let sandbox: Sandbox;
  let prepared = false;
  try {
    sandbox = snap ? await Sandbox.create({ ...base, source: { type: "snapshot", snapshotId: snap } }) : await Sandbox.create(base);
    prepared = Boolean(snap);
  } catch (err) {
    if (!snap) throw err;
    sandbox = await Sandbox.create(base); // the snapshot is gone or unusable: install instead
  }
  try {
    const { spec, files: assets } = await withGeneratedImages(r.spec, "/vercel/sandbox/render/assets/", `${APP}/assets`);
    await sandbox.writeFiles([...(await renderFiles()), ...assets.map((f) => ({ path: f.path, content: Buffer.from(f.content) })), { path: "/vercel/sandbox/render/spec.json", content: Buffer.from(JSON.stringify(spec)) }]);
    const url = r.baseUrl.replace(/\/$/, "");
    // With the snapshot, only the source files are refreshed (render.mjs rebundles if the composition changed).
    const install = prepared ? `cp -r /vercel/sandbox/render/. ${APP}/` : `APP=${APP} /vercel/sandbox/render/setup.sh`;
    await sandbox.runCommand({
      cmd: "bash",
      args: ["-c", `${install} && cd ${APP} && node render.mjs`],
      sudo: true,
      detached: true,
      env: {
        SPEC_PATH: "/vercel/sandbox/render/spec.json",
        ...(r.hasMedia ? { MEDIA_URL: `${url}/api/claude/renders/${r.id}/media` } : {}),
        CALLBACK_URL: `${url}/api/claude/renders/${r.id}/callback`,
        PROGRESS_URL: `${url}/api/claude/renders/${r.id}/progress`,
        JOB_TOKEN: r.token,
        BLOB_TOKEN: blobToken,
        BLOB_PATHNAME: pathname,
        VCPUS: String(renderVcpus()),
      },
    });
    return { sandbox: sandbox.name };
  } catch (err) {
    await sandbox.stop().catch(() => undefined);
    throw err;
  }
}

/** Stops a render's sandbox once its result is in (best effort; the timeout stops it otherwise). */
export async function stopRenderSandbox(name: string | null | undefined): Promise<void> {
  if (!name || name === "mock") return;
  try {
    await (await Sandbox.get({ name })).stop();
  } catch {
    // Already stopped or gone.
  }
}

/**
 * Builds the prepared snapshot: a sandbox with Chrome's libraries, Remotion, ffmpeg, Chrome Headless
 * Shell and the composition bundle, saved with no expiry. Returns the snapshot id.
 */
export async function prepareRendererSnapshot(): Promise<string> {
  const sandbox = await Sandbox.create({ name: `renderer-prep-${Date.now()}`, resources: { vcpus: renderVcpus() }, timeout: 20 * 60 * 1000, persistent: false, tags: { purpose: "renderer-prep" } });
  try {
    await sandbox.writeFiles(await renderFiles());
    const setup = await sandbox.runCommand({ cmd: "bash", args: ["-c", `APP=${APP} /vercel/sandbox/render/setup.sh && (npm cache clean --force >/dev/null 2>&1 || true)`], sudo: true });
    if (setup.exitCode !== 0) throw new Error(`setup failed: ${(await setup.stderr()).slice(-300)}`);
    const snapshot = await sandbox.snapshot({ expiration: 0 }); // stops the sandbox
    return snapshot.snapshotId;
  } catch (err) {
    await sandbox.stop().catch(() => undefined);
    throw err;
  }
}
