import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Sandbox } from "@vercel/sandbox";
import { serverRpc } from "@/lib/supabase/server";
import { MAX_FOOTAGE_SECONDS } from "./transcript";

/**
 * The `vercel` Era Box driver for transcription (see src/lib/box). Starts the transcription of one job in a Vercel Sandbox (a short-lived microVM on Era's own
 * Vercel project, authorised by the deployment's OIDC token). The sandbox runs
 * sandbox/transcribe/transcribe.py detached and reports back to Era's callback; nothing here
 * waits for it. Era stops the sandbox when the result arrives; its timeout is the backstop.
 *
 * Each job starts from the prepared snapshot (venv + both models; made with "Prepare transcriber"
 * in /admin/claude) when there is one, and otherwise installs everything first (about 20 seconds;
 * tested in a real sandbox on the default Ubuntu image, Python 3.14).
 *   TRANSCRIBE_VCPUS  optional, default 4 (2 GB of memory per vCPU)
 */

const DIR = join(process.cwd(), "sandbox", "transcribe");
const VENV = "/opt/era-transcribe";
const MODEL_DIR = "/opt/era-models";
const FILES = ["transcribe.py", "setup.sh", "requirements.txt"] as const;
/** Long enough for a 30-minute Arabic video on medium (about real time on CPU) plus set-up. */
const TIMEOUT_MS = 44 * 60 * 1000;

export const sandboxName = (jobId: string) => `transcribe-${jobId}`;
const vcpus = () => Math.min(8, Math.max(1, Number(process.env.TRANSCRIBE_VCPUS) || 4));

async function writeTranscriber(sandbox: Sandbox) {
  const contents = await Promise.all(FILES.map((f) => readFile(join(DIR, f))));
  await sandbox.writeFiles(FILES.map((f, i) => ({ path: `/vercel/sandbox/${f}`, content: contents[i], ...(f === "setup.sh" ? { mode: 0o755 } : {}) })));
}

async function snapshotId(): Promise<string | null> {
  return (await serverRpc<string | null>("server_claude_transcriber_snapshot", {}).catch(() => null)) || null;
}

export async function startSandboxTranscription(job: { id: string; token: string; baseUrl: string }): Promise<{ sandbox: string }> {
  const base = { name: sandboxName(job.id), resources: { vcpus: vcpus() }, timeout: TIMEOUT_MS, persistent: false, tags: { purpose: "transcribe" } };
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
    await writeTranscriber(sandbox);
    const url = job.baseUrl.replace(/\/$/, "");
    await sandbox.runCommand({
      cmd: "bash",
      args: ["-c", `${prepared ? "" : "/vercel/sandbox/setup.sh && "}${VENV}/bin/python /vercel/sandbox/transcribe.py`],
      sudo: true,
      detached: true,
      env: {
        MEDIA_URL: `${url}/api/claude/transcribe/${job.id}/media`,
        CALLBACK_URL: `${url}/api/claude/transcribe/${job.id}`,
        JOB_TOKEN: job.token,
        MODEL_DIR,
        VENV,
        MAX_SECONDS: String(MAX_FOOTAGE_SECONDS),
      },
    });
    return { sandbox: sandbox.name };
  } catch (err) {
    await sandbox.stop().catch(() => undefined);
    throw err;
  }
}

/** Stops a job's sandbox once its result is in (best effort; the timeout stops it otherwise). */
export async function stopSandbox(name: string | null | undefined): Promise<void> {
  if (!name || name === "mock") return;
  try {
    await (await Sandbox.get({ name })).stop();
  } catch {
    // Already stopped or gone.
  }
}

/**
 * Builds the prepared snapshot: a sandbox with the venv and both models installed, saved with no
 * expiry, so jobs start transcribing straight away. Takes under a minute. Returns the snapshot id.
 */
export async function prepareTranscriberSnapshot(): Promise<string> {
  const sandbox = await Sandbox.create({ name: `transcriber-prep-${Date.now()}`, resources: { vcpus: vcpus() }, timeout: 15 * 60 * 1000, persistent: false, tags: { purpose: "transcriber-prep" } });
  try {
    await writeTranscriber(sandbox);
    const setup = await sandbox.runCommand({ cmd: "bash", args: ["-c", "/vercel/sandbox/setup.sh && rm -rf /root/.cache/pip"], sudo: true, env: { MODEL_DIR, VENV } });
    if (setup.exitCode !== 0) throw new Error(`setup failed: ${(await setup.stderr()).slice(-300)}`);
    const snapshot = await sandbox.snapshot({ expiration: 0 }); // stops the sandbox
    return snapshot.snapshotId;
  } catch (err) {
    await sandbox.stop().catch(() => undefined);
    throw err;
  }
}
