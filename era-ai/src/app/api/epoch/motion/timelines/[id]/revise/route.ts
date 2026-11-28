import { withMotion } from "@/lib/epoch/server";

/** `{ request }`: a chat edit ("make the title bigger", "add a scene about pricing"). */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/revise">) => r.revise(req, (await ctx.params).id));
