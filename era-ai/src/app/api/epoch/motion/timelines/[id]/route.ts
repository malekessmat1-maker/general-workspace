import { withMotion } from "@/lib/epoch/server";

/** The Motion editor's view of one of your timelines: size, length, picture clips and scenes. */
export const GET = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]">) => r.timeline(req, (await ctx.params).id));
