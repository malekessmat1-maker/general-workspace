import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one } from "@/lib/server/db";
import { requireUser, STAFF_ROLES, ADMIN_CODE_USER_ID } from "@/lib/server/auth";
import { touchProject } from "@/lib/server/booster";
import { logEvent } from "@/lib/server/boost";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle, HttpError } from "@/lib/server/http";

const Body = z
  .object({ status: z.enum(["open", "resolved"]).optional(), response: z.string().trim().min(1, "Write a reply").max(4000).optional() })
  .refine((b) => b.status || b.response, "Nothing to update");

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser(STAFF_ROLES);
  const r = await one<{ project_id: string; title: string }>(`select d.project_id, d.title from revisions r join deliverables d on d.id = r.deliverable_id where r.id = $1`, [id]);
  if (!r) throw new HttpError(404, "Revision not found");
  await getAuthorizedProject(user, r.project_id);
  const { status, response } = Body.parse(await req.json());
  if (status) await q(`update revisions set status = $2 where id = $1`, [id, status]);
  if (response) {
    await q(`update revisions set response = $2, responded_at = now(), responder_id = $3 where id = $1`, [id, response, user.id === ADMIN_CODE_USER_ID ? null : user.id]);
    await logEvent({ projectId: r.project_id, stage: "revision_requested", message: `POWER replied to a revision on ${r.title}.`, actor: user.name, simulated: false });
  }
  await touchProject(r.project_id);
  return NextResponse.json({ ok: true });
});
