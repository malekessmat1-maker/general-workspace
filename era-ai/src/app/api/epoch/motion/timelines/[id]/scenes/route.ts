import { withMotion } from "@/lib/epoch/server";

export const GET = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/scenes">) => r.listScenes(req, (await ctx.params).id));
/** `{ after, title, body?, narration?, seconds? }`: a new scene after scene `after` (0 = first). */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/scenes">) => r.addScene(req, (await ctx.params).id));
