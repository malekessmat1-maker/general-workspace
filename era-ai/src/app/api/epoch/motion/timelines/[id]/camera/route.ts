import { withMotion } from "@/lib/epoch/server";

/** `{ itemId, preset, focusX?, focusY? }`: a camera move on a clip. */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/camera">) => r.camera(req, (await ctx.params).id));
