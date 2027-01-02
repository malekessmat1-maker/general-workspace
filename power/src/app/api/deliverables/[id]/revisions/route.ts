import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one, id as newId } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { touchProject } from "@/lib/server/booster";
import { handle, HttpError } from "@/lib/server/http";
import { moveStage, notifyTeam } from "@/lib/server/boost";

const Body = z.object({
  body: z.string().trim().min(3, "Describe what should change").max(4000),
  timecodeSeconds: z.number().min(0).max(86400).nullable().optional(),
  // Free text from the client, e.g. "0:45 - 1:10". Optional, but the form asks for it.
  timeframe: z.string().trim().max(60).nullable().optional(),
});

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const d = await one<{ id: string; project_id: string; released: boolean; stage: string; title: string }>(
    `select id, project_id, released, stage, title from deliverables where id = $1`,
    [id],
  );
  if (!d) throw new HttpError(403, "Not accessible");
  await getAuthorizedProject(user, d.project_id);
  if (user.role === "client" && !d.released) throw new HttpError(403, "Not accessible");
  const body = Body.parse(await req.json());
  await q(`insert into revisions (id, deliverable_id, author_id, timecode_seconds, body, timeframe) values ($1,$2,$3,$4,$5,$6)`, [
    newId("rev"),
    d.id,
    user.id,
    body.timecodeSeconds ?? null,
    body.body,
    body.timeframe || null,
  ]);
  if (["delivered", "approved", "quality_review"].includes(d.stage)) {
    await moveStage(d.id, "revision_requested", user.name, { message: `${user.role === "client" ? "Client" : "Team"} requested changes on ${d.title}.` });
  }
  await q(`update deliverables set client_approved_at = null where id = $1`, [d.id]);
  await notifyTeam(`✏️ Revision requested on ${d.title} by ${user.name}${body.timeframe ? ` (at ${body.timeframe})` : ""}: ${body.body.slice(0, 200)}`, {
    kind: "revision",
    projectId: d.project_id,
    path: `/portal/projects/${d.project_id}#completed`,
  });
  await touchProject(d.project_id);
  return NextResponse.json({ ok: true });
});
