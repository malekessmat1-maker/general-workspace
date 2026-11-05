import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getAuthorizedProject } from "@/lib/server/access";
import { handle } from "@/lib/server/http";

const Body = z.object({ brief: z.string().max(10000).optional(), notes: z.string().max(10000).optional() });

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const project = await getAuthorizedProject(user, id);
  const body = Body.parse(await req.json());
  if (body.brief !== undefined) await q(`update projects set brief = $2 where id = $1`, [project.id, body.brief]);
  if (body.notes !== undefined) await q(`update projects set notes = $2 where id = $1`, [project.id, body.notes]);
  return NextResponse.json({ ok: true });
});
