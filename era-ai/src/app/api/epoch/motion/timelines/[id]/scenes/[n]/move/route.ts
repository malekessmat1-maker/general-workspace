import { withMotion } from "@/lib/epoch/server";

/** `{ direction: "earlier" | "later" }`: scene n swaps places with its neighbour. */
export const POST = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/scenes/[n]/move">) => { const p = await ctx.params; return r.moveScene(req, p.id, p.n); });
