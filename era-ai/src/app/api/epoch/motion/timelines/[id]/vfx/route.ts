import { withMotion } from "@/lib/epoch/server";

/** `{ preset, itemId?, start?, duration? }`: an effect on a clip or over the video. */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/vfx">) => r.vfx(req, (await ctx.params).id));
