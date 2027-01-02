import { NextResponse } from "next/server";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle, HttpError } from "@/lib/server/http";
import { logEvent } from "@/lib/server/boost";

/** Client sign-off on a released delivery. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser(["client"]);
  const d = await one<{ id: string; project_id: string; released: boolean; title: string }>(`select id, project_id, released, title from deliverables where id = $1`, [id]);
  if (!d || !d.released) throw new HttpError(403, "Not accessible");
  await getAuthorizedProject(user, d.project_id);
  await q(`update deliverables set client_approved_at = now() where id = $1`, [d.id]);
  await logEvent({ projectId: d.project_id, deliverableId: d.id, stage: "delivered", message: `Client approved ${d.title}.`, actor: user.name, simulated: false });
  return NextResponse.json({ ok: true });
});
