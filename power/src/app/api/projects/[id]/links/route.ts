import { NextResponse } from "next/server";
import { z } from "zod";
import { q, id as newId } from "@/lib/server/db";
import { requireUser, isStaff } from "@/lib/server/auth";
import { styleTestComplete, ensurePortalCode, touchProject } from "@/lib/server/booster";
import { notify } from "@/lib/server/notify";
import { linkHost } from "@/lib/styleOptions";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle, HttpError } from "@/lib/server/http";
import { logEvent } from "@/lib/server/boost";

const Body = z.object({
  url: z.string().trim().url().max(2000).refine((u) => /^https?:\/\//i.test(u), "Use an http(s) link"),
  title: z.string().trim().max(200).optional(),
  folder: z.string().trim().min(1).max(60).default("References"),
});

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const project = await getAuthorizedProject(user, id);
  const body = Body.parse(await req.json());
  if (!isStaff(user) && !(await styleTestComplete(project.id))) throw new HttpError(403, "Finish the style test first — uploads unlock right after.");
  const assetId = newId("ast");
  await q(
    `insert into assets (id, project_id, uploaded_by, kind, filename, url, folder, status) values ($1,$2,$3,'link',$4,$5,$6,'ready')`,
    [assetId, project.id, user.id, body.title || body.url, body.url, body.folder],
  );
  const host = linkHost(body.url);
  await logEvent({ projectId: project.id, stage: "upload_received", message: `${host ?? "Link"} added: ${body.title || body.url}.`, actor: "BOOST", simulated: false });
  if (!isStaff(user)) {
    const code = await ensurePortalCode(project.id);
    await notify(`🔗 New ${host ?? "link"} sent to client portal ${code}: ${body.title || body.url}`, { kind: "link", projectId: project.id, path: `/portal/projects/${project.id}` });
  }
  await touchProject(project.id);
  return NextResponse.json({ ok: true, id: assetId });
});
