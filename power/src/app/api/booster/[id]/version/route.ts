import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { one } from "@/lib/server/db";
import { boosterProject } from "@/lib/server/booster-access";

/** Cheap change counter for a BOOSTER: bumps on uploads, deliveries, replies, node changes and style test changes. */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { project } = await boosterProject((await ctx.params).id);
  const v = await one<{ progress_version: number }>(`select progress_version from projects where id = $1`, [project.id]);
  return NextResponse.json({ version: v?.progress_version ?? 0 }, { headers: { "cache-control": "no-store" } });
});
