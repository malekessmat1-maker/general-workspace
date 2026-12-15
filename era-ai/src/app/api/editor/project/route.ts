import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { brollKeyFor } from "@/lib/claude/broll";
import { clipKeyFor } from "@/lib/claude/clips";
import { openOverlays, overlayState, startOverlays, wantsOverlays, type OverlayState } from "@/lib/export/overlays";
import { projectZip } from "@/lib/export/package";
import type { TarReader } from "@/lib/export/tar";
import type { ProjectMedia } from "@/lib/export/timeline";
import { jsonError, limit } from "@/lib/http";
import { isRowId } from "@/lib/ids";
import { planFeatureAllowed, upgradeBody } from "@/lib/plan-access";
import { getRenderService, renderStore } from "@/lib/render/server";
import { effectiveStatus } from "@/lib/render/status";
import { renderNotInstalled } from "@/lib/render/supabase-store";
import { openStoredFile } from "@/lib/storage/read";
import { isOwnClipKey, isOwnVoiceoverKey } from "@/lib/studio/media";
import { exportUsed } from "@/lib/training/server";

export const maxDuration = 300;

const FETCH_TIMEOUT_MS = 30_000;

/**
 * The editable project of one plan (an export, a revision or a hand edit): a zip with the edit as a Premiere Pro /
 * DaVinci Resolve / Final Cut Pro timeline (FCPXML, xmeml, EDL), captions.srt, a README, licences and every media
 * file the timeline uses (lib/export). Streamed, so long videos don't sit in memory. Plan-gated like 4K exports.
 *   GET ?jobId=…           the zip
 *   GET ?jobId=…&check=1   { ok, hasRender, overlays } without building it. The button asks first: for the upgrade
 *                          message, and so the transparent overlays (motion graphics and text pops as ProRes 4444,
 *                          drawn by Era Box only now, lib/export/overlays.ts) are started and waited for. overlays is
 *                          "ready", "preparing" (ask again), or "none" / "failed" / "unavailable" (the project uses
 *                          clips of the finished video instead).
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const params = new URL(req.url).searchParams;
  const jobId = params.get("jobId");
  if (!isRowId(jobId)) return jsonError(400, "Say which edit.");
  if (!(await planFeatureAllowed(account, "project_export"))) return NextResponse.json(upgradeBody("project_export"), { status: 403 });
  const check = params.get("check") === "1";
  if (!check) {
    const limited = limit(req, "editor-project", 6);
    if (limited) return limited;
  }
  try {
    const store = renderStore();
    const r = await getRenderService().preview(account.id, jobId!);
    if (!r.ok) return jsonError(r.code === "not_found" ? 404 : 409, r.reason, { code: r.code });
    const render = await store.forJob(jobId!, account.id).catch(() => null);
    const renderKey =
      render && !render.mock && render.output_key && effectiveStatus(render) === "done" && render.output_key.startsWith(`results/${account.id}/renders/`)
        ? render.output_key
        : null;
    if (check) {
      let overlays: OverlayState = "none";
      if (render && renderKey && wantsOverlays(r.spec)) {
        overlays = await overlayState(account.id, render.id);
        if (overlays === "none") overlays = await startOverlays(account.id, render.id, r.spec, new URL(req.url).origin).catch((e) => {
          console.error("[editor/project] overlays not started:", (e as Error).message);
          return "failed" as const;
        });
      }
      return NextResponse.json({ ok: true, hasRender: Boolean(renderKey), overlays }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const ovl = render && renderKey && wantsOverlays(r.spec) ? await openOverlays(account.id, render.id).catch(() => null) : null;
    const tar: TarReader | null = ovl?.reader ?? null;

    const [exportJob, brollJob] = await Promise.all([
      store.getJob(r.exportId, account.id).catch(() => null),
      r.brollJobId === r.exportId ? Promise.resolve(null) : store.getJob(r.brollJobId, account.id).catch(() => null),
    ]);
    const clips = exportJob?.input.clips?.length && exportJob.input.clips.length >= 2 ? exportJob.input.clips : exportJob?.input.media ? [exportJob.input.media] : [];
    const clipNames = clips.map((c) => c?.name ?? "");

    const open = async (m: ProjectMedia): Promise<ReadableStream<Uint8Array> | null> => {
      const s = m.source;
      if (s.kind === "footage") {
        if (!r.mediaKey) return null;
        const key = clipKeyFor({ user_id: account.id, key: r.mediaKey }, exportJob?.input ?? null, String(s.clip))?.key;
        return key ? stored(key) : null;
      }
      if (s.kind === "broll") {
        const key = brollKeyFor(account.id, (brollJob ?? exportJob)?.input, String(s.index))?.key;
        return key ? stored(key) : null;
      }
      if (s.kind === "render") return renderKey ? stored(renderKey) : null;
      // The overlays tar is read forward once: the project lists its files in the tar's order.
      if (s.kind === "overlay") return tar ? tar.next(s.file).catch(() => null) : null;
      if (s.kind === "key") {
        const own = s.key.startsWith(`results/${account.id}/generated/`) || isOwnClipKey(s.key, account.id) || isOwnVoiceoverKey(s.key, account.id);
        return own && !s.key.includes("..") ? stored(s.key) : null;
      }
      return fetchPublic(s.url);
    };

    const { slug, stream } = projectZip(r.spec, { hasRender: Boolean(renderKey), clipNames, ...(ovl ? { overlays: ovl.overlays } : {}) }, open);
    exportUsed(account.id, r.exportId, jobId!, "download");
    return new Response(stream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${slug}-project.zip"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (renderNotInstalled(err)) return jsonError(503, "Exporting isn't set up yet.", { code: "not_installed" });
    console.error("[editor/project]", (err as Error).message);
    return jsonError(500, "The project couldn't be built. Please try again.");
  }
}

async function stored(key: string): Promise<ReadableStream<Uint8Array> | null> {
  const f = await openStoredFile(key).catch(() => null);
  return (f?.stream as ReadableStream<Uint8Array> | undefined) ?? null;
}

/** Stock media, music and sound effects: public https only, with a time limit to start. */
async function fetchPublic(url: string): Promise<ReadableStream<Uint8Array> | null> {
  if (!/^https:\/\//i.test(url)) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: "follow" });
    return res.ok && res.body ? (res.body as ReadableStream<Uint8Array>) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
