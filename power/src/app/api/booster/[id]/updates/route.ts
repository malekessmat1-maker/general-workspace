import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/http";
import { boosterProject } from "@/lib/server/booster-access";
import { addProgressUpdate, progressSnapshot } from "@/lib/server/booster";

/** Staff only: post a progress update the client sees live. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, project } = await boosterProject((await ctx.params).id, { staffOnly: true });
  const { message } = z.object({ message: z.string().trim().min(1).max(1000) }).parse(await req.json());
  await addProgressUpdate(project.id, message, user.id);
  return NextResponse.json(await progressSnapshot(project.id));
});
