import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { clipsAccount, clipsError, clipsFailure, clipsService } from "@/lib/clips/server";
import { clipsBundleZip } from "@/lib/export/clips-bundle";
import { projectSlug } from "@/lib/export/package";
import { limit } from "@/lib/http";
import { planFeatureAllowed, upgradeBody } from "@/lib/plan-access";

export const maxDuration = 300;

type Ctx = { params: Promise<{ id: string }> };
const FETCH_TIMEOUT_MS = 60_000;

/**
 * Every finished clip of a project in one zip (?projects=1 adds an editable Premiere / Resolve / Final Cut timeline
 * per clip, plan-gated like the single project export). Streamed clip by clip, so 20 clips never sit in memory.
 */
export async function GET(req: Request, { params }: Ctx) {
  const svc = clipsService();
  if (!svc) return clipsError(404, "Clips isn't available here yet.", "not_available");
  const who = await clipsAccount();
  if (who instanceof Response) return who;
  const sp = new URL(req.url).searchParams;
  const projects = sp.get("projects") === "1";
  if (projects) {
    const account = await getAccount();
    if (!account || !(await planFeatureAllowed(account, "project_export"))) return NextResponse.json(upgradeBody("project_export"), { status: 403 });
  }
  if (sp.get("check") === "1") return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  const limited = limit(req, "clips-bundle", 6);
  if (limited) return limited;
  const { id } = await params;
  try {
    const project = await svc.get(who.id, id);
    if (!project) return clipsError(404, "Couldn't find those clips.");
    const ready = project.clips.filter((c) => c.downloadable);
    if (!ready.length) return clipsError(409, "No clips are ready yet.");
    const open = async (rank: number) => {
      const url = await svc.downloadUrl(who.id, id, rank).catch(() => null);
      if (!url) return null;
      const r = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }).catch(() => null);
      return r?.ok && r.body ? r.body : null;
    };
    const stream = clipsBundleZip({ sourceName: project.name, aspect: project.opts.aspect, clips: ready, projects, open });
    const file = `${projectSlug(project.name.replace(/\.[a-z0-9]{2,5}$/i, "") || "clips")}-clips${projects ? "-projects" : ""}.zip`;
    return new Response(stream, {
      headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return clipsFailure(e);
  }
}
