import { NextResponse } from "next/server";
import { z } from "zod";
import { q, id as newId } from "@/lib/server/db";
import { requireUser, STAFF_ROLES } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle } from "@/lib/server/http";
import { logEvent } from "@/lib/server/boost";

const Body = z.object({ title: z.string().trim().min(2).max(200) });

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser(STAFF_ROLES);
  const project = await getAuthorizedProject(user, id);
  const { title } = Body.parse(await req.json());
  const did = newId("dlv");
  await q(`insert into deliverables (id, project_id, title, stage, simulated) values ($1,$2,$3,'queued',false)`, [did, project.id, title]);
  await logEvent({ projectId: project.id, deliverableId: did, stage: "queued", message: `Deliverable created: ${title}.`, actor: user.name, simulated: false });
  return NextResponse.json({ ok: true, id: did });
});
