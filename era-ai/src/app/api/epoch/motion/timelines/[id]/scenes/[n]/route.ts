import { withMotion } from "@/lib/epoch/server";

/** `{ title?, body?, narration?, seconds? }`: retitle or change scene n. */
export const PATCH = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/scenes/[n]">) => { const p = await ctx.params; return r.changeScene(req, p.id, p.n); });
export const DELETE = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/scenes/[n]">) => { const p = await ctx.params; return r.deleteScene(req, p.id, p.n); });
