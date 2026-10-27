import "server-only";
import { after } from "next/server";
import { serverRpc } from "@/lib/supabase/server";
import { getStorage } from "@/lib/storage";
import { openStoredFile } from "@/lib/storage/read";
import type { EpochHook } from "@/lib/claude/service";
import { createEpochClient } from "./client";
import { createEpochPlanner, parseMode, type EpochMode, type EpochPlanner, type EpochRun, type FootageFile } from "./planner";

/**
 * Epoch is on when EPOCH_API_URL and EPOCH_SERVICE_TOKEN are set (the token must match Epoch's own
 * EPOCH_SERVICE_TOKEN). EPOCH_MODE sets everyone's default (off | shadow | on, default off); /admin can set
 * one user to another mode. Without the two settings Era runs on Claude exactly as before.
 */
export function epochConfig(): { url: string; token: string; mode: EpochMode } | null {
  const url = process.env.EPOCH_API_URL?.trim();
  const token = process.env.EPOCH_SERVICE_TOKEN?.trim();
  if (!url || !token || !/^https?:\/\//.test(url)) return null;
  return { url, token, mode: parseMode(process.env.EPOCH_MODE) };
}

/** Footage read front to back, one part at a time (the upload asks for parts in order). */
async function footage(key: string): Promise<FootageFile | null> {
  const storage = getStorage();
  const size = storage ? await storage.objectSize(key).catch(() => null) : null;
  if (!size) return null;
  let opened: Awaited<ReturnType<typeof openStoredFile>> = null;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let pos = 0;
  let pending = new Uint8Array(0);
  return {
    name: key.split("/").pop() ?? "footage.mp4",
    size,
    contentType: "video/mp4",
    async read(start, end) {
      if (start !== pos) throw new Error("footage is read in order");
      if (!reader) {
        opened = await openStoredFile(key);
        if (!opened) throw new Error("the footage is no longer stored");
        reader = opened.stream.getReader() as ReadableStreamDefaultReader<Uint8Array>;
      }
      const want = end - start;
      const chunks: Uint8Array[] = [pending];
      let have = pending.length;
      while (have < want) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        have += value.length;
      }
      const all = new Uint8Array(have);
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      pending = all.slice(want);
      pos = end;
      return all.slice(0, want);
    },
  };
}

let cached: { key: string; planner: EpochPlanner } | null = null;

export function getEpochPlanner(): EpochPlanner | null {
  const cfg = epochConfig();
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.mode}`;
  if (cached?.key === key) return cached.planner;
  const planner = createEpochPlanner({
    client: createEpochClient({ url: cfg.url, token: cfg.token }),
    defaultMode: cfg.mode,
    userMode: async (userId) => parseModeOrNull(await serverRpc<string | null>("server_epoch_mode", { p_user_id: userId })),
    footage,
    record: (run: EpochRun) => serverRpc("server_epoch_record_run", { p_run: run }),
    runFor: (jobId) => serverRpc<EpochRun | null>("server_epoch_run", { p_job_id: jobId }),
  });
  cached = { key, planner };
  return planner;
}

function parseModeOrNull(v: string | null): EpochMode | null {
  return v === "off" || v === "shadow" || v === "on" ? v : null;
}

/** The hook the Claude service calls. Shadow runs happen after the response is sent (they can take minutes). */
export function epochHook(): EpochHook | undefined {
  const planner = getEpochPlanner();
  if (!planner) return undefined;
  return {
    applies: (job) => planner.applies(job),
    modeFor: (userId) => planner.modeFor(userId),
    plan: (job) => planner.plan(job),
    shadow(job) {
      const run = () => planner.shadow(job).catch((err) => console.error("[epoch] shadow run failed:", (err as Error).message));
      try {
        after(run);
      } catch {
        void run(); // outside a request (scripts, tests): run it without waiting
      }
    },
  };
}

/** Called when a render of an export starts: if Epoch planned it, Epoch hears it was exported (opt-in learning). */
export function epochExported(exportJobId: string, userId: string): void {
  const planner = getEpochPlanner();
  if (!planner) return;
  const run = () => planner.exported(exportJobId, userId, () => serverRpc<boolean>("server_epoch_mark_final", { p_job_id: exportJobId }));
  try {
    after(run);
  } catch {
    void run();
  }
}

export async function epochAdminStatus() {
  const cfg = epochConfig();
  if (!cfg) return { configured: false as const };
  const healthy = await createEpochClient({ url: cfg.url, token: cfg.token }).health();
  const summary = await serverRpc<Record<string, unknown>>("server_epoch_summary", {}).catch(() => null);
  return { configured: true as const, url: cfg.url, mode: cfg.mode, healthy, summary };
}
