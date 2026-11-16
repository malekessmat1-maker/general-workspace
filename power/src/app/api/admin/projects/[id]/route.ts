import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { touchProject } from "@/lib/server/booster";
import { handle, HttpError } from "@/lib/server/http";
import { logEvent } from "@/lib/server/boost";
import { PUBLISHING_STATUSES } from "@/lib/portal";

const Body = z.object({
  assignedEditorId: z.string().nullable().optional(),
  publishingStatus: z.enum(PUBLISHING_STATUSES).optional(),
  videosUsed: z.number().int().min(0).max(1000).optional(),
});

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser(["admin", "pm"]);
  const project = await getAuthorizedProject(user, id);
  const body = Body.parse(await req.json());
  if (body.assignedEditorId !== undefined) {
    if (body.assignedEditorId) {
      const ed = await one<{ name: string }>(`select name from users where id = $1 and role in ('editor','pm','admin')`, [body.assignedEditorId]);
      if (!ed) throw new HttpError(400, "That user can't be assigned");
      await logEvent({ projectId: project.id, stage: "queued", message: `Assigned to ${ed.name}.`, actor: user.name, simulated: false });
    }
    await q(`update projects set assigned_editor_id = $2 where id = $1`, [project.id, body.assignedEditorId]);
  }
  if (body.publishingStatus) {
    await q(`update projects set publishing_status = $2 where id = $1`, [project.id, body.publishingStatus]);
    await logEvent({ projectId: project.id, stage: "delivered", message: `Publishing status: ${body.publishingStatus.replace(/_/g, " ")}.`, actor: user.name, simulated: false });
  }
  if (body.videosUsed !== undefined) {
    if (body.videosUsed > project.videos_total) throw new HttpError(400, "Usage can't exceed the package quota");
    await q(`update projects set videos_used = $2 where id = $1`, [project.id, body.videosUsed]);
  }
  await touchProject(project.id);
  return NextResponse.json({ ok: true });
});
