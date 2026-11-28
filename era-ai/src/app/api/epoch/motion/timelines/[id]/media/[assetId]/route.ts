import { withMotion } from "@/lib/epoch/server";

/** A short-lived link to a picture or video the timeline uses (the editor's preview). */
export const GET = withMotion((r) => async (req: Request, ctx: RouteContext<"/api/epoch/motion/timelines/[id]/media/[assetId]">) => { const p = await ctx.params; return r.media(req, p.id, p.assetId); });
