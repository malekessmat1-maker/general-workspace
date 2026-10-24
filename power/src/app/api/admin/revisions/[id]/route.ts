import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one } from "@/lib/server/db";
import { requireUser, STAFF_ROLES } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle, HttpError } from "@/lib/server/http";

const Body = z.object({ status: z.enum(["open", "resolved"]) });

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser(STAFF_ROLES);
  const r = await one<{ project_id: string }>(`select d.project_id from revisions r join deliverables d on d.id = r.deliverable_id where r.id = $1`, [id]);
  if (!r) throw new HttpError(404, "Revision not found");
  await getAuthorizedProject(user, r.project_id);
  const { status } = Body.parse(await req.json());
  await q(`update revisions set status = $2 where id = $1`, [id, status]);
  return NextResponse.json({ ok: true });
});
