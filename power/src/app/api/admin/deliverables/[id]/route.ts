import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one, id as newId } from "@/lib/server/db";
import { requireUser, STAFF_ROLES } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle, HttpError } from "@/lib/server/http";
import { moveStage, logEvent } from "@/lib/server/boost";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("move"), stage: z.string() }),
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("request_changes"), body: z.string().trim().min(3).max(4000) }),
  z.object({ action: z.literal("release") }),
  z.object({ action: z.literal("rename"), title: z.string().trim().min(2).max(200) }),
]);

// Editors may progress work up to review; approving and releasing to clients is admin/PM only.
const EDITOR_STAGES = ["queued", "analyzing", "in_production", "quality_review"];

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser(STAFF_ROLES);
  const d = await one<{ id: string; project_id: string; stage: string; title: string; asset_id: string | null; released: boolean; counted_in_quota: boolean }>(
    `select id, project_id, stage, title, asset_id, released, counted_in_quota from deliverables where id = $1`,
    [id],
  );
  if (!d) throw new HttpError(404, "Deliverable not found");
  const project = await getAuthorizedProject(user, d.project_id);
  const body = Body.parse(await req.json());
  const manager = user.role === "admin" || user.role === "pm";

  switch (body.action) {
    case "move":
      if (!manager && !EDITOR_STAGES.includes(body.stage)) throw new HttpError(403, "Only admins and project managers can make that change");
      if (body.stage === "approved" && !d.asset_id) throw new HttpError(409, "Upload the output file before approving");
      await moveStage(d.id, body.stage, user.name);
      break;
    case "approve":
      if (!manager) throw new HttpError(403, "Only admins and project managers can approve");
      if (!d.asset_id) throw new HttpError(409, "Upload the output file before approving");
      await moveStage(d.id, "approved", user.name, { message: `${d.title} approved by ${user.name}.` });
      break;
    case "request_changes":
      await q(`insert into revisions (id, deliverable_id, author_id, body) values ($1,$2,$3,$4)`, [newId("rev"), d.id, user.id, body.body]);
      await moveStage(d.id, "revision_requested", user.name, { message: `Internal review requested changes on ${d.title}.` });
      break;
    case "release": {
      if (!manager) throw new HttpError(403, "Only admins and project managers can release deliveries");
      if (d.stage !== "approved") throw new HttpError(409, "Approve the deliverable before releasing it");
      const asset = d.asset_id ? await one<{ status: string }>(`select status from assets where id = $1`, [d.asset_id]) : null;
      if (asset?.status !== "ready") throw new HttpError(409, "The output file must finish uploading before release");
      if (!d.counted_in_quota && project.videos_used >= project.videos_total) throw new HttpError(409, "This project has used its full video quota. Adjust usage before releasing.");
      await q(`update deliverables set released = true, client_approved_at = null, updated_at = now() where id = $1`, [d.id]);
      if (!d.counted_in_quota) {
        await q(`update deliverables set counted_in_quota = true where id = $1`, [d.id]);
        await q(`update projects set videos_used = videos_used + 1 where id = $1`, [project.id]);
      }
      await moveStage(d.id, "delivered", user.name, { message: `${d.title} released to the client portal.` });
      break;
    }
    case "rename":
      await q(`update deliverables set title = $2, updated_at = now() where id = $1`, [d.id, body.title]);
      await logEvent({ projectId: d.project_id, deliverableId: d.id, stage: d.stage, message: `Renamed to ${body.title}.`, actor: user.name, simulated: false });
      break;
  }
  return NextResponse.json({ ok: true });
});
