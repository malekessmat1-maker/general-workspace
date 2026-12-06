import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/http";
import { boosterProject } from "@/lib/server/booster-access";
import { progressSnapshot, setNodeConnected } from "@/lib/server/booster";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project } = await boosterProject((await ctx.params).id);
  return NextResponse.json(await progressSnapshot(project.id));
});

/** Staff only: connect/disconnect a node to DONE. Nodes outside the client's package are rejected. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project, packageId } = await boosterProject((await ctx.params).id, { staffOnly: true });
  const body = z.object({ node: z.string().min(1).max(40), connected: z.boolean() }).parse(await req.json());
  await setNodeConnected(project.id, packageId, body.node, body.connected, user.id);
  return NextResponse.json(await progressSnapshot(project.id));
});
