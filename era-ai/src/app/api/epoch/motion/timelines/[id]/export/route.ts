import { withMotion } from "@/lib/epoch/server";

/** An export of this video with Era's engine (needs the `export` feature too). */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/export">) => r.exportVideo(req, (await ctx.params).id));
