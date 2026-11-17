import { NextResponse } from "next/server";
import { z } from "zod";
import { q, id } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle } from "@/lib/server/http";
import { notifyTeam } from "@/lib/server/boost";

const Body = z.object({ projectId: z.string().optional(), subject: z.string().trim().min(3).max(200), body: z.string().trim().min(5).max(5000) });

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = Body.parse(await req.json());
  if (body.projectId) await getAuthorizedProject(user, body.projectId);
  await q(`insert into support_requests (id, project_id, user_id, subject, body) values ($1,$2,$3,$4,$5)`, [id("sup"), body.projectId ?? null, user.id, body.subject, body.body]);
  await notifyTeam(`🛟 Message from ${user.name}: ${body.subject}`, {
    kind: "support",
    projectId: body.projectId ?? null,
    path: body.projectId ? `/portal/projects/${body.projectId}` : "/admin/support",
  });
  return NextResponse.json({ ok: true });
});
