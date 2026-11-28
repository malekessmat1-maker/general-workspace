import { withMotion } from "@/lib/epoch/server";

/** Undoes the last change. */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/undo">) => r.undo(req, (await ctx.params).id));
