import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";

const Body = z.object({ role: z.enum(["admin", "pm", "editor", "client"]) });

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser(["admin"]);
  if (id === user.id) throw new HttpError(400, "You can't change your own role");
  const { role } = Body.parse(await req.json());
  const res = await q(`update users set role = $2 where id = $1 returning id`, [id, role]);
  if (!res.length) throw new HttpError(404, "User not found");
  return NextResponse.json({ ok: true });
});
